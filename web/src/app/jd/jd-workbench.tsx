"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import type {
  EligibilityCheck,
  JDCompanyOption,
  JDParseResponse,
  JDRequirement,
  JDSignal,
} from "@/lib/types";

import { parseJdAction, type JDActionState } from "./actions";

const initialState: JDActionState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-[#0b0714] shadow-[0_0_30px_rgba(168,85,247,0.35)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Reading the JD…" : "Parse live JD"}
    </button>
  );
}

function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "violet" | "cyan" | "amber" | "rose" | "emerald";
}) {
  const tones: Record<string, string> = {
    neutral: "border-white/10 bg-white/[0.04] text-white/55",
    violet: "border-violet-300/20 bg-violet-300/10 text-violet-100/80",
    cyan: "border-cyan-300/20 bg-cyan-300/10 text-cyan-100/80",
    amber: "border-amber-300/20 bg-amber-300/10 text-amber-100/80",
    rose: "border-rose-300/20 bg-rose-300/10 text-rose-100/80",
    emerald: "border-emerald-300/20 bg-emerald-300/10 text-emerald-100/80",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function signalTone(signal: JDSignal): "violet" | "cyan" | "neutral" {
  if (signal === "required") return "violet";
  if (signal === "preferred") return "cyan";
  return "neutral";
}

function statusTone(
  status: JDRequirement["status"],
): "emerald" | "amber" | "rose" {
  if (status === "meets") return "emerald";
  if (status === "gap") return "amber";
  return "rose";
}

function checkTone(state: EligibilityCheck["state"]) {
  if (state === "pass") return "emerald" as const;
  if (state === "near") return "amber" as const;
  if (state === "fail") return "rose" as const;
  return "neutral" as const;
}

function verdictTone(status: string) {
  if (status === "eligible") return "emerald" as const;
  if (status === "borderline") return "amber" as const;
  if (status === "not_eligible") return "rose" as const;
  return "neutral" as const;
}

function valueOrUnknown(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === ""
    ? "Unknown"
    : String(value);
}

function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) {
  return (
    <div className="gradient-ring rounded-xl px-3 py-2.5">
      <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-semibold text-white">{value}</p>
      {detail ? (
        <p className="mt-0.5 truncate text-[10px] text-white/30">{detail}</p>
      ) : null}
    </div>
  );
}

function SectionCard({
  eyebrow,
  title,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="gradient-ring card-lift relative overflow-hidden rounded-2xl p-5">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/40 to-transparent" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
            {title}
          </h3>
        </div>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SkillGroup({
  label,
  skills,
  tone,
}: {
  label: string;
  skills: { skill_id: string; name: string }[];
  tone: "violet" | "cyan" | "neutral";
}) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
        {label} · {skills.length}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {skills.length ? (
          skills.map((skill) => (
            <Chip key={skill.skill_id} tone={tone}>
              {skill.name}
            </Chip>
          ))
        ) : (
          <span className="text-[11px] text-white/25">None extracted</span>
        )}
      </div>
    </div>
  );
}

function JdSays({ data }: { data: JDParseResponse }) {
  const { parse } = data;
  return (
    <SectionCard
      eyebrow="JD says"
      title="What the posting asks for"
      aside={
        <Chip tone={parse.confidence === "high" ? "emerald" : parse.confidence === "medium" ? "amber" : "rose"}>
          {parse.confidence} confidence
        </Chip>
      }
    >
      <div className="space-y-4">
        <SkillGroup label="Required" skills={parse.required_skills} tone="violet" />
        <SkillGroup label="Preferred" skills={parse.preferred_skills} tone="cyan" />
        <SkillGroup label="Also mentioned" skills={parse.mentioned_skills} tone="neutral" />

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Tools · {parse.tools.length}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {parse.tools.length ? (
              parse.tools.map((tool) => (
                <Chip key={tool.name} tone={signalTone(tool.signal)}>
                  {tool.name}
                  <span className="ml-1 text-[9px] opacity-60">{tool.category}</span>
                </Chip>
              ))
            ) : (
              <span className="text-[11px] text-white/25">No tools extracted</span>
            )}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Eligibility lines
          </p>
          {parse.eligibility.lines.length ? (
            <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-white/45">
              {parse.eligibility.lines.map((line) => (
                <li key={line} className="rounded-lg border border-white/[0.06] bg-black/10 px-2.5 py-1.5">
                  {line}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[11px] text-white/25">
              No explicit eligibility line found. Values stay unknown.
            </p>
          )}
        </div>
      </div>
    </SectionCard>
  );
}

function ProfileSays({ data }: { data: JDParseResponse }) {
  const { profile, comparison } = data;
  const verdict = comparison.eligibility_verdict;
  return (
    <SectionCard
      eyebrow="Profile says"
      title="Your saved facts, compared"
      aside={<Chip tone={verdictTone(verdict.status)}>{verdict.status.replace("_", " ")}</Chip>}
    >
      <div className="grid grid-cols-2 gap-2">
        <Stat label="CGPA" value={valueOrUnknown(profile.cgpa)} />
        <Stat label="Branch" value={valueOrUnknown(profile.branch)} />
        <Stat
          label="Graduation"
          value={valueOrUnknown(profile.graduation_date)}
        />
        <Stat
          label="Active backlogs"
          value={valueOrUnknown(profile.active_backlogs)}
        />
      </div>

      <div className="mt-4 rounded-xl border border-white/[0.07] bg-black/10 px-3.5 py-3">
        <p className="text-xs font-medium text-white/70">{verdict.rule_text}</p>
        <p className="mt-1 text-[11px] leading-5 text-white/40">{verdict.reason}</p>
      </div>

      <div className="mt-3 space-y-1.5">
        {verdict.checks.length ? (
          verdict.checks.map((check) => (
            <div
              key={`${check.label}-${check.required}`}
              className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-white/65">{check.label}</p>
                <p className="mt-0.5 text-[10px] text-white/30">{check.note}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-[10px] text-white/40">
                  {check.actual} / {check.required}
                </span>
                <Chip tone={checkTone(check.state)}>{check.state}</Chip>
              </div>
            </div>
          ))
        ) : (
          <p className="text-[11px] text-white/25">
            No numeric check could be built from this JD.
          </p>
        )}
      </div>
    </SectionCard>
  );
}

function MergedRequirements({ data }: { data: JDParseResponse }) {
  const { comparison } = data;
  return (
    <SectionCard
      eyebrow="Merged requirements"
      title="Live JD → company override → archetype"
      aside={
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="violet">{comparison.summary.required_count} required</Chip>
          <Chip tone="amber">{comparison.summary.gap_count} gaps</Chip>
          <Chip tone="rose">{comparison.summary.missing_count} missing</Chip>
        </div>
      }
    >
      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-[minmax(0,1fr)_56px_56px_48px_92px] gap-3 border-b border-white/[0.07] pb-2 text-[9px] font-medium uppercase tracking-[0.16em] text-white/25">
            <span>Skill</span>
            <span className="text-center">JD</span>
            <span className="text-center">You</span>
            <span className="text-center">Gap</span>
            <span className="text-right">Status</span>
          </div>
          <div className="divide-y divide-white/[0.05]">
            {comparison.requirements.map((requirement) => (
              <div
                key={requirement.skill_id}
                className="grid grid-cols-[minmax(0,1fr)_56px_56px_48px_92px] items-center gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-xs font-medium text-white/75">
                      {requirement.name}
                    </p>
                    <span className="text-[9px] text-white/25">
                      {requirement.category}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[10px] text-white/30">
                    {requirement.why}
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-wider text-white/20">
                    {comparison.source_labels[requirement.level_source] ??
                      requirement.level_source}
                    {requirement.jd_signal
                      ? ` · JD ${requirement.jd_signal}`
                      : ""}
                  </p>
                </div>
                <span className="text-center font-mono text-xs text-white/60">
                  L{requirement.target_level}
                </span>
                <span className="text-center font-mono text-xs text-white/60">
                  L{requirement.your_level}
                </span>
                <span className="text-center font-mono text-xs text-white/60">
                  {requirement.gap}
                </span>
                <div className="text-right">
                  <Chip tone={statusTone(requirement.status)}>
                    {requirement.status}
                  </Chip>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-4">
        {comparison.jd_keywords.slice(0, 28).map((keyword) => (
          <Chip key={keyword}>{keyword}</Chip>
        ))}
      </div>
    </SectionCard>
  );
}

function Results({ data }: { data: JDParseResponse }) {
  const { parse, comparison, profile } = data;
  return (
    <div className="space-y-5">
      <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Live JD read · Phase 4</p>
            <h2 className="mt-1 max-w-2xl text-2xl font-semibold tracking-tight text-white">
              {parse.title ?? "Untitled role"}
            </h2>
            <p className="mt-1 text-xs text-white/40">
              {comparison.company?.name ?? "No company selected"} ·{" "}
              {comparison.company?.segment ?? "Archetype-only comparison"} ·{" "}
              {comparison.archetype.label}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip tone={data.saved ? "emerald" : "neutral"}>
              {data.saved ? "Saved for tailoring" : "Read-only preview"}
            </Chip>
            <Chip>{parse.employment_type === "unknown" ? "Cycle unknown" : parse.employment_type.toUpperCase()}</Chip>
            <Chip>{parse.seniority}</Chip>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Required" value={comparison.summary.required_count} />
          <Stat label="Preferred" value={comparison.summary.preferred_count} />
          <Stat label="Tools" value={comparison.summary.tool_count} />
          <Stat
            label="Your gaps"
            value={comparison.summary.gap_count}
            detail={`${comparison.summary.missing_count} missing`}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-white/40 sm:grid-cols-4">
          <p>
            <span className="text-white/25">Location </span>
            {parse.location ?? "Unknown"}
          </p>
          <p>
            <span className="text-white/25">Mode </span>
            {parse.work_mode}
          </p>
          <p>
            <span className="text-white/25">CGPA cutoff </span>
            {parse.eligibility.min_cgpa ?? "Unknown"}
          </p>
          <p>
            <span className="text-white/25">Backlogs </span>
            {parse.eligibility.max_backlogs ?? "Unknown"}
          </p>
        </div>

        {parse.warnings.length ? (
          <div className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] px-3.5 py-2.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-amber-200/60">
              Parser notes
            </p>
            <ul className="mt-1 space-y-0.5 text-[11px] leading-5 text-amber-100/60">
              {parse.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <JdSays data={data} />
        <ProfileSays data={data} />
      </div>

      <MergedRequirements data={data} />

      {comparison.company && data.parse_id ? (
        <Link
          href={`/tailor?company=${comparison.company.id}&jd=${data.parse_id}&pages=1`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-300/20 bg-gradient-to-r from-violet-500/25 via-fuchsia-500/15 to-cyan-400/15 px-4 py-3 text-sm font-semibold text-violet-100 shadow-[0_0_24px_rgba(168,85,247,0.16)] transition hover:border-violet-300/40 hover:text-white"
        >
          Tailor the master resume for this JD{" "}
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}

      <p className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3 text-[11px] leading-5 text-cyan-100/50">
        Read-only. This view compares the live JD with your saved profile and the
        stored company archetype. It does not edit, overwrite or delete your
        master resume. Tailoring will create a separate company-specific copy in
        the next phase.
      </p>
      <p className="text-[10px] text-white/20">
        Compared against profile updated{" "}
        {profile.updated_at ? new Date(profile.updated_at).toLocaleString() : "never"}.
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/40 to-transparent" />
      <p className="eyebrow">Phase 4 · Live JD</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
        Paste the posting. See the delta.
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-white/45">
        The parser extracts required and preferred skills, tools, seniority,
        intern or full-time cycle, location and eligibility lines. It merges the
        live JD over the company override, then the archetype baseline. Every
        value that is missing stays Unknown.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          ["01", "Read", "Required vs preferred, tools, cycle, location."],
          ["02", "Merge", "JD > company override > archetype > default."],
          ["03", "Compare", "JD says vs profile says. Read-only."],
        ].map(([index, title, copy]) => (
          <div
            key={index}
            className="gradient-ring rounded-2xl p-4"
          >
            <p className="font-mono text-[10px] text-violet-200/50">{index}</p>
            <p className="mt-2 text-sm font-medium text-white/75">{title}</p>
            <p className="mt-1 text-[11px] leading-5 text-white/35">{copy}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-amber-300/15 bg-amber-300/[0.04] px-4 py-3 text-[11px] leading-5 text-amber-100/50">
        Unparseable text fails loudly with a 422 instead of guessing. Use the
        full JD, not a one-line summary. Ten real portal JDs are covered by the
        parser tests.
      </div>
    </div>
  );
}

export function JdWorkbench({
  companies,
  initialCompanyId,
}: {
  companies: JDCompanyOption[];
  initialCompanyId?: string;
}) {
  const [state, formAction] = useActionState(parseJdAction, initialState);
  const [mode, setMode] = useState<"text" | "url">("text");
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.data) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [state.data]);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] xl:items-start">
      <form
        action={formAction}
        className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6 xl:sticky xl:top-24"
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/50 to-transparent" />
        <p className="eyebrow">Input</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
          Read a live job description
        </h2>
        <p className="mt-1 text-xs leading-5 text-white/35">
          Paste the full text or a direct job-posting URL. The parser is
          deterministic and conservative; it will fail loudly rather than guess.
        </p>

        {state.error ? (
          <p
            role="alert"
            aria-live="polite"
            className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm leading-5 text-rose-200"
          >
            {state.error}
          </p>
        ) : null}

        <input type="hidden" name="mode" value={mode} />

        <div className="mt-5 grid gap-4">
          <label className={labelClass}>
            Company context
            <select
              name="company_id"
              defaultValue={initialCompanyId ?? ""}
              className={`${fieldClass} mt-1.5`}
            >
              <option value="">No company — archetype only</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  Tier {company.tier} · {company.name} — {company.segment}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[10px] leading-4 text-white/25">
              Optional. A company adds its stored skill overrides and saves the
              parse for the tailoring phase.
            </span>
          </label>

          <label className={labelClass}>
            Role title (optional)
            <input
              name="title_hint"
              type="text"
              maxLength={200}
              placeholder="e.g. Software Engineer Intern"
              className={`${fieldClass} mt-1.5`}
            />
            <span className="mt-1 block text-[10px] leading-4 text-white/25">
              Only needed when the pasted text does not contain the role title.
            </span>
          </label>

          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
            {(["text", "url"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMode(option)}
                className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                  mode === option
                    ? "bg-white/[0.08] text-white shadow-[0_0_18px_rgba(168,85,247,0.12)]"
                    : "text-white/35 hover:text-white/60"
                }`}
              >
                {option === "text" ? "Paste text" : "Fetch URL"}
              </button>
            ))}
          </div>

          {mode === "text" ? (
            <label className={labelClass}>
              Job description
              <textarea
                name="text"
                rows={14}
                required
                placeholder={
                  "Paste the complete JD here…\n\nInclude the requirements / qualifications section, location, and any CGPA or backlog lines."
                }
                className={`${fieldClass} mt-1.5 resize-y font-mono text-[11px] leading-5`}
              />
            </label>
          ) : (
            <label className={labelClass}>
              Job-posting URL
              <input
                name="url"
                type="url"
                required
                placeholder="https://company.example/careers/job/123"
                className={`${fieldClass} mt-1.5`}
              />
              <span className="mt-1 block text-[10px] leading-4 text-white/25">
                Public http(s) URLs only. Private and reserved network addresses
                are rejected. If the page is script-rendered, paste the text
                instead.
              </span>
            </label>
          )}

          <SubmitButton />
        </div>

        <div className="mt-5 border-t border-white/[0.06] pt-4 text-[10px] leading-5 text-white/25">
          Read-only comparison. Your master resume stays untouched. A parse is
          saved only when a company is selected and the writer is configured.
        </div>
      </form>

      <div ref={resultsRef} className="scroll-mt-24">
        {state.data ? <Results data={state.data} /> : <EmptyState />}
      </div>
    </div>
  );
}
