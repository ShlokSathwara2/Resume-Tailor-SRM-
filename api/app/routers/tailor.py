from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..jd_merge import merge_jd
from ..profile_data import fetch_profile, fetch_resume_levels
from ..relevance import rank_resume_items
from ..schemas import (
    JDArchetypeOut,
    JDCompanyOut,
    TailorJdOut,
    TailorPreviewOut,
)
from .resume import fetch_items

router = APIRouter()

BASE_PARSED: dict[str, Any] = {
    "title": None,
    "employment_type": "unknown",
    "seniority": "unknown",
    "location": None,
    "work_mode": "unknown",
    "required_skills": [],
    "preferred_skills": [],
    "mentioned_skills": [],
    "tools": [],
    "eligibility": {},
    "requirement_headings": [],
    "warnings": [],
    "confidence": "low",
}


@router.get("/{company_id}", response_model=TailorPreviewOut)
async def tailor_preview(
    company_id: str,
    request: Request,
    page_budget: int = Query(default=1, ge=1, le=2),
    jd_id: UUID | None = Query(default=None),
    _user: AuthenticatedUser = Depends(require_user),
) -> TailorPreviewOut:
    db: Database = request.app.state.db

    async with db.connection() as conn:
        company_row = await (
            await conn.execute(
                """
                select id, name, slug, segment, tier
                from companies
                where id = %s
                """,
                (company_id,),
            )
        ).fetchone()
        if company_row is None:
            raise HTTPException(status_code=404, detail="Company not found")
        company = dict(company_row)

        override_rows = await (
            await conn.execute(
                """
                select sr.skill_id, sr.target_level, s.name, s.category
                from skill_requirements sr
                join skills s on s.id = sr.skill_id
                where sr.company_id = %s
                order by s.category asc, s.name asc
                """,
                (company_id,),
            )
        ).fetchall()
        overrides = [dict(row) for row in override_rows]

        jd_row = None
        if jd_id is not None:
            jd_row = await (
                await conn.execute(
                    """
                    select id, title, employment_type, source_type, parsed, created_at
                    from jd_parses
                    where id = %s and company_id = %s
                    """,
                    (jd_id, company_id),
                )
            ).fetchone()
            if jd_row is None:
                raise HTTPException(
                    status_code=404,
                    detail="Saved JD not found for this company",
                )
        else:
            jd_row = await (
                await conn.execute(
                    """
                    select id, title, employment_type, source_type, parsed, created_at
                    from jd_parses
                    where company_id = %s
                    order by created_at desc
                    limit 1
                    """,
                    (company_id,),
                )
            ).fetchone()

        profile_row = await fetch_profile(conn)
        resume_levels = await fetch_resume_levels(conn)

    parsed = dict(BASE_PARSED)
    if jd_row is not None:
        stored = jd_row["parsed"] if isinstance(jd_row["parsed"], dict) else {}
        parsed = {**BASE_PARSED, **stored}

    comparison = merge_jd(
        parsed,
        company=company,
        overrides=overrides,
        profile=dict(profile_row) if profile_row else {},
        resume_levels=resume_levels,
    )

    employment = parsed.get("employment_type")
    cycle = employment if employment in {"intern", "fte"} else "unknown"

    keywords: list[str] = []
    seen: set[str] = set()
    for keyword in [
        *comparison["jd_keywords"],
        *(requirement["name"] for requirement in comparison["requirements"]),
    ]:
        cleaned = str(keyword).strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            keywords.append(cleaned)

    items = await fetch_items(db)
    ranked = rank_resume_items(
        items=[item.model_dump() for item in items],
        requirements=comparison["requirements"],
        keywords=keywords,
        cycle=cycle,
        page_budget=page_budget,
    )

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
