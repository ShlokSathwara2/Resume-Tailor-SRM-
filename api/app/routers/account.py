from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from ..auth import AuthenticatedUser, require_user, verify_code
from ..db import Database
from ..schemas import AccountDeleteIn

router = APIRouter()

PERSONAL_TABLES: tuple[tuple[str, str], ...] = (
    ("profile", "applicant_profile"),
    ("resume_items", "resume_items"),
    ("resume_item_skills", "resume_item_skills"),
    ("jd_parses", "jd_parses"),
    ("uploads", "resume_uploads"),
    ("tailored_resumes", "tailored_resumes"),
    ("prep_skill_progress", "prep_skill_progress"),
    ("prep_tasks", "prep_tasks"),
    ("prep_mocks", "prep_mocks"),
    ("prep_stories", "prep_stories"),
    ("applications", "applications"),
    ("application_events", "application_events"),
)


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Account controls are not configured on this deployment.",
        )
    return db


async def _rows(
    conn: Any, table: str, user_id: UUID
) -> list[dict[str, Any]]:
    result = await conn.execute(
        f'select * from "{table}" where user_id = %s',
        (user_id,),
    )
    return [dict(row) for row in await result.fetchall()]


def _without_user_id(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Never inline binary uploads into JSON: the export is text metadata, and
    # the original file stays downloadable from its own review screen.
    return [
        {
            key: value
            for key, value in row.items()
            if key not in {"user_id", "original_bytes"}
        }
        for row in rows
    ]


@router.get("/export")
async def export_account(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> JSONResponse:
    """Return every private row this account owns as a portable JSON file."""
    db: Database = request.app.state.db
    writer = get_writer_db(request)

    async with db.user_connection(user.id) as conn:
        exported: dict[str, list[dict[str, Any]]] = {}
        for key, table in PERSONAL_TABLES:
            exported[key] = _without_user_id(
                await _rows(conn, table, user.id)
            )

    account: dict[str, Any] = {
        "handle": user.handle,
        "display_name": user.display_name,
        "is_owner": user.is_owner,
    }
    async with writer.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                """
                select id, handle, display_name, is_owner, onboarded_at,
                       created_at, updated_at
                from users where id = %s
                """,
                (user.id,),
            )
        ).fetchone()
    if row is not None:
        account = dict(row)

    payload = {
        "export_version": 1,
        "exported_at": datetime.now(timezone.utc),
        "account": account,
        **exported,
    }
    filename = f"resume-tailor-{user.handle}-export.json"
    return JSONResponse(
        content=jsonable_encoder(payload),
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    payload: AccountDeleteIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> None:
    """Hard-delete an invited account and every row that belongs to it.

    The owner row is protected: deleting it would orphan the shared workspace
    and every invite it created. Owners must use the database runbook instead.
    """
    if user.is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="The owner account cannot be deleted from the app.",
        )
    if payload.confirm_handle.strip().lower() != user.handle:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Type your handle exactly to confirm deletion.",
        )

    writer = get_writer_db(request)
    async with writer.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                "select code_hash from users where id = %s",
                (user.id,),
            )
        ).fetchone()
        if row is None or not await asyncio.to_thread(
            verify_code, payload.code, row["code_hash"]
        ):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="The code is incorrect.",
            )
        await conn.execute("delete from users where id = %s", (user.id,))
