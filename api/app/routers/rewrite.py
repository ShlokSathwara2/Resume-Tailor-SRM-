from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..rewrite import rewrite_item_bullets
from ..schemas import (
    JDArchetypeOut,
    RewritePreviewIn,
    RewritePreviewOut,
)
from ..tailor_context import load_tailor_context
from .resume import fetch_items

router = APIRouter()


async def _skill_lexicon(db: Database) -> set[str]:
    async with db.connection() as conn:
        rows = await (
            await conn.execute(
                """
                select name from resume_skill_catalog
                union
                select name from skills
                """
            )
        ).fetchall()
    return {
        str(row["name"]).strip()
        for row in rows
        if str(row["name"] or "").strip()
    }


@router.post("", response_model=RewritePreviewOut)
async def rewrite_preview(
    payload: RewritePreviewIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> RewritePreviewOut:
    """Suggest bullet rewrites for one item. Read-only: nothing is persisted."""
    db: Database = request.app.state.db
    settings = request.app.state.settings

    items = await fetch_items(db, user.id, payload.item_id)
    if not items:
        raise HTTPException(status_code=404, detail="Resume item not found")
    item = items[0].model_dump()

    context = await load_tailor_context(
        db, user.id, str(payload.company_id), payload.jd_id
    )
    comparison = context["comparison"]

    result = await rewrite_item_bullets(
        item=item,
        keywords=context["keywords"],
        archetype_key=comparison["archetype"]["key"],
        requested_style=payload.style,
        requested_provider=payload.provider,
        settings=settings,
        skill_lexicon=await _skill_lexicon(db),
    )

    return RewritePreviewOut(
        item_id=str(payload.item_id),
        item_title=item["title"],
        archetype=JDArchetypeOut(**comparison["archetype"]),
        style=result["style"],
        formula=result["formula"],
        tense=result["tense"],
        provider=result["provider"],
        bullets=result["bullets"],
        notes=result["notes"],
    )
