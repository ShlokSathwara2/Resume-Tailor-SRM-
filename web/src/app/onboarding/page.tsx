import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ResumeItems } from "@/components/resume-items";
import { ResumeReadiness } from "@/components/resume-readiness";
import { ResumeSkills } from "@/components/resume-skills";
import {
  ApiError,
  fetchCurrentUser,
  fetchProfile,
  fetchResume,
  fetchUploads,
} from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { Profile, ResumeResponse, UploadSummary, User } from "@/lib/types";

import { OnboardingForm } from "./onboarding-form";
import { ResumeUploadPanel } from "../resume/upload-panel";

export const metadata: Metadata = {
  title: "Onboarding",
};

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/onboarding");

  let user: User;
  let profile: Profile;
  let resume: ResumeResponse;
  let uploads: { items: UploadSummary[] };
  try {
    [user, profile, resume, uploads] = await Promise.all([
      fetchCurrentUser(token),
      fetchProfile(token),
      fetchResume(token),
      fetchUploads(token),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  return (
    <DashboardShell user={user}>
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Account setup</p>
            <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
              Step 1 of 3
            </span>
          </div>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Set up your workspace,{" "}
            <span className="text-gradient">{user.display_name}.</span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
            Add the contact details that print on your resume and the academic
            inputs that company eligibility checks use. Then import an existing
            resume or add your experience, projects, research, achievements,
            certifications, metrics and skills below. You can save progress and
            come back at any time.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/help"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            How this works
          </Link>
          <Link
            href="/resume"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            Skip to master resume
          </Link>
        </div>
      </div>

      {user.onboarded_at ? (
        <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] px-4 py-3 text-sm leading-6 text-emerald-100/75">
          Your account is already onboarded. Saving here still updates the
          profile used by exports and eligibility checks.
        </div>
      ) : null}

      <div className="mt-7">
        <OnboardingForm profile={profile} />
      </div>

      <div className="mt-12 border-t border-white/[0.06] pt-8">
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">Proof bank</p>
          <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
            Step 2 of 3
          </span>
        </div>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Import first, or add items by hand
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-white/45">
          This is the same reviewed master-resume editor used everywhere else.
          Add education, experience, projects, research, achievements and
          certifications; give each item bullets, a proof link, a metric and the
          skills it actually proves. Parsed uploads are drafts until you review
          them.
        </p>
        <div className="mt-5">
          <ResumeUploadPanel uploads={uploads.items} />
        </div>
      </div>

      <div className="mt-10">
        <div className="flex flex-wrap items-center gap-2">
          <p className="eyebrow">Master resume</p>
          <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
            Step 3 of 3
          </span>
        </div>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Fill the gaps, then check readiness
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-white/45">
          Readiness is recomputed from the items below. Metrics stay flagged
          until you record how they were measured, and projects without a proof
          link stay flagged. Nothing is invented for you.
        </p>
        <div className="mt-5">
          <ResumeReadiness archetypes={resume.archetypes} />
        </div>
        <div className="mt-6">
          <ResumeSkills groups={resume.skill_groups} />
        </div>
        <div className="mt-6">
          <ResumeItems items={resume.items} catalog={resume.catalog} />
        </div>
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        Signed in as @{user.handle}
        {user.is_owner ? " · owner account" : ""}. Onboarding writes to the same
        profile endpoints used by Targets and the master resume. Saving contact
        identity marks the account as onboarded; no separate completion endpoint
        is needed.
      </p>
    </DashboardShell>
  );
}
