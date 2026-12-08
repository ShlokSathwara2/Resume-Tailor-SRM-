import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppHeader } from "@/components/app-header";
import { ProfileForm } from "@/components/profile-form";
import { TargetCycles } from "@/components/target-cycles";
import { ApiError, fetchTargets } from "@/lib/api";
import { getSessionToken, readEmailFromToken } from "@/lib/session";

export const metadata: Metadata = {
  title: "Targets",
};

export const dynamic = "force-dynamic";

function missingFields(profile: {
  tenth_percent: number | null;
  twelfth_percent: number | null;
  active_backlogs: number | null;
  graduation_date: string | null;
  branch: string | null;
  cgpa: number | null;
}): string[] {
  const missing: string[] = [];
  if (profile.tenth_percent === null) missing.push("10th %");
  if (profile.twelfth_percent === null) missing.push("12th %");
  if (profile.cgpa === null) missing.push("CGPA");
  if (profile.active_backlogs === null) missing.push("active backlogs");
  if (profile.graduation_date === null) missing.push("graduation date");
  if (!profile.branch) missing.push("branch");
  return missing;
}

export default async function TargetsPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  let data;
  try {
    data = await fetchTargets(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const email = readEmailFromToken(token);
  const missing = missingFields(data.profile);

  return (
    <div className="min-h-screen">
      <AppHeader email={email} current="targets" />

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="eyebrow">Targets · Phase 3</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Eligibility first.{" "}
              <span className="text-gradient">Then priority.</span>
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
              Every known cutoff is checked against your saved academic profile.
              The ranked list then weighs package, role fit, recurrence,
              eligibility and prep readiness — with the factor breakdown attached
              to every score.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {data.cycles.map((cycle) => (
              <Link
                key={cycle.key}
                href={`#${cycle.key}`}
                className="rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 transition hover:border-white/[0.16] hover:bg-white/[0.04]"
              >
                <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
                  {cycle.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {cycle.items.length} in the top list
                </p>
              </Link>
            ))}
          </div>
        </div>

        {missing.length > 0 ? (
          <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-sm leading-6 text-amber-100/80">
            <span className="font-medium text-amber-200">Profile incomplete.</span>{" "}
            Missing {missing.join(", ")}. Rules that need a missing field stay
            Unknown; they are not guessed.
          </div>
        ) : null}

        <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <ProfileForm profile={data.profile} />

          <aside className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
            <p className="eyebrow">Score anatomy</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
              One formula, five visible factors
            </h2>
            <p className="mt-2 text-xs leading-5 text-white/40">
              Priority score = 100 × comp band × role fit × recurrence ×
              eligibility × prep factor.
            </p>
            <ul className="mt-4 space-y-3 text-[11px] leading-5 text-white/40">
              <li>
                <span className="text-white/65">Comp band</span> uses the midpoint
                and caps outliers at 50 LPA or ₹2,00,000/month.
              </li>
              <li>
                <span className="text-white/65">Role fit</span> compares the role
                family with the CSE default (software engineering).
              </li>
              <li>
                <span className="text-white/65">Recurrence</span> rewards years
                seen in the dataset. It never removes an older role.
              </li>
              <li>
                <span className="text-white/65">Eligibility</span> is 1.0 when
                eligible, 0.7 when borderline, 0.75 when unknown and 0 when not
                eligible. Not-eligible roles are excluded.
              </li>
              <li>
                <span className="text-white/65">Prep factor</span> uses the
                company readiness score; a missing skill matrix stays neutral.
              </li>
            </ul>
            <Link
              href="/companies"
              className="mt-5 inline-flex text-[11px] font-medium text-violet-200/70 transition hover:text-violet-200"
            >
              Browse company dossiers →
            </Link>
          </aside>
        </div>

        <TargetCycles cycles={data.cycles} />

        <p className="mt-12 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
          Eligibility is shown only where a published rule exists. The app does
          not infer a cutoff, package or interview round. Priority is a planning
          aid, not a prediction of selection.
        </p>
      </main>
    </div>
  );
}
