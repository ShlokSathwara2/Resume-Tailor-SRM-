from __future__ import annotations

from uuid import uuid4

import pytest

from app.auth import (
    DUMMY_CODE_HASH,
    AuthenticatedUser,
    create_access_token,
    decode_access_token,
    generate_invite_code,
    generate_recovery_code,
    hash_code,
    hash_invite_code,
    normalize_handle,
    normalize_recovery_code,
    verify_code,
)
from app.config import Settings


def test_code_hash_round_trip() -> None:
    digest = hash_code("123456")
    assert digest != "123456"
    assert verify_code("123456", digest) is True
    assert verify_code("654321", digest) is False
    assert verify_code("123456", None) is False
    assert verify_code("123456", DUMMY_CODE_HASH) is False


def test_recovery_codes_are_normalized_and_hashed() -> None:
    generated = generate_recovery_code()
    assert len(generated) == 14
    assert generated[4] == "-" and generated[9] == "-"
    assert normalize_recovery_code(generated.lower()) == generated
    assert normalize_recovery_code(generated.replace("-", " ")) == generated

    with pytest.raises(ValueError):
        normalize_recovery_code("too-short")


def test_invite_codes_are_deterministic_after_normalization() -> None:
    code = generate_invite_code()
    assert len(code) == 10
    assert hash_invite_code(code) == hash_invite_code(f"  {code.lower()}  ")
    assert hash_invite_code(code) != code


def test_handles_are_trimmed_and_lowercased() -> None:
    assert normalize_handle("  Owner_One  ") == "owner_one"


def test_access_token_round_trip() -> None:
    settings = Settings(
        _env_file=None,
        environment="test",
        database_url="postgresql://reader:reader@127.0.0.1:5432/resume_tailor",
        auth_secret="test-secret-that-is-long-enough-1234",
    )
    user = AuthenticatedUser(
        id=uuid4(),
        handle="owner",
        display_name="Owner",
        is_owner=True,
    )

    token, ttl = create_access_token(settings, user)
    decoded = decode_access_token(token, settings)

    assert ttl == settings.access_token_ttl_seconds
    assert decoded == user
