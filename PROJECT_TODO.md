# Remaining project work

Status: implementation complete and deployed on 2026-12-09. Signup stays
invite-only. Production migration `011_account_and_tracker.sql` is applied.

## 1. Account privacy controls

- [x] Data export endpoint and download
- [x] Account deletion for invited members
- [x] Deletion confirmation UI
- [x] Privacy/help copy update

## 2. Application tracker + calendar (roadmap Phase 9)

- [x] Migration: applications and application_events
- [x] API: list/create/update/delete applications
- [x] API: list/create/update/delete events
- [x] Web tracker page and navigation
- [x] Calendar view

## 3. Onboarding targets

- [x] Confirm which target inputs are editable in onboarding
- [x] Add any missing target controls

Onboarding already collects every profile input that `/targets` uses; no extra
target controls were needed.

## 4. Imports and extraction

- [x] GitHub public-profile import
- [x] Optional LLM-assisted extraction with consent
- [x] Review-only draft flow preserved

The importer reads public repository metadata only, and the AI re-check is
opt-in, review-only and reports "unavailable" when no provider key is set.

## 5. Export layout

- [x] Assess original PDF/DOCX layout preservation
- [x] Implement the supported path and label limits honestly

The exact uploaded PDF/DOCX is now stored and downloadable from the review
screen. Generated light/rebuild copies still use the ATS template and say so in
`/help`; arbitrary-layout conversion remains unbuilt.

## 6. Phase 10 hardening

- [x] Golden-set evaluation report (`EVALUATION.md`, 10/10 fixtures)
- [x] Backup/restore scripts and documented drill (`BACKUP_RESTORE.md`)
- [x] Security headers and per-process request rate limiting
- [x] Full test run (157/157 on a disposable Neon branch)
- [x] Production migration `011_account_and_tracker.sql`
- [x] Push `main`; Vercel deployment triggered

## 7. Verification and export

- [x] PDF/DOCX upload, original download, light edit and rebuild code paths
- [x] Backup -> restore -> verify drill on a disposable Neon branch
- [x] Create a clean project export archive
      (`exports/resume-tailor-20261209.zip`, git-ignored)
- [x] Two-account isolation smoke test on production: two temporary accounts
      saw only their own tracker rows, cross-tenant inserts were blocked, shared
      companies were readable, and both accounts were removed afterward.
- [x] Owner resume imported: PDF stored as the master upload, four missing
      projects added, identity fields filled and onboarding completed.
- [x] Git history scrubbed: the original seed resume content was replaced with
      the current scrubbed sample in every commit, old objects were pruned, and
      `main` plus `phase-9-multiuser` were force-pushed. GitHub caches, forks or
      already-cloned copies may still retain old commit SHAs until GitHub Support
      purges them.

## Future option: public signup

Not implemented. The app stays invite-only. To open registration later:

1. Add an `ALLOW_PUBLIC_SIGNUP` setting (default false).
2. Skip the invite check only when that setting is true.
3. Add per-IP signup rate limiting and abuse protection. The API now has
   per-process burst limits; public signup still needs a durable shared limiter.
4. Require users to confirm they saved the recovery code.
5. Keep account deletion and data export available.
6. Update the signup page copy and `/help`.
7. Test with a second account before announcing it publicly.
