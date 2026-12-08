from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..relevance import rank_resume_items
from ..schemas import (
    JDArchetypeOut,
    JDCompanyOut,
    TailorJdOut,
    TailorPreviewOut,
)
from ..tailor_context import load_tailor_context
from .resume import fetch_items

router = APIRouter()


@router.get("/{company_id}", response_model=TailorPreviewOut)
async def tailor_preview(
    company_id: str,
    request: Request,
    page_budget: int = Query(default=1, ge=1, le=2),
    jd_id: UUID | None = Query(default=None),
    _user: AuthenticatedUser = Depends(require_user),
) -> TailorPreviewOut:
    db: Database = request.app.state.db
    context = await load_tailor_context(db, company_id, jd_id)
    comparison = context["comparison"]
    cycle = context["cycle"]
    keywords = context["keywords"]

    items = await fetch_items(db)
    ranked = rank_resume_items(
        items=[item.model_dump() for item in items],
        requirements=comparison["requirements"],
        keywords=keywords,
        cycle=cycle,
        page_budget=page_budget,
    )

    jd_row = context["jd_row"]
    jd_out = None
    if jd_row is not None:
        jd_out = TailorJdOut(
            id=str(jd_row["id"]),
            title=jd_row["title"],
            employment_type=jd_row["employment_type"],
            source_type=jd_row["source_type"],
            created_at=jd_row["created_at"],
        )

    return TailorPreviewOut(
        company=JDCompanyOut(**comparison["company"]),
        jd=jd_out,
        archetype=JDArchetypeOut(**comparison["archetype"]),
        requirements=comparison["requirements"],
        jd_keywords=keywords[:60],
        cycle=cycle,
        page_budget=page_budget,
        line_capacity=ranked["line_capacity"],
        items=ranked["items"],
        summary=ranked["summary"],
    )
