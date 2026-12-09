"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { SavedResume } from "@/lib/types";

import { deleteSavedResumeAction } from "./actions";

function formatDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.valueOf())
    ? value
    : parsed.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      });
}

export function SavedResumeCard({ resume }: { resume: SavedResume }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startDelete] = useTransition();
  const isLight = resume.mode === "light";

  function handleDelete() {
    const confirmed = window.confirm(
      `Delete this saved ${resume.mode} resume for ${resume.company_name}? The master resume is not affected.`,
    );
    if (!confirmed) return;
    setError(null);
    startDelete(async () => {
      const result = await deleteSavedResumeAction(resume.id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <article className="gradient-ring relative overflow-hidden rounded-2xl p-5">
      <div
        className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${
          isLight ? "via-cyan-300/45" : "via-violet-300/45"
        } to-transparent`}
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${
                isLight
                  ? "border-cyan-300/25 bg-cyan-300/10 text-cyan-100/80"
                  : "border-violet-300/25 bg-violet-300/10 text-violet-100/80"
              }`}
            >
              {isLight ? "Light edit" : "Full rebuild"}
            </span>
            <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] text-white/45">
              {resume.source === "upload" ? "From upload" : "From master"}
            </span>
            <span className="text-[10px] text-white/25">
              {resume.page_count} page{resume.page_count === 2 ? "s" : ""}
            </span>
          </div>
          <h3 className="mt-2 truncate text-lg font-semibold tracking-tight text-white">
            {resume.company_name}
          </h3>
          <p className="mt-1 text-[10px] text-white/30">
            {formatDate(resume.created_at)} | {resume.item_count} item
            {resume.item_count === 1 ? "" : "s"} | {resume.bullet_count} bullet
            {resume.bullet_count === 1 ? "" : "s"} | {resume.skill_count} skill
            {resume.skill_count === 1 ? "" : "s"}
          </p>
          {resume.prompt ? (
            <p className="mt-2 line-clamp-2 rounded-lg border border-white/[0.06] bg-black/15 px-3 py-2 text-[10px] leading-5 text-white/40">
              Prompt: {resume.prompt}
            </p>
          ) : null}
        </div>
        <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[9px] text-white/30">
          {resume.filename_base}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[11px] text-rose-200"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={`/resumes/${resume.id}/download?format=pdf`}
          className="rounded-lg border border-violet-300/25 bg-violet-300/10 px-3 py-1.5 text-[10px] font-semibold text-violet-100/80 transition hover:border-violet-300/45"
        >
          Download PDF
        </a>
        <a
          href={`/resumes/${resume.id}/download?format=docx`}
          className="rounded-lg border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1.5 text-[10px] font-semibold text-cyan-100/75 transition hover:border-cyan-300/40"
        >
          Download DOCX
        </a>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="ml-auto rounded-lg border border-rose-300/20 bg-rose-300/[0.05] px-3 py-1.5 text-[10px] font-medium text-rose-100/55 transition hover:border-rose-300/35 hover:text-rose-100 disabled:opacity-40"
        >
          {pending ? "Deleting..." : "Delete"}
        </button>
      </div>
    </article>
  );
}
