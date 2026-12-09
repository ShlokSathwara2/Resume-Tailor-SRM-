import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchCurrentUser } from "@/lib/api";
import { getSessionToken } from "@/lib/session";
import type { User } from "@/lib/types";

import { InviteForm } from "./invite-form";

export const metadata: Metadata = {
  title: "Account",
};

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/account");

  let user: User;
  try {
    user = await fetchCurrentUser(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  return (
    <DashboardShell user={user}>
      <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="eyebrow">Account</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            You are <span className="text-gradient">@{user.handle}</span>.
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            Your profile, master resume, JD parses and Prep data are private to
            this account. Tailored resumes are generated on demand and are not
            stored. Company and skill reference data is shared read-only.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/onboarding"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            Edit profile
          </Link>
          <Link
            href="/help"
            className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-white/55 transition hover:border-white/20 hover:text-white/85"
          >
            Help
          </Link>
          <Link
            href="/logout"
            className="rounded-full border border-rose-300/20 bg-rose-300/[0.06] px-4 py-2 text-[11px] font-medium text-rose-100/75 transition hover:border-rose-300/35 hover:text-rose-50"
          >
            Sign out
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.7fr)]">
        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
          <p className="eyebrow">Identity</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            {user.display_name}
          </h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <dt className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/25">
                Handle
              </dt>
              <dd className="mt-1 font-mono text-[13px] text-white/70">
                @{user.handle}
              </dd>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <dt className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/25">
                Onboarding
              </dt>
              <dd className="mt-1 text-[13px] text-white/70">
                {user.onboarded_at ? "Complete" : "Not completed"}
              </dd>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <dt className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/25">
                Account type
              </dt>
              <dd className="mt-1 text-[13px] text-white/70">
                {user.is_owner ? "Owner" : "Invited member"}
              </dd>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
              <dt className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/25">
                Sign-in
              </dt>
              <dd className="mt-1 text-[13px] text-white/70">
                Handle + 6-digit code
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-[11px] leading-5 text-white/30">
            The contact email on exports is stored separately in your profile. It
            is not a sign-in credential and is never shown on this page.
          </p>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 sm:p-6">
          <p className="eyebrow">Invites</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
            {user.is_owner ? "Invite a friend" : "Invite-only workspace"}
          </h2>
          {user.is_owner ? (
            <>
              <p className="mt-2 text-[12px] leading-5 text-white/40">
                Each code works for one signup and expires automatically. Send it
                privately; anyone with the code can create an account.
              </p>
              <div className="mt-4">
                <InviteForm />
              </div>
            </>
          ) : (
            <p className="mt-2 text-[12px] leading-5 text-white/40">
              Only the owner can create invite codes. Ask the owner if you need
              another account or a recovery reset.
            </p>
          )}
        </section>
      </div>

      <p className="mt-10 border-t border-white/[0.06] pt-5 text-[11px] leading-5 text-white/25">
        There is no self-service account deletion or data export in this build.
        Signing out clears the httpOnly session cookie; your private rows remain
        attached to this account.
      </p>
    </DashboardShell>
  );
}
