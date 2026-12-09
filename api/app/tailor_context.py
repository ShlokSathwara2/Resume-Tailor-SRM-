from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import HTTPException

from .db import Database
from .jd_merge import merge_jd
from .profile_data import fetch_profile, fetch_resume_levels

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


async def load_tailor_context(
    db: Database,
    user_id: UUID,
    company_id: str,
    jd_id: UUID | None = None,
) -> dict[str, Any]:
    """Load the company/JD context used by tailoring and rewriting.

    Read-only: this never writes to ``resume_items`` or ``jd_parses``.
    """
    async with db.user_connection(user_id) as conn:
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
                    where id = %s and company_id = %s and user_id = %s
                    """,
                    (jd_id, company_id, user_id),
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
                    where company_id = %s and user_id = %s
                    order by created_at desc
                    limit 1
                    """,
                    (company_id, user_id),
                )
            ).fetchone()

        profile_row = await fetch_profile(conn, user_id)
        resume_levels = await fetch_resume_levels(conn, user_id)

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

    return {
        "company": company,
        "jd_row": jd_row,
        "profile": dict(profile_row) if profile_row else {},
        "parsed": parsed,
        "comparison": comparison,
        "cycle": cycle,
        "keywords": keywords,
    }
