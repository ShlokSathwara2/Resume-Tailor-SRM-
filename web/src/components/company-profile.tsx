import Link from "next/link";
import type { ReactNode } from "react";

import {
  eligibilityBadgeClass,
  eligibilityDotClass,
  eligibilityLabel,
} from "@/lib/eligibility";
import type {
  CompanyProfile,
  CompanySkill,
  CompBand,
  ProcessNote,
} from "@/lib/types";

const sourceLabels: Record<string, string> = {
  "official-company": "Official company",
  "recruiter-guide": "Recruiter guide",
  "portal-jd": "Portal JD",
  "candidate-report": "Candidate report",
  "user-provided": "User-provided",
  inferred: "Inferred",
};

const confidenceStyles: Record<string, string> = {
  high: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
  medium: "border-amber-300/25 bg-amber-300/10 text-amber-200",
  low: "border-rose-300/25 bg-rose-300/10 text-rose-200",
};

const flagStyles: Record<string, string> = {
  ok: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
  verify: "border-amber-300/20 bg-amber-300/10 text-amber-200",
  outlier: "border-rose-300/20 bg-rose-300/10 text-rose-200",
};

const levelSourceLabels: Record<string, string> = {
  resume: "Resume proof",
  tracked: "Tracked",
  both: "Resume + tracked",
  none: "No evidence",
};

const stipendFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

function formatDate(value: string | null): string {
  if (!value) return "Unknown";
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function sourceLabel(value: string): string {
  return (
    sourceLabels[value] ??
    value.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function SourceTag({
  sourceType,
  confidence,
  lastVerified,
  sourceRef,
}: {
  sourceType: string;
  confidence?: string;
  lastVerified?: string | null;
  sourceRef?: string | null;
}) {
  return (
    <span
      className="inline-flex flex-wrap items-center gap-1.5 text-[10px] text-white/35"
      title={sourceRef ?? undefined}
    >
      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5">
        {sourceLabel(sourceType)}
      </span>
      {confidence ? (
        <span
          className={`rounded-full border px-2 py-0.5 ${
            confidenceStyles[confidence] ?? confidenceStyles.low
          }`}
        >
          {confidence}
        </span>
      ) : null}
      {lastVerified ? <span>{formatDate(lastVerified)}</span> : null}
    </span>
  );
}

function Unknown({ children }: { children: string }) {
  return (
    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-3 text-xs leading-5 text-white/35">
      <span className="font-medium text-white/55">Unknown.</span> {children}
    </div>
  );
}

function LevelBars({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`L${level}`}>
      {[1, 2, 3, 4].map((value) => (
        <span
          key={value}
          className={`h-1.5 w-4 rounded-full ${
            value <= level
              ? "bg-violet-300/80 shadow-[0_0_7px_rgba(196,181,253,0.4)]"
              : "bg-white/10"
          }`}
        />
      ))}
    </span>
  );
}

function formatBand(band: CompBand): string {
  const low = band.low;
  const high = band.high;
  if (low == null && high == null) return "Unknown";

  if (band.kind === "ctc_lpa") {
    const value =
      low == null
        ? `${high}`
        : high == null || low === high
          ? `${low}`
          : `${low}–${high}`;
    return `${value} LPA`;
  }

  if (low != null && high != null && low !== high) {
    return `₹${stipendFormatter.format(low)}–₹${stipendFormatter.format(high)}/month`;
  }
  const amount = low ?? high;
  return amount == null
    ? "Unknown"
    : `₹${stipendFormatter.format(amount)}/month`;
}

function SectionHeading({
  eyebrow,
  title,
  aside,
}: {
  eyebrow: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
          {title}
        </h2>
      </div>
      {aside}
    </div>
  );
}

function ProcessNoteCard({ note }: { note: ProcessNote }) {
  return (
    <div className="relative app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-white/85">{note.stage}</p>
          <p className="mt-1 text-xs leading-5 text-white/50">{note.detail}</p>
        </div>
        <SourceTag
          sourceType={note.source_type}
          confidence={note.confidence}
          lastVerified={note.last_verified}
          sourceRef={note.source_ref}
        />
      </div>
      {note.platform || note.duration ? (
        <div className="mt-3 flex flex-wrap gap-2 text-[10px] text-white/40">
          {note.platform ? (
            <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1">
              Platform: {note.platform}
            </span>
          ) : null}
          {note.duration ? (
            <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-1">
              Duration: {note.duration}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SkillDetails({ skill }: { skill: CompanySkill }) {
  const proof = skill.evidence ?? [];
  return (
    <details className="group">
      <summary className="cursor-pointer list-none">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-white/80 group-open:text-violet-200">
            {skill.name}
          </span>
          <span className="text-[10px] text-white/30">{skill.category}</span>
        </span>
      </summary>
      <div className="mt-3 space-y-3 border-t border-white/[0.06] pt-3 text-xs leading-5 text-white/45">
        <p>{skill.why}</p>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-white/30">
            Your proof
          </p>
          {proof.length ? (
            <ul className="mt-1.5 space-y-2">
              {proof.map((evidence) => (
                <li
                  key={evidence.id}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2"
                >
                  <p className="text-[11px] font-medium text-white/65">
                    {evidence.title}
                  </p>
                  <p className="text-[9px] uppercase tracking-[0.12em] text-white/25">
                    {evidence.kind}
                  </p>
                  {evidence.bullet ? (
                    <p className="mt-1 text-[11px] leading-5 text-white/40">
                      {evidence.bullet}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-[11px] text-white/30">
              No linked master-resume evidence yet. Prove this in a project or
              track it in Prep; do not add the keyword without proof.
            </p>
          )}
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {[1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={`rounded-lg border px-2.5 py-2 ${
                level === skill.target_level
                  ? "border-violet-300/25 bg-violet-300/[0.07]"
                  : "border-white/[0.06] bg-white/[0.015]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wider text-white/35">
                L{level}
                {level === skill.target_level ? " · target" : ""}
              </p>
              <p className="mt-1 text-[11px] leading-4 text-white/45">
                {skill.levels[String(level)] ?? "No rubric published."}
              </p>
            </div>
          ))}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-white/30">
            Resources
          </p>
          {skill.resources.length ? (
            <ul className="mt-1.5 space-y-1">
              {skill.resources.map((resource, index) => (
                <li key={`${resource.title}-${index}`}>
                  {resource.url ? (
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-violet-200/80 underline decoration-violet-300/20 underline-offset-2 transition hover:text-violet-100"
                    >
                      {resource.title}
                    </a>
                  ) : (
                    <span className="text-white/55">{resource.title}</span>
                  )}
                  {resource.cost ? (
                    <span className="ml-2 text-[10px] text-white/25">
                      {resource.cost}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-white/30">No resources published.</p>
          )}
        </div>
      </div>
    </details>
  );
}

export function CompanyProfileView({ profile }: { profile: CompanyProfile }) {
  const leadItems = profile.lead_items ?? [];
  const linkedStories = profile.linked_stories ?? [];
  const nextGaps = profile.skills
    .filter((skill) => skill.gap > 0)
    .sort(
      (left, right) =>
        right.gap - left.gap ||
        right.target_level - left.target_level ||
        left.name.localeCompare(right.name),
    )
    .slice(0, 3);
  const researched = profile.process_notes.length > 0;
  const trackedSkills = profile.skills.filter(
    (skill) => skill.tracked_level != null,
  ).length;
  const valuesNotes = profile.process_notes.filter((note) =>
    /value|behav|leadership/i.test(note.stage),
  );

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Readiness against matrix
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
            {profile.readiness_score == null
              ? "Unknown"
              : `${profile.readiness_score}%`}
          </p>
          <p className="mt-1 text-[10px] text-white/30">
            {profile.readiness_total
              ? `${profile.readiness_earned} / ${profile.readiness_total} weighted levels · tracked included`
              : "No verified skill matrix yet"}
          </p>
        </div>
        <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Tracked prep
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
            {trackedSkills}
          </p>
          <p className="mt-1 text-[10px] text-white/30">
            Skills with a self-tracked level layered on resume proof
          </p>
        </div>
        <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Process research
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
            {researched ? `${profile.process_notes.length} notes` : "Unknown"}
          </p>
          <p className="mt-1 text-[10px] text-white/30">
            {researched
              ? "Source and confidence shown per line"
              : "No verified process notes yet"}
          </p>
        </div>
        <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Resume keywords
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
            {profile.resume_keywords.length || "Unknown"}
          </p>
          <p className="mt-1 text-[10px] text-white/30">
            Mirror terms only where the proof is real
          </p>
        </div>
      </div>

      <section className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5 sm:p-6">
        <SectionHeading
          eyebrow="Snapshot"
          title="What the dataset knows"
          aside={
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-white/35">
              Tier {profile.tier} · {profile.segment}
            </span>
          }
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/30">
              Batches seen
            </p>
            <p className="mt-1 text-sm font-medium text-white/80">
              {profile.batches.length
                ? profile.batches.join(" · ")
                : "Unknown"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/30">
              Listings / JDs
            </p>
            <p className="mt-1 text-sm font-medium text-white/80">
              {profile.listings_count} / {profile.jd_count}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/30">
              Roles seen
            </p>
            <p className="mt-1 text-sm font-medium text-white/80">
              {profile.roles.length || "Unknown"}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-white/30">
              Also listed as
            </p>
            <p className="mt-1 truncate text-sm font-medium text-white/80">
              {profile.aliases.length
                ? profile.aliases.slice(0, 2).join(" · ")
                : "None"}
            </p>
          </div>
        </div>
        {profile.notes ? (
          <p className="mt-4 text-xs leading-5 text-white/40">{profile.notes}</p>
        ) : null}
      </section>

      <section>
        <SectionHeading
          eyebrow="Prep"
          title="Skills to build"
          aside={
            <span className="text-[10px] text-white/30">
              Effective level = max(resume proof, tracked) · dataset is read-only
            </span>
          }
        />
        {profile.skills.length ? (
          <>
            <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
              <table className="min-w-[920px] w-full border-collapse text-left text-xs">
                <thead className="bg-white/[0.035] text-[10px] uppercase tracking-[0.14em] text-white/30">
                  <tr>
                    <th className="px-4 py-3 font-medium">Skill</th>
                    <th className="px-4 py-3 font-medium">Target</th>
                    <th className="px-4 py-3 font-medium">Your level</th>
                    <th className="px-4 py-3 font-medium">Evidence</th>
                    <th className="px-4 py-3 font-medium">Gap</th>
                    <th className="px-4 py-3 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.skills.map((skill) => {
                    const evidence = skill.evidence ?? [];
                    return (
                    <tr
                      key={skill.skill_id}
                      className="border-t border-white/[0.06] align-top"
                    >
                      <td className="max-w-md px-4 py-3">
                        <SkillDetails skill={skill} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <LevelBars level={skill.target_level} />
                          <span className="font-mono text-[10px] text-white/40">
                            L{skill.target_level}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-white/55">
                        <p>{skill.your_level ? `L${skill.your_level}` : "—"}</p>
                        <p className="mt-1 text-[9px] text-white/30">
                          {levelSourceLabels[skill.level_source] ?? "No evidence"}
                        </p>
                        {skill.resume_level || skill.tracked_level ? (
                          <p className="mt-0.5 text-[9px] text-white/25">
                            Resume L{skill.resume_level || "—"} · Tracked{" "}
                            {skill.tracked_level ? `L${skill.tracked_level}` : "—"}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {evidence.length ? (
                          <div>
                            <p className="text-[10px] text-white/45">
                              {evidence.length} linked{" "}
                              {evidence.length === 1 ? "item" : "items"}
                            </p>
                            <p className="mt-0.5 max-w-44 truncate text-[10px] text-white/30">
                              {evidence[0]?.title}
                            </p>
                          </div>
                        ) : (
                          <span className="text-white/25">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {skill.gap > 0 ? (
                          <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[10px] text-amber-200">
                            +{skill.gap}
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[10px] text-emerald-200">
                            Ready
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <SourceTag
                          sourceType={skill.source_type}
                          confidence={skill.confidence}
                          lastVerified={skill.last_verified}
                          sourceRef={skill.source_ref}
                        />
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-white/70">Next gaps</p>
                <p className="text-[10px] text-white/30">
                  Weighted readiness = Σ min(your level, target) / Σ target
                </p>
              </div>
              {nextGaps.length ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {nextGaps.map((skill) => (
                    <span
                      key={skill.skill_id}
                      className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-3 py-1 text-[11px] text-violet-100/80"
                    >
                      {skill.name} · L{skill.your_level} → L
                      {skill.target_level}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-emerald-200/70">
                  No gaps against the verified matrix.
                </p>
              )}
            </div>
          </>
        ) : (
          <Unknown>
            No verified JD skill matrix for this company. Use the archetype
            playbook and a live JD when one is available.
          </Unknown>
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="Resume angle"
          title="Keywords to mirror"
          aside={
            <span className="text-[10px] text-white/30">
              Exact terms from the verified matrix
            </span>
          }
        />
        {profile.resume_keywords.length ? (
          <div className="flex flex-wrap gap-2">
            {profile.resume_keywords.map((keyword) => (
              <span
                key={keyword}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/60"
              >
                {keyword}
              </span>
            ))}
          </div>
        ) : (
          <Unknown>
            No keyword bank for this company yet. Do not invent keywords without
            a JD or a verified requirement.
          </Unknown>
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="Proof of work"
          title="Lead with these master-resume items"
          aside={
            <Link
              href={`/tailor?company=${profile.id}`}
              className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
            >
              Tailor with this dossier →
            </Link>
          }
        />
        {leadItems.length ? (
          <>
            <div className="grid gap-3 lg:grid-cols-3">
              {leadItems.map((item) => (
                <div
                  key={item.id}
                  className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"
                >
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-white/25">
                    {item.kind}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white/80">
                    {item.title}
                  </p>
                  {item.organization ? (
                    <p className="mt-0.5 text-[10px] text-white/35">
                      {item.organization}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {item.matched_skills.map((skill) => (
                      <span
                        key={`${item.id}-${skill}`}
                        className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/45"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-white/25">
                    Best mapped level L{item.level} · covers{" "}
                    {item.matched_skills.length} target
                    {item.matched_skills.length === 1 ? "" : "s"}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] leading-4 text-white/25">
              These are existing master-resume items, ranked by how many of this
              company&apos;s targets they already prove. Tailoring still renders
              only approved items and rewrites.
            </p>
          </>
        ) : (
          <Unknown>
            No master-resume item maps to this company&apos;s skill targets yet.
            Add real project or experience proof in the master resume first.
          </Unknown>
        )}
      </section>

      <section>
        <SectionHeading
          eyebrow="Behavioural / values"
          title="Stories to rehearse"
          aside={
            <Link
              href={`/prep?tab=stories&company=${profile.id}`}
              className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
            >
              Open story bank →
            </Link>
          }
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Values / behavioural notes
            </p>
            {valuesNotes.length ? (
              <div className="space-y-3">
                {valuesNotes.map((note) => (
                  <ProcessNoteCard
                    key={`values-${note.stage}-${note.detail}`}
                    note={note}
                  />
                ))}
              </div>
            ) : (
              <Unknown>
                No verified values or behavioural stage for this company yet. Do
                not invent Leadership Principles or a values loop.
              </Unknown>
            )}
          </div>
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Linked stories
            </p>
            {linkedStories.length ? (
              <div className="space-y-2">
                {linkedStories.map((story) => (
                  <div
                    key={story.id}
                    className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-medium text-white/70">
                        {story.title}
                      </p>
                      {story.value ? (
                        <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2 py-0.5 text-[9px] text-violet-200/75">
                          {story.value}
                        </span>
                      ) : null}
                    </div>
                    {story.resume_item_title ? (
                      <p className="mt-1 text-[10px] text-white/30">
                        Proof · {story.resume_item_title}
                      </p>
                    ) : null}
                    {story.resume_bullet ? (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-white/40">
                        {story.resume_bullet}
                      </p>
                    ) : null}
                    {story.tags.length ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {story.tags.map((tag) => (
                          <span
                            key={`${story.id}-${tag}`}
                            className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/30"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <Unknown>
                No story is linked to this company yet. Add a STAR story in the
                story bank and tag this company or its value.
              </Unknown>
            )}
          </div>
        </div>
      </section>

      <section>
        <SectionHeading
          eyebrow="Process"
          title="Interview notes"
          aside={
            researched ? (
              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2.5 py-1 text-[10px] text-emerald-200">
                Research available
              </span>
            ) : (
              <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2.5 py-1 text-[10px] text-amber-200">
                Research pending
              </span>
            )
          }
        />
        {profile.process_notes.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {profile.process_notes.map((note) => (
              <ProcessNoteCard key={`${note.stage}-${note.detail}`} note={note} />
            ))}
          </div>
        ) : (
          <Unknown>
            No verified process notes yet. This is expected for tier-2 and
            tier-3 companies; tier-1 dossiers are added as research is completed.
          </Unknown>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
          <SectionHeading eyebrow="Compensation" title="Package bands" />
          {profile.comp_bands.length ? (
            <div className="space-y-2">
              {profile.comp_bands.map((band, index) => (
                <div
                  key={`${band.kind}-${band.batch}-${index}`}
                  className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium text-white/80">
                      {formatBand(band)}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider ${
                          flagStyles[band.flag] ?? flagStyles.verify
                        }`}
                      >
                        {band.flag}
                      </span>
                      <span className="font-mono text-[10px] text-white/30">
                        {band.batch ?? "batch unknown"}
                      </span>
                    </div>
                  </div>
                  {band.notes ? (
                    <p className="mt-1 text-[11px] leading-5 text-white/35">
                      {band.notes}
                    </p>
                  ) : null}
                  <p className="mt-2 text-[10px] text-white/25">
                    Source: {sourceLabel(band.source_type)} · never merged with
                    portal listings
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <Unknown>
              No verified package band. The portal does not publish CTC; do not
              infer a number.
            </Unknown>
          )}
        </section>

        <section className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
          <SectionHeading
            eyebrow="Eligibility"
            title="Your verdict"
            aside={
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${eligibilityBadgeClass(
                  profile.eligibility_verdict.status,
                )}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${eligibilityDotClass(
                    profile.eligibility_verdict.status,
                  )}`}
                />
                {eligibilityLabel[profile.eligibility_verdict.status]}
              </span>
            }
          />
          <div className="space-y-3">
            <p className="text-lg font-semibold tracking-tight text-white">
              {profile.eligibility_verdict.rule_text}
            </p>
            <p className="text-xs leading-5 text-white/50">
              {profile.eligibility_verdict.reason}
            </p>

            {profile.eligibility_verdict.checks.length ? (
              <div className="grid gap-1.5">
                {profile.eligibility_verdict.checks.map((check, index) => {
                  const styles =
                    check.state === "pass"
                      ? "border-emerald-300/15 bg-emerald-300/[0.05] text-emerald-100/80"
                      : check.state === "near"
                        ? "border-amber-300/15 bg-amber-300/[0.05] text-amber-100/80"
                        : check.state === "fail"
                          ? "border-rose-300/15 bg-rose-300/[0.05] text-rose-100/80"
                          : "border-white/[0.07] bg-white/[0.02] text-white/45";
                  return (
                    <div
                      key={`${check.label}-${index}`}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[11px] ${styles}`}
                    >
                      <span className="font-medium">{check.label}</span>
                      <span className="font-mono text-[10px]">
                        {check.actual} vs {check.required}
                      </span>
                      <span className="text-[10px] opacity-75">
                        {check.note}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {profile.eligibility?.notes ? (
              <p className="text-xs leading-5 text-white/45">
                {profile.eligibility.notes}
              </p>
            ) : null}
            {profile.eligibility ? (
              <SourceTag
                sourceType={profile.eligibility.source_type}
                lastVerified={profile.eligibility.last_verified}
              />
            ) : null}
            <p className="text-[10px] leading-4 text-white/25">
              Compared with your saved academic profile.{" "}
              <Link
                href="/targets"
                className="font-medium text-violet-200/70 transition hover:text-violet-200"
              >
                Edit inputs and see target lists →
              </Link>
            </p>
          </div>
        </section>
      </div>

      <section>
        <SectionHeading
          eyebrow="Roles"
          title="Roles seen at SRM"
          aside={
            <span className="text-[10px] text-white/30">
              Batch is informational, never a recency cutoff
            </span>
          }
        />
        {profile.roles.length ? (
          <div className="overflow-x-auto rounded-2xl border border-white/[0.08]">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
              <thead className="bg-white/[0.035] text-[10px] uppercase tracking-[0.14em] text-white/30">
                <tr>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Batch</th>
                  <th className="px-4 py-3 font-medium">Cycle</th>
                  <th className="px-4 py-3 font-medium">Family</th>
                  <th className="px-4 py-3 font-medium">JD</th>
                </tr>
              </thead>
              <tbody>
                {profile.roles.map((role, index) => (
                  <tr
                    key={`${role.batch}-${role.title}-${index}`}
                    className="border-t border-white/[0.06]"
                  >
                    <td className="px-4 py-3 text-white/70">{role.title}</td>
                    <td className="px-4 py-3 font-mono text-[10px] text-white/35">
                      {role.batch}
                    </td>
                    <td className="px-4 py-3 text-white/45">{role.cycle}</td>
                    <td className="px-4 py-3 text-white/45">
                      {role.role_family}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] ${
                          role.has_jd
                            ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200"
                            : "border-white/10 bg-white/[0.03] text-white/30"
                        }`}
                      >
                        {role.has_jd ? "JD" : "No JD"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Unknown>No roles were recorded for this company.</Unknown>
        )}
      </section>
    </div>
  );
}
