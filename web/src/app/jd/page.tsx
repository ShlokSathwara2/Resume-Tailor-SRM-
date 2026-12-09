import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchJdCompanies } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";

import { JdWorkbench } from "./jd-workbench";

export const metadata: Metadata = {
  title: "Live JD",
};

export const dynamic = "force-dynamic";

type JdPageProps = {
  searchParams: Promise<{
    company?: string | string[];
  }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function JdPage({ searchParams }: JdPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/jd");

  let companies;
  try {
    companies = await fetchJdCompanies(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const params = await searchParams;
  const requested = first(params.company);
  const initialCompanyId = companies.items.some(
    (company) => company.id === requested,
  )
    ? requested
    : undefined;
  const user = readUserFromToken(token);

  return (
    <DashboardShell user={user} current="jd">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <p className="eyebrow">Phase 4 · Live job descriptions</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Read the posting.{" "}
            <span className="text-gradient">See the delta.</span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
            Paste a JD or fetch a public posting. The parser extracts required
            and preferred skills, tools, seniority, cycle, location and
            eligibility lines, then compares them with your saved profile and
            the company archetype. Nothing is guessed.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            ["Deterministic", "parser"],
            ["Read-only", "comparison"],
            ["Master resume", "untouched"],
          ].map(([value, label]) => (
            <div
              key={label}
              className="gradient-ring rounded-2xl px-4 py-3 text-center"
            >
              <p className="text-xs font-semibold tracking-tight text-white">
                {value}
              </p>
              <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-7">
        <JdWorkbench
          companies={companies.items}
          initialCompanyId={initialCompanyId}
        />
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        Ten real portal JDs are covered by parser fixtures. Short, generic or
        unrecognizable pages return a 422 instead of a guessed result. A parse is
        stored as immutable evidence only when a company is selected; it never
        writes to the master resume.
      </p>
    </DashboardShell>
  );
}
