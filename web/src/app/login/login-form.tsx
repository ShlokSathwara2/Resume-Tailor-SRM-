"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { AnimatedButton } from "@/components/animated-button";

import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};

// The demo box intentionally fills the single demo account. These values are
// not secrets; the demo account is meant to be usable directly from the login
// page. Keep the production admin account separate from this demo account.
const DEMO_EMAIL = "demo@resumetailor.app";
const DEMO_PASSWORD = "ResumeTailorDemo2026!";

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
}: {
  next: string;
  expired: boolean;
}) {
  const [state, formAction] = useActionState(loginAction, initialState);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function fillDemo() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
  }

  return (
    <form action={formAction} className="mt-7 space-y-4">
      <input type="hidden" name="next" value={next} />

      <button
        type="button"
        onClick={fillDemo}
        className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-violet-400/20 bg-violet-400/[0.06] px-4 py-3 text-left transition hover:border-violet-300/40 hover:bg-violet-400/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
      >
        <span>
          <span className="block text-xs font-medium text-white/80">
            Demo account
          </span>
          <span className="mt-0.5 block text-[11px] text-white/40">
            Tap to fill {DEMO_EMAIL}
          </span>
        </span>
        <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/55 transition group-hover:border-white/20 group-hover:text-white/80">
          Autofill
        </span>
      </button>

      {expired ? (
        <p
          role="status"
          className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
        >
          Your session expired. Sign in again to continue.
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
        <label
          htmlFor="email"
          className="block text-xs font-medium tracking-wide text-white/60"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/20"
        />
      </div>

      <div className="space-y-2">
        <label
          htmlFor="password"
          className="block text-xs font-medium tracking-wide text-white/60"
        >
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="••••••••••••"
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/20"
        />
      </div>

      <div className="pt-2">
        <SubmitButton />
      </div>
    </form>
  );
}
