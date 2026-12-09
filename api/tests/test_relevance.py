from __future__ import annotations

from typing import Any

from app.relevance import (
    LINE_CAPACITY,
    _estimated_lines,
    _keyword_matches,
    _proof_score,
    rank_resume_items,
)


def make_skill(
    skill_id: str,
    name: str,
    category: str = "Languages",
    level: int = 2,
) -> dict[str, Any]:
    return {
        "id": skill_id,
        "name": name,
        "category": category,
        "level": level,
    }


def make_item(
    item_id: str,
    kind: str,
    title: str,
    *,
    skills: list[dict[str, Any]] | None = None,
    bullets: list[str] | None = None,
    tags: list[str] | None = None,
    summary: str | None = None,
    metric: str | None = None,
    metric_how_measured: str | None = None,
    url: str | None = None,
) -> dict[str, Any]:
    return {
        "id": item_id,
        "kind": kind,
        "title": title,
        "organization": "SRMIST",
        "summary": summary,
        "bullets": bullets or [],
        "tags": tags or [],
        "url": url,
        "metric": metric,
        "metric_how_measured": metric_how_measured,
        "skills": skills or [],
    }


def make_requirement(
    skill_id: str,
    name: str,
    category: str = "Languages",
    target_level: int = 3,
    level_source: str = "live_jd_required",
) -> dict[str, Any]:
    return {
        "skill_id": skill_id,
        "name": name,
        "category": category,
        "target_level": target_level,
        "level_source": level_source,
        "jd_signal": "required",
        "your_level": 0,
        "gap": 0,
        "status": "missing",
        "why": "",
    }


def test_matching_project_ranks_above_unrelated_item() -> None:
    items = [
        make_item(
            "p1",
            "project",
            "Campus Marketplace",
            skills=[make_skill("python", "Python", level=3)],
            bullets=["Built a Django backend with REST APIs"],
            tags=["python", "django"],
        ),
        make_item(
            "p2",
            "project",
            "Movie Recommender",
            skills=[make_skill("cpp", "C++", level=2)],
            bullets=["Implemented a movie recommender"],
            tags=["cpp"],
        ),
    ]
    requirements = [
        make_requirement("python", "Python", target_level=3),
    ]

    result = rank_resume_items(
        items=items,
        requirements=requirements,
        keywords=["Python", "Django"],
        cycle="intern",
        page_budget=1,
    )

    by_id = {item["id"]: item for item in result["items"]}
    assert by_id["p1"]["score"] > by_id["p2"]["score"]
    assert by_id["p1"]["suggested_keep"] is True
    assert by_id["p1"]["matched_requirements"]
    assert by_id["p1"]["matched_requirements"][0]["skill_id"] == "python"


def test_education_is_always_kept() -> None:
    # Force a tight budget by giving the education item the only slot.
    items = [
        make_item(
            "edu1",
            "education",
            "B.Tech CSE",
            skills=[],
        ),
        make_item(
            "p1",
            "project",
            "Unrelated Project",
            skills=[],
            bullets=["A", "B", "C"],
        ),
    ]

    result = rank_resume_items(
        items=items,
        requirements=[],
        keywords=[],
        cycle="intern",
        page_budget=1,
    )

    by_id = {item["id"]: item for item in result["items"]}
    assert by_id["edu1"]["suggested_keep"] is True
    assert result["summary"]["kept_count"] >= 1


def test_page_budget_drops_lower_ranked_items() -> None:
    items = [
        make_item("p1", "project", "Project One", bullets=["A", "B", "C"]),
        make_item("p2", "project", "Project Two", bullets=["A", "B", "C"]),
        make_item("p3", "project", "Project Three", bullets=["A", "B", "C"]),
        make_item("p4", "project", "Project Four", bullets=["A", "B", "C"]),
        make_item("p5", "project", "Project Five", bullets=["A", "B", "C"]),
    ]
    # Each project item estimates 2 + 3 = 5 lines. 1 page = 38 lines, so 7 could
    # fit but the other items in the list will fill it. Use an artificial
    # capacity by giving many items.
    many_items = [
        make_item(
            f"p{index}",
            "project",
            f"Project {index}",
            bullets=["A", "B", "C"],
        )
        for index in range(1, 12)
    ]

    one = rank_resume_items(
        items=many_items,
        requirements=[],
        keywords=[],
        cycle="intern",
        page_budget=1,
    )
    two = rank_resume_items(
        items=many_items,
        requirements=[],
        keywords=[],
        cycle="intern",
        page_budget=2,
    )

    assert one["line_capacity"] == LINE_CAPACITY[1]
    assert two["line_capacity"] == LINE_CAPACITY[2]
    assert one["summary"]["kept_count"] < two["summary"]["kept_count"]
    assert one["summary"]["dropped_count"] > 0


def test_selected_lines_stay_within_capacity() -> None:
    items = [
        make_item(
            f"p{index}",
            "project",
            f"Project {index}",
            bullets=["A", "B", "C"],
        )
        for index in range(1, 20)
    ]

    result = rank_resume_items(
        items=items,
        requirements=[],
        keywords=[],
        cycle="fte",
        page_budget=1,
    )

    selected = [item for item in result["items"] if item["suggested_keep"]]
    total = sum(item["estimated_lines"] for item in selected)
    assert total <= result["line_capacity"]
    assert result["summary"]["selected_lines"] == total
    assert result["summary"]["over_budget"] is False


def test_proof_metric_quality_increases_score() -> None:
    plain = make_item(
        "p1",
        "project",
        "Plain Project",
        skills=[make_skill("python", "Python", level=2)],
        bullets=["Built something"],
    )
    proven = make_item(
        "p2",
        "project",
        "Proven Project",
        skills=[make_skill("python", "Python", level=2)],
        bullets=["Built something"],
        metric="Reduced latency by 40%",
        metric_how_measured="Measured p95 latency before and after the change",
        url="https://github.com/example/proven",
    )

    result = rank_resume_items(
        items=[plain, proven],
        requirements=[make_requirement("python", "Python", target_level=2)],
        keywords=[],
        cycle="intern",
        page_budget=1,
    )

    by_id = {item["id"]: item for item in result["items"]}
    assert by_id["p2"]["score"] > by_id["p1"]["score"]
    assert by_id["p2"]["score"] - by_id["p1"]["score"] >= 10


def test_no_match_items_still_get_clear_reasons() -> None:
    item = make_item("p1", "project", "Unrelated Project", bullets=["A", "B"])
    result = rank_resume_items(
        items=[item],
        requirements=[make_requirement("rust", "Rust", target_level=3)],
        keywords=["Rust"],
        cycle="intern",
        page_budget=1,
    )

    ranked = result["items"][0]
    assert ranked["reasons"]
    assert any("No direct overlap" in reason for reason in ranked["reasons"])
    assert ranked["matched_requirements"] == []


def test_intern_vs_fte_ordering_differs() -> None:
    items = [
        make_item("exp1", "experience", "Software Intern", bullets=["A", "B"]),
        make_item("proj1", "project", "Flagship Project", bullets=["A", "B"]),
        make_item("edu1", "education", "B.Tech CSE"),
    ]

    intern = rank_resume_items(
        items=items,
        requirements=[],
        keywords=[],
        cycle="intern",
        page_budget=2,
    )
    fte = rank_resume_items(
        items=items,
        requirements=[],
        keywords=[],
        cycle="fte",
        page_budget=2,
    )

    intern_order = [
        item["id"] for item in intern["items"] if item["kind"] != "education"
    ]
    fte_order = [item["id"] for item in fte["items"] if item["kind"] != "education"]

    # Interns are projects-first; FTE is experience-first.
    assert intern_order[0] == "proj1"
    assert fte_order[0] == "exp1"
    assert intern_order != fte_order


def test_keyword_matches_are_case_insensitive_and_deduplicated() -> None:
    text = "built a python service with django and postgresql"
    hits = _keyword_matches(
        text,
        ["Python", "python", "Django", "Kubernetes", "p"],
    )

    assert hits == ["Python", "Django"]


def test_proof_score_requires_measurement_method() -> None:
    metric_only = {"metric": "40%", "metric_how_measured": None, "url": None}
    measured = {
        "metric": "40%",
        "metric_how_measured": "before/after benchmark",
        "url": None,
    }
    with_link = {
        "metric": None,
        "metric_how_measured": None,
        "url": "https://example.com",
    }

    assert _proof_score(metric_only) == 6
    assert _proof_score(measured) == 11
    assert _proof_score(with_link) == 4


def test_estimated_lines_drops_non_proof_kinds() -> None:
    assert _estimated_lines({"kind": "education", "bullets": []}) == 2
    assert _estimated_lines({"kind": "certification", "bullets": ["A"]}) == 2
    assert (
        _estimated_lines({"kind": "project", "bullets": ["A", "B", "C", "D"]})
        == 5
    )
