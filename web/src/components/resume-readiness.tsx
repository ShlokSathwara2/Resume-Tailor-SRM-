import type { ArchetypeReadiness } from "@/lib/types";

function scoreTone(score: number): {
  text: string;
  bar: string;
  border: string;
} {
  if (score >= 80) {
    return {
      text: "text-emerald-200",
      bar: "bg-gradient-to-r from-emerald-400 to-cyan-300",
      border: "border-emerald-300/20",
    };
  }
  if (score >= 50) {
    return {
      text: "text-amber-200",
      bar: "bg-gradient-to-r from-amber-400 to-orange-300",
      border: "border-amber-300/20",
    };
  }
  return {
    text: "text-rose-200",
    bar: "bg-gradient-to-r from-rose-400 to-fuchsia-300",
    border: "border-rose-300/20",
  };
}

function ReadinessCard({ archetype }: { archetype: ArchetypeReadiness }) {
  const tone = scoreTone(archetype.score);
  const passed = archetype.checks.filter((check) => check.passed).length;

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border bg-white/[0.025] p-4 ${
        archetype.active ? tone.border : "border-white/[0.06] opacity-65"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold tracking-tight text-white">
              {archetype.label}
            </h3>
            {archetype.active ? (
              archetype.score === 100 ? (
                <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-emerald-200">
                  Ready
                </span>
              ) : null
            ) : (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-white/35">
                Not targeted
              </span>
            )}
          </div>
          <p className="mt-1 text-[10px] leading-4 text-white/30">
            {archetype.description}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-xl font-semibold tabular-nums ${tone.text}`}>
            {archetype.score}
            <span className="text-[10px] font-normal text-white/25">%</span>
          </p>
          <p className="font-mono text-[9px] text-white/25">
            {passed}/{archetype.checks.length}
          </p>
        </div>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={`h-full rounded-full ${tone.bar}`}
          style={{ width: `${archetype.score}%` }}
        />
      </div>

      <ul className="mt-3 space-y-1.5">
        {archetype.checks.map((check) => (
          <li
            key={check.label}
            className="flex gap-2 text-[10px] leading-4"
            title={check.detail}
          >
            <span
              aria-hidden="true"
              className={`mt-px inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border text-[8px] ${
                check.passed
                  ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-200"
                  : "border-white/10 bg-white/[0.03] text-white/25"
              }`}
            >
              {check.passed ? "✓" : "·"}
            </span>
            <span className="min-w-0">
              <span
                className={check.passed ? "text-white/55" : "text-white/40"}
              >
                {check.label}
              </span>
              <span className="ml-1 text-white/20">— {check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function ResumeReadiness({
  archetypes,
}: {
  archetypes: ArchetypeReadiness[];
}) {
  const active = archetypes
    .filter((archetype) => archetype.active)
    .sort((a, b) => b.score - a.score);
  const inactive = archetypes.filter((archetype) => !archetype.active);

  return (
    <section aria-labelledby="readiness-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Archetype coverage</p>
          <h2
            id="readiness-heading"
            className="mt-1 text-xl font-semibold tracking-tight text-white"
          >
            Completeness checklists
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-white/30">
            Readiness is computed from this proof bank, not typed in. A check
            passes only when an item and its skill level satisfy the bar.
          </p>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-white/30">
          {active.length} active archetypes
        </span>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {active.map((archetype) => (
          <ReadinessCard key={archetype.key} archetype={archetype} />
        ))}
      </div>

      {inactive.length ? (
        <div className="mt-4">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/25">
            Parked for later
          </p>
          <div className="mt-2 grid gap-3 lg:grid-cols-2">
            {inactive.map((archetype) => (
              <ReadinessCard key={archetype.key} archetype={archetype} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
