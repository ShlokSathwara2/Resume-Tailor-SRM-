from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=256)


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int


class UserResponse(BaseModel):
    email: str


class RoleOut(BaseModel):
    batch: int
    title: str
    cycle: Literal["intern", "fte", "ppo", "unknown"]
    role_family: str


class CompanyOut(BaseModel):
    id: str
    name: str
    slug: str
    segment: str
    tier: int
    batches: list[int]
    listings_count: int
    jd_count: int
    role_families: list[str]
    roles: list[RoleOut]
    has_comp_band: bool
    has_eligibility: bool


class FacetItem(BaseModel):
    value: str | int
    count: int


class CompanyListResponse(BaseModel):
    items: list[CompanyOut]
    total: int
    limit: int
    offset: int
    facets: dict[str, list[FacetItem]]
