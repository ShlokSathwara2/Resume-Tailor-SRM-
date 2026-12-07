from __future__ import annotations

import hmac
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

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

_bearer = HTTPBearer(auto_error=False)
_hasher = PasswordHasher()


@dataclass(frozen=True)
class AuthenticatedUser:
    email: str


def verify_password(password: str, settings: Settings) -> bool:
    try:
        return _hasher.verify(settings.app_password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def create_access_token(settings: Settings) -> tuple[str, int]:
    now = datetime.now(timezone.utc)
    ttl = settings.access_token_ttl_seconds
    payload = {
        "sub": "single-user",
        "email": settings.app_email,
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
            options={"require": ["exp", "iat", "sub", "email"]},
        )
    except jwt.PyJWTError as exc:
        raise _unauthorized() from exc

    email = payload.get("email")
    if not isinstance(email, str) or not hmac.compare_digest(
        email.lower(), settings.app_email.lower()
    ):
        raise _unauthorized()
    return AuthenticatedUser(email=email)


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
