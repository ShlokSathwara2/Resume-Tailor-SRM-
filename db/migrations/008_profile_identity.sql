-- Phase 7 resume identity.
-- Contact details used when exporting tailored resumes. Nullable so existing
-- installs keep working; the renderer refuses to build until a full name exists.

alter table applicant_profile
    add column full_name text,
    add column phone text,
    add column location text,
    add column github_url text,
    add column linkedin_url text,
    add column portfolio_url text;

comment on column applicant_profile.full_name is
    'Name printed on exported resumes and used in the download filename.';
comment on column applicant_profile.phone is
    'Optional phone number printed on exported resumes.';
comment on column applicant_profile.location is
    'Optional city/country printed on exported resumes.';
comment on column applicant_profile.github_url is
    'Optional GitHub profile URL printed on exported resumes.';
comment on column applicant_profile.linkedin_url is
    'Optional LinkedIn profile URL printed on exported resumes.';
comment on column applicant_profile.portfolio_url is
    'Optional portfolio URL printed on exported resumes.';
