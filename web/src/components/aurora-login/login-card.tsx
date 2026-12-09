"use client";

import gsap from "gsap";
import Link from "next/link";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type FormEvent,
} from "react";

import { BrandMark } from "@/components/brand-mark";

import {
  AURORA_LIMITS,
  AURORA_TIMINGS,
  type AuroraAuthPhase,
} from "./constants";
import type { CardBounds } from "./particle-system";

export type LoginCardHandle = {
  getBounds: () => CardBounds | null;
  getElement: () => HTMLElement | null;
  playEntry: () => void;
  playShake: () => void;
  playDissolve: () => void;
};

type LoginCardProps = {
  phase: AuroraAuthPhase;
  handle: string;
  code: string;
  error: string | null;
  expired: boolean;
  deleted: boolean;
  busy: boolean;
  reducedMotion: boolean;
  onHandleChange: (value: string) => void;
  onCodeChange: (value: string) => void;
  onFieldFocus: () => void;
  onFieldBlur: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const fieldClass =
  "w-full rounded-xl border border-teal-200/15 bg-slate-950/60 px-4 py-3 text-sm text-white placeholder:text-white/25 outline-none transition duration-200 focus:border-teal-300/65 focus:bg-slate-950/80 focus:ring-2 focus:ring-teal-400/25";

const labelClass =
  "block text-xs font-medium tracking-wide text-teal-100/70";

export const LoginCard = forwardRef<LoginCardHandle, LoginCardProps>(
  function LoginCard(
    {
      phase,
      handle,
      code,
      error,
      expired,
      deleted,
      busy,
      reducedMotion,
      onHandleChange,
      onCodeChange,
      onFieldFocus,
      onFieldBlur,
      onSubmit,
    },
    ref,
  ) {
    const cardRef = useRef<HTMLElement>(null);
    const tiltRef = useRef({ rx: 0, ry: 0 });

    const getBounds = (): CardBounds | null => {
      const el = cardRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      };
    };

    useImperativeHandle(ref, () => ({
      getBounds,
      getElement: () => cardRef.current,

      playEntry() {
        const el = cardRef.current;
        if (!el) return;
        el.classList.add("login-card--ready");
        el.classList.remove("login-card--hidden");
        el.style.visibility = "visible";
        el.style.maskImage = "";
        el.style.webkitMaskImage = "";

        if (reducedMotion) {
          gsap.fromTo(
            el,
            { opacity: 0 },
            { opacity: 1, duration: 0.4, ease: "power2.out" },
          );
          return;
        }

        gsap.fromTo(
          el,
          {
            opacity: 0,
            scale: 0.96,
            filter: "blur(10px)",
            y: 10,
          },
          {
            opacity: 1,
            scale: 1,
            filter: "blur(0px)",
            y: 0,
            duration: 0.72,
            ease: "power3.out",
          },
        );
      },

      playShake() {
        const el = cardRef.current;
        if (!el || reducedMotion) return;

        gsap
          .timeline()
          .to(el, { x: -12, duration: 0.06, ease: "power2.out" })
          .to(el, { x: 11, duration: 0.07, ease: "power2.inOut" })
          .to(el, { x: -8, duration: 0.07, ease: "power2.inOut" })
          .to(el, { x: 6, duration: 0.07, ease: "power2.inOut" })
          .to(el, { x: -3, duration: 0.06, ease: "power2.inOut" })
          .to(el, { x: 0, duration: 0.08, ease: "power2.out" });
      },

      playDissolve() {
        const el = cardRef.current;
        if (!el) return;
        if (reducedMotion) {
          gsap.to(el, { opacity: 0, duration: 0.35, ease: "power2.out" });
          return;
        }

        gsap.to(el, {
          opacity: 0,
          scale: 0.96,
          filter: "blur(10px)",
          y: -8,
          duration: AURORA_TIMINGS.dissolveSec,
          ease: "power2.in",
        });
      },
    }));

    // Subtle 3D tilt following the pointer on desktop
    useEffect(() => {
      const el = cardRef.current;
      if (!el || reducedMotion) return;

      const onPointerMove = (event: PointerEvent) => {
        if (
          event.pointerType !== "mouse" ||
          phase === "intro" ||
          phase === "success" ||
          phase === "welcome"
        ) {
          return;
        }
        const rect = el.getBoundingClientRect();
        const nx =
          ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
        const ny =
          ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
        const clampedX = Math.max(-1, Math.min(1, nx));
        const clampedY = Math.max(-1, Math.min(1, ny));

        tiltRef.current = {
          rx: -clampedY * AURORA_LIMITS.cardTiltMaxDeg,
          ry: clampedX * AURORA_LIMITS.cardTiltMaxDeg,
        };
        gsap.to(el, {
          rotateX: tiltRef.current.rx,
          rotateY: tiltRef.current.ry,
          transformPerspective: 1000,
          duration: 0.45,
          ease: "power2.out",
          overwrite: "auto",
        });
      };

      const onPointerLeave = () => {
        gsap.to(el, {
          rotateX: 0,
          rotateY: 0,
          duration: 0.6,
          ease: "power3.out",
          overwrite: "auto",
        });
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      el.addEventListener("pointerleave", onPointerLeave);

      return () => {
        window.removeEventListener("pointermove", onPointerMove);
        el.removeEventListener("pointerleave", onPointerLeave);
      };
    }, [phase, reducedMotion]);

    const isTyping = phase === "typing";
    const isError = phase === "error";
    // The card is hidden during the pixel assembly. Once the intro releases,
    // React must keep the ready class in the JSX or the next phase change
    // (typing, error, success) would overwrite it and hide the form.
    const isReady = phase !== "intro";

    return (
      <section
        ref={cardRef}
        inert={phase === "intro"}
        style={{
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
        className={`login-card relative rounded-[20px] border p-6 transition-[border-color,box-shadow] duration-300 sm:p-8 ${
          isReady ? "login-card--ready" : ""
        } ${
          isError
            ? "border-rose-400/50 bg-slate-950/65 shadow-[0_28px_90px_rgba(239,68,68,0.26)]"
            : isTyping
              ? "border-teal-300/45 bg-gradient-to-b from-teal-300/[0.09] via-slate-950/60 to-violet-400/[0.07] shadow-[0_28px_95px_rgba(45,212,191,0.22)]"
              : "border-white/20 bg-gradient-to-b from-teal-200/[0.07] via-slate-950/60 to-violet-300/[0.05] shadow-[0_28px_90px_rgba(20,184,166,0.14)]"
        }`}
      >
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-teal-300/65 to-transparent" />

        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-200/80">
            Private workspace
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">
          Welcome back
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-white/55">
          Sign in to continue and watch the sky awaken
        </p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {expired ? (
            <p
              role="status"
              className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-200"
            >
              Your session expired. Sign in again to continue.
            </p>
          ) : null}

          {deleted ? (
            <p
              role="status"
              className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
            >
              Your account and private data were deleted. You can close this tab.
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-sm text-rose-100"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2">
            <label htmlFor="handle" className={labelClass}>
              Handle
            </label>
            <input
              id="handle"
              name="handle"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              minLength={3}
              maxLength={32}
              pattern="[a-z0-9][a-z0-9_\-]{2,31}"
              title="3–32 characters: lowercase letters, numbers, underscores or hyphens, starting with a letter or number."
              value={handle}
              disabled={phase === "success" || phase === "welcome"}
              onFocus={onFieldFocus}
              onBlur={onFieldBlur}
              onChange={(event) =>
                onHandleChange(event.target.value.toLowerCase())
              }
              placeholder="your-handle"
              className={fieldClass}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="code" className={labelClass}>
              Six-digit code
            </label>
            <input
              id="code"
              name="code"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              minLength={6}
              maxLength={6}
              pattern="[0-9]{6}"
              title="Exactly six digits."
              value={code}
              disabled={phase === "success" || phase === "welcome"}
              onFocus={onFieldFocus}
              onBlur={onFieldBlur}
              onChange={(event) =>
                onCodeChange(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className={`${fieldClass} font-mono tracking-[0.45em]`}
            />
            <p className="text-[11px] leading-5 text-white/35">
              Your sign-in code is exactly six digits. Lost it? Use your recovery
              code.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-teal-400 via-cyan-300 to-emerald-300 px-5 py-3 text-sm font-semibold tracking-wide text-slate-950 shadow-[0_10px_32px_rgba(45,212,191,0.34)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(45,212,191,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-200 disabled:pointer-events-none disabled:opacity-60"
            >
              {busy ? "Awakening…" : "Sign in"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-[11px] font-medium">
            <Link
              href="/recover"
              className="text-white/50 transition hover:text-white/85 focus-visible:text-white/85 focus-visible:outline-none"
            >
              Lost your code?
            </Link>
            <Link
              href="/signup"
              className="text-teal-200/80 transition hover:text-teal-100 focus-visible:text-teal-100 focus-visible:outline-none"
            >
              Create an account →
            </Link>
          </div>
        </form>

        <p className="mt-6 text-center text-[11px] leading-5 text-white/30">
          Read-only company intelligence · Data from the SRMIST placement
          portal, 2024–2027
        </p>
      </section>
    );
  },
);
