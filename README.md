# Resume Tailor — SRMIST KTR CSE

Phase 0 of the placement-prep workspace: a private, single-user company
intelligence list built from the SRMIST placement data for all batches.

- **Frontend:** Next.js 16 App Router on Vercel
- **API:** FastAPI on Render
- **Database:** Lakebase Postgres on Neon

The API is the only database client. It runs as the read-only `app_reader`
role; migrations and seeding use the owner/direct connection. The browser never
sees a database credential.

## What is in Phase 0

- Email/password login with an argon2id hash + HS256 JWT in an `httpOnly` cookie
- Protected app shell, logout, and expired-session handling
- Company list with search, segment/tier/batch filters, pagination, and a
  CSE-only toggle
- All batches are retained. Batch is informational and never a recency cutoff.
- 611 companies, 1,048 roles, 925 CSE-relevant roles; CSE-only view = 558
  companies
- Neon logo, crystalized-ball backdrop, and the Uiverse animated CTA on login

## Local development

### Database and API

```powershell
docker compose up -d
cd api
.venv\Scripts\python.exe -m app.db_setup all
.venv\Scripts\python.exe run.py
```

The API reads `api/.env`. For a local Docker database:

```dotenv
DATABASE_URL=postgresql://app_reader:...@127.0.0.1:5433/resume_tailor
MIGRATION_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/resume_tailor
```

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

- `DATABASE_URL` — pooled application URL (owner by default)
- `DATABASE_URL_UNPOOLED` — direct URL for migrations, dumps, and DDL

The API must not run as the owner. Sync the Neon URLs into `api/.env` and
rewrite the runtime URL to the read-only role:

```powershell
api\.venv\Scripts\python.exe scripts\sync-neon-env.py --rotate-reader-password
cd api
.venv\Scripts\python.exe -m app.db_setup all
```

`sync-neon-env.py` preserves the other values in `api/.env`, writes the
pooled `app_reader` URL to `DATABASE_URL`, the direct owner URL to
`MIGRATION_DATABASE_URL`, and creates a strong `APP_READER_PASSWORD` once.
`app.db_setup` creates the role and applies `001_schema` + `002_rls`, then
seeds the reference data.

Use pooled connections for the FastAPI pool on Render; use the direct URL only
for migrations. The `api/.env` file and the root `.env.local` are gitignored.

### Free-plan scale-to-zero

The Neon organization is on the Free plan. The project itself is not paused,
but the Postgres compute suspends after the Free-plan idle timeout and resumes
on the next query. Free cannot disable that timeout. If the deployment must
never cold-start, upgrade to Launch (disable suspension) or add an external
keep-alive that pings the API health endpoint more often than the idle timeout.

## Render API settings

Create a Blueprint from `render.yaml` or a Web Service with:

| Setting | Value |
| --- | --- |
| Runtime | Python |
| Root directory | `api` |
| Build command | `pip install --upgrade pip && pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/api/health` |
| Python version | `3.11.9` |

Set these environment variables in Render (copy the secret values from
`api/.env`; do not commit them):

| Key | Value |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | pooled Neon `app_reader` URL |
| `APP_EMAIL` | the single login email |
| `APP_PASSWORD_HASH` | the argon2id hash |
| `AUTH_SECRET` | a fresh random 48+ character secret |
| `ALLOWED_ORIGINS` | your Vercel origin, e.g. `https://your-app.vercel.app` |
| `ACCESS_TOKEN_TTL_SECONDS` | `604800` |

`MIGRATION_DATABASE_URL` and `APP_READER_PASSWORD` are not needed at API
runtime; migrations are run from a trusted machine. Do not add the owner URL
to the Render service unless you deliberately need migration access there.

## Vercel web settings

Import the same GitHub repository and set the **Root Directory** to `web`.

| Setting | Value |
| --- | --- |
| Framework preset | Next.js |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | default |
| Environment variable | `API_URL=https://<your-render-service>.onrender.com` |

After Vercel assigns the production domain, put that exact origin (scheme +
host, no trailing slash) in Render's `ALLOWED_ORIGINS`. If you add a custom
domain, add it there too.

## Deploy order

1. Apply Neon migrations/seed and confirm `app_reader` works.
2. Deploy the Render API with the pooled `app_reader` URL and health check.
3. Deploy the Vercel web app with `API_URL` pointing at Render.
4. Add the Vercel origin to `ALLOWED_ORIGINS` and redeploy the API.
5. Sign in and verify the company list, search, filters, CSE toggle, and logout.

## Security notes

- `app_reader` has `SELECT` only; RLS policies are enabled on all Phase 0
  tables, and a write attempt returns `InsufficientPrivilege`.
- Login uses a constant-time email comparison, an always-run password hash
  check, and a generic 401 response.
- JWT cookies are `httpOnly`, `SameSite=Lax`, and `Secure` in production.
- Secrets live only in local gitignored env files and the Render/Vercel
  dashboards.
- The Uiverse animated button credit and MIT license text are preserved in
  `web/src/components/animated-button.css`.
