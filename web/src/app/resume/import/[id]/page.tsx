import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchUpload } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";

import { UploadReview } from "./upload-review";

export const metadata: Metadata = {
  title: "Review resume import",
};

export const dynamic = "force-dynamic";

type ImportPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ResumeImportPage({ params }: ImportPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resume");

  const { id } = await params;
  let upload;
  try {
    upload = await fetchUpload(token, id);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      if (error.status === 404) notFound();
    }
    throw error;
  }

  const user = readUserFromToken(token);

  return (
    <DashboardShell user={user} current="resume">
      <div className="page-intro flex flex-col gap-4 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <Link
            href="/resume"
            className="text-[11px] font-medium text-white/35 transition hover:text-white/70"
          >
            &larr; Master resume
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="eyebrow">Review before import</p>
            {upload.is_master ? (
              <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
                First upload / master source
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Check every parsed field.{" "}
            <span className="text-gradient">Then add it to your proof bank.</span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
            The deterministic parser copies text from{" "}
            <span className="text-white/70">{upload.filename}</span> and groups it
            by section headings. It can be wrong about dates or titles, and it
            cannot verify accuracy. Edit or clear anything before importing.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-3">
          <div className="gradient-ring rounded-2xl px-4 py-3">
            <p className="text-sm font-semibold text-white">
              {upload.item_count}
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
              Parsed items
            </p>
          </div>
          <div className="gradient-ring rounded-2xl px-4 py-3">
            <p className="text-sm font-semibold text-white">
              {upload.parsed.skills?.length ?? 0}
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
              Skills found
            </p>
          </div>
          <div className="gradient-ring col-span-2 rounded-2xl px-4 py-3 sm:col-span-1">
            <p className="text-sm font-semibold text-white">
              {upload.warning_count}
            </p>
            <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
              Parser notes
            </p>
          </div>
        </div>
      </div>

      {upload.has_original ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3">
          <p className="text-[12px] leading-5 text-cyan-100/60">
            The original file is stored byte-for-byte. Download it to keep its
            exact layout; generated light/rebuild versions use the app template.
          </p>
          <a
            href={`/resume/import/${upload.id}/original`}
            className="rounded-full border border-cyan-300/25 bg-cyan-300/[0.08] px-4 py-2 text-[11px] font-semibold text-cyan-100 transition hover:border-cyan-200/45 hover:bg-cyan-300/[0.14]"
          >
            Download original file
          </a>
        </div>
      ) : null}

      <div className="mt-7">
        <UploadReview upload={upload} />
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        The original file and its extracted text are private to your account.
        The deterministic parser never invents content, and generated resumes
        never copy an original layout. Omit anything you cannot verify before
        importing.
      </p>
    </DashboardShell>
  );
}
