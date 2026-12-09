from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..profile_data import PROFILE_COLUMNS, fetch_profile
from ..schemas import ProfileIdentityIn, ProfileIn, ProfileOut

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
    user: AuthenticatedUser = Depends(require_user),
) -> ProfileOut:
    async with request.app.state.db.user_connection(user.id) as conn:
        row = await fetch_profile(conn, user.id)
    return ProfileOut(**row) if row else ProfileOut()


@router.put("", response_model=ProfileOut)
async def update_profile(
    payload: ProfileIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> ProfileOut:
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                f"""
                insert into applicant_profile
                    (user_id, tenth_percent, twelfth_percent, cgpa,
                     active_backlogs, graduation_date, branch, updated_at)
                values (%s, %s, %s, %s, %s, %s, %s, now())
                on conflict (user_id) do update set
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
                    user.id,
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


@router.put("/identity", response_model=ProfileOut)

async def update_identity(
    payload: ProfileIdentityIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> ProfileOut:
    """Replace resume contact fields without touching academic eligibility data."""
    db = get_writer_db(request)
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                f"""
                insert into applicant_profile
                    (user_id, full_name, email, phone, location, github_url,
                     linkedin_url, portfolio_url, updated_at)
                values (%s, %s, %s, %s, %s, %s, %s, %s, now())
                on conflict (user_id) do update set
                    full_name = excluded.full_name,
                    email = excluded.email,
                    phone = excluded.phone,
                    location = excluded.location,
                    github_url = excluded.github_url,
                    linkedin_url = excluded.linkedin_url,
                    portfolio_url = excluded.portfolio_url,
                    updated_at = now()
                returning {PROFILE_COLUMNS}
                """,
                (
                    user.id,
                    payload.full_name,
                    payload.email,
                    payload.phone,
                    payload.location,
                    payload.github_url,
                    payload.linkedin_url,
                    payload.portfolio_url,
                ),
            )
        ).fetchone()
        if row is not None:
            await conn.execute(
                """
                update users
                set onboarded_at = coalesce(onboarded_at, now())
                where id = %s
                """,
                (user.id,),
            )
    if row is None:
        raise HTTPException(status_code=500, detail="Profile could not be saved")
    return ProfileOut(**row)
