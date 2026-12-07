-- Phase 0 schema. Postgres 17 (Neon or local pgvector image).

create extension if not exists pgcrypto;
create extension if not exists vector;

create table companies (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    segment text not null,
    tier smallint not null check (tier between 1 and 3),
    batches smallint[] not null default '{}',
    listings_count integer not null default 0 check (listings_count >= 0),
    jd_count integer not null default 0 check (jd_count >= 0),
    notes text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index companies_segment_idx on companies (segment);
create index companies_tier_idx on companies (tier);
create index companies_batches_idx on companies using gin (batches);

create table company_aliases (
    id bigserial primary key,
    company_id uuid not null references companies(id) on delete cascade,
    alias text not null,
    normalized_alias text not null unique,
    source text not null default 'portal'
);

create index company_aliases_company_idx on company_aliases (company_id);

create table company_roles (
    id uuid primary key default gen_random_uuid(),
    company_id uuid not null references companies(id) on delete cascade,
    batch smallint not null check (batch between 2000 and 2100),
    title text not null,
    cycle text not null check (cycle in ('intern', 'fte', 'ppo', 'unknown')),
    role_family text not null,
    is_cse boolean not null default true,
    has_jd boolean not null default false,
    source_company text,
    unique (company_id, batch, title)
);

create index company_roles_company_idx on company_roles (company_id);
create index company_roles_batch_idx on company_roles (batch);
create index company_roles_cse_idx on company_roles (company_id) where is_cse;

create table skills (
    id text primary key,
    name text not null,
    category text not null,
    why text not null,
    levels jsonb not null,
    resources jsonb not null default '[]'::jsonb,
    resume_keywords text[] not null default '{}'
);

create table skill_requirements (
    id uuid primary key default gen_random_uuid(),
    company_id uuid not null references companies(id) on delete cascade,
    role_family text,
    skill_id text not null references skills(id) on delete cascade,
    target_level smallint not null check (target_level between 1 and 4),
    source_type text not null default 'portal-jd',
    source_ref text,
    confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
    last_verified date,
    unique (company_id, skill_id)
);

create index skill_requirements_company_idx on skill_requirements (company_id);
create index skill_requirements_skill_idx on skill_requirements (skill_id);

create table comp_bands (
    id uuid primary key default gen_random_uuid(),
    company_id uuid not null references companies(id) on delete cascade,
    batch smallint check (batch between 2000 and 2100),
    kind text not null check (kind in ('ctc_lpa', 'stipend_month')),
    low numeric(12, 2),
    high numeric(12, 2),
    flag text not null default 'ok' check (flag in ('outlier', 'verify', 'ok')),
    source_type text not null default 'user-provided',
    notes text,
    created_at timestamptz not null default now(),
    check (low is null or high is null or low <= high)
);

create index comp_bands_company_idx on comp_bands (company_id);

create table eligibility_rules (
    id uuid primary key default gen_random_uuid(),
    company_id uuid not null references companies(id) on delete cascade unique,
    min_10th numeric(5, 2),
    min_12th numeric(5, 2),
    min_cgpa numeric(4, 2),
    either_or boolean not null default false,
    max_backlogs integer,
    branches text[],
    notes text,
    source_type text not null default 'user-provided',
    last_verified date,
    created_at timestamptz not null default now()
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger companies_set_updated_at
before update on companies
for each row execute function set_updated_at();

comment on table companies is 'Canonical company records for the SRMIST placement knowledge base.';
comment on table company_aliases is 'Raw portal spellings mapped to one canonical company.';
comment on table company_roles is 'Company-role listings per batch; is_cse drives the CSE-only toggle.';
comment on table skill_requirements is 'JD-derived target levels; source_type + confidence are mandatory.';
comment on table comp_bands is 'Separate user-provided package source; never merged into portal listings.';
comment on table eligibility_rules is 'Separate user-provided eligibility source; unknown values stay null.';
