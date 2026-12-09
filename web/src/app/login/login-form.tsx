"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { AnimatedButton } from "@/components/animated-button";

import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/20";

const labelClass =
  "block text-xs font-medium tracking-wide text-white/60";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <AnimatedButton
      type="submit"
      disabled={pending}
      className="w-full text-center"
    >
      {pending ? "Signing in…" : "Sign in"}
    </AnimatedButton>
  );
}

export function LoginForm({
  next,
  expired,
  deleted,
}: {
  next: string;
  expired: boolean;
  deleted: boolean;
}) {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [handle, setHandle] = useState("");
  const [code, setCode] = useState("");

  return (
    <form action={formAction} className="mt-7 space-y-4">
      <input type="hidden" name="next" value={next} />

      {expired ? (
        <p
          role="status"
          className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
        >
          Your session expired. Sign in again to continue.
        </p>
      ) : null}

      {deleted ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
        >
          Your account and private data were deleted. You can close this tab.
        </p>
      ) : null}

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
        <label htmlFor="code" className={labelClass}>
          Six-digit code
        </label>
        <input
          id="code"
          name="code"
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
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
          className={`${fieldClass} font-mono tracking-[0.45em]`}
        />
        <p className="text-[11px] leading-5 text-white/30">
          Your sign-in code is exactly six digits. If you have lost it, use your
          recovery code.
        </p>
      </div>

      <div className="pt-2">
        <SubmitButton />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-[11px] font-medium">
        <Link
          href="/recover"
          className="text-white/45 transition hover:text-white/80 focus-visible:text-white/80 focus-visible:outline-none"
        >
          Lost your code?
        </Link>
        <Link
          href="/signup"
          className="text-violet-200/70 transition hover:text-violet-100 focus-visible:text-violet-100 focus-visible:outline-none"
        >
          Create an account →
        </Link>
      </div>
    </form>
  );
}
