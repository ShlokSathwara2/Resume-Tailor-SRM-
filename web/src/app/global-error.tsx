"use client";

import { useEffect } from "react";
import { AnimatedButton } from "@/components/animated-button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-full">
        <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-6 text-center">
          <p className="eyebrow">Something went wrong</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
            We hit an unexpected error.
          </h1>
          <p className="mt-2 text-sm leading-6 text-white/45">
            This can happen after a new deployment. The page will reload
            automatically in a moment, or you can reload it manually.
          </p>
          <div className="mt-6">
            <AnimatedButton type="button" onClick={reset}>
              Reload now
            </AnimatedButton>
          </div>
          <a
            href="/logout"
            className="mt-5 text-xs font-medium text-white/30 transition hover:text-white/60"
          >
            Sign out
          </a>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                var attempts = 0;
                var maxAttempts = 3;
                function tryReload() {
                  if (attempts >= maxAttempts) return;
                  attempts++;
                  try {
                    window.location.reload();
                  } catch (e) {
                    setTimeout(tryReload, 1000);
                  }
                }
                setTimeout(tryReload, 3000);
              })();
            `,
          }}
        />
      </body>
    </html>
  );
}