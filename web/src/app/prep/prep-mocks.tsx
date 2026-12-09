"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  deleteMockAction,
  saveMockAction,
} from "@/app/prep/actions";
import type {
  PrepCompany,
  PrepMock,
  PrepMockSummary,
  PrepOutcome,
} from "@/lib/types";
import { formatDate } from "@/lib/prep";

import {
  EmptyState,
  OutcomeBadge,
  SectionHeading,
  StatCard,
  SubmitButton,
} from "./prep-ui";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

const OUTCOMES: PrepOutcome[] = ["passed", "mixed", "failed", "pending"];

function MockForm({
  today,
  companies,
  mock,
}: {
  today: string;
  companies: PrepCompany[];
  mock?: PrepMock;
}) {
  const [state, formAction] = useActionState(saveMockAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && !mock) formRef.current?.reset();
  }, [state.ok, mock]);

  const companyMissing =
    mock?.company_id &&
    !companies.some((company) => company.id === mock.company_id);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      {mock ? <input type="hidden" name="mock_id" value={mock.id} /> : null}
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelClass}>
          Date
          <input
            className={`${fieldClass} mt-1.5`}
            type="date"
            name="mock_date"
            defaultValue={mock?.mock_date ?? today}
            required
          />
        </label>
        <label className={labelClass}>
          Company (optional)
          <select
            className={`${fieldClass} mt-1.5`}
            name="company_id"
            defaultValue={mock?.company_id ?? ""}
          >
            <option value="">General / no company</option>
            {companyMissing ? (
              <option value={mock.company_id ?? ""}>
                {mock.company_name ?? "Saved company"}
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
          Round / stage
          <input
            className={`${fieldClass} mt-1.5`}
            name="stage"
            list="mock-stage-options"
            defaultValue={mock?.stage ?? "Technical interview"}
            placeholder="Online assessment, technical…"
            required
            maxLength={80}
          />
          <datalist id="mock-stage-options">
            <option value="Online assessment" />
            <option value="Technical interview" />
            <option value="System design" />
            <option value="Behavioural / values" />
            <option value="HR / fitment" />
            <option value="Full loop" />
          </datalist>
        </label>
        <label className={labelClass}>
          Platform
          <input
            className={`${fieldClass} mt-1.5`}
            name="platform"
            defaultValue={mock?.platform ?? ""}
            placeholder="HackerRank, Zoom, in person…"
            maxLength={80}
          />
        </label>
        <label className={labelClass}>
          Duration (minutes)
          <input
            className={`${fieldClass} mt-1.5`}
            type="number"
            name="duration_minutes"
            min="5"
            max="600"
            step="5"
            defaultValue={mock?.duration_minutes ?? 45}
          />
        </label>
        <label className={labelClass}>
          Outcome
          <select
            className={`${fieldClass} mt-1.5`}
            name="outcome"
            defaultValue={mock?.outcome ?? "pending"}
          >
            {OUTCOMES.map((outcome) => (
              <option key={outcome} value={outcome}>
                {outcome}
              </option>
            ))}
          </select>
        </label>
        <label className={`${labelClass} sm:col-span-2 lg:col-span-3`}>
          Notes
          <textarea
            className={`${fieldClass} mt-1.5 min-h-20 resize-y`}
            name="notes"
            defaultValue={mock?.notes ?? ""}
            maxLength={4000}
            placeholder="What broke? What would you do differently? Keep it specific."
          />
        </label>
      </div>

      <SubmitButton
        pendingLabel="Saving…"
        className="rounded-full border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-300/45 hover:bg-violet-300/15 disabled:cursor-wait disabled:opacity-50"
      >
        {mock ? "Save mock" : "Log mock"}
      </SubmitButton>
    </form>
  );
}

export function PrepMocks({
  mocks,
  summary,
  companies,
  today,
}: {
  mocks: PrepMock[];
  summary: PrepMockSummary;
  companies: PrepCompany[];
  today: string;
}) {
  const [showForm, setShowForm] = useState(false);
  const passRate =
    summary.total > 0
      ? Math.round((summary.passed / summary.total) * 100)
      : null;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Mock log"
        title="Keep the reps honest"
        aside={
          <button
            type="button"
            onClick={() => setShowForm((value) => !value)}
            className="rounded-full border border-violet-300/25 bg-violet-300/10 px-4 py-2 text-[11px] font-semibold text-violet-100 transition hover:border-violet-300/45 hover:bg-violet-300/15"
          >
            {showForm ? "Close form" : "Log a mock"}
          </button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Mocks logged"
          value={summary.total}
          hint={summary.last_date ? `Last ${formatDate(summary.last_date)}` : "No rounds yet"}
        />
        <StatCard
          label="Passed"
          value={summary.passed}
          hint={passRate == null ? "No outcome data" : `${passRate}% of logged rounds`}
        />
        <StatCard
          label="Mixed / failed"
          value={`${summary.mixed} / ${summary.failed}`}
          hint="Mixed is useful signal, not a failure"
        />
        <StatCard
          label="Pending"
          value={summary.pending}
          hint="Log the outcome after the round"
        />
      </div>

      {showForm ? (
        <div className="rounded-3xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.45),rgba(14,10,26,0.8))] p-5 sm:p-6">
          <p className="eyebrow">New log</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-white">
            What happened in the round?
          </h3>
          <p className="mt-1 mb-4 max-w-2xl text-xs leading-5 text-white/35">
            Log the round, the platform and the outcome. Notes are for you; keep
            them specific enough to change the next plan.
          </p>
          <MockForm today={today} companies={companies} />
        </div>
      ) : null}

      {mocks.length ? (
        <div className="space-y-2">
          {mocks.map((mock) => (
            <div
              key={mock.id}
              className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-white/85">
                      {mock.company_name ?? "General mock"}
                    </p>
                    <OutcomeBadge outcome={mock.outcome} />
                    {mock.duration_minutes ? (
                      <span className="text-[10px] text-white/30">
                        {mock.duration_minutes} min
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[11px] text-white/45">
                    {mock.stage}
                    {mock.platform ? ` · ${mock.platform}` : ""}
                  </p>
                  <p className="mt-0.5 text-[10px] text-white/30">
                    {formatDate(mock.mock_date)}
                  </p>
                  {mock.notes ? (
                    <p className="mt-2 max-w-3xl whitespace-pre-wrap text-[11px] leading-5 text-white/45">
                      {mock.notes}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <details>
                    <summary className="cursor-pointer list-none rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/20 hover:text-white/75">
                      Edit
                    </summary>
                    <div className="mt-3 w-full min-w-[280px] rounded-2xl border border-white/[0.08] bg-[#0b0716]/95 p-3 sm:min-w-[500px]">
                      <MockForm
                        today={today}
                        companies={companies}
                        mock={mock}
                      />
                    </div>
                  </details>
                  <form
                    action={deleteMockAction}
                    onSubmit={(event) => {
                      if (!window.confirm("Delete this mock log?")) {
                        event.preventDefault();
                      }
                    }}
                  >
                    <input type="hidden" name="mock_id" value={mock.id} />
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
          ))}
        </div>
      ) : (
        <EmptyState>
          No mocks logged yet. The first rep can be a timed OA or a 30-minute
          technical round; log the outcome even if it is mixed. A pending log is
          still evidence that the rep happened.
        </EmptyState>
      )}
    </div>
  );
}
