"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  saveProfileAction,
  type ProfileActionState,
} from "@/app/targets/actions";
import type { Profile } from "@/lib/types";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function value(value: number | null): string {
  return value === null ? "" : String(value);
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Saving…" : "Save inputs"}
    </button>
  );
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const initialState: ProfileActionState = {};
  const [state, formAction] = useActionState(
    saveProfileAction,
    initialState,
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  return (
    <form
      action={formAction}
      className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[linear-gradient(180deg,rgba(48,28,76,0.55),rgba(14,10,26,0.8))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-6"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-300/60 to-transparent" />
      <p className="eyebrow">Eligibility inputs</p>
      <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
        Your academic profile
      </h2>
      <p className="mt-1 max-w-2xl text-xs leading-5 text-white/35">
        These values are compared only against published, sourced cutoffs. Leave
        a field blank if you do not know it; the verdict stays Unknown instead of
        guessing.
      </p>

      {state.error ? (
        <p
          role="alert"
          aria-live="polite"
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
          Saved. The eligibility verdicts and target lists were recalculated.
        </p>
      ) : null}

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
            placeholder="e.g. 92.4"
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
            placeholder="e.g. 89.6"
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
            placeholder="e.g. 9.44"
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
          Exact graduation date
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

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] leading-5 text-white/30">
          The graduation date sets the target cycles: the year before graduation
          is the internship cycle, graduation year is FTE.
        </p>
        <SubmitButton />
      </div>
    </form>
  );
}
