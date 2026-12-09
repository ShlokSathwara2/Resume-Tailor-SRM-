from __future__ import annotations

import argparse
import getpass
import sys

import psycopg
from argon2 import PasswordHasher

from .auth import AuthenticatedUser, create_access_token, normalize_handle
from .config import get_settings


def hash_password() -> None:
    password = getpass.getpass("Password: ")
    confirm = getpass.getpass("Confirm: ")
    if password != confirm:
        raise SystemExit("Passwords do not match")
    if len(password) < 12:
        raise SystemExit("Use at least 12 characters")
    print(PasswordHasher().hash(password))


def _find_user(handle: str | None) -> tuple:
    settings = get_settings()
    conninfo = settings.database_writer_url or settings.database_url
    with psycopg.connect(conninfo) as conn:
        if handle is not None:
            row = conn.execute(
                """
                select id, handle, display_name, is_owner
                from users
                where handle = %s and is_claimed
                """,
                (normalize_handle(handle),),
            ).fetchone()
        else:
            row = conn.execute(
                """
                select id, handle, display_name, is_owner
                from users
                where is_claimed
                order by is_owner desc, created_at asc
                limit 1
                """
            ).fetchone()
    if row is None:
        raise SystemExit(
            "No claimed account found. Sign up first or pass --handle."
        )
    return row


def show_token(handle: str | None) -> None:
    settings = get_settings()
    row = _find_user(handle)
    user = AuthenticatedUser(
        id=row[0],
        handle=row[1],
        display_name=row[2],
        is_owner=row[3],
    )
    token, ttl = create_access_token(settings, user)
    print(token)
    print(f"expires_in={ttl}", file=sys.stderr)


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser(
        "hash-password",
        help="generate an argon2id hash (legacy APP_PASSWORD_HASH support)",
    )
    token_parser = subparsers.add_parser(
        "token", help="print a local development JWT for a claimed account"
    )
    token_parser.add_argument(
        "--handle",
        default=None,
        help="account handle (defaults to the owner account)",
    )
    args = parser.parse_args()

    if args.command == "hash-password":
        hash_password()
    elif args.command == "token":
        show_token(args.handle)


if __name__ == "__main__":
    main()
