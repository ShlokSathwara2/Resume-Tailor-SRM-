# Backup and restore runbook

The primary backup is Neon's own storage: the production branch keeps a
point-in-time restore window, and a branch is an instant copy-on-write snapshot.
The scripts here are a second, portable copy for drills and migration.

Never commit a backup: the archive contains personal profiles, resume text,
tracker rows and code hashes. `backups/` is git-ignored.

## 1. Neon snapshot (fast path)

1. In the Neon console, open project `shy-glade-46917036`.
2. Create a branch from `production` (for example
   `backup-YYYYMMDD`). A branch includes the current schema and every row.
3. Keep the branch until the change window closes, then delete it.
4. Restore by creating a new branch from the backup branch, or use
   **Restore** / point-in-time restore to the moment before the incident.
5. Point `DATABASE_URL`, `DATABASE_WRITER_URL` and `MIGRATION_DATABASE_URL`
   at the restored branch, redeploy the API, and verify `/api/health`.

Production currently also has the `pre-phase9-backup-20261209` branch. Disposable
verification branches expire automatically; check the console before relying on
one.

## 2. Portable JSON/CSV export (drill path)

Use the **direct owner URL** (`MIGRATION_DATABASE_URL`), not the pooled app URL.

```powershell
api\.venv\Scripts\python.exe scripts\backup_data.py `
  --output backups\resume-tailor-20261209
```

The script exports every public table to CSV plus `manifest.json` with row
counts, byte sizes and SHA-256 checksums. It prints the path and a reminder that
the archive is sensitive.

Verify an archive without writing anything:

```powershell
api\.venv\Scripts\python.exe scripts\verify_restore.py `
  --url "$env:RESTORE_DATABASE_URL" `
  --input backups\resume-tailor-20261209 `
  --checksums
```

## 3. Restore drill (disposable branch only)

1. Create a fresh Neon branch with the current schema.
2. Copy its direct connection string into `RESTORE_DATABASE_URL`.
3. Run the restore. `--yes` is mandatory and the target must be disposable:

```powershell
api\.venv\Scripts\python.exe scripts\restore_data.py `
  --url "$env:RESTORE_DATABASE_URL" `
  --input backups\resume-tailor-20261209 `
  --yes
```

4. Run `verify_restore.py` against the same branch.
5. Open the app against the branch (or spot-check with SQL) and confirm:
   - login works for the owner,
   - the master resume and saved tailored copies exist,
   - an upload's original file downloads,
   - tracker applications and events are present.
6. Delete the drill branch.

If the table counts or checksums fail, do not promote the restore. Keep the
failed branch for inspection and repeat from a known Neon snapshot.

## 4. What is not covered

- No automatic nightly export is scheduled in this repo. Add a GitHub Action or
  Neon scheduled job before relying on the portable copy for RPO.
- The scripts do not encrypt the archive. Use an encrypted disk or an encrypted
  object-storage bucket.
- Neon's own retention window is the real recovery-point limit; the portable
  export only proves that a restore procedure works.
