import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CompanyProfileView } from "@/components/company-profile";
import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchCompanyProfile } from "@/lib/api";
import { getSessionToken, readEmailFromToken } from "@/lib/session";
import type { CompanyProfile } from "@/lib/types";

export const metadata: Metadata = {
  title: "Company dossier",
};

export const dynamic = "force-dynamic";

type CompanyDossierPageProps = {
  params: Promise<{ id: string }>;
};

const tierStyles: Record<number, string> = {
  1: "border-amber-300/30 bg-amber-300/10 text-amber-200",
  2: "border-violet-300/25 bg-violet-300/10 text-violet-200",
  3: "border-white/10 bg-white/[0.04] text-white/45",
};

export default async function CompanyDossierPage({
  params,
}: CompanyDossierPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  const { id } = await params;

  let profile: CompanyProfile;
  try {
    profile = await fetchCompanyProfile(token, id);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
      if (error.status === 404 || error.status === 422) notFound();
    }
    throw error;
  }

  const email = readEmailFromToken(token);
  const researchPending =
    profile.tier === 1 && profile.process_notes.length === 0;

  return (
    <DashboardShell email={email} current="companies">
        <Link
          href="/companies"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/35 transition hover:text-white/70"
        >
          <span aria-hidden="true">←</span> All companies
        </Link>

        <div className="mt-5 flex flex-col gap-5 border-b border-white/[0.07] pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="eyebrow">Company dossier · Phases 2–8</p>
              <span
                className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                  tierStyles[profile.tier] ?? tierStyles[3]
                }`}
              >
                Tier {profile.tier}
              </span>
              {researchPending ? (
                <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[9px] font-medium text-amber-200">
                  Research pending
                </span>
              ) : null}
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {profile.name}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
              {profile.segment} ·{" "}
              {profile.batches.length
                ? `seen in ${profile.batches.join(", ")}`
                : "batch unknown"}{" "}
              · {profile.listings_count} listings and {profile.jd_count} JDs in
              the dataset.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href={`/tailor?company=${profile.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-cyan-300/20 bg-gradient-to-r from-cyan-400/20 via-violet-500/15 to-fuchsia-500/15 px-4 py-2.5 text-[11px] font-semibold text-cyan-100 shadow-[0_0_24px_rgba(34,211,238,0.14)] transition hover:border-cyan-300/40 hover:text-white"
            >
              Tailor your master resume <span aria-hidden="true">→</span>
            </Link>
            <Link
              href={`/jd?company=${profile.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-300/20 bg-gradient-to-r from-violet-500/25 via-fuchsia-500/15 to-cyan-400/15 px-4 py-2.5 text-[11px] font-semibold text-violet-100 shadow-[0_0_24px_rgba(168,85,247,0.16)] transition hover:border-violet-300/40 hover:text-white"
            >
              Compare a live JD for this company <span aria-hidden="true">→</span>
            </Link>
            <Link
              href={`/prep?tab=plan&company=${profile.id}`}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-300/20 bg-gradient-to-r from-emerald-500/20 via-cyan-500/10 to-violet-500/15 px-4 py-2.5 text-[11px] font-semibold text-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.12)] transition hover:border-emerald-300/40 hover:text-white"
            >
              Build the gaps in Prep <span aria-hidden="true">→</span>
            </Link>
            <div className="flex flex-wrap gap-2 text-[10px] text-white/35">
              <span className="gradient-ring rounded-full px-3 py-1.5">
                {profile.roles.length} roles
              </span>
              <span className="gradient-ring rounded-full px-3 py-1.5">
                {profile.skills.length} skill targets
              </span>
              <span className="gradient-ring rounded-full px-3 py-1.5">
                {profile.comp_bands.length
                  ? `${profile.comp_bands.length} comp bands`
                  : "comp unknown"}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-7">
          <CompanyProfileView profile={profile} />
        </div>

        <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
          Company research is read-only and every factual line carries its
          source type, confidence and verification date. Eligibility compares
          the published rule with your saved profile; unrelated values stay
          unknown. Readiness now layers your tracked Prep levels on top of resume
          proof, but the dataset itself never changes. The app does not infer a
          cutoff, package or interview round.
        </p>
    </DashboardShell>
  );
}
