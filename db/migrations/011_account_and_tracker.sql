-- Account controls and the application tracker.
-- Signup remains invite-only; this migration only adds self-service account
-- deletion, data export support and the roadmap Phase 9 tracker tables.

-- Account deletion is a hard delete scoped to the authenticated user. The
-- writer role previously had no delete grant or policy on users.
grant delete on users to app_writer;

drop policy if exists users_writer_delete on users;
create policy users_writer_delete
    on users for delete to app_writer
    using (
        id = nullif(current_setting('app.user_id', true), '')::uuid
    );

-- Preserve the exact uploaded file so the original layout can always be
-- downloaded. Generated light/rebuild resumes still use the app template.
alter table resume_uploads
    add column if not exists original_bytes bytea,
    add column if not exists original_sha256 text;

comment on column resume_uploads.original_bytes is
    'Byte-for-byte copy of the uploaded PDF/DOCX for original-layout download.';
comment on column resume_uploads.original_sha256 is
    'SHA-256 of original_bytes, used to detect a corrupt or missing copy.';

-- One row per company/role application. Company id is optional because a user
-- may track a company that is not in the shared research dataset.
create table applications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    company_id uuid references companies(id) on delete set null,
    company_name text not null check (
        char_length(trim(company_name)) between 1 and 200
    ),
    role_title text not null check (
        char_length(trim(role_title)) between 1 and 200
    ),
    cycle text not null default 'unknown' check (
        cycle in ('intern', 'fte', 'ppo', 'unknown')
    ),
    stage text not null default 'saved' check (
        stage in (
            'saved', 'applied', 'oa', 'interview', 'offer', 'rejected',
            'withdrawn'
        )
    ),
    applied_on date,
    deadline date,
    location text check (
        location is null or char_length(location) <= 200
    ),
    job_url text check (
        job_url is null or char_length(job_url) <= 2000
    ),
    notes text check (
        notes is null or char_length(notes) <= 5000
    ),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index applications_user_stage_idx
    on applications (user_id, stage, updated_at desc);
create index applications_user_deadline_idx
    on applications (user_id, deadline)
    where deadline is not null;

create trigger applications_set_updated_at
before update on applications
for each row execute function set_updated_at();

-- Interviews, deadlines, follow-ups and notes attached to an application.
create table application_events (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    application_id uuid not null references applications(id) on delete cascade,
    kind text not null check (
        kind in ('interview', 'deadline', 'follow_up', 'note')
    ),
    title text not null check (
        char_length(trim(title)) between 1 and 200
    ),
    starts_at timestamptz not null,
    duration_minutes smallint check (
        duration_minutes is null or duration_minutes between 1 and 1440
    ),
    location text check (
        location is null or char_length(location) <= 200
    ),
    notes text check (
        notes is null or char_length(notes) <= 5000
    ),
    completed boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index application_events_user_time_idx
    on application_events (user_id, starts_at);
create index application_events_application_idx
    on application_events (application_id, starts_at);

create trigger application_events_set_updated_at
before update on application_events
for each row execute function set_updated_at();

-- Same per-user RLS pattern as the rest of the personal tables.
do $$
declare
    table_name text;
    policy_row record;
    user_match constant text :=
        'user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid';
begin
    foreach table_name in array array['applications', 'application_events']
    loop
        execute format('alter table %I enable row level security', table_name);
        execute format('grant select on %I to app_reader', table_name);
        execute format(
            'grant select, insert, update, delete on %I to app_writer',
            table_name
        );

        for policy_row in
            select policyname
            from pg_policies
            where schemaname = 'public' and tablename = table_name
        loop
            execute format(
                'drop policy %I on %I',
                policy_row.policyname,
                table_name
            );
        end loop;

        execute format(
            'create policy %I on %I for select to app_reader using (%s)',
            table_name || '_reader_user_read',
            table_name,
            user_match
        );
        execute format(
            'create policy %I on %I for select to app_writer using (%s)',
            table_name || '_writer_user_read',
            table_name,
            user_match
        );
        execute format(
            'create policy %I on %I for insert to app_writer with check (%s)',
            table_name || '_writer_user_insert',
            table_name,
            user_match
        );
        execute format(
            'create policy %I on %I for update to app_writer using (%s) with check (%s)',
            table_name || '_writer_user_update',
            table_name,
            user_match,
            user_match
        );
        execute format(
            'create policy %I on %I for delete to app_writer using (%s)',
            table_name || '_writer_user_delete',
            table_name,
            user_match
        );
    end loop;
end
$$;

comment on table applications is
    'Private application tracker rows, one per company/role application.';
comment on table application_events is
    'Private interviews, deadlines, follow-ups and notes for an application.';
