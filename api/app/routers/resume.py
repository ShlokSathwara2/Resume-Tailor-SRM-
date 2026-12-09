from __future__ import annotations

from collections import defaultdict
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from psycopg import AsyncConnection

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..resume_readiness import build_readiness
from ..schemas import (
    ChecklistItemOut,
    ResumeCatalogGroupOut,
    ResumeCatalogSkillOut,
    ResumeItemIn,
    ResumeItemOut,
    ResumeItemSkillIn,
    ResumeResponse,
    ResumeSkillGroupOut,
    ResumeSkillOut,
    ResumeSkillSummaryOut,
)

router = APIRouter()

KIND_ORDER = """
case kind
    when 'education' then 10
    when 'experience' then 20
    when 'project' then 30
    when 'research' then 40
    when 'achievement' then 50
    when 'certification' then 60
    else 99
end
"""

ITEM_COLUMNS = """
id, kind, title, organization, location, start_date, end_date, is_current,
summary, bullets, tags, url, metric, metric_how_measured, metric_link,
created_at, updated_at
"""

ITEM_SELECT = f"""
select {ITEM_COLUMNS}
from resume_items
{{where}}
order by {KIND_ORDER}, sort_order asc, created_at asc
"""

SKILL_SELECT = """
select ris.resume_item_id, c.id, c.name, c.category, c.category_order,
       c.sort_order, ris.level
from resume_item_skills ris
join resume_skill_catalog c on c.id = ris.skill_id
where ris.resume_item_id = any(%s) and ris.user_id = %s
order by c.category_order asc, c.category asc, c.sort_order asc
"""

CATALOG_SELECT = """
select id, name, category, category_order, sort_order
from resume_skill_catalog
order by category_order asc, category asc, sort_order asc
"""

INSERT_ITEM = """
insert into resume_items
    (user_id, kind, title, organization, location, start_date, end_date,
     is_current, summary, bullets, tags, url, metric, metric_how_measured,
     metric_link)
values
    (%s, %s, %s, %s, %s, %s::date, %s::date, %s, %s, %s::text[], %s::text[],
     %s, %s, %s, %s)
returning id
"""

UPDATE_ITEM = """
update resume_items set
    kind = %s,
    title = %s,
    organization = %s,
    location = %s,
    start_date = %s::date,
    end_date = %s::date,
    is_current = %s,
    summary = %s,
    bullets = %s::text[],
    tags = %s::text[],
    url = %s,
    metric = %s,
    metric_how_measured = %s,
    metric_link = %s
where id = %s and user_id = %s
returning id
"""


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Resume editing is not configured on this deployment.",
        )
    return db


def _item_warnings(item: dict[str, Any]) -> list[str]:
    warnings: list[str] = []
    if item.get("metric") and not item.get("metric_how_measured"):
        warnings.append(
            "Metric has no measurement method. Add how the number was measured."
        )
    if item["kind"] in {"project", "research"} and not item.get("url"):
        warnings.append("Add a proof link (repository, demo or paper).")
    return warnings


def _to_item_out(
    row: dict[str, Any], skills: list[dict[str, Any]]
) -> ResumeItemOut:
    return ResumeItemOut(
        id=str(row["id"]),
        kind=row["kind"],
        title=row["title"],
        organization=row["organization"],
        location=row["location"],
        start_date=row["start_date"],
        end_date=row["end_date"],
        is_current=row["is_current"],
        summary=row["summary"],
        bullets=row["bullets"] or [],
        tags=row["tags"] or [],
        url=row["url"],
        metric=row["metric"],
        metric_how_measured=row["metric_how_measured"],
        metric_link=row["metric_link"],
        skills=[
            ResumeSkillOut(
                id=skill["id"],
                name=skill["name"],
                category=skill["category"],
                level=skill["level"],
            )
            for skill in skills
        ],
        warnings=_item_warnings(row),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


async def _fetch_catalog(
    conn: AsyncConnection,
) -> tuple[list[dict[str, Any]], list[ResumeCatalogGroupOut]]:
    rows = await (await conn.execute(CATALOG_SELECT)).fetchall()
    grouped: dict[str, list[ResumeCatalogSkillOut]] = defaultdict(list)
    for row in rows:
        grouped[row["category"]].append(
            ResumeCatalogSkillOut(
                id=row["id"],
                name=row["name"],
                category=row["category"],
                category_order=row["category_order"],
                sort_order=row["sort_order"],
            )
        )
    return list(rows), [
        ResumeCatalogGroupOut(category=category, skills=skills)
        for category, skills in grouped.items()
    ]


def _skill_groups(
    items: list[ResumeItemOut], catalog: list[dict[str, Any]]
) -> list[ResumeSkillGroupOut]:
    levels: dict[str, dict[str, int]] = {}
    counts: dict[str, int] = defaultdict(int)
    for item in items:
        for skill in item.skills:
            entry = levels.setdefault(
                skill.id,
                {
                    "id": skill.id,
                    "name": skill.name,
                    "category": skill.category,
                    "level": 0,
                },
            )
            entry["level"] = max(entry["level"], skill.level)
            counts[skill.id] += 1

    ordered: list[ResumeSkillGroupOut] = []
    seen_categories: set[str] = set()
    categories: list[str] = []
    for skill in catalog:
        category = skill["category"]
        if category not in seen_categories:
            seen_categories.add(category)
            categories.append(category)

    for category in categories:
        visible = [
            ResumeSkillSummaryOut(
                id=entry["id"],
                name=entry["name"],
                category=entry["category"],
                level=entry["level"],
                item_count=counts[skill_id],
            )
            for skill_id, entry in levels.items()
            if entry["category"] == category
        ]
        if visible:
            visible.sort(key=lambda entry: entry.name)
            ordered.append(ResumeSkillGroupOut(category=category, skills=visible))

    for category in {entry["category"] for entry in levels.values()} - seen_categories:
        visible = [
            ResumeSkillSummaryOut(
                id=entry["id"],
                name=entry["name"],
                category=entry["category"],
                level=entry["level"],
                item_count=counts[skill_id],
            )
            for skill_id, entry in levels.items()
            if entry["category"] == category
        ]
        visible.sort(key=lambda entry: entry.name)
        ordered.append(ResumeSkillGroupOut(category=category, skills=visible))
    return ordered


async def _fetch_items(
    db: Database, user_id: UUID, item_id: UUID | None = None
) -> list[ResumeItemOut]:
    async with db.user_connection(user_id) as conn:
        if item_id is None:
            rows = await (
                await conn.execute(
                    ITEM_SELECT.format(where="where user_id = %s"),
                    (user_id,),
                )
            ).fetchall()
        else:
            rows = await (
                await conn.execute(
                    ITEM_SELECT.format(
                        where="where user_id = %s and id = %s"
                    ),
                    (user_id, item_id),
                )
            ).fetchall()

        if not rows:
            return []

        ids = [row["id"] for row in rows]
        skill_rows = await (
            await conn.execute(SKILL_SELECT, (ids, user_id))
        ).fetchall()
        skills_by_item: dict[UUID, list[dict[str, Any]]] = defaultdict(list)
        for skill in skill_rows:
            skills_by_item[skill["resume_item_id"]].append(skill)

        return [
            _to_item_out(row, skills_by_item.get(row["id"], [])) for row in rows
        ]


async def fetch_items(
    db: Database, user_id: UUID, item_id: UUID | None = None
) -> list[ResumeItemOut]:
    """Public alias for reading a user's master-resume items with skills."""
    return await _fetch_items(db, user_id, item_id)


async def _ensure_skills(
    conn: AsyncConnection, skills: list[ResumeItemSkillIn]
) -> None:
    if not skills:
        return
    ids = [skill.skill_id for skill in skills]
    rows = await (
        await conn.execute(
            "select id from resume_skill_catalog where id = any(%s)",
            (ids,),
        )
    ).fetchall()
    known = {row["id"] for row in rows}
    unknown = sorted(set(ids) - known)
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown resume skills: {', '.join(unknown)}",
        )


async def _replace_skills(
    conn: AsyncConnection,
    user_id: UUID,
    item_id: UUID,
    skills: list[ResumeItemSkillIn],
) -> None:
    await conn.execute(
        "delete from resume_item_skills "
        "where resume_item_id = %s and user_id = %s",
        (item_id, user_id),
    )
    for skill in skills:
        await conn.execute(
            """
            insert into resume_item_skills
                (user_id, resume_item_id, skill_id, level)
            values (%s, %s, %s, %s::smallint)
            """,
            (user_id, item_id, skill.skill_id, skill.level),
        )


def _item_params(payload: ResumeItemIn) -> tuple[Any, ...]:
    return (
        payload.kind,
        payload.title,
        payload.organization,
        payload.location,
        payload.start_date,
        payload.end_date,
        payload.is_current,
        payload.summary,
        payload.bullets,
        payload.tags,
        payload.url,
        payload.metric,
        payload.metric_how_measured,
        payload.metric_link,
    )


@router.get("", response_model=ResumeResponse)
async def get_resume(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> ResumeResponse:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        catalog, catalog_groups = await _fetch_catalog(conn)

    items = await _fetch_items(db, user.id)
    readiness_items = [
        {
            "kind": item.kind,
            "title": item.title,
            "end_date": item.end_date,
            "url": item.url,
            "metric": item.metric,
            "metric_how_measured": item.metric_how_measured,
            "skills": {skill.id: skill.level for skill in item.skills},
        }
        for item in items
    ]
    archetypes = [
        {
            **entry,
            "checks": [
                ChecklistItemOut(**check) for check in entry["checks"]
            ],
        }
        for entry in build_readiness(readiness_items)
    ]

    return ResumeResponse(
        items=items,
        skill_groups=_skill_groups(items, catalog),
        catalog=catalog_groups,
        archetypes=archetypes,
    )


@router.get("/items/{item_id}", response_model=ResumeItemOut)
async def get_resume_item(
    item_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> ResumeItemOut:
    db: Database = request.app.state.db
    items = await _fetch_items(db, user.id, item_id)
    if not items:
        raise HTTPException(status_code=404, detail="Resume item not found")
    return items[0]


@router.post(
    "/items",
    response_model=ResumeItemOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_resume_item(
    payload: ResumeItemIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ResumeItemOut:
    item_id: UUID | None = None
    async with db.user_connection(user.id) as conn:
        await _ensure_skills(conn, payload.skills)
        row = await (
            await conn.execute(
                INSERT_ITEM, (user.id, *_item_params(payload))
            )
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=500, detail="Could not create item")
        item_id = row["id"]
        await _replace_skills(conn, user.id, item_id, payload.skills)
    items = await _fetch_items(request.app.state.db, user.id, item_id)
    if not items:
        raise HTTPException(status_code=500, detail="Could not load created item")
    return items[0]


@router.patch("/items/{item_id}", response_model=ResumeItemOut)
async def update_resume_item(
    item_id: UUID,
    payload: ResumeItemIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ResumeItemOut:
    async with db.user_connection(user.id) as conn:
        await _ensure_skills(conn, payload.skills)
        row = await (
            await conn.execute(
                UPDATE_ITEM,
                (*_item_params(payload), item_id, user.id),
            )
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Resume item not found")
        await _replace_skills(conn, user.id, item_id, payload.skills)
    items = await _fetch_items(request.app.state.db, user.id, item_id)
    if not items:
        raise HTTPException(status_code=404, detail="Resume item not found")
    return items[0]


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_resume_item(
    item_id: UUID,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> None:
    async with db.user_connection(user.id) as conn:
        result = await conn.execute(
            "delete from resume_items where id = %s and user_id = %s",
            (item_id, user.id),
        )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Resume item not found")
