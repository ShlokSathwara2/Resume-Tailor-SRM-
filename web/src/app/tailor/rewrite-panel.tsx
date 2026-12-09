"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import type {
  RewriteBullet,
  RewritePreview,
  TailorItem,
} from "@/lib/types";

import { rewriteItemAction, type RewriteActionState } from "./actions";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

const PROVIDER_LABELS: Record<string, string> = {
  deterministic: "Rules engine",
  gemini: "Gemini",
  groq: "Groq",
};

const TIME_LABELS: Record<string, string> = {
  past: "Past tense",
  present: "Present tense",
  other: "Mixed / no leading verb",
};

const STYLE_LABELS: Record<string, string> = {
  amazon: "Amazon · action + tech + outcome",
  google: "Google · X-Y-Z",
};

const KIND_LABELS: Record<string, string> = {
  education: "Education",
  experience: "Experience",
  project: "Project",
  research: "Research",
  achievement: "Achievement",
  certification: "Certification",
};

function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "violet" | "cyan" | "rose" | "amber" | "emerald";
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
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function SubmitButton({ hasResult }: { hasResult: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl border border-violet-300/25 bg-violet-300/10 px-4 text-xs font-semibold text-violet-100 transition hover:border-violet-300/40 hover:bg-violet-300/[0.14] disabled:cursor-wait disabled:opacity-60"
    >
      <span className="text-[13px] leading-none">✦</span>
      {pending
        ? "Rewriting…"
        : hasResult
          ? "Regenerate"
          : "Generate rewrites"}
    </button>
  );
}

export type ApprovedBullet = {
  index: number;
  text: string;
};

export function RewritePanel({
  item,
  companyId,
  jdId,
  approved,
  onApprovedChange,
  onClose,
}: {
  item: TailorItem;
  companyId: string;
  jdId?: string;
  approved: ApprovedBullet[];
  onApprovedChange: (bullets: ApprovedBullet[]) => void;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<RewriteActionState, FormData>(
    rewriteItemAction,
    {},
  );
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <>
      <div
        className="fixed inset-0 z-[65] bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="rewrite-drawer fixed inset-y-0 right-0 z-[70] flex w-full max-w-2xl flex-col border-l border-white/10 bg-[#0a0910]/95 shadow-[0_0_80px_rgba(0,0,0,0.6)]"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
          <div className="min-w-0">
            <p className="eyebrow">Phase 6 · Rewrite preview</p>
            <h2
              id={titleId}
              className="mt-1 truncate text-lg font-semibold tracking-tight text-white"
            >
              {item.title}
            </h2>
            <p className="mt-1 text-[11px] text-white/35">
              {item.organization ? `${item.organization} · ` : ""}
              {KIND_LABELS[item.kind] ?? item.kind}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close rewrite panel"
            className="mt-0.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-sm text-white/45 transition hover:text-white"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <form
            action={formAction}
            className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4"
          >
            <input type="hidden" name="item_id" value={item.id} />
            <input type="hidden" name="company_id" value={companyId} />
            {jdId ? <input type="hidden" name="jd_id" value={jdId} /> : null}

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <label className={labelClass}>
                Rewrite style
                <select
                  name="style"
                  defaultValue="auto"
                  className={`${fieldClass} mt-1.5`}
                >
                  <option value="auto">Auto · pick by archetype</option>
                  <option value="amazon">
                    Amazon · action + tech + outcome
                  </option>
                  <option value="google">Google · X-Y-Z</option>
                </select>
              </label>
              <SubmitButton hasResult={Boolean(state.data)} />
            </div>

            <label className="mt-3 flex cursor-pointer items-start gap-2 text-[11px] leading-5 text-white/40">
              <input
                type="checkbox"
                name="provider"
                value="deterministic"
                className="mt-0.5 h-3.5 w-3.5 rounded border-white/20 bg-white/[0.04] accent-violet-400"
              />
              Rules only — don&apos;t send this bullet to an LLM
            </label>
          </form>

          {state.error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-300/25 bg-rose-300/[0.07] px-4 py-3 text-[12px] leading-5 text-rose-100/80"
            >
              {state.error}
            </p>
          ) : null}

          {state.data ? (
            <RewriteResults
              key={`${state.data.provider}-${state.data.style}-${state.data.bullets
                .map((bullet) => bullet.suggested)
                .join("¦")}`}
              data={state.data}
              initialApproved={approved}
              onApprovedChange={onApprovedChange}
            />
          ) : (
            <div className="mt-5 space-y-3 rounded-2xl border border-dashed border-white/10 px-4 py-6">
              <p className="text-sm font-medium text-white/70">
                Side-by-side, claim-safe rewrites
              </p>
              <p className="text-[12px] leading-6 text-white/40">
                The engine can only rephrase and reorder what this item already
                claims. It will not add numbers, tools, skills or outcomes. Any
                suggestion that tries is blocked, flagged and left as the
                original.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="violet">Original vs suggested</Chip>
                <Chip tone="cyan">Edit inline</Chip>
                <Chip tone="emerald">Lock when happy</Chip>
              </div>
              <p className="text-[10px] leading-5 text-white/25">
                Nothing is written to the master resume. Locking a draft is a
                local preview action.
              </p>
            </div>
          )}
        </div>

        <footer className="border-t border-white/[0.08] px-5 py-3 text-[10px] leading-5 text-white/30">
          Preview only. Approving or locking here does not edit the master
          resume or any saved JD, and nothing is applied automatically.
        </footer>
      </div>
    </>
  );
}

function RewriteResults({
  data,
  initialApproved,
  onApprovedChange,
}: {
  data: RewritePreview;
  initialApproved: ApprovedBullet[];
  onApprovedChange: (bullets: ApprovedBullet[]) => void;
}) {
  const valid = new Set(data.bullets.map((bullet) => bullet.index));
  const blocked = new Set(
    data.bullets.filter((bullet) => bullet.blocked).map((bullet) => bullet.index),
  );
  const [edits, setEdits] = useState<Record<number, string>>(() => {
    const next: Record<number, string> = {};
    for (const bullet of initialApproved) {
      if (valid.has(bullet.index) && !blocked.has(bullet.index)) {
        next[bullet.index] = bullet.text;
      }
    }
    return next;
  });
  const [locked, setLocked] = useState<Record<number, boolean>>(() => {
    const next: Record<number, boolean> = {};
    for (const bullet of initialApproved) {
      if (valid.has(bullet.index) && !blocked.has(bullet.index)) {
        next[bullet.index] = true;
      }
    }
    return next;
  });

  function emit(
    nextLocked: Record<number, boolean>,
    nextEdits: Record<number, string>,
  ) {
    const bullets: ApprovedBullet[] = [];
    for (const bullet of data.bullets) {
      if (bullet.blocked || !nextLocked[bullet.index]) continue;
      const text = (nextEdits[bullet.index] ?? bullet.suggested).trim();
      if (text) bullets.push({ index: bullet.index, text });
    }
    onApprovedChange(bullets);
  }

  function toggleLock(index: number) {
    const nextLocked = { ...locked, [index]: !locked[index] };
    setLocked(nextLocked);
    emit(nextLocked, edits);
  }

  function reset(index: number) {
    const nextEdits = { ...edits };
    delete nextEdits[index];
    const nextLocked = { ...locked, [index]: false };
    setEdits(nextEdits);
    setLocked(nextLocked);
    emit(nextLocked, nextEdits);
  }

  return (
    <div className="mt-5 space-y-4">
      <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={data.style === "amazon" ? "amber" : "violet"}>
            {STYLE_LABELS[data.style]}
          </Chip>
          <Chip tone="cyan">{PROVIDER_LABELS[data.provider]}</Chip>
          <Chip>{TIME_LABELS[data.tense]}</Chip>
          <Chip>{data.archetype.label}</Chip>
        </div>
        <p className="mt-3 text-[11px] leading-5 text-white/40">
          <span className="text-white/25">Formula:</span> {data.formula}
        </p>
        {data.notes.length ? (
          <ul className="mt-2 space-y-1 border-t border-white/[0.06] pt-2 text-[10px] leading-5 text-white/35">
            {data.notes.map((note) => (
              <li key={note} className="before:mr-1.5 before:text-white/15 before:content-['·']">
                {note}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {data.bullets.length ? (
        data.bullets.map((bullet) => (
          <BulletCard
            key={bullet.index}
            bullet={bullet}
            draft={edits[bullet.index] ?? bullet.suggested}
            edited={
              edits[bullet.index] !== undefined &&
              edits[bullet.index] !== bullet.suggested
            }
            locked={Boolean(locked[bullet.index])}
            onDraftChange={(value) =>
              setEdits((previous) => ({ ...previous, [bullet.index]: value }))
            }
            onToggleLock={() => toggleLock(bullet.index)}
            onReset={() => reset(bullet.index)}
          />
        ))
      ) : (
        <p className="rounded-xl border border-white/[0.06] bg-black/10 px-3.5 py-3 text-[11px] text-white/30">
          This item has no bullets to rewrite.
        </p>
      )}
    </div>
  );
}

function BulletCard({
  bullet,
  draft,
  edited,
  locked,
  onDraftChange,
  onToggleLock,
  onReset,
}: {
  bullet: RewriteBullet;
  draft: string;
  edited: boolean;
  locked: boolean;
  onDraftChange: (value: string) => void;
  onToggleLock: () => void;
  onReset: () => void;
}) {
  const blocked = bullet.blocked;
  const showFlagged =
    blocked &&
    bullet.raw_suggestion !== null &&
    bullet.raw_suggestion !== bullet.suggested;

  return (
    <article
      className={`rounded-2xl border p-4 ${
        blocked
          ? "border-rose-300/25 bg-rose-300/[0.03]"
          : locked
            ? "border-cyan-300/25 bg-cyan-300/[0.03]"
            : "border-white/[0.08] bg-white/[0.02]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-white/25">
            {String(bullet.index + 1).padStart(2, "0")}
          </span>
          <Chip tone={blocked ? "rose" : "neutral"}>
            {PROVIDER_LABELS[bullet.provider] ?? bullet.provider}
          </Chip>
          {bullet.metric_present ? (
            <Chip tone="emerald">Has a metric</Chip>
          ) : (
            <Chip tone="amber">No metric</Chip>
          )}
          {edited ? <Chip tone="violet">Edited</Chip> : null}
          {locked ? <Chip tone="cyan">Locked</Chip> : null}
          {blocked ? <Chip tone="rose">Blocked</Chip> : null}
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-white/[0.06] bg-black/15 p-3">
          <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
            Original
          </p>
          <p className="mt-2 text-[12px] leading-6 text-white/55">
            {bullet.original}
          </p>
        </div>

        <div
          className={`rounded-xl border p-3 ${
            blocked
              ? "border-rose-300/20 bg-rose-300/[0.04]"
              : locked
                ? "border-cyan-300/20 bg-cyan-300/[0.04]"
                : "border-violet-300/20 bg-violet-300/[0.04]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
              Suggested
            </p>
            {locked ? (
              <span className="text-[9px] font-medium text-cyan-200/60">
                locked in preview
              </span>
            ) : null}
          </div>
          <textarea
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            readOnly={blocked || locked}
            aria-label={`Suggested rewrite for bullet ${bullet.index + 1}`}
            rows={Math.max(3, Math.ceil(draft.length / 48))}
            className="mt-2 w-full resize-y rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-2 text-[12px] leading-6 text-white/75 outline-none transition read-only:opacity-80 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
          />
          {blocked ? (
            <p className="mt-2 text-[10px] leading-5 text-rose-200/60">
              The honesty guardrail blocked this proposal, so the original is
              kept. It cannot be locked until the flagged claims are removed.
            </p>
          ) : null}
        </div>
      </div>

      {showFlagged ? (
        <div className="mt-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3">
          <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-amber-200/60">
            Flagged proposal · not applied
          </p>
          <p className="mt-1.5 text-[11px] leading-5 text-amber-100/50">
            {bullet.raw_suggestion}
          </p>
        </div>
      ) : null}

      {bullet.violations.length ? (
        <div className="mt-3 rounded-xl border border-rose-300/20 bg-rose-300/[0.05] p-3">
          <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-rose-200/60">
            Blocked claims
          </p>
          <ul className="mt-1.5 space-y-1">
            {bullet.violations.map((violation) => (
              <li
                key={`${violation.kind}-${violation.value}`}
                className="text-[10px] leading-5 text-rose-100/55"
              >
                <span className="font-semibold uppercase tracking-wide text-rose-200/70">
                  {violation.kind}
                </span>{" "}
                {violation.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {bullet.changes.length ? (
        <p className="mt-2 text-[10px] leading-5 text-white/30">
          {bullet.changes.join(" ")}
        </p>
      ) : null}

      {bullet.keyword_mirrors.length || bullet.acronym_expansions.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {bullet.keyword_mirrors.map((term) => (
            <Chip key={`mirror-${term}`} tone="violet">
              mirrored · {term}
            </Chip>
          ))}
          {bullet.acronym_expansions.map((term) => (
            <Chip key={`acronym-${term}`} tone="cyan">
              expanded · {term}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={onToggleLock}
          disabled={blocked || (!locked && !draft.trim())}
          className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
            locked
              ? "border-cyan-300/25 bg-cyan-300/10 text-cyan-100/80 hover:border-cyan-300/40"
              : "border-emerald-300/25 bg-emerald-300/10 text-emerald-100/80 hover:border-emerald-300/40"
          }`}
        >
          {locked ? "Unlock" : "Lock bullet"}
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={!edited && !locked}
          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/40 transition hover:text-white/75 disabled:opacity-25"
        >
          Reset
        </button>
        <span className="text-[9px] text-white/20">
          {locked
            ? "Draft locked for this preview only."
            : "Edit the suggestion, then lock it when it reads right."}
        </span>
      </div>
    </article>
  );
}
