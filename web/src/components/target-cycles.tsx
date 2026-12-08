import Link from "next/link";

import {
  eligibilityBadgeClass,
  eligibilityDotClass,
  eligibilityLabel,
} from "@/lib/eligibility";
import type { Target, TargetCycle } from "@/lib/types";

function batchLabel(batches: number[]): string {
  if (batches.length === 0) return "No batch history";
  return batches.join(", ");
}

function ScoreBadge({ score }: { score: number }) {
  return (
    <div className="shrink-0 text-right">
      <p className="font-mono text-2xl font-semibold tracking-tight text-white">
        {score.toFixed(1)}
      </p>
      <p className="text-[10px] uppercase tracking-[0.16em] text-white/30">
        / 100
      </p>
    </div>
  );
}

function TargetCard({ target }: { target: Target }) {
  return (
    <article className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 transition hover:border-white/[0.14] hover:bg-white/[0.045] sm:p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/20 font-mono text-xs text-white/50">
          {String(target.rank).padStart(2, "0")}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                href={`/companies/${target.company_id}`}
                className="text-base font-semibold tracking-tight text-white transition hover:text-violet-200"
              >
                {target.company_name}
              </Link>
              <p className="mt-1 text-sm text-white/65">{target.role_title}</p>
              <p className="mt-0.5 text-[11px] text-white/35">
                {target.role_family} · {target.segment} · Tier {target.tier} · seen{" "}
                {batchLabel(target.role_batches)}
              </p>
            </div>
            <ScoreBadge score={target.score} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${eligibilityBadgeClass(
                target.eligibility.status,
              )}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${eligibilityDotClass(
                  target.eligibility.status,
                )}`}
              />
              {eligibilityLabel[target.eligibility.status]}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/50">
              Comp: {target.comp_label}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-white/50">
              Readiness:{" "}
              {target.readiness_score === null
                ? "Unknown"
                : `${target.readiness_score}%`}
            </span>
            {target.comp_flag && target.comp_flag !== "ok" ? (
              <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-[10px] text-amber-200">
                {target.comp_flag === "outlier" ? "Outlier band" : "Verify band"}
              </span>
            ) : null}
            {target.researched ? (
              <span className="rounded-full border border-sky-400/20 bg-sky-400/10 px-2.5 py-1 text-[10px] text-sky-200">
                Process researched
              </span>
            ) : null}
          </div>

          <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/15 px-3.5 py-3">
            <p className="text-[11px] leading-5 text-white/45">
              <span className="text-white/65">Rule:</span>{" "}
              {target.eligibility.rule_text}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-white/40">
              {target.eligibility.reason}
            </p>
          </div>

          {target.other_roles > 0 ? (
            <p className="mt-2 text-[10px] text-white/30">
              Best of {target.other_roles + 1} CSE role options for this company
              in this cycle.
            </p>
          ) : null}

          <details className="mt-3 group">
            <summary className="cursor-pointer list-none text-[11px] font-medium text-violet-200/70 transition hover:text-violet-200">
              Why this score
              <span className="ml-1 text-white/25 group-open:hidden">+</span>
              <span className="ml-1 hidden text-white/25 group-open:inline">
                −
              </span>
            </summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {target.factors.map((factor) => (
                <div
                  key={factor.key}
                  className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.12em] text-white/35">
                      {factor.label}
                    </span>
                    <span className="font-mono text-xs text-white/70">
                      {Math.round(factor.value * 100)}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-4 text-white/35">
                    {factor.detail}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-4 text-white/25">
              Score = 100 × comp band × role fit × recurrence × eligibility ×
              prep factor. Each factor is shown as a percentage above.
            </p>
          </details>
        </div>
      </div>
    </article>
  );
}

function CycleSection({ cycle }: { cycle: TargetCycle }) {
  return (
    <section id={cycle.key} className="mt-12 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Target cycle</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            {cycle.label}
          </h2>
          <p className="mt-1 text-xs leading-5 text-white/35">
            {cycle.items.length > 0
              ? `Top ${cycle.items.length} by priority`
              : "No ranked targets"}{" "}
            from {cycle.scored_count} company/cycle targets.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[10px]">
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-emerald-200">
            {cycle.eligible_count} eligible
          </span>
          <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-2.5 py-1 text-amber-200">
            {cycle.borderline_count} borderline
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-white/45">
            {cycle.unknown_count} unknown
          </span>
          <span className="rounded-full border border-rose-400/20 bg-rose-400/10 px-2.5 py-1 text-rose-200">
            {cycle.not_eligible_count} excluded
          </span>
        </div>
      </div>

      {cycle.items.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-10 text-center">
          <p className="text-sm text-white/45">
            No CSE roles for this cycle yet. The list will populate from the
            company-role seed.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {cycle.items.map((target) => (
            <TargetCard key={`${cycle.key}-${target.company_id}`} target={target} />
          ))}
        </div>
      )}

      <p className="mt-3 text-[10px] leading-4 text-white/25">
        Not-eligible targets are excluded from the ranked list. Unknown
        eligibility stays visible with a neutral factor instead of being guessed.
        Recurrence counts every year seen; it never removes an older role.
      </p>
    </section>
  );
}

export function TargetCycles({ cycles }: { cycles: TargetCycle[] }) {
  return (
    <div>
      {cycles.map((cycle) => (
        <CycleSection key={cycle.key} cycle={cycle} />
      ))}
    </div>
  );
}
