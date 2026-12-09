from __future__ import annotations

from collections import defaultdict
from uuid import UUID

from fastapi import APIRouter, Depends, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..eligibility import evaluate_eligibility
from ..priority import score_target
from ..profile_data import fetch_profile, fetch_resume_levels, fetch_tracked_levels
from ..schemas import (
    ProfileOut,
    TargetCycleOut,
    TargetOut,
    TargetsResponse,
)
from ..skills import readiness_summary

router = APIRouter()

TOP_LIMIT = 20


def get_db(request: Request) -> Database:
    return request.app.state.db


def _role_cycle(cycle: str) -> str | None:
    if cycle == "intern":
        return "intern"
    if cycle in {"fte", "ppo"}:
        return "fte"
    return None


@router.get("", response_model=TargetsResponse)
async def list_targets(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> TargetsResponse:
    db: Database = request.app.state.db
    async with db.user_connection(user.id) as conn:
        profile_row = await fetch_profile(conn, user.id)
        companies = await (
            await conn.execute(
                """
                select id, name, slug, segment, tier, batches
                from companies
                order by tier asc, name asc
                """
            )
        ).fetchall()
        roles = await (
            await conn.execute(
                """
                select company_id, batch, title, cycle, role_family
                from company_roles
                where is_cse = true
                """
            )
        ).fetchall()
        comp_rows = await (
            await conn.execute(
                """
                select company_id, batch, kind, low, high, flag,
                       source_type, notes
                from comp_bands
                """
            )
        ).fetchall()
        rule_rows = await (
            await conn.execute(
                """
                select company_id, min_10th, min_12th, min_cgpa, either_or,
                       max_backlogs, branches, notes, source_type,
                       last_verified
                from eligibility_rules
                """
            )
        ).fetchall()
        skill_rows = await (
            await conn.execute(
                """
                select company_id, skill_id, target_level
                from skill_requirements
                """
            )
        ).fetchall()
        process_rows = await (
            await conn.execute(
                """
                select company_id, count(*)::int as count
                from company_process_notes
                group by company_id
                """
            )
        ).fetchall()
        resume_levels = await fetch_resume_levels(conn, user.id)
        tracked_levels = await fetch_tracked_levels(conn, user.id)

    profile = dict(profile_row) if profile_row else {}
    companies_by_id = {row["id"]: row for row in companies}

    comps_by_company: dict[UUID, list[dict]] = defaultdict(list)
    for row in comp_rows:
        comps_by_company[row["company_id"]].append(dict(row))

    rules_by_company: dict[UUID, dict] = {
        row["company_id"]: dict(row) for row in rule_rows
    }

    requirements_by_company: dict[UUID, list[tuple[str, int]]] = defaultdict(list)
    for row in skill_rows:
        requirements_by_company[row["company_id"]].append(
            (row["skill_id"], int(row["target_level"]))
        )

    readiness_by_company: dict[UUID, int | None] = {}
    for company_id, requirements in requirements_by_company.items():
        readiness_by_company[company_id] = readiness_summary(
            requirements, resume_levels, tracked_levels
        )[0]

    researched_companies = {
        row["company_id"]: row["count"] > 0 for row in process_rows
    }

    role_groups: dict[tuple[UUID, str, str, str], set[int]] = defaultdict(set)
    for row in roles:
        cycle = _role_cycle(row["cycle"])
        if cycle is None:
            continue
        key = (
            row["company_id"],
            cycle,
            row["title"],
            row["role_family"],
        )
        role_groups[key].add(int(row["batch"]))

    grouped_roles: dict[tuple[UUID, str], list[tuple[str, str, set[int]]]] = (
        defaultdict(list)
    )
    for (company_id, cycle, title, role_family), batches in role_groups.items():
        grouped_roles[(company_id, cycle)].append(
            (title, role_family, batches)
        )

    graduation_date = profile.get("graduation_date")
    graduation_year = (
        graduation_date.year if graduation_date is not None else 2028
    )
    cycle_specs = (
        (
            "intern",
            f"{graduation_year - 1} interns",
            graduation_year - 1,
            "stipend_month",
        ),
        (
            "fte",
            f"{graduation_year} FTE",
            graduation_year,
            "ctc_lpa",
        ),
    )

    cycles: list[TargetCycleOut] = []
    for cycle_key, label, target_year, comp_kind in cycle_specs:
        candidates: list[dict] = []
        for (company_id, cycle), role_choices in grouped_roles.items():
            if cycle != cycle_key:
                continue
            company = companies_by_id.get(company_id)
            if company is None:
                continue

            eligibility = evaluate_eligibility(
                rules_by_company.get(company_id),
                profile,
            )
            readiness_score = readiness_by_company.get(company_id)
            company_batches = [
                int(batch) for batch in (company["batches"] or [])
            ]

            best: dict | None = None
            for title, role_family, role_batches in role_choices:
                scoring = score_target(
                    role_family=role_family,
                    batches=company_batches or sorted(role_batches),
                    comp_bands=comps_by_company.get(company_id, []),
                    comp_kind=comp_kind,
                    readiness_score=readiness_score,
                    eligibility_status=eligibility["status"],
                )
                band = scoring["comp_band"]
                candidate = {
                    "company_id": str(company_id),
                    "company_name": company["name"],
                    "company_slug": company["slug"],
                    "segment": company["segment"],
                    "tier": company["tier"],
                    "company_batches": sorted(company_batches, reverse=True),
                    "role_title": title,
                    "role_family": role_family,
                    "role_batches": sorted(role_batches, reverse=True),
                    "other_roles": max(len(role_choices) - 1, 0),
                    "score": scoring["score"],
                    "factors": scoring["factors"],
                    "eligibility": eligibility,
                    "readiness_score": readiness_score,
                    "comp_label": scoring["comp_label"],
                    "comp_flag": band["flag"] if band else None,
                    "comp_source": band["source_type"] if band else None,
                    "comp_batch": band["batch"] if band else None,
                    "researched": researched_companies.get(company_id, False),
                }
                if best is None or candidate["score"] > best["score"]:
                    best = candidate

            if best is not None:
                candidates.append(best)

        status_counts = defaultdict(int)
        for candidate in candidates:
            status_counts[candidate["eligibility"]["status"]] += 1

        ranked = [
            candidate
            for candidate in candidates
            if candidate["eligibility"]["status"] != "not_eligible"
        ]
        ranked.sort(
            key=lambda candidate: (
                -candidate["score"],
                candidate["tier"],
                candidate["company_name"],
                candidate["role_title"],
            )
        )
        top = ranked[:TOP_LIMIT]
        for index, candidate in enumerate(top, start=1):
            candidate["rank"] = index

        cycles.append(
            TargetCycleOut(
                key=cycle_key,
                label=label,
                target_year=target_year,
                items=[TargetOut(**candidate) for candidate in top],
                scored_count=len(candidates),
                eligible_count=status_counts.get("eligible", 0),
                borderline_count=status_counts.get("borderline", 0),
                unknown_count=status_counts.get("unknown", 0),
                not_eligible_count=status_counts.get("not_eligible", 0),
            )
        )

    return TargetsResponse(
        profile=ProfileOut(**profile) if profile else ProfileOut(),
        cycles=cycles,
    )
