from __future__ import annotations

from fastapi.testclient import TestClient


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_login_rejects_wrong_code(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"handle": "owner", "code": "000000"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid handle or code."


def test_login_rejects_unknown_handle(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"handle": "someone", "code": "123456"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid handle or code."


def test_me_returns_logged_in_user(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/auth/me", headers=auth_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["id"] == "00000000-0000-0000-0000-000000000001"
    assert body["is_owner"] is True
    assert {"handle", "display_name", "onboarded_at"} <= set(body)


def test_companies_requires_auth(client: TestClient) -> None:
    assert client.get("/api/companies").status_code == 401


def test_companies_default_is_cse_and_all_batches(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/companies?limit=200", headers=auth_headers)
    assert response.status_code == 200, response.text
    body = response.json()

    # Default is CSE-only, but it is not restricted to the newest batch.
    assert body["total"] == 558
    assert body["items"]
    assert any(2024 in item["batches"] for item in body["items"])

    # A 2024-only company remains searchable and visible without a batch filter.
    amdocs = client.get("/api/companies?q=amdocs&limit=10", headers=auth_headers).json()
    assert amdocs["total"] == 1
    assert amdocs["items"][0]["name"] == "Amdocs"
    assert amdocs["items"][0]["batches"] == [2024]


def test_companies_batch_filter_is_optional(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    unfiltered = client.get("/api/companies?limit=1", headers=auth_headers).json()
    batch_2024 = client.get("/api/companies?batch=2024&limit=1", headers=auth_headers).json()
    batch_2027 = client.get("/api/companies?batch=2027&limit=1", headers=auth_headers).json()

    assert unfiltered["total"] > batch_2024["total"] > 0
    assert unfiltered["total"] > batch_2027["total"] > 0


def test_cse_only_false_includes_core_only_companies(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    cse_only = client.get("/api/companies?limit=1", headers=auth_headers).json()
    all_companies = client.get(
        "/api/companies?limit=1&cse_only=false", headers=auth_headers
    ).json()

    assert cse_only["total"] == 558
    assert all_companies["total"] == 611


def test_segment_tier_and_alias_search(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/companies?segment=IT%20Services%20%2F%20SI&limit=20",
        headers=auth_headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["total"] > 0
    assert all(item["segment"] == "IT Services / SI" for item in body["items"])

    tier_one = client.get(
        "/api/companies?tier=1&limit=100&cse_only=false", headers=auth_headers
    ).json()
    assert tier_one["total"] == 40
    assert all(item["tier"] == 1 for item in tier_one["items"])

    # Search accepts portal spellings, not just canonical names.
    alias = client.get(
        "/api/companies?q=amazon%20web%20services&limit=10", headers=auth_headers
    ).json()
    assert alias["total"] >= 1


def test_facets_and_comp_flags(client: TestClient, auth_headers: dict[str, str]) -> None:
    body = client.get("/api/companies?limit=1", headers=auth_headers).json()
    facets = body["facets"]
    assert {item["value"] for item in facets["tiers"]} == {1, 2, 3}
    assert any(item["value"] == 2027 for item in facets["batches"])

    known = client.get("/api/companies?q=google&limit=10", headers=auth_headers).json()
    assert known["total"] >= 1


def test_company_dossier_requires_auth(client: TestClient) -> None:
    missing_id = "00000000-0000-0000-0000-000000000000"
    assert client.get(f"/api/companies/{missing_id}").status_code == 401


def test_company_dossier_contains_research_and_unknowns(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    search = client.get(
        "/api/companies?q=amazon&limit=10", headers=auth_headers
    ).json()
    company_id = search["items"][0]["id"]

    response = client.get(
        f"/api/companies/{company_id}", headers=auth_headers
    )
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["name"] == "Amazon"
    assert body["tier"] == 1
    assert body["aliases"]
    assert body["roles"]
    assert body["comp_bands"]
    assert len(body["process_notes"]) >= 2
    assert all(
        {"stage", "detail", "source_type", "confidence", "last_verified"}
        <= set(note)
        for note in body["process_notes"]
    )

    requirements = {skill["skill_id"]: skill for skill in body["skills"]}
    assert "dsa" in requirements
    assert requirements["dsa"]["target_level"] == 3
    assert 0 <= requirements["dsa"]["your_level"] <= 4
    assert requirements["dsa"]["gap"] == max(
        requirements["dsa"]["target_level"] - requirements["dsa"]["your_level"], 0
    )
    assert body["resume_keywords"]
    assert 0 <= body["readiness_score"] <= 100
    assert body["readiness_earned"] <= body["readiness_total"]
    assert body["eligibility_verdict"]["status"] in {
        "eligible",
        "borderline",
        "not_eligible",
        "unknown",
    }
    assert body["eligibility_verdict"]["rule_text"]
    assert body["eligibility_verdict"]["reason"]

    missing = client.get(
        "/api/companies/00000000-0000-0000-0000-000000000000",
        headers=auth_headers,
    )
    assert missing.status_code == 404

    invalid = client.get("/api/companies/not-a-uuid", headers=auth_headers)
    assert invalid.status_code == 422


def test_company_dossier_keeps_unknowns_empty(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    search = client.get(
        "/api/companies?q=1%20stop&limit=1&cse_only=false",
        headers=auth_headers,
    ).json()
    assert search["total"] >= 1
    company_id = search["items"][0]["id"]

    response = client.get(
        f"/api/companies/{company_id}", headers=auth_headers
    )
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["process_notes"] == []
    assert body["comp_bands"] == []
    assert body["eligibility"] is None
    assert body["skills"] == []
    assert body["resume_keywords"] == []
    assert body["readiness_score"] is None
    assert body["readiness_total"] == 0
    assert body["eligibility_verdict"]["status"] == "unknown"
    assert body["eligibility_verdict"]["checks"] == []


def test_profile_requires_auth(client: TestClient) -> None:
    assert client.get("/api/profile").status_code == 401
    assert (
        client.put(
            "/api/profile",
            json={"cgpa": 9.0},
        ).status_code
        == 401
    )


def test_profile_shape_and_validation(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/profile", headers=auth_headers)
    assert response.status_code == 200, response.text
    body = response.json()
    assert {
        "tenth_percent",
        "twelfth_percent",
        "cgpa",
        "active_backlogs",
        "graduation_date",
        "branch",
        "updated_at",
    } <= set(body)

    invalid = client.put(
        "/api/profile",
        headers=auth_headers,
        json={"cgpa": 11},
    )
    assert invalid.status_code == 422


def test_targets_requires_auth(client: TestClient) -> None:
    assert client.get("/api/targets").status_code == 401


def test_targets_have_two_cycles_and_explainable_scores(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/targets", headers=auth_headers)
    assert response.status_code == 200, response.text
    body = response.json()

    assert [cycle["key"] for cycle in body["cycles"]] == ["intern", "fte"]
    graduation = body["profile"]["graduation_date"]
    graduation_year = int(graduation[:4]) if graduation else 2028
    assert body["cycles"][0]["target_year"] == graduation_year - 1
    assert body["cycles"][1]["target_year"] == graduation_year
    assert any(cycle["items"] for cycle in body["cycles"])

    for cycle in body["cycles"]:
        assert len(cycle["items"]) <= 20
        for target in cycle["items"]:
            assert target["eligibility"]["status"] != "not_eligible"
            assert len(target["factors"]) == 5
            assert 0 <= target["score"] <= 100
            assert target["role_title"]
            assert target["company_id"]
