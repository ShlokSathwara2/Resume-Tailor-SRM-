from __future__ import annotations

import re
from typing import Any, Literal

EligibilityStatus = Literal["eligible", "borderline", "not_eligible", "unknown"]
CheckState = Literal["pass", "near", "fail", "missing"]

PERCENT_MARGIN = 5.0
CGPA_MARGIN = 0.5

# Small spelling map for branch rules. Unknown spellings still compare
# case-insensitively as plain text.
BRANCH_GROUPS: tuple[frozenset[str], ...] = (
    frozenset(
        {
            "cse",
            "cs",
            "computer science",
            "computer science and engineering",
            "computer science engineering",
        }
    ),
    frozenset({"it", "information technology"}),
    frozenset(
        {
            "ece",
            "electronics and communication",
            "electronics communication",
            "electronics and communication engineering",
        }
    ),
    frozenset(
        {
            "eee",
            "electrical and electronics",
            "electrical electronics",
            "electrical and electronics engineering",
        }
    ),
    frozenset({"mech", "mechanical", "mechanical engineering"}),
    frozenset({"civil", "civil engineering"}),
    frozenset(
        {
            "ai",
            "aiml",
            "artificial intelligence",
            "artificial intelligence and machine learning",
            "cse ai",
            "cse aiml",
        }
    ),
    frozenset({"ds", "data science"}),
)


def _normalize(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def _number(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _fmt(value: float | None) -> str:
    if value is None:
        return "—"
    if value.is_integer():
        return str(int(value))
    return f"{value:g}"


def _branches_match(required: list[str] | tuple[str, ...], actual: str) -> bool:
    actual_norm = _normalize(actual)
    required_norms = [_normalize(branch) for branch in required if branch.strip()]
    if not required_norms:
        return True
    if actual_norm in required_norms:
        return True
    for group in BRANCH_GROUPS:
        if actual_norm in group and any(branch in group for branch in required_norms):
            return True
    return any(
        re.search(rf"\b{re.escape(branch)}\b", actual_norm)
        or re.search(rf"\b{re.escape(actual_norm)}\b", branch)
        for branch in required_norms
    )


def describe_rule(rule: dict[str, Any] | None) -> str:
    if not rule:
        return "No verified eligibility rule."

    parts: list[str] = []
    min_10th = _number(rule.get("min_10th"))
    min_12th = _number(rule.get("min_12th"))
    min_cgpa = _number(rule.get("min_cgpa"))

    percentage_parts: list[str] = []
    if min_10th is not None and min_12th is not None:
        if min_10th == min_12th:
            percentage_parts.append(f"{_fmt(min_10th)}% in 10th/12th")
        else:
            percentage_parts.append(
                f"{_fmt(min_10th)}% in 10th and {_fmt(min_12th)}% in 12th"
            )
    elif min_10th is not None:
        percentage_parts.append(f"{_fmt(min_10th)}% in 10th")
    elif min_12th is not None:
        percentage_parts.append(f"{_fmt(min_12th)}% in 12th")

    cgpa_text = f"{_fmt(min_cgpa)} CGPA" if min_cgpa is not None else None
    if percentage_parts and cgpa_text:
        joiner = "OR" if rule.get("either_or") else "AND"
        parts.append(f"{percentage_parts[0]} {joiner} {cgpa_text}")
    elif percentage_parts:
        parts.append(percentage_parts[0])
    elif cgpa_text:
        parts.append(cgpa_text)

    max_backlogs = rule.get("max_backlogs")
    if max_backlogs is not None:
        if int(max_backlogs) == 0:
            parts.append("no active backlogs")
        else:
            parts.append(f"max {int(max_backlogs)} active backlog(s)")

    branches = rule.get("branches")
    if branches:
        parts.append(f"branches: {', '.join(str(branch) for branch in branches)}")

    return "; ".join(parts) if parts else "No published numeric cutoff."


def _compare(
    actual: float | None,
    minimum: float,
    margin: float,
) -> tuple[bool | None, CheckState, str]:
    if actual is None:
        return None, "missing", "missing from profile"
    if actual >= minimum:
        return True, "pass", f"meets {_fmt(minimum)}"
    if actual >= minimum - margin:
        return False, "near", f"within {_fmt(minimum - actual)} of {_fmt(minimum)}"
    return False, "fail", f"below {_fmt(minimum)} by {_fmt(minimum - actual)}"


def _check(
    label: str,
    required: str,
    actual: str,
    passed: bool | None,
    state: CheckState,
    note: str,
) -> dict[str, Any]:
    return {
        "label": label,
        "required": required,
        "actual": actual,
        "passed": passed,
        "state": state,
        "note": note,
    }


def _percentage_checks(
    rule: dict[str, Any],
    profile: dict[str, Any],
) -> tuple[list[dict[str, Any]], CheckState | None]:
    checks: list[dict[str, Any]] = []
    states: list[CheckState] = []

    for key, label in (
        ("min_10th", "10th %"),
        ("min_12th", "12th %"),
    ):
        minimum = _number(rule.get(key))
        if minimum is None:
            continue
        actual = _number(profile.get("tenth_percent" if key == "min_10th" else "twelfth_percent"))
        passed, state, note = _compare(actual, minimum, PERCENT_MARGIN)
        checks.append(
            _check(
                label,
                f">= {_fmt(minimum)}%",
                f"{_fmt(actual)}%" if actual is not None else "—",
                passed,
                state,
                note,
            )
        )
        states.append(state)

    if not states:
        return [], None
    if "fail" in states:
        return checks, "fail"
    if "missing" in states:
        return checks, "missing"
    if "near" in states:
        return checks, "near"
    return checks, "pass"


def _cgpa_check(
    rule: dict[str, Any],
    profile: dict[str, Any],
) -> tuple[dict[str, Any] | None, CheckState | None]:
    minimum = _number(rule.get("min_cgpa"))
    if minimum is None:
        return None, None
    actual = _number(profile.get("cgpa"))
    passed, state, note = _compare(actual, minimum, CGPA_MARGIN)
    return (
        _check(
            "CGPA",
            f">= {_fmt(minimum)}",
            _fmt(actual) if actual is not None else "—",
            passed,
            state,
            note,
        ),
        state,
    )


def _branch_check(
    rule: dict[str, Any],
    profile: dict[str, Any],
) -> tuple[dict[str, Any] | None, CheckState | None]:
    branches = rule.get("branches")
    if not branches:
        return None, None
    actual = profile.get("branch")
    actual_text = str(actual).strip() if actual else ""
    if not actual_text:
        return (
            _check(
                "Branch",
                f"one of {', '.join(branches)}",
                "—",
                None,
                "missing",
                "missing from profile",
            ),
            "missing",
        )
    matches = _branches_match(branches, actual_text)
    return (
        _check(
            "Branch",
            f"one of {', '.join(branches)}",
            actual_text,
            matches,
            "pass" if matches else "fail",
            "matches" if matches else "outside the published branch list",
        ),
        "pass" if matches else "fail",
    )


def _backlog_check(
    rule: dict[str, Any],
    profile: dict[str, Any],
) -> tuple[dict[str, Any] | None, CheckState | None]:
    maximum = rule.get("max_backlogs")
    if maximum is None:
        return None, None
    actual = profile.get("active_backlogs")
    if actual is None:
        return (
            _check(
                "Active backlogs",
                f"<= {int(maximum)}",
                "—",
                None,
                "missing",
                "missing from profile",
            ),
            "missing",
        )
    actual_int = int(actual)
    passed = actual_int <= int(maximum)
    return (
        _check(
            "Active backlogs",
            f"<= {int(maximum)}",
            str(actual_int),
            passed,
            "pass" if passed else "fail",
            "within limit" if passed else "above the published limit",
        ),
        "pass" if passed else "fail",
    )


def _reason(
    status: EligibilityStatus,
    checks: list[dict[str, Any]],
    rule_text: str,
) -> str:
    if status == "eligible":
        passing = [check for check in checks if check["state"] == "pass"]
        if passing:
            return "Meets: " + "; ".join(
                f"{check['label']} {check['actual']} ({check['note']})"
                for check in passing
            )
        return "All published requirements are met."

    if status == "borderline":
        near = [check for check in checks if check["state"] == "near"]
        if near:
            return "Near the cutoff: " + "; ".join(
                f"{check['label']} {check['actual']} vs {check['required']}"
                for check in near
            )
        return "Close to the published cutoff."

    if status == "not_eligible":
        failing = [check for check in checks if check["state"] == "fail"]
        if failing:
            return "Does not meet: " + "; ".join(
                f"{check['label']} {check['actual']} vs {check['required']}"
                for check in failing
            )
        return "Does not meet the published rule."

    missing = [check["label"] for check in checks if check["state"] == "missing"]
    if missing:
        return "Missing " + ", ".join(missing) + f" for rule: {rule_text}"
    return f"No complete verdict. Rule: {rule_text}"


def evaluate_eligibility(
    rule: dict[str, Any] | None,
    profile: dict[str, Any] | None,
) -> dict[str, Any]:
    rule_text = describe_rule(rule)
    if not rule:
        return {
            "status": "unknown",
            "rule_text": "No verified eligibility rule.",
            "reason": "No verified cutoff for this company. Unknown stays unknown.",
            "checks": [],
        }

    profile = profile or {}
    percentage_checks, percentage_state = _percentage_checks(rule, profile)
    cgpa_check, cgpa_state = _cgpa_check(rule, profile)
    branch_check, branch_state = _branch_check(rule, profile)
    backlog_check, backlog_state = _backlog_check(rule, profile)

    checks = [*percentage_checks]
    if cgpa_check:
        checks.append(cgpa_check)
    if branch_check:
        checks.append(branch_check)
    if backlog_check:
        checks.append(backlog_check)

    academic_states = [
        state for state in (percentage_state, cgpa_state) if state is not None
    ]
    hard_states = [
        state for state in (branch_state, backlog_state) if state is not None
    ]

    if not academic_states and not hard_states:
        return {
            "status": "unknown",
            "rule_text": rule_text,
            "reason": "The rule has no usable cutoff fields. Unknown stays unknown.",
            "checks": checks,
        }

    if "fail" in hard_states:
        return {
            "status": "not_eligible",
            "rule_text": rule_text,
            "reason": _reason("not_eligible", checks, rule_text),
            "checks": checks,
        }

    if rule.get("either_or"):
        if "pass" in academic_states:
            if "missing" in hard_states:
                return {
                    "status": "unknown",
                    "rule_text": rule_text,
                    "reason": _reason("unknown", checks, rule_text),
                    "checks": checks,
                }
            status: EligibilityStatus = "eligible"
        elif "missing" in academic_states or "missing" in hard_states:
            return {
                "status": "unknown",
                "rule_text": rule_text,
                "reason": _reason("unknown", checks, rule_text),
                "checks": checks,
            }
        elif "near" in academic_states:
            status = "borderline"
        else:
            status = "not_eligible"
    else:
        if "fail" in academic_states:
            return {
                "status": "not_eligible",
                "rule_text": rule_text,
                "reason": _reason("not_eligible", checks, rule_text),
                "checks": checks,
            }
        if "missing" in academic_states or "missing" in hard_states:
            return {
                "status": "unknown",
                "rule_text": rule_text,
                "reason": _reason("unknown", checks, rule_text),
                "checks": checks,
            }
        if "near" in academic_states:
            status = "borderline"
        else:
            status = "eligible"

    return {
        "status": status,
        "rule_text": rule_text,
        "reason": _reason(status, checks, rule_text),
        "checks": checks,
    }
