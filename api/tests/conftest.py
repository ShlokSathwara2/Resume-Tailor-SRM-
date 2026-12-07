from __future__ import annotations

import os

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from app.config import Settings
from app.factory import create_app

TEST_PASSWORD = "correct-horse-battery-staple"
TEST_EMAIL = "test@example.com"


@pytest.fixture(scope="session")
def settings() -> Settings:
    database_url = os.getenv(
        "TEST_DATABASE_URL",
        "postgresql://app_reader:app_reader_dev@127.0.0.1:5433/resume_tailor",
    )
    writer_url = os.getenv(
        "TEST_WRITER_DATABASE_URL",
        "postgresql://app_writer:app_writer_dev@127.0.0.1:5433/resume_tailor",
    )
    return Settings(
        _env_file=None,
        environment="test",
        database_url=database_url,
        database_writer_url=writer_url,
        app_email=TEST_EMAIL,
        app_password_hash=PasswordHasher().hash(TEST_PASSWORD),
        auth_secret="test-secret-" + ("x" * 40),
        allowed_origins="http://localhost:3000",
    )


@pytest.fixture(scope="session")
def client(settings: Settings):
    app = create_app(settings)
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="session")
def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/api/auth/login",
        json={"email": TEST_EMAIL, "password": TEST_PASSWORD},
    )
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
