"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";

import { AURORA_TIMINGS } from "./constants";

type WelcomeScreenProps = {
  userName: string;
  redirectTo: string;
  reducedMotion: boolean;
  onContinue: () => void;
};

export function WelcomeScreen({
  userName,
  redirectTo,
  reducedMotion,
  onContinue,
}: WelcomeScreenProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const charsRef = useRef<Array<HTMLSpanElement | null>>([]);

  const prefix = "Welcome to the sky, ";
  const prefixChars = [...prefix];
  const nameChars = [...userName];
  const holdMs = reducedMotion
    ? 900
    : (AURORA_TIMINGS.welcomeDelaySec + AURORA_TIMINGS.welcomeRedirectMs) *
      1000;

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
        { opacity: 1, duration: 0.45, ease: "power2.out" },
      );

      const letters = charsRef.current.filter(
        (node): node is HTMLSpanElement => Boolean(node),
      );
      if (letters.length) {
        gsap.fromTo(
          letters,
          { opacity: 0, y: 26, rotateX: -70, filter: "blur(8px)" },
          {
            opacity: 1,
            y: 0,
            rotateX: 0,
            filter: "blur(0px)",
            duration: 0.7,
            stagger: 0.024,
            delay: AURORA_TIMINGS.welcomeDelaySec,
            ease: "power3.out",
          },
        );
      }

      gsap.fromTo(
        ".welcome-auto-hint",
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          delay: AURORA_TIMINGS.welcomeDelaySec + 0.55,
          ease: "power2.out",
        },
      );
    }, root);

    const timer = window.setTimeout(onContinue, holdMs);

    return () => {
      window.clearTimeout(timer);
      ctx.revert();
    };
  }, [holdMs, onContinue, reducedMotion, redirectTo]);

  let charIndex = 0;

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

      <div className="relative flex flex-col items-center">
        <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.34em] text-teal-200/80">
          Sky awakened
        </p>

        <h2 className="max-w-4xl text-balance text-3xl font-semibold tracking-[-0.03em] text-white drop-shadow-[0_8px_40px_rgba(34,211,238,0.28)] sm:text-5xl lg:text-6xl">
          {prefixChars.map((ch) => {
            const idx = charIndex++;
            return (
              <span
                key={`p-${idx}`}
                ref={(el) => {
                  charsRef.current[idx] = el;
                }}
                className="inline-block [perspective:600px]"
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            );
          })}
          <span className="bg-gradient-to-r from-teal-300 via-cyan-200 to-violet-300 bg-clip-text text-transparent">
            {nameChars.map((ch) => {
              const idx = charIndex++;
              return (
                <span
                  key={`n-${idx}`}
                  ref={(el) => {
                    charsRef.current[idx] = el;
                  }}
                  className="inline-block [perspective:600px]"
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              );
            })}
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
