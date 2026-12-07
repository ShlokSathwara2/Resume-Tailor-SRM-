from __future__ import annotations

from typing import Any

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.config import Settings


def project_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "kind": "project",
        "title": "Resume API test project",
        "organization": "Test suite",
        "location": None,
        "start_date": "2026-01-01",
        "end_date": None,
        "is_current": True,
        "summary": "Temporary proof-bank item created by the API tests.",
        "bullets": ["Created through the resume API."],
        "tags": [" Test ", "api", "api"],
        "url": "https://example.com/resume-api-test",
        "metric": "10x faster",
        "metric_how_measured": None,
        "metric_link": None,
        "skills": [{"skill_id": "python", "level": 3}],
    }
    payload.update(overrides)
    return payload


def test_resume_requires_auth(client: TestClient) -> None:
    assert client.get("/api/resume").status_code == 401
    assert client.post("/api/resume/items", json=project_payload()).status_code == 401
    missing_id = "00000000-0000-0000-0000-000000000000"
    assert (
        client.patch(f"/api/resume/items/{missing_id}", json={}).status_code == 401
    )
    assert client.delete(f"/api/resume/items/{missing_id}").status_code == 401


def test_resume_seed_catalog_and_readiness(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/resume", headers=auth_headers)
    assert response.status_code == 200, response.text
    body = response.json()

    assert len(body["items"]) >= 20
    kinds = {item["kind"] for item in body["items"]}
    assert {
        "education",
        "experience",
        "project",
        "research",
        "achievement",
        "certification",
    } <= kinds

    catalog = {group["category"]: group["skills"] for group in body["catalog"]}
    assert "CS Fundamentals" in catalog
    assert "AI & ML" in catalog
    assert any(skill["id"] == "python" for skill in catalog["Languages"])

    assert body["skill_groups"]
    for group in body["skill_groups"]:
        assert group["skills"]
        for skill in group["skills"]:
            assert 1 <= skill["level"] <= 4
            assert skill["item_count"] >= 1

    archetypes = {entry["key"]: entry for entry in body["archetypes"]}
    assert "product-sde" in archetypes
    assert "bfsi-gcc" in archetypes
    assert "core-semiconductor" in archetypes
    assert archetypes["core-semiconductor"]["active"] is False
    product = archetypes["product-sde"]
    assert product["active"] is True
    assert 0 <= product["score"] <= 100
    assert product["checks"]
    assert all(
        {"label", "passed", "detail"} <= set(check) for check in product["checks"]
    )


def test_resume_metric_warning_round_trip(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    created = client.post(
        "/api/resume/items", headers=auth_headers, json=project_payload()
    )
    assert created.status_code == 201, created.text
    item = created.json()
    item_id = item["id"]

    try:
        assert item["title"] == "Resume API test project"
        assert item["tags"] == ["test", "api"]
        assert item["is_current"] is True
        assert item["end_date"] is None
        assert item["skills"] == [
            {"id": "python", "name": "Python", "category": "Languages", "level": 3}
        ]
        assert any("measurement method" in warning for warning in item["warnings"])

        payload = project_payload(metric_how_measured="Benchmarked by the test run.")
        updated = client.patch(
            f"/api/resume/items/{item_id}", headers=auth_headers, json=payload
        )
        assert updated.status_code == 200, updated.text
        assert updated.json()["metric_how_measured"] == "Benchmarked by the test run."
        assert not any(
            "measurement" in warning for warning in updated.json()["warnings"]
        )

        listed = client.get("/api/resume", headers=auth_headers)
        assert listed.status_code == 200
        assert any(entry["id"] == item_id for entry in listed.json()["items"])
    finally:
        deleted = client.delete(
            f"/api/resume/items/{item_id}", headers=auth_headers
        )
        assert deleted.status_code in {204, 404}

    missing = client.get(f"/api/resume/items/{item_id}", headers=auth_headers)
    assert missing.status_code == 404


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        (
            {"kind": "education", "end_date": None, "is_current": False},
            "graduation month",
        ),
        (
            {"url": "javascript:alert(1)"},
            "http",
        ),
        (
            {"skills": [{"skill_id": "not-a-skill", "level": 2}]},
            "Unknown resume skills",
        ),
        (
            {
                "skills": [
                    {"skill_id": "python", "level": 2},
                    {"skill_id": "python", "level": 3},
                ]
            },
            "Duplicate skill",
        ),
        (
            {"kind": "education", "end_date": "2028-06-01", "is_current": True},
            "current flag",
        ),
    ],
)
def test_resume_item_validation(
    client: TestClient,
    auth_headers: dict[str, str],
    overrides: dict[str, Any],
    message: str,
) -> None:
    response = client.post(
        "/api/resume/items",
        headers=auth_headers,
        json=project_payload(**overrides),
    )
    assert response.status_code == 422, response.text
    assert message in response.text


def test_database_roles_are_least_privilege(settings: Settings) -> None:
    assert settings.database_writer_url is not None
    with psycopg.connect(settings.database_url) as connection:
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(
                "insert into resume_items (kind, title) values ('project', 'reader probe')"
            )
        connection.rollback()

    with psycopg.connect(settings.database_writer_url) as connection:
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            connection.execute(
                """
                insert into companies (name, slug, segment, tier)
                values ('Writer probe', 'writer-probe', 'Test', 3)
                """
            )
        connection.rollback()
