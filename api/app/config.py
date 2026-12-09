from __future__ import annotations

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. Secrets come from environment variables only."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    environment: str = "development"
    database_url: str = Field(..., min_length=1)
    database_writer_url: str | None = None
    migration_database_url: str | None = None
    app_email: str | None = None
    app_password_hash: str | None = None
    owner_setup_code: str | None = None
    auth_secret: str = Field(..., min_length=32)
    allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    access_token_ttl_seconds: int = Field(default=60 * 60 * 24 * 7, ge=300)
    invite_ttl_hours: int = Field(default=24 * 7, ge=1, le=24 * 30)
    app_reader_password: str | None = None
    app_writer_password: str | None = None
    gemini_api_key: str | None = None
    groq_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"
    groq_model: str = "llama-3.3-70b-versatile"
    github_token: str | None = None
    rewrite_timeout_seconds: int = Field(default=30, ge=5, le=120)
    llm_extract_timeout_seconds: int = Field(default=60, ge=10, le=180)

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def migration_url(self) -> str:
        return self.migration_database_url or self.database_url

    @field_validator("auth_secret")
    @classmethod
    def reject_placeholder_secret(cls, value: str) -> str:
        if value.lower().startswith(("change-me", "replace-me", "dev-secret")):
            raise ValueError("AUTH_SECRET must be a random value, not a placeholder")
        return value

    @field_validator("app_password_hash")
    @classmethod
    def require_argon2_hash(cls, value: str | None) -> str | None:
        if value is not None and not value.startswith("$argon2"):
            raise ValueError(
                "APP_PASSWORD_HASH must be an argon2 hash; generate one with "
                "`python -m app.cli hash-password`"
            )
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
