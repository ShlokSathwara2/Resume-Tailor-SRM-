"use client";

import Link from "next/link";
import {
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useFormStatus } from "react-dom";

import type {
  Application,
  ApplicationCycle,
  ApplicationEvent,
  ApplicationEventKind,
  ApplicationStage,
  TrackerResponse,
} from "@/lib/types";

import {
  createApplicationAction,
  createEventAction,
  deleteApplicationAction,
  deleteEventAction,
  setApplicationStageAction,
  toggleEventAction,
  type TrackerState,
} from "./actions";

const initialState: TrackerState = {};

const STAGE_ORDER: ApplicationStage[] = [
  "saved",
  "applied",
  "oa",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
];

const STAGE_LABEL: Record<ApplicationStage, string> = {
  saved: "Saved",
  applied: "Applied",
  oa: "Online assessment",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const STAGE_CHIP: Record<ApplicationStage, string> = {
  saved: "border-white/15 bg-white/[0.05] text-white/60",
  applied: "border-sky-300/25 bg-sky-300/[0.08] text-sky-100/80",
  oa: "border-cyan-300/25 bg-cyan-300/[0.08] text-cyan-100/80",
  interview: "border-violet-300/25 bg-violet-300/[0.08] text-violet-100/80",
  offer: "border-emerald-300/25 bg-emerald-300/[0.08] text-emerald-100/80",
  rejected: "border-rose-300/20 bg-rose-300/[0.06] text-rose-100/60",
  withdrawn: "border-white/10 bg-white/[0.03] text-white/35",
};

const CYCLE_LABEL: Record<ApplicationCycle, string> = {
  intern: "Internship",
  fte: "Full-time",
  ppo: "PPO",
  unknown: "Cycle not set",
};

const KIND_LABEL: Record<ApplicationEventKind, string> = {
  interview: "Interview",
  deadline: "Deadline",
  follow_up: "Follow-up",
  note: "Note",
};

const KIND_CHIP: Record<ApplicationEventKind, string> = {
  interview: "border-violet-300/25 bg-violet-300/[0.08] text-violet-100/80",
  deadline: "border-amber-300/25 bg-amber-300/[0.08] text-amber-100/80",
  follow_up: "border-sky-300/25 bg-sky-300/[0.08] text-sky-100/80",
  note: "border-white/15 bg-white/[0.05] text-white/55",
};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass = "block text-[11px] font-medium tracking-wide text-white/50";

function parseDate(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`)
    : new Date(value);
}

function dateKey(value: string): string {
  const date = parseDate(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}

type CalendarCell = { key: string; day: number; inMonth: boolean };

function calendarCells(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  const start = first.getDay();
  const cells: CalendarCell[] = [];
  const gridStart = new Date(year, month, 1 - start);
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + index,
    );
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(date.getDate()).padStart(2, "0")}`;
    cells.push({
      key,
      day: date.getDate(),
      inMonth: date.getMonth() === month && date.getFullYear() === year,
    });
  }
  return cells;
}

function SubmitButton({
  label,
  pendingLabel,
}: {
  label: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.24)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

function StageSelect({ application }: { application: Application }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <select
      aria-label={`Stage for ${application.company_name}`}
      title={error ?? "Change stage"}
      value={application.stage}
      disabled={pending}
      onChange={(event) => {
        const next = event.target.value as ApplicationStage;
        setError(null);
        startTransition(async () => {
          try {
            await setApplicationStageAction(application.id, next);
          } catch (caught) {
            setError(
              caught instanceof Error ? caught.message : "Stage update failed.",
            );
          }
        });
      }}
      className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-medium outline-none transition disabled:opacity-60 ${STAGE_CHIP[application.stage]}`}
    >
      {STAGE_ORDER.map((stage) => (
        <option key={stage} value={stage} className="bg-[#120c22] text-white">
          {STAGE_LABEL[stage]}
        </option>
      ))}
    </select>
  );
}

function EventToggle({ event }: { event: ApplicationEvent }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <button
      type="button"
      disabled={pending}
      title={error ?? (event.completed ? "Mark not done" : "Mark done")}
      onClick={() => {
        setError(null);
        startTransition(async () => {
          try {
            await toggleEventAction(event.id, !event.completed);
          } catch (caught) {
            setError(
              caught instanceof Error ? caught.message : "Update failed.",
            );
          }
        });
      }}
      className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition disabled:opacity-60 ${
        event.completed
          ? "border-emerald-300/25 bg-emerald-300/[0.08] text-emerald-100/80"
          : "border-white/15 bg-white/[0.03] text-white/45 hover:border-white/30 hover:text-white/80"
      }`}
    >
      {event.completed ? "Done" : "Mark done"}
    </button>
  );
}

function ApplicationForm() {
  const [state, formAction] = useActionState(
    createApplicationAction,
    initialState,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok, state.nonce]);

  return (
    <details className="group app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-white/80">
            Add an application
          </p>
          <p className="mt-0.5 text-[11px] text-white/35">
            Company, role and stage are enough to start. Everything else is
            optional.
          </p>
        </div>
        <span className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition group-open:border-violet-300/30 group-open:text-violet-100">
          Open form
        </span>
      </summary>
      <form
        ref={formRef}
        action={formAction}
        className="space-y-4 border-t border-white/[0.06] px-5 py-5"
      >
        {state.error ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[12px] text-rose-200"
          >
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-[12px] text-emerald-200"
          >
            Application added.
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>
            Company
            <input
              className={`${fieldClass} mt-1.5`}
              name="company_name"
              type="text"
              required
              maxLength={200}
              placeholder="e.g. Acme Corp"
            />
          </label>
          <label className={labelClass}>
            Role
            <input
              className={`${fieldClass} mt-1.5`}
              name="role_title"
              type="text"
              required
              maxLength={200}
              placeholder="e.g. Software Engineer Intern"
            />
          </label>
          <label className={labelClass}>
            Cycle
            <select
              className={`${fieldClass} mt-1.5`}
              name="cycle"
              defaultValue="unknown"
            >
              <option value="intern">Internship</option>
              <option value="fte">Full-time</option>
              <option value="ppo">PPO</option>
              <option value="unknown">Not set</option>
            </select>
          </label>
          <label className={labelClass}>
            Stage
            <select
              className={`${fieldClass} mt-1.5`}
              name="stage"
              defaultValue="saved"
            >
              {STAGE_ORDER.map((stage) => (
                <option key={stage} value={stage}>
                  {STAGE_LABEL[stage]}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Applied on
            <input
              className={`${fieldClass} mt-1.5`}
              name="applied_on"
              type="date"
            />
          </label>
          <label className={labelClass}>
            Deadline
            <input
              className={`${fieldClass} mt-1.5`}
              name="deadline"
              type="date"
            />
          </label>
          <label className={labelClass}>
            Location
            <input
              className={`${fieldClass} mt-1.5`}
              name="location"
              type="text"
              maxLength={200}
              placeholder="e.g. Bengaluru"
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Job URL
            <input
              className={`${fieldClass} mt-1.5`}
              name="job_url"
              type="url"
              maxLength={2000}
              placeholder="https://…"
            />
          </label>
          <label className={`${labelClass} sm:col-span-2 lg:col-span-3`}>
            Notes
            <textarea
              className={`${fieldClass} mt-1.5 min-h-20 resize-y`}
              name="notes"
              maxLength={5000}
              placeholder="Referral, recruiter name, package details…"
            />
          </label>
        </div>
        <div className="flex justify-end">
          <SubmitButton label="Add application" pendingLabel="Adding…" />
        </div>
      </form>
    </details>
  );
}

function EventForm({ applications }: { applications: Application[] }) {
  const [state, formAction] = useActionState(createEventAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state.ok, state.nonce]);

  if (applications.length === 0) {
    return (
      <p className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-[12px] leading-5 text-white/40">
        Add an application first. Events are always attached to one
        application.
      </p>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      {state.error ? (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[12px] text-rose-200"
        >
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p
          aria-live="polite"
          className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-[12px] text-emerald-200"
        >
          Event added to the calendar.
        </p>
      ) : null}

      <label className={labelClass}>
        Application
        <select className={`${fieldClass} mt-1.5`} name="application_id" required>
          {applications.map((application) => (
            <option key={application.id} value={application.id}>
              {application.company_name} — {application.role_title}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          Kind
          <select
            className={`${fieldClass} mt-1.5`}
            name="kind"
            defaultValue="interview"
          >
            <option value="interview">Interview</option>
            <option value="deadline">Deadline</option>
            <option value="follow_up">Follow-up</option>
            <option value="note">Note</option>
          </select>
        </label>
        <label className={labelClass}>
          Minutes
          <input
            className={`${fieldClass} mt-1.5`}
            name="duration_minutes"
            type="number"
            min={1}
            max={1440}
            placeholder="Optional"
          />
        </label>
      </div>
      <label className={labelClass}>
        Title
        <input
          className={`${fieldClass} mt-1.5`}
          name="title"
          type="text"
          required
          maxLength={200}
          placeholder="e.g. Technical round 2"
        />
      </label>
      <label className={labelClass}>
        Starts at
        <input
          className={`${fieldClass} mt-1.5`}
          name="starts_at"
          type="datetime-local"
          required
        />
      </label>
      <label className={labelClass}>
        Location
        <input
          className={`${fieldClass} mt-1.5`}
          name="location"
          type="text"
          maxLength={200}
          placeholder="Room, link or platform"
        />
      </label>
      <label className={labelClass}>
        Notes
        <textarea
          className={`${fieldClass} mt-1.5 min-h-16 resize-y`}
          name="notes"
          maxLength={5000}
          placeholder="What to prepare…"
        />
      </label>
      <SubmitButton label="Add event" pendingLabel="Adding…" />
    </form>
  );
}

function ApplicationRow({ application }: { application: Application }) {
  const today = dateKey(new Date().toISOString());
  const overdue =
    application.deadline !== null &&
    application.deadline < today &&
    !["offer", "rejected", "withdrawn"].includes(application.stage);

  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white/85">
            {application.company_name}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-white/45">
            {application.role_title}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-white/35">
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5">
              {CYCLE_LABEL[application.cycle]}
            </span>
            {application.location ? (
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5">
                {application.location}
              </span>
            ) : null}
            {application.applied_on ? (
              <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5">
                Applied {formatDate(application.applied_on)}
              </span>
            ) : null}
            {application.deadline ? (
              <span
                className={`rounded-full border px-2 py-0.5 ${
                  overdue
                    ? "border-rose-300/25 bg-rose-300/[0.07] text-rose-100/70"
                    : "border-amber-300/20 bg-amber-300/[0.05] text-amber-100/70"
                }`}
              >
                Deadline {formatDate(application.deadline)}
              </span>
            ) : null}
          </div>
          {application.notes ? (
            <p className="mt-2 max-w-2xl whitespace-pre-line text-[11px] leading-5 text-white/30">
              {application.notes}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StageSelect application={application} />
          {application.job_url ? (
            <a
              href={application.job_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-white/12 bg-white/[0.03] px-2.5 py-1 text-[10px] font-medium text-white/50 transition hover:border-white/25 hover:text-white/85"
            >
              Job link
            </a>
          ) : null}
          <form action={deleteApplicationAction}>
            <input
              type="hidden"
              name="application_id"
              value={application.id}
            />
            <button
              type="submit"
              className="rounded-full border border-rose-300/15 bg-rose-300/[0.04] px-2.5 py-1 text-[10px] font-medium text-rose-100/50 transition hover:border-rose-300/35 hover:text-rose-50"
            >
              Delete
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function TrackerBoard({
  data,
  today,
}: {
  data: TrackerResponse;
  today: string;
}) {
  const [tab, setTab] = useState<"pipeline" | "calendar">("pipeline");
  const initial = parseDate(today);
  const [monthState, setMonthState] = useState({
    year: initial.getFullYear(),
    month: initial.getMonth(),
  });

  const applications = data.applications;
  const events = data.events;
  const cells = useMemo(
    () => calendarCells(monthState.year, monthState.month),
    [monthState],
  );
  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, ApplicationEvent[]>();
    for (const event of events) {
      const key = dateKey(event.starts_at);
      const current = grouped.get(key) ?? [];
      current.push(event);
      grouped.set(key, current);
    }
    return grouped;
  }, [events]);
  const groupedApplications = useMemo(() => {
    const grouped = new Map<ApplicationStage, Application[]>();
    for (const stage of STAGE_ORDER) grouped.set(stage, []);
    for (const application of applications) {
      grouped.get(application.stage)?.push(application);
    }
    return grouped;
  }, [applications]);

  const upcoming = useMemo(
    () =>
      events
        .filter((event) => !event.completed)
        .slice()
        .sort(
          (left, right) =>
            new Date(left.starts_at).getTime() -
            new Date(right.starts_at).getTime(),
        ),
    [events],
  );

  function shiftMonth(delta: number) {
    setMonthState((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 app-surface rounded-2xl border border-white/[0.08] bg-white/[0.02] p-1">
          {[
            ["pipeline", `Pipeline (${applications.length})`],
            ["calendar", `Calendar (${events.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as "pipeline" | "calendar")}
              aria-pressed={tab === key}
              className={`rounded-xl px-3.5 py-2 text-[11px] font-medium transition ${
                tab === key
                  ? "bg-violet-300/15 text-violet-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : "text-white/40 hover:bg-white/[0.04] hover:text-white/75"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-white/30">
          {data.summary.total} total · {data.summary.active} active ·{" "}
          {data.summary.upcoming_events} events in the next 7 days
        </p>
      </div>

      {tab === "pipeline" ? (
        <div className="space-y-5">
          <ApplicationForm />

          {applications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-14 text-center">
              <p className="text-sm font-semibold text-white/70">
                No applications tracked yet.
              </p>
              <p className="mx-auto mt-2 max-w-md text-[12px] leading-5 text-white/35">
                Open the form above and add the first company. The pipeline is
                private to your account.
              </p>
            </div>
          ) : (
            STAGE_ORDER.map((stage) => {
              const items = groupedApplications.get(stage) ?? [];
              if (items.length === 0) return null;
              return (
                <section key={stage} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-medium ${STAGE_CHIP[stage]}`}
                    >
                      {STAGE_LABEL[stage]}
                    </span>
                    <span className="text-[10px] text-white/25">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {items.map((application) => (
                      <ApplicationRow
                        key={application.id}
                        application={application}
                      />
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
          <section className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/50 transition hover:border-white/25 hover:text-white"
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <h2 className="min-w-40 text-center text-sm font-semibold text-white/85">
                  {monthLabel(monthState.year, monthState.month)}
                </h2>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/50 transition hover:border-white/25 hover:text-white"
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setMonthState({
                    year: initial.getFullYear(),
                    month: initial.getMonth(),
                  })
                }
                className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-medium text-white/45 transition hover:border-white/25 hover:text-white/80"
              >
                Today
              </button>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[9px] font-medium uppercase tracking-[0.14em] text-white/25">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((cell) => {
                const dayEvents = eventsByDay.get(cell.key) ?? [];
                const isToday = cell.key === today;
                return (
                  <div
                    key={cell.key}
                    className={`min-h-20 rounded-lg border p-1.5 transition ${
                      cell.inMonth
                        ? "border-white/[0.06] bg-white/[0.02]"
                        : "border-transparent bg-transparent opacity-35"
                    } ${isToday ? "border-violet-300/35 bg-violet-300/[0.06]" : ""}`}
                  >
                    <p
                      className={`text-[10px] font-medium ${
                        isToday ? "text-violet-100" : "text-white/40"
                      }`}
                    >
                      {cell.day}
                    </p>
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.slice(0, 2).map((event) => (
                        <p
                          key={event.id}
                          title={`${KIND_LABEL[event.kind]}: ${event.title}`}
                          className={`truncate rounded px-1 py-0.5 text-[8px] leading-3 ${
                            event.completed
                              ? "bg-white/[0.03] text-white/25 line-through"
                              : "bg-violet-300/10 text-violet-100/70"
                          }`}
                        >
                          {event.title}
                        </p>
                      ))}
                      {dayEvents.length > 2 ? (
                        <p className="px-1 text-[8px] text-white/25">
                          +{dayEvents.length - 2} more
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="space-y-5">
            <section className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
              <p className="eyebrow">Add to calendar</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                Interview, deadline or follow-up
              </h2>
              <div className="mt-4">
                <EventForm applications={applications} />
              </div>
            </section>

            <section className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white/80">
                  Open events
                </h2>
                <span className="text-[10px] text-white/25">
                  {upcoming.length}
                </span>
              </div>
              {upcoming.length === 0 ? (
                <p className="mt-3 text-[12px] leading-5 text-white/35">
                  Nothing open. Events you add appear here until you mark them
                  done.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {upcoming.map((event) => (
                    <li
                      key={event.id}
                      className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9px] font-medium ${KIND_CHIP[event.kind]}`}
                            >
                              {KIND_LABEL[event.kind]}
                            </span>
                            <span className="text-[10px] text-white/30">
                              {formatDateTime(event.starts_at)}
                            </span>
                          </div>
                          <p className="mt-1.5 truncate text-[12px] font-medium text-white/75">
                            {event.title}
                          </p>
                          {event.company_name ? (
                            <p className="mt-0.5 truncate text-[10px] text-white/30">
                              {event.company_name}
                              {event.role_title ? ` — ${event.role_title}` : ""}
                            </p>
                          ) : null}
                          {event.location ? (
                            <p className="mt-0.5 truncate text-[10px] text-white/25">
                              {event.location}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <EventToggle event={event} />
                          <form action={deleteEventAction}>
                            <input type="hidden" name="event_id" value={event.id} />
                            <button
                              type="submit"
                              className="text-[9px] text-white/25 transition hover:text-rose-200"
                            >
                              Delete
                            </button>
                          </form>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      <p className="text-[11px] leading-5 text-white/25">
        Tip: keep the tracker honest. Only move an application to Interview or
        Offer when it actually happened. This page never guesses your status.
        Need a company dossier?{" "}
        <Link
          href="/companies"
          className="text-violet-200/60 transition hover:text-violet-100"
        >
          Open company research
        </Link>
        .
      </p>
    </div>
  );
}
