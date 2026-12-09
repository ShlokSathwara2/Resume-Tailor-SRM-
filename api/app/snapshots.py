from __future__ import annotations

from typing import Any

from .render import RenderItem, RenderSection, RenderSkillGroup, ResumeDocument

SNAPSHOT_VERSION = 1


class SnapshotError(ValueError):
    """A stored resume snapshot is incomplete or malformed."""


def document_to_dict(document: ResumeDocument) -> dict[str, Any]:
    return {
        "name": document.name,
        "email": document.email,
        "phone": document.phone,
        "location": document.location,
        "profile_links": list(document.profile_links),
        "sections": [
            {
                "heading": section.heading,
                "items": [
                    {
                        "item_id": item.item_id,
                        "kind": item.kind,
                        "title": item.title,
                        "organization": item.organization,
                        "location": item.location,
                        "dates": item.dates,
                        "bullets": list(item.bullets),
                        "summary": item.summary,
                        "url": item.url,
                    }
                    for item in section.items
                ],
            }
            for section in document.sections
        ],
        "skill_groups": [
            {"category": group.category, "skills": list(group.skills)}
            for group in document.skill_groups
        ],
        "filename_base": document.filename_base,
    }


def document_from_dict(raw: Any) -> ResumeDocument:
    if not isinstance(raw, dict):
        raise SnapshotError("The saved resume snapshot is missing its document.")
    try:
        sections = [
            RenderSection(
                heading=str(section["heading"]),
                items=[
                    RenderItem(
                        item_id=str(item.get("item_id") or ""),
                        kind=str(item.get("kind") or ""),
                        title=str(item.get("title") or ""),
                        organization=item.get("organization"),
                        location=item.get("location"),
                        dates=str(item.get("dates") or ""),
                        bullets=[str(value) for value in item.get("bullets") or []],
                        summary=item.get("summary"),
                        url=item.get("url"),
                    )
                    for item in section.get("items") or []
                ],
            )
            for section in raw.get("sections") or []
        ]
        skill_groups = [
            RenderSkillGroup(
                category=str(group.get("category") or "Skills"),
                skills=[str(value) for value in group.get("skills") or []],
            )
            for group in raw.get("skill_groups") or []
        ]
        document = ResumeDocument(
            name=str(raw["name"]),
            email=str(raw["email"]),
            phone=raw.get("phone"),
            location=raw.get("location"),
            profile_links=[
                str(value) for value in raw.get("profile_links") or []
            ],
            sections=sections,
            skill_groups=skill_groups,
            filename_base=str(raw["filename_base"]),
        )
    except (KeyError, TypeError) as exc:
        raise SnapshotError("The saved resume snapshot is incomplete.") from exc
    if not document.sections:
        raise SnapshotError("The saved resume snapshot has no sections.")
    return document


def build_snapshot(
    *,
    company: dict[str, Any],
    mode: str,
    page_budget: int,
    page_count: int | None = None,
    prompt: str | None,
    source: str,
    source_upload_id: str | None,
    document: ResumeDocument,
    notes: list[str],
) -> dict[str, Any]:
    skill_count = sum(len(group.skills) for group in document.skill_groups)
    return {
        "version": SNAPSHOT_VERSION,
        "company": {
            "id": str(company.get("id") or ""),
            "name": str(company.get("name") or ""),
            "slug": str(company.get("slug") or ""),
        },
        "mode": mode,
        "page_budget": page_budget,
        "page_count": page_count or page_budget,
        "prompt": prompt,
        "source": source,
        "source_upload_id": source_upload_id,
        "created_with": "resume-tailor",
        "document": document_to_dict(document),
        "stats": {
            "item_count": document.item_count,
            "bullet_count": document.bullet_count,
            "section_count": len(document.sections),
            "skill_count": skill_count,
        },
        "notes": notes,
    }
