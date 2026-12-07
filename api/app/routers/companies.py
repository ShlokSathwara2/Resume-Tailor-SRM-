from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..schemas import CompanyListResponse, CompanyOut, FacetItem, RoleOut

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
