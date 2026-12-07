from __future__ import annotations

import asyncio
import hmac

from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..auth import (
    AuthenticatedUser,
    create_access_token,
    require_user,
    verify_password,
)
from ..config import Settings
from ..schemas import LoginRequest, TokenResponse, UserResponse

router = APIRouter()


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request) -> TokenResponse:
    settings: Settings = request.app.state.settings

    # Hash verification is deliberately always run, even when the email is wrong,
    # and the failure response is identical for both cases.
    password_ok = await asyncio.to_thread(verify_password, payload.password, settings)
    email_ok = hmac.compare_digest(
        payload.email.strip().lower(), settings.app_email.lower()
    )
    if not (password_ok and email_ok):
        await asyncio.sleep(0.35)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token, ttl = create_access_token(settings)
    return TokenResponse(access_token=token, expires_in=ttl)


@router.get("/me", response_model=UserResponse)
async def me(user: AuthenticatedUser = Depends(require_user)) -> UserResponse:
    return UserResponse(email=user.email)
