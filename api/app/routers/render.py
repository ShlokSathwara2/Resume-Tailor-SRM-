from __future__ import annotations

import base64

from fastapi import APIRouter, Depends, HTTPException, Request

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..render import (
    RenderValidationError,
    build_document,
    check_links,
    evaluate_ats,
    generate_files,
)
from ..schemas import (
    RenderCheckOut,
    RenderLinkOut,
    RenderResumeIn,
    RenderResumeOut,
)
from ..tailor_context import load_tailor_context
from .resume import fetch_items

router = APIRouter()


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


@router.post("/tailored", response_model=RenderResumeOut)
async def render_tailored(
    payload: RenderResumeIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> RenderResumeOut:
    """Build an ATS-checked PDF and DOCX from the selected tailored set.

    Read-only: the master resume, profile and saved JDs are never modified.
    Approved rewrites are re-validated here, so a tampered client cannot sneak a
    new claim into the exported file.
    """
    db: Database = request.app.state.db

    context = await load_tailor_context(
        db, user.id, str(payload.company_id), payload.jd_id
    )
    items = await fetch_items(db, user.id)
    items_by_id = {item.id: item.model_dump() for item in items}
    profile_email = (context["profile"] or {}).get("email") or ""

    approved: dict[str, dict[int, str]] = {}
    for entry in payload.items:
        item_id = str(entry.item_id)
        approved[item_id] = {
            bullet.index: bullet.text for bullet in entry.bullets
        }

    comparison = context["comparison"]
    try:
        document, rewrite_count = build_document(
            profile=context["profile"],
            email=profile_email,
            items_by_id=items_by_id,
            item_order=[str(entry.item_id) for entry in payload.items],
            approved=approved,
            keywords=context["keywords"],
            requirement_skill_ids={
                str(requirement["skill_id"])
                for requirement in comparison["requirements"]
            },
            skill_lexicon=await _skill_lexicon(db),
        )
    except RenderValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    pdf_bytes, docx_bytes, pages, layout = generate_files(
        document, payload.page_budget
    )
    link_checks = await check_links(document.all_links())
    checks, links, passed = evaluate_ats(
        pdf_bytes=pdf_bytes,
        docx_bytes=docx_bytes,
        document=document,
        page_budget=payload.page_budget,
        link_checks=link_checks,
    )

    return RenderResumeOut(
        filename_base=document.filename_base,
        pdf_filename=f"{document.filename_base}.pdf",
        docx_filename=f"{document.filename_base}.docx",
        pdf_base64=base64.b64encode(pdf_bytes).decode("ascii"),
        docx_base64=base64.b64encode(docx_bytes).decode("ascii"),
        page_count=pages,
        page_budget=payload.page_budget,
        layout=layout,
        passed=passed,
        checks=[RenderCheckOut(**check) for check in checks],
        links=[
            RenderLinkOut(
                url=link.url,
                present=link.present,
                visible=link.visible,
                status=link.status,
                reachable=link.reachable,
                detail=link.detail,
            )
            for link in links
        ],
        section_count=len(document.sections),
        item_count=document.item_count,
        bullet_count=document.bullet_count,
        rewrite_count=rewrite_count,
        notes=[
            "Preview only. Building a file does not edit the master resume, "
            "profile or any saved JD.",
            "Locked rewrites are re-checked with the honesty guardrails before "
            "they reach the file.",
            "The PDF is the ATS-checked artifact; the DOCX may reflow slightly "
            "when opened in Word.",
        ],
    )
