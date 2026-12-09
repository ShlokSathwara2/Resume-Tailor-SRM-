from __future__ import annotations

import json

import pytest

from app.render import (
    RenderItem,
    RenderSection,
    RenderSkillGroup,
    ResumeDocument,
    generate_files,
)
from app.snapshots import (
    SnapshotError,
    build_snapshot,
    document_from_dict,
    document_to_dict,
)


def _document() -> ResumeDocument:
    return ResumeDocument(
        name="Jane Doe",
        email="jane.doe@example.com",
        phone="+91 98765 43210",
        location="Chennai",
        profile_links=["https://github.com/jane"],
        sections=[
            RenderSection(
                heading="EXPERIENCE",
                items=[
                    RenderItem(
                        item_id="item-1",
                        kind="experience",
                        title="Software Engineering Intern",
                        organization="Acme Corp",
                        location=None,
                        dates="May 2024 - Aug 2024",
                        bullets=[
                            "Built a data pipeline that processed 2M records.",
                            "Automated weekly reporting with Python.",
                        ],
                        summary=None,
                        url=None,
                    )
                ],
            ),
            RenderSection(
                heading="PROJECTS",
                items=[
                    RenderItem(
                        item_id="item-2",
                        kind="project",
                        title="Campus Navigator",
                        organization="React, Node.js",
                        location=None,
                        dates="",
                        bullets=["Built an indoor navigation app."],
                        summary="Indoor navigation for the campus.",
                        url="https://github.com/jane/navigator",
                    )
                ],
            ),
        ],
        skill_groups=[
            RenderSkillGroup(category="Languages", skills=["Python", "SQL"]),
        ],
        filename_base="jane-doe",
    )


def test_snapshot_round_trip_is_self_contained() -> None:
    document = _document()
    snapshot = build_snapshot(
        company={"id": "company-1", "name": "Acme", "slug": "acme"},
        mode="light",
        page_budget=2,
        page_count=1,
        prompt="Emphasise Python",
        source="master",
        source_upload_id=None,
        document=document,
        notes=["Both copies are frozen snapshots."],
    )

    assert snapshot["version"] == 1
    assert snapshot["company"]["name"] == "Acme"
    assert snapshot["mode"] == "light"
    assert snapshot["page_budget"] == 2
    assert snapshot["page_count"] == 1
    assert snapshot["stats"] == {
        "item_count": 2,
        "bullet_count": 3,
        "section_count": 2,
        "skill_count": 2,
    }

    # Snapshot JSONB payload must be plain JSON with no live database ids.
    json.dumps(snapshot)
    restored = document_from_dict(snapshot["document"])
    assert restored == document
    assert document_to_dict(restored) == snapshot["document"]


def test_snapshot_regenerates_both_files() -> None:
    snapshot = build_snapshot(
        company={"id": "company-1", "name": "Acme", "slug": "acme"},
        mode="rebuild",
        page_budget=1,
        prompt=None,
        source="master",
        source_upload_id=None,
        document=_document(),
        notes=[],
    )
    document = document_from_dict(snapshot["document"])

    pdf_bytes, docx_bytes, pages, layout = generate_files(document, 1)

    assert pdf_bytes.startswith(b"%PDF")
    assert docx_bytes.startswith(b"PK")
    assert pages >= 1
    assert layout in {"standard", "compact"}


def test_snapshot_rejects_incomplete_documents() -> None:
    with pytest.raises(SnapshotError):
        document_from_dict(None)
    with pytest.raises(SnapshotError):
        document_from_dict({"sections": []})
    with pytest.raises(SnapshotError):
        document_from_dict(
            {
                "name": "Jane Doe",
                "email": "jane@example.com",
                "filename_base": "jane-doe",
                "sections": [],
            }
        )
