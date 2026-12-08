"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

import type { PrepOutcome, PrepTaskStatus, PrepTrack } from "@/lib/types";

export const TRACK_LABELS: Record<PrepTrack, string> = {
  dsa: "DSA",
  "system-design": "System design",
  mlops: "MLOps",
  sql: "SQL",
  aptitude: "Aptitude",
  "core-cs": "Core CS",
  project: "Project",
  mock: "Mock",
  behavioural: "Behavioural",
  company: "Company",
  other: "Other",
};

const TRACK_STYLES: Record<PrepTrack, string> = {
  dsa: "border-violet-300/25 bg-violet-300/10 text-violet-200",
  "system-design": "border-cyan-300/25 bg-cyan-300/10 text-cyan-200",
  mlops: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
  sql: "border-sky-300/25 bg-sky-300/10 text-sky-200",
  aptitude: "border-amber-300/25 bg-amber-300/10 text-amber-200",
  "core-cs": "border-indigo-300/25 bg-indigo-300/10 text-indigo-200",
  project: "border-fuchsia-300/25 bg-fuchsia-300/10 text-fuchsia-200",
  mock: "border-rose-300/25 bg-rose-300/10 text-rose-200",
  behavioural: "border-orange-300/25 bg-orange-300/10 text-orange-200",
  company: "border-white/15 bg-white/[0.05] text-white/65",
  other: "border-white/10 bg-white/[0.03] text-white/45",
};

export function TrackBadge({ track }: { track: PrepTrack }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${TRACK_STYLES[track]}`}
    >
      {TRACK_LABELS[track]}
    </span>
  );
}

const OUTCOME_STYLES: Record<PrepOutcome, string> = {
  passed: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
  mixed: "border-amber-300/25 bg-amber-300/10 text-amber-200",
  failed: "border-rose-300/25 bg-rose-300/10 text-rose-200",
  pending: "border-white/10 bg-white/[0.03] text-white/45",
};

export function OutcomeBadge({ outcome }: { outcome: PrepOutcome }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${OUTCOME_STYLES[outcome]}`}
    >
      {outcome}
    </span>
  );
}

const STATUS_STYLES: Record<PrepTaskStatus, string> = {
  todo: "border-white/10 bg-white/[0.03] text-white/40",
  done: "border-emerald-300/20 bg-emerald-300/10 text-emerald-200",
  skipped: "border-amber-300/20 bg-amber-300/10 text-amber-200",
};

export function StatusBadge({ status }: { status: PrepTaskStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function LevelBars({ level }: { level: number }) {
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

export function SectionHeading({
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

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="gradient-ring card-lift rounded-2xl px-4 py-4">
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-white">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[10px] text-white/30">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-4 py-5 text-xs leading-5 text-white/35">
      {children}
    </div>
  );
}

export const SOURCE_LABELS: Record<
  "resume" | "tracked" | "both" | "none",
  string
> = {
  resume: "Resume proof",
  tracked: "Tracked",
  both: "Resume + tracked",
  none: "No evidence yet",
};

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        className ??
        "rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
      }
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
