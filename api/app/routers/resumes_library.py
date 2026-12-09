from __future__ import annotations

import re
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..render import generate_files
from ..schemas import SavedResumeDetailOut, SavedResumeListOut, SavedResumeOut
from ..snapshots import SnapshotError, document_from_dict
from .resume import get_writer_db

router = APIRouter()

SAVED_COLUMNS = """
id, company_id, mode, page_count, prompt, created_at, snapshot,
coalesce(snapshot->'company'->>'name', 'Unknown company') as company_name,
coalesce(snapshot->>'source', 'master') as source,
coalesce(snapshot->'document'->>'filename_base', 'Resume') as filename_base,
coalesce((snapshot->'stats'->>'item_count')::int, 0) as item_count,
coalesce((snapshot->'stats'->>'bullet_count')::int, 0) as bullet_count,
coalesce((snapshot->'stats'->>'section_count')::int, 0) as section_count,
coalesce((snapshot->'stats'->>'skill_count')::int, 0) as skill_count
"""


def _saved(row: dict[str, Any]) -> SavedResumeOut:
    return SavedResumeOut(
        id=str(row["id"]),
        company_id=str(row["company_id"]) if row["company_id"] else None,
        company_name=row["company_name"],
        mode=row["mode"],
        page_count=int(row["page_count"]),
        prompt=row["prompt"],
        source=row["source"],
        created_at=row["created_at"],
        item_count=int(row["item_count"]),
        bullet_count=int(row["bullet_count"]),
        section_count=int(row["section_count"]),
        skill_count=int(row["skill_count"]),
        filename_base=row["filename_base"],
    )


@router.get("", response_model=SavedResumeListOut)
async def list_saved_resumes(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> SavedResumeListOut:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        rows = await (
            await conn.execute(
                f"""
                select {SAVED_COLUMNS}
                from tailored_resumes
                where user_id = %s
                order by created_at desc
                """,
                (user.id,),
            )
        ).fetchall()
    return SavedResumeListOut(items=[_saved(row) for row in rows])


@router.get("/{resume_id}", response_model=SavedResumeDetailOut)
async def get_saved_resume(
    resume_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> SavedResumeDetailOut:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                f"""
                select {SAVED_COLUMNS}
                from tailored_resumes
                where id = %s and user_id = %s
                """,
                (resume_id, user.id),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Saved resume not found")
    return SavedResumeDetailOut(**_saved(row).model_dump(), snapshot=row["snapshot"])


@router.get("/{resume_id}/download")
async def download_saved_resume(
    resume_id: UUID,
    request: Request,
    file_format: Literal["pdf", "docx"] = Query(default="pdf", alias="format"),
    user: AuthenticatedUser = Depends(require_user),
) -> Response:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        row = await (
            await conn.execute(
                """
                select id, page_count, snapshot
                from tailored_resumes
                where id = %s and user_id = %s
                """,
                (resume_id, user.id),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Saved resume not found")

    try:
        document = document_from_dict((row["snapshot"] or {}).get("document"))
    except SnapshotError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    try:
        pdf_bytes, docx_bytes, _pages, _layout = generate_files(
            document, int(row["page_count"])
        )
    except Exception as exc:  # noqa: BLE001 - do not leak document details
        raise HTTPException(
            status_code=500, detail="The saved resume could not be regenerated."
        ) from exc

    payload = pdf_bytes if file_format == "pdf" else docx_bytes
    media_type = (
        "application/pdf"
        if file_format == "pdf"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    base = re.sub(r"[^A-Za-z0-9._-]+", "-", document.filename_base).strip("-")
    filename = f"{base or 'Resume'}.{file_format}"
    return Response(
        content=payload,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_saved_resume(
    resume_id: UUID,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> None:
    async with db.user_connection(user.id) as conn:
        result = await conn.execute(
            "delete from tailored_resumes where id = %s and user_id = %s",
            (resume_id, user.id),
        )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Saved resume not found")
