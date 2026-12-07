#!/usr/bin/env python
"""Sync the linked Neon branch env into the API's local env file.

Neon writes pooled and direct URLs to the repo-root `.env.local`. The API keeps
its own secrets in `api/.env`. This script:

  * uses Neon's pooled URL for runtime traffic and rewrites the roles to the
    least-privilege `app_reader` (SELECT only) and `app_writer` (resume CRUD only)
    roles created by db/migrations/002_rls.sql and 004_resume_rls.sql;
  * uses Neon's direct/unpooled URL only for migrations and seeding;
  * preserves every other value already in `api/.env`;
  * creates strong role passwords when one is missing, still the local
    development value, or when the matching `--rotate-*` flag is passed.

It never prints passwords. Run it with the API virtualenv:

    api/.venv/Scripts/python.exe scripts/sync-neon-env.py

After changing a password for an existing role, run the provisioning step so
the role password in Postgres matches:

    cd api && python -m app.db_setup all
"""

from __future__ import annotations

import argparse
import re
import secrets
from pathlib import Path
from urllib.parse import quote, urlsplit, urlunsplit

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_NEON_ENV = ROOT / ".env.local"
DEFAULT_API_ENV = ROOT / "api" / ".env"
WEAK_PASSWORDS = {
    "app_reader_dev",
    "app_writer_dev",
    "CHANGE_ME",
    "changeme",
    "",
}
ENV_KEY = re.compile(r"^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=")


def parse_env(path: Path) -> dict[str, str]:
    if not path.exists():
        raise SystemExit(f"Missing env file: {path}")
    return {key: value for key, value in dotenv_values(path).items() if value is not None}


def update_env_file(path: Path, updates: dict[str, str]) -> None:
    """Replace keys in place, preserving comments and untouched values."""
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    seen: set[str] = set()
    output: list[str] = []

    for line in lines:
        match = ENV_KEY.match(line)
        if match and match.group(1) in updates:
            key = match.group(1)
            output.append(f"{key}={updates[key]}")
            seen.add(key)
        else:
            output.append(line)

    for key, value in updates.items():
        if key not in seen:
            output.append(f"{key}={value}")

    path.write_text("\n".join(output).rstrip() + "\n", encoding="utf-8")


def role_url(pooled_url: str, role: str, password: str) -> str:
    """Swap the owner credentials for a runtime role while keeping the host."""
    parts = urlsplit(pooled_url)
    if not parts.hostname or not parts.path:
        raise SystemExit("Neon DATABASE_URL is not a valid Postgres URL")
    netloc = f"{role}:{quote(password, safe='')}@{parts.hostname}"
    if parts.port:
        netloc += f":{parts.port}"
    return urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))


def describe(url: str) -> str:
    parts = urlsplit(url)
    user = parts.username or "?"
    return f"{user}@{parts.hostname}{parts.path}"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--neon-env", type=Path, default=DEFAULT_NEON_ENV)
    parser.add_argument("--api-env", type=Path, default=DEFAULT_API_ENV)
    parser.add_argument(
        "--rotate-reader-password",
        action="store_true",
        help="Generate a new app_reader password even if one already exists",
    )
    parser.add_argument(
        "--rotate-writer-password",
        action="store_true",
        help="Generate a new app_writer password even if one already exists",
    )
    args = parser.parse_args()

    neon = parse_env(args.neon_env)
    api = parse_env(args.api_env) if args.api_env.exists() else {}

    direct = neon.get("DATABASE_URL_UNPOOLED") or neon.get("DATABASE_URL")
    pooled = neon.get("DATABASE_URL") or neon.get("DATABASE_URL_UNPOOLED")
    if not direct or not pooled:
        raise SystemExit(
            "No Neon URLs found. Run `neon deploy` first (or `neon env pull`)."
        )

    reader_password = api.get("APP_READER_PASSWORD", "")
    reader_generated = False
    if args.rotate_reader_password or reader_password in WEAK_PASSWORDS:
        reader_password = secrets.token_urlsafe(36)
        reader_generated = True

    writer_password = api.get("APP_WRITER_PASSWORD", "")
    writer_generated = False
    if args.rotate_writer_password or writer_password in WEAK_PASSWORDS:
        writer_password = secrets.token_urlsafe(36)
        writer_generated = True

    reader_url = role_url(pooled, "app_reader", reader_password)
    writer_url = role_url(pooled, "app_writer", writer_password)
    updates = {
        "DATABASE_URL": reader_url,
        "DATABASE_WRITER_URL": writer_url,
        "MIGRATION_DATABASE_URL": direct,
        "APP_READER_PASSWORD": reader_password,
        "APP_WRITER_PASSWORD": writer_password,
    }
    update_env_file(args.api_env, updates)

    print(f"Updated {args.api_env} (other keys preserved).")
    print(f"  runtime DATABASE_URL             -> {describe(reader_url)}")
    print(f"  runtime DATABASE_WRITER_URL      -> {describe(writer_url)}")
    print(f"  migration MIGRATION_DATABASE_URL -> {describe(direct)}")
    print(
        "  APP_READER_PASSWORD              -> "
        f"{'newly generated' if reader_generated else 'unchanged'}"
    )
    print(
        "  APP_WRITER_PASSWORD              -> "
        f"{'newly generated' if writer_generated else 'unchanged'}"
    )
    print("No secret values were printed.")


if __name__ == "__main__":
    main()
