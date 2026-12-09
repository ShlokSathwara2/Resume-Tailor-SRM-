"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";

import type { Profile } from "@/lib/types";

import {
  saveOnboardingAction,
  type OnboardingState,
} from "./actions";

const initialState: OnboardingState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

const noteClass = "text-[11px] leading-5 text-white/30";

function value(input: number | null): string {
  return input === null ? "" : String(input);
}

function SubmitButtons() {
  const { pending } = useFormStatus();

  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
      <button
        type="submit"
        name="intent"
        value="save"
        disabled={pending}
        className="rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-xs font-semibold text-white/70 transition hover:border-white/25 hover:text-white disabled:cursor-wait disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save progress"}
      </button>
      <button
        type="submit"
        name="intent"
        value="finish"
        disabled={pending}
        className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_26px_rgba(168,85,247,0.28)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
      >
        {pending ? "Saving…" : "Finish onboarding →"}
      </button>
    </div>
  );
}

export function OnboardingForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [state, formAction] = useActionState(
    saveOnboardingAction,
    initialState,
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
      <form action={formAction} className="space-y-5">
        {state.error ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
          >
            {state.error}
          </p>
        ) : null}
        {state.ok ? (
          <p
            aria-live="polite"
            className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
          >
            Saved. Your progress is safe — finish whenever you are ready.
          </p>
        ) : null}

        <section className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.5),rgba(14,10,26,0.82))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-6">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/60 to-transparent" />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">01 · Contact & links</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
                What your resume says about you
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-white/40">
                Full name and contact email are required. Everything else is
                optional and is simply omitted if you leave it blank.
              </p>
            </div>
            <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.08] px-3 py-1 text-[10px] font-medium text-violet-100/80">
              Printed on exports
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className={labelClass}>
              Full name
              <input
                className={`${fieldClass} mt-1.5`}
                name="full_name"
                type="text"
                maxLength={120}
                required
                autoComplete="name"
                defaultValue={profile.full_name ?? ""}
                placeholder="e.g. Alex Sharma"
              />
            </label>
            <label className={labelClass}>
              Contact email
              <input
                className={`${fieldClass} mt-1.5`}
                name="email"
                type="email"
                maxLength={320}
                required
                autoComplete="email"
                defaultValue={profile.email ?? ""}
                placeholder="you@example.com"
              />
            </label>
            <label className={labelClass}>
              Phone
              <input
                className={`${fieldClass} mt-1.5`}
                name="phone"
                type="tel"
                maxLength={40}
                autoComplete="tel"
                defaultValue={profile.phone ?? ""}
                placeholder="+91 …"
              />
            </label>
            <label className={labelClass}>
              Location
              <input
                className={`${fieldClass} mt-1.5`}
                name="location"
                type="text"
                maxLength={120}
                autoComplete="address-level2"
                defaultValue={profile.location ?? ""}
                placeholder="City, Country"
              />
            </label>
            <label className={labelClass}>
              GitHub URL
              <input
                className={`${fieldClass} mt-1.5`}
                name="github_url"
                type="url"
                maxLength={500}
                defaultValue={profile.github_url ?? ""}
                placeholder="https://github.com/…"
              />
            </label>
            <label className={labelClass}>
              LinkedIn URL
              <input
                className={`${fieldClass} mt-1.5`}
                name="linkedin_url"
                type="url"
                maxLength={500}
                defaultValue={profile.linkedin_url ?? ""}
                placeholder="https://linkedin.com/in/…"
              />
            </label>
            <label className={`${labelClass} sm:col-span-2 lg:col-span-1`}>
              Portfolio URL
              <input
                className={`${fieldClass} mt-1.5`}
                name="portfolio_url"
                type="url"
                maxLength={500}
                defaultValue={profile.portfolio_url ?? ""}
                placeholder="https://…"
              />
            </label>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl border border-cyan-300/20 bg-[linear-gradient(180deg,rgba(20,48,60,0.4),rgba(10,11,20,0.84))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-6">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent" />
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="eyebrow">02 · Academics</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
                The values eligibility rules check
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-white/40">
                These numbers are compared only against published cutoffs. A
                blank field stays Unknown; the app never guesses a cutoff or a
                score.
              </p>
            </div>
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3 py-1 text-[10px] font-medium text-cyan-100/80">
              Feeds company matching
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className={labelClass}>
              10th percentage
              <input
                className={`${fieldClass} mt-1.5`}
                name="tenth_percent"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                defaultValue={value(profile.tenth_percent)}
                placeholder="e.g. 90"
              />
            </label>
            <label className={labelClass}>
              12th percentage
              <input
                className={`${fieldClass} mt-1.5`}
                name="twelfth_percent"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.01"
                defaultValue={value(profile.twelfth_percent)}
                placeholder="e.g. 85"
              />
            </label>
            <label className={labelClass}>
              CGPA (10-point scale)
              <input
                className={`${fieldClass} mt-1.5`}
                name="cgpa"
                type="number"
                inputMode="decimal"
                min="0"
                max="10"
                step="0.01"
                defaultValue={value(profile.cgpa)}
                placeholder="e.g. 8.7"
              />
            </label>
            <label className={labelClass}>
              Active backlogs
              <input
                className={`${fieldClass} mt-1.5`}
                name="active_backlogs"
                type="number"
                inputMode="numeric"
                min="0"
                max="50"
                step="1"
                defaultValue={value(profile.active_backlogs)}
                placeholder="0 if none"
              />
            </label>
            <label className={labelClass}>
              Graduation date
              <input
                className={`${fieldClass} mt-1.5`}
                name="graduation_date"
                type="date"
                defaultValue={profile.graduation_date ?? ""}
              />
            </label>
            <label className={labelClass}>
              Branch
              <input
                className={`${fieldClass} mt-1.5`}
                name="branch"
                type="text"
                maxLength={80}
                defaultValue={profile.branch ?? ""}
                placeholder="e.g. CSE"
              />
            </label>
          </div>
          <p className={`${noteClass} mt-4`}>
            The graduation date sets your target cycles: the year before
            graduation is the internship cycle; graduation year is FTE.
          </p>
        </section>

        <section className="flex flex-col gap-4 app-surface rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-white/80">
              Save now or finish and start building
            </p>
            <p className="mt-1 text-[11px] leading-5 text-white/35">
              Finish saves both sections and opens your master resume. The
              server does not yet record a separate onboarding-complete
              timestamp in this build.
            </p>
          </div>
          <SubmitButtons />
        </section>
      </form>

      <aside className="app-surface rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 xl:sticky xl:top-24">
        <p className="eyebrow">Guided setup</p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
          Three things to know
        </h2>
        <ol className="mt-4 space-y-4">
          {[
            {
              step: "01",
              title: "Identity prints on the file",
              copy: "Your full name, contact email and links become the header of every tailored PDF and DOCX. Blank optional fields are left off instead of invented.",
            },
            {
              step: "02",
              title: "Academics drive eligibility",
              copy: "Targets compare these values with sourced cutoffs. Missing data stays Unknown; it is never treated as a pass or a fail.",
            },
            {
              step: "03",
              title: "Nothing is public",
              copy: "Your profile, resume, JDs and prep data are scoped to your account. The company atlas and skill research are shared reference data.",
            },
          ].map((item) => (
            <li key={item.step} className="flex gap-3">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-violet-300/20 bg-violet-300/[0.08] font-mono text-[10px] text-violet-200/80">
                {item.step}
              </span>
              <span>
                <span className="block text-[11px] font-semibold text-white/70">
                  {item.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-5 text-white/35">
                  {item.copy}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.05] px-3.5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/70">
            Privacy
          </p>
          <p className="mt-1 text-[11px] leading-5 text-white/40">
            Your session stays in an httpOnly cookie. Sign-in and recovery codes
            are never stored in localStorage.
          </p>
        </div>

        <Link
          href="/help"
          className="mt-5 inline-flex text-[11px] font-medium text-violet-200/70 transition hover:text-violet-200"
        >
          Read the full field guide →
        </Link>
      </aside>
    </div>
  );
}
