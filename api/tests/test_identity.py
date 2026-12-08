from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.schemas import ProfileIdentityIn


def test_identity_cleans_blank_fields() -> None:
    payload = ProfileIdentityIn(
        full_name="  Shlok Sathwara  ",
        phone="  ",
        linkedin_url="",
    )
    assert payload.full_name == "Shlok Sathwara"
    assert payload.phone is None
    assert payload.linkedin_url is None


@pytest.mark.parametrize(
    "url",
    [
        "https://user:pass@example.com",
        "https://@example.com",
        "ftp://example.com",
        "https://",
        "https://example.com/\nnext",
    ],
)
def test_identity_rejects_unsafe_urls(url: str) -> None:
    with pytest.raises(ValidationError):
        ProfileIdentityIn(github_url=url)
