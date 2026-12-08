from __future__ import annotations

from typing import Any, Literal

Cycle = Literal["intern", "fte", "unknown"]

LINE_CAPACITY: dict[int, int] = {1: 38, 2: 74}

KIND_ORDER: dict[str, dict[str, int]] = {
    "intern": {
        "project": 0,
        "experience": 1,
        "research": 2,
        "education": 3,
        "achievement": 4,
        "certification": 5,
    },
    "fte": {
        "experience": 0,
        "project": 1,
        "research": 2,
        "education": 3,
        "achievement": 4,
        "certification": 5,
    },
    "unknown": {
        "experience": 0,
        "project": 1,
        "research": 2,
        "education": 3,
        "achievement": 4,
        "certification": 5,
    },
}

SOURCE_WEIGHT: dict[str, float] = {
    "live_jd_required": 1.35,
    "live_jd_preferred": 1.15,
    "live_jd_mentioned": 1.0,
    "company_override": 1.1,
    "archetype": 0.85,
    "default": 0.7,
}

PROOF_KINDS = {"project", "experience", "research"}


def _item_text(item: dict[str, Any]) -> str:
    parts = [
        str(item.get("title") or ""),
        str(item.get("organization") or ""),
        str(item.get("summary") or ""),
        " ".join(str(value) for value in item.get("bullets") or []),
        " ".join(str(value) for value in item.get("tags") or []),
        " ".join(
            str(skill.get("name") or "")
            for skill in item.get("skills") or []
        ),
    ]
    return " ".join(parts).lower()


def _estimated_lines(item: dict[str, Any]) -> int:
    kind = str(item.get("kind") or "")
    bullets = item.get("bullets") or []
    if kind in PROOF_KINDS:
        return 2 + min(len(bullets), 3)
    return 2


def _requirement_score(
    item: dict[str, Any],
    requirements: list[dict[str, Any]],
) -> tuple[float, list[dict[str, Any]]]:
    requirements_by_id = {
        str(requirement["skill_id"]): requirement
        for requirement in requirements
    }
    total_weight = 0.0
    matched_weight = 0.0
    matches: list[dict[str, Any]] = []

    for requirement in requirements:
        target = max(int(requirement.get("target_level") or 1), 1)
        source = str(requirement.get("level_source") or "default")
        total_weight += SOURCE_WEIGHT.get(source, 0.7) * target

    for skill in item.get("skills") or []:
        requirement = requirements_by_id.get(str(skill.get("id")))
        if requirement is None:
            continue
        target = max(int(requirement.get("target_level") or 1), 1)
        level = max(int(skill.get("level") or 0), 0)
        source = str(requirement.get("level_source") or "default")
        weight = SOURCE_WEIGHT.get(source, 0.7) * target
        matched_weight += weight * min(level / target, 1.0)
        matches.append(
            {
                "skill_id": str(requirement["skill_id"]),
                "name": str(requirement.get("name") or requirement["skill_id"]),
                "level": level,
                "target_level": target,
                "source": source,
                "weight": weight,
            }
        )

    matches.sort(key=lambda match: (-match["weight"], match["name"]))
    if total_weight <= 0:
        return 0.0, matches
    return min(matched_weight / total_weight, 1.0), matches


def _keyword_matches(
    text: str,
    keywords: list[str],
) -> list[str]:
    seen: set[str] = set()
    hits: list[str] = []
    for keyword in keywords:
        cleaned = keyword.strip()
        if len(cleaned) < 2 or cleaned.lower() in seen:
            continue
        seen.add(cleaned.lower())
        if cleaned.lower() in text:
            hits.append(cleaned)
    return hits


def _proof_score(item: dict[str, Any]) -> int:
    score = 0
    if item.get("metric"):
        score += 6
    if item.get("metric_how_measured"):
        score += 5
    if item.get("url") or item.get("metric_link"):
        score += 4
    return score


def _reasons(
    matched_requirements: list[dict[str, Any]],
    keyword_hits: list[str],
    item: dict[str, Any],
) -> list[str]:
    reasons: list[str] = []
    if matched_requirements:
        names = ", ".join(
            f"{match['name']} L{match['level']}"
            for match in matched_requirements[:3]
        )
        reasons.append(f"Matches {names}.")
    else:
        reasons.append("No direct overlap with the target requirement set.")

    if keyword_hits:
        reasons.append(
            f"Mirrors {len(keyword_hits)} JD keyword"
            f"{'' if len(keyword_hits) == 1 else 's'}."
        )

    if item.get("metric") and item.get("metric_how_measured"):
        reasons.append("Metric has a measurement method.")
    elif item.get("metric"):
        reasons.append("Metric still needs a measurement method.")

    if item.get("url") or item.get("metric_link"):
        reasons.append("Proof link attached.")

    return reasons[:4]


def rank_resume_items(
    *,
    items: list[dict[str, Any]],
    requirements: list[dict[str, Any]],
    keywords: list[str],
    cycle: Cycle,
    page_budget: int,
) -> dict[str, Any]:
    """Score and select master-resume items for one company/JD.

    This is deliberately deterministic: requirement overlap, keyword mirrors and
    proof quality. No item text is rewritten and no master-resume row is touched.
    """
    budget = 1 if page_budget == 1 else 2
    capacity = LINE_CAPACITY[budget]
    order = KIND_ORDER[cycle]
    ranked: list[dict[str, Any]] = []

    for item in items:
        text = _item_text(item)
        coverage, matched = _requirement_score(item, requirements)
        keyword_hits = _keyword_matches(text, keywords)
        keyword_ratio = min(len(keyword_hits) / 8, 1.0)
        score = round(
            coverage * 60 + keyword_ratio * 25 + _proof_score(item),
            1,
        )
        ranked.append(
            {
                "id": str(item["id"]),
                "kind": str(item["kind"]),
                "title": str(item["title"]),
                "organization": item.get("organization"),
                "summary": item.get("summary"),
                "bullets": item.get("bullets") or [],
                "tags": item.get("tags") or [],
                "url": item.get("url"),
                "metric": item.get("metric"),
                "metric_how_measured": item.get("metric_how_measured"),
                "skills": [
                    {
                        "id": str(skill["id"]),
                        "name": str(skill["name"]),
                        "category": str(skill["category"]),
                        "level": int(skill["level"]),
                    }
                    for skill in item.get("skills") or []
                ],
                "score": score,
                "matched_requirements": [
                    {
                        "skill_id": match["skill_id"],
                        "name": match["name"],
                        "level": match["level"],
                        "target_level": match["target_level"],
                    }
                    for match in matched[:8]
                ],
                "keyword_hits": keyword_hits[:8],
                "reasons": _reasons(matched, keyword_hits, item),
                "estimated_lines": _estimated_lines(item),
                "suggested_keep": False,
                "suggested_rank": 0,
            }
        )

    ranked.sort(
        key=lambda item: (
            order.get(item["kind"], 99),
            -float(item["score"]),
            item["title"].lower(),
        )
    )

    selected_ids: set[str] = set()
    used_lines = 0

    # Education is the structural anchor. Keep it even when the rest of the
    # page is under heavy selection pressure.
    for item in ranked:
        if item["kind"] == "education":
            selected_ids.add(item["id"])
            used_lines += int(item["estimated_lines"])

    for item in ranked:
        if item["id"] in selected_ids:
            continue
        if used_lines + int(item["estimated_lines"]) <= capacity:
            selected_ids.add(item["id"])
            used_lines += int(item["estimated_lines"])

    for index, item in enumerate(ranked, start=1):
        item["suggested_rank"] = index
        item["suggested_keep"] = item["id"] in selected_ids

    kept = sum(1 for item in ranked if item["suggested_keep"])
    return {
        "cycle": cycle,
        "page_budget": budget,
        "line_capacity": capacity,
        "items": ranked,
        "summary": {
            "total_count": len(ranked),
            "kept_count": kept,
            "dropped_count": len(ranked) - kept,
            "selected_lines": used_lines,
            "line_capacity": capacity,
            "over_budget": used_lines > capacity,
        },
    }
