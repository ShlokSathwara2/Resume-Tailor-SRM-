"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";

import {
  deleteTaskAction,
  generatePlanAction,
  saveTaskAction,
  setTaskStatusAction,
} from "@/app/prep/actions";
import type {
  PrepCompany,
  PrepGap,
  PrepTask,
  PrepTrack,
} from "@/lib/types";
import {
  DAY_LABELS,
  currentMonday,
  formatDayDate,
  formatMinutes,
  formatWeekRange,
  shiftWeek,
  weekDates,
} from "@/lib/prep";

import {
  EmptyState,
  SectionHeading,
  StatCard,
  StatusBadge,
  SubmitButton,
  TrackBadge,
} from "./prep-ui";

const TRACK_OPTIONS: PrepTrack[] = [
  "dsa",
  "system-design",
  "mlops",
  "sql",
  "aptitude",
  "core-cs",
  "project",
  "mock",
  "behavioural",
  "company",
  "other",
];

const TRACK_LABELS: Record<PrepTrack, string> = {
  dsa: "DSA",
  "system-design": "System design",
  mlops: "MLOps",
  sql: "SQL",
  aptitude: "Aptitude",
  "core-cs": "Core CS",
  project: "Project",
  mock: "Mock interview",
  behavioural: "Behavioural",
  company: "Company dossier",
  other: "Other",
};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function WeekNav({ weekStart }: { weekStart: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        href={`/prep?week=${shiftWeek(weekStart, -1)}&tab=plan`}
        className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/50 transition hover:border-white/20 hover:text-white/80"
      >
        ← Previous
      </Link>
      <Link
        href={`/prep?week=${currentMonday()}&tab=plan`}
        className="rounded-full border border-violet-300/20 bg-violet-300/[0.07] px-3 py-1.5 text-[10px] font-medium text-violet-200/80 transition hover:border-violet-300/40 hover:text-violet-100"
      >
        This week
      </Link>
      <Link
        href={`/prep?week=${shiftWeek(weekStart, 1)}&tab=plan`}
        className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/50 transition hover:border-white/20 hover:text-white/80"
      >
        Next →
      </Link>
    </div>
  );
}

function GenerateForm({
  weekStart,
  companies,
}: {
  weekStart: string;
  companies: PrepCompany[];
}) {
  const [state, formAction] = useActionState(generatePlanAction, {});
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        companies
          .filter((company) => company.gap_count > 0)
          .slice(0, 3)
          .map((company) => company.id),
      ),
  );
  const filtered = companies.filter((company) =>
    company.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const toggleCompany = (companyId: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(companyId)) next.delete(companyId);
      else next.add(companyId);
      return next;
    });
  };

  return (
    <form
      action={formAction}
      className="rounded-3xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.5),rgba(14,10,26,0.8))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.3)] sm:p-6"
    >
      <input type="hidden" name="week_start" value={weekStart} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Weekly generator</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
            Build a week from your gaps
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/35">
            Target companies set the weighting; available hours set the size.
            Product weeks weight DSA; consulting/BFSI weeks weight SQL,
            aptitude and behavioural reps. Generated blocks are editable.
          </p>
        </div>
        <SubmitButton pendingLabel="Generating…">
          Generate week
        </SubmitButton>
      </div>

      {state.error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p
          aria-live="polite"
          className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
        >
          {state.message}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelClass}>
          Hours available
          <input
            className={`${fieldClass} mt-1.5`}
            name="hours_available"
            type="number"
            min="2"
            max="40"
            defaultValue="10"
            required
          />
          <span className="mt-1 block text-[10px] font-normal text-white/25">
            Include only time you can actually protect this week.
          </span>
        </label>
        <label className={labelClass}>
          Focus
          <select className={`${fieldClass} mt-1.5`} name="focus" defaultValue="auto">
            <option value="auto">Auto from selected companies</option>
            <option value="product">Product / DSA-weighted</option>
            <option value="consulting">Consulting / SQL-weighted</option>
            <option value="balanced">Balanced</option>
          </select>
        </label>
        <label className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3 text-xs leading-5 text-white/45">
          <input
            type="checkbox"
            name="include_mlops"
            className="mt-0.5 accent-violet-400"
          />
          <span>
            Continue my existing MLOps track
            <span className="mt-0.5 block text-[10px] text-white/25">
              Optional block only when the week has room. No external sync is
              implied.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-medium tracking-wide text-white/50">
            Target companies
          </p>
          <span className="text-[10px] text-white/25">
            {companies.length} with a verified matrix
          </span>
        </div>
        {companies.length ? (
          <>
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter companies…"
              className={`${fieldClass} mt-2 max-w-sm`}
            />
            <div className="mt-2 grid max-h-52 gap-1.5 overflow-y-auto rounded-xl border border-white/[0.07] bg-black/15 p-2 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((company) => (
                <label
                  key={company.id}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-white/55 transition hover:bg-white/[0.04]"
                >
                  <input
                    type="checkbox"
                    name="company_id"
                    value={company.id}
                    checked={selected.has(company.id)}
                    onChange={() => toggleCompany(company.id)}
                    className="accent-violet-400"
                  />
                  <span className="min-w-0 truncate">{company.name}</span>
                  <span className="ml-auto shrink-0 font-mono text-[9px] text-white/25">
                    T{company.tier} · {company.gap_count}g
                  </span>
                </label>
              ))}
              {filtered.length === 0 ? (
                <p className="col-span-full px-2 py-3 text-xs text-white/30">
                  No company matches that filter.
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <p className="mt-2 text-xs leading-5 text-white/30">
            No company has a verified skill matrix yet. The generator still
            builds a balanced week; add a live JD to make the weighting
            company-specific.
          </p>
        )}
        <p className="mt-2 text-[10px] leading-4 text-white/25">
          Auto focus ties stay product because DSA is the common denominator.
          Unfinished generated blocks are replaced when you regenerate; completed
          and manual blocks are kept.
        </p>
      </div>
    </form>
  );
}

function TaskForm({
  weekStart,
  task,
  companies,
  gaps,
}: {
  weekStart: string;
  task?: PrepTask;
  companies: PrepCompany[];
  gaps: PrepGap[];
}) {
  const [state, formAction] = useActionState(saveTaskAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && !task) formRef.current?.reset();
  }, [state.ok, task]);

  const companyMissing =
    task?.company_id &&
    !companies.some((company) => company.id === task.company_id);
  const skillMissing =
    task?.skill_id && !gaps.some((gap) => gap.skill_id === task.skill_id);

  return (
    <form ref={formRef} action={formAction} className="mt-3 space-y-3">
      <input type="hidden" name="week_start" value={weekStart} />
      {task ? <input type="hidden" name="task_id" value={task.id} /> : null}

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs text-rose-200"
        >
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p
          aria-live="polite"
          className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200"
        >
          {state.message}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Title
          <input
            className={`${fieldClass} mt-1.5`}
            name="title"
            defaultValue={task?.title ?? ""}
            placeholder="e.g. DSA: 6 timed problems"
            required
            maxLength={160}
          />
        </label>
        <label className={labelClass}>
          Day
          <select
            className={`${fieldClass} mt-1.5`}
            name="day_of_week"
            defaultValue={String(task?.day_of_week ?? 1)}
          >
            {DAY_LABELS.map((label, index) => (
              <option key={label} value={index + 1}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Track
          <select
            className={`${fieldClass} mt-1.5`}
            name="track"
            defaultValue={task?.track ?? "dsa"}
          >
            {TRACK_OPTIONS.map((track) => (
              <option key={track} value={track}>
                {TRACK_LABELS[track]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Minutes
          <input
            className={`${fieldClass} mt-1.5`}
            name="minutes"
            type="number"
            min="5"
            max="600"
            step="5"
            defaultValue={task?.minutes ?? 60}
            required
          />
        </label>
        <label className={labelClass}>
          Company (optional)
          <select
            className={`${fieldClass} mt-1.5`}
            name="company_id"
            defaultValue={task?.company_id ?? ""}
          >
            <option value="">No company</option>
            {companyMissing ? (
              <option value={task.company_id ?? ""}>
                {task.company_name ?? "Saved company"}
              </option>
            ) : null}
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Skill (optional)
          <select
            className={`${fieldClass} mt-1.5`}
            name="skill_id"
            defaultValue={task?.skill_id ?? ""}
          >
            <option value="">No skill link</option>
            {skillMissing ? (
              <option value={task.skill_id ?? ""}>{task.skill_id}</option>
            ) : null}
            {gaps.map((gap) => (
              <option key={gap.skill_id} value={gap.skill_id}>
                {gap.name} · target L{gap.target_level}
              </option>
            ))}
          </select>
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Detail (optional)
          <textarea
            className={`${fieldClass} mt-1.5 min-h-20 resize-y`}
            name="detail"
            defaultValue={task?.detail ?? ""}
            maxLength={1000}
            placeholder="What exactly will you finish?"
          />
        </label>
      </div>

      <SubmitButton
        pendingLabel="Saving…"
        className="rounded-full border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-300/45 hover:bg-violet-300/15 disabled:cursor-wait disabled:opacity-50"
      >
        {task ? "Save block" : "Add block"}
      </SubmitButton>
    </form>
  );
}

function TaskRow({
  task,
  weekStart,
  companies,
  gaps,
}: {
  task: PrepTask;
  weekStart: string;
  companies: PrepCompany[];
  gaps: PrepGap[];
}) {
  const nextStatus = task.status === "done" ? "todo" : "done";
  const nextLabel =
    task.status === "done" ? "Reopen block" : "Mark block done";

  return (
    <div className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <form action={setTaskStatusAction} className="mt-0.5 shrink-0">
            <input type="hidden" name="task_id" value={task.id} />
            <input type="hidden" name="status" value={nextStatus} />
            <button
              type="submit"
              title={nextLabel}
              aria-label={nextLabel}
              className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] transition ${
                task.status === "done"
                  ? "border-emerald-300/40 bg-emerald-300/15 text-emerald-200"
                  : "border-white/15 bg-white/[0.03] text-white/35 hover:border-violet-300/40 hover:text-violet-200"
              }`}
            >
              {task.status === "done" ? "✓" : "○"}
            </button>
          </form>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TrackBadge track={task.track} />
              <p
                className={`text-sm font-medium ${
                  task.status === "done"
                    ? "text-white/35 line-through"
                    : "text-white/80"
                }`}
              >
                {task.title}
              </p>
              <StatusBadge status={task.status} />
              <span className="rounded-full border border-white/10 bg-white/[0.02] px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-white/25">
                {task.source}
              </span>
            </div>
            {task.detail ? (
              <p className="mt-1 max-w-3xl text-[11px] leading-5 text-white/35">
                {task.detail}
              </p>
            ) : null}
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-white/25">
              <span>{formatMinutes(task.minutes)}</span>
              {task.company_name ? (
                task.company_id ? (
                  <Link
                    href={`/companies/${task.company_id}`}
                    className="text-violet-200/60 transition hover:text-violet-200"
                  >
                    {task.company_name}
                  </Link>
                ) : (
                  <span>{task.company_name}</span>
                )
              ) : null}
              {task.skill_id ? <span>skill: {task.skill_id}</span> : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <details className="group">
            <summary className="cursor-pointer list-none rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/20 hover:text-white/75">
              Edit
            </summary>
            <div className="mt-3 w-full min-w-[280px] rounded-2xl border border-white/[0.08] bg-[#0b0716]/95 p-3 sm:min-w-[420px]">
              <TaskForm
                weekStart={weekStart}
                task={task}
                companies={companies}
                gaps={gaps}
              />
            </div>
          </details>
          <form
            action={deleteTaskAction}
            onSubmit={(event) => {
              if (!window.confirm("Delete this prep block?")) {
                event.preventDefault();
              }
            }}
          >
            <input type="hidden" name="task_id" value={task.id} />
            <button
              type="submit"
              className="rounded-full border border-rose-300/15 bg-rose-300/[0.05] px-3 py-1.5 text-[10px] font-medium text-rose-200/60 transition hover:border-rose-300/35 hover:text-rose-200"
            >
              Delete
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function PrepPlan({
  weekStart,
  tasks,
  companies,
  gaps,
}: {
  weekStart: string;
  tasks: PrepTask[];
  companies: PrepCompany[];
  gaps: PrepGap[];
}) {
  const dates = weekDates(weekStart);
  const done = tasks.filter((task) => task.status === "done");
  const plannedMinutes = tasks.reduce((sum, task) => sum + task.minutes, 0);
  const days = Array.from({ length: 7 }, (_, index) =>
    tasks.filter((task) => task.day_of_week === index + 1),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading
          eyebrow="Weekly plan"
          title={formatWeekRange(weekStart)}
          aside={<WeekNav weekStart={weekStart} />}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Blocks"
          value={`${done.length}/${tasks.length}`}
          hint="Done / planned"
        />
        <StatCard
          label="Planned time"
          value={formatMinutes(plannedMinutes)}
          hint={`${formatMinutes(
            done.reduce((sum, task) => sum + task.minutes, 0),
          )} completed`}
        />
        <StatCard
          label="Tracks"
          value={new Set(tasks.map((task) => task.track)).size}
          hint="DSA, SQL, design, MLOps and more"
        />
      </div>

      <GenerateForm weekStart={weekStart} companies={companies} />

      <div className="space-y-4">
        {days.map((dayTasks, index) => {
          const dayMinutes = dayTasks.reduce(
            (sum, task) => sum + task.minutes,
            0,
          );
          return (
            <section
              key={DAY_LABELS[index]}
              className="rounded-3xl border border-white/[0.08] bg-white/[0.015] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <div>
                  <p className="text-sm font-semibold text-white/75">
                    {DAY_LABELS[index]}
                  </p>
                  <p className="text-[10px] text-white/30">
                    {formatDayDate(dates[index])}
                  </p>
                </div>
                <span className="text-[10px] text-white/30">
                  {dayTasks.length} blocks · {formatMinutes(dayMinutes)}
                </span>
              </div>
              {dayTasks.length ? (
                <div className="mt-3 space-y-2">
                  {dayTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      weekStart={weekStart}
                      companies={companies}
                      gaps={gaps}
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-white/25">
                  Nothing scheduled. Add a block below or leave the day open.
                </p>
              )}
            </section>
          );
        })}
      </div>

      <details className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-5">
        <summary className="cursor-pointer list-none">
          <span className="text-sm font-semibold text-white/75">
            Add a block manually
          </span>
          <span className="mt-1 block text-xs text-white/30">
            Use this for a specific problem set, project session or company
            review that the generator cannot infer.
          </span>
        </summary>
        <TaskForm
          weekStart={weekStart}
          companies={companies}
          gaps={gaps}
        />
      </details>

      {!tasks.length ? (
        <EmptyState>
          No blocks for this week yet. Generate a plan above or add one manually.
          The plan is a scheduling aid; it never edits your master resume or
          invents a claim.
        </EmptyState>
      ) : null}
    </div>
  );
}
