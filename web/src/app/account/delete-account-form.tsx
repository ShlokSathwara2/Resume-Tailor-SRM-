"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { deleteAccountAction, type DeleteAccountState } from "./actions";

const initialState: DeleteAccountState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-rose-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-rose-500/15";

const labelClass = "block text-[11px] font-medium tracking-wide text-white/50";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full border border-rose-400/30 bg-rose-500/10 px-5 py-2.5 text-xs font-semibold text-rose-100 transition hover:border-rose-300/50 hover:bg-rose-500/20 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Deleting…" : "Delete my account permanently"}
    </button>
  );
}

export function DeleteAccountForm({ handle }: { handle: string }) {
  const [state, formAction] = useActionState(
    deleteAccountAction,
    initialState,
  );

  return (
    <details className="group mt-4 rounded-xl border border-rose-300/15 bg-rose-300/[0.03] px-4 py-3">
      <summary className="cursor-pointer text-[11px] font-medium text-rose-100/60 transition hover:text-rose-50">
        Delete this account
      </summary>
      <p className="mt-3 text-[12px] leading-5 text-white/40">
        This permanently removes your account plus your profile, resume items,
        uploads, tailored snapshots, JD parses, prep data and tracker rows. It
        cannot be undone. Export your data first.
      </p>
      <form action={formAction} className="mt-4 space-y-3">
        {state.error ? (
          <p
            role="alert"
            aria-live="polite"
            className="rounded-lg border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-[12px] text-rose-200"
          >
            {state.error}
          </p>
        ) : null}
        <label className={labelClass}>
          Type <span className="font-mono text-white/70">{handle}</span> to
          confirm
          <input
            className={`${fieldClass} mt-1.5 font-mono`}
            name="confirm_handle"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            required
            maxLength={32}
            placeholder={handle}
          />
        </label>
        <label className={labelClass}>
          Six-digit sign-in code
          <input
            className={`${fieldClass} mt-1.5 font-mono tracking-[0.3em]`}
            name="code"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            required
            minLength={6}
            maxLength={6}
            pattern="[0-9]{6}"
            placeholder="000000"
          />
        </label>
        <SubmitButton />
      </form>
    </details>
  );
}
