import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/components/dashboard-shell";
import { ApiError, fetchTracker } from "@/lib/api";
import { getSessionToken, readUserFromToken } from "@/lib/session";
import type { TrackerResponse } from "@/lib/types";

import { TrackerBoard } from "./tracker-board";

export const metadata: Metadata = {
  title: "Tracker",
};

export const dynamic = "force-dynamic";

export default async function TrackerPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login?next=/tracker");

  let data: TrackerResponse;
  try {
    data = await fetchTracker(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }

  const user = readUserFromToken(token);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <DashboardShell user={user} current="tracker">
      <div className="page-intro flex flex-col gap-5 border-b border-white/[0.07] pb-7 xl:flex-row xl:items-end xl:justify-between">
        <span aria-hidden="true" className="page-intro__beam" />
        <span aria-hidden="true" className="page-intro__orbit" />
        <div>
          <p className="eyebrow">Applications</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Every application.{" "}
            <span className="text-gradient">Every next step.</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            A private pipeline for what you saved, applied to, interviewed for
            and signed. Add interviews, deadlines and follow-ups so the calendar
            is the single source of truth. Nothing here is shared with other
            accounts.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {[
            ["Active", data.summary.active],
            ["Interviews", data.summary.interviews],
            ["Offers", data.summary.offers],
            ["Next 7 days", data.summary.upcoming_events],
          ].map(([label, value]) => (
            <div
              key={label}
              className="gradient-ring rounded-2xl px-3 py-3 text-center sm:px-4"
            >
              <p className="text-xl font-semibold text-white">{value}</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
                {label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <TrackerBoard data={data} today={today} />
    </DashboardShell>
  );
}
