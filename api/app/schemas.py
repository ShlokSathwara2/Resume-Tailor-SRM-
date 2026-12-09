from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from .auth import (
    normalize_recovery_code,
    validate_code,
    validate_handle,
)


class LoginRequest(BaseModel):
    handle: str = Field(min_length=3, max_length=32)
    code: str = Field(min_length=6, max_length=6)

    @field_validator("handle")
    @classmethod
    def clean_handle(cls, value: str) -> str:
        return validate_handle(value)

    @field_validator("code")
    @classmethod
    def clean_code(cls, value: str) -> str:
        return validate_code(value)


class SignupRequest(BaseModel):
    handle: str = Field(min_length=3, max_length=32)
    display_name: str = Field(min_length=1, max_length=80)
    code: str = Field(min_length=6, max_length=6)
    invite_code: str | None = Field(default=None, max_length=40)
    owner_setup_code: str | None = Field(default=None, max_length=200)

    @field_validator("handle")
    @classmethod
    def clean_handle(cls, value: str) -> str:
        return validate_handle(value)

    @field_validator("display_name")
    @classmethod
    def clean_display_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Display name is required.")
        return cleaned

    @field_validator("code")
    @classmethod
    def clean_code(cls, value: str) -> str:
        return validate_code(value)


class AccountDeleteIn(BaseModel):
    code: str = Field(min_length=6, max_length=6)
    confirm_handle: str = Field(min_length=3, max_length=32)

    @field_validator("code")
    @classmethod
    def clean_code(cls, value: str) -> str:
        return validate_code(value)

    @field_validator("confirm_handle")
    @classmethod
    def clean_confirm_handle(cls, value: str) -> str:
        return validate_handle(value)


class RecoverRequest(BaseModel):
    handle: str = Field(min_length=3, max_length=32)
    recovery_code: str = Field(min_length=12, max_length=20)
    new_code: str = Field(min_length=6, max_length=6)

    @field_validator("handle")
    @classmethod
    def clean_handle(cls, value: str) -> str:
        return validate_handle(value)

    @field_validator("recovery_code")
    @classmethod
    def clean_recovery(cls, value: str) -> str:
        return normalize_recovery_code(value)

    @field_validator("new_code")
    @classmethod
    def clean_code(cls, value: str) -> str:
        return validate_code(value)


class UserOut(BaseModel):
    id: UUID
    handle: str
    display_name: str
    is_owner: bool
    onboarded_at: datetime | None = None


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserOut


class SignupResponse(TokenResponse):
    recovery_code: str


class RecoverResponse(TokenResponse):
    recovery_code: str


class InviteOut(BaseModel):
    code: str
    expires_at: datetime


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


class CompanyRoleOut(BaseModel):
    batch: int
    title: str
    cycle: Literal["intern", "fte", "ppo", "unknown"]
    role_family: str
    is_cse: bool
    has_jd: bool
    source_company: str | None = None


class CompBandOut(BaseModel):
    batch: int | None = None
    kind: Literal["ctc_lpa", "stipend_month"]
    low: float | None = None
    high: float | None = None
    flag: Literal["outlier", "verify", "ok"]
    source_type: str
    notes: str | None = None


class EligibilityOut(BaseModel):
    min_10th: float | None = None
    min_12th: float | None = None
    min_cgpa: float | None = None
    either_or: bool = False
    max_backlogs: int | None = None
    branches: list[str] | None = None
    notes: str | None = None
    source_type: str
    last_verified: date | None = None


class EligibilityCheckOut(BaseModel):
    label: str
    required: str
    actual: str
    passed: bool | None = None
    state: Literal["pass", "near", "fail", "missing"]
    note: str


class EligibilityVerdictOut(BaseModel):
    status: Literal["eligible", "borderline", "not_eligible", "unknown"]
    rule_text: str
    reason: str
    checks: list[EligibilityCheckOut]


class SkillResourceOut(BaseModel):
    title: str
    url: str | None = None
    cost: str | None = None


class CompanySkillEvidenceOut(BaseModel):
    id: str
    kind: str
    title: str
    bullet: str | None = None


class CompanyLeadItemOut(BaseModel):
    id: str
    kind: str
    title: str
    organization: str | None = None
    matched_skills: list[str] = Field(default_factory=list)
    level: int
    score: int


class CompanyStoryOut(BaseModel):
    id: str
    title: str
    tags: list[str] = Field(default_factory=list)
    value: str | None = None
    resume_item_title: str | None = None
    resume_bullet: str | None = None


class CompanySkillOut(BaseModel):
    skill_id: str
    name: str
    category: str
    target_level: int
    your_level: int
    resume_level: int = 0
    tracked_level: int | None = None
    level_source: Literal["resume", "tracked", "both", "none"] = "none"
    gap: int
    source_type: str
    source_ref: str | None = None
    confidence: str
    last_verified: date | None = None
    why: str
    levels: dict[str, str]
    resources: list[SkillResourceOut]
    resume_keywords: list[str]
    evidence: list[CompanySkillEvidenceOut] = Field(default_factory=list)


class ProcessNoteOut(BaseModel):
    stage: str
    detail: str
    platform: str | None = None
    duration: str | None = None
    source_type: str
    source_ref: str | None = None
    confidence: str
    last_verified: date | None = None


class CompanyProfileOut(BaseModel):
    id: str
    name: str
    slug: str
    segment: str
    tier: int
    batches: list[int]
    listings_count: int
    jd_count: int
    notes: str | None = None
    aliases: list[str]
    roles: list[CompanyRoleOut]
    comp_bands: list[CompBandOut]
    eligibility: EligibilityOut | None = None
    eligibility_verdict: EligibilityVerdictOut
    process_notes: list[ProcessNoteOut]
    skills: list[CompanySkillOut]
    resume_keywords: list[str]
    lead_items: list[CompanyLeadItemOut] = Field(default_factory=list)
    linked_stories: list[CompanyStoryOut] = Field(default_factory=list)
    readiness_score: int | None = None
    readiness_earned: int = 0
    readiness_total: int = 0


ResumeKind = Literal[
    "education",
    "experience",
    "project",
    "research",
    "achievement",
    "certification",
]


def _clean_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _validate_http_url(value: str | None) -> str | None:
    cleaned = _clean_optional(value)
    if cleaned is None:
        return None
    if len(cleaned) > 500:
        raise ValueError("URL must be 500 characters or fewer")
    parts = urlsplit(cleaned)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise ValueError("URL must be an absolute http(s) URL")
    if parts.hostname is None:
        raise ValueError("URL must include a host")
    if parts.username is not None or parts.password is not None:
        raise ValueError("URL must not include a username or password")
    if any(ord(char) < 32 for char in cleaned):
        raise ValueError("URL contains invalid characters")
    return cleaned


class ProfileIn(BaseModel):
    tenth_percent: float | None = Field(default=None, ge=0, le=100)
    twelfth_percent: float | None = Field(default=None, ge=0, le=100)
    cgpa: float | None = Field(default=None, ge=0, le=10)
    active_backlogs: int | None = Field(default=None, ge=0, le=50)
    graduation_date: date | None = None
    branch: str | None = Field(default=None, max_length=80)

    @field_validator("branch")
    @classmethod
    def _branch(cls, value: str | None) -> str | None:
        return _clean_optional(value)


class ProfileIdentityIn(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=320)
    phone: str | None = Field(default=None, max_length=40)
    location: str | None = Field(default=None, max_length=120)
    github_url: str | None = Field(default=None, max_length=500)
    linkedin_url: str | None = Field(default=None, max_length=500)
    portfolio_url: str | None = Field(default=None, max_length=500)

    @field_validator("full_name", "phone", "location")
    @classmethod
    def clean_text(cls, value: str | None) -> str | None:
        return _clean_optional(value)

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str | None) -> str | None:
        cleaned = _clean_optional(value)
        if cleaned is None:
            return None
        if "@" not in cleaned or cleaned.startswith("@") or cleaned.endswith("@"):
            raise ValueError("Email must contain a local part and a domain")
        local, _, domain = cleaned.partition("@")
        if not local or "." not in domain or any(char.isspace() for char in cleaned):
            raise ValueError("Email must be a valid address")
        return cleaned

    @field_validator("github_url", "linkedin_url", "portfolio_url")
    @classmethod
    def clean_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)


class ProfileOut(BaseModel):
    tenth_percent: float | None = None
    twelfth_percent: float | None = None
    cgpa: float | None = None
    active_backlogs: int | None = None
    graduation_date: date | None = None
    branch: str | None = None
    full_name: str | None = None
    email: str | None = None
    phone: str | None = None
    location: str | None = None
    github_url: str | None = None
    linkedin_url: str | None = None
    portfolio_url: str | None = None
    updated_at: datetime | None = None


PrepTrack = Literal[
    "dsa",
    "system-design",
    "mlops",
    "sql",
    "aptitude",
    "core-cs",
    "project",
    "mock",
    "behavioural",
    "company",
    "other",
]

PrepTaskStatus = Literal["todo", "done", "skipped"]
PrepFocus = Literal["auto", "product", "consulting", "balanced"]
PrepOutcome = Literal["passed", "mixed", "failed", "pending"]


class WeekStartIn(BaseModel):
    week_start: date

    @field_validator("week_start")
    @classmethod
    def require_monday(cls, value: date) -> date:
        if value.weekday() != 0:
            raise ValueError("week_start must be a Monday")
        return value


class PrepSkillLevelIn(BaseModel):
    level: int | None = Field(default=None, ge=1, le=4)
    note: str | None = Field(default=None, max_length=500)


class PrepSkillProgressOut(BaseModel):
    skill_id: str
    level: int | None = None
    note: str | None = None
    updated_at: datetime | None = None


class PrepTaskIn(WeekStartIn):
    day_of_week: int = Field(ge=1, le=7)
    track: PrepTrack
    title: str = Field(min_length=1, max_length=160)
    detail: str | None = Field(default=None, max_length=1000)
    minutes: int = Field(ge=5, le=600)
    company_id: UUID | None = None
    skill_id: str | None = Field(default=None, max_length=80)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Give this block a title")
        return cleaned

    @field_validator("detail")
    @classmethod
    def clean_detail(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PrepTaskStatusIn(BaseModel):
    status: PrepTaskStatus


class PrepTaskOut(BaseModel):
    id: str
    week_start: date
    day_of_week: int
    track: PrepTrack
    title: str
    detail: str | None = None
    minutes: int
    status: PrepTaskStatus
    source: Literal["manual", "generated"]
    company_id: str | None = None
    company_name: str | None = None
    skill_id: str | None = None
    sort_order: int = 0
    created_at: datetime


class PrepMockIn(BaseModel):
    mock_date: date
    company_id: UUID | None = None
    stage: str = Field(min_length=1, max_length=80)
    platform: str | None = Field(default=None, max_length=80)
    duration_minutes: int | None = Field(default=None, ge=5, le=600)
    outcome: PrepOutcome
    notes: str | None = Field(default=None, max_length=4000)

    @field_validator("stage")
    @classmethod
    def clean_stage(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Choose a mock round")
        return cleaned

    @field_validator("platform", "notes")
    @classmethod
    def clean_optional(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PrepMockOut(BaseModel):
    id: str
    mock_date: date
    company_id: str | None = None
    company_name: str | None = None
    stage: str
    platform: str | None = None
    duration_minutes: int | None = None
    outcome: PrepOutcome
    notes: str | None = None
    created_at: datetime


class PrepMockSummaryOut(BaseModel):
    total: int = 0
    passed: int = 0
    mixed: int = 0
    failed: int = 0
    pending: int = 0
    last_date: date | None = None


class PrepStoryIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    situation: str | None = Field(default=None, max_length=4000)
    task: str | None = Field(default=None, max_length=4000)
    action: str | None = Field(default=None, max_length=4000)
    result: str | None = Field(default=None, max_length=4000)
    tags: list[str] = Field(default_factory=list)
    company_id: UUID | None = None
    value: str | None = Field(default=None, max_length=80)
    resume_item_id: UUID | None = None
    bullet_index: int | None = Field(default=None, ge=0, le=100)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Give this story a title")
        return cleaned

    @field_validator("situation", "task", "action", "result", "value")
    @classmethod
    def clean_optional(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for value in values:
            tag = value.strip()
            if not tag:
                continue
            if len(tag) > 40:
                raise ValueError("Keep each tag under 40 characters")
            key = tag.casefold()
            if key not in seen:
                seen.add(key)
                cleaned.append(tag)
        if len(cleaned) > 12:
            raise ValueError("Use 12 tags or fewer")
        return cleaned

    @model_validator(mode="after")
    def require_linked_bullet(self):
        if self.resume_item_id is not None and self.bullet_index is None:
            raise ValueError("Choose the resume bullet this story proves")
        if self.resume_item_id is None and self.bullet_index is not None:
            raise ValueError("Choose a resume item before choosing a bullet")
        return self


class PrepStoryOut(BaseModel):
    id: str
    title: str
    situation: str | None = None
    task: str | None = None
    action: str | None = None
    result: str | None = None
    tags: list[str] = Field(default_factory=list)
    company_id: str | None = None
    company_name: str | None = None
    value: str | None = None
    resume_item_id: str | None = None
    resume_item_title: str | None = None
    bullet_index: int | None = None
    resume_bullet: str | None = None
    created_at: datetime


class PrepResumeItemOut(BaseModel):
    id: str
    kind: str
    title: str
    bullets: list[str] = Field(default_factory=list)


class PrepCompanyOut(BaseModel):
    id: str
    name: str
    tier: int
    segment: str
    readiness_score: int | None = None
    gap_count: int = 0
    skill_count: int = 0


class PrepGapOut(BaseModel):
    skill_id: str
    name: str
    category: str
    target_level: int
    resume_level: int = 0
    tracked_level: int | None = None
    your_level: int = 0
    gap: int = 0
    level_source: Literal["resume", "tracked", "both", "none"] = "none"
    company_count: int = 0
    resources: list[SkillResourceOut] = Field(default_factory=list)


class PrepGenerateIn(WeekStartIn):
    hours_available: int = Field(ge=2, le=40)
    company_ids: list[UUID] = Field(default_factory=list, max_length=20)
    focus: PrepFocus = "auto"
    include_mlops: bool = False

    @field_validator("company_ids")
    @classmethod
    def dedupe_companies(cls, values: list[UUID]) -> list[UUID]:
        return list(dict.fromkeys(values))


class PrepGenerateOut(BaseModel):
    mode: Literal["product", "consulting", "balanced"]
    week_start: date
    hours_available: int
    tasks: list[PrepTaskOut] = Field(default_factory=list)


class PrepOverviewOut(BaseModel):
    week_start: date
    week_tasks: list[PrepTaskOut] = Field(default_factory=list)
    companies: list[PrepCompanyOut] = Field(default_factory=list)
    gaps: list[PrepGapOut] = Field(default_factory=list)
    mocks: list[PrepMockOut] = Field(default_factory=list)
    mock_summary: PrepMockSummaryOut = Field(default_factory=PrepMockSummaryOut)
    stories: list[PrepStoryOut] = Field(default_factory=list)
    resume_items: list[PrepResumeItemOut] = Field(default_factory=list)


class TargetFactorOut(BaseModel):
    key: str
    label: str
    value: float
    detail: str


class TargetOut(BaseModel):
    rank: int
    company_id: str
    company_name: str
    company_slug: str
    segment: str
    tier: int
    company_batches: list[int]
    role_title: str
    role_family: str
    role_batches: list[int]
    other_roles: int = 0
    score: float
    factors: list[TargetFactorOut]
    eligibility: EligibilityVerdictOut
    readiness_score: int | None = None
    comp_label: str = "Unknown"
    comp_flag: Literal["outlier", "verify", "ok"] | None = None
    comp_source: str | None = None
    comp_batch: int | None = None
    researched: bool = False


class TargetCycleOut(BaseModel):
    key: Literal["intern", "fte"]
    label: str
    target_year: int
    items: list[TargetOut]
    scored_count: int
    eligible_count: int
    borderline_count: int
    unknown_count: int
    not_eligible_count: int


class TargetsResponse(BaseModel):
    profile: ProfileOut
    cycles: list[TargetCycleOut]


JDEmploymentType = Literal["intern", "fte", "unknown"]
JDSeniority = Literal["intern", "entry", "mid", "senior", "lead", "unknown"]
JDWorkMode = Literal["remote", "hybrid", "onsite", "unknown"]
JDConfidence = Literal["high", "medium", "low"]
JDSignal = Literal["required", "preferred", "mentioned"]
JDLevelSource = Literal[
    "live_jd_required",
    "live_jd_preferred",
    "live_jd_mentioned",
    "company_override",
    "archetype",
    "default",
]
JDRequirementStatus = Literal["meets", "gap", "missing"]


def _validate_jd_url(value: str | None) -> str | None:
    cleaned = _clean_optional(value)
    if cleaned is None:
        return None
    if len(cleaned) > 2000:
        raise ValueError("URL must be 2000 characters or fewer")
    parts = urlsplit(cleaned)
    if parts.scheme not in {"http", "https"} or not parts.netloc:
        raise ValueError("URL must be an absolute http(s) URL")
    if parts.hostname is None:
        raise ValueError("URL must include a host")
    if parts.username is not None or parts.password is not None:
        raise ValueError("URL must not include a username or password")
    if any(ord(char) < 32 for char in cleaned):
        raise ValueError("URL contains invalid characters")
    return cleaned


class JDParseIn(BaseModel):
    text: str | None = Field(default=None, max_length=120_000)
    url: str | None = Field(default=None, max_length=2000)
    company_id: UUID | None = None
    title_hint: str | None = Field(default=None, max_length=200)

    @field_validator("text")
    @classmethod
    def clean_text(cls, value: str | None) -> str | None:
        return _clean_optional(value)

    @field_validator("url")
    @classmethod
    def clean_url(cls, value: str | None) -> str | None:
        return _validate_jd_url(value)

    @field_validator("title_hint")
    @classmethod
    def clean_title_hint(cls, value: str | None) -> str | None:
        return _clean_optional(value)

    @model_validator(mode="after")
    def exactly_one_source(self) -> JDParseIn:
        if bool(self.text) == bool(self.url):
            raise ValueError("Provide either JD text or a URL, not both.")
        return self


class JDSkillOut(BaseModel):
    skill_id: str
    name: str
    category: str


class JDToolOut(BaseModel):
    name: str
    category: str
    skill_id: str | None = None
    signal: JDSignal


class JDEligibilityOut(BaseModel):
    min_cgpa: float | None = None
    min_percentage: float | None = None
    max_backlogs: int | None = None
    branches: list[str] = Field(default_factory=list)
    graduation_years: list[int] = Field(default_factory=list)
    lines: list[str] = Field(default_factory=list)


class JDParseOut(BaseModel):
    title: str | None = None
    employment_type: JDEmploymentType
    seniority: JDSeniority
    location: str | None = None
    work_mode: JDWorkMode
    required_skills: list[JDSkillOut]
    preferred_skills: list[JDSkillOut]
    mentioned_skills: list[JDSkillOut]
    tools: list[JDToolOut]
    eligibility: JDEligibilityOut
    requirement_headings: list[str]
    warnings: list[str]
    confidence: JDConfidence


class JDCompanyOut(BaseModel):
    id: str
    name: str
    slug: str
    segment: str
    tier: int


class JDArchetypeOut(BaseModel):
    key: str
    label: str
    reason: str


class JDRequirementOut(BaseModel):
    skill_id: str
    name: str
    category: str
    target_level: int
    level_source: JDLevelSource
    jd_signal: JDSignal | None = None
    your_level: int
    gap: int
    status: JDRequirementStatus
    why: str


class JDSummaryOut(BaseModel):
    required_count: int
    preferred_count: int
    gap_count: int
    missing_count: int
    tool_count: int


class JDComparisonOut(BaseModel):
    company: JDCompanyOut | None = None
    archetype: JDArchetypeOut
    requirements: list[JDRequirementOut]
    jd_keywords: list[str]
    eligibility_verdict: EligibilityVerdictOut
    summary: JDSummaryOut
    source_labels: dict[str, str]


class JDParseResponse(BaseModel):
    parse: JDParseOut
    comparison: JDComparisonOut
    profile: ProfileOut
    saved: bool = False
    parse_id: str | None = None


class JDCompanyOptionOut(BaseModel):
    id: str
    name: str
    slug: str
    segment: str
    tier: int


class JDCompanyListOut(BaseModel):
    items: list[JDCompanyOptionOut]


class TailorSkillOut(BaseModel):
    id: str
    name: str
    category: str
    level: int


class TailorRequirementMatchOut(BaseModel):
    skill_id: str
    name: str
    level: int
    target_level: int


class TailorItemOut(BaseModel):
    id: str
    kind: ResumeKind
    title: str
    organization: str | None = None
    summary: str | None = None
    bullets: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    url: str | None = None
    metric: str | None = None
    metric_how_measured: str | None = None
    skills: list[TailorSkillOut]
    score: float
    matched_requirements: list[TailorRequirementMatchOut]
    keyword_hits: list[str]
    reasons: list[str]
    estimated_lines: int
    suggested_keep: bool
    suggested_rank: int


class TailorSummaryOut(BaseModel):
    total_count: int
    kept_count: int
    dropped_count: int
    selected_lines: int
    line_capacity: int
    over_budget: bool


class TailorJdOut(BaseModel):
    id: str
    title: str | None = None
    employment_type: JDEmploymentType
    source_type: str
    created_at: datetime


class TailorPreviewOut(BaseModel):
    company: JDCompanyOut
    jd: TailorJdOut | None = None
    archetype: JDArchetypeOut
    requirements: list[JDRequirementOut]
    jd_keywords: list[str]
    cycle: Literal["intern", "fte", "unknown"]
    page_budget: int
    line_capacity: int
    items: list[TailorItemOut]
    summary: TailorSummaryOut


class RewritePreviewIn(BaseModel):
    item_id: UUID
    company_id: UUID
    jd_id: UUID | None = None
    style: Literal["auto", "amazon", "google"] = "auto"
    provider: Literal["auto", "deterministic"] = "auto"


class RewriteViolationOut(BaseModel):
    kind: Literal["number", "skill", "tool", "entity"]
    value: str
    message: str


class RewriteBulletOut(BaseModel):
    index: int
    original: str
    suggested: str
    raw_suggestion: str | None = None
    blocked: bool
    violations: list[RewriteViolationOut]
    changes: list[str]
    keyword_mirrors: list[str]
    acronym_expansions: list[str]
    tense: Literal["past", "present", "other"]
    metric_present: bool
    provider: Literal["deterministic", "gemini", "groq"]


class RewritePreviewOut(BaseModel):
    item_id: str
    item_title: str
    archetype: JDArchetypeOut
    style: Literal["amazon", "google"]
    formula: str
    tense: Literal["past", "present", "other"]
    provider: Literal["deterministic", "gemini", "groq"]
    bullets: list[RewriteBulletOut]
    notes: list[str]


class RenderBulletIn(BaseModel):
    index: int = Field(ge=0, le=19)
    text: str = Field(min_length=1, max_length=500)


class RenderItemIn(BaseModel):
    item_id: UUID
    bullets: list[RenderBulletIn] = Field(default_factory=list, max_length=20)


class RenderResumeIn(BaseModel):
    company_id: UUID
    jd_id: UUID | None = None
    page_budget: Literal[1, 2] = 1
    items: list[RenderItemIn] = Field(min_length=1, max_length=40)

    @model_validator(mode="after")
    def unique_items_and_bullets(self) -> RenderResumeIn:
        seen_items: set[UUID] = set()
        for item in self.items:
            if item.item_id in seen_items:
                raise ValueError("Each selected item can appear only once")
            seen_items.add(item.item_id)
            seen_bullets: set[int] = set()
            for bullet in item.bullets:
                if bullet.index in seen_bullets:
                    raise ValueError("Each bullet can be submitted only once")
                seen_bullets.add(bullet.index)
        return self


class RenderLinkOut(BaseModel):
    url: str
    present: bool
    visible: bool
    status: int | None = None
    reachable: bool | None = None
    detail: str | None = None


class RenderCheckOut(BaseModel):
    key: str
    label: str
    passed: bool
    detail: str


class RenderResumeOut(BaseModel):
    filename_base: str
    pdf_filename: str
    docx_filename: str
    pdf_base64: str
    docx_base64: str
    page_count: int
    page_budget: int
    layout: Literal["standard", "compact"]
    passed: bool
    checks: list[RenderCheckOut]
    links: list[RenderLinkOut]
    section_count: int
    item_count: int
    bullet_count: int
    rewrite_count: int
    notes: list[str]


class ResumeItemSkillIn(BaseModel):
    skill_id: str = Field(min_length=1, max_length=80, pattern=r"^[a-z0-9-]+$")
    level: int = Field(ge=1, le=4)


class ResumeItemBase(BaseModel):
    kind: ResumeKind
    title: str = Field(min_length=1, max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=200)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False
    summary: str | None = Field(default=None, max_length=4000)
    bullets: list[str] = Field(default_factory=list, max_length=20)
    tags: list[str] = Field(default_factory=list, max_length=30)
    url: str | None = Field(default=None, max_length=500)
    metric: str | None = Field(default=None, max_length=300)
    metric_how_measured: str | None = Field(default=None, max_length=1000)
    metric_link: str | None = Field(default=None, max_length=500)

    @field_validator(
        "title",
        "organization",
        "location",
        "summary",
        "metric",
        "metric_how_measured",
    )
    @classmethod
    def clean_text(cls, value: str | None) -> str | None:
        return _clean_optional(value)

    @field_validator("url", "metric_link")
    @classmethod
    def clean_url(cls, value: str | None) -> str | None:
        return _validate_http_url(value)

    @field_validator("bullets")
    @classmethod
    def clean_bullets(cls, values: list[str]) -> list[str]:
        cleaned = [value.strip() for value in values if value.strip()]
        if len(cleaned) > 20:
            raise ValueError("Use at most 20 bullet points")
        if any(len(value) > 500 for value in cleaned):
            raise ValueError("Each bullet must be 500 characters or fewer")
        return cleaned

    @field_validator("tags")
    @classmethod
    def clean_tags(cls, values: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for value in values:
            tag = value.strip().lower()
            if not tag:
                continue
            if len(tag) > 50:
                raise ValueError("Each tag must be 50 characters or fewer")
            if tag not in seen:
                seen.add(tag)
                cleaned.append(tag)
        if len(cleaned) > 30:
            raise ValueError("Use at most 30 tags")
        return cleaned

    @model_validator(mode="after")
    def validate_dates(self) -> ResumeItemBase:
        if self.is_current:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be before the start date")
        if self.kind == "education":
            if self.is_current:
                raise ValueError("Education items need a graduation month, not a current flag")
            if self.end_date is None:
                raise ValueError("Education items need an exact graduation month")
        return self


class ResumeItemIn(ResumeItemBase):
    skills: list[ResumeItemSkillIn] = Field(default_factory=list, max_length=60)

    @model_validator(mode="after")
    def validate_skills(self) -> ResumeItemIn:
        seen: set[str] = set()
        for skill in self.skills:
            if skill.skill_id in seen:
                raise ValueError(f"Duplicate skill: {skill.skill_id}")
            seen.add(skill.skill_id)
        return self


class ResumeSkillOut(BaseModel):
    id: str
    name: str
    category: str
    level: int


class ResumeSkillSummaryOut(ResumeSkillOut):
    item_count: int


class ResumeItemOut(ResumeItemBase):
    id: str
    skills: list[ResumeSkillOut]
    warnings: list[str]
    created_at: datetime
    updated_at: datetime


class ResumeCatalogSkillOut(BaseModel):
    id: str
    name: str
    category: str
    category_order: int
    sort_order: int


class ResumeCatalogGroupOut(BaseModel):
    category: str
    skills: list[ResumeCatalogSkillOut]


class ResumeSkillGroupOut(BaseModel):
    category: str
    skills: list[ResumeSkillSummaryOut]


class ChecklistItemOut(BaseModel):
    label: str
    passed: bool
    detail: str


class ArchetypeReadinessOut(BaseModel):
    key: str
    label: str
    description: str
    active: bool
    score: int
    checks: list[ChecklistItemOut]


class ResumeResponse(BaseModel):
    items: list[ResumeItemOut]
    skill_groups: list[ResumeSkillGroupOut]
    catalog: list[ResumeCatalogGroupOut]
    archetypes: list[ArchetypeReadinessOut]


UploadMime = Literal[
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]


class UploadSummaryOut(BaseModel):
    id: str
    filename: str
    mime_type: UploadMime
    is_master: bool
    created_at: datetime
    text_chars: int
    item_count: int
    warning_count: int
    has_original: bool = False


class UploadOut(UploadSummaryOut):
    raw_text: str
    parsed: dict[str, Any]


class UploadDraftItemOut(BaseModel):
    kind: ResumeKind
    title: str = Field(min_length=1, max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    location: str | None = Field(default=None, max_length=200)
    summary: str | None = Field(default=None, max_length=4000)
    bullets: list[str] = Field(default_factory=list, max_length=20)
    url: str | None = Field(default=None, max_length=500)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False
    dates_text: str | None = Field(default=None, max_length=200)


class UploadRecheckIn(BaseModel):
    consent: bool = False
    provider: Literal["auto", "gemini", "groq"] = "auto"

    @model_validator(mode="after")
    def require_consent(self) -> UploadRecheckIn:
        if not self.consent:
            raise ValueError(
                "Confirm that the extracted text may be sent to the AI provider."
            )
        return self


class UploadRecheckOut(BaseModel):
    provider: str
    items: list[UploadDraftItemOut]
    skills: list[str]
    notes: list[str]


class UploadListOut(BaseModel):
    items: list[UploadSummaryOut]


class UploadImportIn(BaseModel):
    items: list[ResumeItemIn] = Field(min_length=1, max_length=40)


class UploadImportOut(BaseModel):
    upload: UploadSummaryOut
    imported_count: int
    notes: list[str]


class GithubRepoOut(BaseModel):
    full_name: str
    name: str
    html_url: str
    description: str | None = None
    language: str | None = None
    topics: list[str] = Field(default_factory=list)
    stars: int = 0
    fork: bool = False
    updated_at: datetime | None = None


class GithubReposOut(BaseModel):
    username: str
    items: list[GithubRepoOut]
    notes: list[str]


class GithubRepoIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)
    name: str = Field(min_length=1, max_length=100)
    html_url: str = Field(min_length=1, max_length=500)
    description: str | None = Field(default=None, max_length=1000)
    language: str | None = Field(default=None, max_length=100)
    topics: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("html_url")
    @classmethod
    def github_url(cls, value: str) -> str:
        cleaned = _validate_http_url(value)
        if cleaned is None or urlsplit(cleaned).netloc.lower() not in {
            "github.com",
            "www.github.com",
        }:
            raise ValueError("Only https://github.com repository links are allowed.")
        return cleaned


class GithubImportIn(BaseModel):
    items: list[GithubRepoIn] = Field(min_length=1, max_length=10)


class GithubImportOut(BaseModel):
    imported_count: int
    notes: list[str]


TailorSource = Literal["master", "upload"]
TailoredMode = Literal["light", "rebuild"]


class TailorGenerateIn(BaseModel):
    company_id: UUID
    jd_id: UUID | None = None
    page_budget: Literal[1, 2] = 1
    prompt: str | None = Field(default=None, max_length=2000)
    source: TailorSource = "master"
    source_upload_id: UUID | None = None

    @field_validator("prompt")
    @classmethod
    def clean_prompt(cls, value: str | None) -> str | None:
        return _clean_optional(value)

    @model_validator(mode="after")
    def require_upload_source(self) -> TailorGenerateIn:
        if self.source == "upload" and self.source_upload_id is None:
            raise ValueError("Choose an uploaded resume to use as the source.")
        if self.source == "master" and self.source_upload_id is not None:
            raise ValueError("The master source does not take an upload id.")
        return self


class SavedResumeOut(BaseModel):
    id: str
    company_id: str | None = None
    company_name: str
    mode: TailoredMode
    page_count: int
    prompt: str | None = None
    source: str
    created_at: datetime
    item_count: int
    bullet_count: int
    section_count: int
    skill_count: int
    filename_base: str


class SavedResumeDetailOut(SavedResumeOut):
    snapshot: dict[str, Any]


class SavedResumeListOut(BaseModel):
    items: list[SavedResumeOut]


ApplicationStage = Literal[
    "saved", "applied", "oa", "interview", "offer", "rejected", "withdrawn"
]
ApplicationCycle = Literal["intern", "fte", "ppo", "unknown"]
ApplicationEventKind = Literal["interview", "deadline", "follow_up", "note"]


def _clean_limited(value: str | None, limit: int) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > limit:
        raise ValueError(f"Keep this under {limit} characters.")
    return cleaned


class ApplicationIn(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    role_title: str = Field(min_length=1, max_length=200)
    company_id: UUID | None = None
    cycle: ApplicationCycle = "unknown"
    stage: ApplicationStage = "saved"
    applied_on: date | None = None
    deadline: date | None = None
    location: str | None = Field(default=None, max_length=200)
    job_url: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("company_name", "role_title")
    @classmethod
    def clean_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required.")
        return cleaned

    @field_validator("location")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        return _clean_limited(value, 200)

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _clean_limited(value, 5000)

    @field_validator("job_url")
    @classmethod
    def clean_job_url(cls, value: str | None) -> str | None:
        cleaned = _clean_limited(value, 2000)
        if cleaned is None:
            return None
        parsed = urlsplit(cleaned)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("Job URL must be a full http:// or https:// URL.")
        return cleaned


class ApplicationPatch(BaseModel):
    company_name: str | None = Field(default=None, min_length=1, max_length=200)
    role_title: str | None = Field(default=None, min_length=1, max_length=200)
    company_id: UUID | None = None
    cycle: ApplicationCycle | None = None
    stage: ApplicationStage | None = None
    applied_on: date | None = None
    deadline: date | None = None
    location: str | None = Field(default=None, max_length=200)
    job_url: str | None = Field(default=None, max_length=2000)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("company_name", "role_title")
    @classmethod
    def clean_required(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be empty.")
        return cleaned

    @field_validator("location")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        return _clean_limited(value, 200)

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _clean_limited(value, 5000)

    @field_validator("job_url")
    @classmethod
    def clean_job_url(cls, value: str | None) -> str | None:
        cleaned = _clean_limited(value, 2000)
        if cleaned is None:
            return None
        parsed = urlsplit(cleaned)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("Job URL must be a full http:// or https:// URL.")
        return cleaned


class ApplicationOut(BaseModel):
    id: UUID
    company_id: UUID | None = None
    company_name: str
    role_title: str
    cycle: ApplicationCycle
    stage: ApplicationStage
    applied_on: date | None = None
    deadline: date | None = None
    location: str | None = None
    job_url: str | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime


class ApplicationEventIn(BaseModel):
    kind: ApplicationEventKind = "interview"
    title: str = Field(min_length=1, max_length=200)
    starts_at: datetime
    duration_minutes: int | None = Field(default=None, ge=1, le=1440)
    location: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field is required.")
        return cleaned

    @field_validator("location")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        return _clean_limited(value, 200)

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _clean_limited(value, 5000)


class ApplicationEventPatch(BaseModel):
    kind: ApplicationEventKind | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    starts_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=1, le=1440)
    location: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)
    completed: bool | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("This field cannot be empty.")
        return cleaned

    @field_validator("location")
    @classmethod
    def clean_location(cls, value: str | None) -> str | None:
        return _clean_limited(value, 200)

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _clean_limited(value, 5000)


class ApplicationEventOut(BaseModel):
    id: UUID
    application_id: UUID
    kind: ApplicationEventKind
    title: str
    starts_at: datetime
    duration_minutes: int | None = None
    location: str | None = None
    notes: str | None = None
    completed: bool = False
    company_name: str | None = None
    role_title: str | None = None
    created_at: datetime
    updated_at: datetime


class TrackerSummaryOut(BaseModel):
    total: int
    active: int
    interviews: int
    offers: int
    upcoming_events: int


class TrackerResponse(BaseModel):
    summary: TrackerSummaryOut
    applications: list[ApplicationOut]
    events: list[ApplicationEventOut]



class TailorGenerateOut(BaseModel):
    light: SavedResumeOut
    rebuild: SavedResumeOut
    notes: list[str]
