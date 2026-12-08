from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..profile_data import PROFILE_COLUMNS, fetch_profile
from ..schemas import ProfileIn, ProfileOut

router = APIRouter()


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Profile editing is not configured on this deployment.",
        )
    return db


@router.get("", response_model=ProfileOut)
async def get_profile(
    request: Request,
    _user: AuthenticatedUser = Depends(require_user),
) -> ProfileOut:
    async with request.app.state.db.connection() as conn:
        row = await fetch_profile(conn)
    return ProfileOut(**row) if row else ProfileOut()


@router.put("", response_model=ProfileOut)
async def update_profile(
    payload: ProfileIn,
    request: Request,
    _user: AuthenticatedUser = Depends(require_user),
) -> ProfileOut:
    db = get_writer_db(request)
    async with db.connection() as conn:
        async with conn.transaction():
            row = await (
                await conn.execute(
                    f"""
                    insert into applicant_profile
                        (id, tenth_percent, twelfth_percent, cgpa,
                         active_backlogs, graduation_date, branch, updated_at)
                    values (1, %s, %s, %s, %s, %s, %s, now())
                    on conflict (id) do update set
                        tenth_percent = excluded.tenth_percent,
                        twelfth_percent = excluded.twelfth_percent,
                        cgpa = excluded.cgpa,
                        active_backlogs = excluded.active_backlogs,
                        graduation_date = excluded.graduation_date,
                        branch = excluded.branch,
                        updated_at = now()
                    returning {PROFILE_COLUMNS}
                    """,
                    (
                        payload.tenth_percent,
                        payload.twelfth_percent,
                        payload.cgpa,
                        payload.active_backlogs,
                        payload.graduation_date,
                        payload.branch,
                    ),
                )
            ).fetchone()
    if row is None:
        raise HTTPException(status_code=500, detail="Profile could not be saved")
    return ProfileOut(**row)
