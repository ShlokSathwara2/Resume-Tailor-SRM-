# Evaluation report

Last run: 2026-12-09

## Golden set

`api/tests/fixtures/jds/` holds ten real job descriptions spanning product SDE,
IT services, data/AI, consulting, BFSI and core engineering roles. On every test
run, `api/tests/test_jd_parser.py` asserts:

- the same text parses identically twice (determinism),
- title, employment type, seniority, location, work mode and confidence match,
- required, preferred and merely mentioned skills match the expected IDs,
- tools, eligibility lines and parsed thresholds match.

Result: **10/10 fixtures passed**.

## Guardrails

The suite also covers:

- rewriter output cannot introduce numbers, skills, tools or named entities
  that the source item does not prove,
- unsupported metrics stay flagged,
- ATS and link checks run on rendered PDF/DOCX output,
- eligibility never treats a missing rule as a pass,
- resume import never invents items and parser failures are loud,
- snapshots stay frozen when the master resume changes,
- per-user RLS and least-privilege database roles.

Result: **157/157 tests passed** against a disposable Neon branch with migration
`011_account_and_tracker.sql` applied. The same suite is DB-free-capable: tests
that need a database read `TEST_DATABASE_URL` and `TEST_WRITER_DATABASE_URL`.

## Reproduce

```powershell
# DB-free modules
api\.venv\Scripts\python.exe -m pytest -q `
  api\tests\test_identity.py api\tests\test_eligibility.py `
  api\tests\test_jd_merge.py api\tests\test_jd_parser.py `
  api\tests\test_prep_plan.py api\tests\test_priority.py `
  api\tests\test_relevance.py api\tests\test_render.py `
  api\tests\test_resume_importer.py api\tests\test_rewrite.py `
  api\tests\test_snapshots.py api\tests\test_tailor_helpers.py

# Full suite against a disposable Neon branch
$env:TEST_DATABASE_URL = "<pooled app_reader URL>"
$env:TEST_WRITER_DATABASE_URL = "<pooled app_writer URL>"
api\.venv\Scripts\python.exe -m pytest -q api\tests
```

## Known limits

- Golden fixtures cover parsing, not semantic quality of every possible JD.
- The rewrite guardrail is rule-based; it blocks new claims but cannot judge
  whether an existing claim is a good fit for a role.
- There is no LLM-based evaluation of generated resumes, by design.
