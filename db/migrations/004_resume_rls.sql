-- Phase 1 least privilege + RLS.
-- app_reader: SELECT only, used for reads.
-- app_writer: SELECT on reference data, CRUD only on resume tables.

do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'app_writer') then
        raise exception
            'role app_writer does not exist; set APP_WRITER_PASSWORD and rerun migrations';
    end if;
end
$$;

do $$
begin
    execute format('grant connect on database %I to app_writer', current_database());
end
$$;

grant usage on schema public to app_writer;
grant select on all tables in schema public to app_writer;
grant select, insert, update, delete on resume_items to app_writer;
grant select, insert, update, delete on resume_item_skills to app_writer;

grant select on resume_skill_catalog to app_reader;
grant select on resume_items to app_reader;
grant select on resume_item_skills to app_reader;

alter table resume_skill_catalog enable row level security;
alter table resume_items enable row level security;
alter table resume_item_skills enable row level security;

drop policy if exists resume_skill_catalog_reader_read on resume_skill_catalog;
create policy resume_skill_catalog_reader_read on resume_skill_catalog
    for select to app_reader using (true);

drop policy if exists resume_skill_catalog_writer_read on resume_skill_catalog;
create policy resume_skill_catalog_writer_read on resume_skill_catalog
    for select to app_writer using (true);

drop policy if exists resume_items_reader_read on resume_items;
create policy resume_items_reader_read on resume_items
    for select to app_reader using (true);

drop policy if exists resume_items_writer_read on resume_items;
create policy resume_items_writer_read on resume_items
    for select to app_writer using (true);

drop policy if exists resume_items_writer_insert on resume_items;
create policy resume_items_writer_insert on resume_items
    for insert to app_writer with check (true);

drop policy if exists resume_items_writer_update on resume_items;
create policy resume_items_writer_update on resume_items
    for update to app_writer using (true) with check (true);

drop policy if exists resume_items_writer_delete on resume_items;
create policy resume_items_writer_delete on resume_items
    for delete to app_writer using (true);

drop policy if exists resume_item_skills_reader_read on resume_item_skills;
create policy resume_item_skills_reader_read on resume_item_skills
    for select to app_reader using (true);

drop policy if exists resume_item_skills_writer_read on resume_item_skills;
create policy resume_item_skills_writer_read on resume_item_skills
    for select to app_writer using (true);

drop policy if exists resume_item_skills_writer_insert on resume_item_skills;
create policy resume_item_skills_writer_insert on resume_item_skills
    for insert to app_writer with check (true);

drop policy if exists resume_item_skills_writer_update on resume_item_skills;
create policy resume_item_skills_writer_update on resume_item_skills
    for update to app_writer using (true) with check (true);

drop policy if exists resume_item_skills_writer_delete on resume_item_skills;
create policy resume_item_skills_writer_delete on resume_item_skills
    for delete to app_writer using (true);

comment on policy resume_items_reader_read on resume_items is
    'The read-only API pool can list resume items.';
comment on policy resume_items_writer_insert on resume_items is
    'Only the dedicated writer role can add resume items.';
