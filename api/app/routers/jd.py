from __future__ import annotations

import logging
from typing import Any
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from psycopg.types.json import Jsonb

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..jd_fetch import JDUrlError, fetch_jd_text
from ..jd_merge import merge_jd
from ..jd_parser import JDParseError, parse_jd
from ..profile_data import fetch_profile, fetch_resume_levels
from ..schemas import (
    JDCompanyListOut,
    JDCompanyOptionOut,
    JDComparisonOut,
    JDParseIn,
    JDParseOut,
    JDParseResponse,
    ProfileOut,
)

router = APIRouter()
logger = logging.getLogger("resume_tailor.jd")


@router.get("/companies", response_model=JDCompanyListOut)
async def list_jd_companies(
    request: Request,
    _user: AuthenticatedUser = Depends(require_user),
) -> JDCompanyListOut:
    db: Database = request.app.state.db
    async with db.connection() as conn:
        rows = await (
            await conn.execute(
                """
                select id, name, slug, segment, tier
                from companies
                order by tier asc, name asc
                """
            )
        ).fetchall()
    return JDCompanyListOut(
        items=[
            JDCompanyOptionOut(
                id=str(row["id"]),
                name=row["name"],
                slug=row["slug"],
                segment=row["segment"],
                tier=int(row["tier"]),
            )
            for row in rows
        ]
    )


async def _save_parse(
    db: Database | None,
    *,
    user_id: UUID,
    company_id: str | None,
    source_type: str,
    source_url: str | None,
    raw_text: str,
    parsed: dict[str, Any],
) -> str | None:
    if db is None or company_id is None:
        return None
    try:
        async with db.user_connection(user_id) as conn:
            row = await (
                await conn.execute(
                    """
                    insert into jd_parses
                        (user_id, company_id, source_type, source_url, title,
                         employment_type, seniority, location, work_mode,
                         raw_text, parsed)
                    values
                        (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    returning id
                    """,
                    (
                        user_id,
                        company_id,
                        source_type,
                        source_url,
                        parsed.get("title"),
                        parsed["employment_type"],
                        parsed["seniority"],
                        parsed.get("location"),
                        parsed["work_mode"],
                        raw_text,
                        Jsonb(parsed),
                    ),
                )
            ).fetchone()
    except Exception as exc:  # noqa: BLE001 - persistence must not hide the parse
        logger.warning("could not persist JD parse: %s", exc)
        return None
    return str(row["id"]) if row else None


@router.post("/parse", response_model=JDParseResponse)
async def parse_live_jd(
    payload: JDParseIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> JDParseResponse:
    db: Database = request.app.state.db
    source_type = "url" if payload.url else "paste"
    source_url = payload.url

    raw_text = payload.text
    if payload.url:
        try:
            raw_text = await fetch_jd_text(payload.url)
        except JDUrlError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail=str(exc),
            ) from exc
        except httpx.HTTPError as exc:
            logger.warning("JD fetch failed for %s: %s", payload.url, exc)
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Could not fetch that job URL. Paste the JD text instead.",
            ) from exc

    if not raw_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Paste the JD text or provide a URL.",
        )

    try:
        parsed = parse_jd(raw_text, title_hint=payload.title_hint)
    except JDParseError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc

    company: dict[str, Any] | None = None
    overrides: list[dict[str, Any]] = []
    async with db.user_connection(user.id) as conn:
        if payload.company_id is not None:
            company_row = await (
                await conn.execute(
                    """
                    select id, name, slug, segment, tier
                    from companies
                    where id = %s
                    """,
                    (payload.company_id,),
                )
            ).fetchone()
            if company_row is None:
                raise HTTPException(status_code=404, detail="Company not found")
            company = dict(company_row)
            override_rows = await (
                await conn.execute(
                    """
                    select sr.skill_id, sr.target_level, s.name, s.category
                    from skill_requirements sr
                    join skills s on s.id = sr.skill_id
                    where sr.company_id = %s
                    order by s.category asc, s.name asc
                    """,
                    (payload.company_id,),
                )
            ).fetchall()
            overrides = [dict(row) for row in override_rows]

        profile_row = await fetch_profile(conn, user.id)
        resume_levels = await fetch_resume_levels(conn, user.id)

    profile = ProfileOut(**profile_row) if profile_row else ProfileOut()
    comparison = merge_jd(
        parsed,
        company=company,
        overrides=overrides,
        profile=dict(profile_row) if profile_row else {},
        resume_levels=resume_levels,
    )

    writer: Database | None = getattr(request.app.state, "db_writer", None)
    parse_id = await _save_parse(
        writer,
        user_id=user.id,
        company_id=str(payload.company_id) if payload.company_id else None,
        source_type=source_type,
        source_url=source_url,
        raw_text=raw_text,
        parsed=parsed,
    )

    return JDParseResponse(
        parse=JDParseOut(**parsed),
        comparison=JDComparisonOut(**comparison),
        profile=profile,
        saved=parse_id is not None,
        parse_id=parse_id,
    )
