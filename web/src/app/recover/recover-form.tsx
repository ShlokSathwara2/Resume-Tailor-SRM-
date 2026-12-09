"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { AnimatedButton } from "@/components/animated-button";
import type { User } from "@/lib/types";

import { recoverAction, type RecoverState } from "./actions";

const initialState: RecoverState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/20";

const labelClass =
  "block text-xs font-medium tracking-wide text-white/60";

const noteClass = "text-[11px] leading-5 text-white/30";

function formatRecoveryInput(value: string): string {
  const cleaned = value
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, "")
    .slice(0, 12);
  const groups = cleaned.match(/.{1,4}/g);
  return groups ? groups.join("-") : "";
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <AnimatedButton
      type="submit"
      disabled={pending}
      className="w-full text-center"
    >
      {pending ? "Recovering…" : "Recover account"}
    </AnimatedButton>
  );
}

export function RecoverForm({ existingUser }: { existingUser: User | null }) {
  const [state, formAction] = useActionState(recoverAction, initialState);
  const [handle, setHandle] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [newCode, setNewCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [copied, setCopied] = useState(false);

  async function copyRecoveryCode() {
    if (!state.recoveryCode) return;
    try {
      await navigator.clipboard.writeText(state.recoveryCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (state.recoveryCode) {
    return (
      <div className="mt-7 space-y-4">
        <div className="rounded-2xl border border-emerald-300/25 bg-emerald-300/[0.06] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/70">
            New recovery code · shown once
          </p>
          <p className="mt-2 text-sm leading-6 text-white/65">
            Your old sign-in code and old recovery code no longer work. Save
            this new recovery code for{" "}
            <span className="font-medium text-white">@{state.handle}</span>.
          </p>

          <div className="mt-3 flex items-stretch gap-2">
            <code className="min-w-0 flex-1 select-all rounded-xl border border-emerald-300/20 bg-black/30 px-3 py-3 font-mono text-sm tracking-[0.14em] text-emerald-100">
              {state.recoveryCode}
            </code>
            <button
              type="button"
              onClick={copyRecoveryCode}
              className="shrink-0 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 text-[11px] font-semibold text-emerald-100 transition hover:border-emerald-200/45 hover:bg-emerald-300/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <p className="mt-2 text-[11px] leading-5 text-emerald-100/45">
            This code is not stored in your browser or shown again after you
            leave this page.
          </p>
        </div>

        <Link
          href={state.next ?? "/onboarding"}
          className="flex w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(168,85,247,0.28)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/50"
        >
          Continue →
        </Link>
      </div>
    );
  }

  if (existingUser) {
    return (
      <div className="mt-7 space-y-4">
        <div className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.06] p-4">
          <p className="text-sm leading-6 text-white/65">
            You are already signed in as{" "}
            <span className="font-medium text-white">
              @{existingUser.handle}
            </span>
            . Open your workspace, or sign out first if you need to recover a
            different account.
          </p>
        </div>
        <Link
          href={existingUser.onboarded_at ? "/resume" : "/onboarding"}
          className="flex w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(168,85,247,0.28)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/50"
        >
          Continue →
        </Link>
        <p className="text-center text-[11px] text-white/35">
          <a
            href="/logout"
            className="font-medium text-white/55 transition hover:text-white/85"
          >
            Sign out
          </a>{" "}
          to recover another account.
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-7 space-y-4">
      {state.error ? (
        <p
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {state.error}
        </p>
      ) : null}

      <div className="space-y-2">
        <label htmlFor="handle" className={labelClass}>
          Handle
        </label>
        <input
          id="handle"
          name="handle"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={3}
          maxLength={32}
          pattern="[a-z0-9][a-z0-9_\-]{2,31}"
          title="3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number."
          value={handle}
          onChange={(event) => setHandle(event.target.value.toLowerCase())}
          placeholder="your-handle"
          className={fieldClass}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="recovery_code" className={labelClass}>
          Recovery code
        </label>
        <input
          id="recovery_code"
          name="recovery_code"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          required
          maxLength={14}
          value={recoveryCode}
          onChange={(event) =>
            setRecoveryCode(formatRecoveryInput(event.target.value))
          }
          placeholder="XXXX-XXXX-XXXX"
          className={`${fieldClass} font-mono tracking-[0.14em]`}
        />
        <p className={noteClass}>
          The 12-character code shown once when you signed up. Letters and
          numbers only.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="new_code" className={labelClass}>
            New six-digit code
          </label>
          <input
            id="new_code"
            name="new_code"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={6}
            pattern="[0-9]{6}"
            title="Exactly six digits."
            value={newCode}
            onChange={(event) =>
              setNewCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="000000"
            className={`${fieldClass} font-mono tracking-[0.35em]`}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="confirm_code" className={labelClass}>
            Confirm new code
          </label>
          <input
            id="confirm_code"
            name="confirm_code"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={6}
            pattern="[0-9]{6}"
            title="Exactly six digits."
            value={confirm}
            onChange={(event) =>
              setConfirm(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="000000"
            className={`${fieldClass} font-mono tracking-[0.35em]`}
          />
        </div>
      </div>

      <p className={noteClass}>
        Recovery rotates both secrets: your new sign-in code and a brand-new
        recovery code.
      </p>

      <div className="pt-2">
        <SubmitButton />
      </div>

      <p className="border-t border-white/[0.06] pt-4 text-center text-[11px] text-white/35">
        Remembered your code?{" "}
        <Link
          href="/login"
          className="font-medium text-violet-200/70 transition hover:text-violet-100 focus-visible:text-violet-100 focus-visible:outline-none"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
