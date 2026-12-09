"use client";

import { useActionState, useMemo, useState } from "react";

import {
  saveSkillLevelAction,
} from "@/app/prep/actions";
import type { PrepGap } from "@/lib/types";

import {
  EmptyState,
  LevelBars,
  SectionHeading,
  SOURCE_LABELS,
  StatCard,
  SubmitButton,
} from "./prep-ui";

function SkillLevelForm({ gap }: { gap: PrepGap }) {
  const [state, formAction] = useActionState(saveSkillLevelAction, {});
  const formKey = `${gap.skill_id}-${gap.tracked_level ?? 0}`;

  return (
    <form key={formKey} action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="skill_id" value={gap.skill_id} />
      <select
        name="level"
        defaultValue={gap.tracked_level ? String(gap.tracked_level) : ""}
        aria-label={`Tracked level for ${gap.name}`}
        className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-white/70 outline-none transition focus:border-violet-400/60"
      >
        <option value="">No tracked level</option>
        <option value="1">L1 · Awareness</option>
        <option value="2">L2 · Working</option>
        <option value="3">L3 · Interview-ready</option>
        <option value="4">L4 · Specialist</option>
      </select>
      <SubmitButton
        pendingLabel="Saving…"
        className="rounded-lg border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1.5 text-[10px] font-semibold text-violet-100 transition hover:border-violet-300/40 hover:bg-violet-300/10 disabled:cursor-wait disabled:opacity-50"
      >
        Save
      </SubmitButton>
      {state.error ? (
        <span role="alert" className="text-[10px] text-rose-200">
          {state.error}
        </span>
      ) : null}
      {state.ok ? (
        <span aria-live="polite" className="text-[10px] text-emerald-200/70">
          Saved
        </span>
      ) : null}
    </form>
  );
}

export function PrepGaps({ gaps }: { gaps: PrepGap[] }) {
  const [query, setQuery] = useState("");
  const [onlyGaps, setOnlyGaps] = useState(false);
  const open = gaps.filter((gap) => gap.gap > 0);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return gaps.filter((gap) => {
      if (onlyGaps && gap.gap <= 0) return false;
      if (!needle) return true;
      return (
        gap.name.toLowerCase().includes(needle) ||
        gap.category.toLowerCase().includes(needle)
      );
    });
  }, [gaps, onlyGaps, query]);

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Gap view"
        title="What the matrix says to build"
        aside={
          <span className="text-[10px] text-white/30">
            effective level = max(resume proof, tracked)
          </span>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Open gaps"
          value={open.length}
          hint={`${gaps.length} skills in the verified matrix`}
        />
        <StatCard
          label="Tracked levels"
          value={gaps.filter((gap) => gap.tracked_level).length}
          hint="Self-tracked, separate from resume proof"
        />
        <StatCard
          label="Ready"
          value={gaps.length - open.length}
          hint="Your effective level meets the target"
        />
      </div>

      <div className="flex flex-wrap items-end gap-3 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
        <label className="min-w-[220px] flex-1 text-[11px] font-medium tracking-wide text-white/50">
          Filter
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Skill or category…"
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15"
          />
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs text-white/55">
          <input
            type="checkbox"
            checked={onlyGaps}
            onChange={(event) => setOnlyGaps(event.target.checked)}
            className="accent-violet-400"
          />
          Only skills with a gap
        </label>
        <span className="text-[10px] text-white/25">
          Showing {filtered.length} of {gaps.length}
        </span>
      </div>

      {filtered.length ? (
        <div className="space-y-2">
          {filtered.map((gap) => (
            <div
              key={gap.skill_id}
              className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white/85">
                      {gap.name}
                    </p>
                    <span className="text-[10px] text-white/30">
                      {gap.category}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] text-white/30">
                      {gap.company_count}{" "}
                      {gap.company_count === 1 ? "company" : "companies"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] text-white/30">
                    <span>Target L{gap.target_level}</span>
                    <span>Resume L{gap.resume_level || "—"}</span>
                    <span>Tracked {gap.tracked_level ? `L${gap.tracked_level}` : "—"}</span>
                    <span className="text-violet-200/60">
                      {SOURCE_LABELS[gap.level_source]}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-mono text-[10px] text-white/45">
                      {gap.your_level ? `L${gap.your_level}` : "—"} → L
                      {gap.target_level}
                    </p>
                    <LevelBars level={gap.your_level} />
                  </div>
                  {gap.gap > 0 ? (
                    <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[10px] text-amber-200">
                      +{gap.gap}
                    </span>
                  ) : (
                    <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[10px] text-emerald-200">
                      Ready
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-white/25">
                    Track progress
                  </span>
                  <SkillLevelForm gap={gap} />
                </div>
                {gap.resources.length ? (
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/30">
                    <span>Start here:</span>
                    {gap.resources.slice(0, 2).map((resource) => (
                      <span key={`${gap.skill_id}-${resource.title}`}>
                        {resource.url ? (
                          <a
                            href={resource.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-violet-200/70 underline decoration-violet-300/20 underline-offset-2 transition hover:text-violet-100"
                          >
                            {resource.title}
                          </a>
                        ) : (
                          <span className="text-white/45">{resource.title}</span>
                        )}
                        {resource.cost ? (
                          <span className="ml-1 text-white/20">
                            {resource.cost}
                          </span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState>
          No skill matches that filter. Clear the filter or add a live JD to grow
          the verified matrix.
        </EmptyState>
      )}

      <p className="app-surface rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[11px] leading-5 text-white/30">
        Tracked levels are a planning signal, not resume claims. Readiness and
        target priority use the higher of your resume proof and your tracked
        level; the exported resume still only uses items and approved rewrites
        from the master resume.
      </p>
    </div>
  );
}
