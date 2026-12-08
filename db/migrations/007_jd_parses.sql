-- Phase 4 live JD parses.
-- A parse is immutable evidence: the raw text and the deterministic extraction
-- are stored together so Phase 5 can tailor against the exact JD that was read.

create table jd_parses (
    id uuid primary key default gen_random_uuid(),
    company_id uuid references companies(id) on delete set null,
    source_type text not null check (source_type in ('paste', 'url')),
    source_url text,
    title text,
    employment_type text not null check (
        employment_type in ('intern', 'fte', 'unknown')
    ),
    seniority text not null check (
        seniority in ('intern', 'entry', 'mid', 'senior', 'lead', 'unknown')
    ),
    location text,
    work_mode text not null check (
        work_mode in ('remote', 'hybrid', 'onsite', 'unknown')
    ),
    raw_text text not null check (char_length(raw_text) <= 120000),
    parsed jsonb not null,
    created_at timestamptz not null default now()
);

create index jd_parses_company_idx
    on jd_parses (company_id, created_at desc);

alter table jd_parses enable row level security;

grant select on jd_parses to app_reader;
grant select, insert on jd_parses to app_writer;

drop policy if exists jd_parses_reader_read on jd_parses;
create policy jd_parses_reader_read
    on jd_parses
    for select to app_reader using (true);

drop policy if exists jd_parses_writer_read on jd_parses;
create policy jd_parses_writer_read
    on jd_parses
    for select to app_writer using (true);

drop policy if exists jd_parses_writer_insert on jd_parses;
create policy jd_parses_writer_insert
    on jd_parses
    for insert to app_writer with check (true);

comment on table jd_parses is
    'Immutable Phase 4 live-JD parses. The master resume is never written here.';
