from __future__ import annotations

from app.priority import format_band, score_target
from app.skills import readiness_summary


def ctc(low: float | None, high: float | None) -> dict[str, object]:
    return {
        "kind": "ctc_lpa",
        "low": low,
        "high": high,
        "flag": "ok",
        "source_type": "user-provided",
        "batch": 2026,
    }


def stipend(low: float | None, high: float | None) -> dict[str, object]:
    return {
        "kind": "stipend_month",
        "low": low,
        "high": high,
        "flag": "ok",
        "source_type": "user-provided",
        "batch": 2026,
    }


def test_format_band() -> None:
    assert format_band(ctc(20, 30)) == "20–30 LPA"
    assert format_band(ctc(26.8, None)) == "26.8 LPA"
    assert format_band(stipend(145000, None)) == "₹145,000/month"
    assert format_band(None) == "Unknown"


def test_score_has_five_explainable_factors() -> None:
    result = score_target(
        role_family="Software Engineering",
        batches=[2024, 2025, 2026, 2027],
        comp_bands=[ctc(20, 30)],
        comp_kind="ctc_lpa",
        readiness_score=80,
        eligibility_status="eligible",
    )
    assert 0 < result["score"] < 100
    assert len(result["factors"]) == 5
    assert {factor["key"] for factor in result["factors"]} == {
        "comp",
        "role_fit",
        "recurrence",
        "eligibility",
        "prep",
    }
    assert result["comp_label"] == "20–30 LPA"


def test_outlier_package_is_capped() -> None:
    normal = score_target(
        role_family="Software Engineering",
        batches=[2024, 2025, 2026, 2027],
        comp_bands=[ctc(50, 50)],
        comp_kind="ctc_lpa",
        readiness_score=80,
        eligibility_status="eligible",
    )
    outlier = score_target(
        role_family="Software Engineering",
        batches=[2024, 2025, 2026, 2027],
        comp_bands=[ctc(200, 200)],
        comp_kind="ctc_lpa",
        readiness_score=80,
        eligibility_status="eligible",
    )
    comp_normal = next(
        factor for factor in normal["factors"] if factor["key"] == "comp"
    )
    comp_outlier = next(
        factor for factor in outlier["factors"] if factor["key"] == "comp"
    )
    assert comp_normal["value"] == comp_outlier["value"] == 1.0
    assert outlier["score"] == normal["score"]
    assert "capped" in comp_outlier["detail"]


def test_missing_comp_and_readiness_are_neutral() -> None:
    result = score_target(
        role_family="Data / AI / Analytics",
        batches=[2027],
        comp_bands=[],
        comp_kind="stipend_month",
        readiness_score=None,
        eligibility_status="unknown",
    )
    factors = {factor["key"]: factor for factor in result["factors"]}
    assert factors["comp"]["value"] == 0.55
    assert factors["prep"]["value"] == 0.55
    assert factors["recurrence"]["value"] == 0.625
    assert factors["eligibility"]["value"] == 0.75
    assert result["comp_label"] == "Unknown"


def test_not_eligible_scores_zero() -> None:
    result = score_target(
        role_family="Software Engineering",
        batches=[2027],
        comp_bands=[ctc(20, 20)],
        comp_kind="ctc_lpa",
        readiness_score=90,
        eligibility_status="not_eligible",
    )
    assert result["score"] == 0.0


def test_readiness_summary_uses_skill_aliases() -> None:
    score, earned, total = readiness_summary(
        [("dsa", 3), ("dbms", 2), ("python", 2)],
        {"dsa": 2, "sql": 3, "python": 3},
    )
    assert (score, earned, total) == (86, 6, 7)
