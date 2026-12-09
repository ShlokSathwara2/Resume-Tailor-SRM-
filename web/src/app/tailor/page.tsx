import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import {
  ApiError,
  fetchJdCompanies,
  fetchProfile,
  fetchTailorPreview,
  fetchUploads,
} from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";
import type { TailorPreview } from "@/lib/types";

import { GeneratePanel } from "./generate-panel";
import { TailorWorkbench } from "./tailor-workbench";

export const metadata: Metadata = {
  title: "Tailor Resume",
};

export const dynamic = "force-dynamic";

type TailorPageProps = {
  searchParams: Promise<{
    company?: string | string[];
    jd?: string | string[];
    pages?: string | string[];
  }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function TailorPage({ searchParams }: TailorPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tailor");

  let companies;
  let profile;
  let uploads;
  try {
    [companies, profile, uploads] = await Promise.all([
      fetchJdCompanies(token),
      fetchProfile(token),
      fetchUploads(token),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
  const identityReady = Boolean(profile.full_name?.trim());

  const params = await searchParams;
  const requestedCompany = first(params.company);
  const requestedJd = first(params.jd);
  const requestedPages = first(params.pages);

  const initialCompanyId = companies.items.some(
    (company) => company.id === requestedCompany,
  )
    ? requestedCompany
    : undefined;

  const pageBudget = requestedPages === "2" ? 2 : 1;

  const user = readUserFromToken(token);

  let preview: TailorPreview | null = null;
  let previewError: string | null = null;
  if (initialCompanyId) {
    try {
      preview = await fetchTailorPreview(token, initialCompanyId, {
        jdId: requestedJd || undefined,
        pageBudget,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          redirect("/logout?expired=1");
        }
        if (error.status === 404) {
          previewError = error.message;
        } else {
          throw error;
        }
      } else {
        throw error;
      }
    }
  }

  return (
    <DashboardShell user={user} current="tailor">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <p className="eyebrow">Phases 5–7 · Rank, rewrite & export</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Pick a company.{" "}
            <span className="text-gradient">
              See what stays, sharpen it, ship the file.
            </span>
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-white/45">
            The relevance engine scores every master-resume item against the
            merged requirement set (live JD &gt; company override &gt; archetype).
            You choose what stays and what goes, open claim-safe rewrites that
            only rephrase what the item already proves, then export an
            ATS-checked PDF and DOCX. The master resume is never modified.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {[
            ["Requirement overlap", "scoring"],
            ["Proof & metrics", "quality"],
            ["Page budget", "1 or 2 pages"],
            ["Honesty guardrails", "no new claims"],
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
        <GeneratePanel
          companies={companies.items}
          uploads={uploads.items}
          initialCompanyId={initialCompanyId}
          initialJdId={requestedJd || undefined}
          initialPageBudget={pageBudget}
          identityReady={Boolean(profile.full_name?.trim() && profile.email?.trim())}
        />
      </div>

      <div className="mt-7">
        <TailorWorkbench
          companies={companies.items}
          initialCompanyId={initialCompanyId}
          initialJdId={requestedJd || undefined}
          initialPageBudget={pageBudget}
          identityReady={identityReady}
          preview={preview}
          previewError={previewError}
        />
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        Exports are generated on demand and are never written to your master
        resume. Locked rewrites are re-checked by the server before they reach a
        file; unlocked drafts and blocked suggestions are ignored. Existing
        resumes can be imported from the{" "}
        <Link
          href="/resume"
          className="underline underline-offset-2 hover:text-white/50"
        >
          master resume page
        </Link>{" "}
        for use as a light-edit source.
      </p>
    </DashboardShell>
  );
}