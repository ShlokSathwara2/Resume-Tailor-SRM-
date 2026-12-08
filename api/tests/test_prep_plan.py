from __future__ import annotations

from datetime import date

import pytest
from pydantic import ValidationError

from app.prep_plan import (
    DAY_LABELS,
    CompanyInput,
    generate_tasks,
    resolve_focus,
)
from app.schemas import PrepGenerateIn, PrepStoryIn, PrepTaskIn
from app.skills import effective_level, level_source, readiness_summary

MONDAY = date(2026, 12, 7)
PRODUCT_COMPANIES = [
    CompanyInput("a", "Amazon", "Product / Global Tech", 1),
    CompanyInput("b", "Google", "Product / Global Tech", 1),
]
CONSULTING_COMPANIES = [
    CompanyInput("c", "Deloitte", "Consulting / Big 4", 2),
    CompanyInput("d", "Visa", "BFSI / GCC", 1),
]


def test_product_plan_preserves_total_minutes_and_core_tracks() -> None:
    mode, tasks = generate_tasks(
        week_start=MONDAY,
        hours_available=5,
        companies=PRODUCT_COMPANIES,
        focus="auto",
    )
    assert mode == "product"
    assert sum(task["minutes"] for task in tasks) == 300
    tracks = {task["track"] for task in tasks}
    assert {"dsa", "sql", "system-design", "mock"} <= tracks
    assert "behavioural" not in tracks


def test_consulting_plan_weights_sql_and_communication() -> None:
    mode, tasks = generate_tasks(
        week_start=MONDAY,
        hours_available=5,
        companies=CONSULTING_COMPANIES,
        focus="auto",
    )
    assert mode == "consulting"
    assert sum(task["minutes"] for task in tasks) == 300
    by_track: dict[str, int] = {}
    for task in tasks:
        by_track[task["track"]] = by_track.get(task["track"], 0) + task["minutes"]
    assert by_track["sql"] > 0
    assert by_track["aptitude"] > 0
    assert by_track["behavioural"] > 0
    assert by_track["sql"] + by_track["aptitude"] + by_track["behavioural"] > by_track["dsa"]


def test_auto_focus_ties_stay_product() -> None:
    assert (
        resolve_focus(
            ["Product / Global Tech", "Consulting / Big 4"],
            "auto",
        )
        == "product"
    )


def test_include_mlops_is_explicit_and_does_not_change_total() -> None:
    _mode, without_mlops = generate_tasks(
        week_start=MONDAY,
        hours_available=6,
        companies=PRODUCT_COMPANIES,
        focus="product",
        include_mlops=False,
    )
    _mode, with_mlops = generate_tasks(
        week_start=MONDAY,
        hours_available=6,
        companies=PRODUCT_COMPANIES,
        focus="product",
        include_mlops=True,
    )
    assert all(task["track"] != "mlops" for task in without_mlops)
    assert any(task["track"] == "mlops" for task in with_mlops)
    assert sum(task["minutes"] for task in without_mlops) == 360
    assert sum(task["minutes"] for task in with_mlops) == 360


def test_company_block_names_a_target_and_links_its_id() -> None:
    _mode, tasks = generate_tasks(
        week_start=MONDAY,
        hours_available=10,
        companies=PRODUCT_COMPANIES,
        focus="product",
    )
    company_tasks = [task for task in tasks if task["track"] == "company"]
    assert len(company_tasks) == 1
    assert company_tasks[0]["company_id"] == "a"
    assert "Amazon" in company_tasks[0]["title"]
    assert sum(task["minutes"] for task in tasks) == 600


def test_every_block_has_a_valid_day_and_minimum_length() -> None:
    _mode, tasks = generate_tasks(
        week_start=MONDAY,
        hours_available=3,
        companies=CONSULTING_COMPANIES,
        focus="balanced",
        include_mlops=True,
    )
    assert tasks
    for task in tasks:
        assert 1 <= task["day_of_week"] <= 7
        assert task["day_of_week"] in DAY_LABELS
        assert task["minutes"] >= 15
        assert task["title"].strip()
        assert task["detail"].strip()
    assert sum(task["minutes"] for task in tasks) == 180


def test_generation_is_deterministic() -> None:
    first = generate_tasks(
        week_start=MONDAY,
        hours_available=8,
        companies=PRODUCT_COMPANIES,
        focus="auto",
        include_mlops=True,
    )
    second = generate_tasks(
        week_start=MONDAY,
        hours_available=8,
        companies=PRODUCT_COMPANIES,
        focus="auto",
        include_mlops=True,
    )
    assert first == second


def test_generator_rejects_non_monday() -> None:
    with pytest.raises(ValueError):
        generate_tasks(
            week_start=date(2026, 12, 8),
            hours_available=5,
        )


def test_schema_requires_monday_and_limits_hours() -> None:
    with pytest.raises(ValidationError):
        PrepTaskIn(
            week_start=date(2026, 12, 8),
            day_of_week=1,
            track="dsa",
            title="DSA",
            minutes=30,
        )
    with pytest.raises(ValidationError):
        PrepGenerateIn(
            week_start=MONDAY,
            hours_available=1,
        )


def test_story_requires_bullet_with_resume_item_and_cleans_tags() -> None:
    with pytest.raises(ValidationError):
        PrepStoryIn(
            title="Ownership story",
            resume_item_id="11111111-1111-1111-1111-111111111111",
        )

    story = PrepStoryIn(
        title="  Ownership story  ",
        tags=[" Ownership ", "ownership", " Customer obsession "],
        resume_item_id=None,
    )
    assert story.title == "Ownership story"
    assert story.tags == ["Ownership", "Customer obsession"]


def test_tracked_level_raises_effective_level_and_readiness() -> None:
    levels = {"sql": 2}
    tracked = {"dbms": 3}
    assert effective_level("dbms", levels, tracked) == 3
    assert level_source(2, 3) == "both"
    score, earned, total = readiness_summary(
        [("dbms", 4)], levels, tracked
    )
    assert (score, earned, total) == (75, 3, 4)
