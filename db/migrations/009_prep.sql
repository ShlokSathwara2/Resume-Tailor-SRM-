-- Phase 8 full Prep tab.
-- Single-user prep state: tracked skill levels, weekly plan blocks, mock log and
-- STAR story bank. Reference research (companies, skills, process notes) stays
-- read-only; these tables only hold what the applicant does.

create table prep_skill_progress (
    skill_id text primary key references skills(id) on delete cascade,
    level smallint not null check (level between 1 and 4),
    note text check (note is null or char_length(note) <= 500),
    updated_at timestamptz not null default now()
);

create table prep_tasks (
    id uuid primary key default gen_random_uuid(),
    week_start date not null check (extract(isodow from week_start) = 1),
    day_of_week smallint not null check (day_of_week between 1 and 7),
    track text not null check (
        track in (
            'dsa',
            'system-design',
            'mlops',
            'sql',
            'aptitude',
            'core-cs',
            'project',
            'mock',
            'behavioural',
            'company',
            'other'
        )
    ),
    title text not null check (length(trim(title)) between 1 and 160),
    detail text check (detail is null or char_length(detail) <= 1000),
    minutes smallint not null check (minutes between 5 and 600),
    status text not null default 'todo' check (
        status in ('todo', 'done', 'skipped')
    ),
    source text not null default 'manual' check (
        source in ('manual', 'generated')
    ),
    company_id uuid references companies(id) on delete set null,
    skill_id text references skills(id) on delete set null,
    sort_order smallint not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index prep_tasks_week_idx
    on prep_tasks (week_start, day_of_week, sort_order);

create trigger prep_tasks_set_updated_at
before update on prep_tasks
for each row execute function set_updated_at();

create table prep_mocks (
    id uuid primary key default gen_random_uuid(),
    mock_date date not null,
    company_id uuid references companies(id) on delete set null,
    stage text not null check (length(trim(stage)) between 1 and 80),
    platform text check (platform is null or char_length(platform) <= 80),
    duration_minutes smallint check (
        duration_minutes is null or duration_minutes between 5 and 600
    ),
    outcome text not null check (
        outcome in ('passed', 'mixed', 'failed', 'pending')
    ),
    notes text check (notes is null or char_length(notes) <= 4000),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index prep_mocks_date_idx on prep_mocks (mock_date desc, created_at desc);
create index prep_mocks_company_idx on prep_mocks (company_id, mock_date desc);

create trigger prep_mocks_set_updated_at
before update on prep_mocks
for each row execute function set_updated_at();

create table prep_stories (
    id uuid primary key default gen_random_uuid(),
    title text not null check (length(trim(title)) between 1 and 160),
    situation text check (situation is null or char_length(situation) <= 4000),
    task text check (task is null or char_length(task) <= 4000),
    action text check (action is null or char_length(action) <= 4000),
    result text check (result is null or char_length(result) <= 4000),
    tags text[] not null default '{}',
    company_id uuid references companies(id) on delete set null,
    value text check (value is null or char_length(value) <= 80),
    resume_item_id uuid references resume_items(id) on delete set null,
    bullet_index smallint check (bullet_index is null or bullet_index >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (resume_item_id is not null or bullet_index is null)
);

create index prep_stories_tags_idx on prep_stories using gin (tags);
create index prep_stories_company_idx on prep_stories (company_id, created_at desc);

create trigger prep_stories_set_updated_at
before update on prep_stories
for each row execute function set_updated_at();

do $$
declare
    table_name text;
begin
    foreach table_name in array array[
        'prep_skill_progress',
        'prep_tasks',
        'prep_mocks',
        'prep_stories'
    ]
    loop
        execute format('alter table %I enable row level security', table_name);
        execute format('grant select on %I to app_reader', table_name);
        execute format(
            'grant select, insert, update, delete on %I to app_writer',
            table_name
        );

        execute format(
            'drop policy if exists %I_reader_read on %I',
            table_name, table_name
        );
        execute format(
            'create policy %I_reader_read on %I for select to app_reader using (true)',
            table_name, table_name
        );

        execute format(
            'drop policy if exists %I_writer_read on %I',
            table_name, table_name
        );
        execute format(
            'create policy %I_writer_read on %I for select to app_writer using (true)',
            table_name, table_name
        );

        execute format(
            'drop policy if exists %I_writer_insert on %I',
            table_name, table_name
        );
        execute format(
            'create policy %I_writer_insert on %I for insert to app_writer with check (true)',
            table_name, table_name
        );

        execute format(
            'drop policy if exists %I_writer_update on %I',
            table_name, table_name
        );
        execute format(
            'create policy %I_writer_update on %I for update to app_writer using (true) with check (true)',
            table_name, table_name
        );

        execute format(
            'drop policy if exists %I_writer_delete on %I',
            table_name, table_name
        );
        execute format(
            'create policy %I_writer_delete on %I for delete to app_writer using (true)',
            table_name, table_name
        );
    end loop;
end
$$;

comment on table prep_skill_progress is
    'Self-tracked skill levels. The effective prep level is max(resume proof, tracked level).';
comment on table prep_tasks is
    'Weekly prep blocks. Generated blocks are reproducible; manual blocks are user-owned.';
comment on table prep_mocks is
    'Mock interview log with outcome and notes.';
comment on table prep_stories is
    'STAR story bank; optional link to a specific master-resume bullet.';
comment on policy prep_tasks_writer_insert on prep_tasks is
    'Only app_writer may add prep blocks; the API writer pool is used for all Prep mutations.';
