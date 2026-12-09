"use client";

import { useState, useTransition } from "react";

import type {
  ResumeItemInput,
  ResumeKind,
  UploadDetail,
  UploadDraftItem,
  UploadRecheckResult,
} from "@/lib/types";

import {
  importReviewedItemsAction,
  recheckUploadAction,
} from "../../upload-actions";

type Draft = {
  include: boolean;
  kind: ResumeKind;
  title: string;
  organization: string;
  startMonth: string;
  endMonth: string;
  isCurrent: boolean;
  summary: string;
  bulletsText: string;
  url: string;
  datesText: string;
};

const KINDS: { value: ResumeKind; label: string }[] = [
  { value: "education", label: "Education" },
  { value: "experience", label: "Experience" },
  { value: "project", label: "Project" },
  { value: "research", label: "Research" },
  { value: "achievement", label: "Achievement" },
  { value: "certification", label: "Certification" },
];

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass = "block text-[10px] font-medium tracking-wide text-white/40";

function monthValue(value: string | null): string {
  return value ? value.slice(0, 7) : "";
}

function toDraft(item: UploadDraftItem): Draft {
  return {
    include: true,
    kind: item.kind,
    title: item.title,
    organization: item.organization ?? "",
    startMonth: monthValue(item.start_date),
    endMonth: monthValue(item.end_date),
    isCurrent: Boolean(item.is_current),
    summary: item.summary ?? "",
    bulletsText: (item.bullets ?? []).join("\n"),
    url: item.url ?? "",
    datesText: item.dates_text ?? "",
  };
}

function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function RecheckPanel({
  uploadId,
  onResult,
}: {
  uploadId: string;
  onResult: (result: UploadRecheckResult) => void;
}) {
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function run() {
    setError(null);
    start(async () => {
      const response = await recheckUploadAction(uploadId);
      if (response.error || !response.result) {
        setError(response.error ?? "The AI review returned no draft.");
        return;
      }
      onResult(response.result);
    });
  }

  return (
    <details className="group rounded-2xl border border-violet-300/15 bg-violet-300/[0.03] px-4 py-3">
      <summary className="cursor-pointer text-[11px] font-medium text-violet-100/60 transition hover:text-violet-50">
        Optional: re-check this draft with AI
      </summary>
      <p className="mt-3 text-[11px] leading-5 text-white/40">
        Sends the extracted text to this deployment&apos;s configured AI
        provider (Gemini or Groq). The response replaces the draft on this
        screen only; nothing is saved until you review and import it. AI output
        can be wrong or invent details, so compare every field with your file.
      </p>
      <label className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-white/50">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-violet-400"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
        />
        I understand the extracted resume text will leave this app for the
        configured AI provider.
      </label>
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[11px] text-rose-200"
        >
          {error}
        </p>
      ) : null}
      <div className="mt-3">
        <button
          type="button"
          onClick={run}
          disabled={!consent || pending}
          className="rounded-full border border-violet-300/25 bg-violet-300/[0.08] px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-200/45 hover:bg-violet-300/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "AI is reading the file…" : "Re-check with AI"}
        </button>
      </div>
    </details>
  );
}

export function UploadReview({ upload }: { upload: UploadDetail }) {
  const parsedItems = upload.parsed.items ?? [];
  const warnings = upload.parsed.warnings ?? [];
  const skills = upload.parsed.skills ?? [];
  const [drafts, setDrafts] = useState<Draft[]>(parsedItems.map(toDraft));
  const [error, setError] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState<string[]>([]);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [pending, startImport] = useTransition();
  const selectedCount = drafts.filter((draft) => draft.include).length;

  function applyRecheck(result: UploadRecheckResult) {
    setDrafts(result.items.map(toDraft));
    setAiNotes(result.notes);
    setAiProvider(result.provider);
    setError(null);
  }

  function update(index: number, patch: Partial<Draft>) {
    setDrafts((current) =>
      current.map((draft, position) =>
        position === index ? { ...draft, ...patch } : draft,
      ),
    );
  }

  function submit() {
    setError(null);
    const chosen = drafts.filter((draft) => draft.include);
    if (!chosen.length) {
      setError("Select at least one item to import.");
      return;
    }

    const payload: ResumeItemInput[] = [];
    for (const [index, draft] of chosen.entries()) {
      if (!draft.title.trim()) {
        setError(`Item ${index + 1} needs a title.`);
        return;
      }
      if (draft.kind === "education" && !draft.endMonth && !draft.isCurrent) {
        setError(
          `"${draft.title}" is an education item, so it needs a graduation month.`,
        );
        return;
      }
      payload.push({
        kind: draft.kind,
        title: draft.title.trim(),
        organization: draft.organization.trim() || null,
        location: null,
        start_date: draft.startMonth ? `${draft.startMonth}-01` : null,
        end_date:
          draft.isCurrent || !draft.endMonth ? null : `${draft.endMonth}-01`,
        is_current: draft.isCurrent,
        summary: draft.summary.trim() || null,
        bullets: splitLines(draft.bulletsText),
        tags: [],
        url: draft.url.trim() || null,
        metric: null,
        metric_how_measured: null,
        metric_link: null,
        skills: [],
      });
    }

    startImport(async () => {
      const result = await importReviewedItemsAction(upload.id, payload);
      if (result.error) setError(result.error);
    });
  }

  if (!drafts.length) {
    return (
      <div className="space-y-4">
        <RecheckPanel uploadId={upload.id} onResult={applyRecheck} />
        <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-4 text-sm leading-6 text-amber-100/75">
          No sections were detected in this file. Add your items manually in the{" "}
          <a href="/resume#resume-editor" className="underline underline-offset-2">
            master resume editor
          </a>
          , or use the optional AI re-check above to produce a draft you can
          review. The extracted text is shown below so you can copy from it.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <RecheckPanel uploadId={upload.id} onResult={applyRecheck} />

      {aiProvider ? (
        <div className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.05] px-4 py-3 text-[11px] leading-5 text-violet-100/60">
          <p className="font-medium text-violet-100/80">
            Draft replaced by the {aiProvider} re-check.
          </p>
          {aiNotes.map((note) => (
            <p key={note} className="mt-1">
              {note}
            </p>
          ))}
        </div>
      ) : null}
      {warnings.length ? (
        <ul className="space-y-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3 text-[11px] leading-5 text-amber-100/65">
          {warnings.map((warning) => (
            <li key={warning} className="flex gap-2">
              <span className="text-amber-200/50">!</span>
              {warning}
            </li>
          ))}
        </ul>
      ) : null}

      {skills.length ? (
        <div className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-cyan-100/50">
            Skills section found
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/55"
              >
                {skill}
              </span>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-4 text-cyan-100/40">
            Skills are listed here but not attached to items automatically. After
            import, edit each item and mark the skills it actually proves.
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-black/10 px-4 py-3">
        <p className="text-[11px] text-white/45">
          {selectedCount} of {drafts.length} parsed item
          {drafts.length === 1 ? "" : "s"} selected for import.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setDrafts((current) =>
                current.map((draft) => ({ ...draft, include: true })),
              )
            }
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] text-white/50 transition hover:text-white/80"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() =>
              setDrafts((current) =>
                current.map((draft) => ({ ...draft, include: false })),
              )
            }
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] text-white/50 transition hover:text-white/80"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {drafts.map((draft, index) => (
          <article
            key={`${draft.title}-${index}`}
            className={`rounded-2xl border px-4 py-4 transition ${
              draft.include
                ? "border-white/[0.09] bg-white/[0.025]"
                : "border-white/[0.05] bg-black/10 opacity-60"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <label className="flex items-center gap-2 text-[11px] font-medium text-white/60">
                <input
                  type="checkbox"
                  checked={draft.include}
                  onChange={(event) =>
                    update(index, { include: event.target.checked })
                  }
                  className="h-4 w-4 rounded border-white/20 bg-black/30 accent-violet-500"
                />
                Import this item
              </label>
              <div className="flex items-center gap-2">
                {draft.datesText ? (
                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-white/35">
                    {draft.datesText}
                  </span>
                ) : null}
                <select
                  value={draft.kind}
                  onChange={(event) =>
                    update(index, { kind: event.target.value as ResumeKind })
                  }
                  className="rounded-lg border border-white/10 bg-[#15121f] px-2 py-1.5 text-[11px] text-white/70 outline-none focus:border-violet-400/60"
                >
                  {KINDS.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>
                Title
                <input
                  value={draft.title}
                  onChange={(event) =>
                    update(index, { title: event.target.value })
                  }
                  className={`${fieldClass} mt-1`}
                />
              </label>
              <label className={labelClass}>
                Organization
                <input
                  value={draft.organization}
                  onChange={(event) =>
                    update(index, { organization: event.target.value })
                  }
                  className={`${fieldClass} mt-1`}
                />
              </label>
              <label className={labelClass}>
                Proof URL
                <input
                  value={draft.url}
                  onChange={(event) =>
                    update(index, { url: event.target.value })
                  }
                  placeholder="https://..."
                  className={`${fieldClass} mt-1`}
                />
              </label>
              <label className={labelClass}>
                Start month
                <input
                  type="month"
                  value={draft.startMonth}
                  onChange={(event) =>
                    update(index, { startMonth: event.target.value })
                  }
                  className={`${fieldClass} mt-1`}
                />
              </label>
              <div>
                <label className={labelClass}>
                  End month
                  <input
                    type="month"
                    value={draft.endMonth}
                    disabled={draft.isCurrent}
                    onChange={(event) =>
                      update(index, { endMonth: event.target.value })
                    }
                    className={`${fieldClass} mt-1 disabled:opacity-40`}
                  />
                </label>
                <label className="mt-2 flex items-center gap-2 text-[10px] text-white/40">
                  <input
                    type="checkbox"
                    checked={draft.isCurrent}
                    onChange={(event) =>
                      update(index, {
                        isCurrent: event.target.checked,
                        endMonth: event.target.checked ? "" : draft.endMonth,
                      })
                    }
                    className="h-3.5 w-3.5 rounded border-white/20 bg-black/30 accent-violet-500"
                  />
                  Current / ongoing
                </label>
              </div>
              <label className={`${labelClass} sm:col-span-2`}>
                Summary
                <textarea
                  value={draft.summary}
                  onChange={(event) =>
                    update(index, { summary: event.target.value })
                  }
                  rows={2}
                  className={`${fieldClass} mt-1 resize-y`}
                />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Bullets (one per line)
                <textarea
                  value={draft.bulletsText}
                  onChange={(event) =>
                    update(index, { bulletsText: event.target.value })
                  }
                  rows={5}
                  className={`${fieldClass} mt-1 resize-y font-mono text-[12px] leading-5`}
                />
              </label>
            </div>
          </article>
        ))}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-violet-300/20 bg-[linear-gradient(120deg,rgba(76,29,149,0.22),rgba(8,145,178,0.10))] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] leading-5 text-white/45">
          Importing writes only these reviewed fields to your master resume. It
          does not attach skills or metrics you have not confirmed.
        </p>
        <button
          type="button"
          onClick={submit}
          disabled={pending || selectedCount === 0}
          className="shrink-0 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {pending ? "Importing..." : `Import ${selectedCount} reviewed item${selectedCount === 1 ? "" : "s"}`}
        </button>
      </div>

      <details className="rounded-2xl border border-white/[0.06] bg-black/10 px-4 py-3">
        <summary className="cursor-pointer text-[11px] font-medium text-white/45">
          Show extracted text ({upload.text_chars.toLocaleString()} characters)
        </summary>
        <pre className="mt-3 max-h-[480px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-black/30 p-4 font-mono text-[11px] leading-5 text-white/45">
          {upload.raw_text}
        </pre>
      </details>
    </div>
  );
}
