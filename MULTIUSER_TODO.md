# Multi-user Resume Tailor — implementation todo

Status: merged to `main` and deployed on 2026-12-09. Production migration is applied and the owner account is claimed; the two-account smoke test remains.
Branch: `main`
Rule: the first person to sign up claims the existing owner data until the owner signs up.

Verification snapshot (2026-12-09):
- `compileall` and API router import checks pass.
- Full pytest suite passes against a real database: **157 passed** on disposable Neon branch `br-plain-bar-bdfekucb` with migration `010` applied.
- That run includes auth, lockout, recovery, invites, cross-user isolation, uploads, tailoring, snapshots and Prep.
- 121 DB-free tests also pass without a database.
- `tsc --noEmit`, `eslint`, and `next build` pass.
- The 4 MB upload limit was verified against the serverless request-body ceiling.

## M1 — Multi-user schema and auth

- [x] Create the implementation branch
- [x] Add migration `010_multiuser.sql`
  - [x] `users` table with handle, display name, code hash, recovery hash, owner flag, lockout fields
  - [x] Unclaimed owner row so existing single-user data has an owner before first signup
  - [x] `auth_invites` table for invite-only signup
  - [x] Add `user_id` to every personal table: profile, resume items, resume skills, JD parses, prep tables
  - [x] Add contact `email` to `applicant_profile`
  - [x] Add `resume_uploads` and `tailored_resumes` tables
  - [x] Per-user RLS policies using `current_setting('app.user_id')`
  - [x] Grants for `app_reader` / `app_writer`
  - [x] Migration applied to a disposable Neon branch and RLS verified with two users
  - [x] Migration applied to production
- [x] Auth backend
  - [x] Replace email/password login with handle + 6-digit code
  - [x] First signup claims the unclaimed owner row and existing data
  - [x] Later signups require a one-time invite code
  - [x] Argon2 hashes for login/recovery codes; never store plaintext
  - [x] Recovery phrase flow and owner reset
  - [x] Login rate limiting / lockout
  - [x] JWT carries user id, handle, display name and owner flag
  - [x] Owner-only invite creation endpoint
- [x] Per-user data access
  - [x] Add `Database.user_connection(user_id)` helper that sets the RLS user context
  - [x] Scope every personal query to the authenticated user
  - [x] Keep companies, skills and research global
  - [x] Add cross-user isolation tests
  - [x] Run the cross-user isolation suite against a database (157-test suite passed)

## M2 — Signup, login and onboarding

- [x] Replace the login page with signup/sign-in
  - [x] Handle + display name + 6-digit code
  - [x] Invite code for non-owner signup
  - [x] Show recovery phrase once after signup
  - [x] Recover account with recovery phrase
- [x] Onboarding gate after first login
- [x] Guided onboarding form
  - [x] Contact details and resume email
  - [x] Academic eligibility details
  - [x] Links: GitHub, LinkedIn, portfolio
  - [x] Education, experience, projects, research, achievements, certifications (embedded master-resume editor)
  - [x] Per-item bullets, metrics, proof links and skills
  - [x] Skill self-assessment L1–L4
  - [x] Resume upload entry inside onboarding
- [x] Account settings and logout
- [x] Owner invite management UI
- [ ] Target cycle, role families and locations inside onboarding (currently edited on `/targets`, not duplicated in onboarding)

## M3 — Resume upload and profile enrichment

- [x] Resume upload endpoint (PDF/DOCX only, 4 MB limit, text extraction)
- [x] Store uploads privately per user in `resume_uploads`
- [x] First upload is marked as the master source automatically
- [x] Parse extracted text into reviewable draft items
  - [x] Deterministic parser
  - [ ] Optional LLM-assisted extraction with explicit consent (not built)
  - [x] Never save parsed claims without user review
- [ ] GitHub public-profile import (not built)
- [x] Upload review UI at `/resume/import/[id]`
- [x] Reviewed-item import into `resume_items`
- [x] Delete uploads without deleting imported master items

## M4 — Tailor v2

- [x] Tailor source selector: master resume or upload for this run
- [x] Searchable company combobox
- [x] Page count selector: 1 or 2
- [x] Optional tailoring prompt (known skill/JD terms only; no model call)
- [x] Two generated copies:
  - [x] Light edit of the chosen source
  - [x] Full rebuild from verified profile/master data
- [x] Both copies respect honesty guardrails; no invented claims
- [x] Save both copies as frozen `tailored_resumes` snapshots
- [x] Saved versions survive master-resume edits
- [x] PDF and DOCX download for each saved copy
- [x] Saved resumes library at `/resumes`
- [x] Delete a saved tailored version
- [x] Reject a copy that still exceeds the requested page budget instead of mislabelling it

## M5 — Help and privacy

- [x] In-app `/help` covering signup, onboarding, master resume, import, company matching, eligibility, JD parsing, tailoring, saved resumes, Prep, exports and privacy
- [x] Explain light edit vs full rebuild and the ATS-template limitation
- [x] Privacy statement: per-user data, shared reference data, no plaintext codes
- [ ] Account deletion and data export (not built; decision still open)

## M6 — Verification and release

- [x] Unit tests for auth hashing, lockout, invite and recovery
- [x] Cross-user isolation tests
- [x] Resume upload parser tests (12 pass, DB-free)
- [x] Tailored-version snapshot/regeneration tests (DB-free)
- [x] Tailor prompt/source helper tests (DB-free)
- [x] `tsc`, `eslint`, `next build` pass
- [x] `pytest` passes for all DB-free tests (121)
- [x] `pytest` full suite against a database (157 passed)
- [x] Apply migration to production
- [x] Merge to `main`, deploy and verify the live auth path
- [x] Owner signup and data claim
- [ ] Two-account production smoke test
