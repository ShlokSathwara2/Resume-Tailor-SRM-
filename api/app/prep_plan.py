from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from typing import Any

# ---------------------------------------------------------------------------
# Phase 8 weekly plan generator
#
# The generator intentionally does not invent a second curriculum. DSA, system
# design and MLOps blocks tell the applicant to continue the track they already
# use. Target companies only steer the weighting and add a dossier-review block.
# ---------------------------------------------------------------------------

PRODUCT_SEGMENTS = {
    "Product / Global Tech",
    "Data / Analytics / AI",
    "EdTech / Consumer",
    "Semiconductor / Electronics",
}

CONSULTING_SEGMENTS = {
    "Consulting / Big 4",
    "BFSI / GCC",
    "IT Services / SI",
    "FMCG / Retail",
    "Core / Auto / Manufacturing",
}

WEIGHTS: dict[str, dict[str, int]] = {
    "product": {
        "dsa": 45,
        "system-design": 15,
        "core-cs": 10,
        "sql": 10,
        "aptitude": 5,
        "project": 5,
    },
    "consulting": {
        "dsa": 25,
        "sql": 25,
        "aptitude": 20,
        "behavioural": 15,
        "core-cs": 5,
    },
    "balanced": {
        "dsa": 35,
        "sql": 15,
        "system-design": 10,
        "core-cs": 10,
        "aptitude": 10,
        "project": 10,
    },
}

TRACK_ORDER = {
    "dsa": 10,
    "sql": 20,
    "system-design": 30,
    "core-cs": 40,
    "aptitude": 50,
    "mlops": 60,
    "project": 70,
    "behavioural": 80,
    "company": 90,
    "mock": 100,
    "other": 110,
}

# A weekly plan should not put a four-hour SQL block on one day. Excess minutes
# move to DSA, which is the common denominator across every track.
TRACK_CAPS = {
    "sql": 90,
    "system-design": 120,
    "core-cs": 60,
    "aptitude": 60,
    "project": 60,
    "behavioural": 60,
    "mlops": 60,
}

DAY_LABELS = {
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
    7: "Sun",
}


@dataclass(frozen=True)
class CompanyInput:
    id: str
    name: str
    segment: str
    tier: int = 3


def resolve_focus(segments: Iterable[str], requested: str) -> str:
    """Resolve auto-focus from the selected companies' segments.

    Ties stay on the product track because DSA is the common denominator across
    both product and consulting processes.
    """
    if requested in {"product", "consulting", "balanced"}:
        return requested

    product = 0
    consulting = 0
    for segment in segments:
        if segment in PRODUCT_SEGMENTS:
            product += 1
        elif segment in CONSULTING_SEGMENTS:
            consulting += 1

    if product == 0 and consulting == 0:
        return "balanced"
    return "consulting" if consulting > product else "product"


def _round5(value: float) -> int:
    return int(round(value / 5.0)) * 5


def _task(
    *,
    track: str,
    title: str,
    detail: str,
    minutes: int,
    day_of_week: int,
    company_id: str | None = None,
) -> dict[str, Any]:
    return {
        "track": track,
        "title": title,
        "detail": detail,
        "minutes": minutes,
        "day_of_week": day_of_week,
        "company_id": company_id,
    }


def _dsa_tasks(minutes: int) -> list[dict[str, Any]]:
    sessions = 1 if minutes <= 90 else 2 if minutes <= 180 else 3 if minutes <= 270 else 4
    chunk = minutes // sessions
    minute_chunks = [chunk] * sessions
    minute_chunks[-1] += minutes - sum(minute_chunks)

    problems_total = max(2, round(minutes / 15))
    problem_chunk = problems_total // sessions
    problem_chunks = [problem_chunk] * sessions
    problem_chunks[-1] += problems_total - sum(problem_chunks)

    days = [1, 3, 5, 6][:sessions]
    tasks: list[dict[str, Any]] = []
    for index, (minutes_part, problems) in enumerate(
        zip(minute_chunks, problem_chunks, strict=True),
        start=1,
    ):
        suffix = f" · session {index}/{sessions}" if sessions > 1 else ""
        tasks.append(
            _task(
                track="dsa",
                title=f"DSA: {problems} timed problems{suffix}",
                detail=(
                    "Continue your existing DSA roadmap. Log each attempt and "
                    "review every miss before the next session."
                ),
                minutes=minutes_part,
                day_of_week=days[index - 1],
            )
        )
    return tasks


def _simple_tasks(track: str, minutes: int) -> list[dict[str, Any]]:
    if track == "sql":
        sets = 2 if minutes >= 45 else 1
        return [
            _task(
                track="sql",
                title=f"SQL: {sets} timed set{'s' if sets != 1 else ''}",
                detail=(
                    "Joins, aggregation and window functions. Time-box each set, "
                    "then review the misses."
                ),
                minutes=minutes,
                day_of_week=2,
            )
        ]
    if track == "system-design":
        return [
            _task(
                track="system-design",
                title="System design: one primer topic",
                detail=(
                    "Continue your existing system-design track. Pick one topic, "
                    "draw the components and defend the trade-offs."
                ),
                minutes=minutes,
                day_of_week=4,
            )
        ]
    if track == "core-cs":
        return [
            _task(
                track="core-cs",
                title="Core CS: one topic (OS / DBMS / CN)",
                detail="One topic, then five recall questions without notes.",
                minutes=minutes,
                day_of_week=3,
            )
        ]
    if track == "aptitude":
        return [
            _task(
                track="aptitude",
                title="Aptitude: one timed set",
                detail=(
                    "Use IndiaBix or PrepInsta. Review every miss; STEP and "
                    "Haveloc gates are first-class here."
                ),
                minutes=minutes,
                day_of_week=6,
            )
        ]
    if track == "project":
        return [
            _task(
                track="project",
                title="Project: ship one visible improvement",
                detail="README, demo, or one user-visible fix. Keep the proof linkable.",
                minutes=minutes,
                day_of_week=6,
            )
        ]
    if track == "behavioural":
        return [
            _task(
                track="behavioural",
                title="Behavioural: rehearse one STAR story",
                detail=(
                    "Pick a story from the story bank, then tighten situation → "
                    "action → result without adding new claims."
                ),
                minutes=minutes,
                day_of_week=4,
            )
        ]
    if track == "mlops":
        return [
            _task(
                track="mlops",
                title="MLOps: one track session",
                detail=(
                    "Continue your existing MLOps track. Capture one artifact, "
                    "note or experiment result."
                ),
                minutes=minutes,
                day_of_week=5,
            )
        ]
    if track == "mock":
        return [
            _task(
                track="mock",
                title="Mock interview: one full round",
                detail="Log the outcome in Mocks so readiness stays honest.",
                minutes=minutes,
                day_of_week=7,
            )
        ]
    return [
        _task(
            track="other",
            title="Prep: one focused block",
            detail="Choose one task and finish it without context switching.",
            minutes=minutes,
            day_of_week=6,
        )
    ]


def generate_tasks(
    *,
    week_start: date,
    hours_available: int,
    companies: Iterable[CompanyInput] = (),
    focus: str = "auto",
    include_mlops: bool = False,
) -> tuple[str, list[dict[str, Any]]]:
    """Return (resolved_mode, blocks) for one week.

    The caller supplies the Monday. Blocks never carry an ID or a DB status;
    the route inserts them as generated, todo blocks.
    """
    if week_start.weekday() != 0:
        raise ValueError("week_start must be a Monday")

    company_list = sorted(
        companies,
        key=lambda company: (company.tier, company.name.casefold()),
    )
    mode = resolve_focus((company.segment for company in company_list), focus)
    total = hours_available * 60

    # Reserve the mock first so a short week cannot drop it as a tiny remainder.
    mock_minutes = min(60, max(30, _round5(total * 0.10)))
    remaining = total - mock_minutes
    weights = WEIGHTS[mode]
    weight_total = sum(weights.values())

    minutes: dict[str, int] = {
        track: _round5(remaining * weight / weight_total)
        for track, weight in weights.items()
    }
    minutes["mock"] = mock_minutes

    # Small remainders are not useful blocks; fold them into DSA.
    for track in list(minutes):
        if track != "mock" and minutes[track] < 15:
            minutes.pop(track)
    adjustment = total - sum(minutes.values())
    minutes["dsa"] = minutes.get("dsa", 0) + adjustment
    if minutes["dsa"] < 15:
        # Short consulting weeks can under-cut DSA after folding. Keep DSA real.
        need = 15 - minutes["dsa"]
        for track in ("mock", "sql", "aptitude", "behavioural"):
            if need <= 0:
                break
            if track in minutes and minutes[track] - need >= 15:
                minutes[track] -= need
                minutes["dsa"] += need
                need = 0

    for track, cap in TRACK_CAPS.items():
        excess = minutes.get(track, 0) - cap
        if excess > 0:
            minutes[track] = cap
            minutes["dsa"] = minutes.get("dsa", 0) + excess

    # Optional track-aware blocks are explicit user choices, never assumptions.
    if include_mlops:
        mlops_minutes = 60 if total >= 360 else 30
        if minutes.get("dsa", 0) - mlops_minutes >= 45:
            minutes["mlops"] = mlops_minutes
            minutes["dsa"] -= mlops_minutes

    if company_list:
        per_company = 30
        if minutes.get("dsa", 0) - per_company >= 45:
            minutes["company"] = per_company
            minutes["dsa"] -= per_company

    tasks: list[dict[str, Any]] = []
    for track, block_minutes in minutes.items():
        if block_minutes < 15:
            continue
        if track == "dsa":
            tasks.extend(_dsa_tasks(block_minutes))
        elif track == "company":
            continue
        else:
            tasks.extend(_simple_tasks(track, block_minutes))

    # A company block is named by the first selected target; the rest still
    # steer focus weight through their segments.
    if minutes.get("company") and company_list:
        company = company_list[0]
        tasks.append(
            _task(
                track="company",
                title=f"Company prep: {company.name}",
                detail=(
                    "Review the dossier, top gaps and one project deep-dive. "
                    "This is a reading and rehearsal block, not a new claim."
                ),
                minutes=minutes["company"],
                day_of_week=5,
                company_id=company.id,
            )
        )

    tasks.sort(
        key=lambda task: (
            task["day_of_week"],
            TRACK_ORDER.get(task["track"], 99),
            task["title"],
        )
    )
    for index, task in enumerate(tasks):
        task["sort_order"] = (index + 1) * 10

    return mode, tasks
