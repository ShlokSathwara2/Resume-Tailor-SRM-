"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { AnimatedButton } from "@/components/animated-button";
import type { User } from "@/lib/types";

import { signupAction, type SignupState } from "./actions";

const initialState: SignupState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/20";

const labelClass =
  "block text-xs font-medium tracking-wide text-white/60";

const noteClass = "text-[11px] leading-5 text-white/30";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <AnimatedButton
      type="submit"
      disabled={pending}
      className="w-full text-center"
    >
      {pending ? "Creating account…" : "Create account"}
    </AnimatedButton>
  );
}

interface SignupFormProps {
  existingUser: User | null;
  initialInviteCode?: string;
}

export function SignupForm({ existingUser, initialInviteCode = "" }: SignupFormProps) {
  const [state, formAction] = useActionState(signupAction, initialState);
  const [handle, setHandle] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [copied, setCopied] = useState(false);
  const [inviteCode, setInviteCode] = useState(initialInviteCode);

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
            Recovery code · shown once
          </p>
          <p className="mt-2 text-sm leading-6 text-white/65">
            You are signed in as{" "}
            <span className="font-medium text-white">
              @{state.handle}
            </span>
            . Save this recovery code somewhere safe. It is the only way back in
            if you forget your six-digit sign-in code.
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
            The app never stores this code in your browser. If you lose it, an
            owner may need to help you reset the account.
          </p>
        </div>

        <Link
          href={state.next ?? "/onboarding"}
          className="flex w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_28px_rgba(168,85,247,0.28)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/50"
        >
          {state.next === "/resume"
            ? "Continue to workspace →"
            : "Continue to onboarding →"}
        </Link>

        <p className="text-center text-[11px] leading-5 text-white/30">
          {state.next === "/resume"
            ? "Your profile is already set up."
            : "Next you will add your contact details and academic profile."}
        </p>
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
            . Continue to your workspace, or sign out first if you are setting
            up a different account.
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
          to create another account.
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
        <label htmlFor="invite_code" className={labelClass}>
          Invite code
        </label>
        <input
          id="invite_code"
          name="invite_code"
          type="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          placeholder="Paste your invite code"
          value={inviteCode}
          onChange={(event) =>
            setInviteCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))
          }
          className={`${fieldClass} font-mono uppercase tracking-[0.12em]`}
        />
        <p className={noteClass}>
          Required unless you are claiming the first owner account. Invite codes
          are one-time use.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="display_name" className={labelClass}>
          Display name
        </label>
        <input
          id="display_name"
          name="display_name"
          type="text"
          autoComplete="name"
          required
          minLength={1}
          maxLength={80}
          placeholder="How should we greet you?"
          className={fieldClass}
        />
      </div>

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
        <p className={noteClass}>
          Lowercase letters, numbers, underscores or hyphens. This is your
          sign-in name and cannot be changed here later.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="code" className={labelClass}>
            Six-digit code
          </label>
          <input
            id="code"
            name="code"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={6}
            pattern="[0-9]{6}"
            title="Exactly six digits."
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            placeholder="000000"
            className={`${fieldClass} font-mono tracking-[0.35em]`}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="confirm_code" className={labelClass}>
            Confirm code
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
        No password and no email. Six digits is your whole sign-in secret, so
        choose something you can remember.
      </p>

      <details className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-3">
        <summary className="cursor-pointer text-[11px] font-medium text-white/45 transition hover:text-white/70">
          First owner? Add the owner setup code
        </summary>
        <div className="mt-3 space-y-2">
          <label htmlFor="owner_setup_code" className={labelClass}>
            Owner setup code (optional)
          </label>
          <input
            id="owner_setup_code"
            name="owner_setup_code"
            type="password"
            autoComplete="off"
            maxLength={200}
            placeholder="Only if the deployment asks for it"
            className={fieldClass}
          />
          <p className={noteClass}>
            The first signup claims the existing owner row and its data. Later
            accounts use an invite code instead.
          </p>
        </div>
      </details>

      <div className="pt-2">
        <SubmitButton />
      </div>

      <p className="border-t border-white/[0.06] pt-4 text-center text-[11px] text-white/35">
        Already have an account?{" "}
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
