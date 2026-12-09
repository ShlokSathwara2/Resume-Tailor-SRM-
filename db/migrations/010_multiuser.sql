-- Phase 9 multi-user foundation.
-- One private workspace per account. Company/skill research stays shared
-- reference data; every applicant-owned row is scoped by user_id and RLS.
--
-- The fixed owner row owns the pre-multi-user data. The first signup claims
-- that row in place, so existing resume/profile/prep data follows the owner
-- without copying or re-keying rows. Later signups require an invite.

create table users (
    id uuid primary key default gen_random_uuid(),
    handle text not null check (
        handle = lower(handle)
        and handle ~ '^[a-z0-9][a-z0-9_-]{2,31}$'
    ),
    display_name text not null check (
        char_length(trim(display_name)) between 1 and 80
    ),
    code_hash text,
    recovery_hash text,
    is_owner boolean not null default false,
    is_claimed boolean not null default true,
    onboarded_at timestamptz,
    failed_login_count smallint not null default 0 check (failed_login_count >= 0),
    locked_until timestamptz,
    last_login_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create unique index users_handle_lower_idx on users (lower(handle));

create trigger users_set_updated_at
before update on users
for each row execute function set_updated_at();

-- This row cannot log in until the first signup fills in its credentials.
insert into users
    (id, handle, display_name, code_hash, recovery_hash, is_owner, is_claimed)
values
    (
        '00000000-0000-0000-0000-000000000001',
        'owner',
        'Owner',
        null,
        null,
        true,
        false
    )
on conflict (id) do nothing;

create table auth_invites (
    id uuid primary key default gen_random_uuid(),
    code_hash text not null unique,
    created_by uuid not null references users(id) on delete cascade,
    used_by uuid references users(id) on delete set null,
    expires_at timestamptz not null default (now() + interval '7 days'),
    used_at timestamptz,
    created_at timestamptz not null default now()
);

create index auth_invites_unused_idx
    on auth_invites (expires_at)
    where used_at is null;

-- Contact email is now user-owned instead of coming from the login account.
alter table applicant_profile
    add column user_id uuid references users(id) on delete cascade,
    add column email text check (
        email is null or char_length(email) <= 320
    );

update applicant_profile
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table applicant_profile alter column user_id set not null;
alter table applicant_profile drop constraint applicant_profile_pkey;
alter table applicant_profile drop column id;
alter table applicant_profile add primary key (user_id);

alter table resume_items
    add column user_id uuid references users(id) on delete cascade;

update resume_items
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table resume_items alter column user_id set not null;
create index resume_items_user_idx
    on resume_items (user_id, kind, sort_order, created_at);

alter table resume_item_skills
    add column user_id uuid references users(id) on delete cascade;

update resume_item_skills ris
set user_id = ri.user_id
from resume_items ri
where ri.id = ris.resume_item_id;

alter table resume_item_skills alter column user_id set not null;
create index resume_item_skills_user_idx
    on resume_item_skills (user_id, skill_id);

alter table jd_parses
    add column user_id uuid references users(id) on delete cascade;

update jd_parses
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table jd_parses alter column user_id set not null;
create index jd_parses_user_idx
    on jd_parses (user_id, company_id, created_at desc);

alter table prep_skill_progress
    add column user_id uuid references users(id) on delete cascade;

update prep_skill_progress
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table prep_skill_progress alter column user_id set not null;
alter table prep_skill_progress drop constraint prep_skill_progress_pkey;
alter table prep_skill_progress add primary key (user_id, skill_id);

alter table prep_tasks
    add column user_id uuid references users(id) on delete cascade;

update prep_tasks
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table prep_tasks alter column user_id set not null;
create index prep_tasks_user_week_idx
    on prep_tasks (user_id, week_start, day_of_week, sort_order);

alter table prep_mocks
    add column user_id uuid references users(id) on delete cascade;

update prep_mocks
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table prep_mocks alter column user_id set not null;
create index prep_mocks_user_date_idx
    on prep_mocks (user_id, mock_date desc, created_at desc);

alter table prep_stories
    add column user_id uuid references users(id) on delete cascade;

update prep_stories
set user_id = '00000000-0000-0000-0000-000000000001'
where user_id is null;

alter table prep_stories alter column user_id set not null;
create index prep_stories_user_company_idx
    on prep_stories (user_id, company_id, created_at desc);

-- Uploaded resumes are private per user. Only one upload per user can be the
-- master; the master's structured items still live in resume_items.
create table resume_uploads (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    filename text not null check (
        char_length(trim(filename)) between 1 and 255
    ),
    mime_type text not null check (
        mime_type in (
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
    ),
    raw_text text not null check (char_length(raw_text) between 1 and 120000),
    parsed jsonb,
    is_master boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create unique index resume_uploads_one_master_idx
    on resume_uploads (user_id)
    where is_master;

create index resume_uploads_user_idx
    on resume_uploads (user_id, created_at desc);

create trigger resume_uploads_set_updated_at
before update on resume_uploads
for each row execute function set_updated_at();

-- A frozen snapshot of a generated resume. Downloads are regenerated from
-- this snapshot, so later master-resume edits cannot change an old version.
create table tailored_resumes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    company_id uuid references companies(id) on delete set null,
    jd_parse_id uuid references jd_parses(id) on delete set null,
    source_upload_id uuid references resume_uploads(id) on delete set null,
    mode text not null check (mode in ('light', 'rebuild')),
    page_count smallint not null check (page_count in (1, 2)),
    prompt text check (prompt is null or char_length(prompt) <= 2000),
    snapshot jsonb not null,
    created_at timestamptz not null default now()
);

create index tailored_resumes_user_idx
    on tailored_resumes (user_id, created_at desc);
create index tailored_resumes_company_idx
    on tailored_resumes (user_id, company_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

do $$
declare
    table_name text;
    policy_row record;
    user_match constant text :=
        'user_id = nullif(current_setting(''app.user_id'', true), '''')::uuid';
begin
    foreach table_name in array array[
        'applicant_profile',
        'resume_items',
        'resume_item_skills',
        'jd_parses',
        'prep_skill_progress',
        'prep_tasks',
        'prep_mocks',
        'prep_stories',
        'resume_uploads',
        'tailored_resumes'
    ]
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

-- Auth tables are API-only. app_reader must never see hashes.
alter table users enable row level security;
alter table auth_invites enable row level security;

grant select, insert, update on users to app_writer;
grant select, insert, update, delete on auth_invites to app_writer;

-- Earlier migrations used ALTER DEFAULT PRIVILEGES, so revoke explicitly:
-- the read-only pool must never see password/recovery hashes or invite hashes.
revoke all on users, auth_invites from app_reader;

drop policy if exists users_writer_read on users;
create policy users_writer_read
    on users for select to app_writer using (true);

drop policy if exists users_writer_insert on users;
create policy users_writer_insert
    on users for insert to app_writer with check (true);

drop policy if exists users_writer_update on users;
create policy users_writer_update
    on users for update to app_writer using (true) with check (true);

drop policy if exists auth_invites_writer_read on auth_invites;
create policy auth_invites_writer_read
    on auth_invites for select to app_writer using (true);

drop policy if exists auth_invites_writer_insert on auth_invites;
create policy auth_invites_writer_insert
    on auth_invites for insert to app_writer with check (true);

drop policy if exists auth_invites_writer_update on auth_invites;
create policy auth_invites_writer_update
    on auth_invites for update to app_writer using (true) with check (true);

drop policy if exists auth_invites_writer_delete on auth_invites;
create policy auth_invites_writer_delete
    on auth_invites for delete to app_writer using (true);

comment on table users is
    'Private account records. Codes and recovery phrases are always stored as Argon2 hashes.';
comment on table auth_invites is
    'One-time invite codes. Only the owner can create them.';
comment on table resume_uploads is
    'Private uploaded resume text and parsed reference data, one master per user.';
comment on table tailored_resumes is
    'Frozen generated resume snapshots; PDF/DOCX files are regenerated on download.';
comment on column users.is_claimed is
    'False only for the owner row before the first signup claims existing single-user data.';
comment on column applicant_profile.email is
    'Contact email printed on exported resumes; no longer supplied by login.';
