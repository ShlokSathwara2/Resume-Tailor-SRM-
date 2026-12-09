# Multi-user setup and operation

Status: **deployed to production on 2026-12-09**. Migration `010_multiuser.sql` is applied to the production Neon branch, and `main` is live on Vercel. The owner account is still unclaimed.

> **Claim the owner account now.** The first signup claims the existing profile, master resume and Prep data. Until the owner signs up, anyone who reaches `/signup` can claim that row. Sign up at <https://resume-tailor-srm.vercel.app/signup> before sharing the link, and save the recovery code shown once.

## Before deploying

1. Apply `db/migrations/010_multiuser.sql` to the production database with the owner/migration connection string.
2. Deploy the API and web app together. The API must never run against the old schema.
3. Set `OWNER_SETUP_CODE` in the API environment if you want a second secret protecting the first-owner claim. It is optional. If omitted, the first signup claims the existing single-user data.
4. Sign up the owner account **before** sharing any invite. The owner row owns the existing profile, master resume, JD parses, Prep progress, tasks, mocks and stories.
5. Confirm the API host accepts multipart uploads up to 4 MB. The web server action limit is set to 5 MB in `web/next.config.ts` to leave room for multipart overhead and stay under serverless request-body limits.

## First signup

- The first signup claims the fixed owner row and all existing data in place. No data is copied.
- Choose a handle (3–32 lowercase letters, numbers, `_` or `-`), a display name and a 6-digit code.
- Save the shown recovery code. It is shown once and only its Argon2 hash is stored.

## Invites

- After the owner signs in, create one-time invite codes at `/account`. Each code expires after `INVITE_TTL_HOURS` (default 7 days) and can be used once.
- Friends sign up with their own handle, display name, 6-digit code and invite code. They start with an empty private workspace; company, skill and process reference data is shared.
- Invite codes are stored as SHA-256 hashes.

## Login, lockout and recovery

- Login is handle + 6-digit code. Email is not required for login.
- Five failed login or recovery attempts lock the account for 15 minutes.
- Missing handles run the same Argon2 work as real handles so the API does not leak which handles exist.
- Recovery uses the 12-character recovery code. A successful recovery rotates both the login code and the recovery code; the new recovery code is shown once.

## Resume import and tailoring

- Upload a text-based PDF or DOCX up to 4 MB. The API extracts selectable text and runs a deterministic parser; it does not call an LLM. Scanned/image-only PDFs are rejected.
- The original file is not stored. The extracted text and parsed draft are private rows in `resume_uploads`; reviewed items are copied into `resume_items`.
- The first upload is marked as the master source automatically. Later uploads stay available as light-edit sources.
- Every tailoring run writes two frozen JSON snapshots to `tailored_resumes`: a light edit of the chosen source and a full rebuild ranked from verified master items. Downloads regenerate PDF and DOCX from the snapshot, so later master-resume edits cannot change an old copy.
- The optional prompt only matches known skill and JD terms for ranking. It is stored with the run and is not sent to a model.
- A copy that still exceeds the selected 1- or 2-page budget at the compact ATS layout is rejected instead of being saved with a false page count.

## Privacy model

- Every personal table has `user_id` and PostgreSQL row-level security keyed to `current_setting('app.user_id')`.
- The API uses `Database.user_connection(user_id)` so every read/write transaction carries the authenticated user context.
- `app_reader` cannot read `users` or `auth_invites`.
- `app_reader` and `app_writer` cannot see another user's profile, resume items, uploaded resume text, tailored snapshots, JD parses or Prep rows.
- Company, skill, eligibility and process reference data remains global.
- Render uses `applicant_profile.email` only. No legacy `APP_EMAIL` fallback remains, so the owner's email cannot leak into a friend's export.

## Verified

```text
api:  compileall + router import checks pass
api:  157-test pytest suite passes against disposable Neon branch br-plain-bar-bdfekucb
      with migration 010 applied (auth, isolation, uploads, tailoring, Prep)
api:  121 DB-free pytest tests also pass without a database
web:  tsc --noEmit, eslint, next build pass
```

The disposable branch test run covers cross-user isolation, auth lockout/recovery,
invite signup, resume upload/import, light/rebuild generation and PDF/DOCX
regeneration. RLS was also verified manually on `br-misty-hall-bdgbggrt`.

## Not built yet

- Account deletion and data export.
- GitHub public-profile import.
- Optional LLM-assisted extraction; the parser is deterministic only.
- Original PDF/DOCX layout preservation; both tailored copies use the app's single-column ATS template.
- Target cycle/role/location editing inside onboarding; those controls remain on `/targets`.

## Release checklist

- [x] Apply migration `010` to production.
- [x] Deploy API and web together.
- [x] Verify production RLS: owner context sees 20 resume items and 1 profile; another user context and the unscoped reader see zero; `app_reader` cannot read `users`.
- [x] Verify the live login server action reaches the API and returns `Invalid handle or code.` for an unknown handle.
- [x] Verify `/help`, `/resume`, `/account` and `/onboarding` redirect to login without a session.
- [ ] Sign up the owner and confirm existing data is claimed.
- [ ] Generate an invite, sign up a second account and confirm isolation in profile, master resume, uploads, saved resumes, JD parses and Prep.
- [ ] Upload and review a PDF and a DOCX with the second account.
- [ ] Generate a light edit and a rebuild, download both formats, then edit the master resume and re-download to confirm the saved copies are unchanged.
- [ ] Delete a saved copy and an upload; confirm the master resume and other user's data are unaffected.
- [ ] Expire the disposable Neon branches `br-misty-hall-bdgbggrt` and `br-plain-bar-bdfekucb`; keep `pre-phase9-backup-20261209` until the smoke test passes.
