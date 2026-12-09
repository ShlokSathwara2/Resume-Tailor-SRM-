export type WalkthroughKey =
  | "companies"
  | "resume"
  | "resumes"
  | "targets"
  | "prep"
  | "jd"
  | "tailor"
  | "tracker"
  | "help";

export type WalkthroughChapter = {
  key: WalkthroughKey;
  href: string;
  label: string;
  kicker: string;
  headline: string;
  summary: string;
  points: readonly [string, string, string];
  accent: string;
};

export const WALKTHROUGH_CHAPTERS: readonly WalkthroughChapter[] = [
  {
    key: "companies",
    href: "/companies",
    label: "Companies",
    kicker: "Company atlas",
    headline: "Know every company that came for your branch.",
    summary:
      "Search 611 companies and 1,048 roles, then open a sourced dossier before you spend a night on an application.",
    points: [
      "Filter by segment, tier, batch and CSE-only roles",
      "See eligibility, compensation bands and interview notes",
      "Check readiness against the skills a company targets",
    ],
    accent: "#a78bfa",
  },
  {
    key: "resume",
    href: "/resume",
    label: "Master resume",
    kicker: "Proof bank",
    headline: "One master resume. Every claim backed.",
    summary:
      "Education, experience, projects, research, achievements and certifications live in one structured source that tailoring can never silently edit.",
    points: [
      "Bullets, metrics, measurement method and receipts",
      "Skill levels L1–L4 tied to real item evidence",
      "Import a PDF or DOCX, or seed projects from GitHub",
    ],
    accent: "#67e8f9",
  },
  {
    key: "resumes",
    href: "/resumes",
    label: "Saved",
    kicker: "Frozen snapshots",
    headline: "Every version you generate, kept exactly as delivered.",
    summary:
      "Each Tailor run saves a light edit and a full rebuild. Re-download the PDF or DOCX later without touching your master resume.",
    points: [
      "Two frozen copies per generation run",
      "Stable PDF and DOCX downloads",
      "Private to your account",
    ],
    accent: "#6ee7b7",
  },
  {
    key: "targets",
    href: "/targets",
    label: "Targets",
    kicker: "Fit engine",
    headline: "A ranked target list, not a wishlist.",
    summary:
      "Intern and full-time cycles are scored from your profile, company research, eligibility rules and proof coverage.",
    points: [
      "Eligibility verdicts: eligible, borderline, unknown",
      "Readiness from the skills a company targets",
      "Missing academics stay unknown, never a pass",
    ],
    accent: "#fbbf24",
  },
  {
    key: "prep",
    href: "/prep",
    label: "Prep",
    kicker: "Preparation",
    headline: "Turn skill gaps into a week you can actually run.",
    summary:
      "A weekly plan, tracked levels, mock-interview log and STAR stories, all connected to the proof in your resume.",
    points: [
      "Track-aware plans for product, consulting or balanced",
      "Company gaps with resource links",
      "Mock outcomes and STAR stories kept as evidence",
    ],
    accent: "#f472b6",
  },
  {
    key: "jd",
    href: "/jd",
    label: "Live JD",
    kicker: "Live job description",
    headline: "Read the posting before you rewrite a single line.",
    summary:
      "Paste a JD or fetch a public URL. The parser extracts requirements, tools, seniority and eligibility, then compares them with your profile.",
    points: [
      "Deterministic parse, no guessed requirements",
      "Required, preferred and mentioned skills",
      "Gap list saved only when you attach a company",
    ],
    accent: "#60a5fa",
  },
  {
    key: "tailor",
    href: "/tailor",
    label: "Tailor",
    kicker: "Tailoring",
    headline: "Two honest copies for one role.",
    summary:
      "Choose a company, page budget and source. Light edit selects what fits; full rebuild reorders and rephrases only claims you already proved.",
    points: [
      "Honesty guardrails block invented numbers, skills and tools",
      "One- and two-page ATS template output",
      "Both versions saved as snapshots",
    ],
    accent: "#c084fc",
  },
  {
    key: "tracker",
    href: "/tracker",
    label: "Tracker",
    kicker: "Application tracker",
    headline: "Every application, stage and date in one place.",
    summary:
      "Keep a private pipeline from Saved to Offer, and attach interviews, deadlines and follow-ups to a calendar.",
    points: [
      "Seven stages, changed by you",
      "Events for interviews, deadlines and follow-ups",
      "No inbox or calendar integration guesses for you",
    ],
    accent: "#2dd4bf",
  },
  {
    key: "help",
    href: "/help",
    label: "Help",
    kicker: "Help & field guide",
    headline: "The whole product, documented in plain language.",
    summary:
      "Accounts, privacy, imports, company research, JD parsing, tailoring, exports and prep, plus this walkthrough whenever you want it again.",
    points: [
      "Precise feature explanations and limits",
      "Replay the 90-second walkthrough",
      "Replay the guided tour at any time",
    ],
    accent: "#fda4af",
  },
] as const;

export const WALKTHROUGH_EVENT = "rt:walkthrough";

export type WalkthroughRequest =
  | { mode: "intro"; chapter?: number }
  | { mode: "tour"; step?: number };

export function requestWalkthrough(detail: WalkthroughRequest): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<WalkthroughRequest>(WALKTHROUGH_EVENT, { detail }),
  );
}
