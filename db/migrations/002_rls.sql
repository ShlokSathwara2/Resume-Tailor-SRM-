-- Least privilege + RLS. Run after the app_reader role exists.
-- The API connects as app_reader (SELECT only). Migrations/seed use the owner role.

do $$
begin
    if not exists (select 1 from pg_roles where rolname = 'app_reader') then
        raise exception
            'role app_reader does not exist; set APP_READER_PASSWORD and rerun migrations';
    end if;
end
$$;

do $$
begin
    execute format('grant connect on database %I to app_reader', current_database());
end
$$;

grant usage on schema public to app_reader;

revoke all on all tables in schema public from public;
grant select on all tables in schema public to app_reader;
alter default privileges in schema public grant select on tables to app_reader;

alter table companies enable row level security;
alter table company_aliases enable row level security;
alter table company_roles enable row level security;
alter table skills enable row level security;
alter table skill_requirements enable row level security;
alter table comp_bands enable row level security;
alter table eligibility_rules enable row level security;
alter table schema_migrations enable row level security;

drop policy if exists companies_read on companies;
create policy companies_read on companies
    for select to app_reader using (true);

drop policy if exists company_aliases_read on company_aliases;
create policy company_aliases_read on company_aliases
    for select to app_reader using (true);

drop policy if exists company_roles_read on company_roles;
create policy company_roles_read on company_roles
    for select to app_reader using (true);

drop policy if exists skills_read on skills;
create policy skills_read on skills
    for select to app_reader using (true);

drop policy if exists skill_requirements_read on skill_requirements;
create policy skill_requirements_read on skill_requirements
    for select to app_reader using (true);

drop policy if exists comp_bands_read on comp_bands;
create policy comp_bands_read on comp_bands
    for select to app_reader using (true);

drop policy if exists eligibility_rules_read on eligibility_rules;
create policy eligibility_rules_read on eligibility_rules
    for select to app_reader using (true);

drop policy if exists schema_migrations_read on schema_migrations;
create policy schema_migrations_read on schema_migrations
    for select to app_reader using (true);

comment on policy companies_read on companies is
    'Phase 0 reference data is readable by the API role; writes stay with the owner.';
