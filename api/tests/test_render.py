from __future__ import annotations

import asyncio
import io
from copy import deepcopy
from typing import Any

import pytest
from docx import Document as DocxDocument
from pypdf import PdfReader

from app.render import (
    LinkCheck,
    RenderValidationError,
    build_document,
    check_links,
    evaluate_ats,
    format_dates,
    generate_files,
    is_reachable_status,
)

ITEM_IDS = [
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
    "33333333-3333-3333-3333-333333333333",
]


def make_profile(**overrides: Any) -> dict[str, Any]:
    profile: dict[str, Any] = {
        "full_name": "Alex Sharma",
        "phone": "+91 90000 00000",
        "location": "Chennai, India",
        "github_url": "https://github.com/example",
        "linkedin_url": "https://www.linkedin.com/in/alex-sharma",
        "portfolio_url": "https://alex.example.com",
    }
    profile.update(overrides)
    return profile


def make_item(
    index: int = 0,
    *,
    kind: str = "experience",
    bullets: list[str] | None = None,
    **overrides: Any,
) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": ITEM_IDS[index % len(ITEM_IDS)],
        "kind": kind,
        "title": "Software Engineering Intern" if kind == "experience" else "Campus Marketplace",
        "organization": "Acme Labs" if kind == "experience" else None,
        "location": "Remote" if kind == "experience" else None,
        "start_date": "2025-05-01",
        "end_date": None,
        "is_current": kind == "experience",
        "summary": None,
        "bullets": bullets
        if bullets is not None
        else ["Built a Django backend with REST APIs"],
        "url": "https://github.com/example/campus-marketplace" if kind == "project" else None,
        "skills": [
            {"id": "python", "name": "Python", "category": "Languages", "level": 4},
            {
                "id": "django",
                "name": "Django",
                "category": "Frameworks",
                "level": 3,
            },
            {
                "id": "postgresql",
                "name": "PostgreSQL",
                "category": "Databases",
                "level": 3,
            },
        ],
    }
    item.update(overrides)
    return item


def make_document(
    *,
    profile: dict[str, Any] | None = None,
    items: list[dict[str, Any]] | None = None,
    approved: dict[str, dict[int, str]] | None = None,
    keywords: list[str] | None = None,
    requirement_skill_ids: set[str] | None = None,
):
    selected = items or [make_item(0)]
    document, rewrites = build_document(
        profile=profile or make_profile(),
        email="alex@example.com",
        items_by_id={item["id"]: item for item in selected},
        item_order=[item["id"] for item in selected],
        approved=approved or {},
        keywords=keywords or ["Python", "Django", "PostgreSQL"],
        requirement_skill_ids=requirement_skill_ids or {"python", "django"},
        skill_lexicon={"Python", "Django", "PostgreSQL", "Kubernetes"},
    )
    return document, rewrites


def fake_link_checks(document) -> dict[str, LinkCheck]:
    return {
        url: LinkCheck(url=url, reachable=True) for url in document.all_links()
    }


def render(document, page_budget: int = 1):
    pdf, docx, pages, layout = generate_files(document, page_budget)
    checks, links, passed = evaluate_ats(
        pdf_bytes=pdf,
        docx_bytes=docx,
        document=document,
        page_budget=page_budget,
        link_checks=fake_link_checks(document),
    )
    return pdf, docx, pages, layout, checks, links, passed


def check_by_key(checks: list[dict[str, Any]], key: str) -> dict[str, Any]:
    return next(check for check in checks if check["key"] == key)


def test_format_dates_uses_one_month_year_format() -> None:
    assert (
        format_dates(
            {
                "kind": "experience",
                "start_date": "2025-05-01",
                "end_date": None,
                "is_current": True,
            }
        )
        == "May 2025 - Present"
    )
    assert (
        format_dates(
            {
                "kind": "project",
                "start_date": "2024-09-01",
                "end_date": "2024-12-01",
                "is_current": False,
            }
        )
        == "Sep 2024 - Dec 2024"
    )
    assert (
        format_dates(
            {
                "kind": "education",
                "start_date": "2024-08-01",
                "end_date": "2028-06-01",
                "is_current": False,
            }
        )
        == "Jun 2028"
    )
    assert (
        format_dates(
            {
                "kind": "experience",
                "start_date": None,
                "end_date": None,
                "is_current": True,
            }
        )
        == ""
    )


def test_build_document_rejects_missing_identity() -> None:
    with pytest.raises(RenderValidationError, match="full name"):
        make_document(profile=make_profile(full_name=None))


def test_build_document_rejects_non_latin_filename() -> None:
    with pytest.raises(RenderValidationError, match="Latin letters"):
        make_document(profile=make_profile(full_name="李"))


def test_guardrail_blocks_new_claim_in_approved_bullet() -> None:
    item = make_item(0, bullets=["Built a Django backend with REST APIs"])
    with pytest.raises(RenderValidationError, match="new claim"):
        make_document(
            items=[item],
            approved={item["id"]: {0: "Built a Django backend, reducing latency by 42%"}},
        )


def test_guardrail_blocks_new_tool_in_approved_bullet() -> None:
    item = make_item(0, bullets=["Built a Django backend with REST APIs"])
    with pytest.raises(RenderValidationError, match="Kubernetes"):
        make_document(
            items=[item],
            approved={
                item["id"]: {
                    0: "Built a Django backend with REST APIs on Kubernetes"
                }
            },
        )


def test_safe_approved_bullet_is_used() -> None:
    item = make_item(0, bullets=["Built a Django backend with REST APIs"])
    document, rewrites = make_document(
        items=[item],
        approved={
            item["id"]: {0: "Built REST APIs with a Django backend"}
        },
    )
    assert rewrites == 1
    assert document.sections[0].items[0].bullets == [
        "Built REST APIs with a Django backend"
    ]


def test_skills_are_ordered_by_jd_relevance_and_claimed_only() -> None:
    item = make_item(0)
    item["skills"] = [
        {"id": "docker", "name": "Docker", "category": "Tools", "level": 2},
        {"id": "python", "name": "Python", "category": "Languages", "level": 4},
        {"id": "postgresql", "name": "PostgreSQL", "category": "Databases", "level": 3},
        {"id": "django", "name": "Django", "category": "Frameworks", "level": 3},
    ]
    document, _ = make_document(
        items=[item],
        keywords=["Python", "Django", "PostgreSQL"],
        requirement_skill_ids={"python", "django"},
    )
    assert [group.category for group in document.skill_groups] == [
        "Languages",
        "Frameworks",
        "Databases",
        "Tools",
    ]
    assert "Kubernetes" not in {
        skill for group in document.skill_groups for skill in group.skills
    }


def test_pdf_docx_and_ats_checks_pass() -> None:
    education = {
        "id": ITEM_IDS[0],
        "kind": "education",
        "title": "B.Tech, Computer Science and Engineering",
        "organization": "SRM Institute of Science and Technology",
        "location": "Chennai, India",
        "start_date": "2024-08-01",
        "end_date": "2028-06-01",
        "is_current": False,
        "summary": "CGPA 8.70/10.",
        "bullets": [],
        "url": None,
        "skills": [],
    }
    experience = make_item(1, bullets=["Built a Django backend with REST APIs"], is_current=True)
    project = make_item(
        2,
        kind="project",
        title="Campus Marketplace",
        bullets=["Built a food-rescue marketplace with Next.js and FastAPI"],
        url="https://github.com/example/campus-marketplace",
    )
    project["start_date"] = "2024-09-01"
    project["end_date"] = "2024-12-01"
    project["is_current"] = False

    document, rewrites = make_document(
        items=[education, experience, project],
        keywords=["Python", "Django", "TypeScript"],
        requirement_skill_ids={"python", "django", "postgresql"},
    )
    pdf, docx, pages, layout, checks, links, passed = render(document, 1)

    assert pages == 1
    assert layout == "standard"
    assert passed, [check for check in checks if not check["passed"]]
    assert rewrites == 0
    assert len(links) == 4
    assert all(link.present and link.visible for link in links)

    reader = PdfReader(io.BytesIO(pdf))
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    assert "Alex Sharma" in text
    assert "EDUCATION" in text
    assert "EXPERIENCE" in text
    assert "PROJECTS" in text
    assert "SKILLS" in text
    assert "B.Tech, Computer Science and Engineering" in text
    assert "Campus Marketplace" in text
    assert "Kubernetes" not in text

    docx_doc = DocxDocument(io.BytesIO(docx))
    assert len(docx_doc.tables) == 0
    assert len(docx_doc.inline_shapes) == 0
    assert not any(
        paragraph.text.strip()
        for section in docx_doc.sections
        for paragraph in section.header.paragraphs
    )
    assert not any(
        paragraph.text.strip()
        for section in docx_doc.sections
        for paragraph in section.footer.paragraphs
    )


@pytest.mark.parametrize(
    ("status", "reachable"),
    [
        (200, True),
        (301, True),
        (401, True),
        (403, True),
        (405, True),
        (406, True),
        (429, True),
        (999, True),
        (400, False),
        (404, False),
        (410, False),
        (500, False),
        (503, False),
    ],
)
def test_link_status_reachability(status: int, reachable: bool) -> None:
    assert is_reachable_status(status) is reachable


def test_check_links_rejects_non_http_url() -> None:
    url = "file:///etc/passwd"
    results = asyncio.run(check_links([url]))
    assert results[url].reachable is False
    assert results[url].detail


def test_contact_field_missing_from_pdf_fails_check() -> None:
    document, _ = make_document()
    pdf, docx, _pages, _layout = generate_files(document, 1)
    document.phone = "+1 555 0100"
    checks, _links, passed = evaluate_ats(
        pdf_bytes=pdf,
        docx_bytes=docx,
        document=document,
        page_budget=1,
        link_checks=fake_link_checks(document),
    )
    assert not check_by_key(checks, "contact_body_only")["passed"]
    assert not passed


def test_unreachable_link_fails_link_check() -> None:
    item = make_item(2, kind="project", title="Campus Marketplace")
    item["url"] = "https://github.com/example/broken"
    document, _ = make_document(items=[item])
    pdf, docx, _pages, _layout = generate_files(document, 1)
    link_checks = {
        url: LinkCheck(url=url, reachable=True) for url in document.all_links()
    }
    link_checks[item["url"]] = LinkCheck(
        url=item["url"],
        reachable=False,
        status=404,
        detail="HTTP 404",
    )
    checks, _links, passed = evaluate_ats(
        pdf_bytes=pdf,
        docx_bytes=docx,
        document=document,
        page_budget=1,
        link_checks=link_checks,
    )
    links_check = check_by_key(checks, "links")
    assert not links_check["passed"]
    assert "HTTP 404" in links_check["detail"]
    assert not passed


def test_two_page_export_keeps_contact_on_page_one() -> None:
    items: list[dict[str, Any]] = []
    for index in range(8):
        item = make_item(
            index,
            bullets=[
                "Built a Django backend with PostgreSQL and Redis, reducing p95 "
                "latency by 32% while supporting a growing campus user base.",
                "Automated release checks with GitHub Actions, cutting manual QA "
                "time by six hours per week and improving release confidence.",
                "Documented the service and wrote integration tests for the team.",
                "Reviewed pull requests and improved error handling across the API.",
                "Partnered with design to ship a responsive dashboard for operators.",
            ],
            title=f"Software Engineering Intern {index + 1}",
            is_current=False,
        )
        item["start_date"] = "2025-05-01"
        item["end_date"] = "2025-08-01"
        item["id"] = f"00000000-0000-0000-0000-{index + 1:012d}"
        items.append(item)

    document, _ = make_document(items=items)
    pdf, docx, pages, layout, checks, _links, passed = render(document, 2)

    assert pages >= 2
    assert layout in {"standard", "compact"}
    assert check_by_key(checks, "contact_body_only")["passed"]
    assert passed, [check for check in checks if not check["passed"]]

    reader = PdfReader(io.BytesIO(pdf))
    page_text = [page.extract_text() or "" for page in reader.pages]
    assert "alex@example.com" in page_text[0]
    for later in page_text[1:]:
        assert "alex@example.com" not in later
