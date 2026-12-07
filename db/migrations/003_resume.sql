-- Phase 1 master resume schema.
-- Reference data stays read-only at runtime; only resume_* tables are writable.

create table resume_skill_catalog (
    id text primary key,
    name text not null,
    category text not null,
    category_order smallint not null default 0,
    sort_order integer not null default 0,
    created_at timestamptz not null default now()
);

create index resume_skill_catalog_category_idx
    on resume_skill_catalog (category_order, category, sort_order);

create table resume_items (
    id uuid primary key default gen_random_uuid(),
    seed_key text unique,
    kind text not null check (
        kind in (
            'education',
            'experience',
            'project',
            'research',
            'achievement',
            'certification'
        )
    ),
    title text not null check (length(trim(title)) > 0),
    organization text,
    location text,
    start_date date,
    end_date date,
    is_current boolean not null default false,
    summary text,
    bullets text[] not null default '{}',
    tags text[] not null default '{}',
    url text,
    metric text,
    metric_how_measured text,
    metric_link text,
    sort_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (start_date is null or end_date is null or end_date >= start_date),
    check (not is_current or end_date is null),
    check (kind <> 'education' or end_date is not null)
);

create index resume_items_kind_idx on resume_items (kind, sort_order, created_at);
create index resume_items_tags_idx on resume_items using gin (tags);

create trigger resume_items_set_updated_at
before update on resume_items
for each row execute function set_updated_at();

create table resume_item_skills (
    resume_item_id uuid not null references resume_items(id) on delete cascade,
    skill_id text not null references resume_skill_catalog(id) on delete restrict,
    level smallint not null check (level between 1 and 4),
    primary key (resume_item_id, skill_id)
);

create index resume_item_skills_skill_idx on resume_item_skills (skill_id);

comment on table resume_skill_catalog is
    'Master-resume skill labels grouped by category; seeded, read-only at runtime.';
comment on table resume_items is
    'Master resume entries for the single user; only app_writer may mutate them.';
comment on table resume_item_skills is
    'Per-item self-assessed skill levels. The skills section is derived from these.';
