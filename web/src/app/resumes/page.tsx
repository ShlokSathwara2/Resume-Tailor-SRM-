import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchSavedResumes } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";

import { SavedResumeCard } from "./saved-resume-card";

export const metadata: Metadata = {
  title: "Saved resumes",
};

export const dynamic = "force-dynamic";

type SavedPageProps = {
  searchParams: Promise<{ generated?: string | string[] }>;
};

export default async function SavedResumesPage({
  searchParams,
}: SavedPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/resumes");

  let saved;
  try {
    saved = await fetchSavedResumes(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const params = await searchParams;
  const generated = Array.isArray(params.generated)
    ? params.generated[0]
    : params.generated;
  const user = readUserFromToken(token);
  const lightCount = saved.items.filter((item) => item.mode === "light").length;
  const rebuildCount = saved.items.length - lightCount;

  return (
    <DashboardShell user={user} current="resumes">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <p className="eyebrow">Frozen snapshots</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Every generated copy.{" "}
            <span className="text-gradient">Download it again any time.</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Each tailoring run saves two private versions: a light edit of the
            chosen source and a full rebuild from verified master data. Later
            master-resume edits never change a saved version. PDF and DOCX are
            regenerated from the frozen snapshot on download.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            ["Saved copies", saved.items.length],
            ["Light edits", lightCount],
            ["Rebuilds", rebuildCount],
          ].map(([label, value]) => (
            <div
              key={label}
              className="gradient-ring rounded-2xl px-4 py-3 text-center"
            >
              <p className="text-xl font-semibold text-white">{value}</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>

      {generated ? (
        <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] px-4 py-3 text-sm leading-6 text-emerald-100/75">
          Two snapshots saved. Download either one below, or generate another
          pair from the{" "}
          <Link href="/tailor" className="underline underline-offset-2">
            tailor page
          </Link>
          .
        </div>
      ) : null}

      {saved.items.length ? (
        <div className="mt-7 grid gap-4 xl:grid-cols-2">
          {saved.items.map((resume) => (
            <SavedResumeCard key={resume.id} resume={resume} />
          ))}
        </div>
      ) : (
        <div className="mt-7 rounded-3xl border border-white/[0.07] bg-white/[0.02] px-6 py-12 text-center">
          <p className="text-sm font-medium text-white/70">
            No saved resumes yet.
          </p>
          <p className="mx-auto mt-2 max-w-md text-[11px] leading-5 text-white/35">
            Pick a company on the tailor page and generate both copies. Every run
            stores a light edit and a full rebuild here.
          </p>
          <Link
            href="/tailor"
            className="mt-5 inline-block rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.25)] transition hover:brightness-110"
          >
            Open the tailor
          </Link>
        </div>
      )}

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        Downloads use the app&apos;s single-column ATS template. The light edit
        does not preserve an uploaded file&apos;s original visual layout. Saved
        versions are private to your account and can be deleted at any time.
      </p>
    </DashboardShell>
  );
}
