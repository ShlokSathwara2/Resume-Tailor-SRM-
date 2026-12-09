"use client";

import Link from "next/link";
import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import { useFormStatus } from "react-dom";

import type { RenderCheck, RenderLink, RenderResult } from "@/lib/types";

import { buildResumeAction, type RenderActionState } from "./actions";
import type { ApprovedBullet } from "./rewrite-panel";

type RenderItemSummary = {
  id: string;
  title: string;
  lockedCount: number;
};

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function downloadBase64(filename: string, base64: string, mime: string) {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function BuildButton({
  hasResult,
  disabled,
}: {
  hasResult: boolean;
  disabled: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="inline-flex h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-300/25 bg-cyan-300/10 px-4 text-xs font-semibold text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-300/[0.14] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending
        ? "Building & checking…"
        : hasResult
          ? "Rebuild files"
          : "Build PDF + DOCX"}
    </button>
  );
}

function CheckRow({ check }: { check: RenderCheck }) {
  return (
    <li
      className={`flex gap-2.5 rounded-xl border px-3 py-2 ${
        check.passed
          ? "border-emerald-300/15 bg-emerald-300/[0.04]"
          : "border-rose-300/20 bg-rose-300/[0.06]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
          check.passed
            ? "bg-emerald-300/15 text-emerald-200"
            : "bg-rose-300/15 text-rose-200"
        }`}
      >
        {check.passed ? "✓" : "!"}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-white/75">{check.label}</p>
        <p className="mt-0.5 text-[10px] leading-4 text-white/35">
          {check.detail}
        </p>
      </div>
    </li>
  );
}

function linkTone(link: RenderLink): {
  label: string;
  className: string;
} {
  if (!link.present) {
    return {
      label: "Missing",
      className: "border-rose-300/20 bg-rose-300/10 text-rose-100/80",
    };
  }
  if (link.reachable === false) {
    return {
      label: link.status ? `HTTP ${link.status}` : "Unreachable",
      className: "border-rose-300/20 bg-rose-300/10 text-rose-100/80",
    };
  }
  if (link.reachable === true) {
    return {
      label: link.status ? `HTTP ${link.status}` : "Reachable",
      className: "border-emerald-300/20 bg-emerald-300/10 text-emerald-100/80",
    };
  }
  return {
    label: "Unchecked",
    className: "border-amber-300/20 bg-amber-300/10 text-amber-100/80",
  };
}

function LinkRow({ link }: { link: RenderLink }) {
  const tone = linkTone(link);
  return (
    <li className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
      <div className="min-w-0">
        <p className="truncate font-mono text-[10px] text-white/55">
          {link.url}
        </p>
        <p className="mt-0.5 text-[9px] leading-4 text-white/25">
          {link.detail ??
            (link.visible
              ? "Visible in extracted text"
              : "Visible link text is missing")}
        </p>
      </div>
      <span
        className={`shrink-0 rounded-md border px-2 py-0.5 text-[9px] font-medium ${tone.className}`}
      >
        {tone.label}
      </span>
    </li>
  );
}

function ResultView({ data }: { data: RenderResult }) {
  const failed = data.checks.filter((check) => !check.passed).length;
  return (
    <div className="mt-5 space-y-4">
      <div
        className={`rounded-2xl border px-4 py-3 ${
          data.passed
            ? "border-emerald-300/25 bg-emerald-300/[0.06]"
            : "border-amber-300/25 bg-amber-300/[0.06]"
        }`}
      >
        <p
          className={`text-sm font-semibold ${
            data.passed ? "text-emerald-100" : "text-amber-100"
          }`}
        >
          {data.passed
            ? "All ATS checks passed."
            : `${failed} check${failed === 1 ? "" : "s"} need attention.`}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-white/40">
          {data.pdf_filename} · {data.page_count} page
          {data.page_count === 1 ? "" : "s"} · {data.layout} layout
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Pages", `${data.page_count}/${data.page_budget}`],
          ["Items", data.item_count],
          ["Bullets", data.bullet_count],
          ["Locked", data.rewrite_count],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
          >
            <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-white/25">
              {label}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white/75">
              {value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            downloadBase64(data.pdf_filename, data.pdf_base64, "application/pdf")
          }
          className="rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-[11px] font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.22)] transition hover:brightness-110"
        >
          Download PDF
        </button>
        <button
          type="button"
          onClick={() =>
            downloadBase64(data.docx_filename, data.docx_base64, DOCX_MIME)
          }
          className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-[11px] font-semibold text-white/70 transition hover:border-white/25 hover:text-white"
        >
          Download DOCX
        </button>
      </div>

      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
          ATS checks
        </p>
        <ul className="mt-2 space-y-1.5">
          {data.checks.map((check) => (
            <CheckRow key={check.key} check={check} />
          ))}
        </ul>
      </div>

      <div>
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
          Links checked from the PDF
        </p>
        {data.links.length ? (
          <ul className="mt-2 space-y-1.5">
            {data.links.map((link) => (
              <LinkRow key={link.url} link={link} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10px] text-white/30">
            This resume has no links.
          </p>
        )}
      </div>

      <ul className="space-y-1 border-t border-white/[0.06] pt-3 text-[10px] leading-5 text-white/30">
        {data.notes.map((note) => (
          <li key={note}>· {note}</li>
        ))}
      </ul>
    </div>
  );
}

export function RenderPanel({
  companyName,
  companyId,
  jdId,
  pageBudget,
  items,
  approved,
  identityReady,
  overBudget,
  onClose,
}: {
  companyName: string;
  companyId: string;
  jdId?: string;
  pageBudget: 1 | 2;
  items: RenderItemSummary[];
  approved: Record<string, ApprovedBullet[]>;
  identityReady: boolean;
  overBudget: boolean;
  onClose: () => void;
}) {
  const [state, formAction] = useActionState<RenderActionState, FormData>(
    buildResumeAction,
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

  const lockedTotal = items.reduce(
    (total, item) => total + item.lockedCount,
    0,
  );

  const payload = useMemo(
    () =>
      JSON.stringify({
        company_id: companyId,
        ...(jdId ? { jd_id: jdId } : {}),
        page_budget: pageBudget,
        items: items.map((item) => ({
          item_id: item.id,
          bullets: (approved[item.id] ?? []).map((bullet) => ({
            index: bullet.index,
            text: bullet.text,
          })),
        })),
      }),
    [approved, companyId, items, jdId, pageBudget],
  );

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
            <p className="eyebrow">Phase 7 · ATS export</p>
            <h2
              id={titleId}
              className="mt-1 truncate text-lg font-semibold tracking-tight text-white"
            >
              Build a checked resume
            </h2>
            <p className="mt-1 text-[11px] text-white/35">
              {companyName} · {items.length} item
              {items.length === 1 ? "" : "s"} · {pageBudget}-page budget
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close export panel"
            className="mt-0.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-sm text-white/45 transition hover:text-white"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {!identityReady ? (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-amber-300/25 bg-amber-300/[0.07] px-4 py-3 text-[12px] leading-5 text-amber-100/80"
            >
              Add your resume identity before building:{" "}
              <Link
                href="/resume#identity"
                className="font-semibold underline underline-offset-2 hover:text-amber-50"
              >
                name, contact and links
              </Link>
              . The file needs a name for the header and filename.
            </div>
          ) : null}

          {overBudget ? (
            <div
              role="status"
              className="mb-4 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3 text-[11px] leading-5 text-amber-100/65"
            >
              The selection is over the estimated line budget. The renderer will
              try a compact layout and report the actual page count.
            </div>
          ) : null}

          <form
            action={formAction}
            className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4"
          >
            <input type="hidden" name="payload" value={payload} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-white/70">
                  Ready to export
                </p>
                <p className="mt-0.5 text-[10px] leading-4 text-white/35">
                  {lockedTotal} locked rewrite{lockedTotal === 1 ? "" : "s"} ·{" "}
                  {items.length} item{items.length === 1 ? "" : "s"} · only
                  selected items are included
                </p>
              </div>
              <BuildButton
                hasResult={Boolean(state.data)}
                disabled={!identityReady || !items.length}
              />
            </div>

            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto border-t border-white/[0.06] pt-3">
              {items.map((item, index) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 text-[10px]"
                >
                  <span className="truncate text-white/45">
                    <span className="mr-1.5 font-mono text-white/20">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {item.title}
                  </span>
                  <span
                    className={
                      item.lockedCount
                        ? "shrink-0 text-cyan-100/60"
                        : "shrink-0 text-white/20"
                    }
                  >
                    {item.lockedCount
                      ? `${item.lockedCount} locked`
                      : "original"}
                  </span>
                </li>
              ))}
            </ul>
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
            <ResultView data={state.data} />
          ) : (
            <div className="mt-5 space-y-3 rounded-2xl border border-dashed border-white/10 px-4 py-6">
              <p className="text-sm font-medium text-white/70">
                One column. Standard headings. Real text.
              </p>
              <p className="text-[12px] leading-6 text-white/40">
                The PDF and DOCX use a single-column template with Education,
                Experience, Projects, Research, Achievements, Certifications and
                Skills. Contact details stay in the body, dates use one
                month-year format, and every link is checked from the exported
                PDF.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-md border border-violet-300/20 bg-violet-300/10 px-2 py-0.5 text-[10px] text-violet-100/80">
                  Selectable text
                </span>
                <span className="rounded-md border border-cyan-300/20 bg-cyan-300/10 px-2 py-0.5 text-[10px] text-cyan-100/80">
                  Live link check
                </span>
                <span className="rounded-md border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[10px] text-emerald-100/80">
                  No DB writes
                </span>
              </div>
              <p className="text-[10px] leading-5 text-white/25">
                Locked rewrites are re-checked by the server before rendering. If
                a draft introduces a new number, tool, skill or entity, the build
                is rejected instead of shipping the claim.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
