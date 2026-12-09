from __future__ import annotations

from copy import deepcopy
from typing import Any
from uuid import uuid4

import pytest
from argon2 import PasswordHasher

from app.config import Settings
from app.rewrite import (
    deterministic_rewrite,
    expand_acronyms,
    mirror_keywords,
    normalize_tense,
    redact_personal,
    resolve_style,
    restore_personal,
    rewrite_item_bullets,
    select_provider,
    validate_rewrite,
)


def make_item(**overrides: Any) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": str(uuid4()),
        "kind": "project",
        "title": "Campus Marketplace",
        "organization": "SRMIST",
        "summary": "Food-rescue platform for campus events",
        "bullets": ["Built a Django backend with REST APIs"],
        "tags": ["django", "python", "postgresql"],
        "skills": [
            {
                "id": "python",
                "name": "Python",
                "category": "Languages",
                "level": 3,
            },
            {
                "id": "javascript",
                "name": "JavaScript",
                "category": "Languages",
                "level": 2,
            },
            {
                "id": "postgresql",
                "name": "PostgreSQL",
                "category": "Databases",
                "level": 2,
            },
        ],
        "url": "https://github.com/example/campus-marketplace",
        "metric": None,
        "metric_how_measured": None,
        "is_current": False,
    }
    item.update(overrides)
    return item


def make_settings(**overrides: Any) -> Settings:
    return Settings(
        _env_file=None,
        environment="test",
        database_url="postgresql://x@localhost/x",
        app_email="test@example.com",
        app_password_hash=PasswordHasher().hash("secret"),
        auth_secret="test-secret-" + ("x" * 40),
        **overrides,
    )


def test_deterministic_rewrite_normalizes_leading_verb() -> None:
    item = make_item()
    text, change = normalize_tense("Building a Django backend", "past")
    assert text == "Built a Django backend"
    assert change is not None

    text, change = normalize_tense("Built a Django backend", "present")
    assert text == "Build a Django backend"
    assert change is not None

    strain, other, mirrors, expansions = deterministic_rewrite(
        "Building a Django backend with REST APIs",
        item=item,
        keywords=[],
        tense="past",
    )
    assert strain.startswith("Built")
    assert other


def test_acronym_is_expanded_once_and_only_when_claimed() -> None:
    item = make_item()
    expanded, expansions, _ = expand_acronyms("Built a JS dashboard", item)
    assert expanded == "Built a JavaScript (JS) dashboard"
    assert expansions

    again, second_expansions, _ = expand_acronyms(expanded, item)
    assert again == expanded
    assert second_expansions == []

    unclaimed = make_item(
        skills=[
            {
                "id": "python",
                "name": "Python",
                "category": "Languages",
                "level": 3,
            }
        ]
    )
    untouched, none, _ = expand_acronyms("Built a JS dashboard", unclaimed)
    assert untouched == "Built a JS dashboard"
    assert none == []


def test_keyword_mirror_only_for_terms_the_item_claims() -> None:
    item = make_item()
    mirrored, hits = mirror_keywords(
        "Migrated the Postgres database", item, ["PostgreSQL", "Kubernetes"]
    )
    assert mirrored == "Migrated the PostgreSQL database"
    assert hits == ["PostgreSQL"]

    untouched, none = mirror_keywords(
        "Migrated the database", item, ["Kubernetes"]
    )
    assert untouched == "Migrated the database"
    assert none == []


def test_guardrail_blocks_new_numbers() -> None:
    item = make_item()
    violations = validate_rewrite(
        "Built a REST API",
        "Built a REST API that cut latency by 40%",
        item,
    )
    assert any(violation["kind"] == "number" for violation in violations)


def test_guardrail_allows_numbers_already_in_the_bullet() -> None:
    item = make_item()
    violations = validate_rewrite(
        "Reduced latency by 40% for the checkout API",
        "Cut checkout latency by 40% for the API",
        item,
    )
    assert not any(violation["kind"] == "number" for violation in violations)


def test_guardrail_blocks_new_tools_and_skills() -> None:
    item = make_item(
        bullets=["Built a backend"],
        tags=["python"],
        skills=[
            {
                "id": "python",
                "name": "Python",
                "category": "Languages",
                "level": 3,
            }
        ],
    )
    violations = validate_rewrite(
        "Built a backend",
        "Built a Django backend",
        item,
        skill_lexicon={"Django", "Python", "PostgreSQL"},
    )
    assert any(violation["value"].lower() == "django" for violation in violations)


def test_guardrail_blocks_new_named_entities() -> None:
    item = make_item()
    violations = validate_rewrite(
        "Built a retrieval system",
        "Built an OpenAI retrieval system",
        item,
    )
    assert any(violation["value"] == "OpenAI" for violation in violations)


def test_guardrail_passes_a_safe_tense_rewrite() -> None:
    item = make_item()
    violations = validate_rewrite(
        "Building a Django backend with REST APIs",
        "Built a Django backend with REST APIs",
        item,
        skill_lexicon={"Django", "Python", "PostgreSQL"},
    )
    assert violations == []


def test_style_is_chosen_by_archetype() -> None:
    assert resolve_style("product-sde", "auto") == "amazon"
    assert resolve_style("it-services", "auto") == "amazon"
    assert resolve_style("data-ai", "auto") == "google"
    assert resolve_style("consulting", "auto") == "google"
    assert resolve_style("data-ai", "amazon") == "amazon"
    assert resolve_style("product-sde", "google") == "google"


def test_redaction_round_trips_personal_data() -> None:
    text = "Contact alex@example.com or +91 90000 00000 for details"
    redacted, replacements = redact_personal(text)
    assert "alex@example.com" not in redacted
    assert "90000" not in redacted
    assert "[email]" in redacted
    assert "[phone]" in redacted
    assert restore_personal(redacted, replacements) == text


def test_redaction_leaves_year_ranges_alone() -> None:
    text = "Built the platform in 2024-2025 for campus events"
    redacted, replacements = redact_personal(text)
    assert redacted == text
    assert replacements["[phone]"] == []


def test_provider_selection_falls_back_to_deterministic() -> None:
    no_keys = make_settings()
    assert select_provider(no_keys, "auto") == "deterministic"
    assert select_provider(no_keys, "deterministic") == "deterministic"

    with_gemini = make_settings(gemini_api_key="test-key")
    assert select_provider(with_gemini, "auto") == "gemini"

    with_groq = make_settings(groq_api_key="test-key")
    assert select_provider(with_groq, "auto") == "groq"


@pytest.mark.anyio
async def test_rewrite_item_bullets_is_read_only() -> None:
    item = make_item()
    snapshot = deepcopy(item)
    result = await rewrite_item_bullets(
        item=item,
        keywords=["PostgreSQL"],
        archetype_key="product-sde",
        requested_style="auto",
        requested_provider="deterministic",
        settings=make_settings(),
    )
    assert item == snapshot
    assert result["style"] == "amazon"
    assert result["provider"] == "deterministic"
    assert result["bullets"]
    assert result["bullets"][0]["provider"] == "deterministic"
    assert result["bullets"][0]["blocked"] is False


@pytest.mark.anyio
async def test_llm_claim_is_blocked_and_flagged(monkeypatch: pytest.MonkeyPatch) -> None:
    item = make_item(
        bullets=["Built a Django backend with REST APIs"],
        tags=["django", "python"],
    )

    async def fake_provider(settings, provider, prompt):  # type: ignore[no-untyped-def]
        return "Built a Django backend that cut latency by 90% with Kubernetes", None

    monkeypatch.setattr("app.rewrite.propose_with_provider", fake_provider)

    result = await rewrite_item_bullets(
        item=item,
        keywords=[],
        archetype_key="product-sde",
        requested_style="auto",
        requested_provider="auto",
        settings=make_settings(gemini_api_key="test-key"),
        skill_lexicon={"Django", "Python"},
    )

    bullet = result["bullets"][0]
    assert bullet["blocked"] is True
    assert bullet["suggested"] == item["bullets"][0]
    assert bullet["raw_suggestion"] == "Built a Django backend that cut latency by 90% with Kubernetes"
    assert bullet["provider"] == "gemini"
    kinds = {violation["kind"] for violation in bullet["violations"]}
    assert "number" in kinds
    assert "tool" in kinds or "skill" in kinds


@pytest.mark.anyio
async def test_provider_prompt_redacts_personal_data(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    item = make_item(
        bullets=[
            "Built a campus dashboard; contact alex@example.com or +91 90000 00000"
        ]
    )
    captured: dict[str, str] = {}

    async def fake_provider(settings, provider, prompt):  # type: ignore[no-untyped-def]
        captured["prompt"] = prompt
        return "Built a campus dashboard", None

    monkeypatch.setattr("app.rewrite.propose_with_provider", fake_provider)

    result = await rewrite_item_bullets(
        item=item,
        keywords=[],
        archetype_key="product-sde",
        requested_style="auto",
        requested_provider="auto",
        settings=make_settings(gemini_api_key="test-key"),
        skill_lexicon={"Python"},
    )

    prompt = captured["prompt"]
    assert "alex@example.com" not in prompt
    assert "90000" not in prompt
    assert "[email]" in prompt
    assert "[phone]" in prompt
    assert result["bullets"][0]["blocked"] is False


@pytest.mark.anyio
async def test_llm_safe_rewrite_is_accepted(monkeypatch: pytest.MonkeyPatch) -> None:
    item = make_item(bullets=["Built a Django backend with REST APIs"])

    async def fake_provider(settings, provider, prompt):  # type: ignore[no-untyped-def]
        return "Built REST APIs on a Django backend", None

    monkeypatch.setattr("app.rewrite.propose_with_provider", fake_provider)

    result = await rewrite_item_bullets(
        item=item,
        keywords=[],
        archetype_key="product-sde",
        requested_style="auto",
        requested_provider="auto",
        settings=make_settings(gemini_api_key="test-key"),
        skill_lexicon={"Django", "Python"},
    )

    bullet = result["bullets"][0]
    assert bullet["blocked"] is False
    assert bullet["suggested"] == "Built REST APIs on a Django backend"
    assert bullet["provider"] == "gemini"


def test_empty_bullets_are_reported() -> None:
    import asyncio

    item = make_item(bullets=[])
    result = asyncio.run(
        rewrite_item_bullets(
            item=item,
            keywords=[],
            archetype_key="data-ai",
            requested_style="auto",
            requested_provider="deterministic",
            settings=make_settings(),
        )
    )
    assert result["bullets"] == []
    assert any("no bullets" in note.lower() for note in result["notes"])
