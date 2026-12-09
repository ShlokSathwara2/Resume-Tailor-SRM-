from __future__ import annotations

import re
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from psycopg.types.json import Jsonb

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..relevance import LINE_CAPACITY, rank_resume_items
from ..render import (
    RenderSkillGroup,
    RenderValidationError,
    build_document,
    generate_files,
)
from ..rewrite import deterministic_rewrite, target_tense, validate_rewrite
from ..schemas import (
    JDArchetypeOut,
    JDCompanyOut,
    SavedResumeOut,
    TailorGenerateIn,
    TailorGenerateOut,
    TailorJdOut,
    TailorPreviewOut,
)
from ..snapshots import build_snapshot
from ..tailor_context import load_tailor_context
from .resume import fetch_items, get_writer_db
from .resumes_library import SAVED_COLUMNS, _saved

router = APIRouter()

UPLOAD_KINDS = {
    "education",
    "experience",
    "project",
    "research",
    "achievement",
    "certification",
}


async def _skill_lexicon(db: Database) -> set[str]:
    async with db.connection() as conn:
        rows = await (
            await conn.execute(
                """
                select name from resume_skill_catalog
                union
                select name from skills
                """
            )
        ).fetchall()
    return {
        str(row["name"]).strip()
        for row in rows
        if str(row["name"] or "").strip()
    }


async def _skill_catalog(
    db: Database,
) -> dict[str, tuple[str, str]]:
    async with db.connection() as conn:
        rows = await (
            await conn.execute(
                """
                select name, category
                from resume_skill_catalog
                order by category_order asc, category asc, sort_order asc
                """
            )
        ).fetchall()
    return {
        str(row["name"]).strip().casefold(): (
            str(row["name"]).strip(),
            str(row["category"]),
        )
        for row in rows
        if str(row["name"] or "").strip()
    }


def _prompt_terms(prompt: str | None, lexicon: set[str]) -> list[str]:
    """Match prompt words to known skill names without inventing new terms."""
    if not prompt:
        return []
    folded = prompt.casefold()
    found: list[str] = []
    for term in sorted(lexicon, key=len, reverse=True):
        cleaned = term.strip()
        if len(cleaned) < 2 or len(cleaned) > 60:
            continue
        pattern = rf"(?<![a-z0-9]){re.escape(cleaned.casefold())}(?![a-z0-9])"
        if re.search(pattern, folded):
            found.append(cleaned)
        if len(found) >= 20:
            break
    return found


def _approved_rewrites(
    *,
    items_by_id: dict[str, dict[str, Any]],
    item_order: list[str],
    keywords: list[str],
    skill_lexicon: set[str],
) -> dict[str, dict[int, str]]:
    approved: dict[str, dict[int, str]] = {}
    for item_id in item_order:
        item = items_by_id[item_id]
        tense = target_tense(item)
        for index, original in enumerate(item.get("bullets") or []):
            suggested, _changes, _mirrors, _expansions = deterministic_rewrite(
                str(original),
                item=item,
                keywords=keywords,
                tense=tense,
            )
            if suggested.strip() == str(original).strip():
                continue
            if validate_rewrite(str(original), suggested, item, skill_lexicon):
                continue
            approved.setdefault(item_id, {})[index] = suggested
    return approved


def _estimated_lines(item: dict[str, Any]) -> int:
    return 1 + len(item.get("bullets") or []) + (1 if item.get("summary") else 0)


def _trim_upload_items(
    items: list[dict[str, Any]], page_budget: int
) -> list[dict[str, Any]]:
    capacity = LINE_CAPACITY[1 if page_budget == 1 else 2]
    selected: list[dict[str, Any]] = []
    used = 0
    for item in items:
        lines = _estimated_lines(item)
        if selected and used + lines > capacity:
            continue
        selected.append(item)
        used += lines
    return selected


def _upload_items(parsed: dict[str, Any]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for index, raw in enumerate(parsed.get("items") or []):
        if not isinstance(raw, dict):
            continue
        kind = str(raw.get("kind") or "")
        title = str(raw.get("title") or "").strip()
        if kind not in UPLOAD_KINDS or not title:
            continue
        items.append(
            {
                "id": f"upload-{index + 1}",
                "kind": kind,
                "title": title,
                "organization": raw.get("organization"),
                "location": raw.get("location"),
                "start_date": raw.get("start_date"),
                "end_date": raw.get("end_date"),
                "is_current": bool(raw.get("is_current")),
                "dates_text": raw.get("dates_text"),
                "summary": raw.get("summary"),
                "bullets": [
                    str(value).strip()
                    for value in raw.get("bullets") or []
                    if str(value).strip()
                ],
                "tags": [],
                "url": raw.get("url"),
                "skills": [],
            }
        )
    return items


def _upload_skill_groups(
    names: list[str], catalog: dict[str, tuple[str, str]]
) -> list[RenderSkillGroup]:
    groups: dict[str, list[str]] = {}
    for raw in names:
        name = str(raw).strip()
        entry = catalog.get(name.casefold())
        if entry is None:
            # Keep the name exactly as written; it is still a resume claim, but
            # it has no catalog category yet.
            category = "Other"
            display = name
        else:
            display, category = entry
        bucket = groups.setdefault(category, [])
        if display not in bucket:
            bucket.append(display)
    return [
        RenderSkillGroup(category=category, skills=skills[:24])
        for category, skills in groups.items()
        if skills
    ]


async def _build_master_document(
    *,
    db: Database,
    user_id: UUID,
    context: dict[str, Any],
    keywords: list[str],
    page_budget: int,
    mode: str,
    skill_lexicon: set[str],
):
    items = await fetch_items(db, user_id)
    if not items:
        raise HTTPException(
            status_code=422,
            detail="Add at least one master-resume item before tailoring.",
        )

    ranked = rank_resume_items(
        items=[item.model_dump() for item in items],
        requirements=context["comparison"]["requirements"],
        keywords=keywords,
        cycle=context["cycle"],
        page_budget=page_budget,
    )
    kept_ids = {
        str(entry["id"])
        for entry in ranked["items"]
        if entry["suggested_keep"]
    }
    if mode == "light":
        item_order = [
            str(item.id) for item in items if str(item.id) in kept_ids
        ]
    else:
        item_order = [
            str(entry["id"])
            for entry in ranked["items"]
            if str(entry["id"]) in kept_ids
        ]
    if not item_order:
        item_order = [str(entry["id"]) for entry in ranked["items"][:1]]
    if not item_order:
        raise HTTPException(
            status_code=422,
            detail="No resume item could be selected for this page budget.",
        )

    items_by_id = {str(item.id): item.model_dump() for item in items}
    approved = (
        _approved_rewrites(
            items_by_id=items_by_id,
            item_order=item_order,
            keywords=keywords,
            skill_lexicon=skill_lexicon,
        )
        if mode == "rebuild"
        else {}
    )
    try:
        document, _rewrite_count = build_document(
            profile=context["profile"] or {},
            email=(context["profile"] or {}).get("email") or "",
            items_by_id=items_by_id,
            item_order=item_order,
            approved=approved,
            keywords=keywords,
            requirement_skill_ids={
                str(requirement["skill_id"])
                for requirement in context["comparison"]["requirements"]
            },
            skill_lexicon=skill_lexicon,
        )
    except RenderValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return document


async def _build_upload_document(
    *,
    db: Database,
    user_id: UUID,
    context: dict[str, Any],
    upload_id: UUID,
    page_budget: int,
    keywords: list[str],
    skill_lexicon: set[str],
    catalog: dict[str, tuple[str, str]],
):
    async with db.user_connection(user_id) as conn:
        upload = await (
            await conn.execute(
                """
                select id, filename, parsed
                from resume_uploads
                where id = %s and user_id = %s
                """,
                (upload_id, user_id),
            )
        ).fetchone()
    if upload is None:
        raise HTTPException(status_code=404, detail="Source upload not found")

    parsed = upload["parsed"] or {}
    upload_items = _trim_upload_items(
        _upload_items(parsed), page_budget
    )
    if not upload_items:
        raise HTTPException(
            status_code=422,
            detail=(
                "The uploaded resume has no reviewed sections yet. Import or "
                "review it first, or use the master resume as the source."
            ),
        )

    items_by_id = {item["id"]: item for item in upload_items}
    try:
        document, _rewrite_count = build_document(
            profile=context["profile"] or {},
            email=(context["profile"] or {}).get("email") or "",
            items_by_id=items_by_id,
            item_order=[item["id"] for item in upload_items],
            approved={},
            keywords=keywords,
            requirement_skill_ids={
                str(requirement["skill_id"])
                for requirement in context["comparison"]["requirements"]
            },
            skill_lexicon=skill_lexicon,
        )
    except RenderValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    groups = _upload_skill_groups(parsed.get("skills") or [], catalog)
    if groups:
        document.skill_groups = groups
    return document


@router.get("/{company_id}", response_model=TailorPreviewOut)
async def tailor_preview(
    company_id: str,
    request: Request,
    page_budget: int = Query(default=1, ge=1, le=2),
    jd_id: UUID | None = Query(default=None),
    user: AuthenticatedUser = Depends(require_user),
) -> TailorPreviewOut:
    db: Database = request.app.state.db
    context = await load_tailor_context(db, user.id, company_id, jd_id)
    comparison = context["comparison"]
    cycle = context["cycle"]
    keywords = context["keywords"]

    items = await fetch_items(db, user.id)
    ranked = rank_resume_items(
        items=[item.model_dump() for item in items],
        requirements=comparison["requirements"],
        keywords=keywords,
        cycle=cycle,
        page_budget=page_budget,
    )

    jd_row = context["jd_row"]
    jd_out = None
    if jd_row is not None:
        jd_out = TailorJdOut(
            id=str(jd_row["id"]),
            title=jd_row["title"],
            employment_type=jd_row["employment_type"],
            source_type=jd_row["source_type"],
            created_at=jd_row["created_at"],
        )

    return TailorPreviewOut(
        company=JDCompanyOut(**comparison["company"]),
        jd=jd_out,
        archetype=JDArchetypeOut(**comparison["archetype"]),
        requirements=comparison["requirements"],
        jd_keywords=keywords[:60],
        cycle=cycle,
        page_budget=page_budget,
        line_capacity=ranked["line_capacity"],
        items=ranked["items"],
        summary=ranked["summary"],
    )


@router.post("/generate", response_model=TailorGenerateOut)
async def generate_tailored_resumes(
    payload: TailorGenerateIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    writer: Database = Depends(get_writer_db),
) -> TailorGenerateOut:
    """Generate and freeze a light edit plus a full rebuild.

    The light copy keeps the chosen source's items and bullets. The rebuild
    reranks verified master items and applies only mechanical rewrites that pass
    the honesty guardrails. No new claims are generated.
    """
    db: Database = request.app.state.db
    context = await load_tailor_context(
        db, user.id, str(payload.company_id), payload.jd_id
    )
    lexicon = await _skill_lexicon(db)
    catalog = await _skill_catalog(db)
    prompt_terms = _prompt_terms(payload.prompt, lexicon)
    keywords = list(
        dict.fromkeys([*context["keywords"], *prompt_terms])
    )

    light_document = (
        await _build_upload_document(
            db=db,
            user_id=user.id,
            context=context,
            upload_id=payload.source_upload_id,
            page_budget=payload.page_budget,
            keywords=keywords,
            skill_lexicon=lexicon,
            catalog=catalog,
        )
        if payload.source == "upload" and payload.source_upload_id is not None
        else await _build_master_document(
            db=db,
            user_id=user.id,
            context=context,
            keywords=keywords,
            page_budget=payload.page_budget,
            mode="light",
            skill_lexicon=lexicon,
        )
    )
    rebuild_document = await _build_master_document(
        db=db,
        user_id=user.id,
        context=context,
        keywords=keywords,
        page_budget=payload.page_budget,
        mode="rebuild",
        skill_lexicon=lexicon,
    )

    # Render once here so the saved metadata reflects the real PDF page count.
    # A copy that still exceeds the chosen budget is rejected instead of being
    # stored with a page number it does not have.
    rendered_pages: dict[str, int] = {}
    for mode_label, mode_document in (
        ("light", light_document),
        ("rebuild", rebuild_document),
    ):
        try:
            _pdf, _docx, pages, _layout = generate_files(
                mode_document, payload.page_budget
            )
        except Exception as exc:  # noqa: BLE001 - do not leak document details
            raise HTTPException(
                status_code=500,
                detail="The generated resume could not be rendered.",
            ) from exc
        if pages > payload.page_budget:
            label = "light edit" if mode_label == "light" else "full rebuild"
            advice = (
                "Remove or shorten items, or choose the 2-page budget."
                if payload.page_budget == 1
                else "Remove or shorten items before generating."
            )
            raise HTTPException(
                status_code=422,
                detail=(
                    f"The {label} still runs to {pages} pages at the compact "
                    f"layout. {advice}"
                ),
            )
        rendered_pages[mode_label] = pages

    company = context["comparison"]["company"]
    jd_row = context["jd_row"]
    base_notes = [
        "The light edit keeps the chosen source's items and bullets. It selects "
        "what fits and renders the app's single-column ATS template; it does not "
        "preserve the original PDF/DOCX layout.",
        "The full rebuild scores verified master-resume items, reorders them for "
        "this company/JD and applies only mechanical rewrites that pass the "
        "honesty guardrails.",
        "The optional prompt is matched against known skill names and JD terms "
        "to influence ranking. It is not sent to a model and cannot add claims.",
        "Both copies are frozen snapshots. Later master-resume edits do not "
        "change them, and downloads are regenerated from the snapshot.",
    ]
    if payload.prompt:
        base_notes.append(
            "Prompt skill terms recognized: "
            + (", ".join(prompt_terms) if prompt_terms else "none")
            + "."
        )
    if payload.source == "upload":
        base_notes.append(
            "The light copy uses this upload's parser draft, not your reviewed "
            "master items. Review the upload first if any parsed field looks wrong."
        )

    rows: list[dict[str, Any]] = []
    async with writer.user_connection(user.id) as conn:
        for mode, document, source, upload_id in (
            (
                "light",
                light_document,
                payload.source,
                payload.source_upload_id,
            ),
            ("rebuild", rebuild_document, "master", None),
        ):
            snapshot = build_snapshot(
                company=company,
                mode=mode,
                page_budget=payload.page_budget,
                page_count=rendered_pages[mode],
                prompt=payload.prompt,
                source=source,
                source_upload_id=str(upload_id) if upload_id else None,
                document=document,
                notes=base_notes,
            )
            inserted = await (
                await conn.execute(
                    """
                    insert into tailored_resumes
                        (user_id, company_id, jd_parse_id, source_upload_id,
                         mode, page_count, prompt, snapshot)
                    values (%s, %s, %s, %s, %s, %s, %s, %s)
                    returning id
                    """,
                    (
                        user.id,
                        payload.company_id,
                        jd_row["id"] if jd_row else payload.jd_id,
                        upload_id,
                        mode,
                        payload.page_budget,
                        payload.prompt,
                        Jsonb(snapshot),
                    ),
                )
            ).fetchone()
            if inserted is None:
                raise HTTPException(
                    status_code=500, detail="The tailored resume could not be saved."
                )
            rows.append({"id": inserted["id"], "mode": mode})

    saved: dict[str, SavedResumeOut] = {}
    async with db.user_connection(user.id) as conn:
        for row in rows:
            found = await (
                await conn.execute(
                    f"select {SAVED_COLUMNS} from tailored_resumes "
                    "where id = %s and user_id = %s",
                    (row["id"], user.id),
                )
            ).fetchone()
            if found is not None:
                saved[row["mode"]] = _saved(found)
    if "light" not in saved or "rebuild" not in saved:
        raise HTTPException(
            status_code=500, detail="The generated resumes could not be loaded."
        )

    return TailorGenerateOut(
        light=saved["light"],
        rebuild=saved["rebuild"],
        notes=base_notes,
    )
