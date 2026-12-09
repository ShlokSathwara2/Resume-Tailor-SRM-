# Resume Tailor — SRMIST KTR CSE

A private multi-user workspace for placement prep and resume tailoring. Phase
0 is the company-intelligence list; Phase 1 adds the master resume and proof
bank; Phase 2 adds the company dossier and read-only Prep v0 view; Phase 3 adds
eligibility verdicts and explainable target-cycle priority lists; Phase 4 adds
deterministic live-JD parsing and a read-only JD-vs-profile comparison; Phase 5
adds the `/tailor` relevance preview — a read-only selection layer over the
master resume; Phase 6 adds the guardrailed rewrite engine and the side-by-side
rewrite drawer; Phase 7 adds the one-column ATS-safe PDF/DOCX export, resume
identity fields, and automated ATS/link checks; Phase 8 adds the full Prep
workbench; Phase 9 adds handle + code accounts, invite-only signup, per-user
row-level security, reviewed PDF/DOCX resume import, generated light + rebuild
snapshots with a saved-resume library, and an expanded onboarding flow.

- **Web:** Next.js 16 App Router
- **API:** FastAPI
- **Database:** Lakebase Postgres on Neon
- **Deployment:** Vercel Services — `web` is public, `resume-tailor-api` is
  reachable only through the service binding

Live: <https://resume-tailor-srm.vercel.app>

The API is the only database client. It uses two least-privilege roles:

| Role | Access |
| --- | --- |
| `app_reader` | `SELECT` only; RLS limits rows to the authenticated user |
| `app_writer` | `SELECT` and CRUD on user-owned rows; RLS limits writes to the authenticated user; reference data stays read-only |
| owner / direct | Migrations and seeding only, never API runtime |

The browser never sees a database credential. Mutating a non-resume table as
`app_writer` returns `InsufficientPrivilege`.

## What is in Phase 0

- Handle + 6-digit code login with an Argon2 hash + HS256 JWT in an `httpOnly` cookie
- First signup claims the existing owner workspace; later signups need a one-time invite
- One-time recovery code with rotation on use; five failed attempts lock the account for 15 minutes
- Protected app shell, logout, and expired-session handling
- Company list with search, segment/tier/batch filters, pagination, and a
  CSE-only toggle
- All batches are retained. Batch is informational and never a recency cutoff.
- 611 companies, 1,048 roles, 925 CSE-relevant roles; CSE-only view = 558
  companies
- Neon logo, crystalized-ball backdrop, and the Uiverse animated CTA on login

## What is in Phase 1

- Master-resume items: education, experience, projects, research, achievements,
  and certifications
- Per item: tags, summary, bullets, proof link, metric, measurement method,
  metric proof link, and self-assessed skills at L1–L4
- A metric with no `metric_how_measured` is saved but flagged in the API and on
  the item card with a visible warning
- A seeded proof bank with 20 items and 71 skill links covering SRMIST, Linde,
  Aaruush, SurplusShare, Shopwise, Lecturn, LearnPath, Threshold, CineMatch,
  the ICICCS intrusion-detection paper, certifications and achievements
- A 57-skill catalog across 10 labelled categories. The grouped master-skills
  section is derived from per-item levels; it is not a second editable list.
- Server-computed completeness checklists for Product/SDE, BFSI/GCC, Consulting,
  IT Services, Data/AI and Cybersecurity. Core/Semiconductor is parked and
  shipped inactive.
- Add/edit/delete works through `/resume`; writes use the separate writer pool.

## What is in Phase 2

- Company dossiers at `/companies/[id]`: segment, tier, batches, roles, package
  bands, published eligibility rule, aliases and process notes
- Tier-1 process research for Amazon, Google, Microsoft, Samsung PRISM and
  Twilio, with source type, confidence and verification date on every line
- JD skill requirements with target level, your level from the Phase 1 proof
  bank, gap, category, rubric and resources
- Weighted readiness against the verified company matrix; an unknown matrix
  stays `Unknown`
- Resume keywords collected from the verified requirement set
- Read-only Prep v0 inside the dossier: skill table plus per-level resources
- Unknown package bands, cutoffs, process notes and skill matrices render as
  `Unknown`, never as guessed values

## What is in Phase 3

- A single editable academic profile: 10th %, 12th %, CGPA, active backlogs,
  exact graduation date and branch, stored in `applicant_profile`
- Eligibility verdicts per company: `Eligible`, `Borderline`, `Not eligible` or
  `Unknown`, with the exact published rule, source, comparison checks and reason
- `either_or` rules are handled as alternative paths; every known required field
  must pass for an `AND` rule
- A borderline window of 5 percentage points or 0.5 CGPA makes near misses
  visible rather than flattening them into a hard reject
- Dossier verdicts at `/companies/[id]` and two Top-20 target lists at `/targets`
- Priority score = 100 × comp band × role fit × recurrence × eligibility × prep
  factor; every factor is visible on the target card
- Package midpoints are used and outliers are capped at 50 LPA or
  ₹2,00,000/month so one odd number cannot dominate
- Recurrence rewards every batch seen in the dataset and never removes an older
  role. Not-eligible targets are excluded; unknown eligibility stays visible.
- The graduation date sets the cycles: 2027 interns and 2028 FTE for a June 2028
  graduation

## What is in Phase 4

- `/jd` accepts pasted JD text or a public http(s) job-posting URL
- A deterministic parser extracts required, preferred and mentioned skills;
  tools; seniority; intern vs FTE; location; work mode; and eligibility lines
- Precedence is live JD required → live JD preferred → live JD mentioned →
  company override → archetype → default. Every merged requirement shows its
  source, target level, your level, gap and status.
- The “JD says” and “profile says” panels compare the posting with the saved
  academic profile. The comparison is read-only; the master resume is never
  edited, overwritten or deleted.
- Missing company values, cutoffs and eligibility fields stay `Unknown`. The app
  does not infer them.
- Unparseable or generic pages fail loudly with a `422` instead of guessing.
  Ten real portal JDs are checked as fixtures on every test run.
- `jd_parses` stores the raw text and parsed JSON as immutable evidence for the
  future tailoring phase. `app_writer` can insert and read, but cannot update or
  delete.
- URL fetching rejects non-http(s) schemes, credentials in the URL, and
  private/reserved network addresses.

## What is in Phase 5

- `/tailor` scores every master-resume item against the merged requirement set
  (live JD → company override → archetype) for a chosen company.
- The scoring is deterministic: requirement overlap weighted by precedence
  source, JD keyword mirrors, proof quality (metric + how measured + link) and
  the education anchor. No LLM or embedding calls.
- The engine proposes a keep/drop selection and order under the page budget
  (1 page = 38 lines, 2 pages = 74 lines). Interns are projects-first; FTE is
  experience-first.
- The workbench shows requirement chips with source labels, relevance scores,
  reasons, matched requirements, keyword hits, estimated lines and an
  over-budget warning. You can override keep/drop and reorder items.
- Two tailoring modes (create a tailored copy / hide unneeded items) are local
  UI state only for now.
- `/tailor` is a preview. It never writes to `resume_items` and never mutates
  `jd_parses`; no persistence exists for the selection yet.
- Phase 5 makes no provider calls. The configured provider keys are first used
  by the Phase 6 rewrite engine.

## What is in Phase 6

- `POST /api/rewrite` returns per-bullet rewrite suggestions for one
  master-resume item in a chosen company/JD context. It is read-only: no row in
  `resume_items` or `jd_parses` is touched, and there is no rewrite table.
- The formula is chosen by archetype: Amazon-style (action + technology +
  measurable outcome) for product/SDE, services, semiconductor and security
  roles; Google X-Y-Z for data/AI, consulting and BFSI/GCC roles.
- The deterministic rules engine normalizes the leading verb to one tense,
  expands acronyms once, and mirrors JD terms only when the item already claims
  them. It never invents a metric; a missing metric is reported, not filled.
- When `GEMINI_API_KEY` (or, if absent, `GROQ_API_KEY`) is configured, the
  provider polishes the bullet first. The same guardrails validate provider
  output. Provider failures fall back to the rules engine.
- Honesty guardrails block and flag any proposal that adds a number, tool,
  skill or named entity the item does not already claim. A blocked proposal
  keeps the original bullet and returns the flagged draft plus reasons. Emails
  and phone numbers are redacted before any provider call.
- `/tailor` opens a side-by-side drawer per item: original vs suggested, inline
  editing, change/keyword/acronym chips, blocked-claim reasons, and a local
  lock. Locking is preview-only and nothing is applied automatically.
- No rewrite is persisted yet. Edited and locked drafts live in the open drawer
  for the current view.

## What is in Phase 7

- `POST /api/render/tailored` builds a one-column, ATS-safe PDF (ReportLab) and
  DOCX (python-docx) from the selected, ordered items plus locked rewrites. It
  is read-only: no selection, rewrite, profile or JD row is written.
- Standard sections in fixed order: Education, Experience, Projects, Research,
  Achievements, Certifications, Skills. No tables, text boxes, icons or images;
  dates use one `Mon YYYY` format, and skills are ordered by JD relevance from
  skills already claimed by the selected items.
- Contact details live in the body, never in a header or footer. Full name,
  phone, location and GitHub/LinkedIn/portfolio links are editable at
  `/resume#identity` (migration `008_profile_identity`). The filename is built
  from the full name, e.g. `FirstName-LastName-Resume.pdf`.
- The exported PDF is checked automatically: page budget, selectable text,
  heading and item order after extraction, contact body-only, single-column
  structure, date format and filename.
- Every profile/item link is checked as a PDF annotation and resolved over the
  network. 401/403/405/429 responses count as reachable; 404/410, 5xx, DNS and
  timeout failures do not. Link checks use the same public-host/SSRF guard as
  JD fetching.
- Locked rewrites are re-validated with the Phase 6 honesty guardrails on the
  server before rendering. A new number, tool, skill or entity rejects the
  build; the client cannot bypass this.
- The `/tailor` export drawer shows each ATS check, per-link status, page count,
  layout and PDF/DOCX download buttons. New API dependencies:
  `reportlab`, `python-docx` and `pypdf`.
- Uploaded-resume import parsing is deferred (the roadmap's cut line); identity
  and master-resume items are entered through the existing forms.

## What is in Phase 8

- `/prep` is the cross-company Prep workbench with five tabs: Overview, Weekly
  plan, Gaps, Mocks and Stories. Company dossiers link into the same workbench
  with the company preselected.
- Tracked skill progress is stored per skill at L1–L4 (migration
  `009_prep`). The effective level is `max(resume-derived level, tracked level)`;
  the UI and API expose the resume level, tracked level, effective level and
  source separately. Readiness and the company gap view use the effective level.
- The weekly plan generator is deterministic. It accepts a Monday week start,
  hours available, target companies and a focus (`auto`, `product`,
  `consulting` or `balanced`). Blocks cover DSA, SQL, core CS, projects,
  aptitude, mocks and behavioural prep, with optional MLOps and a named company
  block. Product weeks weight DSA; consulting weeks weight SQL and
  communication.
- Regenerating a week replaces only generated `todo` blocks. Completed/skipped
  generated blocks and manual blocks survive. Editing any block makes it manual
  so a later regeneration cannot overwrite it.
- The mock log records date, company, stage, platform, duration, outcome and
  notes. The story bank stores STAR stories with tags, an optional company and
  value, and a required master-resume bullet whenever a resume item is linked.
- Company pages add resume evidence, proof-of-work lead items and a
  behavioural/values section linked to the story bank.
- "Sync" with DSA/system-design/MLOps tracks is tag-based and manual: the app
  has no external integration with those tracks. The plan copy says
  "track-aware", not synced.

## Local development

### Database and API

```powershell
docker compose up -d
cd api
.venv\Scripts\python.exe -m app.db_setup all
.venv\Scripts\python.exe run.py
```

For the local Docker database, `api/.env` should contain:

```dotenv
DATABASE_URL=postgresql://app_reader:app_reader_dev@127.0.0.1:5433/resume_tailor
DATABASE_WRITER_URL=postgresql://app_writer:app_writer_dev@127.0.0.1:5433/resume_tailor
MIGRATION_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/resume_tailor
APP_READER_PASSWORD=app_reader_dev
APP_WRITER_PASSWORD=app_writer_dev
```

`app.db_setup all` creates both runtime roles when they do not exist, applies
`db/migrations/*.sql`, and seeds `db/seed/*.json`. It is safe to rerun; reference
rows upsert and seeded resume rows are not duplicated.

If `DATABASE_WRITER_URL` is missing, the app still boots read-only and resume
writes return `503` with a clear message.

### Web

```powershell
cd web
npm install
npm run dev
```

`web/.env.local` contains the server-only `API_URL`:

```dotenv
API_URL=http://127.0.0.1:8000
```

Never use a `NEXT_PUBLIC_` prefix for the API URL or database values.

### Checks

```powershell
cd api
.venv\Scripts\python.exe -m pytest

cd ..\web
npm run lint
npm run build
```

The API suite includes proof-bank CRUD, validation, warning behavior, readiness
shape, eligibility edge cases, priority-factor math, JD parser fixtures, merge
precedence, SSRF guards, direct database-role checks, rewrite guardrails,
render/ATS checks and the deterministic Prep planner. The role tests need the
local `app_reader` and `app_writer` roles; the parser, rewrite, render and
planner tests do not.

## Neon Postgres

The linked project is Neon project `Resume Tailor` in the
`org-solitary-dream-15459772` organization. The CLI context is pinned in
`.neon` (gitignored).

```powershell
neon login
neon status
neon deploy
```

`neon deploy` applies `neon.ts` and pulls the branch variables into the
repo-root `.env.local`:

- `DATABASE_URL` — pooled owner URL
- `DATABASE_URL_UNPOOLED` — direct URL for migrations, dumps, and DDL

The API must not run as the owner. Sync the Neon URLs into `api/.env` and
rewrite both runtime URLs to the least-privilege roles:

```powershell
api\.venv\Scripts\python.exe scripts\sync-neon-env.py --rotate-reader-password
cd api
.venv\Scripts\python.exe -m app.db_setup all
```

`sync-neon-env.py` preserves the other values in `api/.env`, writes the pooled
`app_reader` URL to `DATABASE_URL`, the pooled `app_writer` URL to
`DATABASE_WRITER_URL`, the direct owner URL to `MIGRATION_DATABASE_URL`, and
generates `APP_READER_PASSWORD` / `APP_WRITER_PASSWORD` when needed. Use
`--rotate-writer-password` to rotate only the writer credential.

Use pooled connections for both FastAPI pools. Use the direct URL only for
migrations. The `api/.env` file and root `.env.local` are gitignored.

### Free-plan scale-to-zero

The Neon organization is on the Free plan. The project itself is not paused,
but the Postgres compute suspends after the Free-plan idle timeout and resumes
on the next query. Free cannot disable that timeout. If the deployment must
never cold-start, upgrade to Launch (disable suspension) or add an external
keep-alive that pings the API health endpoint more often than the idle timeout.

## Vercel Services deployment

`vercel.json` defines two services:

| Service | Root | Exposure |
| --- | --- | --- |
| `web` | `web` | Public; receives every route |
| `resume-tailor-api` | `api` | Private; only the `web` service binding can reach it |

The web service gets `API_URL` from the `resume-tailor-api` service binding at
function runtime. Do **not** set `API_URL` manually in Vercel.

Set these environment variables in the Vercel project for **Production**:

| Key | Value |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | pooled Neon `app_reader` URL |
| `DATABASE_WRITER_URL` | pooled Neon `app_writer` URL |
| `AUTH_SECRET` | a fresh random 48+ character secret |
| `OWNER_SETUP_CODE` | optional second secret for the first-owner claim |
| `INVITE_TTL_HOURS` | optional invite lifetime; defaults to 7 days |
| `ALLOWED_ORIGINS` | `https://resume-tailor-srm.vercel.app` |
| `ACCESS_TOKEN_TTL_SECONDS` | `604800` |
| `GEMINI_API_KEY` | optional; enables Gemini rewrite polish |
| `GROQ_API_KEY` | optional; used when Gemini is not configured |
| `GEMINI_MODEL` | optional; defaults to `gemini-2.5-flash` |
| `GROQ_MODEL` | optional; defaults to `llama-3.3-70b-versatile` |
| `REWRITE_TIMEOUT_SECONDS` | optional; defaults to `30` |

`MIGRATION_DATABASE_URL`, `APP_READER_PASSWORD` and `APP_WRITER_PASSWORD` are
not needed at API runtime. Run migrations from a trusted machine.

Deployment is connected to the GitHub repository. Pushing `main` triggers a
Vercel build. Apply Neon migrations before deploying code that expects them.

Verify the API stays private after deployment:

```powershell
Invoke-WebRequest https://resume-tailor-srm.vercel.app/api/health
Invoke-WebRequest https://resume-tailor-srm.vercel.app/openapi.json
```

Both should return `404` from the public web service.

## Render fallback

`render.yaml` is kept as a fallback API host. Set the same runtime variables,
including `DATABASE_WRITER_URL`, and point `web`'s server-only `API_URL` at the
Render service. The public Render API should also be restricted or protected by
the Vercel origin CORS allowlist. Vercel Services remains the primary target.

## Security notes

- `app_reader` has `SELECT` only. `app_writer` can only mutate `resume_*` and
  `prep_*` tables, insert `jd_parses`, and update the single
  `applicant_profile` row. RLS is enabled on all runtime tables.
- Login uses a handle lookup, an always-run Argon2 check and a generic `401` response. Recovery codes and invite codes are stored only as hashes.
- JWT cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- Resume writes fail with `503` when `DATABASE_WRITER_URL` is not configured,
  rather than silently falling back to the owner or reader pool.
- Secrets live only in local gitignored env files and hosting dashboards.
- The Uiverse animated button credit and MIT license text are preserved in
  `web/src/components/animated-button.css`.
