"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMemo, useState } from "react";

import type {
  JDCompanyOption,
  JDRequirement,
  TailorItem,
  TailorPreview,
} from "@/lib/types";

import { RenderPanel } from "./render-panel";
import { RewritePanel, type ApprovedBullet } from "./rewrite-panel";

type TailoringMode = "copy" | "hide";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

const KIND_LABELS: Record<string, string> = {
  education: "Education",
  experience: "Experience",
  project: "Project",
  research: "Research",
  achievement: "Achievement",
  certification: "Certification",
};

const KIND_TONES: Record<string, "violet" | "cyan" | "amber" | "neutral" | "emerald"> = {
  education: "cyan",
  experience: "violet",
  project: "emerald",
  research: "amber",
  achievement: "neutral",
  certification: "neutral",
};

function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "violet" | "cyan" | "amber" | "rose" | "emerald";
}) {
  const tones: Record<string, string> = {
    neutral: "border-white/10 bg-white/[0.04] text-white/55",
    violet: "border-violet-300/20 bg-violet-300/10 text-violet-100/80",
    cyan: "border-cyan-300/20 bg-cyan-300/10 text-cyan-100/80",
    amber: "border-amber-300/20 bg-amber-300/10 text-amber-100/80",
    rose: "border-rose-300/20 bg-rose-300/10 text-rose-100/80",
    emerald: "border-emerald-300/20 bg-emerald-300/10 text-emerald-100/80",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function Stat({
  label,
  value,
  detail,
  warning,
}: {
  label: string;
  value: string | number;
  detail?: string;
  warning?: boolean;
}) {
  return (
    <div
      className={`rounded-xl px-3 py-2.5 ${
        warning
          ? "border border-rose-300/25 bg-rose-300/[0.07]"
          : "gradient-ring"
      }`}
    >
      <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
        {label}
      </p>
      <p
        className={`mt-0.5 truncate text-sm font-semibold ${
          warning ? "text-rose-200" : "text-white"
        }`}
      >
        {value}
      </p>
      {detail ? (
        <p className="mt-0.5 truncate text-[10px] text-white/30">{detail}</p>
      ) : null}
    </div>
  );
}

function scoreTone(score: number): "emerald" | "cyan" | "amber" | "rose" {
  if (score >= 55) return "emerald";
  if (score >= 35) return "cyan";
  if (score >= 15) return "amber";
  return "rose";
}

function modeLabel(mode: TailoringMode): string {
  return mode === "copy" ? "Create a tailored copy" : "Keep the original, hide unneeded items";
}

export function TailorWorkbench({
  companies,
  initialCompanyId,
  initialJdId,
  initialPageBudget,
  identityReady,
  preview,
  previewError,
}: {
  companies: JDCompanyOption[];
  initialCompanyId?: string;
  initialJdId?: string;
  initialPageBudget: 1 | 2;
  identityReady: boolean;
  preview: TailorPreview | null;
  previewError: string | null;
}) {
  const router = useRouter();
  const [companyId, setCompanyId] = useState(initialCompanyId ?? "");
  const [pageBudget, setPageBudget] = useState<1 | 2>(initialPageBudget);
  const [mode, setMode] = useState<TailoringMode>("copy");
  const [rewriteItem, setRewriteItem] = useState<TailorItem | null>(null);
  // Locked rewrite drafts, kept above the drawer so the build step can use them.
  const [approved, setApproved] = useState<Record<string, ApprovedBullet[]>>({});
  const [renderOpen, setRenderOpen] = useState(false);

  const previewItems = useMemo(() => preview?.items ?? [], [preview]);

  // Local keep/drop overrides layered on top of the suggested selection.
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  // Local order override: item ids in the user's chosen order.
  const [order, setOrder] = useState<string[] | null>(null);

  const selectedIds = useMemo(() => {
    const ids = new Set<string>();
    if (!preview) return ids;
    for (const item of previewItems) {
      const keep = overrides[item.id] ?? item.suggested_keep;
      if (keep) ids.add(item.id);
    }
    return ids;
  }, [preview, previewItems, overrides]);

  const orderedSelected = useMemo(() => {
    const pool = previewItems.filter((item) => selectedIds.has(item.id));
    if (!order) return pool;
    const rank = new Map(order.map((id, index) => [id, index]));
    return [...pool].sort((a, b) => {
      const aRank = rank.get(a.id);
      const bRank = rank.get(b.id);
      if (aRank === undefined && bRank === undefined) return 0;
      if (aRank === undefined) return 1;
      if (bRank === undefined) return -1;
      return aRank - bRank;
    });
  }, [previewItems, selectedIds, order]);

  const droppedItems = useMemo(
    () => previewItems.filter((item) => !selectedIds.has(item.id)),
    [previewItems, selectedIds],
  );

  const selectedLines = useMemo(
    () =>
      orderedSelected.reduce((total, item) => total + item.estimated_lines, 0),
    [orderedSelected],
  );

  const capacity = preview?.line_capacity ?? 0;
  const overBudget = selectedLines > capacity;
  const approvedTotal = useMemo(
    () =>
      Object.values(approved).reduce(
        (total, bullets) => total + bullets.length,
        0,
      ),
    [approved],
  );

  function navigate(next: {
    companyId?: string;
    jdId?: string | null;
    pageBudget?: 1 | 2;
  }) {
    const params = new URLSearchParams();
    const nextCompany = next.companyId ?? companyId;
    if (nextCompany) params.set("company", nextCompany);
    const nextJd =
      next.jdId === undefined ? initialJdId : (next.jdId ?? undefined);
    if (nextJd) params.set("jd", nextJd);
    const nextPages = next.pageBudget ?? pageBudget;
    if (nextPages === 2) params.set("pages", "2");
    const query = params.toString();
    router.push(query ? `/tailor?${query}` : "/tailor");
  }

  function handleCompanyChange(value: string) {
    setCompanyId(value);
    setOverrides({});
    setOrder(null);
    setRewriteItem(null);
    setApproved({});
    setRenderOpen(false);
    navigate({ companyId: value, jdId: null, pageBudget });
  }

  function handlePageBudget(value: 1 | 2) {
    setPageBudget(value);
    setOverrides({});
    setOrder(null);
    setRewriteItem(null);
    setApproved({});
    setRenderOpen(false);
    navigate({ pageBudget: value });
  }

  function toggleItem(id: string) {
    setOverrides((previous) => ({
      ...previous,
      [id]: !(previous[id] ?? selectedIds.has(id)),
    }));
  }

  function moveItem(id: string, direction: -1 | 1) {
    const current = orderedSelected.map((item) => item.id);
    const index = current.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= current.length) return;
    [current[index], current[target]] = [current[target], current[index]];
    setOrder(current);
  }

  function resetOverrides() {
    setOverrides({});
    setOrder(null);
  }

  if (!preview) {
    return (
      <div className="glass-panel relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/40 to-transparent" />
        <p className="eyebrow">Phases 5–7 · Tailor, rewrite & export</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          Select a company to build a preview
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-white/45">
          Pick a company below. The engine will use its archetype and stored
          skill overrides, plus your latest saved JD when one exists, to score
          every master-resume item and propose a selection under the page
          budget. Open any selected item to draft a claim-safe rewrite, then
          export an ATS-checked PDF and DOCX.
        </p>

        {previewError ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-amber-300/25 bg-amber-300/[0.07] px-4 py-3 text-[12px] leading-5 text-amber-100/80"
          >
            {previewError}
          </p>
        ) : null}

        <div className="mt-6 max-w-xl">
          <label className={labelClass}>
            Company
            <select
              value={companyId}
              onChange={(event) => handleCompanyChange(event.target.value)}
              className={`${fieldClass} mt-1.5`}
            >
              <option value="">Choose a company…</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  Tier {company.tier} · {company.name} — {company.segment}
                </option>
              ))}
            </select>
          </label>
        </div>

        {companies.some((company) => company.id === companyId) ? (
          <p className="mt-3 text-[11px] text-white/30">
            Loading the preview…
          </p>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            ["01", "Select", "Company archetype + overrides, or a saved JD."],
            ["02", "Rank", "Requirement overlap, keywords, proof quality."],
            ["03", "Review", "Keep/drop and reorder under the page budget."],
            ["04", "Rewrite", "Claim-safe side-by-side drafts you edit and lock."],
            ["05", "Export", "Single-column PDF + DOCX that pass ATS checks."],
          ].map(([index, title, copy]) => (
            <div key={index} className="gradient-ring rounded-2xl p-4">
              <p className="font-mono text-[10px] text-violet-200/50">{index}</p>
              <p className="mt-2 text-sm font-medium text-white/75">{title}</p>
              <p className="mt-1 text-[11px] leading-5 text-white/35">{copy}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3 text-[11px] leading-5 text-cyan-100/50">
          Preview only. Choosing items here does not edit, overwrite or delete
          your master resume; exports are generated on demand.
        </div>
      </div>
    );
  }

  const usingBaseline = preview.jd === null;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent" />
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <p className="eyebrow">Tailoring workbench · Phases 5–7</p>
            <h2 className="mt-1 max-w-2xl text-2xl font-semibold tracking-tight text-white">
              {preview.company.name}
            </h2>
            <p className="mt-1 text-xs text-white/40">
              {preview.company.segment} · {preview.archetype.label} ·{" "}
              {preview.cycle === "unknown"
                ? "cycle unknown"
                : `${preview.cycle.toUpperCase()} ordering`}
            </p>
            <p className="mt-1 text-[11px] text-white/30">
              {usingBaseline
                ? "Using company baseline (archetype + overrides). No saved JD selected."
                : `${preview.jd?.title ?? "Saved JD"} · ${preview.jd?.source_type}${
                    preview.jd?.employment_type === "unknown"
                      ? ""
                      : ` · ${preview.jd?.employment_type.toUpperCase()}`
                  }`}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className={`${labelClass} min-w-[190px]`}>
              Company
              <select
                value={companyId}
                onChange={(event) => handleCompanyChange(event.target.value)}
                className={`${fieldClass} mt-1.5`}
              >
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    Tier {company.tier} · {company.name}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <p className={labelClass}>Page budget</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
                {([1, 2] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handlePageBudget(value)}
                    className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                      pageBudget === value
                        ? "bg-white/[0.08] text-white shadow-[0_0_18px_rgba(168,85,247,0.12)]"
                        : "text-white/35 hover:text-white/60"
                    }`}
                  >
                    {value} page{value === 2 ? "s" : ""}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Mode */}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-black/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
              Tailoring mode · UI only
            </p>
            <p className="mt-1 text-xs text-white/55">{modeLabel(mode)}</p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1">
            {(["copy", "hide"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMode(value)}
                className={`rounded-lg px-3 py-2 text-[11px] font-medium transition ${
                  mode === value
                    ? "bg-white/[0.08] text-white"
                    : "text-white/35 hover:text-white/60"
                }`}
              >
                {value === "copy" ? "Tailored copy" : "Hide unneeded"}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat
            label="Estimated lines"
            value={`${selectedLines} / ${capacity}`}
            detail={overBudget ? "over budget" : "within capacity"}
            warning={overBudget}
          />
          <Stat
            label="Suggested in"
            value={preview.summary.kept_count}
            detail={`${preview.summary.dropped_count} suggested out`}
          />
          <Stat label="Your selection" value={orderedSelected.length} />
          <Stat label="Requirements" value={preview.requirements.length} />
        </div>

        {overBudget ? (
          <div
            role="status"
            className="mt-4 rounded-xl border border-rose-300/25 bg-rose-300/[0.07] px-4 py-3 text-[11px] leading-5 text-rose-100/70"
          >
            Over budget: {selectedLines} estimated lines vs {capacity} available.
            Drop or shorten items before building, or build anyway and let the
            checks report the actual page count.
          </div>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-violet-300/20 bg-[linear-gradient(120deg,rgba(76,29,149,0.22),rgba(8,145,178,0.10))] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-white/80">
              Build the file
            </p>
            <p className="mt-0.5 text-[10px] leading-4 text-white/40">
              {approvedTotal} locked rewrite
              {approvedTotal === 1 ? "" : "s"} · {orderedSelected.length} item
              {orderedSelected.length === 1 ? "" : "s"} · {pageBudget}-page
              budget
            </p>
            {!identityReady ? (
              <p className="mt-1 text-[10px] leading-4 text-amber-200/75">
                Add your resume identity first —{" "}
                <Link
                  href="/resume#identity"
                  className="underline underline-offset-2 hover:text-amber-100"
                >
                  name, contact and links
                </Link>
                .
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setRenderOpen(true)}
            disabled={!orderedSelected.length}
            className="shrink-0 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.25)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Build ATS resume
          </button>
        </div>
      </section>

      {/* Requirements */}
      <section className="gradient-ring relative overflow-hidden rounded-2xl p-5">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/40 to-transparent" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Merged requirements</p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
              What this selection is scored against
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Chip tone="violet">{preview.requirements.length} total</Chip>
            <Chip tone="amber">
              {preview.requirements.filter((item) => item.status !== "meets").length} gaps
            </Chip>
            <Chip tone="rose">
              {preview.requirements.filter((item) => item.status === "missing").length} missing
            </Chip>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {preview.requirements.length ? (
            preview.requirements.slice(0, 40).map((requirement) => (
              <RequirementChip key={requirement.skill_id} requirement={requirement} />
            ))
          ) : (
            <span className="text-[11px] text-white/25">
              No merged requirements found.
            </span>
          )}
        </div>

        {preview.jd_keywords.length ? (
          <div className="mt-4 border-t border-white/[0.06] pt-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
              JD keywords
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preview.jd_keywords.slice(0, 28).map((keyword) => (
                <Chip key={keyword}>{keyword}</Chip>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* Selected / dropped */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] xl:items-start">
        <section className="gradient-ring relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/40 to-transparent" />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Suggested in</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
                Items on the page now
              </h3>
              <p className="mt-1 text-[10px] leading-4 text-white/30">
                Open Rewrite on any item for a claim-safe side-by-side draft.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Chip tone={overBudget ? "rose" : "emerald"}>
                {selectedLines} / {capacity} lines
              </Chip>
              <button
                type="button"
                onClick={resetOverrides}
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/45 transition hover:text-white/80"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {orderedSelected.length ? (
              orderedSelected.map((item, index) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  position={index + 1}
                  kept
                  lockedCount={approved[item.id]?.length ?? 0}
                  onToggle={() => toggleItem(item.id)}
                  onRewrite={() => setRewriteItem(item)}
                  onMoveUp={index > 0 ? () => moveItem(item.id, -1) : undefined}
                  onMoveDown={
                    index < orderedSelected.length - 1
                      ? () => moveItem(item.id, 1)
                      : undefined
                  }
                />
              ))
            ) : (
              <p className="rounded-xl border border-white/[0.06] bg-black/10 px-3.5 py-3 text-[11px] text-white/30">
                Nothing selected. Toggle items from the left-out list.
              </p>
            )}
          </div>
        </section>

        <section className="gradient-ring relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-300/30 to-transparent" />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Left out</p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
                Suggested drop
              </h3>
            </div>
            <Chip>{droppedItems.length}</Chip>
          </div>

          <div className="mt-4 space-y-3">
            {droppedItems.length ? (
              droppedItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  kept={false}
                  onToggle={() => toggleItem(item.id)}
                />
              ))
            ) : (
              <p className="rounded-xl border border-white/[0.06] bg-black/10 px-3.5 py-3 text-[11px] text-white/30">
                Everything is selected. Drop items to make room.
              </p>
            )}
          </div>
        </section>
      </div>

      <p className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[0.04] px-4 py-3 text-[11px] leading-5 text-cyan-100/50">
        Preview only. Building creates a PDF and DOCX on demand from the current
        selection and locked drafts; it does not edit, overwrite or delete your
        master resume or saved JD. Unlocked drafts are never included.
      </p>

      {rewriteItem ? (
        <RewritePanel
          item={rewriteItem}
          companyId={preview.company.id}
          jdId={preview.jd?.id}
          approved={approved[rewriteItem.id] ?? []}
          onApprovedChange={(bullets) =>
            setApproved((previous) => ({
              ...previous,
              [rewriteItem.id]: bullets,
            }))
          }
          onClose={() => setRewriteItem(null)}
        />
      ) : null}

      {renderOpen ? (
        <RenderPanel
          companyName={preview.company.name}
          companyId={preview.company.id}
          jdId={preview.jd?.id}
          pageBudget={pageBudget}
          items={orderedSelected.map((item) => ({
            id: item.id,
            title: item.title,
            lockedCount: approved[item.id]?.length ?? 0,
          }))}
          approved={approved}
          identityReady={identityReady}
          overBudget={overBudget}
          onClose={() => setRenderOpen(false)}
        />
      ) : null}
    </div>
  );
}

const SOURCE_LABELS: Record<string, string> = {
  live_jd_required: "JD required",
  live_jd_preferred: "JD preferred",
  live_jd_mentioned: "JD mentioned",
  company_override: "Company override",
  archetype: "Archetype",
  default: "Default",
};

function RequirementChip({ requirement }: { requirement: JDRequirement }) {
  const tone =
    requirement.status === "meets"
      ? "emerald"
      : requirement.status === "gap"
        ? "amber"
        : "rose";
  return (
    <Chip tone={tone}>
      {requirement.name}
      <span className="opacity-60">
        L{requirement.target_level} ·{" "}
        {SOURCE_LABELS[requirement.level_source] ?? requirement.level_source}
      </span>
    </Chip>
  );
}

function ItemCard({
  item,
  position,
  kept,
  lockedCount = 0,
  onToggle,
  onRewrite,
  onMoveUp,
  onMoveDown,
}: {
  item: TailorItem;
  position?: number;
  kept: boolean;
  lockedCount?: number;
  onToggle: () => void;
  onRewrite?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const kindTone = KIND_TONES[item.kind] ?? "neutral";
  const matched = item.matched_requirements;
  const keywords = item.keyword_hits;

  return (
    <article
      className={`rounded-xl border px-3.5 py-3 transition ${
        kept
          ? "border-white/[0.08] bg-white/[0.03]"
          : "border-white/[0.05] bg-black/10 opacity-80"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {position ? (
              <span className="font-mono text-[10px] text-white/25">
                {String(position).padStart(2, "0")}
              </span>
            ) : null}
            <Chip tone={kindTone}>{KIND_LABELS[item.kind] ?? item.kind}</Chip>
            <Chip tone={scoreTone(item.score)}>{item.score.toFixed(1)}</Chip>
            {lockedCount ? <Chip tone="cyan">{lockedCount} locked</Chip> : null}
            <span className="text-[10px] text-white/25">
              {item.estimated_lines} lines
            </span>
          </div>
          <p className="mt-1.5 truncate text-sm font-medium text-white/80">
            {item.title}
          </p>
          {item.organization ? (
            <p className="mt-0.5 truncate text-[11px] text-white/35">
              {item.organization}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {kept ? (
            <>
              {onRewrite ? (
                <button
                  type="button"
                  onClick={onRewrite}
                  className="rounded-lg border border-violet-300/25 bg-violet-300/10 px-2 py-1 text-[10px] font-semibold text-violet-100/80 transition hover:border-violet-300/40"
                >
                  ✦ Rewrite
                </button>
              ) : null}
              <button
                type="button"
                onClick={onMoveUp}
                disabled={!onMoveUp}
                aria-label="Move item up"
                className="rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-1 text-[10px] text-white/40 transition hover:text-white disabled:opacity-25"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={onMoveDown}
                disabled={!onMoveDown}
                aria-label="Move item down"
                className="rounded-lg border border-white/10 bg-white/[0.04] px-1.5 py-1 text-[10px] text-white/40 transition hover:text-white disabled:opacity-25"
              >
                ↓
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={kept}
            className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition ${
              kept
                ? "border-rose-300/25 bg-rose-300/10 text-rose-100/80 hover:border-rose-300/40"
                : "border-emerald-300/25 bg-emerald-300/10 text-emerald-100/80 hover:border-emerald-300/40"
            }`}
          >
            {kept ? "Drop" : "Keep"}
          </button>
        </div>
      </div>

      {item.reasons.length ? (
        <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-white/35">
          {item.reasons.join(" ")}
        </p>
      ) : null}

      {(matched.length || keywords.length) ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {matched.slice(0, 4).map((match) => (
            <Chip key={match.skill_id} tone="violet">
              {match.name} L{match.level}/{match.target_level}
            </Chip>
          ))}
          {keywords.slice(0, 4).map((keyword) => (
            <Chip key={keyword} tone="cyan">
              {keyword}
            </Chip>
          ))}
        </div>
      ) : null}

      {(item.bullets.length || item.summary) ? (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="text-[10px] font-medium text-white/30 transition hover:text-white/60"
          >
            {expanded ? "Hide details" : "Show details"}
          </button>
          {expanded ? (
            <div className="mt-2 space-y-1.5 border-t border-white/[0.06] pt-2 text-[11px] leading-5 text-white/45">
              {item.summary ? <p>{item.summary}</p> : null}
              {item.bullets.slice(0, 4).map((bullet) => (
                <p key={bullet} className="before:mr-1 before:text-white/20 before:content-['•']">
                  {bullet}
                </p>
              ))}
              {item.metric ? (
                <p>
                  <span className="text-white/25">Metric </span>
                  {item.metric}
                  {item.metric_how_measured
                    ? ` · ${item.metric_how_measured}`
                    : " · how measured unknown"}
                </p>
              ) : null}
              {item.url ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-200/70 underline-offset-2 hover:underline"
                >
                  Proof link
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}