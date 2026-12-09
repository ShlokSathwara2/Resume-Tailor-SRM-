import type { ResumeItem, ResumeKind } from "@/lib/types";

const KIND_LABELS: Record<ResumeKind, string> = {
  education: "Education",
  experience: "Experience",
  project: "Project",
  research: "Research",
  achievement: "Achievement",
  certification: "Certification",
};

const KIND_STYLES: Record<ResumeKind, string> = {
  education: "border-cyan-300/20 bg-cyan-300/10 text-cyan-200",
  experience: "border-violet-300/25 bg-violet-300/10 text-violet-200",
  project: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
  research: "border-amber-300/20 bg-amber-300/10 text-amber-200",
  achievement: "border-fuchsia-300/20 bg-fuchsia-300/10 text-fuchsia-200",
  certification: "border-sky-300/20 bg-sky-300/10 text-sky-200",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatMonth(value: string | null): string {
  if (!value) return "";
  const [year, month] = value.split("-");
  const index = Number.parseInt(month ?? "", 10) - 1;
  return MONTHS[index] ? `${MONTHS[index]} ${year}` : year;
}

function formatRange(item: ResumeItem): string {
  const start = formatMonth(item.start_date);
  const end = item.is_current ? "Present" : formatMonth(item.end_date);
  if (start && end) return `${start} — ${end}`;
  return start || end;
}

function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Open proof";
  }
}

export function ResumeItemCard({
  item,
  deleting,
  onEdit,
  onDelete,
}: {
  item: ResumeItem;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const range = formatRange(item);
  const warnings = item.warnings;

  return (
    <article className="group relative overflow-hidden app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition hover:border-violet-300/20 hover:bg-white/[0.04]">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent opacity-0 transition group-hover:opacity-100" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${KIND_STYLES[item.kind]}`}
            >
              {KIND_LABELS[item.kind]}
            </span>
            {range ? (
              <span className="font-mono text-[10px] text-white/30">
                {range}
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 text-base font-semibold tracking-tight text-white">
            {item.title}
          </h3>
          {item.organization || item.location ? (
            <p className="mt-1 text-xs text-white/40">
              {[item.organization, item.location].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-medium text-white/55 transition hover:border-white/25 hover:text-white"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="rounded-full border border-rose-300/10 px-3 py-1.5 text-[10px] font-medium text-rose-200/55 transition hover:border-rose-300/30 hover:text-rose-100 disabled:cursor-wait disabled:opacity-40"
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {item.summary ? (
        <p className="mt-3 text-sm leading-6 text-white/55">{item.summary}</p>
      ) : null}

      {item.bullets.length ? (
        <ul className="mt-3 space-y-1.5">
          {item.bullets.map((bullet, index) => (
            <li
              key={`${item.id}-bullet-${index}`}
              className="flex gap-2 text-xs leading-5 text-white/45"
            >
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-violet-300/50" />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {item.metric ? (
        <div
          className={`mt-4 rounded-xl border px-3.5 py-3 ${
            item.metric_how_measured
              ? "border-emerald-300/15 bg-emerald-300/[0.05]"
              : "border-amber-300/25 bg-amber-300/[0.07]"
          }`}
        >
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/30">
              Proof metric
            </p>
            <p className="text-sm font-medium text-white/80">{item.metric}</p>
          </div>
          {item.metric_how_measured ? (
            <p className="mt-1 text-[11px] leading-5 text-white/40">
              {item.metric_how_measured}
            </p>
          ) : (
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-5 text-amber-200/90">
              <span aria-hidden="true">⚠</span>
              How this was measured is missing. Add it before using this proof.
            </p>
          )}
          {item.metric_link ? (
            <a
              href={item.metric_link}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-block text-[10px] font-medium text-violet-200/80 underline decoration-violet-300/25 underline-offset-4 transition hover:text-violet-100"
            >
              Open metric proof ↗
            </a>
          ) : null}
        </div>
      ) : null}

      {item.skills.length ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {item.skills.map((skill) => (
            <span
              key={skill.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] text-white/45"
            >
              {skill.name}
              <span className="font-mono text-[9px] text-violet-200/70">
                L{skill.level}
              </span>
            </span>
          ))}
        </div>
      ) : null}

      {item.tags.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <span
              key={`${item.id}-tag-${tag}`}
              className="rounded-full border border-white/[0.05] px-2 py-0.5 text-[9px] text-white/25"
            >
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3 text-[10px] text-white/30">
        {item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-white/40 transition hover:text-white/70"
          >
            Proof · {linkLabel(item.url)} ↗
          </a>
        ) : null}
        {warnings.length ? (
          <span className="inline-flex items-center gap-1.5 text-amber-200/60">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300/70" />
            {warnings.length} completeness flag
            {warnings.length === 1 ? "" : "s"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-emerald-200/50">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/70" />
            Proof complete
          </span>
        )}
      </div>
    </article>
  );
}

export { KIND_LABELS };
