from __future__ import annotations

import asyncio
import json
from pathlib import Path

import pytest

from app.jd_fetch import JDUrlError, _assert_public_host, _is_public_ip, _validate_url
from app.jd_parser import JDParseError, parse_jd

FIXTURES = Path(__file__).parent / "fixtures" / "jds"


def load_fixtures() -> list[dict]:
    files = sorted(FIXTURES.glob("*.json"))
    assert len(files) == 10, f"expected 10 real JD fixtures, found {len(files)}"
    return [json.loads(path.read_text(encoding="utf-8")) for path in files]


@pytest.mark.parametrize("fixture", load_fixtures(), ids=lambda item: item["id"])
def test_real_jds_parse_consistently(fixture: dict) -> None:
    first = parse_jd(fixture["text"], title_hint=fixture["role"])
    second = parse_jd(fixture["text"], title_hint=fixture["role"])
    assert first == second

    expected = fixture["expected"]
    assert first["title"] == expected["title"]
    assert first["employment_type"] == expected["employment_type"]
    assert first["seniority"] == expected["seniority"]
    assert first["location"] == expected["location"]
    assert first["work_mode"] == expected["work_mode"]
    assert first["confidence"] == expected["confidence"]
    assert [skill["skill_id"] for skill in first["required_skills"]] == expected[
        "required_skills"
    ]
    assert [skill["skill_id"] for skill in first["preferred_skills"]] == expected[
        "preferred_skills"
    ]
    assert [skill["skill_id"] for skill in first["mentioned_skills"]] == expected[
        "mentioned_skills"
    ]
    assert [tool["name"] for tool in first["tools"]] == expected["tools"]
    assert first["eligibility"] == expected["eligibility"]


def test_unparseable_summary_fails_loudly() -> None:
    with pytest.raises(JDParseError, match="too short|no requirements|no recognized"):
        parse_jd("We are hiring. Apply now.")


def test_generic_careers_page_fails_loudly() -> None:
    text = (
        "Welcome to our careers page. Read our privacy policy and cookie notice. "
        "Sign in to continue. This page uses cookies and analytics. "
        "Contact the recruiting team for more information."
    )
    with pytest.raises(JDParseError, match="no recognized|no requirements"):
        parse_jd(text)


def test_no_heading_and_too_few_skills_fails() -> None:
    text = (
        "Our team builds software for clients across the world. We value curiosity "
        "and ownership. You will work with experienced engineers and learn quickly."
    )
    with pytest.raises(JDParseError, match="no recognized|no requirements"):
        parse_jd(text)


def test_location_eligibility_and_remote_mode() -> None:
    text = """Role: Backend Engineer Intern
Location: Bengaluru
Work mode: Hybrid
Requirements:
- Strong Python and SQL.
- Familiarity with AWS and Docker.
- CGPA of 7.0 and above, no active backlogs.
- Open to CSE, IT and ECE branches graduating in 2027.
"""
    parsed = parse_jd(text)
    assert parsed["title"] == "Backend Engineer Intern"
    assert parsed["employment_type"] == "intern"
    assert parsed["seniority"] == "intern"
    assert parsed["location"] == "Bengaluru"
    assert parsed["work_mode"] == "hybrid"
    assert parsed["eligibility"]["min_cgpa"] == 7.0
    assert parsed["eligibility"]["max_backlogs"] == 0
    assert parsed["eligibility"]["branches"] == ["CSE", "IT", "ECE"]
    assert parsed["eligibility"]["graduation_years"] == [2027]
    assert parsed["eligibility"]["lines"]


def test_tool_overlap_does_not_invent_git() -> None:
    text = """Required Skills:
Python, Java and SQL.
Generative AI (GenAI) Expectations:
Tool/Skill: GitHub Copilot / Amazon Q
"""
    parsed = parse_jd(text)
    tool_names = [tool["name"] for tool in parsed["tools"]]
    assert "GitHub Copilot" in tool_names
    assert "Amazon Q" in tool_names
    assert "GitHub" not in tool_names
    assert "git" not in {skill["skill_id"] for skill in parsed["required_skills"]}


def test_url_validation_rejects_non_http_and_credentials() -> None:
    for url in (
        "file:///etc/passwd",
        "javascript:alert(1)",
        "http://user:pass@example.com/jd",
        "http://example.com:8080/jd",
    ):
        with pytest.raises(JDUrlError):
            _validate_url(url)


def test_private_addresses_are_rejected() -> None:
    assert _is_public_ip("8.8.8.8")
    assert not _is_public_ip("127.0.0.1")
    assert not _is_public_ip("10.0.0.1")
    assert not _is_public_ip("169.254.169.254")
    assert not _is_public_ip("::1")
    with pytest.raises(JDUrlError, match="private or reserved"):
        asyncio.run(_assert_public_host("127.0.0.1"))
    with pytest.raises(JDUrlError, match="private or reserved"):
        asyncio.run(_assert_public_host("localhost"))
