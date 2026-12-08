-- Phase 2 company knowledge base.
-- Process research is reference data: the API reads it, the owner seeds it.

create table company_process_notes (
    id uuid primary key default gen_random_uuid(),
    seed_key text unique,
    company_id uuid not null references companies(id) on delete cascade,
    stage text not null,
    detail text not null,
    platform text,
    duration text,
    source_type text not null check (
        source_type in (
            'official-company',
            'recruiter-guide',
            'portal-jd',
            'candidate-report',
            'user-provided',
            'inferred'
        )
    ),
    source_ref text,
    confidence text not null check (confidence in ('high', 'medium', 'low')),
    last_verified date,
    sort_order smallint not null default 0,
    created_at timestamptz not null default now()
);

create index company_process_notes_company_idx
    on company_process_notes (company_id, sort_order);

alter table company_process_notes enable row level security;

grant select on company_process_notes to app_reader;
grant select on company_process_notes to app_writer;

drop policy if exists company_process_notes_reader_read
    on company_process_notes;
create policy company_process_notes_reader_read
    on company_process_notes
    for select to app_reader using (true);

drop policy if exists company_process_notes_writer_read
    on company_process_notes;
create policy company_process_notes_writer_read
    on company_process_notes
    for select to app_writer using (true);

comment on table company_process_notes is
    'Per-company interview process research with source, confidence and verification date.';
comment on policy company_process_notes_reader_read
    on company_process_notes is
    'Phase 2 process notes are readable reference data for the API role.';
