from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..schemas import (
    ApplicationEventIn,
    ApplicationEventOut,
    ApplicationEventPatch,
    ApplicationIn,
    ApplicationOut,
    ApplicationPatch,
    TrackerResponse,
    TrackerSummaryOut,
)

router = APIRouter()

APPLICATION_FIELDS = {
    "company_id",
    "company_name",
    "role_title",
    "cycle",
    "stage",
    "applied_on",
    "deadline",
    "location",
    "job_url",
    "notes",
}

EVENT_FIELDS = {
    "kind",
    "title",
    "starts_at",
    "duration_minutes",
    "location",
    "notes",
    "completed",
}


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="The tracker is not configured on this deployment.",
        )
    return db


def _application(row: dict[str, Any]) -> ApplicationOut:
    return ApplicationOut(**row)


def _event(row: dict[str, Any]) -> ApplicationEventOut:
    return ApplicationEventOut(**row)


async def _event_row(
    conn: Any, user_id: UUID, event_id: UUID
) -> dict[str, Any] | None:
    return await (
        await conn.execute(
            """
            select e.*, a.company_name, a.role_title
            from application_events e
            join applications a on a.id = e.application_id
            where e.id = %s and e.user_id = %s
            """,
            (event_id, user_id),
        )
    ).fetchone()


@router.get("", response_model=TrackerResponse)
async def get_tracker(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> TrackerResponse:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        summary_row = await (
            await conn.execute(
                """
                select
                    count(*)::int as total,
                    count(*) filter (
                        where stage not in ('rejected', 'withdrawn')
                    )::int as active,
                    count(*) filter (where stage = 'interview')::int as interviews,
                    count(*) filter (where stage = 'offer')::int as offers
                from applications
                where user_id = %s
                """,
                (user.id,),
            )
        ).fetchone()
        upcoming_row = await (
            await conn.execute(
                """
                select count(*)::int as count
                from application_events
                where user_id = %s
                  and completed = false
                  and starts_at >= now()
                  and starts_at < now() + interval '7 days'
                """,
                (user.id,),
            )
        ).fetchone()
        application_rows = await (
            await conn.execute(
                """
                select id, company_id, company_name, role_title, cycle, stage,
                       applied_on, deadline, location, job_url, notes,
                       created_at, updated_at
                from applications
                where user_id = %s
                order by
                    case stage
                        when 'interview' then 0
                        when 'oa' then 1
                        when 'applied' then 2
                        when 'saved' then 3
                        when 'offer' then 4
                        when 'rejected' then 5
                        else 6
                    end,
                    updated_at desc
                """,
                (user.id,),
            )
        ).fetchall()
        event_rows = await (
            await conn.execute(
                """
                select e.*, a.company_name, a.role_title
                from application_events e
                join applications a on a.id = e.application_id
                where e.user_id = %s
                order by e.starts_at asc
                """,
                (user.id,),
            )
        ).fetchall()

    summary = TrackerSummaryOut(
        total=int(summary_row["total"]) if summary_row else 0,
        active=int(summary_row["active"]) if summary_row else 0,
        interviews=int(summary_row["interviews"]) if summary_row else 0,
        offers=int(summary_row["offers"]) if summary_row else 0,
        upcoming_events=int(upcoming_row["count"]) if upcoming_row else 0,
    )
    return TrackerResponse(
        summary=summary,
        applications=[_application(row) for row in application_rows],
        events=[_event(row) for row in event_rows],
    )


@router.post(
    "/applications",
    response_model=ApplicationOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_application(
    payload: ApplicationIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ApplicationOut:
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                """
                insert into applications
                    (user_id, company_id, company_name, role_title, cycle,
                     stage, applied_on, deadline, location, job_url, notes)
                values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                returning id, company_id, company_name, role_title, cycle,
                          stage, applied_on, deadline, location, job_url,
                          notes, created_at, updated_at
                """,
                (
                    user.id,
                    payload.company_id,
                    payload.company_name,
                    payload.role_title,
                    payload.cycle,
                    payload.stage,
                    payload.applied_on,
                    payload.deadline,
                    payload.location,
                    payload.job_url,
                    payload.notes,
                ),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=500, detail="The application was not saved.")
    return _application(row)


@router.patch("/applications/{application_id}", response_model=ApplicationOut)
async def update_application(
    application_id: UUID,
    payload: ApplicationPatch,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ApplicationOut:
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if key in APPLICATION_FIELDS
    }
    if not changes:
        raise HTTPException(status_code=422, detail="No changes were sent.")
    assignments = ", ".join(f"{key} = %s" for key in changes)
    values = list(changes.values())
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                f"""
                update applications
                set {assignments}, updated_at = now()
                where id = %s and user_id = %s
                returning id, company_id, company_name, role_title, cycle,
                          stage, applied_on, deadline, location, job_url,
                          notes, created_at, updated_at
                """,
                (*values, application_id, user.id),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Application not found")
    return _application(row)


@router.delete(
    "/applications/{application_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def delete_application(
    application_id: UUID,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> None:
    async with db.user_connection(user.id) as conn:
        result = await conn.execute(
            "delete from applications where id = %s and user_id = %s",
            (application_id, user.id),
        )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Application not found")


@router.post(
    "/applications/{application_id}/events",
    response_model=ApplicationEventOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_event(
    application_id: UUID,
    payload: ApplicationEventIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ApplicationEventOut:
    async with db.user_connection(user.id) as conn:
        application = await (
            await conn.execute(
                "select id from applications where id = %s and user_id = %s",
                (application_id, user.id),
            )
        ).fetchone()
        if application is None:
            raise HTTPException(status_code=404, detail="Application not found")
        created = await (
            await conn.execute(
                """
                insert into application_events
                    (user_id, application_id, kind, title, starts_at,
                     duration_minutes, location, notes)
                values (%s, %s, %s, %s, %s, %s, %s, %s)
                returning id
                """,
                (
                    user.id,
                    application_id,
                    payload.kind,
                    payload.title,
                    payload.starts_at,
                    payload.duration_minutes,
                    payload.location,
                    payload.notes,
                ),
            )
        ).fetchone()
        row = (
            await _event_row(conn, user.id, created["id"])
            if created is not None
            else None
        )
    if row is None:
        raise HTTPException(status_code=500, detail="The event was not saved.")
    return _event(row)


@router.patch("/events/{event_id}", response_model=ApplicationEventOut)
async def update_event(
    event_id: UUID,
    payload: ApplicationEventPatch,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> ApplicationEventOut:
    changes = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if key in EVENT_FIELDS
    }
    if not changes:
        raise HTTPException(status_code=422, detail="No changes were sent.")
    assignments = ", ".join(f"{key} = %s" for key in changes)
    values = list(changes.values())
    async with db.user_connection(user.id) as conn:
        updated = await (
            await conn.execute(
                f"""
                update application_events
                set {assignments}, updated_at = now()
                where id = %s and user_id = %s
                returning id
                """,
                (*values, event_id, user.id),
            )
        ).fetchone()
        row = (
            await _event_row(conn, user.id, event_id)
            if updated is not None
            else None
        )
    if row is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return _event(row)


@router.delete("/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(
    event_id: UUID,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> None:
    async with db.user_connection(user.id) as conn:
        result = await conn.execute(
            "delete from application_events where id = %s and user_id = %s",
            (event_id, user.id),
        )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Event not found")
