from __future__ import annotations

from typing import Any, Literal

from .eligibility import evaluate_eligibility
from .skills import your_level

LevelSource = Literal[
    "live_jd_required",
    "live_jd_preferred",
    "live_jd_mentioned",
    "company_override",
    "archetype",
    "default",
]
RequirementStatus = Literal["meets", "gap", "missing"]

SOURCE_PRIORITY: dict[str, int] = {
    "live_jd_required": 0,
    "live_jd_preferred": 1,
    "live_jd_mentioned": 2,
    "company_override": 3,
    "archetype": 4,
    "default": 5,
}

SOURCE_LABELS: dict[str, str] = {
    "live_jd_required": "Live JD · required",
    "live_jd_preferred": "Live JD · preferred",
    "live_jd_mentioned": "Live JD · mentioned",
    "company_override": "Company override",
    "archetype": "Archetype baseline",
    "default": "Default",
}

ARCHETYPE_PROFILES: dict[str, dict[str, Any]] = {
    "product-sde": {
        "label": "Product / SDE",
        "levels": {
            "dsa": 3,
            "oop": 3,
            "dbms": 2,
            "os": 2,
            "cn": 2,
            "system-design": 2,
            "backend": 2,
            "frontend": 2,
            "git": 2,
            "testing": 2,
            "communication": 2,
            "agile": 2,
        },
    },
    "bfsi-gcc": {
        "label": "BFSI / GCC",
        "levels": {
            "dbms": 3,
            "java": 3,
            "python": 3,
            "dsa": 2,
            "oop": 2,
            "cloud": 2,
            "data-analysis": 2,
            "security": 2,
            "communication": 2,
            "agile": 2,
        },
    },
    "consulting": {
        "label": "Consulting / Big 4",
        "levels": {
            "communication": 3,
            "business": 3,
            "data-analysis": 3,
            "dbms": 3,
            "aptitude": 3,
            "agile": 2,
            "python": 2,
            "oop": 2,
        },
    },
    "it-services": {
        "label": "IT Services / SI",
        "levels": {
            "java": 3,
            "python": 3,
            "oop": 3,
            "dbms": 3,
            "dsa": 2,
            "testing": 2,
            "git": 2,
            "agile": 2,
            "communication": 2,
            "cloud": 2,
            "frontend": 2,
            "backend": 2,
        },
    },
    "data-ai": {
        "label": "Data / Analytics / AI",
        "levels": {
            "python": 3,
            "ml": 3,
            "genai": 2,
            "data-analysis": 2,
            "data-engineering": 2,
            "dbms": 2,
            "dsa": 2,
            "communication": 2,
        },
    },
    "cybersecurity": {
        "label": "Cybersecurity",
        "levels": {
            "security": 3,
            "cn": 3,
            "linux": 3,
            "python": 2,
            "os": 2,
            "cloud": 2,
            "devops": 2,
            "testing": 2,
            "communication": 2,
        },
    },
    "core-semiconductor": {
        "label": "Core / Semiconductor",
        "levels": {
            "embedded": 3,
            "c": 3,
            "cpp": 3,
            "os": 2,
            "core-engineering": 2,
            "system-design": 2,
        },
    },
}

SEGMENT_ARCHETYPE: dict[str, str] = {
    "Product / Global Tech": "product-sde",
    "BFSI / GCC": "bfsi-gcc",
    "Consulting / Big 4": "consulting",
    "Data / Analytics / AI": "data-ai",
    "IT Services / SI": "it-services",
    "Semiconductor / Electronics": "core-semiconductor",
    "EdTech / Consumer": "product-sde",
    "FMCG / Retail": "product-sde",
    "Healthcare / Pharma": "product-sde",
    "Core / Auto / Manufacturing": "core-semiconductor",
    "Others / Niche": "product-sde",
}

DEFAULT_LEVELS: dict[str, int] = {
    "communication": 2,
    "dsa": 2,
    "oop": 2,
    "dbms": 2,
    "git": 2,
    "agile": 2,
}


def infer_archetype(title: str | None) -> tuple[str, str]:
    lowered = (title or "").lower()
    if any(word in lowered for word in ("security", "cyber", "soc", "penetration")):
        return "cybersecurity", "role title"
    if any(
        word in lowered
        for word in ("data", "analyst", "scientist", "machine learning", "ml", "ai ")
    ):
        return "data-ai", "role title"
    if any(word in lowered for word in ("consult", "business", "finance", "strategy")):
        return "consulting", "role title"
    if any(word in lowered for word in ("test", "qa", "sdet", "support")):
        return "it-services", "role title"
    return "product-sde", "role title"


def resolve_archetype(
    company: dict[str, Any] | None,
    title: str | None,
) -> tuple[str, str]:
    if company and company.get("segment"):
        key = SEGMENT_ARCHETYPE.get(str(company["segment"]))
        if key:
            return key, f"company segment: {company['segment']}"
    return infer_archetype(title)


def _skill_lookup(parsed: dict[str, Any]) -> dict[str, dict[str, Any]]:
    lookup: dict[str, dict[str, Any]] = {}
    for key in ("required_skills", "preferred_skills", "mentioned_skills"):
        for skill in parsed.get(key, []):
            lookup.setdefault(
                skill["skill_id"],
                {"name": skill["name"], "category": skill["category"]},
            )
    return lookup


def _add_candidate(
    candidates: dict[str, dict[str, Any]],
    skill_id: str,
    name: str,
    category: str,
    target_level: int,
    level_source: LevelSource,
    jd_signal: str | None,
    why: str,
) -> None:
    if skill_id in candidates:
        return
    candidates[skill_id] = {
        "skill_id": skill_id,
        "name": name,
        "category": category,
        "target_level": target_level,
        "level_source": level_source,
        "jd_signal": jd_signal,
        "why": why,
    }


def _graduation_check(
    parsed: dict[str, Any],
    profile: dict[str, Any],
) -> tuple[dict[str, Any] | None, str | None]:
    years = parsed.get("eligibility", {}).get("graduation_years") or []
    if not years:
        return None, None
    graduation = profile.get("graduation_date")
    required = " / ".join(str(year) for year in years)
    if graduation is None:
        return (
            {
                "label": "Graduation batch",
                "required": required,
                "actual": "—",
                "passed": None,
                "state": "missing",
                "note": "missing from profile",
            },
            "missing",
        )
    actual_year = graduation.year if hasattr(graduation, "year") else None
    if actual_year is None:
        return (
            {
                "label": "Graduation batch",
                "required": required,
                "actual": "—",
                "passed": None,
                "state": "missing",
                "note": "missing from profile",
            },
            "missing",
        )
    passed = actual_year in years
    return (
        {
            "label": "Graduation batch",
            "required": required,
            "actual": str(actual_year),
            "passed": passed,
            "state": "pass" if passed else "fail",
            "note": "matches the JD batch" if passed else "outside the JD batch",
        },
        "pass" if passed else "fail",
    )


def merge_jd(
    parsed: dict[str, Any],
    *,
    company: dict[str, Any] | None,
    overrides: list[dict[str, Any]],
    profile: dict[str, Any] | None,
    resume_levels: dict[str, int],
) -> dict[str, Any]:
    profile = dict(profile or {})
    archetype_key, archetype_reason = resolve_archetype(company, parsed.get("title"))
    archetype = ARCHETYPE_PROFILES.get(
        archetype_key,
        {"label": archetype_key, "levels": {}},
    )
    archetype_levels: dict[str, int] = archetype["levels"]

    candidates: dict[str, dict[str, Any]] = {}
    skill_lookup = _skill_lookup(parsed)

    for skill in parsed.get("required_skills", []):
        _add_candidate(
            candidates,
            skill["skill_id"],
            skill["name"],
            skill["category"],
            3,
            "live_jd_required",
            "required",
            "The live JD lists this as required (L3).",
        )
    for skill in parsed.get("preferred_skills", []):
        _add_candidate(
            candidates,
            skill["skill_id"],
            skill["name"],
            skill["category"],
            2,
            "live_jd_preferred",
            "preferred",
            "The live JD lists this as preferred (L2).",
        )
    for skill in parsed.get("mentioned_skills", []):
        _add_candidate(
            candidates,
            skill["skill_id"],
            skill["name"],
            skill["category"],
            2,
            "live_jd_mentioned",
            "mentioned",
            "The live JD mentions this in the role context (L2).",
        )

    for override in overrides:
        skill_id = override["skill_id"]
        target = int(override["target_level"])
        name = override.get("name") or skill_lookup.get(skill_id, {}).get(
            "name", skill_id
        )
        category = override.get("category") or skill_lookup.get(skill_id, {}).get(
            "category", "Other"
        )
        if skill_id in candidates:
            # Live-JD precedence wins over the stored company override.
            continue
        _add_candidate(
            candidates,
            skill_id,
            name,
            category,
            target,
            "company_override",
            None,
            f"The stored company override sets this at L{target}.",
        )

    for skill_id, target in archetype_levels.items():
        if skill_id in candidates:
            continue
        details = skill_lookup.get(skill_id, {})
        _add_candidate(
            candidates,
            skill_id,
            details.get("name", skill_id.replace("-", " ").title()),
            details.get("category", "Archetype baseline"),
            int(target),
            "archetype",
            None,
            f"The {archetype['label']} baseline sets this at L{target}.",
        )

    requirements: list[dict[str, Any]] = []
    for candidate in candidates.values():
        yours = your_level(candidate["skill_id"], resume_levels)
        gap = max(candidate["target_level"] - yours, 0)
        if yours >= candidate["target_level"]:
            status: RequirementStatus = "meets"
        elif yours > 0:
            status = "gap"
        else:
            status = "missing"
        requirements.append(
            {
                **candidate,
                "target_level": int(candidate["target_level"]),
                "your_level": yours,
                "gap": gap,
                "status": status,
            }
        )

    requirements.sort(
        key=lambda item: (
            SOURCE_PRIORITY[item["level_source"]],
            -item["gap"],
            item["category"],
            item["name"],
        )
    )

    eligibility_rule = {
        "min_cgpa": parsed.get("eligibility", {}).get("min_cgpa"),
        "max_backlogs": parsed.get("eligibility", {}).get("max_backlogs"),
        "branches": parsed.get("eligibility", {}).get("branches") or None,
        "source_type": "live-jd",
        "notes": "Extracted from the live JD. Values not found are left unknown.",
    }
    eligibility_verdict = evaluate_eligibility(eligibility_rule, profile)
    graduation_check, graduation_state = _graduation_check(parsed, profile)
    if graduation_check:
        eligibility_verdict["checks"].append(graduation_check)
        if graduation_state == "fail":
            eligibility_verdict["status"] = "not_eligible"
            eligibility_verdict["reason"] = (
                "Does not meet: Graduation batch "
                f"{graduation_check['actual']} vs {graduation_check['required']}."
            )
        elif graduation_state == "missing" and eligibility_verdict["status"] == "eligible":
            eligibility_verdict["status"] = "unknown"
            eligibility_verdict["reason"] = (
                "Missing graduation date for the JD batch check."
            )

    required_count = sum(
        1 for item in requirements if item["level_source"] == "live_jd_required"
    )
    preferred_count = sum(
        1 for item in requirements if item["level_source"] == "live_jd_preferred"
    )
    gap_count = sum(1 for item in requirements if item["status"] != "meets")
    missing_count = sum(1 for item in requirements if item["status"] == "missing")

    keywords: list[str] = []
    seen_keywords: set[str] = set()
    for tool in parsed.get("tools", []):
        if tool["name"] not in seen_keywords:
            seen_keywords.add(tool["name"])
            keywords.append(tool["name"])
    for skill in [
        *parsed.get("required_skills", []),
        *parsed.get("preferred_skills", []),
        *parsed.get("mentioned_skills", []),
    ]:
        if skill["name"] not in seen_keywords:
            seen_keywords.add(skill["name"])
            keywords.append(skill["name"])

    company_out = None
    if company:
        company_out = {
            "id": str(company["id"]),
            "name": company["name"],
            "slug": company["slug"],
            "segment": company["segment"],
            "tier": int(company["tier"]),
        }

    return {
        "company": company_out,
        "archetype": {
            "key": archetype_key,
            "label": archetype["label"],
            "reason": archetype_reason,
        },
        "requirements": requirements,
        "jd_keywords": keywords[:40],
        "eligibility_verdict": eligibility_verdict,
        "summary": {
            "required_count": required_count,
            "preferred_count": preferred_count,
            "gap_count": gap_count,
            "missing_count": missing_count,
            "tool_count": len(parsed.get("tools", [])),
        },
        "source_labels": SOURCE_LABELS,
    }
