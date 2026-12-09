import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchPrepOverview } from "@/lib/api";
import { currentMonday, isMonday, toIsoDate } from "@/lib/prep";
import { getSessionToken, readUserFromToken } from "@/lib/session";

import { PrepWorkbench, type PrepTab } from "./prep-workbench";

export const metadata: Metadata = {
  title: "Prep",
};

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

type PrepPageProps = {
  searchParams: Promise<RawSearchParams>;
};

const TABS: PrepTab[] = ["overview", "plan", "gaps", "mocks", "stories"];

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function PrepPage({ searchParams }: PrepPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/prep");

  const params = await searchParams;
  const requestedTab = first(params.tab) as PrepTab;
  const initialTab = TABS.includes(requestedTab) ? requestedTab : "overview";
  const requestedWeek = first(params.week);
  const weekStart = isMonday(requestedWeek) ? requestedWeek : currentMonday();
  const initialCompanyId = first(params.company);

  let data;
  try {
    data = await fetchPrepOverview(token, weekStart);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) redirect("/logout?expired=1");
    }
    throw error;
  }

  const user = readUserFromToken(token);

  return (
    <DashboardShell user={user} current="prep">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 lg:flex-row lg:items-end lg:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Prep · Phase 8</p>
            <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-2.5 py-1 text-[9px] font-medium uppercase tracking-[0.14em] text-violet-200/80">
              progress + plan + proof
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Build the gap. Track the reps.
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/40">
            Readiness uses the higher of your resume proof and the levels you
            track here. The weekly plan is track-aware, the mock log keeps you
            honest, and every story should point at a bullet you can defend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/targets"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            Target list
          </Link>
          <Link
            href="/resume"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            Master resume
          </Link>
          <Link
            href="/companies"
            className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2 text-[11px] font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.25)] transition hover:brightness-110"
          >
            Company dossiers
          </Link>
        </div>
      </div>

      <div className="mt-6">
        <PrepWorkbench
          data={data}
          initialTab={initialTab}
          initialCompanyId={initialCompanyId}
          today={toIsoDate(new Date())}
        />
      </div>
    </DashboardShell>
  );
}
