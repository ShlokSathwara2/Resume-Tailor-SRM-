import Link from "next/link";

import type { CompanyFacets } from "@/lib/types";

import { AnimatedButton } from "./animated-button";

type FilterPanelProps = {
  facets: CompanyFacets;
  q: string;
  segment: string;
  tier: string;
  batch: string;
  cseOnly: boolean;
  total: number;
};

const fieldClass =
  "w-full min-w-0 max-w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white outline-none transition focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/20";

export function FilterPanel({
  facets,
  q,
  segment,
  tier,
  batch,
  cseOnly,
  total,
}: FilterPanelProps) {
  return (
    <form
      action="/companies"
      method="get"
      className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight text-white">
          Filters
        </h2>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white/40">
          {total} in view
        </span>
      </div>

      <div className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="q"
            className="block text-[11px] font-medium tracking-wide text-white/45"
          >
            Search
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Company or portal spelling…"
            className={fieldClass}
          />
        </div>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <div className="min-w-0 space-y-1.5">
            <label
              htmlFor="segment"
              className="block text-[11px] font-medium tracking-wide text-white/45"
            >
              Segment
            </label>
            <select
              id="segment"
              name="segment"
              defaultValue={segment}
              className={fieldClass}
            >
              <option value="" className="bg-[#120e20]">
                All segments
              </option>
              {facets.segments.map((item) => (
                <option
                  key={String(item.value)}
                  value={String(item.value)}
                  className="bg-[#120e20]"
                >
                  {String(item.value)} ({item.count})
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-1.5">
            <label
              htmlFor="tier"
              className="block text-[11px] font-medium tracking-wide text-white/45"
            >
              Tier
            </label>
            <select
              id="tier"
              name="tier"
              defaultValue={tier}
              className={fieldClass}
            >
              <option value="" className="bg-[#120e20]">
                All tiers
              </option>
              {facets.tiers.map((item) => (
                <option
                  key={String(item.value)}
                  value={String(item.value)}
                  className="bg-[#120e20]"
                >
                  Tier {String(item.value)} ({item.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="batch"
            className="block text-[11px] font-medium tracking-wide text-white/45"
          >
            Batch
          </label>
          <select
            id="batch"
            name="batch"
            defaultValue={batch}
            className={fieldClass}
          >
            <option value="" className="bg-[#120e20]">
              All batches
            </option>
            {facets.batches.map((item) => (
              <option
                key={String(item.value)}
                value={String(item.value)}
                className="bg-[#120e20]"
              >
                {String(item.value)} ({item.count})
              </option>
            ))}
          </select>
          <p className="pt-0.5 text-[10px] leading-4 text-white/25">
            Optional. The list never drops a company because its last visit was
            2024 or 2025.
          </p>
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.025] p-3">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              name="cse_only"
              value="true"
              defaultChecked={cseOnly}
              className="mt-0.5 h-4 w-4 shrink-0 accent-violet-500"
            />
            <input type="hidden" name="cse_only" value="false" />
            <span>
              <span className="block text-xs font-medium text-white/75">
                CSE-relevant roles only
              </span>
              <span className="mt-0.5 block text-[10px] leading-4 text-white/30">
                Hides core GET/PGET rows and companies with only core roles.
              </span>
            </span>
          </label>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <AnimatedButton type="submit" className="flex-1 text-center text-sm">
          Apply filters
        </AnimatedButton>
        <Link
          href="/companies"
          className="shrink-0 text-xs font-medium text-white/35 transition hover:text-white/70"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}
