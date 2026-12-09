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
  const buttonRef = useRef<HTMLDivElement>(null);

  const prefix = "Welcome to the sky, ";
  const prefixChars = [...prefix];
  const nameChars = [...userName];

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.fromTo(
          root,
          { opacity: 0 },
          { opacity: 1, duration: 0.45, ease: "power2.out" },
        );
        return;
      }

      gsap.fromTo(
        root,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          delay: AURORA_TIMINGS.welcomeDelaySec,
          ease: "power3.out",
        },
      );

      const letters = charsRef.current.filter(
        (node): node is HTMLSpanElement => Boolean(node),
      );
      if (letters.length) {
        gsap.fromTo(
          letters,
          { opacity: 0, y: 18, filter: "blur(6px)" },
          {
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            duration: 0.55,
            stagger: 0.026,
            delay: AURORA_TIMINGS.welcomeDelaySec + 0.12,
            ease: "power3.out",
          },
        );
      }

      if (buttonRef.current) {
        gsap.fromTo(
          buttonRef.current,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            delay: AURORA_TIMINGS.welcomeDelaySec + 0.9,
            ease: "power2.out",
          },
        );
      }
    }, root);

    const timer = window.setTimeout(
      onContinue,
      reducedMotion
        ? 1200
        : AURORA_TIMINGS.welcomeDelaySec * 1000 +
            AURORA_TIMINGS.welcomeRedirectMs,
    );

    return () => {
      window.clearTimeout(timer);
      ctx.revert();
    };
  }, [onContinue, reducedMotion, redirectTo]);

  let charIndex = 0;

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      className="pointer-events-auto fixed inset-x-0 bottom-14 z-30 flex flex-col items-center px-6 text-center opacity-0 sm:bottom-20"
    >
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-teal-200/80">
        Sky awakened
      </p>

      <h2 className="max-w-3xl text-3xl font-semibold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(34,211,238,0.35)] sm:text-5xl">
        {prefixChars.map((ch) => {
          const idx = charIndex++;
          return (
            <span
              key={`p-${idx}`}
              ref={(el) => {
                charsRef.current[idx] = el;
              }}
              className="inline-block"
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
                className="inline-block"
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            );
          })}
        </span>
      </h2>

      <div ref={buttonRef} className="mt-7 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center gap-2.5 rounded-full border border-teal-200/40 bg-gradient-to-r from-teal-300 via-cyan-300 to-violet-300 px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-slate-950 shadow-[0_14px_40px_rgba(45,212,191,0.38)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_48px_rgba(45,212,191,0.52)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
        >
          <span>Continue</span>
          <span aria-hidden="true">→</span>
        </button>
        <p className="text-[11px] tracking-wide text-white/45">
          Entering your workspace…
        </p>
      </div>
    </div>
  );
}
