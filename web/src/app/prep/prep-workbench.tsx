"use client";

import Link from "next/link";
import { useState } from "react";

import type { PrepOverview } from "@/lib/types";
import { formatDate, formatMinutes, formatWeekRange } from "@/lib/prep";

import { PrepGaps } from "./prep-gaps";
import { PrepMocks } from "./prep-mocks";
import { PrepPlan } from "./prep-plan-view";
import { PrepStories } from "./prep-stories";
import {
  EmptyState,
  LevelBars,
  OutcomeBadge,
  SectionHeading,
  StatCard,
  StatusBadge,
  TrackBadge,
} from "./prep-ui";

export type PrepTab = "overview" | "plan" | "gaps" | "mocks" | "stories";

const TABS: { key: PrepTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "plan", label: "Weekly plan" },
  { key: "gaps", label: "Gaps" },
  { key: "mocks", label: "Mocks" },
  { key: "stories", label: "Stories" },
];

export function PrepWorkbench({
  data,
  initialTab = "overview",
  initialCompanyId = "",
  today,
}: {
  data: PrepOverview;
  initialTab?: PrepTab;
  initialCompanyId?: string;
  today: string;
}) {
  const [tab, setTab] = useState<PrepTab>(initialTab);
  const openGaps = data.gaps.filter((gap) => gap.gap > 0);
  const done = data.week_tasks.filter((task) => task.status === "done");
  const plannedMinutes = data.week_tasks.reduce(
    (sum, task) => sum + task.minutes,
    0,
  );
  const doneMinutes = done.reduce((sum, task) => sum + task.minutes, 0);
  const readinessCompanies = data.companies
    .filter((company) => company.readiness_score != null)
    .sort(
      (left, right) =>
        (right.readiness_score ?? 0) - (left.readiness_score ?? 0),
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/30">
            Week of
          </p>
          <p className="mt-0.5 text-sm font-semibold text-white/80">
            {formatWeekRange(data.week_start)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/35">
          <span className="gradient-ring rounded-full px-3 py-1.5">
            {done.length}/{data.week_tasks.length} blocks done
          </span>
          <span className="gradient-ring rounded-full px-3 py-1.5">
            {formatMinutes(doneMinutes)} / {formatMinutes(plannedMinutes)}
          </span>
          <span className="gradient-ring rounded-full px-3 py-1.5">
            {openGaps.length} open gaps
          </span>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-1">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            aria-pressed={tab === item.key}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-[11px] font-medium transition ${
              tab === item.key
                ? "bg-violet-300/15 text-violet-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "text-white/40 hover:bg-white/[0.04] hover:text-white/75"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" ? (
        <div className="space-y-8">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Readiness matrices"
              value={data.companies.length}
              hint={`${openGaps.length} gaps across the verified matrix`}
            />
            <StatCard
              label="This week"
              value={`${data.week_tasks.length} blocks`}
              hint={`${done.length} done · ${formatMinutes(plannedMinutes)} planned`}
            />
            <StatCard
              label="Mock log"
              value={data.mock_summary.total}
              hint={
                data.mock_summary.last_date
                  ? `Last mock on ${formatDate(data.mock_summary.last_date)}`
                  : "No mocks logged yet"
              }
            />
            <StatCard
              label="Story bank"
              value={data.stories.length}
              hint="Map each story to a resume bullet"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <section>
              <SectionHeading
                eyebrow="Next 3 things"
                title="Smallest gaps to close first"
                aside={
                  <button
                    type="button"
                    onClick={() => setTab("gaps")}
                    className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
                  >
                    Open gap view →
                  </button>
                }
              />
              {openGaps.length ? (
                <div className="space-y-2">
                  {openGaps.slice(0, 3).map((gap) => (
                    <div
                      key={gap.skill_id}
                      className="flex flex-wrap items-center justify-between gap-3 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white/80">
                          {gap.name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-white/30">
                          {gap.category} · required by {gap.company_count}{" "}
                          {gap.company_count === 1 ? "company" : "companies"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-mono text-[10px] text-white/45">
                            {gap.your_level ? `L${gap.your_level}` : "—"} → L
                            {gap.target_level}
                          </p>
                          <LevelBars level={gap.your_level} />
                        </div>
                        <span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[10px] text-amber-200">
                          +{gap.gap}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  No gaps against the verified skill matrices. Add a live JD or
                  keep the proof bank current.
                </EmptyState>
              )}

              <div className="mt-5 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
                  Recent mocks
                </p>
                {data.mocks.length ? (
                  <div className="mt-2 space-y-2">
                    {data.mocks.slice(0, 3).map((mock) => (
                      <div
                        key={mock.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-white/60">
                          {mock.company_name ?? "General"} · {mock.stage}
                        </span>
                        <span className="flex items-center gap-2 text-[10px] text-white/30">
                          {formatDate(mock.mock_date)}
                          <OutcomeBadge outcome={mock.outcome} />
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-white/30">
                    No mocks logged. Log the next timed round so readiness is not
                    guesswork.
                  </p>
                )}
              </div>
            </section>

            <section>
              <SectionHeading
                eyebrow="Readiness"
                title="Company matrices"
                aside={
                  <Link
                    href="/companies"
                    className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
                  >
                    All dossiers →
                  </Link>
                }
              />
              {readinessCompanies.length ? (
                <div className="space-y-2">
                  {readinessCompanies.slice(0, 7).map((company) => (
                    <Link
                      key={company.id}
                      href={`/companies/${company.id}`}
                      className="block app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 transition hover:border-violet-300/25 hover:bg-white/[0.04]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white/80">
                            {company.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-white/30">
                            Tier {company.tier} · {company.gap_count} gaps ·{" "}
                            {company.skill_count} targets
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-white">
                          {company.readiness_score}%
                        </p>
                      </div>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-400 to-cyan-300"
                          style={{ width: `${company.readiness_score ?? 0}%` }}
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  No company has a verified skill matrix yet. Add requirements
                  from a live JD first.
                </EmptyState>
              )}

              <div className="mt-5 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
                    Story bank
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("stories")}
                    className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
                  >
                    Open →
                  </button>
                </div>
                {data.stories.length ? (
                  <div className="mt-2 space-y-2">
                    {data.stories.slice(0, 3).map((story) => (
                      <div key={story.id} className="text-xs text-white/55">
                        <p className="truncate">{story.title}</p>
                        <p className="text-[10px] text-white/25">
                          {story.value ? `${story.value} · ` : ""}
                          {story.resume_item_title ?? "No resume link"}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-white/30">
                    No stories yet. The best bullet is the one you can defend
                    with a STAR answer.
                  </p>
                )}
              </div>
            </section>
          </div>

          <section>
            <SectionHeading
              eyebrow="This week"
              title="Plan preview"
              aside={
                <button
                  type="button"
                  onClick={() => setTab("plan")}
                  className="text-[10px] font-medium text-violet-200/70 transition hover:text-violet-200"
                >
                  Edit plan →
                </button>
              }
            />
            {data.week_tasks.length ? (
              <div className="space-y-2">
                {data.week_tasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TrackBadge track={task.track} />
                      <p
                        className={`truncate text-xs ${
                          task.status === "done"
                            ? "text-white/30 line-through"
                            : "text-white/65"
                        }`}
                      >
                        {task.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-white/30">
                      <span>{formatMinutes(task.minutes)}</span>
                      <StatusBadge status={task.status} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState>
                No blocks for this week. Generate a plan from your target
                companies and available hours, or add a block manually.
              </EmptyState>
            )}
          </section>
        </div>
      ) : null}

      {tab === "plan" ? (
        <PrepPlan
          weekStart={data.week_start}
          tasks={data.week_tasks}
          companies={data.companies}
          gaps={data.gaps}
        />
      ) : null}

      {tab === "gaps" ? <PrepGaps gaps={data.gaps} /> : null}

      {tab === "mocks" ? (
        <PrepMocks
          mocks={data.mocks}
          summary={data.mock_summary}
          companies={data.companies}
          today={today}
        />
      ) : null}

      {tab === "stories" ? (
        <PrepStories
          stories={data.stories}
          resumeItems={data.resume_items}
          companies={data.companies}
          initialCompanyId={initialCompanyId}
        />
      ) : null}
    </div>
  );
}
