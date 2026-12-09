import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { WalkthroughHelp } from "@/components/walkthrough/walkthrough-help";
import { ApiError, fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { User } from "@/lib/types";

export const metadata: Metadata = {
  title: "Help & field guide",
};

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "walkthrough", label: "Product walkthrough" },
  { id: "accounts", label: "Accounts & recovery" },
  { id: "privacy", label: "Privacy & data" },
  { id: "onboarding", label: "Onboarding" },
  { id: "master-resume", label: "Master resume" },
  { id: "import", label: "Resume import" },
  { id: "resume-items", label: "Items & bullets" },
  { id: "company-research", label: "Company research" },
  { id: "eligibility", label: "Eligibility" },
  { id: "jd-parsing", label: "JD parsing" },
  { id: "tracker", label: "Application tracker" },
  { id: "tailoring", label: "Tailoring modes" },
  { id: "saved", label: "Saved resumes" },
  { id: "export", label: "PDF & DOCX export" },
  { id: "prep", label: "Prep workbench" },
  { id: "limits", label: "What the app will not do" },
] as const;

function HelpSection({
  id,
  kicker,
  title,
  children,
}: {
  id: string;
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-28 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6"
    >
      <p className="eyebrow">{kicker}</p>
      <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm leading-6 text-white/45">
        {children}
      </div>
    </section>
  );
}

function Callout({
  tone = "violet",
  title,
  children,
}: {
  tone?: "violet" | "amber" | "emerald";
  title: string;
  children: React.ReactNode;
}) {
  const styles = {
    violet: "border-violet-300/20 bg-violet-300/[0.06]",
    amber: "border-amber-300/20 bg-amber-300/[0.06]",
    emerald: "border-emerald-300/20 bg-emerald-300/[0.06]",
  }[tone];

  return (
    <div className={`rounded-xl border px-4 py-3 ${styles}`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
        {title}
      </p>
      <div className="mt-1 text-[12px] leading-5 text-white/45">{children}</div>
    </div>
  );
}

export default async function HelpPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/help");

  let user: User;
  try {
    user = await fetchCurrentUser(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  return (
    <DashboardShell user={user} current="help">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Help · field guide</p>
            <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
              Multi-user
            </span>
          </div>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            What every screen does.{" "}
            <span className="text-gradient">What it will not pretend to do.</span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
            A precise guide to accounts, privacy, the master resume, company
            intelligence, JD parsing, the application tracker, tailoring,
            exports and the Prep workbench. If a feature is not built, it is
            labelled as not built.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            ["6 digits", "sign-in"],
            ["12 chars", "recovery"],
            ["httpOnly", "session"],
          ].map(([value, label]) => (
            <div
              key={label}
              className="gradient-ring rounded-2xl px-4 py-3 text-center"
            >
              <p className="text-xs font-semibold tracking-tight text-white">
                {value}
              </p>
              <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {SECTIONS.map((section) => (
          <Link
            key={section.id}
            href={`#${section.id}`}
            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/20 hover:text-white/80"
          >
            {section.label}
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_260px] xl:items-start">
        <div className="space-y-5">
          <HelpSection
            id="walkthrough"
            kicker="Walkthrough"
            title="Product walkthrough"
          >
            <WalkthroughHelp />
          </HelpSection>

          <HelpSection
            id="accounts"
            kicker="Accounts"
            title="Signup, sign-in and recovery"
          >
            <p>
              The app uses a handle and a six-digit code — no email address and
              no password. A handle is 3–32 characters, starts with a letter or
              number, and may contain lowercase letters, numbers, underscores or
              hyphens.
            </p>
            <p>
              The first signup claims the unclaimed owner account and any data
              attached to it; if the deployment is configured with an owner setup
              code, that code is required. Every later signup needs a fresh
              one-time invite code. The owner creates invites from the Account
              page; each code works once and expires automatically.
            </p>
            <p>
              Signup shows a recovery code once, in the format
              <code className="mx-1 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white/60">
                XXXX-XXXX-XXXX
              </code>
              . Store it somewhere safe. It is not written to localStorage and
              cannot be viewed again. Recovery rotates both secrets: you choose
              a new six-digit sign-in code and receive a new recovery code.
            </p>
            <Callout tone="emerald" title="What to save">
              Keep the recovery code and your six-digit code separate. If you
              lose both, there is no email-based reset in this build.
            </Callout>
            <p>
              The six-digit code is the only sign-in secret. The contact email
              you add during onboarding is printed on resumes; it is not used to
              sign in.
            </p>
          </HelpSection>

          <HelpSection
            id="privacy"
            kicker="Privacy"
            title="Your data stays scoped to your account"
          >
            <p>
              Your profile, resume items, uploaded resume text and original
              files, saved tailored snapshots, JD parses, prep tasks, mocks,
              stories and tracked applications are personal rows scoped to the
              signed-in user. Company dossiers, skills and research are shared
              reference data and are read-only.
            </p>
            <p>
              The session token is stored in an <strong>httpOnly</strong> cookie,
              so client-side JavaScript cannot read it. Login and recovery codes
              are not saved in localStorage or sessionStorage. The API stores
              hash-based verifiers for codes, never plaintext codes. The app does
              not use a third-party auth provider.
            </p>
            <p>
              The Account page can download a JSON export of your personal data:
              profile, resume items, extracted upload text, tailored snapshots,
              prep data and tracker rows. Shared company and skill data is
              excluded because it is not yours. Invited members can delete their
              own account with their handle and six-digit code after downloading
              anything they want to keep.
            </p>
            <Callout tone="amber" title="Owner account">
              The owner account cannot be deleted from inside the app, so the
              deployment never loses its last administrator. Delete it from the
              database only as a deliberate, backed-up operation.
            </Callout>
          </HelpSection>

          <HelpSection id="onboarding" kicker="Onboarding" title="Set up once, edit anytime">
            <p>
              Onboarding collects your contact identity — full name, contact
              email, phone, location, GitHub, LinkedIn and portfolio — plus
              academics: 10th percentage, 12th percentage, CGPA, active
              backlogs, graduation date and branch.
            </p>
            <p>
              Below the identity form, onboarding embeds the proof-bank editor
              and the resume upload entry. That covers education, experience,
              projects, research, achievements, certifications, per-item bullets,
              proof links, metrics, measurement methods and skill levels in the
              same flow. The readiness checklists update from those items.
            </p>
            <p>
              The contact fields save through{" "}
              <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white/60">
                PUT /api/profile/identity
              </code>
              ; academics save through{" "}
              <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white/60">
                PUT /api/profile
              </code>
              . “Save progress” keeps you on the page; “Finish onboarding” saves
              both sections and opens the master resume.
            </p>
            <Callout tone="violet" title="How completion works">
              This build has no separate onboarding-complete endpoint. Saving
              your contact identity through{" "}
              <code className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] text-white/60">
                PUT /api/profile/identity
              </code>{" "}
              also records the server-side onboarding timestamp, so later
              sign-ins go straight to the workspace. “Finish onboarding” saves
              both sections and opens the master resume.
            </Callout>
            <p>
              Blank optional fields are stored as blank and omitted from
              exports. A blank academic field leaves eligibility Unknown; it is
              never treated as a pass.
            </p>
          </HelpSection>

          <HelpSection
            id="master-resume"
            kicker="Master resume"
            title="One proof bank behind every version"
          >
            <p>
              The master resume is a structured proof bank, not a single
              document. It holds education, experience, projects, research,
              achievements and certifications, each with bullets, skills, links
              and evidence.
            </p>
            <p>
              Metrics are first-class: a number can carry how it was measured
              and a receipt link. A metric without a method stays flagged instead
              of being printed as an unsupported claim. Skills are grouped by
              category and linked to the items that prove them.
            </p>
            <p>
              Tailoring reads from the master resume but never edits it. Existing
              resumes can be imported from the master resume page; see the
              resume import section below. The same page can seed project items
              from selected public GitHub repositories.
            </p>
          </HelpSection>

          <HelpSection
            id="import"
            kicker="Resume import"
            title="Deterministic extraction, reviewed before saving"
          >
            <p>
              Upload a text-based PDF or DOCX up to 4 MB. The server extracts
              selectable text and splits it into draft items using standard
              section headings such as education, experience, projects,
              research, achievements and certifications. The first upload is
              marked as your master source.
            </p>
            <p>
              Extraction is deterministic and offline by default. The review
              screen shows every parsed item, the raw extracted text, parser
              notes and any skills section it found. Nothing is added to the
              master resume until you edit or confirm the drafts and press
              import. Imported items still need skills and metrics attached
              manually, because the parser cannot know which item proves which
              skill or how a number was measured.
            </p>
            <p>
              <strong>Optional AI re-check:</strong> if the deployment has a
              Gemini or Groq key, the review screen can send the extracted text
              to that provider for a second draft. It runs only after you tick
              the consent box, replaces the draft on screen only, and still
              requires review before import. AI output can be wrong, so compare
              every field with your file. Without a key the button returns a
              clear &quot;unavailable&quot; message rather than a fake result.
            </p>
            <p>
              <strong>GitHub projects:</strong> on the master resume page you
              can load a public GitHub username and import selected repositories
              as project items. Only public metadata is read: name, description,
              link, primary language, topics and stars. No code or commit
              history is fetched. Dates, bullets, metrics and skills must be
              added by you.
            </p>
            <Callout tone="emerald" title="Original file kept">
              The uploaded PDF or DOCX is stored byte-for-byte so you can
              download its original layout at any time from the review screen.
              Generated light and rebuild copies still use the app template;
              see the export section.
            </Callout>
            <Callout tone="amber" title="Not a format converter">
              Scanned or image-only PDFs have no selectable text and are
              rejected. Original downloads preserve the uploaded file only;
              tailoring never rewrites an arbitrary layout.
            </Callout>
          </HelpSection>

          <HelpSection
            id="resume-items"
            kicker="Items & bullets"
            title="One bullet, one defensible claim"
          >
            <p>
              Each resume item has a type, title, organisation, dates, optional
              summary, bullets, tags, URL, metric, measurement method and
              supporting skill levels. Bullets are the claims a recruiter reads;
              keep each one focused on a single action and result.
            </p>
            <p>
              Skill levels run from L1 to L4 and come from item evidence. The
              readiness checklists use those levels plus item coverage to show
              what is strong, thin or missing for each archetype.
            </p>
            <p>
              The rewrite engine only rephrases claims the item already proves.
              Numbers, named skills, tools and entities must already be present;
              a suggestion that introduces a new one is blocked.
            </p>
          </HelpSection>

          <HelpSection
            id="company-research"
            kicker="Company research"
            title="Sourced intelligence, not guesswork"
          >
            <p>
              Each company dossier combines placement history, roles and
              batches, tier, compensation bands, eligibility rules, interview
              process notes, skill targets, resume keywords and linked proof
              stories. Every factual line carries a source type, confidence and
              last-verified date where available.
            </p>
            <p>
              Readiness is computed from the skills the company targets and the
              proof or tracked levels you have. The dataset is read-only; the app
              does not invent a package, cutoff or interview round.
            </p>
          </HelpSection>

          <HelpSection
            id="eligibility"
            kicker="Eligibility"
            title="Published cutoffs only"
          >
            <p>
              Eligibility compares your saved 10th percentage, 12th percentage,
              CGPA, active backlogs and branch with rules published for a
              company or role. Each check is marked pass, near, fail or missing.
            </p>
            <p>
              The verdict is <strong>eligible</strong>,{" "}
              <strong>borderline</strong>, <strong>not eligible</strong> or{" "}
              <strong>unknown</strong>. If a rule or your value is missing, the
              result stays unknown — the app does not infer a cutoff.
            </p>
          </HelpSection>

          <HelpSection
            id="jd-parsing"
            kicker="Live JD"
            title="Read the posting, then compare"
          >
            <p>
              Paste a job description or fetch a public posting URL. The
              deterministic parser extracts title, employment type, seniority,
              location, work mode, required and preferred skills, mentioned
              tools, eligibility lines and requirement headings.
            </p>
            <p>
              The comparison shows requirement gaps against your saved profile
              and the company archetype. A parse is stored only when you attach
              it to a company; parsing never writes to the master resume. Short,
              generic or unrecognisable pages return an error instead of a
              guessed result.
            </p>
          </HelpSection>

          <HelpSection
            id="tracker"
            kicker="Tracker"
            title="Your application pipeline and calendar"
          >
            <p>
              The Tracker page keeps one row per application: company, role,
              internship/full-time cycle, stage, applied date, deadline,
              location, job URL and notes. Stages are Saved, Applied, Online
              assessment, Interview, Offer, Rejected and Withdrawn. Change a
              stage from the row itself.
            </p>
            <p>
              Calendar events attach to an application. Each event has a kind
              (interview, deadline, follow-up or note), a start time, optional
              duration, location and notes. The month grid shows events on their
              day and the open-events list stays until you mark an item done.
            </p>
            <p>
              The summary counts total applications, active ones and open events
              in the next seven days. Everything on this page is private to your
              account, and the app never changes an application&apos;s stage on
              its own.
            </p>
            <Callout tone="violet" title="Manual on purpose">
              No email or calendar integration reads your inbox. You add and
              update applications yourself; the tracker never guesses that an
              interview was scheduled.
            </Callout>
          </HelpSection>

          <HelpSection
            id="tailoring"
            kicker="Tailor"
            title="Two copies: light edit and full rebuild"
          >
            <p>
              <strong>Light edit:</strong> the source can be the master resume or
              a reviewed upload chosen for this run. The engine selects what fits
              the one- or two-page budget and renders the chosen source&apos;s
              items and bullets. It applies no rewrites.
            </p>
            <p>
              <strong>Full rebuild:</strong> the engine scores every verified
              master-resume item against the company/JD requirements, reorders
              them for this role, and applies only mechanical rewrites that pass
              the honesty guardrails. Numbers, skills, tools and named entities
              must already be present in the item.
            </p>
            <p>
              The company picker is searchable. The optional prompt is matched
              against known skill names and JD terms to influence ranking; it is
              stored with the run but is not sent to a language model, so
              free-form instructions cannot add claims. Each generation saves
              both copies as private snapshots.
            </p>
            <Callout tone="amber" title="Layout limitation">
              Both copies use the app&apos;s single-column ATS template. They do{" "}
              <strong>not</strong> preserve the layout of an uploaded original
              PDF or DOCX. The original upload itself can be downloaded
              unchanged from its review screen, but no arbitrary-layout
              conversion is built.
            </Callout>
            <p>
              Locked rewrites are re-checked by the server before rendering. A
              tampered client cannot sneak an invented number, skill, tool or
              entity into a file.
            </p>
          </HelpSection>

          <HelpSection
            id="saved"
            kicker="Saved resumes"
            title="Frozen snapshots you can download again"
          >
            <p>
              Every generation run stores two rows: a light edit and a full
              rebuild. Each row is a frozen snapshot of the rendered document,
              the company, page budget, prompt, mode and source. Later edits to
              the master resume do not change a saved copy.
            </p>
            <p>
              The Saved page lists your snapshots with PDF and DOCX download
              links and a delete action. Downloads regenerate the file from the
              snapshot, so they remain stable even if the master resume changes.
              Saved copies are private to your account.
            </p>
          </HelpSection>

          <HelpSection
            id="export"
            kicker="Export"
            title="PDF and DOCX, generated on demand"
          >
            <p>
              The build step produces both a PDF and a DOCX from the selected
              items, approved rewrites, page budget and identity. It runs ATS
              checks, reports the actual page count and checks links extracted
              from the PDF.
            </p>
            <p>
              The PDF is the ATS-checked artefact. The DOCX is the editable
              companion and may reflow slightly. Neither file is written back to
              the master resume. Generated light/rebuild copies are stored as
              frozen snapshots and can be downloaded again from the Saved page.
            </p>
            <Callout tone="amber" title="Template, not a converter">
              Exports use the app&apos;s ATS template. They are not a PDF/DOCX
              round-trip converter and do not reproduce an arbitrary original
              file&apos;s fonts, spacing, columns or page layout.
            </Callout>
          </HelpSection>

          <HelpSection
            id="prep"
            kicker="Prep"
            title="Close gaps, track reps, keep proof"
          >
            <p>
              The Prep workbench combines a weekly plan, tracked skill levels,
              company gap targets, a mock-interview log and STAR-style stories
              linked to resume bullets.
            </p>
            <p>
              Readiness uses the higher of resume proof and the level you track
              manually. Generated plans are track-aware and can focus on product,
              consulting or a balanced mix. A mock log records date, company,
              stage, platform, duration, outcome and notes so preparation stays
              evidence-based.
            </p>
          </HelpSection>

          <HelpSection
            id="limits"
            kicker="Boundaries"
            title="What the app will not do"
          >
            <ul className="list-disc space-y-1.5 pl-5">
              <li>Invent a metric, skill, tool, employer or date.</li>
              <li>Infer an eligibility cutoff, package or interview round.</li>
              <li>Edit the master resume as a side effect of tailoring.</li>
              <li>Preserve arbitrary original PDF/DOCX layout in generated files.</li>
              <li>Use a free-form prompt as unguarded model instructions.</li>
              <li>Show a recovery code twice or store it in the browser.</li>
              <li>Treat a missing value as a pass.</li>
              <li>Delete the owner account from inside the app.</li>
              <li>
                Import GitHub code, commits or private repositories; only
                public metadata you select is read.
              </li>
            </ul>
          </HelpSection>
        </div>

        <aside className="hidden xl:sticky xl:top-24 xl:block">
          <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
            <p className="eyebrow">On this page</p>
            <nav aria-label="Help sections" className="mt-3 space-y-1.5">
              {SECTIONS.map((section, index) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-[11px] leading-4 text-white/40 transition hover:bg-white/[0.04] hover:text-white/75"
                >
                  <span className="mt-px font-mono text-[9px] text-white/20">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  {section.label}
                </a>
              ))}
            </nav>
            <div className="mt-4 border-t border-white/[0.06] pt-3">
              <a
                href="#walkthrough"
                className="mb-2 block rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
              >
                Replay walkthrough
              </a>
              <Link
                href="/onboarding"
                className="block rounded-xl border border-violet-300/20 bg-violet-300/[0.06] px-3 py-2 text-center text-[11px] font-medium text-violet-100/80 transition hover:border-violet-300/35 hover:text-violet-50"
              >
                Open onboarding
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        Screenshot or print this page if you need a checklist. Help describes the
        current build; when a feature is not available, it is named as a
        limitation rather than a promise.
      </p>
    </DashboardShell>
  );
}
