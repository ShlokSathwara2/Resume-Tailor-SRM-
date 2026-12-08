import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BrandMark } from "@/components/brand-mark";
import { LoginBackdrop, LoginWordmark } from "@/components/login-visuals";
import { fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";

import { LoginForm } from "./login-form";

import "./login-atmosphere.css";

export const metadata: Metadata = {
  title: "Sign in",
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[];
    expired?: string | string[];
  }>;
};

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function safeNext(value: string): string {
  return value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/resume";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNext(first(params.next));
  const expired = first(params.expired) === "1";

  const token = await getSessionToken();
  if (token) {
    let authenticated = false;
    try {
      await fetchCurrentUser(token);
      authenticated = true;
    } catch {
      // Treat an unreadable or expired session as signed out.
    }
    if (authenticated) redirect(next);
  }

  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden">
      <LoginBackdrop />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center gap-10 px-5 py-10 sm:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-16 lg:px-12">
        <section className="max-w-2xl">
          <div className="mb-5 flex items-center gap-3">
            <BrandMark />
            <span className="eyebrow">SRMIST KTR · CSE Placements</span>
          </div>

          <LoginWordmark />
          <h1 className="sr-only">Resume Tailor</h1>

          <p className="mt-4 max-w-lg text-balance text-base leading-7 text-white/55 sm:text-lg">
            Know every company that came for your branch, what they hired for,
            and what to prepare. Built for the 2027 intern and 2028 FTE cycles.
          </p>

          <div className="mt-7 flex flex-wrap gap-2 text-[11px] font-medium text-white/45">
            {["611 companies", "1,048 roles", "All batches", "CSE-first"].map(
              (label) => (
                <span
                  key={label}
                  className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5"
                >
                  {label}
                </span>
              ),
            )}
          </div>
        </section>

        <section className="glass-panel relative rounded-3xl p-6 sm:p-8">
          <div className="hairline absolute inset-x-8 top-0 h-px" />
          <p className="eyebrow">Private workspace</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
            Sign in
          </h2>
          <p className="mt-2 text-sm leading-6 text-white/45">
            One account, your placement data. No third-party auth.
          </p>

          <LoginForm next={next} expired={expired} />

          <p className="mt-7 text-center text-[11px] leading-5 text-white/25">
            Read-only company intelligence · Data from the SRMIST placement
            portal, 2024–2027
          </p>
        </section>
      </div>

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/[0.06] px-5 py-4 text-center text-[11px] tracking-wide text-white/25 sm:px-8">
        <Link
          href="/"
          className="transition-colors hover:text-white/60 focus-visible:text-white/60 focus-visible:outline-none"
        >
          ← Overview
        </Link>
        <span aria-hidden="true" className="text-white/10">
          /
        </span>
        <span>Resume Tailor · Phase 4 · Built for SRMIST KTR CSE</span>
      </footer>
    </main>
  );
}
