from __future__ import annotations

import asyncio
import hmac
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from psycopg.errors import UniqueViolation

from ..auth import (
    DUMMY_CODE_HASH,
    AuthenticatedUser,
    create_access_token,
    generate_invite_code,
    generate_recovery_code,
    hash_code,
    hash_invite_code,
    require_user,
    verify_code,
)
from ..db import Database
from ..schemas import (
    InviteOut,
    LoginRequest,
    RecoverRequest,
    RecoverResponse,
    SignupRequest,
    SignupResponse,
    TokenResponse,
    UserOut,
)

router = APIRouter()


def get_writer_db(request: Request) -> Database:
    db: Database | None = getattr(request.app.state, "db_writer", None)
    if db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Accounts are not configured on this deployment.",
        )
    return db


def _user_out(row: dict) -> UserOut:
    return UserOut(
        id=row["id"],
        handle=row["handle"],
        display_name=row["display_name"],
        is_owner=row["is_owner"],
        onboarded_at=row["onboarded_at"],
    )


def _token_response(settings, row: dict) -> tuple[str, int, UserOut]:
    user = AuthenticatedUser(
        id=row["id"],
        handle=row["handle"],
        display_name=row["display_name"],
        is_owner=row["is_owner"],
    )
    token, ttl = create_access_token(settings, user)
    return token, ttl, _user_out(row)


@router.post("/signup", response_model=SignupResponse, status_code=201)
async def signup(payload: SignupRequest, request: Request) -> SignupResponse:
    settings = request.app.state.settings
    db = get_writer_db(request)

    recovery_code = generate_recovery_code()
    code_hash, recovery_hash = await asyncio.gather(
        asyncio.to_thread(hash_code, payload.code),
        asyncio.to_thread(hash_code, recovery_code),
    )

    try:
        async with db.connection() as conn:
            async with conn.transaction():
                owner = await (
                    await conn.execute(
                        """
                        select id
                        from users
                        where is_owner and not is_claimed
                        for update
                        """
                    )
                ).fetchone()

                if owner is not None:
                    if (
                        settings.owner_setup_code
                        and not hmac.compare_digest(
                            payload.owner_setup_code or "",
                            settings.owner_setup_code,
                        )
                    ):
                        raise HTTPException(
                            status_code=status.HTTP_403_FORBIDDEN,
                            detail="The owner setup code is missing or incorrect.",
                        )
                    row = await (
                        await conn.execute(
                            """
                            update users set
                                handle = %s,
                                display_name = %s,
                                code_hash = %s,
                                recovery_hash = %s,
                                is_claimed = true,
                                onboarded_at = null,
                                failed_login_count = 0,
                                locked_until = null
                            where id = %s
                            returning id, handle, display_name, is_owner,
                                      onboarded_at
                            """,
                            (
                                payload.handle,
                                payload.display_name,
                                code_hash,
                                recovery_hash,
                                owner["id"],
                            ),
                        )
                    ).fetchone()
                else:
                    invite_hash = hash_invite_code(payload.invite_code or "")
                    invite = await (
                        await conn.execute(
                            """
                            select id
                            from auth_invites
                            where code_hash = %s
                              and used_at is null
                              and expires_at > now()
                            for update
                            """,
                            (invite_hash,),
                        )
                    ).fetchone()
                    if invite is None:
                        raise HTTPException(
                            status_code=status.HTTP_403_FORBIDDEN,
                            detail="A valid invite code is required.",
                        )

                    row = await (
                        await conn.execute(
                            """
                            insert into users
                                (handle, display_name, code_hash, recovery_hash,
                                 is_owner, is_claimed)
                            values (%s, %s, %s, %s, false, true)
                            returning id, handle, display_name, is_owner,
                                      onboarded_at
                            """,
                            (
                                payload.handle,
                                payload.display_name,
                                code_hash,
                                recovery_hash,
                            ),
                        )
                    ).fetchone()

                    await conn.execute(
                        """
                        update auth_invites
                        set used_by = %s, used_at = now()
                        where id = %s
                        """,
                        (row["id"], invite["id"]),
                    )
    except UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That handle is already taken.",
        ) from exc

    token, ttl, user = _token_response(settings, row)
    return SignupResponse(
        access_token=token,
        expires_in=ttl,
        user=user,
        recovery_code=recovery_code,
    )


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, request: Request) -> TokenResponse:
    settings = request.app.state.settings
    db = get_writer_db(request)

    invalid_code = False
    async with db.connection() as conn:
        async with conn.transaction():
            row = await (
                await conn.execute(
                    """
                    select id, handle, display_name, is_owner, onboarded_at,
                           code_hash, failed_login_count, locked_until
                    from users
                    where handle = %s
                    """,
                    (payload.handle,),
                )
            ).fetchone()

            if row is None or not row["code_hash"]:
                await asyncio.to_thread(verify_code, payload.code, DUMMY_CODE_HASH)
                await asyncio.sleep(0.35)
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid handle or code.",
                )

            locked_until = row["locked_until"]
            if locked_until is not None and locked_until > datetime.now(
                timezone.utc
            ):
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Try again later.",
                )

            valid = await asyncio.to_thread(
                verify_code, payload.code, row["code_hash"]
            )
            if not valid:
                # Record the failure and let the transaction commit. Raising
                # HTTPException inside the transaction would roll this update
                # back and the lockout would never engage.
                await conn.execute(
                    """
                    update users set
                        failed_login_count = failed_login_count + 1,
                        locked_until = case
                            when failed_login_count + 1 >= 5
                            then now() + interval '15 minutes'
                            else locked_until
                        end
                    where id = %s
                    """,
                    (row["id"],),
                )
                invalid_code = True
            else:
                await conn.execute(
                    """
                    update users set
                        failed_login_count = 0,
                        locked_until = null,
                        last_login_at = now()
                    where id = %s
                    """,
                    (row["id"],),
                )

    if invalid_code:
        await asyncio.sleep(0.35)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid handle or code.",
        )

    token, ttl, user = _token_response(settings, row)
    return TokenResponse(access_token=token, expires_in=ttl, user=user)


@router.post("/recover", response_model=RecoverResponse)
async def recover(payload: RecoverRequest, request: Request) -> RecoverResponse:
    settings = request.app.state.settings
    db = get_writer_db(request)

    new_code_hash, new_recovery_code = await asyncio.gather(
        asyncio.to_thread(hash_code, payload.new_code),
        asyncio.to_thread(generate_recovery_code),
    )
    new_recovery_hash = await asyncio.to_thread(hash_code, new_recovery_code)

    invalid_code = False
    async with db.connection() as conn:
        async with conn.transaction():
            row = await (
                await conn.execute(
                    """
                    select id, handle, display_name, is_owner, onboarded_at,
                           recovery_hash, locked_until
                    from users
                    where handle = %s
                    """,
                    (payload.handle,),
                )
            ).fetchone()

            if row is None or not row["recovery_hash"]:
                await asyncio.to_thread(
                    verify_code, payload.recovery_code, DUMMY_CODE_HASH
                )
                await asyncio.sleep(0.35)
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid handle or recovery code.",
                )

            locked_until = row["locked_until"]
            if locked_until is not None and locked_until > datetime.now(
                timezone.utc
            ):
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many attempts. Try again later.",
                )

            valid = await asyncio.to_thread(
                verify_code, payload.recovery_code, row["recovery_hash"]
            )
            if not valid:
                # Commit the failed-attempt counter before signalling failure.
                await conn.execute(
                    """
                    update users set
                        failed_login_count = failed_login_count + 1,
                        locked_until = case
                            when failed_login_count + 1 >= 5
                            then now() + interval '15 minutes'
                            else locked_until
                        end
                    where id = %s
                    """,
                    (row["id"],),
                )
                invalid_code = True
            else:
                await conn.execute(
                    """
                    update users set
                        code_hash = %s,
                        recovery_hash = %s,
                        failed_login_count = 0,
                        locked_until = null
                    where id = %s
                    """,
                    (new_code_hash, new_recovery_hash, row["id"]),
                )

    if invalid_code:
        await asyncio.sleep(0.35)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid handle or recovery code.",
        )

    token, ttl, user = _token_response(settings, row)
    return RecoverResponse(
        access_token=token,
        expires_in=ttl,
        user=user,
        recovery_code=new_recovery_code,
    )


@router.post("/invites", response_model=InviteOut, status_code=201)
async def create_invite(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> InviteOut:
    if not user.is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the owner can create invites.",
        )

    settings = request.app.state.settings
    db = get_writer_db(request)
    code = generate_invite_code()
    code_hash = hash_invite_code(code)
    expires_at = datetime.now(timezone.utc) + timedelta(
        hours=settings.invite_ttl_hours
    )

    async with db.connection() as conn:
        async with conn.transaction():
            await conn.execute(
                """
                insert into auth_invites (code_hash, created_by, expires_at)
                values (%s, %s, %s)
                """,
                (code_hash, user.id, expires_at),
            )

    return InviteOut(code=code, expires_at=expires_at)


@router.get("/me", response_model=UserOut)
async def me(
    request: Request,
    user: AuthenticatedUser = Depends(require_user),
) -> UserOut:
    db = get_writer_db(request)
    async with db.connection() as conn:
        row = await (
            await conn.execute(
                """
                select id, handle, display_name, is_owner, onboarded_at
                from users
                where id = %s
                """,
                (user.id,),
            )
        ).fetchone()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    return _user_out(row)
