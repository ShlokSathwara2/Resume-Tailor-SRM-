"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { AnimatedButton } from "@/components/animated-button";

import { createInviteAction, type InviteState } from "./actions";

const initialState: InviteState = {};

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <AnimatedButton type="submit" disabled={pending} className="w-full text-center">
      {pending ? "Creating invite…" : "Create a one-time invite"}
    </AnimatedButton>
  );
}

function formatExpiry(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function getShareUrl(code: string): string {
  if (typeof window === "undefined") return "";
  const base = window.location.origin;
  return `${base}/signup?invite=${encodeURIComponent(code)}`;
}

export function InviteForm() {
  const [state, formAction] = useActionState(createInviteAction, initialState);
  const [copied, setCopied] = useState(false);
  const [shareUrlCopied, setShareUrlCopied] = useState(false);

  async function copyCode() {
    if (!state.code) return;
    try {
      await navigator.clipboard.writeText(state.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function copyShareUrl() {
    if (!state.code) return;
    try {
      const url = getShareUrl(state.code);
      await navigator.clipboard.writeText(url);
      setShareUrlCopied(true);
      window.setTimeout(() => setShareUrlCopied(false), 2000);
    } catch {
      setShareUrlCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <form action={formAction}>
        <SubmitButton />
      </form>

      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200"
        >
          {state.error}
        </p>
      ) : null}

      {state.code ? (
        <div className="rounded-2xl border border-emerald-300/25 bg-emerald-300/[0.06] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/70">
            Invite code · shown once
          </p>
          <p className="mt-2 text-[12px] leading-5 text-white/45">
            Send this to one friend. It works for one signup and expires{" "}
            {state.expiresAt ? formatExpiry(state.expiresAt) : "soon"}.
          </p>
          <div className="mt-3 flex items-stretch gap-2">
            <code className="min-w-0 flex-1 select-all rounded-xl border border-emerald-300/20 bg-black/30 px-3 py-3 font-mono text-sm tracking-[0.14em] text-emerald-100">
              {state.code}
            </code>
            <button
              type="button"
              onClick={copyCode}
              className="shrink-0 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 text-[11px] font-semibold text-emerald-100 transition hover:border-emerald-200/45 hover:bg-emerald-300/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <div className="mt-3 flex items-stretch gap-2">
            <code className="min-w-0 flex-1 select-all rounded-xl border border-emerald-300/20 bg-black/30 px-3 py-3 font-mono text-xs tracking-[0.1em] text-emerald-100/80">
              {getShareUrl(state.code)}
            </code>
            <button
              type="button"
              onClick={copyShareUrl}
              className="shrink-0 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 text-[11px] font-semibold text-emerald-100 transition hover:border-emerald-200/45 hover:bg-emerald-300/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/40"
            >
              {shareUrlCopied ? "Copied" : "Copy link"}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-emerald-100/45">
            The link pre-fills the invite code on the signup page so the recipient
            doesn't have to paste it manually.
          </p>
        </div>
      ) : null}
    </div>
  );
}
