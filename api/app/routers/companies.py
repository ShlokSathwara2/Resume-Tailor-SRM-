from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..schemas import (
    CompanyListResponse,
    CompanyOut,
    CompanyProfileOut,
    CompanyRoleOut,
    CompanySkillOut,
    CompBandOut,
    EligibilityOut,
    FacetItem,
    ProcessNoteOut,
    RoleOut,
    SkillResourceOut,
)

router = APIRouter()


def get_db(request: Request) -> Database:
    return request.app.state.db


COMPANY_FILTER_SQL = """
with filtered_roles as (
    select company_id, batch, title, cycle, role_family
    from company_roles
    where (%(cse_only)s = false or is_cse = true)
),
role_agg as (
    select
        company_id,
        array_agg(distinct role_family order by role_family) as role_families,
        jsonb_agg(
            jsonb_build_object(
                'batch', batch,
                'title', title,
                'cycle', cycle,
                'role_family', role_family
            )
            order by batch desc, title asc
        ) as roles
    from filtered_roles
    group by company_id
),
matched as (
    select c.id, c.name, c.slug, c.segment, c.tier, c.batches,
           c.listings_count, c.jd_count
    from companies c
    join role_agg ra on ra.company_id = c.id
    where (
        %(q)s = ''
        or position(%(q)s in lower(c.name)) > 0
        or exists (
            select 1
            from company_aliases a
            where a.company_id = c.id
              and position(%(q)s in lower(a.alias)) > 0
        )
    )
      and (%(segment)s::text is null or c.segment = %(segment)s::text)
      and (%(tier)s::smallint is null or c.tier = %(tier)s::smallint)
      and (%(batch)s::smallint is null or %(batch)s::smallint = any(c.batches))
)
"""

COUNT_SQL = COMPANY_FILTER_SQL + "select count(*)::int as total from matched;"

LIST_SQL = (
    COMPANY_FILTER_SQL
    + """
select m.id, m.name, m.slug, m.segment, m.tier, m.batches,
       m.listings_count, m.jd_count,
       ra.role_families, ra.roles,
       exists(select 1 from comp_bands cb where cb.company_id = m.id) as has_comp_band,
       exists(select 1 from eligibility_rules er where er.company_id = m.id) as has_eligibility
from matched m
join role_agg ra on ra.company_id = m.id
order by m.tier asc, m.listings_count desc, m.name asc
limit %(limit)s offset %(offset)s;
"""
)


async def _facets(db: Database) -> dict[str, list[FacetItem]]:
    async with db.connection() as conn:
        segments = await (
            await conn.execute(
                """
                select segment as value, count(*)::int as count
                from companies
                group by segment
                order by count desc, segment asc
                """
            )
        ).fetchall()
        tiers = await (
            await conn.execute(
                """
                select tier as value, count(*)::int as count
                from companies
                group by tier
                order by tier asc
                """
            )
        ).fetchall()
        batches = await (
            await conn.execute(
                """
                select batch as value, count(*)::int as count
                from companies cross join unnest(batches) as batch
                group by batch
                order by batch desc
                """
            )
        ).fetchall()

    return {
        "segments": [FacetItem(value=row["value"], count=row["count"]) for row in segments],
        "tiers": [FacetItem(value=row["value"], count=row["count"]) for row in tiers],
        "batches": [FacetItem(value=row["value"], count=row["count"]) for row in batches],
    }


@router.get("", response_model=CompanyListResponse)
async def list_companies(
    request: Request,
    q: str = Query("", max_length=100),
    segment: str | None = Query(None, max_length=100),
    tier: int | None = Query(None, ge=1, le=3),
    batch: int | None = Query(None, ge=2000, le=2100),
    cse_only: bool = Query(True),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    _user: AuthenticatedUser = Depends(require_user),
) -> CompanyListResponse:
    db: Database = request.app.state.db
    params = {
        "q": q.strip().lower(),
        "segment": segment,
        "tier": tier,
        "batch": batch,
        "cse_only": cse_only,
        "limit": limit,
        "offset": offset,
    }

    async with db.connection() as conn:
        total_row = await (await conn.execute(COUNT_SQL, params)).fetchone()
        rows = await (await conn.execute(LIST_SQL, params)).fetchall()

    total = int(total_row["total"]) if total_row else 0
    items = [
        CompanyOut(
            id=str(row["id"]),
            name=row["name"],
            slug=row["slug"],
            segment=row["segment"],
            tier=row["tier"],
            batches=row["batches"] or [],
            listings_count=row["listings_count"],
            jd_count=row["jd_count"],
            role_families=row["role_families"] or [],
            roles=[RoleOut(**role) for role in (row["roles"] or [])],
            has_comp_band=row["has_comp_band"],
            has_eligibility=row["has_eligibility"],
        )
        for row in rows
    ]

    return CompanyListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
        facets=await _facets(db),
    )


# JD taxonomy skills do not always share an id with the master-resume catalog.
# Treat a proven adjacent skill as evidence for the broader requirement.
SKILL_LEVEL_SOURCES: dict[str, tuple[str, ...]] = {
    "dsa": ("dsa",),
    "oop": ("oop",),
    "dbms": ("dbms", "sql", "sql-server", "mysql"),
    "os": ("os",),
    "cn": ("cn", "network-security"),
    "system-design": ("system-design",),
    "java": ("java",),
    "python": ("python",),
    "cpp": ("cpp",),
    "c": ("c",),
    "javascript": ("javascript", "typescript"),
    "go": ("go",),
    "csharp": ("csharp", "dotnet", "aspnet"),
    "frontend": (
        "frontend",
        "react",
        "nextjs",
        "typescript",
        "tailwind",
        "framer-motion",
        "threejs",
        "html-css",
    ),
    "backend": (
        "backend",
        "fastapi",
        "nodejs",
        "express",
        "spring-boot",
        "dotnet",
        "aspnet",
        "flask",
        "jwt",
        "spring-security",
    ),
    "mobile": ("mobile",),
    "cloud": ("cloud", "azure-ad", "entra-id", "oracle-apex"),
    "devops": ("devops", "github-actions"),
    "linux": ("linux",),
    "git": ("git",),
    "testing": ("testing",),
    "security": ("security", "cybersecurity", "owasp", "network-security"),
    "ml": ("ml", "recommender-systems"),
    "genai": ("genai", "ai-integration", "gemini", "groq", "ollama"),
    "data-engineering": ("data-engineering", "pgvector", "supabase"),
    "data-analysis": ("data-analysis", "openpyxl", "streamlit"),
    "uiux": ("uiux",),
    "agile": ("agile",),
    "communication": ("communication",),
    "aptitude": ("aptitude",),
    "business": ("business",),
    "embedded": ("embedded",),
    "core-engineering": ("core-engineering",),
    "sap": ("sap",),
}


def _your_level(skill_id: str, levels: dict[str, int]) -> int:
    sources = SKILL_LEVEL_SOURCES.get(skill_id, (skill_id,))
    return max((levels.get(source, 0) for source in sources), default=0)


@router.get("/{company_id}", response_model=CompanyProfileOut)
async def get_company_profile(
    company_id: UUID,
    request: Request,
    _user: AuthenticatedUser = Depends(require_user),
) -> CompanyProfileOut:
    db: Database = request.app.state.db
    async with db.connection() as conn:
        company = await (
            await conn.execute(
                """
                select id, name, slug, segment, tier, batches,
                       listings_count, jd_count, notes
                from companies
                where id = %s
                """,
                (company_id,),
            )
        ).fetchone()
        if company is None:
            raise HTTPException(status_code=404, detail="Company not found")

        aliases = [
            row["alias"]
            for row in await (
                await conn.execute(
                    """
                    select alias
                    from company_aliases
                    where company_id = %s
                    order by alias asc
                    """,
                    (company_id,),
                )
            ).fetchall()
        ]
        roles = await (
            await conn.execute(
                """
                select batch, title, cycle, role_family, is_cse, has_jd,
                       source_company
                from company_roles
                where company_id = %s
                order by batch desc, title asc
                """,
                (company_id,),
            )
        ).fetchall()
        comp_bands = await (
            await conn.execute(
                """
                select batch, kind, low, high, flag, source_type, notes
                from comp_bands
                where company_id = %s
                order by batch desc nulls last, kind, low nulls last
                """,
                (company_id,),
            )
        ).fetchall()
        eligibility = await (
            await conn.execute(
                """
                select min_10th, min_12th, min_cgpa, either_or, max_backlogs,
                       branches, notes, source_type, last_verified
                from eligibility_rules
                where company_id = %s
                """,
                (company_id,),
            )
        ).fetchone()
        process_notes = await (
            await conn.execute(
                """
                select stage, detail, platform, duration, source_type,
                       source_ref, confidence, last_verified
                from company_process_notes
                where company_id = %s
                order by sort_order asc, stage asc
                """,
                (company_id,),
            )
        ).fetchall()
        skill_rows = await (
            await conn.execute(
                """
                select sr.skill_id, s.name, s.category, sr.target_level,
                       sr.source_type, sr.source_ref, sr.confidence,
                       sr.last_verified, s.why, s.levels, s.resources,
                       s.resume_keywords
                from skill_requirements sr
                join skills s on s.id = sr.skill_id
                where sr.company_id = %s
                order by s.category asc, s.name asc
                """,
                (company_id,),
            )
        ).fetchall()
        resume_levels = {
            row["skill_id"]: row["level"]
            for row in await (
                await conn.execute(
                    """
                    select skill_id, max(level)::int as level
                    from resume_item_skills
                    group by skill_id
                    """
                )
            ).fetchall()
        }

    skills: list[CompanySkillOut] = []
    for row in skill_rows:
        target = int(row["target_level"])
        yours = _your_level(row["skill_id"], resume_levels)
        skills.append(
            CompanySkillOut(
                skill_id=row["skill_id"],
                name=row["name"],
                category=row["category"],
                target_level=target,
                your_level=yours,
                gap=max(target - yours, 0),
                source_type=row["source_type"],
                source_ref=row["source_ref"],
                confidence=row["confidence"],
                last_verified=row["last_verified"],
                why=row["why"],
                levels=row["levels"] or {},
                resources=[
                    SkillResourceOut(**resource)
                    for resource in (row["resources"] or [])
                ],
                resume_keywords=row["resume_keywords"] or [],
            )
        )

    keywords: list[str] = []
    seen_keywords: set[str] = set()
    for skill in skills:
        for keyword in skill.resume_keywords:
            if keyword not in seen_keywords:
                seen_keywords.add(keyword)
                keywords.append(keyword)

    total_target = sum(skill.target_level for skill in skills)
    earned = sum(
        min(skill.your_level, skill.target_level) for skill in skills
    )
    readiness = (
        round(earned / total_target * 100) if total_target > 0 else None
    )

    return CompanyProfileOut(
        id=str(company["id"]),
        name=company["name"],
        slug=company["slug"],
        segment=company["segment"],
        tier=company["tier"],
        batches=company["batches"] or [],
        listings_count=company["listings_count"],
        jd_count=company["jd_count"],
        notes=company["notes"],
        aliases=aliases,
        roles=[
            CompanyRoleOut(
                batch=row["batch"],
                title=row["title"],
                cycle=row["cycle"],
                role_family=row["role_family"],
                is_cse=row["is_cse"],
                has_jd=row["has_jd"],
                source_company=row["source_company"],
            )
            for row in roles
        ],
        comp_bands=[
            CompBandOut(
                batch=row["batch"],
                kind=row["kind"],
                low=row["low"],
                high=row["high"],
                flag=row["flag"],
                source_type=row["source_type"],
                notes=row["notes"],
            )
            for row in comp_bands
        ],
        eligibility=(
            EligibilityOut(
                min_10th=eligibility["min_10th"],
                min_12th=eligibility["min_12th"],
                min_cgpa=eligibility["min_cgpa"],
                either_or=eligibility["either_or"],
                max_backlogs=eligibility["max_backlogs"],
                branches=eligibility["branches"],
                notes=eligibility["notes"],
                source_type=eligibility["source_type"],
                last_verified=eligibility["last_verified"],
            )
            if eligibility
            else None
        ),
        process_notes=[
            ProcessNoteOut(
                stage=row["stage"],
                detail=row["detail"],
                platform=row["platform"],
                duration=row["duration"],
                source_type=row["source_type"],
                source_ref=row["source_ref"],
                confidence=row["confidence"],
                last_verified=row["last_verified"],
            )
            for row in process_notes
        ],
        skills=skills,
        resume_keywords=keywords,
        readiness_score=readiness,
        readiness_earned=earned,
        readiness_total=total_target,
    )
