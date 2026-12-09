import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CompanyCard } from "@/components/company-card";
import { DashboardShell } from "@/components/dashboard-shell";
import { FilterPanel } from "@/components/filter-panel";
import { Pagination } from "@/components/pagination";
import { ApiError, fetchCompanies } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";

export const metadata: Metadata = {
  title: "Companies",
};

export const dynamic = "force-dynamic";

type RawSearchParams = Record<string, string | string[] | undefined>;

type CompaniesPageProps = {
  searchParams: Promise<RawSearchParams>;
};

const PAGE_SIZE = 24;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function parseCseOnly(value: string | string[] | undefined): boolean {
  if (Array.isArray(value)) return value.includes("true");
  return value !== "false";
}

type Filters = {
  q: string;
  segment: string;
  tier: string;
  batch: string;
  cseOnly: boolean;
};

function hrefFor(page: number, filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.segment) params.set("segment", filters.segment);
  if (filters.tier) params.set("tier", filters.tier);
  if (filters.batch) params.set("batch", filters.batch);
  if (!filters.cseOnly) params.set("cse_only", "false");
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `/companies?${query}` : "/companies";
}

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

export default async function CompaniesPage({
  searchParams,
}: CompaniesPageProps) {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  const params = await searchParams;
  const filters: Filters = {
    q: first(params.q).trim(),
    segment: first(params.segment),
    tier: first(params.tier),
    batch: first(params.batch),
    cseOnly: parseCseOnly(params.cse_only),
  };

  const page = Math.max(1, Number.parseInt(first(params.page), 10) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.segment) query.set("segment", filters.segment);
  if (filters.tier) query.set("tier", filters.tier);
  if (filters.batch) query.set("batch", filters.batch);
  query.set("cse_only", String(filters.cseOnly));
  query.set("limit", String(PAGE_SIZE));
  query.set("offset", String(offset));

  let data;
  try {
    data = await fetchCompanies(token, query);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  if (page > totalPages && data.total > 0) {
    redirect(hrefFor(totalPages, filters));
  }

  const tierOne =
    data.facets.tiers.find((item) => Number(item.value) === 1)?.count ?? 0;
  const batchCount = data.facets.batches.length;
  const user = readUserFromToken(token);
  const activeSummary = [
    filters.batch ? `Batch ${filters.batch}` : "All batches",
    filters.segment || null,
    filters.tier ? `Tier ${filters.tier}` : null,
    filters.q ? `“${filters.q}”` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <DashboardShell user={user} current="companies">
        <div className="page-intro flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <span aria-hidden="true" className="page-intro__beam" />
          <span aria-hidden="true" className="page-intro__orbit" />
          <div>
            <p className="eyebrow">Company intelligence</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Every company.{" "}
              <span className="text-gradient">Every batch.</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
              Know who hired your branch, for which roles, and when. Companies
              last seen in 2024 or 2025 stay in the pool — SRM drives repeat,
              and the same company can return for your cycle.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label="In view" value={data.total.toLocaleString("en-IN")} />
            <Stat label="Tier 1 total" value={tierOne} />
            <Stat label="Batches" value={batchCount} />
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <FilterPanel
              facets={data.facets}
              q={filters.q}
              segment={filters.segment}
              tier={filters.tier}
              batch={filters.batch}
              cseOnly={filters.cseOnly}
              total={data.total}
            />
          </aside>

          <section className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-white/75">
                  {filters.cseOnly ? "CSE-relevant roles" : "All roles"}
                </p>
                <p className="mt-1 text-[11px] text-white/35">
                  {activeSummary}
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[10px] text-white/35">
                Page {page} / {totalPages}
              </span>
            </div>

            {data.items.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(340px,1fr))]">
                {data.items.map((company) => (
                  <CompanyCard key={company.id} company={company} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center">
                <p className="text-sm font-medium text-white/65">
                  No companies match these filters.
                </p>
                <p className="mt-1 text-xs text-white/30">
                  Try clearing the search, switching the tier, or turning off
                  the CSE-only filter.
                </p>
                <Link
                  href="/companies"
                  className="mt-4 inline-block rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-white/70 transition hover:border-white/30 hover:text-white"
                >
                  Reset filters
                </Link>
              </div>
            )}

            <Pagination
              currentPage={page}
              totalPages={totalPages}
              total={data.total}
              limit={PAGE_SIZE}
              prevHref={page > 1 ? hrefFor(page - 1, filters) : null}
              nextHref={page < totalPages ? hrefFor(page + 1, filters) : null}
            />

            <p className="mt-6 text-[11px] leading-5 text-white/25">
              Batch is informational. Recurrence is a positive signal, not a
              recency cutoff — older companies are never removed from the list.
            </p>
          </section>
        </div>
    </DashboardShell>
  );
}
