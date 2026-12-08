from __future__ import annotations

from typing import Any

ROLE_FIT: dict[str, tuple[float, str]] = {
    "Software Engineering": (1.0, "SDE is the default CSE target."),
    "Data / AI / Analytics": (0.95, "Strong CSE-adjacent data target."),
    "Cybersecurity": (0.95, "Strong CSE-adjacent security target."),
    "QA / Testing": (0.8, "Relevant, but narrower than SDE."),
    "Consulting / Analysis": (0.75, "CSE-compatible, less code-heavy."),
    "Engineering Trainee / Other": (0.7, "General engineering role."),
    "Business / Ops": (0.55, "Less aligned with the SDE default."),
    "IT / Support": (0.5, "Lower overlap with product SDE work."),
    "Core Engineering": (0.3, "Core role; kept but ranked lower for CSE."),
}

ELIGIBILITY_FACTORS: dict[str, tuple[float, str]] = {
    "eligible": (1.0, "Meets the known cutoff."),
    "borderline": (0.7, "Near the known cutoff."),
    "unknown": (0.75, "No verified cutoff; kept with a neutral factor."),
    "not_eligible": (0.0, "Does not meet a known cutoff."),
}

CTC_CAP_LPA = 50.0
STIPEND_CAP_MONTH = 200_000.0
NEUTRAL_COMP_FACTOR = 0.55


def _number(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _midpoint(band: dict[str, Any]) -> float | None:
    low = _number(band.get("low"))
    high = _number(band.get("high"))
    if low is None and high is None:
        return None
    if low is None:
        return high
    if high is None:
        return low
    return (low + high) / 2


def _format_value(value: float, kind: str) -> str:
    if kind == "ctc_lpa":
        return f"{value:g} LPA"
    return f"₹{value:,.0f}/month"


def format_band(band: dict[str, Any] | None) -> str:
    if not band:
        return "Unknown"
    low = _number(band.get("low"))
    high = _number(band.get("high"))
    kind = band.get("kind")
    if low is None and high is None:
        return "Unknown"
    if low is not None and high is not None and low != high:
        if kind == "ctc_lpa":
            return f"{low:g}–{high:g} LPA"
        return f"₹{low:,.0f}–₹{high:,.0f}/month"
    value = low if low is not None else high
    return _format_value(value or 0, kind)


def _comp_factor(
    bands: list[dict[str, Any]],
    kind: str,
) -> tuple[float, dict[str, Any] | None, str, str]:
    relevant = [
        band
        for band in bands
        if band.get("kind") == kind and _midpoint(band) is not None
    ]
    if not relevant:
        label = "CTC" if kind == "ctc_lpa" else "stipend"
        return (
            NEUTRAL_COMP_FACTOR,
            None,
            "Unknown",
            f"No verified {label} band; neutral factor {NEUTRAL_COMP_FACTOR:.2f}.",
        )

    best = max(relevant, key=lambda band: _midpoint(band) or 0)
    raw = _midpoint(best) or 0
    cap = CTC_CAP_LPA if kind == "ctc_lpa" else STIPEND_CAP_MONTH
    capped = min(raw, cap)
    factor = max(0.0, min(capped / cap, 1.0))
    label = format_band(best)
    cap_label = f"{CTC_CAP_LPA:g} LPA" if kind == "ctc_lpa" else "₹2,00,000/month"
    if raw > cap:
        detail = f"{label}; capped at {cap_label} so one outlier cannot dominate."
    else:
        detail = f"{label}; {capped / cap:.0%} of the {cap_label} cap."
    return factor, dict(best), label, detail


def _role_fit_factor(role_family: str) -> tuple[float, str]:
    value, detail = ROLE_FIT.get(role_family, (0.5, "Unmapped role family."))
    return value, f"{role_family}: {detail}"


def _recurrence_factor(batches: list[int]) -> tuple[float, str]:
    distinct = sorted({int(batch) for batch in batches}, reverse=True)
    if not distinct:
        return 0.5, "No batch history; neutral factor."
    value = 0.5 + 0.5 * min(len(distinct) / 4, 1.0)
    return value, (
        f"Seen in {len(distinct)} batch(es): "
        f"{', '.join(str(batch) for batch in distinct)}."
    )


def _prep_factor(readiness_score: int | None) -> tuple[float, str]:
    if readiness_score is None:
        return 0.55, "No verified company skill matrix; neutral factor."
    value = 0.5 + 0.5 * max(0, min(int(readiness_score), 100)) / 100
    return value, f"Company readiness {int(readiness_score)}%."


def _eligibility_factor(status: str) -> tuple[float, str]:
    value, detail = ELIGIBILITY_FACTORS.get(
        status, (0.75, "Unknown eligibility; neutral factor.")
    )
    return value, detail


def score_target(
    *,
    role_family: str,
    batches: list[int],
    comp_bands: list[dict[str, Any]],
    comp_kind: str,
    readiness_score: int | None,
    eligibility_status: str,
) -> dict[str, Any]:
    comp_value, comp_band, comp_label, comp_detail = _comp_factor(
        comp_bands, comp_kind
    )
    role_value, role_detail = _role_fit_factor(role_family)
    recurrence_value, recurrence_detail = _recurrence_factor(batches)
    eligibility_value, eligibility_detail = _eligibility_factor(
        eligibility_status
    )
    prep_value, prep_detail = _prep_factor(readiness_score)

    factors = [
        {
            "key": "comp",
            "label": "Comp band",
            "value": round(comp_value, 3),
            "detail": comp_detail,
        },
        {
            "key": "role_fit",
            "label": "Role fit",
            "value": round(role_value, 3),
            "detail": role_detail,
        },
        {
            "key": "recurrence",
            "label": "Recurrence",
            "value": round(recurrence_value, 3),
            "detail": recurrence_detail,
        },
        {
            "key": "eligibility",
            "label": "Eligibility",
            "value": round(eligibility_value, 3),
            "detail": eligibility_detail,
        },
        {
            "key": "prep",
            "label": "Prep factor",
            "value": round(prep_value, 3),
            "detail": prep_detail,
        },
    ]
    product = (
        comp_value
        * role_value
        * recurrence_value
        * eligibility_value
        * prep_value
    )
    score = round(product * 100, 1) if eligibility_status != "not_eligible" else 0.0
    return {
        "score": score,
        "factors": factors,
        "comp_band": comp_band,
        "comp_label": comp_label,
    }
