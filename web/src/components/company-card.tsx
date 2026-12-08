import Link from "next/link";

import type { CompanyOut, Cycle } from "@/lib/types";

import { TiltCard } from "./tilt-card";

const tierStyles: Record<number, string> = {
  1: "border-amber-300/30 bg-amber-300/10 text-amber-200",
  2: "border-violet-300/25 bg-violet-300/10 text-violet-200",
  3: "border-white/10 bg-white/[0.04] text-white/45",
};

const cycleLabels: Record<Cycle, string> = {
  intern: "Intern",
  fte: "FTE",
  ppo: "PPO",
  unknown: "Role",
};

export function CompanyCard({ company }: { company: CompanyOut }) {
  const lastSeen = company.batches.length
    ? Math.max(...company.batches)
    : null;
  const visibleFamilies = company.role_families.slice(0, 4);
  const extraFamilies = company.role_families.length - visibleFamilies.length;
  const visibleRoles = company.roles.slice(0, 3);
  const extraRoles = company.roles.length - visibleRoles.length;

  return (
    <TiltCard className="h-full min-w-0">
      <article className="card-3d group relative flex h-full min-w-0 flex-col overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent opacity-0 transition group-hover:opacity-100" />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-white">
                <Link
                  href={`/companies/${company.id}`}
                  className="transition hover:text-violet-200"
                >
                  {company.name}
                </Link>
              </h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${tierStyles[company.tier] ?? tierStyles[3]}`}
              >
                Tier {company.tier}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-white/35">{company.segment}</p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {company.has_comp_band ? (
              <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-2 py-0.5 text-[9px] font-medium text-emerald-200">
                Comp data
              </span>
            ) : null}
            {company.has_eligibility ? (
              <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-0.5 text-[9px] font-medium text-cyan-200">
                Eligibility
              </span>
            ) : null}
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {visibleFamilies.map((family) => (
            <span
              key={family}
              className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] text-white/45"
            >
              {family}
            </span>
          ))}
          {extraFamilies > 0 ? (
            <span className="rounded-md px-1.5 py-0.5 text-[10px] text-white/25">
              +{extraFamilies}
            </span>
          ) : null}
        </div>

        <div className="mt-4 flex-1 space-y-1.5">
          {visibleRoles.map((role, index) => (
            <div
              key={`${role.batch}-${role.title}-${index}`}
              className="flex items-baseline justify-between gap-3 text-xs"
            >
              <span className="truncate text-white/65">{role.title}</span>
              <span className="shrink-0 font-mono text-[10px] text-white/30">
                {role.batch} · {cycleLabels[role.cycle]}
              </span>
            </div>
          ))}
          {extraRoles > 0 ? (
            <p className="text-[11px] text-white/25">+{extraRoles} more roles</p>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3 text-[10px] text-white/30">
          <span>{company.listings_count} listings</span>
          <span>{company.jd_count} JDs</span>
          <span className="ml-auto inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/70 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
            {lastSeen ? `Last seen ${lastSeen}` : "Batch unknown"}
          </span>
          <Link
            href={`/companies/${company.id}`}
            className="basis-full pt-1 text-[11px] font-medium text-violet-200/70 transition hover:text-violet-100"
          >
            Open company dossier →
          </Link>
        </div>
      </article>
    </TiltCard>
  );
}
