from __future__ import annotations

from app.relevance import LINE_CAPACITY
from app.routers.tailor import (
    _prompt_terms,
    _trim_upload_items,
    _upload_items,
    _upload_skill_groups,
)


def test_prompt_terms_match_only_known_skill_names() -> None:
    lexicon = {"Python", "SQL", "Docker", "C++"}

    assert set(
        _prompt_terms("Emphasise python, SQL and Docker please.", lexicon)
    ) == {"Python", "SQL", "Docker"}
    assert _prompt_terms("Use Kubernetes and Terraform", lexicon) == []
    assert _prompt_terms(None, lexicon) == []


def test_upload_items_keep_parsed_content_and_skip_unknown_kinds() -> None:
    parsed = {
        "items": [
            {
                "kind": "project",
                "title": "Campus Navigator",
                "organization": "React, Node.js",
                "dates_text": "2024 - 2025",
                "bullets": ["Built an indoor navigation app."],
                "skills": ["React"],
            },
            {"kind": "hobby", "title": "Chess"},
        ]
    }

    items = _upload_items(parsed)

    assert len(items) == 1
    assert items[0]["id"] == "upload-1"
    assert items[0]["title"] == "Campus Navigator"
    assert items[0]["dates_text"] == "2024 - 2025"
    assert items[0]["bullets"] == ["Built an indoor navigation app."]
    # Uploaded skills are listed separately, never attached to every item.
    assert items[0]["skills"] == []


def test_upload_skill_groups_use_catalog_categories_and_keep_unknown_names() -> None:
    catalog = {"python": ("Python", "Languages")}

    groups = _upload_skill_groups(["Python", "Not A Catalog Skill"], catalog)

    by_category = {group.category: group.skills for group in groups}
    assert by_category["Languages"] == ["Python"]
    assert by_category["Other"] == ["Not A Catalog Skill"]


def test_upload_items_are_trimmed_to_page_capacity() -> None:
    raw_items = [
        {
            "kind": "project",
            "title": f"Project {index}",
            "bullets": [],
        }
        for index in range(50)
    ]

    one_page = _trim_upload_items(_upload_items({"items": raw_items}), 1)
    two_pages = _trim_upload_items(_upload_items({"items": raw_items}), 2)

    assert len(one_page) == LINE_CAPACITY[1]
    assert len(two_pages) == 50
