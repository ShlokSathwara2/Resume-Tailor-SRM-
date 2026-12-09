from __future__ import annotations

import hashlib
import re
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings

ALGORITHM = "HS256"
ISSUER = "resume-tailor-api"
AUDIENCE = "resume-tailor-web"
COOKIE_NAME = "rt_token"

HANDLE_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{2,31}$")
CODE_RE = re.compile(r"^\d{6}$")
RECOVERY_RE = re.compile(r"^[A-Z2-9]{4}-?[A-Z2-9]{4}-?[A-Z2-9]{4}$")

RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

# A valid hash used only to keep a missing-handle login as slow as a real one.
DUMMY_CODE_HASH = (
    "$argon2id$v=19$m=65536,t=3,p=4$CnZRP2tGBI23F1KaI9CXMA$"
    "rxCMboS+WhnHgDpxF9Ncj06WsoBgWzc8v6RJpffmMnY"
)

_bearer = HTTPBearer(auto_error=False)
_hasher = PasswordHasher()


@dataclass(frozen=True)
class AuthenticatedUser:
    id: UUID
    handle: str
    display_name: str
    is_owner: bool


def normalize_handle(value: str) -> str:
    return value.strip().lower()


def validate_handle(value: str) -> str:
    handle = normalize_handle(value)
    if not HANDLE_RE.fullmatch(handle):
        raise ValueError(
            "Handle must be 3–32 characters: lowercase letters, numbers, "
            "underscores or hyphens, starting with a letter or number."
        )
    return handle


def validate_code(value: str) -> str:
    code = value.strip()
    if not CODE_RE.fullmatch(code):
        raise ValueError("Code must be exactly 6 digits.")
    return code


def normalize_recovery_code(value: str) -> str:
    cleaned = re.sub(r"[^A-Z2-9]", "", value.strip().upper())
    if len(cleaned) != 12:
        raise ValueError("Recovery code must be 12 letters or numbers.")
    return f"{cleaned[0:4]}-{cleaned[4:8]}-{cleaned[8:12]}"


def generate_recovery_code() -> str:
    raw = "".join(secrets.choice(RECOVERY_ALPHABET) for _ in range(12))
    return f"{raw[0:4]}-{raw[4:8]}-{raw[8:12]}"


def generate_invite_code() -> str:
    return "".join(secrets.choice(INVITE_ALPHABET) for _ in range(10))


def hash_code(code: str) -> str:
    return _hasher.hash(code)


def verify_code(code: str, code_hash: str | None) -> bool:
    if not code_hash:
        return False
    try:
        return _hasher.verify(code_hash, code)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def hash_invite_code(code: str) -> str:
    normalized = re.sub(r"[^A-Z2-9]", "", code.strip().upper())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def create_access_token(
    settings: Settings, user: AuthenticatedUser
) -> tuple[str, int]:
    now = datetime.now(timezone.utc)
    ttl = settings.access_token_ttl_seconds
    payload = {
        "sub": str(user.id),
        "handle": user.handle,
        "name": user.display_name,
        "owner": user.is_owner,
        "iat": now,
        "exp": now + timedelta(seconds=ttl),
        "iss": ISSUER,
        "aud": AUDIENCE,
    }
    return jwt.encode(payload, settings.auth_secret, algorithm=ALGORITHM), ttl


def decode_access_token(token: str, settings: Settings) -> AuthenticatedUser:
    try:
        payload = jwt.decode(
            token,
            settings.auth_secret,
            algorithms=[ALGORITHM],
            audience=AUDIENCE,
            issuer=ISSUER,
            options={"require": ["exp", "iat", "sub", "handle", "name"]},
        )
    except jwt.PyJWTError as exc:
        raise _unauthorized() from exc

    try:
        user_id = UUID(str(payload["sub"]))
    except (KeyError, ValueError, TypeError) as exc:
        raise _unauthorized() from exc

    handle = payload.get("handle")
    name = payload.get("name")
    if not isinstance(handle, str) or not isinstance(name, str):
        raise _unauthorized()
    return AuthenticatedUser(
        id=user_id,
        handle=handle,
        display_name=name,
        is_owner=bool(payload.get("owner")),
    )


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def require_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> AuthenticatedUser:
    settings: Settings = request.app.state.settings
    token = credentials.credentials if credentials else request.cookies.get(COOKIE_NAME)
    if not token:
        raise _unauthorized()
    return decode_access_token(token, settings)
