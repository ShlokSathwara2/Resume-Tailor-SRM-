from __future__ import annotations

import re
from typing import Any

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..auth import AuthenticatedUser, require_user
from ..db import Database
from ..schemas import (
    GithubImportIn,
    GithubImportOut,
    GithubRepoOut,
    GithubReposOut,
    ResumeItemIn,
)
from .resume import INSERT_ITEM, _item_params, get_writer_db

router = APIRouter()

USERNAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,38}$")

GITHUB_API = "https://api.github.com"


def _headers(settings: Any) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "resume-tailor",
    }
    token = getattr(settings, "github_token", None)
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _repo(row: dict[str, Any]) -> GithubRepoOut:
    return GithubRepoOut(
        full_name=str(row.get("full_name") or ""),
        name=str(row.get("name") or ""),
        html_url=str(row.get("html_url") or ""),
        description=row.get("description"),
        language=row.get("language"),
        topics=list(row.get("topics") or []),
        stars=int(row.get("stargazers_count") or 0),
        fork=bool(row.get("fork")),
        updated_at=row.get("updated_at"),
    )


@router.get("/repos", response_model=GithubReposOut)
async def list_github_repos(
    username: str,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> GithubReposOut:
    """Read public repository metadata. Nothing is stored by this endpoint."""
    cleaned = username.strip()
    if not USERNAME_RE.fullmatch(cleaned):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Enter a valid GitHub username.",
        )

    settings = request.app.state.settings
    url = (
        f"{GITHUB_API}/users/{cleaned}/repos"
        "?per_page=100&sort=updated&type=owner"
    )
    try:
        async with httpx.AsyncClient(
            timeout=settings.rewrite_timeout_seconds
        ) as client:
            response = await client.get(url, headers=_headers(settings))
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub could not be reached. Try again in a moment.",
        ) from exc

    if response.status_code == 404:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That GitHub user was not found.",
        )
    if response.status_code in {403, 429}:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                "GitHub is rate-limiting this deployment. Try again later, or "
                "ask the owner to set GITHUB_TOKEN."
            ),
        )
    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub returned an unexpected response.",
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub returned data this app could not read.",
        ) from exc
    if not isinstance(payload, list):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="GitHub returned an unexpected response.",
        )

    items = [_repo(row) for row in payload if isinstance(row, dict)]
    items.sort(key=lambda repo: (repo.fork, -repo.stars, repo.full_name.lower()))
    notes = [
        "Only public repository metadata is read: name, description, link, "
        "primary language, topics and stars.",
        "No code is copied and no commit history is read. Add dates, bullets "
        "and the skills each project actually proves yourself.",
    ]
    if not settings.github_token:
        notes.append(
            "This deployment has no GITHUB_TOKEN, so GitHub's public rate "
            "limit applies."
        )
    return GithubReposOut(username=cleaned, items=items, notes=notes)


@router.post("/import", response_model=GithubImportOut)
async def import_github_repos(
    payload: GithubImportIn,
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
    db: Database = Depends(get_writer_db),
) -> GithubImportOut:
    """Create review-ready project items from selected public repositories.

    The request body is user-selected metadata. The server still re-validates
    every field and only accepts github.com links.
    """
    created_ids: list[str] = []
    async with db.user_connection(user.id) as conn:
        for repo in payload.items:
            tags: list[str] = []
            for value in [repo.language, *repo.topics]:
                cleaned = (value or "").strip()
                if cleaned and cleaned.lower() not in {
                    tag.lower() for tag in tags
                }:
                    tags.append(cleaned[:80])
            item = ResumeItemIn(
                kind="project",
                title=repo.name,
                organization="GitHub",
                summary=repo.description,
                url=repo.html_url,
                tags=tags[:30],
            )
            created = await (
                await conn.execute(INSERT_ITEM, (user.id, *_item_params(item)))
            ).fetchone()
            if created is None:
                raise HTTPException(
                    status_code=500,
                    detail="A selected repository could not be saved.",
                )
            created_ids.append(str(created["id"]))

    return GithubImportOut(
        imported_count=len(created_ids),
        notes=[
            f"Added {len(created_ids)} project item"
            f"{'s' if len(created_ids) != 1 else ''} to your master resume.",
            "Open each item to add dates, bullets, metrics and the skills it "
            "actually proves. GitHub metadata alone is not a resume claim.",
        ],
    )
