from __future__ import annotations

from typing import Any

from app.eligibility import describe_rule, evaluate_eligibility


def rule(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "min_10th": None,
        "min_12th": None,
        "min_cgpa": None,
        "either_or": False,
        "max_backlogs": None,
        "branches": None,
    }
    base.update(overrides)
    return base


def profile(**overrides: Any) -> dict[str, Any]:
    base: dict[str, Any] = {
        "tenth_percent": None,
        "twelfth_percent": None,
        "cgpa": None,
        "active_backlogs": None,
        "branch": None,
    }
    base.update(overrides)
    return base


def test_no_rule_is_unknown() -> None:
    verdict = evaluate_eligibility(None, profile(cgpa=9.0))
    assert verdict["status"] == "unknown"
    assert "No verified" in verdict["rule_text"]
    assert verdict["checks"] == []


def test_missing_profile_is_unknown() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=85, min_12th=85),
        profile(),
    )
    assert verdict["status"] == "unknown"
    assert {check["state"] for check in verdict["checks"]} == {"missing"}


def test_and_rule_eligible() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=85, min_12th=85),
        profile(tenth_percent=92, twelfth_percent=89),
    )
    assert verdict["status"] == "eligible"
    assert len(verdict["checks"]) == 2


def test_and_rule_borderline() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=85, min_12th=85),
        profile(tenth_percent=81, twelfth_percent=89),
    )
    assert verdict["status"] == "borderline"
    assert any(check["state"] == "near" for check in verdict["checks"])


def test_and_rule_not_eligible() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=85, min_12th=85),
        profile(tenth_percent=70, twelfth_percent=89),
    )
    assert verdict["status"] == "not_eligible"
    assert "Does not meet" in verdict["reason"]


def test_and_rule_one_missing_is_unknown() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=85, min_12th=85),
        profile(tenth_percent=92),
    )
    assert verdict["status"] == "unknown"


def test_either_or_cgpa_path_passes() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=80, min_12th=80, min_cgpa=8, either_or=True),
        profile(tenth_percent=70, twelfth_percent=70, cgpa=9.0),
    )
    assert verdict["status"] == "eligible"
    assert "CGPA" in verdict["reason"]


def test_either_or_near_miss_is_borderline() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=80, min_12th=80, min_cgpa=8, either_or=True),
        profile(tenth_percent=70, twelfth_percent=70, cgpa=7.6),
    )
    assert verdict["status"] == "borderline"


def test_either_or_both_fail_is_not_eligible() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=80, min_12th=80, min_cgpa=8, either_or=True),
        profile(tenth_percent=70, twelfth_percent=70, cgpa=7.0),
    )
    assert verdict["status"] == "not_eligible"


def test_either_or_missing_path_is_unknown() -> None:
    verdict = evaluate_eligibility(
        rule(min_10th=80, min_12th=80, min_cgpa=8, either_or=True),
        profile(tenth_percent=70, twelfth_percent=70),
    )
    assert verdict["status"] == "unknown"


def test_branch_alias_and_backlog_are_hard_checks() -> None:
    alias = evaluate_eligibility(
        rule(branches=["CSE", "IT"]),
        profile(branch="Computer Science and Engineering"),
    )
    assert alias["status"] == "eligible"

    wrong_branch = evaluate_eligibility(
        rule(branches=["CSE", "IT"]),
        profile(branch="Mechanical"),
    )
    assert wrong_branch["status"] == "not_eligible"

    substring_trap = evaluate_eligibility(
        rule(branches=["IT"]),
        profile(branch="Political Science"),
    )
    assert substring_trap["status"] == "not_eligible"

    backlog = evaluate_eligibility(
        rule(max_backlogs=0),
        profile(active_backlogs=1),
    )
    assert backlog["status"] == "not_eligible"


def test_backlog_missing_is_unknown() -> None:
    verdict = evaluate_eligibility(rule(max_backlogs=0), profile())
    assert verdict["status"] == "unknown"


def test_rule_text_is_exact() -> None:
    assert (
        describe_rule(
            rule(
                min_10th=85,
                min_12th=85,
                min_cgpa=8,
                either_or=True,
                max_backlogs=0,
                branches=["CSE", "IT"],
            )
        )
        == "85% in 10th/12th OR 8 CGPA; no active backlogs; branches: CSE, IT"
    )
