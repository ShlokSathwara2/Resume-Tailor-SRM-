"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";

import { AURORA_TIMINGS } from "./constants";

type WelcomeScreenProps = {
  userName: string;
  reducedMotion: boolean;
};

export function WelcomeScreen({ userName, reducedMotion }: WelcomeScreenProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.fromTo(
          root,
          { opacity: 0 },
          { opacity: 1, duration: 0.4, ease: "power2.out" },
        );
        return;
      }

      gsap.fromTo(
        root,
        { opacity: 0 },
        { opacity: 1, duration: 0.4, ease: "power2.out" },
      );

      gsap.fromTo(
        ".welcome-title-line",
        { opacity: 0, y: 30, filter: "blur(10px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.85,
          stagger: 0.12,
          delay: AURORA_TIMINGS.welcomeDelaySec,
          ease: "power3.out",
        },
      );

      gsap.fromTo(
        ".welcome-name",
        { opacity: 0, y: 24, scale: 0.97, filter: "blur(12px)" },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          filter: "blur(0px)",
          duration: 0.9,
          delay: AURORA_TIMINGS.welcomeDelaySec + 0.14,
          ease: "power3.out",
        },
      );

      gsap.fromTo(
        ".welcome-auto-hint",
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          delay: AURORA_TIMINGS.welcomeDelaySec + 0.6,
          ease: "power2.out",
        },
      );
    }, root);

    return () => {
      ctx.revert();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      className="welcome-screen pointer-events-none fixed inset-0 z-30 grid place-items-center px-6 text-center opacity-0"
    >
      <div aria-hidden="true" className="welcome-screen__veil" />
      <div aria-hidden="true" className="welcome-screen__orbit">
        <span className="welcome-screen__orbit-dot" />
      </div>

      <div className="relative flex w-full max-w-4xl flex-col items-center">
        <p className="welcome-title-line mb-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-teal-200/80">
          Sky awakened
        </p>

        <h2 className="w-full text-3xl font-semibold tracking-[-0.03em] text-white drop-shadow-[0_8px_40px_rgba(34,211,238,0.28)] sm:text-5xl lg:text-6xl">
          <span className="welcome-title-line block text-white/90">
            Welcome,
          </span>
          <span className="welcome-name mt-2 block break-words bg-gradient-to-r from-teal-300 via-cyan-200 to-violet-300 bg-clip-text pb-1 text-transparent">
            {userName}
          </span>
        </h2>

        <div className="welcome-auto-hint mt-8 flex flex-col items-center gap-3 opacity-0">
          <span className="welcome-screen__loader" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <p className="text-[11px] uppercase tracking-[0.22em] text-white/40">
            Opening your workspace
          </p>
        </div>
      </div>
    </div>
  );
}
