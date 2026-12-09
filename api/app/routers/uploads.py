from __future__ import annotations

import hashlib
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import Response
from psycopg.types.json import Jsonb

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..llm_extract import recheck_with_provider
from ..resume_importer import (
    MAX_UPLOAD_BYTES,
    ResumeImportError,
    extract_resume_text,
    parse_resume_text,
)
from ..schemas import (
    UploadImportIn,
    UploadImportOut,
    UploadListOut,
    UploadOut,
    UploadRecheckIn,
    UploadRecheckOut,
    UploadSummaryOut,
)
from .resume import INSERT_ITEM, _ensure_skills, _item_params, _replace_skills
from .resume import get_writer_db

router = APIRouter()

SUMMARY_COLUMNS = """
id, filename, mime_type, is_master, created_at, raw_text, parsed,
char_length(raw_text) as text_chars,
coalesce(jsonb_array_length(parsed->'items'), 0) as item_count,
coalesce(jsonb_array_length(parsed->'warnings'), 0) as warning_count,
(original_bytes is not null) as has_original
"""


def _summary(row: dict[str, Any]) -> UploadSummaryOut:
    return UploadSummaryOut(
        id=str(row["id"]),
        filename=row["filename"],
        mime_type=row["mime_type"],
        is_master=bool(row["is_master"]),
        created_at=row["created_at"],
        text_chars=int(row["text_chars"]),
        item_count=int(row["item_count"]),
        warning_count=int(row["warning_count"]),
        has_original=bool(row.get("has_original")),
    )


def _detail(row: dict[str, Any]) -> UploadOut:
    return UploadOut(
        **_summary(row).model_dump(),
        raw_text=row["raw_text"],
        parsed=row["parsed"] or {},
    )


async def _load(
    db: Database, user_id: UUID, upload_id: UUID
) -> dict[str, Any] | None:
    async with db.user_connection(user_id) as conn:
        return await (
            await conn.execute(
                f"select {SUMMARY_COLUMNS} from resume_uploads "
                "where id = %s and user_id = %s",
                (upload_id, user_id),
            )
        ).fetchone()


@router.get("", response_model=UploadListOut)
async def list_uploads(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> UploadListOut:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        rows = await (
            await conn.execute(
                f"""
                select {SUMMARY_COLUMNS}
                from resume_uploads
                where user_id = %s
                order by is_master desc, created_at desc
                """,
                (user.id,),
            )
        ).fetchall()
    return UploadListOut(items=[_summary(row) for row in rows])


@router.post("", response_model=UploadOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    request: Request,
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> UploadOut:
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    filename = (file.filename or "").strip()
    try:
        mime_type, raw_text = extract_resume_text(
            filename=filename or "resume",
            mime_type=file.content_type,
            data=data,
        )
        parsed = parse_resume_text(raw_text)
    except ResumeImportError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        await file.close()

    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                """
                insert into resume_uploads
                    (user_id, filename, mime_type, raw_text, parsed, is_master,
                     original_bytes, original_sha256)
                values
                    (%s, %s, %s, %s, %s, not exists (
                        select 1 from resume_uploads where user_id = %s
                    ), %s, %s)
                returning id
                """,
                (
                    user.id,
                    filename or "resume",
                    mime_type,
                    raw_text,
                    Jsonb(parsed),
                    user.id,
                    data,
                    hashlib.sha256(data).hexdigest(),
                ),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=500, detail="The upload could not be saved.")

    stored = await _load(request.app.state.db, user.id, row["id"])
    if stored is None:
        raise HTTPException(status_code=500, detail="The upload could not be loaded.")
    return _detail(stored)


@router.get("/{upload_id}", response_model=UploadOut)
async def get_upload(
    upload_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> UploadOut:
    row = await _load(request.app.state.db, user.id, upload_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Upload not found")
    return _detail(row)


@router.get("/{upload_id}/original")
async def download_original(
    upload_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> Response:
    """Return the exact uploaded file, preserving its original layout."""
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                """
                select filename, mime_type, original_bytes
                from resume_uploads
                where id = %s and user_id = %s
                """,
                (upload_id, user.id),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Upload not found")
    if row["original_bytes"] is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "This upload was stored before original files were preserved. "
                "Upload it again to download the original layout."
            ),
        )
    safe_name = (
        str(row["filename"])
        .replace('"', "")
        .replace("\r", "")
        .replace("\n", "")
        or "resume"
    )
    return Response(
        content=bytes(row["original_bytes"]),
        media_type=str(row["mime_type"]),
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}"',
            "Cache-Control": "no-store",
        },
    )


@router.post("/{upload_id}/import", response_model=UploadImportOut)
async def import_upload(
    upload_id: UUID,
    payload: UploadImportIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> UploadImportOut:
    """Add reviewed draft items to the master resume.

    The parser never imports silently. The client submits the edited drafts the
    user confirmed, and only those rows are written.
    """
    async with db.user_connection(user.id) as conn:
        existing = await (
            await conn.execute(
                "select id from resume_uploads where id = %s and user_id = %s",
                (upload_id, user.id),
            )
        ).fetchone()
        if existing is None:
            raise HTTPException(status_code=404, detail="Upload not found")

        for item in payload.items:
            await _ensure_skills(conn, item.skills)
            created = await (
                await conn.execute(INSERT_ITEM, (user.id, *_item_params(item)))
            ).fetchone()
            if created is None:
                raise HTTPException(
                    status_code=500, detail="A reviewed item could not be saved."
                )
            await _replace_skills(conn, user.id, created["id"], item.skills)

        await conn.execute(
            """
            update resume_uploads
            set parsed = coalesce(parsed, '{}'::jsonb) || jsonb_build_object(
                'imported_count', %s,
                'imported_at', now()
            )
            where id = %s and user_id = %s
            """,
            (len(payload.items), upload_id, user.id),
        )

    stored = await _load(request.app.state.db, user.id, upload_id)
    if stored is None:
        raise HTTPException(status_code=404, detail="Upload not found")
    return UploadImportOut(
        upload=_summary(stored),
        imported_count=len(payload.items),
        notes=[
            "Only the reviewed drafts you submitted were added to the master resume.",
            "Skills are not attached automatically. Add the skills each imported "
            "item proves in the master resume.",
            "The uploaded file text stays private and is not included in a "
            "generated resume.",
        ],
    )


@router.post("/{upload_id}/recheck", response_model=UploadRecheckOut)
async def recheck_upload(
    upload_id: UUID,
    payload: UploadRecheckIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> UploadRecheckOut:
    """Re-extract a stored upload with an optional LLM reviewer.

    This is review-only. The response is never saved to the master resume by
    this endpoint; the client must submit edited drafts through the normal
    import path.
    """
    row = await _load(request.app.state.db, user.id, upload_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Upload not found")

    settings = request.app.state.settings
    provider_name, result, error = await recheck_with_provider(
        settings, str(row["raw_text"]), payload.provider
    )
    if result is None or provider_name is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "AI-assisted extraction is unavailable. "
                f"{error or 'No provider is configured.'} "
                "The deterministic draft is still available."
            ),
        )

    notes = [
        "AI output can be wrong. Compare every item with the source text before "
        "importing.",
        "Nothing was saved; this screen is still a review draft.",
        *result.notes,
    ]
    return UploadRecheckOut(
        provider=provider_name,
        items=result.items,
        skills=result.skills,
        notes=notes,
    )


@router.delete("/{upload_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_upload(
    upload_id: UUID,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> None:
    async with db.user_connection(user.id) as conn:
        result = await conn.execute(
            "delete from resume_uploads where id = %s and user_id = %s",
            (upload_id, user.id),
        )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Upload not found")
