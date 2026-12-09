import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ResumeIdentity } from "@/components/resume-identity";
import { ResumeItems } from "@/components/resume-items";
import { ResumeReadiness } from "@/components/resume-readiness";
import { ResumeSkills } from "@/components/resume-skills";
import { ApiError, fetchProfile, fetchResume, fetchUploads } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";

import { ResumeUploadPanel } from "./upload-panel";
import { GithubImportPanel } from "./github-import-panel";

export const metadata: Metadata = {
  title: "Resume",
};

export const dynamic = "force-dynamic";

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="gradient-ring card-lift rounded-2xl px-4 py-3">
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-white">
        {value}
      </p>
    </div>
  );
}

type ResumePageProps = {
  searchParams: Promise<{ imported?: string | string[] }>;
};

export default async function ResumePage({ searchParams }: ResumePageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  let data;
  let profile;
  let uploads;
  try {
    [data, profile, uploads] = await Promise.all([
      fetchResume(token),
      fetchProfile(token),
      fetchUploads(token),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const params = await searchParams;
  const importedRaw = Array.isArray(params.imported)
    ? params.imported[0]
    : params.imported;
  const importedCount = Number.parseInt(importedRaw ?? "", 10);

  const user = readUserFromToken(token);
  const activeArchetypes = data.archetypes.filter(
    (archetype) => archetype.active,
  );
  const bestReadiness = activeArchetypes.length
    ? Math.max(...activeArchetypes.map((archetype) => archetype.score))
    : 0;
  const provenSkills = data.skill_groups.reduce(
    (total, group) => total + group.skills.length,
    0,
  );
  const proofFlags = data.items.reduce(
    (total, item) => total + item.warnings.length,
    0,
  );

  return (
    <DashboardShell user={user} current="resume">
        <div className="page-intro flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <span aria-hidden="true" className="page-intro__beam" />
          <span aria-hidden="true" className="page-intro__orbit" />
          <div>
            <p className="eyebrow">Master resume · Phase 1</p>
            <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              One proof bank.{" "}
              <span className="text-gradient">Every version of you.</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
              Capture education, work, projects, research, achievements,
              certifications and the skills each one proves. The archetype
              checklists tell you what is strong, what is thin, and what is
              still missing before you tailor a resume.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
            <Stat label="Resume items" value={data.items.length} />
            <Stat label="Skills proven" value={provenSkills} />
            <Stat label="Best readiness" value={`${bestReadiness}%`} />
            <Stat label="Proof flags" value={proofFlags} />
          </div>
        </div>

        {Number.isFinite(importedCount) && importedCount > 0 ? (
          <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] px-4 py-3 text-sm leading-6 text-emerald-100/75">
            Imported {importedCount} reviewed item
            {importedCount === 1 ? "" : "s"}. Add the skills each item proves and
            check any metrics before tailoring.
          </div>
        ) : null}

        <div className="mt-7">
          <ResumeUploadPanel uploads={uploads.items} />
        </div>

        <div className="mt-4">
          <GithubImportPanel />
        </div>

        <div className="mt-9">
          <ResumeIdentity profile={profile} />
        </div>

        <div className="mt-9">
          <ResumeReadiness archetypes={data.archetypes} />
        </div>

        <div className="mt-10">
          <ResumeSkills groups={data.skill_groups} />
        </div>

        <div className="mt-10">
          <ResumeItems items={data.items} catalog={data.catalog} />
        </div>

        <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
          Proof-bank writes run through a separate database role with access
          only to{" "}
          <code className="rounded bg-white/[0.04] px-1 py-0.5 font-mono text-[10px] text-white/40">
            resume_*
          </code>{" "}
          tables. Metrics are never invented — a number without a measurement
          method stays flagged.
        </p>
    </DashboardShell>
  );
}
