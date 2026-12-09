"use client";

import type { CSSProperties } from "react";

import type { WalkthroughKey } from "@/lib/walkthrough";

import s from "./walkthrough.module.css";

type SceneKey = WalkthroughKey | "title" | "finale";

const COMPANY_CARDS = [
  { initial: "A", name: "Atlassian", detail: "Product · Tier 2", roles: "3 roles" },
  { initial: "Z", name: "Zoho", detail: "Product · Tier 2", roles: "5 roles" },
  { initial: "D", name: "Deloitte", detail: "Consulting · Tier 1", roles: "2 roles" },
  { initial: "M", name: "Microsoft", detail: "Product · Tier 1", roles: "4 roles" },
  { initial: "I", name: "IBM", detail: "Services · Tier 1", roles: "6 roles" },
  { initial: "C", name: "Capgemini", detail: "Consulting · Tier 1", roles: "3 roles" },
];

const SKILLS = [
  ["Python", "L4", "88%"],
  ["Postgres", "L3", "68%"],
  ["SQL", "L3", "72%"],
  ["System design", "L2", "44%"],
  ["Docker", "L2", "36%"],
];

const SAVED_ROWS = [
  {
    company: "Atlassian",
    mode: "Full rebuild",
    meta: "2 pages · 14 bullets",
    accent: true,
  },
  {
    company: "Atlassian",
    mode: "Light edit",
    meta: "2 pages · 12 bullets",
    accent: false,
  },
  {
    company: "Zoho",
    mode: "Full rebuild",
    meta: "1 page · 9 bullets",
    accent: false,
  },
];

const TARGET_ROWS = [
  { rank: "01", name: "Atlassian", role: "Backend intern", score: 86, state: "Eligible", tone: "good" },
  { rank: "02", name: "Zoho", role: "Product engineer", score: 78, state: "Eligible", tone: "good" },
  { rank: "03", name: "Deloitte", role: "Analyst intern", score: 64, state: "Unknown", tone: "warn" },
];

const WEEK = [
  ["M", 2],
  ["T", 3],
  ["W", 1],
  ["T", 2],
  ["F", 3],
  ["S", 1],
  ["S", 0],
] as const;

const HELP_CARDS = [
  ["Accounts", "Invites, recovery, privacy"],
  ["Company research", "Sourced dossiers only"],
  ["Tailoring", "Light edit vs rebuild"],
  ["Export", "PDF + DOCX checks"],
  ["Prep", "Plans, mocks, STAR"],
  ["Limits", "What the app will not do"],
];

function SceneFrame({ children }: { children: React.ReactNode }) {
  return <div className={s.scenePad}>{children}</div>;
}

function TitleScene() {
  return (
    <div className={s.titleScene}>
      <div className={s.titleHalo} aria-hidden="true" />
      <div className={s.titleMonogram}>RT</div>
      <p className={s.titleName}>Resume Tailor</p>
      <p className={s.titleSub}>Placement OS · SRMIST KTR CSE</p>
      <div className={s.titleStats}>
        <div>
          <b>611</b>
          <span>companies</span>
        </div>
        <div>
          <b>1,048</b>
          <span>roles</span>
        </div>
        <div>
          <b>9</b>
          <span>tabs</span>
        </div>
      </div>
    </div>
  );
}

function FinaleScene() {
  return (
    <div className={s.finaleScene}>
      <div className={s.finaleHalo} aria-hidden="true" />
      <div className={s.finaleCheck}>✓</div>
      <p className={s.finaleTitle}>You are ready.</p>
      <p className={s.finaleSub}>Your proof, mapped to every target.</p>
      <div className={s.finalePath}>
        <span>Resume</span>
        <i>→</i>
        <span>Targets</span>
        <i>→</i>
        <span>Tailor</span>
        <i>→</i>
        <span>Track</span>
      </div>
    </div>
  );
}

function CompaniesScene() {
  return (
    <SceneFrame>
      <div className={s.toolbar}>
        <span className={s.searchBox}>
          <i />
          Search companies, roles, skills
        </span>
        <span className={s.filterChip}>CSE only</span>
        <span className={s.filterChip}>Batch 2027</span>
      </div>
      <div className={s.companyGrid}>
        {COMPANY_CARDS.map((company, index) => (
          <div
            key={company.name}
            className={`${s.companyCard} ${
              index === 0 ? s.companyCardActive : ""
            }`}
            style={{ animationDelay: `${index * 110}ms` }}
          >
            <span className={s.companyLogo}>{company.initial}</span>
            <span className={s.companyMeta}>
              <strong>{company.name}</strong>
              <span>{company.detail}</span>
            </span>
            <span className={s.roleCount}>{company.roles}</span>
          </div>
        ))}
      </div>
      <div className={s.dossier}>
        <div className={s.dossierMain}>
          <span className={s.microLabel}>ELIGIBILITY · ATLASSIAN</span>
          <div className={s.checkRow}>
            <span className={s.passDot} />
            CGPA 7.5+
            <b>You: 8.6</b>
          </div>
          <div className={s.checkRow}>
            <span className={s.passDot} />
            No active backlogs
            <b>You: 0</b>
          </div>
          <div className={s.tagRow}>
            <span>DSA</span>
            <span>System design</span>
            <span>SQL</span>
          </div>
        </div>
        <div
          className={s.scoreRing}
          style={{ "--value": "78" } as CSSProperties}
        >
          <span>78</span>
          <small>readiness</small>
        </div>
      </div>
    </SceneFrame>
  );
}

function ResumeScene() {
  return (
    <SceneFrame>
      <div className={s.resumeSplit}>
        <div className={s.resumeSheet}>
          <div className={s.sheetHeader}>
            <strong>MASTER RESUME</strong>
            <span>6 item types</span>
          </div>
          <div className={s.resumeItem}>
            <span className={s.kindPill}>PROJECT</span>
            <strong>Placement intelligence engine</strong>
            <span className={s.textLineWide} />
            <span className={s.textLine} />
          </div>
          <div className={s.resumeItem}>
            <span className={s.kindPill}>EXPERIENCE</span>
            <strong>Backend intern · Zoho</strong>
            <span className={s.textLineWide} />
            <span className={s.textLineShort} />
          </div>
          <div className={s.resumeItem}>
            <span className={s.kindPill}>ACHIEVEMENT</span>
            <strong>Smart India Hackathon finalist</strong>
            <span className={s.textLine} />
          </div>
          <div className={s.resumeItem}>
            <span className={s.kindPill}>CERTIFICATION</span>
            <strong>AWS Cloud Practitioner</strong>
            <span className={s.textLineShort} />
          </div>
          <div className={s.metricCard}>
            <b>−42%</b>
            <span>
              review time
              <em>measured by A/B test · receipt ↗</em>
            </span>
          </div>
        </div>
        <div className={s.sideStack}>
          <div className={s.sideCard}>
            <span className={s.microLabel}>SKILL DEPTH</span>
            {SKILLS.map(([name, level, width]) => (
              <div key={name} className={s.skillRow}>
                <span className={s.skillName}>
                  {name}
                  <b>{level}</b>
                </span>
                <span className={s.skillTrack}>
                  <i style={{ width }} />
                </span>
              </div>
            ))}
            <span className={s.skillNote}>
              <span>L1 aware</span>
              <b>L4 proven</b>
            </span>
          </div>
          <div className={s.sideCard}>
            <span className={s.microLabel}>IMPORT</span>
            <div className={s.importRow}>
              <span>PDF</span>
              <span>DOCX</span>
              <span>GitHub</span>
            </div>
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}

function SavedScene() {
  return (
    <SceneFrame>
      <div className={s.savedHead}>
        <span className={s.microLabel}>SAVED RESUMES</span>
        <span className={s.frozenPill}>FROZEN SNAPSHOTS</span>
      </div>
      <div className={s.savedList}>
        {SAVED_ROWS.map((row, index) => (
          <div
            key={`${row.company}-${row.mode}`}
            className={`${s.savedRow} ${row.accent ? s.savedRowAccent : ""}`}
            style={{ animationDelay: `${index * 120}ms` }}
          >
            <span className={s.savedLock}>◆</span>
            <span className={s.savedMeta}>
              <strong>
                {row.company} · {row.mode}
              </strong>
              <span>{row.meta}</span>
            </span>
            <span className={s.fileBadge}>PDF</span>
            <span className={s.fileBadge}>DOCX</span>
          </div>
        ))}
      </div>
      <div className={s.savedNote}>
        <span className={s.noteMark}>↺</span>
        <div>
          <strong>Downloads stay stable</strong>
          <span>Later master-resume edits never change a saved copy.</span>
        </div>
      </div>
    </SceneFrame>
  );
}

function TargetsScene() {
  return (
    <SceneFrame>
      <div className={s.targetTabs}>
        <span className={s.targetTabActive}>Intern · 2027</span>
        <span className={s.targetTab}>FTE · 2028</span>
        <span className={s.targetScored}>18 scored</span>
      </div>
      <div className={s.targetList}>
        {TARGET_ROWS.map((row, index) => (
          <div
            key={row.rank}
            className={`${s.targetRow} ${
              index === 0 ? s.targetRowActive : ""
            }`}
            style={{ animationDelay: `${index * 130}ms` }}
          >
            <span className={s.targetRank}>{row.rank}</span>
            <span className={s.targetCompany}>
              <strong>{row.name}</strong>
              <span>{row.role}</span>
            </span>
            <span
              className={`${s.statePill} ${
                row.tone === "good" ? s.stateGood : s.stateWarn
              }`}
            >
              {row.state}
            </span>
            <span
              className={s.targetScore}
              style={{ "--value": String(row.score) } as CSSProperties}
            >
              {row.score}
            </span>
          </div>
        ))}
      </div>
      <div className={s.targetFoot}>
        <span>Fit</span>
        <span>Eligibility</span>
        <span>Readiness</span>
        <b>Ranked for you</b>
      </div>
    </SceneFrame>
  );
}

function PrepScene() {
  return (
    <SceneFrame>
      <div className={s.weekStrip}>
        {WEEK.map(([day, load], index) => (
          <div key={`${day}-${index}`} className={s.weekDay}>
            <span>{day}</span>
            <i className={load === 0 ? s.loadRest : load === 1 ? s.loadLight : ""} />
          </div>
        ))}
      </div>
      <div className={s.prepPanels}>
        <div className={s.prepPanel}>
          <span className={s.microLabel}>THIS WEEK</span>
          <b>14h planned</b>
          <span className={s.taskLine}>DSA · Graphs</span>
          <span className={s.taskLine}>Mock · Zoho</span>
        </div>
        <div className={s.prepPanel}>
          <span className={s.microLabel}>TOP GAP</span>
          <b>System design</b>
          <span className={s.progressTrack}>
            <i />
          </span>
          <small>L2 → L3 target</small>
        </div>
        <div className={`${s.prepPanel} ${s.starPanel}`}>
          <span className={s.microLabel}>STAR STORY</span>
          <b>Scaling the review queue</b>
          <div className={s.starTags}>
            <span>S</span>
            <span>T</span>
            <span>A</span>
            <span>R</span>
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}

function JdScene() {
  return (
    <SceneFrame>
      <div className={s.jdSplit}>
        <div className={s.jdTextCard}>
          <span className={s.microLabel}>PASTED JD</span>
          <p>
            Build backend services for a high-volume placement platform. Strong
            Python, SQL and system design expected.
          </p>
          <span className={s.textLineWide} />
          <span className={s.textLine} />
          <span className={s.textLineShort} />
          <span className={s.scanLine} />
        </div>
        <div className={s.jdResult}>
          <span className={s.microLabel}>PARSED + COMPARED</span>
          <div className={s.chipRow}>
            <span className={s.chipGood}>Python · meets</span>
            <span className={s.chipGood}>SQL · meets</span>
            <span className={s.chipGap}>System design · gap</span>
            <span className={s.chipGap}>Docker · missing</span>
          </div>
          <div className={s.gapSummary}>
            <b>4</b>
            <span>
              requirement gaps
              <br />
              2 missing skills
            </span>
          </div>
          <div className={s.confidenceRow}>
            <span>Parse confidence</span>
            <b>High</b>
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}

function TailorScene() {
  return (
    <SceneFrame>
      <div className={s.tailorTop}>
        <span className={s.microLabel}>ONE ROLE · TWO COPIES</span>
        <span className={s.pageChip}>2 pages</span>
      </div>
      <div className={s.tailorSplit}>
        <div className={s.tailorCard}>
          <span className={s.tailorBadge}>LIGHT EDIT</span>
          <div className={s.miniDoc}>
            <i />
            <i />
            <i />
            <i />
          </div>
          <small>Selects what fits. No rewrites.</small>
        </div>
        <div className={`${s.tailorCard} ${s.tailorCardAccent}`}>
          <span className={s.tailorBadge}>FULL REBUILD</span>
          <div className={s.miniDoc}>
            <i />
            <i />
            <i />
            <i />
          </div>
          <small>Reorders + safe rewrites only.</small>
        </div>
      </div>
      <div className={s.guardrail}>
        <span>✓</span>
        Numbers, skills, tools and entities must already exist
      </div>
    </SceneFrame>
  );
}

function TrackerScene() {
  return (
    <SceneFrame>
      <div className={s.trackerSplit}>
        <div className={s.pipeline}>
          <div className={s.pipeColumn}>
            <span className={s.pipeTitle}>APPLIED</span>
            <div className={s.pipeCard}>Zoho · Product</div>
          </div>
          <div className={s.pipeColumn}>
            <span className={s.pipeTitle}>INTERVIEW</span>
            <div className={`${s.pipeCard} ${s.pipeCardActive}`}>
              Atlassian · Backend
            </div>
          </div>
          <div className={s.pipeColumn}>
            <span className={s.pipeTitle}>OFFER</span>
            <div className={s.pipeGhost}>—</div>
          </div>
        </div>
        <div className={s.calendarCard}>
          <span className={s.calTitle}>December</span>
          <div className={s.calGrid}>
            {Array.from({ length: 21 }, (_, index) => (
              <i
                key={index}
                className={index === 12 ? s.calToday : undefined}
              />
            ))}
          </div>
          <div className={s.calEvent}>
            <span>10:00</span>
            Interview · Zoho
          </div>
        </div>
      </div>
    </SceneFrame>
  );
}

function HelpScene() {
  return (
    <SceneFrame>
      <div className={s.helpSearch}>
        <span>⌕</span>
        Search the field guide
      </div>
      <div className={s.helpCards}>
        {HELP_CARDS.map(([title, detail]) => (
          <div key={title} className={s.helpCard}>
            <strong>{title}</strong>
            <span>{detail}</span>
          </div>
        ))}
      </div>
      <div className={s.replayStrip}>
        <span className={s.replayIcon}>↻</span>
        <span className={s.replayMeta}>
          <strong>Replay the walkthrough</strong>
          <small>90 seconds · guided tour</small>
        </span>
        <b>Play</b>
      </div>
    </SceneFrame>
  );
}

export function ChapterScene({ scene }: { scene: SceneKey }) {
  switch (scene) {
    case "title":
      return <TitleScene />;
    case "finale":
      return <FinaleScene />;
    case "companies":
      return <CompaniesScene />;
    case "resume":
      return <ResumeScene />;
    case "resumes":
      return <SavedScene />;
    case "targets":
      return <TargetsScene />;
    case "prep":
      return <PrepScene />;
    case "jd":
      return <JdScene />;
    case "tailor":
      return <TailorScene />;
    case "tracker":
      return <TrackerScene />;
    case "help":
      return <HelpScene />;
  }
}
