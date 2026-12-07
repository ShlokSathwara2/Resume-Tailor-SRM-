from __future__ import annotations

import argparse
import getpass
import sys

from argon2 import PasswordHasher

from .auth import create_access_token
from .config import get_settings


def hash_password() -> None:
    password = getpass.getpass("Password: ")
    confirm = getpass.getpass("Confirm: ")
    if password != confirm:
        raise SystemExit("Passwords do not match")
    if len(password) < 12:
        raise SystemExit("Use at least 12 characters")
    print(PasswordHasher().hash(password))


def show_token() -> None:
    settings = get_settings()
    token, ttl = create_access_token(settings)
    print(token)
    print(f"expires_in={ttl}", file=sys.stderr)


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("hash-password", help="generate an argon2id hash for APP_PASSWORD_HASH")
    subparsers.add_parser("token", help="print a local development JWT")
    args = parser.parse_args()

    if args.command == "hash-password":
        hash_password()
    elif args.command == "token":
        show_token()


if __name__ == "__main__":
    main()
