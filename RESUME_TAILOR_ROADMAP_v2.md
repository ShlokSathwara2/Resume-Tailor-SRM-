# Resume Tailor + Placement Prep — Roadmap v2

**Owner:** Shlok · **Scope:** personal use, SRMIST Kattankulathur CSE placements and internships · **Status:** replaces the v1 roadmap
**Stack (updated 2026-12-07):** Next.js (Vercel) + FastAPI (Render) + **Neon Postgres + pgvector** + Gemini/Groq · single-user auth in FastAPI

> **One-line goal:** upload your resume → pick a company (or paste its live job posting) → get a resume rewritten for that company's screening style, plus a **Prep tab** that says what to learn for that company, how deep, and from where.

---

## 0. What changed from v1

| Area | v1 | v2 |
| --- | --- | --- |
| Target | Generic job applications | The companies that actually recruit at SRM KTR (2024–2027 portal data) |
| Company knowledge | None | Company/role/segment database + JD skill matrices + eligibility + package bands |
| Tailoring input | Pasted JD only | **Stored company profile + live job posting** (both) |
| Overqualification flagging | Core feature (Phase 3) | **Dropped as a headline feature.** Research shows ATS rarely auto-rejects on this; replaced with relevance ranking + eligibility checks (see §2.3) |
| Prep guidance | None | **New Prep tab**: skills, depth level (L1–L4), process, resources, progress, gap view |
| Tracking | Application history | Full pipeline: eligibility → registration → OA → rounds → result, plus STEP/Haveloc status and referrals |
| Roles covered | One role type | Mix of SDE, AI/ML/data, cybersecurity, consulting, QA, services |
| Ship order | Phase 1+2 first | **Manual archetype resumes first (this week)**, tool second — see §9 |
| Database | Supabase/Postgres | **Neon Postgres + pgvector** — Supabase free projects pause after 1 week idle; Neon never disables the project (compute sleeps 5 min and auto-wakes) |
| Backend hosting | Unspecified | **FastAPI on Render** |
| Frontend hosting | Unspecified | **Next.js on Vercel** |
| Auth | Supabase single-user auth | **Single-user email/password in FastAPI** (argon2 hash + signed JWT in an httpOnly cookie); no third-party auth to pause or bill |

### 0.1 Stack decision log

**Decided 2026-12-07.**

| Area | Decision | Reason |
| --- | --- | --- |
| Frontend | Next.js App Router, TypeScript, Tailwind — Vercel | Same framework as v2; zero-config deploys |
| Backend | FastAPI on Render | Explicit preference; simple Python deploy with `render.yaml` |
| Database | Neon Postgres 17 + pgvector | True Postgres, pgvector on every plan, no inactivity pause, free tier is permanent |
| Auth | Single-user email/password; argon2id hash; HS256 JWT in an httpOnly, SameSite=Lax cookie | One user, no auth SaaS, no free-tier pausing |
| Data access | FastAPI is the only DB client; `app_reader` role for reads, owner role for migrations/seed; RLS on every table | Least privilege + defence in depth |
| Local dev | Docker Postgres (matching Neon) or a Neon branch | Avoids prod/dev drift |

> **Trade-offs accepted:** Render's free web service sleeps after ~15 minutes idle and takes ~1 minute to wake (keep-warm ping or paid instance if that hurts); Neon's free compute sleeps after 5 minutes but wakes automatically; Neon's free plan has 100 CU-hours/project/month and 1 GB storage.

---

## 1. What you asked for (requirements checklist)

- [ ] Work for **all** companies that visit SRM KTR, small to big, with **deeper analysis for the top companies / highest packages**
- [ ] Based on researched facts, not assumptions — every claim carries a **source + confidence tag**
- [ ] Upload an existing resume → tool rewrites it per company preference
- [ ] Tailor from **both** a stored company profile and the live job posting
- [ ] Cover a **mix of roles**: SDE, AI/ML/data, cybersecurity
- [ ] Cover **both** the 2027 internship season and 2028 final-year placements
- [ ] A **Prep tab**: per company — what skills, how deep, which resources
- [ ] AI suggests, you approve/edit (never fully automatic)
- [ ] Supports importing your existing resume *and* filling ATS-friendly templates

---

## 2. What the data says (design inputs)

### 2.1 From your deep-analysis file (`PLACEMENTS_2024-2027_DEEP_ANALYSIS.md`)

| Fact | Number | Design consequence |
| --- | --- | --- |
| Company–role listings | **1,061** (611 unique companies) | Cannot hand-research all; need archetype defaults + live JD parsing |
| Listings with a real JD / skill matrix | **454 (42.8%)** | Skill levels are strongest where a JD exists; flag the rest as "inferred" |
| Software engineering share of listings | **37.7%** (400) | SDE profile is the default template |
| Internship-titled listings | **302 (28.5%)**; 2027 list is ~58% internships | Resume tool needs an **intern mode** (1 page, projects-first) |
| Companies in all four batches | **25** (IBM, Capgemini, Infosys, Deloitte, EY GDS, KPMG, Barclays, Mindsprint, Nokia, Philips, Tredence, Amazon, Dell, HCL, Oracle, SAP Labs, Schneider, TCS, Accenture, Broadridge, Fidelity, HP, JPMorgan, Mu Sigma, Volvo) | Highest-confidence "reliable pipeline" — research these first |
| Long tail | 430 of 611 companies are one-off, = **54% of listings** | Long tail gets archetype defaults + live JD |
| Core/manufacturing GET/PGET | ~12% of listings | Hide by default for CSE (toggle); "GET" is also used by IT companies, so classify by company + JD, not title |

**Most-demanded skills (share of the 454 JD-backed listings):** Communication 46.0% · DSA 39.6% · Python 39.4% · Aptitude 33.5% · Java 33.3% · DBMS/SQL 30.2% · Data analysis/BI 24.2% · JS/TS 21.6% · ML 17.4% · Cloud 16.1% · System design 15.4% · AI/GenAI 13.2%.
**Rising:** AI/GenAI appears in 29% of 2027 JDs (vs 7% in 2024); Data Analysis & BI 35.5% in 2027.

**Role-family demand (what to emphasise on the resume):**
Software → DSA, Java, Python, JS, SQL · Data/AI → BI, Python, ML, SQL, DSA · Consulting → Communication, aptitude, SQL/BI · QA → Testing automation, DSA · Cybersecurity → Python, security, networks.

### 2.2 From the package + eligibility table you shared

**Highest packages (2026 batch, your table):** Samsung PRISM 26.8–48 LPA · Twilio 26.8 · OFSS 26 · Western Digital 22 · ServiceNow 21 · SAP Labs 20 · Increff 20 · Optum 20 · Proactively 20 · Booking Holdings 20 · ZS 15.6–20 · Juspay 11–27.
**Intern stipends:** Google 1.45–1.65 L/month · Microsoft 1.25 L · Wells Fargo 90k · Morgan Stanley 87k · Amazon 70k.
**2025 batch highlights:** Akamai 20 · EA 20 · Kuddle 20 (+40k stipend) · Plateup 20 · Ion Group 17.3 · Flipkart 16.5 · Bread Financial 14–16.
**Flag as "verify before trusting":** Covalent 30–66 LPA and Virtusa 48 LPA (look like special-role outliers); IDFC "1020000" (read as ₹10.2 LPA).

**Eligibility gates (10th/12th, or CGPA alternative):** most are 60–70%. Strict ones: Acies 85% · Xperi, ZoomInfo 80% or 8.0 CGPA · Ion Group, DevRev, Warner Bros Discovery 75% or 7.5 · EA 7.5 CGPA · Accenture lowest (40%).

> Important: the deep-analysis file says the portal publishes **no CTC or offer counts**, so the package table is a *separate, user-provided* dataset. Store it as its own source with its own confidence — never merge it silently into the listing data.

### 2.3 From the resume/ATS research

1. **ATS rarely auto-rejects.** Greenhouse puts every application in front of a human; native keyword-score auto-rejection is rare and distrusted by recruiters. The real damage comes from **parsing failures** (multi-column layouts, tables/text boxes, headers/footers, non-standard section names), especially in Workday and Taleo-style systems. → Phase 3 becomes *relevance + eligibility*, not overqualification hiding.
2. **Keywords still matter** where matching is literal: mirror the JD's exact terms, spell out acronyms once ("Amazon Web Services (AWS)"), put keywords in the right section rather than stuffing.
3. **Format rules every source agrees on:** one page for interns/new grads, single column, standard headings, selectable-text PDF (and a .docx copy — Workday tends to parse .docx more cleanly than PDF), consistent dates, no photo/objective.
4. **Company-specific guidance found (primary/recruiter sources):**
   - **Amazon/AWS university recruiters:** education first with exact month-year graduation; bullets = action + tech + measurable outcome; skills in labelled groups, reordered per application; no soft skills in the skills list; GitHub/LinkedIn/project links; show Leadership Principles through experiences, don't name-drop them; favour end-to-end real projects.
   - **Google:** tailor per role; X-Y-Z bullet formula ("accomplished X, measured by Y, by doing Z"); one page for new grads.
   - **Microsoft:** resume should convey technical excellence, coding ability, data-structures familiarity; use JD wording for non-technical skills.
   - **IT-services mass recruiters (TCS/Infosys/Wipro/Cognizant/Accenture/Capgemini/HCL):** standardised test + technical + HR; typical eligibility ~60% aggregate and no active backlogs; the resume matters far less than the test (*inference — verify per drive*).
5. **Interview-process reports (candidate reports, medium confidence):**
   - **Samsung PRISM / SRI-B:** coding test of ~3 DSA problems (1–3 hrs depending on stage), then technical + HR; reported topics include trees, DP, graphs.
   - **Twilio:** HackerRank OA (easy + medium), values/behavioural round; some reports of four back-to-back 45-min technical rounds on medium problems.
   - **Amazon SDE intern:** OA (2 DSA + work-style/Leadership-Principles section) → 2 technical rounds with LP questions; trees/graphs/DP/stacks most reported.
   - **Google SDE/STEP intern:** OA (2 DSA, ~90 min) → 2 × 45-min technical interviews, medium (sometimes hard) problems; graphs and DP common.
   - **Microsoft SWE intern (campus):** OA → 2 technical rounds; DSA medium–hard plus OOP/OS/CN; hiring-manager round digs into projects.

---

## 3. Data layer

### 3.1 Seed datasets (import once, re-sync periodically)

| Dataset | Source | Notes |
| --- | --- | --- |
| `placements-2024-2027` (listings) | Your analysis file + its companion `data/*.json/csv` | 1,061 rows; keep raw + normalised company names |
| `company-skill-map` | Same | Company → skill → level (L1–L4), derived from JDs |
| `skill-taxonomy` | Same | 34 skills × 4 level definitions × resources |
| `comp-bands` | Your package table | Separate source, own confidence; outlier flags |
| `eligibility` | Your package table | 10th/12th %, CGPA alternatives |
| `process-notes` | Research (this chat) | Per company: rounds, platform, topics — each with source + date + confidence |
| `company-aliases` | Portal raw names + manual review | Canonical company → raw spellings; hand-checked for the top 50 (Samsung PRISM ≠ Samsung Electro-Mechanics) |

> **Partial source warning:** the comp-band and eligibility table is only partially transcribed in this roadmap. Phase 0 seeds the documented rows and stores every missing value as `unknown`; it never infers a cutoff or package. The full table should be imported when you paste it in.

### 3.2 Evidence rules (no assumptions)

Every fact in the knowledge base gets: `source_type` (official-company / recruiter-guide / portal-JD / candidate-report / user-provided / inferred), `source_ref`, `last_verified`, `confidence` (high / medium / low). The UI shows confidence next to every requirement. **"Unknown" is a valid value** — never fill gaps with guesses.

Depth levels from JDs are *estimated* (the analysis file says so). Reconcile with interview reports using: **target level = max(JD-derived, report-derived), with the source shown** — e.g. Google's JD-derived DSA level may read L2–L3 while candidate reports say medium–hard graph/DP problems.

### 3.3 Core schema additions (on top of v1 tables)

```sql
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  aliases text[],                 -- "TCS" = "Tata Consultancy Services"; keep Samsung PRISM != Samsung Electro-Mechanics
  segment text,                   -- product, bfsi, consulting, it_services, data_ai, core, semiconductor, other
  tier int,                       -- 1 = deep research, 2 = archetype + JD, 3 = long tail
  batches int[],                  -- years seen at SRM
  notes text
);

create table company_roles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id),
  batch int, title text,
  cycle text check (cycle in ('intern','fte','ppo','unknown')),
  role_family text,               -- sde, data_ai, cyber, qa, consulting, business, core, support
  has_jd boolean default false
);

create table skill_requirements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id),
  role_family text,
  skill text not null,            -- from skill-taxonomy
  target_level int check (target_level between 1 and 4),
  source_type text, source_ref text,
  confidence text check (confidence in ('high','medium','low')),
  last_verified date
);

create table eligibility_rules (
  company_id uuid references companies(id),
  min_10th numeric, min_12th numeric, min_cgpa numeric,
  either_or boolean,              -- "75% OR 7.5 CGPA"
  max_backlogs int, branches text[], notes text,
  source_type text, last_verified date
);

create table comp_bands (
  company_id uuid references companies(id),
  batch int, kind text,           -- ctc_lpa | stipend_month
  low numeric, high numeric,
  flag text,                      -- outlier | verify | ok
  source_type text default 'user-provided'
);
```

> **Auth note (Neon build):** auth is app-level and single-user, so there is no `auth.users` table. `pgcrypto` supplies `gen_random_uuid()`. Normalised names live in a `company_aliases` table (one canonical company → many raw names) instead of a single `aliases` array, so the import can resolve every portal spelling. RLS is enabled on every table; the API connects as `app_reader` (SELECT only) and migrations/seed use a separate owner role.

---

## 4. Architecture

```
Upload resume (docx/pdf) ──► Parser ──► Master Resume store (items, skills, projects, metrics)
                                                │
Company picker ─► Company profile (archetype + overrides) ─┐
Live JD (paste/URL) ─► JD parser ──────────────────────────┤
                                                            ▼
                                     Eligibility check ─► Relevance ranker ─► Rewrite engine (suggest-only)
                                                            │                         │
                                                            ▼                         ▼
                                                   Prep tab / gap view       Template renderer (docx + PDF) ─► ATS + link checks
                                                            │
                                                  Application tracker / calendar
```

**Tailoring precedence:** live JD terms > company override > archetype playbook > global defaults. Always show *why* a change was suggested.

**Deployment:** Next.js → Vercel · FastAPI → Render · Postgres/pgvector → Neon. The browser talks to the Next.js app; Next.js server components/route handlers call FastAPI with the user's JWT. FastAPI is the only component that connects to Postgres.

---

## 5. Company tiers and archetypes

### 5.1 Tiers (how deep to research)

| Tier | Who | Treatment |
| --- | --- | --- |
| **1 — deep (~40)** | (a) Highest packages: Samsung PRISM, Twilio, OFSS, Western Digital, ServiceNow, SAP Labs, Increff, Optum, Booking, Proactively, ZS, Juspay, Akamai, EA, Flipkart · (b) Brand/stipend internships: Google, Microsoft, Amazon, Morgan Stanley, Wells Fargo · (c) Recruited in all four batches: IBM, Oracle, Dell, Deloitte, EY GDS, KPMG, Barclays, JPMorgan, Fidelity, Tredence, Infosys, TCS, HCL, Capgemini, Accenture, Broadridge, HP, Mu Sigma, Nokia, Mindsprint | Hand-researched profile: process, platform, skills + levels, resume angle, resources, eligibility, comp band. Every fact tagged with source + confidence |
| **2 — archetype + JD** | Companies with a JD in the dataset but not in tier 1 | Archetype playbook + JD-derived skill levels from `company-skill-map` |
| **3 — long tail** | One-off / niche names (≈430 companies) | Archetype default + **live JD parse** at application time |

**Research status (tier 1):** done = Amazon, Google, Microsoft, Samsung PRISM, Twilio. Next = OFSS, Western Digital, ServiceNow, SAP Labs, Increff, Optum, Booking, Juspay, ZS, Akamai, EA, Flipkart, then BFSI (JPMorgan, Barclays, Wells Fargo, Morgan Stanley, Fidelity). **Preferred source for each:** the SRM portal's per-company detail page (paste it in) → official company page → recruiter guide → candidate reports.

### 5.2 Archetype playbooks (resume angle + prep emphasis)

| Archetype | Resume leads with | Prep emphasis | Resume mode |
| --- | --- | --- | --- |
| **Product / SDE** (Amazon, Microsoft, Google, Oracle, SAP, Dell, ServiceNow, Twilio, Samsung, Juspay…) | DSA, system design, scale/latency numbers, end-to-end projects, GitHub | DSA L3–L4, CS fundamentals (OOP/OS/DBMS/CN) L2–L3, one language L3; system design L1–L2 for interns, L3 for SDE-1 | 1 page, projects-first for interns |
| **BFSI / GCC** (JPM, Barclays, Wells Fargo, Citi, Fidelity, Broadridge, UBS…) | Java/Python, SQL, Kafka/cloud, data integrity, payments/risk-style project | SQL/DBMS L3, Java or Python L3, DSA L2–L3, aptitude | Conservative, precise |
| **Consulting / Big 4** (Deloitte, EY, KPMG, PwC, Accenture, ZS) | SQL, dashboards, stakeholder communication, business-impact numbers | SQL + Excel/BI L3, communication L3, aptitude, case practice; DSA L1–L2 | Impact-first, light on code |
| **IT services** (TCS, Infosys, Wipro, Cognizant, HCL, Capgemini…) | Language + OOP + SQL + certifications | Aptitude L3 (timed), one language L2–L3, OOP/DBMS/SQL L3, basic DSA | ATS-simple, keyword-dense |
| **Data / AI** (Fractal, Tredence, Mu Sigma, Quantiphi, Mathco, Hyperverge) | Python/Pandas, ML metrics, a written insight, Kaggle/real-data projects | Python + SQL + ML + statistics L3, communication L3 | Portfolio-first |
| **Cybersecurity** (Microsoft security interns, Razorpay security, MUFG, Mindsprint, PwC/Optum/Cognizant/Citi cyber roles) | Security projects, OWASP/PortSwigger labs, networks, Python; **your ICICCS intrusion-detection paper** | Networks + Linux + Python L3, security tooling L2–L3, SIEM/OWASP basics | Research + labs first |
| **Core / semiconductor** | Hidden by default for CSE; kept only for software-in-auto / embedded roles | C/C++ + embedded L3 where relevant | — |

Cybersecurity is only ~1.4% of listings but is a natural fit for your research, so it gets its own archetype instead of being folded into SDE.

---

## 6. Build phases

Estimates are working days at evening/weekend pace and are rough. Total ≈ **34–40 days (~6–7 weeks)**; v1 was ~3 weeks because it had no company database, eligibility engine, Prep tab or tracker.

### Phase 0 — Setup + seed import (2–3 days)
- Scaffold Next.js (App Router, TypeScript) + FastAPI; deploy targets: **Vercel** (web) + **Render** (api) + **Neon Postgres**; secrets in env only; health check + CORS.
- Auth: single-user email/password in FastAPI (argon2id hash in env, signed JWT in an httpOnly cookie); protect every UI route and API endpoint. No Supabase Auth.
- Data access goes through FastAPI only. Use a least-privilege DB role (`app_reader` for Phase 0) and **RLS on every table** as defence in depth; migrations/seed use a separate owner role.
- Import the analysis dataset, skill taxonomy, comp bands and eligibility table; normalise company names; hand-write the alias map for the top 50 (e.g., Samsung PRISM ≠ Samsung Electro-Mechanics). Seed only documented comp/eligibility values; store the rest as `unknown`.
- **Frontend in this phase:** login page, app shell, company list with segment/tier/batches/roles, search and the CSE-only toggle. The list defaults to **all batches**; batch is an optional filter, never a recency cutoff.
- **Done when:** a logged-in user sees the company list with segment, tier, batches, roles and a CSE-only toggle that hides core GET/PGET rows.

### Phase 1 — Master resume + proof bank (3 days)
- Items: education (exact month-year graduation date), experience, projects, research, achievements, certifications, skills grouped as labelled categories.
- Per item: tags, self-assessed skill levels (L1–L4), **metric + "how measured" + link** (repo / demo / paper). A metric without a "how measured" gets a warning.
- Seed from your completed-projects list (SurplusShare, Shopwise, Lecturn, LearnPath, Threshold, CineMatch, …), your Linde internship, and the ICICCS paper.
- **Done when:** you can add/edit items and see them by category, with a completeness checklist per archetype.

### Phase 2 — Company knowledge base + Prep v0 (4–5 days)
- Company page: segment, batches, roles seen, comp band, eligibility, process notes, skill requirements (with source/confidence), resume keywords.
- **Prep v0 (read-only):** render the skill-requirements table and resource list straight from the dataset — useful immediately, before any tailoring code exists.
- Tier-1 research entries added as they are completed (paste portal detail pages to raise confidence).
- **Done when:** every tier-1 company shows a profile; unknowns display as "unknown", not blank.

### Phase 3 — Eligibility + priority engine (2 days)
- Inputs: 10th %, 12th %, CGPA, backlogs, exact graduation date, branch.
- Output per company/role: **eligible / borderline / not eligible / unknown**, with the exact rule shown (e.g., "75% in 10th/12th OR 7.5 CGPA").
- **Priority score** = comp band × role fit × recurrence (years seen) × eligibility × prep gap. Outlier packages are capped so one odd number cannot dominate. Produces a **Top-20 target list** for each cycle (2027 interns, 2028 FTE).
- **Recurrence is a positive signal, not a recency filter.** A company last seen in 2024 or 2025 stays in the pool — SRM drives repeat, and the same company can return for your batch. Recency may add a small bonus, but it must never remove a company from the list or the Top-20.
- **Done when:** the Top-20 list renders for both cycles and each score is explainable.

### Phase 4 — Live JD parser + profile merge (3 days)
- Paste a JD or URL → extract required/preferred skills, tools, seniority, intern vs FTE, location, and any eligibility lines.
- Merge by precedence: live JD > company override > archetype > default. Show a diff of "JD says" vs "profile says".
- **Done when:** 10 real JDs parse consistently, and an unparseable JD fails loudly instead of guessing.

### Phase 5 — Relevance ranking (2–3 days) *(replaces v1's overqualification flagging)*
- Score every master-resume item against the merged requirement set (keyword match + pgvector similarity).
- Output: suggested **order and selection under the page budget** (1 page for interns). Items are marked "low relevance — consider dropping for space", not "overqualified".
- Chips per item (keep / drop) so you stay in control.
- **Done when:** for a given company you can see what's suggested-in vs left-out and override anything.
- **Status (2026-12-08):** deterministic relevance engine shipped — requirement overlap, JD keyword mirrors, proof/metric quality, education anchor, intern vs FTE ordering, page-budget line capacity. `/tailor` preview page with keep/drop overrides, reordering, two tailoring modes. pgvector/Gemini embeddings deferred (keyword-only is fine); no LLM calls in Phase 5.

### Phase 6 — Rewrite engine (4 days)
- Bullet formula: action + tech + measurable outcome (Amazon-style) or X-Y-Z (Google-style), chosen by archetype.
- Mirror JD terms; expand acronyms once; reorder skill groups per application; keep one tense convention.
- **Honesty guardrails:** the rewriter may only rephrase and reorder what is already in the master resume. It may not add skills, numbers, tools, or outcomes. Any suggested change that introduces a new claim is blocked and flagged.
- Side-by-side original vs suggested; approve/edit inline; nothing is applied automatically.
- **Done when:** a rewritten bullet can be edited and locked, and the guardrail test (see Phase 10) passes.
- **Status (2026-12-08):** read-only rewrite engine shipped — archetype-selected Amazon/X-Y-Z formulas, tense normalization, one-time acronym expansion, JD-term mirroring only for claimed skills, deterministic suggestions plus optional Gemini/Groq polish validated by the same guardrails, blocked-claim reporting, and a side-by-side drawer with inline edit and local lock. 15 rewrite/guardrail unit tests. No persistence and no auto-apply.

### Phase 7 — Rendering + ATS and link checks (3–4 days)
- Templates: single column, standard headings (Education / Experience / Projects / Skills), no tables/text boxes/icons, one date format. Outputs: **.docx and PDF** with selectable text.
- Automated checks on the exported file: page count, text extraction (headings and order survive), contact info not in header/footer, **every link resolves from the exported PDF**, filename `FirstName-LastName-Resume.pdf`.
- Import path: parse an uploaded resume into master-resume items (user reviews before saving).
- **Done when:** approving a tailored set produces a file that passes every check.
- **Status (2026-12-08):** shipped — one-column PDF/DOCX export from the selected,
  ordered items plus locked rewrites; server-side rewrite revalidation; checks
  for page budget, selectable text, heading/item order, contact body-only,
  single-column structure, date format and filename; PDF link annotations plus
  live URL resolution; `/resume#identity` contact fields (migration 008); and a
  `/tailor` export drawer with downloads. 10 render/ATS tests. Import-from-upload
  parsing deferred per the roadmap's cut list; manual identity + item entry is
  the supported path.

### Phase 8 — Prep tab, full (5–6 days)
See §7. Adds progress tracking, gap view, weekly plan, mock log, and sync with your existing DSA / system design / MLOps tracks.
- **Status (2026-12-08):** shipped — `/prep` workbench with Overview, Weekly
  plan, Gaps, Mocks and Stories tabs (migration 009); tracked L1–L4 levels with
  effective level = max(resume proof, tracked); deterministic weekly generator
  over hours, target companies and focus, preserving completed and manual
  blocks; mock log and STAR story bank with resume-bullet proof; company
  dossiers now show evidence, proof-of-work lead items and linked values/stories.
  The DSA/system-design/MLOps "sync" is honest tag-based manual tracking, not an
  external integration. 11 planner/schema/progress tests.

### Phase 9 — Pipeline tracker + calendar (3 days)
- Pipeline: discovered → eligible → registered → OA → interview rounds → result → offer/PPO.
- Per application: tailored resume version, OA platform and date, deadlines, referral contact, notes, follow-up reminders; **STEP/Haveloc status** as a first-class gate.
- Offer comparison (CTC components, joining date, PPO conversion) once offers exist.
- **Done when:** one screen shows every live application, its next action and its deadline.

### Phase 10 — Evaluation, backup, hardening (2–3 days)
- **Golden set:** 10 real JDs (mix of SDE / data / cyber / consulting / services) with expected extraction; run on every change.
- **Guardrail tests:** rewriter must not invent claims; ATS-parse check must pass on every template.
- Nightly export of all data (JSON + resumes); redact phone/email/IDs before sending resume text to a third-party LLM; log no personal data.
- **Done when:** the golden set passes and a restore-from-backup test works.

### Ship order

| Milestone | Contents | Target |
| --- | --- | --- |
| **M0** | No-code: 4–5 manual archetype resumes + fact sheet (§9) | this week |
| **M1** | Phases 0–3 (+ Prep v0) | ~week 2 |
| **M2** | Phases 4–7 — the original "upload → tailored resume" goal | ~week 4 |
| **M3** | Phase 8 — full Prep tab | ~week 5–6 |
| **M4** | Phases 9–10 | ~week 6–7 |

If time gets tight, cut in this order: Phase 10 extras → offer comparison → import-from-resume parsing (use manual entry) → Phase 5 vector similarity (keyword-only is fine). **Do not cut:** honesty guardrails, eligibility engine, ATS/link checks.

### Frontend deliverables by phase

The frontend is **not a separate phase** — it ships as a vertical slice in every phase, starting with Phase 0.

| Phase | Frontend deliverable |
| --- | --- |
| **0** | Login page, app shell, company list with search + segment/tier/batch filters, CSE-only toggle |
| 1 | Master-resume item CRUD, category views, completeness checklist, metric/"how measured" warnings |
| 2 | Company profile page, read-only Prep v0 skill table with source/confidence labels |
| 3 | Eligibility verdicts, Top-20 target lists per cycle, explainable priority score |
| 4 | JD paste/URL form, parsed-requirement review, "JD vs profile" diff |
| 5 | Relevance chips (keep/drop), suggested item order, page-budget view |
| 6 | Side-by-side rewrite review, approve/edit/lock, guardrail warnings |
| 7 | One-column export drawer, ATS/link check results, PDF/DOCX downloads; import review deferred |
| 8 | Full Prep tab: progress, gap view, weekly plan, mock log, story bank |
| 9 | Pipeline board, next action/deadline, referral tracker, offer comparison |
| 10 | Health/backup status, stale-data badges, admin checks |

---

## 7. Prep tab specification

### 7.1 What each company page shows

1. **Header:** segment · years seen at SRM · roles seen (intern/FTE) · comp band (with outlier flag) · eligibility verdict for you.
2. **Process:** rounds in order, assessment platform, duration, question types — each line with source + confidence + date.
3. **Skills to build:** `skill | target level | your level | gap | evidence | resources` (levels L1–L4 from the analysis taxonomy).
4. **Behavioural / values:** e.g., Amazon Leadership Principles, Twilio values — linked to your story bank.
5. **Proof of work expected:** projects, CP rating, certifications, research.
6. **Resume angle:** exact keywords to mirror (from the keyword bank) and which master-resume items to lead with.
7. **Readiness:** `Σ min(your level, target) / Σ target` (weighted) → one percentage and a "next 3 things" list.

### 7.2 Level rubric (reuse from your analysis file)

| Level | Meaning |
| --- | --- |
| L1 Awareness | Know the vocabulary |
| L2 Working | Build with docs open |
| L3 Interview-ready | Solve unaided, explain trade-offs |
| L4 Specialist | Design/optimise under constraints, defend decisions |

### 7.3 Seed profiles from research (candidate reports → medium confidence unless noted)

| Company | Process (reported) | Depth targets | Extras |
| --- | --- | --- | --- |
| **Amazon SDE intern** | OA (2 DSA + work-style/LP section) → 2 technical rounds with LP questions | DSA L3 (trees, graphs, DP, stacks most reported); OOP/DBMS L2; system design L1 | LP story bank; HackerRank-style OA; project deep-dive |
| **Google SDE/STEP intern** | OA (2 DSA, ~90 min) → 2 × 45-min interviews | DSA L3–L4 (graphs, DP frequent; medium–hard); no system design reported for interns | Talk through approach, handle follow-ups; one-page resume |
| **Microsoft SWE intern (campus)** | OA → 2 technical rounds (+ hiring-manager/project round) | DSA L3 (medium–hard) + CS fundamentals L3 (OOP, OS, CN); system design L1 | Explain *why* behind choices; project deep-dive |
| **Samsung PRISM / SRI-B** | Coding test (~3 DSA problems) → technical → HR; internal exam platform | DSA L3 (trees, DP, graphs reported); language basics; project discussion | Strict proctoring; older reports: CGPA ≥ 7, no backlogs (verify current) |
| **Twilio** | HackerRank OA (easy + medium) → values/behavioural round; some reports of 4 × 45-min technical rounds | DSA L3 (medium) | Culture/values answers; projects |

Rules for adding more: **official > recruiter guide > portal JD > candidate report > inferred**; show conflicts side by side instead of averaging them.

### 7.4 Resources policy
- Only list resources that have been opened and checked; show cost (free/freemium/paid) and last-checked date.
- Order by level: L1→L2→L3→L4 so the tab says "start here, then this".
- Default stack from your analysis file: Striver A2Z / NeetCode 150 / CP-Algorithms (DSA), Java MOOC (Helsinki) / dev.java / Spring guides, Kaggle Learn / Power BI learning (data), System Design Primer / ByteByteGo (design), IndiaBix / PrepInsta (aptitude).
- Your current DSA roadmap already covers DSA L3 — the tab should **track progress against it**, not add a competing plan.

### 7.5 Weekly plan generator
Inputs: target companies, readiness gaps, hours available. Output: a week of blocks (e.g., 10–12 DSA problems, 2 SQL sets, 1 core-CS topic, 1 project session, 1 aptitude set, 1 mock). Product-track weeks weight DSA; consulting/BFSI weeks weight SQL + communication.

---

## 8. Things worth integrating (that are easy to lose track of)

### 8.1 High priority

| # | Item | Why it matters | Where |
| --- | --- | --- | --- |
| 1 | **Pick one exact graduation month-year** (your profile says 2027–2028) | Amazon recruiters say the graduation date decides which roles they can consider; vague dates cause mis-routing | Phase 1, Phase 3 |
| 2 | **STEP assessments + Haveloc tracking** | These gate shortlisting at SRM; your SQL and aptitude were flagged as gaps, and aptitude appears in 33.5% of JDs and SQL in 30.2% — the cheapest high-leverage prep | Phase 9, Prep tab |
| 3 | **Intern season is live now** | The 2027 list already has Amazon SDE-1 intern, Visa, Microsoft, SAP, Dell, Razorpay, Broadridge and more; waiting for the tool means missing drives | §9 (M0) |
| 4 | **10th/12th marks in the eligibility engine** | Cutoffs range 40%–85%; strict ones (Acies 85%, Xperi/ZoomInfo 80%, Ion/DevRev/WBD 75%) can silently disqualify | Phase 3 |
| 5 | **Verifiable metrics only** | Recruiters say you may be asked how a number was measured; ties to the honesty guardrail | Phase 1, Phase 6 |
| 6 | **Be ready to defend research numbers** (ICICCS paper: Random Forest, CICIDS2017, 98.2%) | Interviewers probe headline accuracies — know the split method, class imbalance handling, and what the dataset does/doesn't represent | Phase 1, Prep (cyber/data) |
| 7 | **Use the paper and the Linde internship as lead items** for AI/cyber/data archetypes | They are your strongest differentiators for those roles | Phase 5 |

### 8.2 Medium priority

| # | Item | Why it matters | Where |
| --- | --- | --- | --- |
| 8 | **Language decision** | JD mentions: Python 39%, Java 33%, C++ 16%. Your DSA track is C++; services/BFSI/ServiceNow/IBM/Dell JDs lean Java, data/AI lean Python. Decide the "one language to L3" and a second to L2 | Open decision §11 |
| 9 | **Links and online presence** | Recruiters click GitHub/LinkedIn/demos; pin strongest repos with READMEs; keep LinkedIn consistent with the resume; test links from the exported PDF | Phase 7 |
| 10 | **Behavioural story bank** | Amazon (16 Leadership Principles) and Twilio (values) interview on stories; map each story to a resume bullet | Phase 8 |
| 11 | **OA platform practice** | Reports mention HackerRank (Amazon, Twilio), Samsung's own proctored platform, Codility for some Microsoft processes — practise in-platform conditions | Prep tab (process) |
| 12 | **Referral / recruiter outreach tracker** | Referrals and recruiter conversations matter at career fairs and info sessions; track who, when, follow-up | Phase 9 |
| 13 | **Data refresh** | The 2027 list is partial and growing; re-sync monthly and show a "new since last sync" diff | Phase 0 / 2 |
| 14 | **Package realism** | Use bands and recurrence in scoring; flag outliers (Covalent, Virtusa) | Phase 3 |
| 15 | **Backlogs / gap-year / branch fields** | "No active backlogs" is a common rule; branch restrictions (CS/IT/ECE/EE) appear in some drives | Phase 3 |
| 16 | **PPO conversion + offer comparison** | Internship → PPO is a major path; compare offers on CTC components, not headline LPA | Phase 9 |

### 8.3 Safety and quality

| # | Item | Detail |
| --- | --- | --- |
| 17 | **Credentials** | A portal login was shared in chat earlier — change that password. Never store portal credentials in the app or repo. Prefer manual export/paste; if you write a local import script, check the portal's terms first and run it yourself |
| 18 | **Personal data and LLM calls** | Resume text goes to third-party LLM APIs: redact phone/email/IDs first, check each provider's data-use terms, keep RLS on, no PII in logs |
| 19 | **Overload** | DSA + MLOps + system design + freelancing + coursework + STEP + this tool is a lot. Set a weekly cap for tool-building (e.g., ≤ 6 hrs) so DSA reps don't get displaced; the manual M0 resumes cover you meanwhile |
| 20 | **Stale facts** | Every research fact carries `last_verified`; anything older than ~6 months shows a stale badge, and interview-process notes are re-checked when a company visits |
| 21 | **Name collisions** | Samsung PRISM vs Samsung Electro-Mechanics, "GET" meaning IT vs core, recruiter rows listed as engineering roles — keep a manual alias/override table |

---

## 9. M0 — do this week (no code)

1. **Fact sheet (30 min):** exact graduation month-year; 10th %, 12th %, CGPA, backlogs; STEP/Haveloc status.
2. **Four archetype resumes (1 page each):** Product/SDE-intern · Data/AI · Cybersecurity · Services/BFSI. Use the keyword bank in §10 of your analysis file, bullets = action + tech + measurable outcome, single column, PDF + .docx.
3. **ATS check by hand:** copy-paste the PDF text into a plain editor — headings and order should survive; click every link from the exported PDF.
4. **Shortlist 10 live 2027 drives** that match your eligibility (use the Top-20 logic manually) and note the registration deadlines in the portal.
5. **Keep DSA reps going** — it is the common denominator for every high-package company in your table.
6. **Start Phase 0** only after steps 1–4 are done.

---

## 10. Risks and guardrails (summary)

| Risk | Mitigation |
| --- | --- |
| AI invents achievements | Rewriter may only rephrase/reorder; new claims are blocked; metrics need "how measured" |
| Data looks more certain than it is | Source + confidence on every fact; "unknown" is allowed; level targets show their evidence |
| Scope creep | Ship order M0–M4 with explicit cut order; weekly tool-building cap |
| Parsing failures at ATS | Single-column templates, text-extraction test, .docx + PDF |
| Stale JD/process data | `last_verified` + stale badge + monthly re-sync |
| Privacy | FastAPI-only DB access, least-privilege DB role + RLS, redaction before LLM calls, backups, no secrets in repo |

---

## 11. Open decisions

1. **Graduation month-year** (single value).
2. **Primary language to L3** and second language to L2 (C++ / Java / Python).
3. **Default resume mode:** intern (1 page, projects-first) or FTE — or both from day one.
4. **Tier-1 list:** approve the ~40 in §5.1 or edit it.
5. **LLM provider and redaction level** (Gemini vs Groq; what is stripped before sending).
6. **Portal import:** manual paste only, or a local script you run yourself (after checking portal terms).
7. ~~**Hosting:** single-user Vercel + Supabase with auth, or fully local.~~ **Decided 2026-12-07:** Next.js on Vercel + FastAPI on Render + Neon Postgres.
8. ~~**Auth:** Supabase single-user auth or another provider.~~ **Decided 2026-12-07:** single-user email/password in FastAPI (argon2id + JWT in an httpOnly cookie). No third-party auth.

---

## 12. Sources used for the research notes

- SRMIST Placement Insight Dashboard (portal) → your `PLACEMENTS_2024-2027_DEEP_ANALYSIS.md` and package/eligibility table
- AWS University Recruiters, "Roadmap to Your Resume" (AWS Builder Center, Oct 2026) — builder.aws.com/content/3L0vI5bgA7GIFtau1h2cWVHB74y/roadmap-to-your-resume
- Amazon India recruiter resume tips — aboutamazon.in/news/workplace/amazon-india-job-resume-tips
- Google recruiters' X-Y-Z formula coverage (Inc.) and Google Students blog on resumes
- Microsoft Tech Community resume guides; Microsoft careers student pages
- Samsung newsroom (PRISM program, MoU colleges incl. SRMIST); GeeksforGeeks Samsung PRISM experiences
- Glassdoor / LeetCode / GeeksforGeeks interview reports for Amazon, Google, Microsoft, Twilio, Samsung (candidate reports — medium confidence)
- ATS explainers (Hiration, Resume Genius, Toptal) for parsing behaviour; Masai and FACE Prep for campus-process overviews
- Aggregator placement pages (Shiksha, Careers360, etc.) were **not** used for facts — they contradict each other

*Last updated: 2026-12-07. Re-verify anything marked medium/low confidence before relying on it.*
