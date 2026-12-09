from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..eligibility import evaluate_eligibility
from ..profile_data import fetch_profile, fetch_resume_levels, fetch_tracked_levels
from ..schemas import (
    CompanyLeadItemOut,
    CompanyListResponse,
    CompanyOut,
    CompanyProfileOut,
    CompanyRoleOut,
    CompanySkillEvidenceOut,
    CompanySkillOut,
    CompanyStoryOut,
    CompBandOut,
    EligibilityOut,
    FacetItem,
    ProcessNoteOut,
    RoleOut,
    SkillResourceOut,
)
from ..skills import (
    SKILL_LEVEL_SOURCES,
    effective_level,
    level_source,
    readiness_summary,
    your_level,
)

router = APIRouter()


def get_db(request: Request) -> Database:
    return request.app.state.db


KIND_ORDER = {
    "experience": 10,
    "project": 20,
    "research": 30,
    "achievement": 40,
    "certification": 50,
    "education": 60,
}


def _build_resume_items(rows: list[Any]) -> list[dict[str, Any]]:
    items: dict[str, dict[str, Any]] = {}
    for row in rows:
        item = items.setdefault(
            row["item_id"],
            {
                "id": row["item_id"],
                "kind": row["kind"],
                "title": row["title"],
                "organization": row["organization"],
                "bullets": row["bullets"] or [],
                "skills": {},
            },
        )
        item["skills"][row["skill_id"]] = max(
            item["skills"].get(row["skill_id"], 0),
            int(row["level"]),
        )
    return list(items.values())


def _pick_bullet(bullets: list[str], keywords: list[str]) -> str | None:
    for bullet in bullets:
        lowered = bullet.casefold()
        if any(keyword.casefold() in lowered for keyword in keywords if keyword):
            return bullet
    return bullets[0] if bullets else None


def _evidence_for_skill(
    skill_id: str,
    skill_name: str,
    resume_keywords: list[str],
    items: list[dict[str, Any]],
) -> list[CompanySkillEvidenceOut]:
    sources = set(SKILL_LEVEL_SOURCES.get(skill_id, (skill_id,)))
    candidates: list[tuple[int, dict[str, Any]]] = []
    for item in items:
        matched = sources.intersection(item["skills"])
        if matched:
            candidates.append(
                (max(int(item["skills"][source]) for source in matched), item)
            )
    candidates.sort(
        key=lambda pair: (
            -pair[0],
            KIND_ORDER.get(pair[1]["kind"], 99),
            pair[1]["title"].casefold(),
        )
    )
    return [
        CompanySkillEvidenceOut(
            id=item["id"],
            kind=item["kind"],
            title=item["title"],
            bullet=_pick_bullet(
                item["bullets"],
                [skill_name, *resume_keywords],
            ),
        )
        for _level, item in candidates[:2]
    ]


def _lead_items(
    skills: list[CompanySkillOut],
    items: list[dict[str, Any]],
) -> list[CompanyLeadItemOut]:
    targets = {
        skill.skill_id: (skill.name, skill.target_level)
        for skill in skills
    }
    catalog_to_company: dict[str, set[str]] = {}
    for company_skill_id in targets:
        for catalog_id in SKILL_LEVEL_SOURCES.get(
            company_skill_id, (company_skill_id,)
        ):
            catalog_to_company.setdefault(catalog_id, set()).add(
                company_skill_id
            )

    leads: list[CompanyLeadItemOut] = []
    for item in items:
        matched: dict[str, int] = {}
        for catalog_id, level in item["skills"].items():
            for company_skill_id in catalog_to_company.get(catalog_id, ()):
                matched[company_skill_id] = max(
                    matched.get(company_skill_id, 0),
                    int(level),
                )
        if not matched:
            continue
        score = sum(
            min(level, targets[company_skill_id][1])
            for company_skill_id, level in matched.items()
        )
        matched_names = sorted(
            (targets[company_skill_id][0] for company_skill_id in matched),
            key=str.casefold,
        )
        leads.append(
            CompanyLeadItemOut(
                id=item["id"],
                kind=item["kind"],
                title=item["title"],
                organization=item["organization"],
                matched_skills=matched_names[:4],
                level=max(matched.values()),
                score=score,
            )
        )
    leads.sort(
        key=lambda lead: (
            -lead.score,
            -lead.level,
            KIND_ORDER.get(lead.kind, 99),
            lead.title.casefold(),
        )
    )
    return leads[:3]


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


@router.get("/{company_id}", response_model=CompanyProfileOut)
async def get_company_profile(
    company_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> CompanyProfileOut:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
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
        resume_levels = await fetch_resume_levels(conn, user.id)
        tracked_levels = await fetch_tracked_levels(conn, user.id)
        resume_skill_rows = await (
            await conn.execute(
                """
                select ri.id::text as item_id, ri.kind, ri.title,
                       ri.organization, ri.bullets, ris.skill_id, ris.level
                from resume_items ri
                join resume_item_skills ris
                    on ris.resume_item_id = ri.id
                   and ris.user_id = ri.user_id
                where ri.user_id = %s
                order by ri.kind asc, ri.sort_order asc, ri.created_at asc
                """,
                (user.id,),
            )
        ).fetchall()
        linked_story_rows = await (
            await conn.execute(
                """
                select st.id::text as id, st.title, st.tags, st.value,
                       ri.title as resume_item_title,
                       case
                           when st.bullet_index is not null
                           then ri.bullets[st.bullet_index + 1]
                       end as resume_bullet
                from prep_stories st
                left join resume_items ri
                    on ri.id = st.resume_item_id and ri.user_id = st.user_id
                where st.user_id = %s
                  and (
                    st.company_id = %s
                    or exists (
                        select 1
                        from unnest(st.tags) as tag
                        where lower(tag) = lower(%s)
                    )
                  )
                order by st.created_at desc
                limit 10
                """,
                (user.id, company_id, company["name"]),
            )
        ).fetchall()
        applicant = await fetch_profile(conn, user.id)

    items = _build_resume_items(resume_skill_rows)
    skills: list[CompanySkillOut] = []
    for row in skill_rows:
        target = int(row["target_level"])
        resume = your_level(row["skill_id"], resume_levels)
        tracked = tracked_levels.get(row["skill_id"])
        joined = effective_level(
            row["skill_id"], resume_levels, tracked_levels
        )
        resume_keywords = row["resume_keywords"] or []
        skills.append(
            CompanySkillOut(
                skill_id=row["skill_id"],
                name=row["name"],
                category=row["category"],
                target_level=target,
                your_level=joined,
                resume_level=resume,
                tracked_level=tracked,
                level_source=level_source(resume, tracked),
                gap=max(target - joined, 0),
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
                resume_keywords=resume_keywords,
                evidence=_evidence_for_skill(
                    row["skill_id"],
                    row["name"],
                    resume_keywords,
                    items,
                ),
            )
        )

    keywords: list[str] = []
    seen_keywords: set[str] = set()
    for skill in skills:
        for keyword in skill.resume_keywords:
            if keyword not in seen_keywords:
                seen_keywords.add(keyword)
                keywords.append(keyword)

    requirements = [
        (row["skill_id"], int(row["target_level"])) for row in skill_rows
    ]
    readiness, earned, total_target = readiness_summary(
        requirements, resume_levels, tracked_levels
    )
    lead_items = _lead_items(skills, items)
    linked_stories = [
        CompanyStoryOut(
            id=row["id"],
            title=row["title"],
            tags=row["tags"] or [],
            value=row["value"],
            resume_item_title=row["resume_item_title"],
            resume_bullet=row["resume_bullet"],
        )
        for row in linked_story_rows
    ]
    eligibility_verdict = evaluate_eligibility(
        dict(eligibility) if eligibility else None,
        applicant,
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
        eligibility_verdict=eligibility_verdict,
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
        lead_items=lead_items,
        linked_stories=linked_stories,
        readiness_score=readiness,
        readiness_earned=earned,
        readiness_total=total_target,
    )
