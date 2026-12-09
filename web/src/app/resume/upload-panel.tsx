"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";

import type { UploadSummary } from "@/lib/types";

import {
  deleteUploadAction,
  uploadResumeAction,
  type UploadActionState,
} from "./upload-actions";

function UploadButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.22)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Reading file..." : "Upload for review"}
    </button>
  );
}

function formatDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf())
    ? value
    : parsed.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });
}

export function ResumeUploadPanel({ uploads }: { uploads: UploadSummary[] }) {
  const router = useRouter();
  const [state, action] = useActionState<UploadActionState, FormData>(
    uploadResumeAction,
    {},
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [, startDelete] = useTransition();

  function handleDelete(upload: UploadSummary) {
    const confirmed = window.confirm(
      `Delete "${upload.filename}"? Items already imported into the master resume stay there.`,
    );
    if (!confirmed) return;
    setDeleteError(null);
    setNotice(null);
    setDeletingId(upload.id);
    startDelete(async () => {
      const result = await deleteUploadAction(upload.id);
      setDeletingId(null);
      if (result.error) {
        setDeleteError(result.error);
        return;
      }
      setNotice(`Deleted "${upload.filename}".`);
      router.refresh();
    });
  }

  return (
    <section className="gradient-ring rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="eyebrow">Resume import</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            Bring an existing resume into the proof bank
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-5 text-white/40">
            Upload a text-based PDF or DOCX (up to 4 MB). Text is extracted and
            split into draft items by section headings. Nothing is added to the
            master resume until you review it. Scanned/image-only PDFs cannot be
            read.
          </p>
        </div>
        <span className="rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-cyan-100/70">
          Private to your account
        </span>
      </div>

      <form
        action={action}
        className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-black/15 p-4 sm:flex-row sm:items-center"
      >
        <input
          type="file"
          name="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          required
          className="block w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500/20 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-violet-100 hover:border-white/20"
        />
        <UploadButton />
      </form>

      {state.error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {state.error}
        </p>
      ) : null}
      {deleteError ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {deleteError}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.06] px-4 py-3 text-sm text-emerald-100/75">
          {notice}
        </p>
      ) : null}

      {uploads.length ? (
        <div className="mt-5 space-y-2">
          {uploads.map((upload) => (
            <article
              key={upload.id}
              className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate text-sm font-medium text-white/80">
                    {upload.filename}
                  </p>
                  {upload.is_master ? (
                    <span className="rounded-md border border-violet-300/20 bg-violet-300/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-violet-100/80">
                      Master source
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-[10px] text-white/30">
                  {formatDate(upload.created_at)} | {upload.item_count} parsed
                  item{upload.item_count === 1 ? "" : "s"} |{" "}
                  {upload.warning_count} note
                  {upload.warning_count === 1 ? "" : "s"} |{" "}
                  {upload.text_chars.toLocaleString()} extracted characters
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/resume/import/${upload.id}`}
                  className="rounded-lg border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-semibold text-violet-100/80 transition hover:border-violet-300/40"
                >
                  Review drafts
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(upload)}
                  disabled={deletingId === upload.id}
                  className="rounded-lg border border-rose-300/20 bg-rose-300/[0.06] px-3 py-1.5 text-[10px] font-medium text-rose-100/60 transition hover:border-rose-300/35 hover:text-rose-100 disabled:opacity-40"
                >
                  {deletingId === upload.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-white/[0.06] bg-black/10 px-4 py-3 text-[11px] leading-5 text-white/30">
          No uploads yet. The first upload is marked as your master source; its
          reviewed items still go into the same master resume used everywhere
          else.
        </p>
      )}
    </section>
  );
}
