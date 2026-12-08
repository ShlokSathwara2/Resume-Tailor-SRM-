"use client";

import { AnimatedButton } from "@/components/animated-button";

export default function PrepError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow">Prep is offline</p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
        Couldn’t load the prep workbench.
      </h1>
      <p className="mt-2 text-sm leading-6 text-white/45">
        The API may be waking up or unreachable. Your saved plan, mocks and
        stories are still in the database. Try again in a moment.
      </p>
      <div className="mt-6">
        <AnimatedButton type="button" onClick={reset}>
          Try again
        </AnimatedButton>
      </div>
      <a
        href="/logout"
        className="mt-5 text-xs font-medium text-white/30 transition hover:text-white/60"
      >
        Sign out
      </a>
    </div>
  );
}
