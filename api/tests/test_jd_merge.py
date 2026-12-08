from __future__ import annotations

from datetime import date

from app.jd_merge import merge_jd


def parsed_jd() -> dict:
    return {
        "title": "Software Engineer Intern",
        "employment_type": "intern",
        "seniority": "intern",
        "location": "Bengaluru",
        "work_mode": "hybrid",
        "required_skills": [
            {"skill_id": "java", "name": "Java / JVM", "category": "Languages"},
            {"skill_id": "python", "name": "Python", "category": "Languages"},
        ],
        "preferred_skills": [
            {"skill_id": "mongodb", "name": "MongoDB", "category": "Databases"}
        ],
        "mentioned_skills": [],
        "tools": [
            {
                "name": "Java",
                "category": "Languages",
                "skill_id": "java",
                "signal": "required",
            }
        ],
        "eligibility": {
            "min_cgpa": 7.0,
            "min_percentage": None,
            "max_backlogs": 0,
            "branches": ["CSE", "IT"],
            "graduation_years": [2027],
            "lines": ["CGPA 7.0, no active backlogs, CSE/IT, 2027 batch."],
        },
        "requirement_headings": ["Required Skills:"],
        "warnings": [],
        "confidence": "high",
    }


def test_live_jd_precedence_over_company_and_archetype() -> None:
    result = merge_jd(
        parsed_jd(),
        company={
            "id": "00000000-0000-0000-0000-000000000001",
            "name": "Acme",
            "slug": "acme",
            "segment": "Product / Global Tech",
            "tier": 1,
        },
        overrides=[
            {"skill_id": "java", "target_level": 1, "name": "Java / JVM", "category": "Languages"},
            {"skill_id": "dbms", "target_level": 4, "name": "DBMS & SQL", "category": "CS Fundamentals"},
            {"skill_id": "mongodb", "target_level": 1, "name": "MongoDB", "category": "Databases"},
        ],
        profile={
            "cgpa": 9.44,
            "branch": "CSE",
            "active_backlogs": 0,
            "graduation_date": date(2027, 6, 1),
        },
        resume_levels={"java": 3, "dbms": 4},
    )

    by_id = {item["skill_id"]: item for item in result["requirements"]}
    assert by_id["java"]["level_source"] == "live_jd_required"
    assert by_id["java"]["target_level"] == 3
    assert by_id["java"]["your_level"] == 3
    assert by_id["java"]["status"] == "meets"
    assert by_id["mongodb"]["level_source"] == "live_jd_preferred"
    assert by_id["mongodb"]["target_level"] == 2
    assert by_id["dbms"]["level_source"] == "company_override"
    assert by_id["dbms"]["target_level"] == 4
    assert by_id["dbms"]["status"] == "meets"
    assert by_id["dsa"]["level_source"] == "archetype"
    assert by_id["dsa"]["target_level"] == 3
    assert result["archetype"]["key"] == "product-sde"
    assert result["company"]["name"] == "Acme"


def test_company_segment_selects_archetype_and_gap_is_reported() -> None:
    result = merge_jd(
        parsed_jd(),
        company={
            "id": "00000000-0000-0000-0000-000000000002",
            "name": "Data Co",
            "slug": "data-co",
            "segment": "Data / Analytics / AI",
            "tier": 2,
        },
        overrides=[],
        profile={"cgpa": 9.44, "branch": "CSE", "active_backlogs": 0},
        resume_levels={"python": 4},
    )
    by_id = {item["skill_id"]: item for item in result["requirements"]}
    assert result["archetype"]["key"] == "data-ai"
    assert by_id["python"]["level_source"] == "live_jd_required"
    assert by_id["python"]["status"] == "meets"
    assert by_id["ml"]["level_source"] == "archetype"
    assert by_id["ml"]["status"] == "missing"
    assert result["summary"]["missing_count"] >= 1


def test_graduation_batch_mismatch_is_not_eligible() -> None:
    result = merge_jd(
        parsed_jd(),
        company=None,
        overrides=[],
        profile={
            "cgpa": 9.44,
            "branch": "CSE",
            "active_backlogs": 0,
            "graduation_date": date(2028, 6, 1),
        },
        resume_levels={},
    )
    assert result["eligibility_verdict"]["status"] == "not_eligible"
    graduation = [
        check
        for check in result["eligibility_verdict"]["checks"]
        if check["label"] == "Graduation batch"
    ]
    assert graduation and graduation[0]["state"] == "fail"


def test_missing_profile_stays_unknown() -> None:
    result = merge_jd(
        parsed_jd(),
        company=None,
        overrides=[],
        profile={},
        resume_levels={},
    )
    assert result["eligibility_verdict"]["status"] == "unknown"
    assert any(
        check["state"] == "missing"
        for check in result["eligibility_verdict"]["checks"]
    )


def test_no_company_uses_title_archetype() -> None:
    parsed = parsed_jd()
    parsed["title"] = "Cybersecurity Analyst"
    result = merge_jd(
        parsed,
        company=None,
        overrides=[],
        profile={},
        resume_levels={},
    )
    assert result["archetype"]["key"] == "cybersecurity"
    assert result["archetype"]["reason"] == "role title"
    assert result["company"] is None
