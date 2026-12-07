#!/usr/bin/env python
"""Sync the linked Neon branch env into the API's local env file.

Neon writes pooled and direct URLs to the repo-root `.env.local`. The API keeps
its own secrets in `api/.env`. This script:

  * uses Neon's pooled URL for runtime traffic and rewrites the role to the
    read-only `app_reader` role (the runtime role from db/migrations/002_rls.sql);
  * uses Neon's direct/unpooled URL only for migrations and seeding;
  * preserves every other value already in `api/.env`;
  * creates a strong `APP_READER_PASSWORD` when one is missing, still the local
    development value, or when `--rotate-reader-password` is passed.

It never prints passwords. Run it with the API virtualenv:

    api/.venv/Scripts/python.exe scripts/sync-neon-env.py

After changing the reader password for an existing role, run the provisioning
step so the role password in Postgres matches:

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
WEAK_READER_PASSWORDS = {"app_reader_dev", "CHANGE_ME", "changeme", ""}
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


def reader_url(pooled_url: str, password: str) -> str:
    """Swap the owner credentials for app_reader while keeping the pooled host."""
    parts = urlsplit(pooled_url)
    if not parts.hostname or not parts.path:
        raise SystemExit("Neon DATABASE_URL is not a valid Postgres URL")
    netloc = f"app_reader:{quote(password, safe='')}@{parts.hostname}"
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
    args = parser.parse_args()

    neon = parse_env(args.neon_env)
    api = parse_env(args.api_env) if args.api_env.exists() else {}

    direct = neon.get("DATABASE_URL_UNPOOLED") or neon.get("DATABASE_URL")
    pooled = neon.get("DATABASE_URL") or neon.get("DATABASE_URL_UNPOOLED")
    if not direct or not pooled:
        raise SystemExit(
            "No Neon URLs found. Run `neon deploy` first (or `neon env pull`)."
        )

    password = api.get("APP_READER_PASSWORD", "")
    generated = False
    if args.rotate_reader_password or password in WEAK_READER_PASSWORDS:
        password = secrets.token_urlsafe(36)
        generated = True

    app_url = reader_url(pooled, password)
    updates = {
        "DATABASE_URL": app_url,
        "MIGRATION_DATABASE_URL": direct,
        "APP_READER_PASSWORD": password,
    }
    update_env_file(args.api_env, updates)

    print(f"Updated {args.api_env} (other keys preserved).")
    print(f"  runtime DATABASE_URL          -> {describe(app_url)}")
    print(f"  migration MIGRATION_DATABASE_URL -> {describe(direct)}")
    print(f"  APP_READER_PASSWORD           -> {'newly generated' if generated else 'unchanged'}")
    print("No secret values were printed.")


if __name__ == "__main__":
    main()
