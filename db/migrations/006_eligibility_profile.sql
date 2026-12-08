-- Phase 3 eligibility inputs.
-- Single-user app: one applicant profile row, editable through the API.

create table applicant_profile (
    id smallint primary key check (id = 1),
    tenth_percent numeric(5, 2),
    twelfth_percent numeric(5, 2),
    cgpa numeric(4, 2),
    active_backlogs smallint,
    graduation_date date,
    branch text,
    updated_at timestamptz not null default now()
);

insert into applicant_profile
    (id, tenth_percent, twelfth_percent, cgpa, active_backlogs,
     graduation_date, branch)
values
    (1, null, null, 9.44, null, '2028-06-01', 'CSE')
on conflict (id) do nothing;

alter table applicant_profile enable row level security;

grant select on applicant_profile to app_reader;
grant select, insert, update on applicant_profile to app_writer;

drop policy if exists applicant_profile_reader_read on applicant_profile;
create policy applicant_profile_reader_read
    on applicant_profile
    for select to app_reader using (true);

drop policy if exists applicant_profile_writer_read on applicant_profile;
create policy applicant_profile_writer_read
    on applicant_profile
    for select to app_writer using (true);

drop policy if exists applicant_profile_writer_insert on applicant_profile;
create policy applicant_profile_writer_insert
    on applicant_profile
    for insert to app_writer with check (true);

drop policy if exists applicant_profile_writer_update on applicant_profile;
create policy applicant_profile_writer_update
    on applicant_profile
    for update to app_writer using (true) with check (true);

comment on table applicant_profile is
    'Single-user academic profile used by the eligibility and priority engine.';
