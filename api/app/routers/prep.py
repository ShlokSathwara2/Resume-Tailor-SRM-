from __future__ import annotations

from datetime import date, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from psycopg import AsyncConnection

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..prep_plan import CompanyInput, generate_tasks
from ..profile_data import fetch_resume_levels, fetch_tracked_levels
from ..schemas import (
    PrepCompanyOut,
    PrepGapOut,
    PrepGenerateIn,
    PrepGenerateOut,
    PrepMockIn,
    PrepMockOut,
    PrepMockSummaryOut,
    PrepOverviewOut,
    PrepResumeItemOut,
    PrepSkillLevelIn,
    PrepSkillProgressOut,
    PrepStoryIn,
    PrepStoryOut,
    PrepTaskIn,
    PrepTaskOut,
    PrepTaskStatusIn,
    SkillResourceOut,
)
from ..skills import effective_level, level_source, readiness_summary

router = APIRouter()


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prep editing is not configured on this deployment.",
        )
    return db


def _monday_today() -> date:
    today = date.today()
    return today - timedelta(days=today.weekday())


def _require_monday(value: date) -> None:
    if value.weekday() != 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="week_start must be a Monday.",
        )


async def _ensure_company(conn: AsyncConnection, company_id: UUID | None) -> None:
    if company_id is None:
        return
    row = await (
        await conn.execute("select 1 from companies where id = %s", (company_id,))
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="That company does not exist.",
        )


async def _ensure_skill(conn: AsyncConnection, skill_id: str | None) -> None:
    if not skill_id:
        return
    row = await (
        await conn.execute("select 1 from skills where id = %s", (skill_id,))
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="That skill does not exist in the taxonomy.",
        )


async def _validate_story_link(
    conn: AsyncConnection,
    user_id: UUID,
    resume_item_id: UUID | None,
    bullet_index: int | None,
) -> None:
    if resume_item_id is None:
        return
    row = await (
        await conn.execute(
            "select bullets from resume_items where id = %s and user_id = %s",
            (resume_item_id, user_id),
        )
    ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="That master-resume item does not exist.",
        )
    bullets = row["bullets"] or []
    if bullet_index is None or bullet_index >= len(bullets):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Choose a resume bullet that still exists.",
        )


TASK_SELECT = """
select t.id::text as id, t.week_start, t.day_of_week, t.track, t.title,
       t.detail, t.minutes, t.status, t.source,
       t.company_id::text as company_id, c.name as company_name,
       t.skill_id, t.sort_order, t.created_at
from prep_tasks t
left join companies c on c.id = t.company_id
"""


def _task_out(row: Any) -> PrepTaskOut:
    return PrepTaskOut(
        id=row["id"],
        week_start=row["week_start"],
        day_of_week=row["day_of_week"],
        track=row["track"],
        title=row["title"],
        detail=row["detail"],
        minutes=row["minutes"],
        status=row["status"],
        source=row["source"],
        company_id=row["company_id"],
        company_name=row["company_name"],
        skill_id=row["skill_id"],
        sort_order=row["sort_order"],
        created_at=row["created_at"],
    )


async def _fetch_tasks(
    conn: AsyncConnection, user_id: UUID, week_start: date
) -> list[PrepTaskOut]:
    rows = await (
        await conn.execute(
            TASK_SELECT
            + """
              where t.week_start = %s and t.user_id = %s
              order by t.day_of_week asc, t.sort_order asc, t.created_at asc
            """,
            (week_start, user_id),
        )
    ).fetchall()
    return [_task_out(row) for row in rows]


async def _fetch_task(
    conn: AsyncConnection, user_id: UUID, task_id: str
) -> PrepTaskOut:
    row = await (
        await conn.execute(
            TASK_SELECT + " where t.id = %s and t.user_id = %s",
            (task_id, user_id),
        )
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Prep block not found.")
    return _task_out(row)


MOCK_SELECT = """
select m.id::text as id, m.mock_date, m.company_id::text as company_id,
       c.name as company_name, m.stage, m.platform, m.duration_minutes,
       m.outcome, m.notes, m.created_at
from prep_mocks m
left join companies c on c.id = m.company_id
"""


def _mock_out(row: Any) -> PrepMockOut:
    return PrepMockOut(
        id=row["id"],
        mock_date=row["mock_date"],
        company_id=row["company_id"],
        company_name=row["company_name"],
        stage=row["stage"],
        platform=row["platform"],
        duration_minutes=row["duration_minutes"],
        outcome=row["outcome"],
        notes=row["notes"],
        created_at=row["created_at"],
    )


async def _fetch_mock(
    conn: AsyncConnection, user_id: UUID, mock_id: str
) -> PrepMockOut:
    row = await (
        await conn.execute(
            MOCK_SELECT + " where m.id = %s and m.user_id = %s",
            (mock_id, user_id),
        )
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Mock log not found.")
    return _mock_out(row)


STORY_SELECT = """
select s.id::text as id, s.title, s.situation, s.task, s.action, s.result,
       s.tags, s.company_id::text as company_id, c.name as company_name,
       s.value, s.resume_item_id::text as resume_item_id,
       ri.title as resume_item_title, s.bullet_index,
       case
           when s.bullet_index is not null
           then ri.bullets[s.bullet_index + 1]
       end as resume_bullet,
       s.created_at
from prep_stories s
left join companies c on c.id = s.company_id
left join resume_items ri
    on ri.id = s.resume_item_id and ri.user_id = s.user_id
"""


def _story_out(row: Any) -> PrepStoryOut:
    return PrepStoryOut(
        id=row["id"],
        title=row["title"],
        situation=row["situation"],
        task=row["task"],
        action=row["action"],
        result=row["result"],
        tags=row["tags"] or [],
        company_id=row["company_id"],
        company_name=row["company_name"],
        value=row["value"],
        resume_item_id=row["resume_item_id"],
        resume_item_title=row["resume_item_title"],
        bullet_index=row["bullet_index"],
        resume_bullet=row["resume_bullet"],
        created_at=row["created_at"],
    )


async def _fetch_story(
    conn: AsyncConnection, user_id: UUID, story_id: str
) -> PrepStoryOut:
    row = await (
        await conn.execute(
            STORY_SELECT + " where s.id = %s and s.user_id = %s",
            (story_id, user_id),
        )
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Story not found.")
    return _story_out(row)


@router.get("", response_model=PrepOverviewOut)
async def get_prep_overview(
    request: Request,
    week_start: date | None = Query(default=None),
    user: AuthenticatedUser = Depends(require_user),
) -> PrepOverviewOut:
    selected_week = week_start or _monday_today()
    _require_monday(selected_week)

    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        resume_levels = await fetch_resume_levels(conn, user.id)
        tracked_levels = await fetch_tracked_levels(conn, user.id)

        company_rows = await (
            await conn.execute(
                """
                select c.id::text as company_id, c.name, c.tier, c.segment,
                       sr.skill_id, sr.target_level
                from companies c
                join skill_requirements sr on sr.company_id = c.id
                order by c.tier asc, c.name asc
                """
            )
        ).fetchall()

        gap_rows = await (
            await conn.execute(
                """
                select s.id as skill_id, s.name, s.category,
                       max(sr.target_level)::int as target_level,
                       count(distinct sr.company_id)::int as company_count,
                       s.resources
                from skill_requirements sr
                join skills s on s.id = sr.skill_id
                group by s.id, s.name, s.category, s.resources
                order by s.category asc, s.name asc
                """
            )
        ).fetchall()

        week_tasks = await _fetch_tasks(conn, user.id, selected_week)

        mock_rows = await (
            await conn.execute(
                MOCK_SELECT
                + """
                  where m.user_id = %s
                  order by m.mock_date desc, m.created_at desc
                  limit 20
                """,
                (user.id,),
            )
        ).fetchall()
        mock_summary_row = await (
            await conn.execute(
                """
                select count(*)::int as total,
                       count(*) filter (where outcome = 'passed')::int as passed,
                       count(*) filter (where outcome = 'mixed')::int as mixed,
                       count(*) filter (where outcome = 'failed')::int as failed,
                       count(*) filter (where outcome = 'pending')::int as pending,
                       max(mock_date) as last_date
                from prep_mocks
                where user_id = %s
                """,
                (user.id,),
            )
        ).fetchone()

        story_rows = await (
            await conn.execute(
                STORY_SELECT + " where s.user_id = %s order by s.created_at desc",
                (user.id,),
            )
        ).fetchall()

        resume_rows = await (
            await conn.execute(
                """
                select id::text as id, kind, title, bullets
                from resume_items
                where user_id = %s
                order by kind asc, sort_order asc, created_at asc
                """,
                (user.id,),
            )
        ).fetchall()

    requirements_by_company: dict[str, list[tuple[str, int]]] = {}
    company_meta: dict[str, dict[str, Any]] = {}
    for row in company_rows:
        company_id = row["company_id"]
        company_meta.setdefault(
            company_id,
            {
                "id": company_id,
                "name": row["name"],
                "tier": row["tier"],
                "segment": row["segment"],
            },
        )
        requirements_by_company.setdefault(company_id, []).append(
            (row["skill_id"], int(row["target_level"]))
        )

    companies: list[PrepCompanyOut] = []
    for company_id, meta in company_meta.items():
        requirements = requirements_by_company.get(company_id, [])
        score, _earned, _total = readiness_summary(
            requirements, resume_levels, tracked_levels
        )
        gap_count = sum(
            1
            for skill_id, target in requirements
            if effective_level(skill_id, resume_levels, tracked_levels) < target
        )
        companies.append(
            PrepCompanyOut(
                **meta,
                readiness_score=score,
                gap_count=gap_count,
                skill_count=len(requirements),
            )
        )

    gaps: list[PrepGapOut] = []
    for row in gap_rows:
        resume_level = effective_level(
            row["skill_id"], resume_levels, {}
        )
        tracked_level = tracked_levels.get(row["skill_id"])
        joined_level = max(resume_level, tracked_level or 0)
        target = int(row["target_level"])
        gaps.append(
            PrepGapOut(
                skill_id=row["skill_id"],
                name=row["name"],
                category=row["category"],
                target_level=target,
                resume_level=resume_level,
                tracked_level=tracked_level,
                your_level=joined_level,
                gap=max(target - joined_level, 0),
                level_source=level_source(resume_level, tracked_level),
                company_count=row["company_count"],
                resources=[
                    SkillResourceOut(**resource)
                    for resource in (row["resources"] or [])
                ],
            )
        )
    gaps.sort(
        key=lambda gap: (
            -gap.gap,
            -gap.target_level,
            -gap.company_count,
            gap.name.casefold(),
        )
    )

    summary_row = mock_summary_row or {}
    return PrepOverviewOut(
        week_start=selected_week,
        week_tasks=week_tasks,
        companies=companies,
        gaps=gaps,
        mocks=[_mock_out(row) for row in mock_rows],
        mock_summary=PrepMockSummaryOut(
            total=summary_row.get("total") or 0,
            passed=summary_row.get("passed") or 0,
            mixed=summary_row.get("mixed") or 0,
            failed=summary_row.get("failed") or 0,
            pending=summary_row.get("pending") or 0,
            last_date=summary_row.get("last_date"),
        ),
        stories=[_story_out(row) for row in story_rows],
        resume_items=[
            PrepResumeItemOut(
                id=row["id"],
                kind=row["kind"],
                title=row["title"],
                bullets=row["bullets"] or [],
            )
            for row in resume_rows
        ],
    )


@router.put("/skills/{skill_id}", response_model=PrepSkillProgressOut)
async def set_skill_progress(
    skill_id: str,
    payload: PrepSkillLevelIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepSkillProgressOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_skill(conn, skill_id)
            if payload.level is None:
                await conn.execute(
                    "delete from prep_skill_progress "
                    "where skill_id = %s and user_id = %s",
                    (skill_id, user.id),
                )
                return PrepSkillProgressOut(skill_id=skill_id, level=None)
            row = await (
                await conn.execute(
                    """
                    insert into prep_skill_progress
                        (user_id, skill_id, level, note, updated_at)
                    values (%s, %s, %s, %s, now())
                    on conflict (user_id, skill_id) do update set
                        level = excluded.level,
                        note = excluded.note,
                        updated_at = now()
                    returning skill_id, level, note, updated_at
                    """,
                    (user.id, skill_id, payload.level, payload.note),
                )
            ).fetchone()
    if row is None:
        raise HTTPException(status_code=500, detail="Skill level could not be saved.")
    return PrepSkillProgressOut(**row)


@router.post("/generate", response_model=PrepGenerateOut)
async def generate_week_plan(
    payload: PrepGenerateIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepGenerateOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        if payload.company_ids:
            company_rows = await (
                await conn.execute(
                    """
                    select id::text as id, name, tier, segment
                    from companies
                    where id = any(%s)
                    """,
                    (payload.company_ids,),
                )
            ).fetchall()
        else:
            company_rows = []
        if len(company_rows) != len(payload.company_ids):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="One or more selected companies do not exist.",
            )

        companies = [
            CompanyInput(
                id=row["id"],
                name=row["name"],
                segment=row["segment"],
                tier=row["tier"],
            )
            for row in company_rows
        ]
        mode, generated = generate_tasks(
            week_start=payload.week_start,
            hours_available=payload.hours_available,
            companies=companies,
            focus=payload.focus,
            include_mlops=payload.include_mlops,
        )

        async with conn.transaction():
            await conn.execute(
                """
                delete from prep_tasks
                where week_start = %s
                  and user_id = %s
                  and source = 'generated'
                  and status = 'todo'
                """,
                (payload.week_start, user.id),
            )
            for task in generated:
                await conn.execute(
                    """
                    insert into prep_tasks
                        (user_id, week_start, day_of_week, track, title, detail,
                         minutes, status, source, company_id, sort_order)
                    values
                        (%s, %s, %s, %s, %s, %s, %s, 'todo', 'generated', %s, %s)
                    """,
                    (
                        user.id,
                        payload.week_start,
                        task["day_of_week"],
                        task["track"],
                        task["title"],
                        task["detail"],
                        task["minutes"],
                        task["company_id"],
                        task["sort_order"],
                    ),
                )
            tasks = await _fetch_tasks(conn, user.id, payload.week_start)

    return PrepGenerateOut(
        mode=mode,
        week_start=payload.week_start,
        hours_available=payload.hours_available,
        tasks=tasks,
    )


@router.post("/tasks", response_model=PrepTaskOut, status_code=201)
async def create_task(
    payload: PrepTaskIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepTaskOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            await _ensure_skill(conn, payload.skill_id)
            row = await (
                await conn.execute(
                    """
                    insert into prep_tasks
                        (user_id, week_start, day_of_week, track, title, detail,
                         minutes, status, source, company_id, skill_id, sort_order)
                    values (
                        %s, %s, %s, %s, %s, %s, %s, 'todo', 'manual', %s, %s,
                        coalesce((
                            select max(sort_order)
                            from prep_tasks
                            where user_id = %s
                              and week_start = %s
                              and day_of_week = %s
                        ), 0) + 10
                    )
                    returning id::text as id
                    """,
                    (
                        user.id,
                        payload.week_start,
                        payload.day_of_week,
                        payload.track,
                        payload.title,
                        payload.detail,
                        payload.minutes,
                        payload.company_id,
                        payload.skill_id,
                        user.id,
                        payload.week_start,
                        payload.day_of_week,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=500, detail="Prep block could not be saved.")
            task = await _fetch_task(conn, user.id, row["id"])
    return task


@router.put("/tasks/{task_id}", response_model=PrepTaskOut)
async def update_task(
    task_id: str,
    payload: PrepTaskIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepTaskOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            await _ensure_skill(conn, payload.skill_id)
            row = await (
                await conn.execute(
                    """
                    update prep_tasks set
                        week_start = %s,
                        day_of_week = %s,
                        track = %s,
                        title = %s,
                        detail = %s,
                        minutes = %s,
                        company_id = %s,
                        skill_id = %s,
                        source = 'manual',
                        updated_at = now()
                    where id = %s and user_id = %s
                    returning id::text as id
                    """,
                    (
                        payload.week_start,
                        payload.day_of_week,
                        payload.track,
                        payload.title,
                        payload.detail,
                        payload.minutes,
                        payload.company_id,
                        payload.skill_id,
                        task_id,
                        user.id,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Prep block not found.")
            task = await _fetch_task(conn, user.id, row["id"])
    return task


@router.patch("/tasks/{task_id}/status", response_model=PrepTaskOut)
async def set_task_status(
    task_id: str,
    payload: PrepTaskStatusIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepTaskOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            row = await (
                await conn.execute(
                    """
                    update prep_tasks set status = %s, updated_at = now()
                    where id = %s and user_id = %s
                    returning id::text as id
                    """,
                    (payload.status, task_id, user.id),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Prep block not found.")
            task = await _fetch_task(conn, user.id, row["id"])
    return task


@router.delete("/tasks/{task_id}", status_code=204)
async def delete_task(
    task_id: str,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> Response:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            result = await conn.execute(
                "delete from prep_tasks where id = %s and user_id = %s",
                (task_id, user.id),
            )
            if result.rowcount == 0:
                raise HTTPException(status_code=404, detail="Prep block not found.")
    return Response(status_code=204)


@router.post("/mocks", response_model=PrepMockOut, status_code=201)
async def create_mock(
    payload: PrepMockIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepMockOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            row = await (
                await conn.execute(
                    """
                    insert into prep_mocks
                        (user_id, mock_date, company_id, stage, platform,
                         duration_minutes, outcome, notes)
                    values (%s, %s, %s, %s, %s, %s, %s, %s)
                    returning id::text as id
                    """,
                    (
                        user.id,
                        payload.mock_date,
                        payload.company_id,
                        payload.stage,
                        payload.platform,
                        payload.duration_minutes,
                        payload.outcome,
                        payload.notes,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=500, detail="Mock log could not be saved.")
            mock = await _fetch_mock(conn, user.id, row["id"])
    return mock


@router.put("/mocks/{mock_id}", response_model=PrepMockOut)
async def update_mock(
    mock_id: str,
    payload: PrepMockIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepMockOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            row = await (
                await conn.execute(
                    """
                    update prep_mocks set
                        mock_date = %s,
                        company_id = %s,
                        stage = %s,
                        platform = %s,
                        duration_minutes = %s,
                        outcome = %s,
                        notes = %s,
                        updated_at = now()
                    where id = %s and user_id = %s
                    returning id::text as id
                    """,
                    (
                        payload.mock_date,
                        payload.company_id,
                        payload.stage,
                        payload.platform,
                        payload.duration_minutes,
                        payload.outcome,
                        payload.notes,
                        mock_id,
                        user.id,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Mock log not found.")
            mock = await _fetch_mock(conn, user.id, row["id"])
    return mock


@router.delete("/mocks/{mock_id}", status_code=204)
async def delete_mock(
    mock_id: str,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> Response:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            result = await conn.execute(
                "delete from prep_mocks where id = %s and user_id = %s",
                (mock_id, user.id),
            )
            if result.rowcount == 0:
                raise HTTPException(status_code=404, detail="Mock log not found.")
    return Response(status_code=204)


@router.post("/stories", response_model=PrepStoryOut, status_code=201)
async def create_story(
    payload: PrepStoryIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepStoryOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            await _validate_story_link(
                conn, user.id, payload.resume_item_id, payload.bullet_index
            )
            row = await (
                await conn.execute(
                    """
                    insert into prep_stories
                        (user_id, title, situation, task, action, result, tags,
                         company_id, value, resume_item_id, bullet_index)
                    values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    returning id::text as id
                    """,
                    (
                        user.id,
                        payload.title,
                        payload.situation,
                        payload.task,
                        payload.action,
                        payload.result,
                        payload.tags,
                        payload.company_id,
                        payload.value,
                        payload.resume_item_id,
                        payload.bullet_index,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=500, detail="Story could not be saved.")
            story = await _fetch_story(conn, user.id, row["id"])
    return story


@router.put("/stories/{story_id}", response_model=PrepStoryOut)
async def update_story(
    story_id: str,
    payload: PrepStoryIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> PrepStoryOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            await _ensure_company(conn, payload.company_id)
            await _validate_story_link(
                conn, user.id, payload.resume_item_id, payload.bullet_index
            )
            row = await (
                await conn.execute(
                    """
                    update prep_stories set
                        title = %s,
                        situation = %s,
                        task = %s,
                        action = %s,
                        result = %s,
                        tags = %s,
                        company_id = %s,
                        value = %s,
                        resume_item_id = %s,
                        bullet_index = %s,
                        updated_at = now()
                    where id = %s and user_id = %s
                    returning id::text as id
                    """,
                    (
                        payload.title,
                        payload.situation,
                        payload.task,
                        payload.action,
                        payload.result,
                        payload.tags,
                        payload.company_id,
                        payload.value,
                        payload.resume_item_id,
                        payload.bullet_index,
                        story_id,
                        user.id,
                    ),
                )
            ).fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Story not found.")
            story = await _fetch_story(conn, user.id, row["id"])
    return story


@router.delete("/stories/{story_id}", status_code=204)
async def delete_story(
    story_id: str,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> Response:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        async with conn.transaction():
            result = await conn.execute(
                "delete from prep_stories where id = %s and user_id = %s",
                (story_id, user.id),
            )
            if result.rowcount == 0:
                raise HTTPException(status_code=404, detail="Story not found.")
    return Response(status_code=204)
