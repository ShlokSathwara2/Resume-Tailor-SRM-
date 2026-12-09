"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  saveIdentityAction,
  type IdentityActionState,
} from "@/app/resume/actions";
import type { Profile } from "@/lib/types";

const fieldClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-white/20 outline-none transition focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-2 focus:ring-violet-500/15";

const labelClass =
  "block text-[11px] font-medium tracking-wide text-white/50";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(168,85,247,0.25)] transition hover:brightness-110 disabled:cursor-wait disabled:opacity-50"
    >
      {pending ? "Saving…" : "Save identity"}
    </button>
  );
}

export function ResumeIdentity({ profile }: { profile: Profile }) {
  const router = useRouter();
  const initialState: IdentityActionState = {};
  const [state, formAction] = useActionState(saveIdentityAction, initialState);
  const [fullName, setFullName] = useState(profile.full_name ?? "");

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  const filename = (() => {
    const parts = fullName.match(/[A-Za-z0-9]+/g);
    return parts?.length ? `${parts.join("-")}-Resume.pdf` : "Add your full name";
  })();

  return (
    <section
      id="identity"
      className="relative overflow-hidden rounded-2xl border border-cyan-300/20 bg-[linear-gradient(180deg,rgba(20,48,60,0.42),rgba(10,11,20,0.82))] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.35)] sm:p-6"
    >
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent" />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="eyebrow">Resume identity · Phase 7</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            What the exported file says about you
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-white/40">
            These fields are printed on tailored PDFs and DOCX files. The
            filename uses your full name. The email is your contact email, not a
            sign-in credential. Leave anything you do not want on the page blank.
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2 text-right">
          <p className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/30">
            Filename preview
          </p>
          <p className="mt-0.5 max-w-[220px] truncate font-mono text-[10px] text-cyan-100/60">
            {filename}
          </p>
        </div>
      </div>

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
          Saved. New exports will use this identity.
        </p>
      ) : null}

      <form
        key={profile.updated_at ?? "identity"}
        action={formAction}
        className="mt-5"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className={`${labelClass} sm:col-span-2 lg:col-span-1`}>
            Full name
            <input
              className={`${fieldClass} mt-1.5`}
              name="full_name"
              type="text"
              maxLength={120}
              required
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="e.g. Shlok Sathwara"
            />
          </label>
          <label className={labelClass}>
            Contact email
            <input
              className={`${fieldClass} mt-1.5`}
              name="email"
              type="email"
              maxLength={320}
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
          <label className={labelClass}>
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-2xl text-[11px] leading-5 text-white/30">
            A full name is required before building a resume. Contact email and
            phone are never invented; blank fields are left off the page.
          </p>
          <SubmitButton />
        </div>
      </form>
    </section>
  );
}
