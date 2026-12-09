from __future__ import annotations

import json
import re
from typing import Any, Literal

import httpx
from pydantic import BaseModel, Field, ValidationError

from .config import Settings
from .schemas import UploadDraftItemOut

Provider = Literal["auto", "gemini", "groq"]

MAX_SOURCE_CHARS = 120_000


class _Payload(BaseModel):
    items: list[UploadDraftItemOut] = Field(default_factory=list, max_length=40)
    skills: list[str] = Field(default_factory=list, max_length=100)
    notes: list[str] = Field(default_factory=list, max_length=20)


def _prompt(raw_text: str) -> str:
    return (
        "You extract resume content for a human review screen.\n"
        "Use ONLY text present in the source. Never invent, infer or embellish "
        "employers, titles, dates, metrics, tools, skills or achievements. If a "
        "value is not written down, use null or an empty list.\n"
        "Return JSON only, matching this shape:\n"
        '{"items":[{"kind":"education|experience|project|research|'
        'achievement|certification","title":"required",'
        '"organization":null,"location":null,"summary":null,'
        '"bullets":["copied from the source"],"url":null,'
        '"start_date":"YYYY-MM-01 or null","end_date":"YYYY-MM-01 or null",'
        '"is_current":false,"dates_text":null}],'
        '"skills":["only skills explicitly written"],'
        '"notes":["anything ambiguous or omitted"]}\n'
        "Rules: copy bullet text without adding numbers or outcomes; do not "
        "merge separate roles; use month precision only when written; return at "
        "most 40 items. The reviewer will edit everything before import.\n\n"
        "SOURCE RESUME TEXT:\n"
        f"{raw_text[:MAX_SOURCE_CHARS]}"
    )


def _parse_json(raw: str) -> dict[str, Any] | None:
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        payload = json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None
    return payload if isinstance(payload, dict) else None


def _validated(raw: str | None) -> _Payload | None:
    if not isinstance(raw, str):
        return None
    payload = _parse_json(raw)
    if payload is None:
        return None
    try:
        return _Payload.model_validate(payload)
    except ValidationError:
        return None


async def _call_gemini(
    settings: Settings, prompt: str
) -> tuple[str | None, str | None]:
    if not settings.gemini_api_key:
        return None, "gemini key missing"
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.gemini_model}:generateContent"
    )
    payload = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "maxOutputTokens": 4096,
        },
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.llm_extract_timeout_seconds
        ) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": settings.gemini_api_key},
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
        text = (
            data.get("candidates", [{}])[0]
            .get("content", {})
            .get("parts", [{}])[0]
            .get("text")
        )
        return text if isinstance(text, str) else None, None
    except Exception as exc:  # noqa: BLE001 - provider failures fall back
        return None, type(exc).__name__


async def _call_groq(
    settings: Settings, prompt: str
) -> tuple[str | None, str | None]:
    if not settings.groq_api_key:
        return None, "groq key missing"
    payload = {
        "model": settings.groq_model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": (
                    "You extract resume facts under strict honesty rules and "
                    "return JSON only."
                ),
            },
            {"role": "user", "content": prompt},
        ],
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.llm_extract_timeout_seconds
        ) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.groq_api_key}"},
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
        text = data.get("choices", [{}])[0].get("message", {}).get("content")
        return text if isinstance(text, str) else None, None
    except Exception as exc:  # noqa: BLE001 - provider failures fall back
        return None, type(exc).__name__


async def recheck_with_provider(
    settings: Settings, raw_text: str, provider: Provider
) -> tuple[str | None, _Payload | None, str | None]:
    """Re-extract a resume with an LLM, returning a review-only draft.

    Returns ``(provider_name, payload, error)``. A missing key or provider
    failure is reported, never silently replaced with invented content.
    """
    prompt = _prompt(raw_text)
    order: list[Literal["gemini", "groq"]] = []
    if provider == "gemini":
        order = ["gemini"]
    elif provider == "groq":
        order = ["groq"]
    else:
        order = ["gemini", "groq"]

    errors: list[str] = []
    for name in order:
        if name == "gemini":
            raw, error = await _call_gemini(settings, prompt)
        else:
            raw, error = await _call_groq(settings, prompt)
        if raw is None:
            errors.append(f"{name}: {error or 'empty response'}")
            continue
        payload = _validated(raw)
        if payload is None:
            errors.append(f"{name}: response was not valid resume JSON")
            continue
        return name, payload, None
    return None, None, "; ".join(errors) or "No AI provider is configured."
