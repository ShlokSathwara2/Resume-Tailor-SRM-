"use client";

import gsap from "gsap";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";

import { BrandMark } from "@/components/brand-mark";
import { LoginBackdrop, LoginWordmark } from "@/components/login-visuals";

import { AuroraCanvas, type AuroraCanvasHandle } from "./aurora-canvas";
import {
  CardMaterializeCanvas,
  type CardMaterializeHandle,
} from "./card-materialize-canvas";
import { AURORA_TIMINGS, type AuroraAuthPhase } from "./constants";
import { LoginCard, type LoginCardHandle } from "./login-card";
import type { CardBounds } from "./particle-system";
import { playErrorBuzz } from "./sound";
import { WelcomeScreen } from "./welcome-screen";

type AuroraLoginExperienceProps = {
  next: string;
  expired: boolean;
  deleted: boolean;
};

function subscribeReducedMotion(callback: () => void): () => void {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function AuroraLoginExperience({
  next,
  expired,
  deleted,
}: AuroraLoginExperienceProps) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  const canvasRef = useRef<AuroraCanvasHandle>(null);
  const cardParticlesRef = useRef<CardMaterializeHandle>(null);
  const cardRef = useRef<LoginCardHandle>(null);
  const heroColRef = useRef<HTMLElement>(null);
  const focusCountRef = useRef(0);

  const [phase, setPhase] = useState<AuroraAuthPhase>("intro");
  const [handle, setHandle] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [cardBounds, setCardBounds] = useState<CardBounds | null>(null);
  const [welcomeData, setWelcomeData] = useState<{
    userName: string;
    redirectTo: string;
  } | null>(null);

  const syncBounds = useCallback(() => {
    const nextBounds = cardRef.current?.getBounds() ?? null;
    if (nextBounds) setCardBounds(nextBounds);
    return nextBounds;
  }, []);

  // Entry sequence: the aurora resolves while the real card is rebuilt from
  // its own pixels, top to bottom. The DOM form stays accessible throughout.
  useEffect(() => {
    let cancelled = false;
    syncBounds();
    canvasRef.current?.triggerIntro();

    const card = cardRef.current?.getElement() ?? null;
    const materializer = cardParticlesRef.current;
    let deadline = 0;
    let settleTimer = 0;

    const settle = (delay: number) => {
      settleTimer = window.setTimeout(() => {
        if (cancelled) return;
        setPhase((current) => (current === "intro" ? "idle" : current));
      }, delay);
    };

    if (reducedMotion) {
      cardRef.current?.playEntry();
      settle(420);
    } else if (materializer && card) {
      deadline = window.setTimeout(() => {
        if (!cancelled) {
          setPhase((current) => (current === "intro" ? "idle" : current));
        }
      }, 5200);

      void materializer.playEntry(card).then((assembled) => {
        if (cancelled) return;
        window.clearTimeout(deadline);
        if (!assembled) cardRef.current?.playEntry();
        settle(assembled ? 90 : 780);
      });
    } else {
      cardRef.current?.playEntry();
      settle(780);
    }

    window.addEventListener("resize", syncBounds);
    return () => {
      cancelled = true;
      window.clearTimeout(deadline);
      window.clearTimeout(settleTimer);
      window.removeEventListener("resize", syncBounds);
      materializer?.stop();
    };
  }, [reducedMotion, syncBounds]);

  const handleFieldFocus = () => {
    focusCountRef.current += 1;
    syncBounds();
    if (phase === "idle" || phase === "error" || phase === "intro") {
      setPhase("typing");
    }
  };

  const handleFieldBlur = () => {
    focusCountRef.current = Math.max(0, focusCountRef.current - 1);
    if (focusCountRef.current === 0 && phase === "typing") {
      setPhase("idle");
    }
  };

  const handleTypingChange = (
    setter: (value: string) => void,
    value: string,
  ) => {
    setter(value);
    if (error) setError(null);
    if (phase !== "success" && phase !== "welcome") {
      setPhase("typing");
      const bounds = syncBounds();
      canvasRef.current?.triggerTypingSpark(bounds);
    }
  };

  // The parent owns the redirect timer. Keeping it outside the welcome view
  // means an animation effect can never cancel the navigation.
  useEffect(() => {
    if (phase !== "welcome" || !welcomeData) return;

    const delay = reducedMotion
      ? 900
      : AURORA_TIMINGS.welcomeDelaySec * 1000 +
        AURORA_TIMINGS.welcomeRedirectMs;
    const timer = window.setTimeout(() => {
      window.location.replace(welcomeData.redirectTo);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [phase, welcomeData, reducedMotion]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || phase === "success" || phase === "welcome") return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/login/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle, code, next }),
      });

      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        userName?: string;
        redirectTo?: string;
      };

      if (!response.ok || !body.ok) {
        setSubmitting(false);
        setPhase("error");
        setError(body.error ?? "Invalid handle or code.");
        canvasRef.current?.triggerErrorFlash();
        cardRef.current?.playShake();
        if (!reducedMotion) {
          playErrorBuzz();
        }
        window.setTimeout(() => {
          setPhase((current) =>
            current === "error"
              ? focusCountRef.current > 0
                ? "typing"
                : "idle"
              : current,
          );
        }, AURORA_TIMINGS.errorFlashSec * 1000 + 180);
        return;
      }

      const bounds = syncBounds();
      setPhase("success");
      const card = cardRef.current?.getElement() ?? null;
      let exitMs = reducedMotion ? 320 : 720;

      if (!reducedMotion && card) {
        exitMs = AURORA_TIMINGS.cardExitSec * 1000 + 120;
        void cardParticlesRef.current?.playExit(card).then((played) => {
          if (!played) cardRef.current?.playDissolve();
        });
      } else {
        cardRef.current?.playDissolve();
      }

      canvasRef.current?.triggerSuccessSequence(bounds);

      if (heroColRef.current && !reducedMotion) {
        gsap.to(heroColRef.current, {
          opacity: 0,
          y: -16,
          filter: "blur(8px)",
          duration: 0.75,
          ease: "power2.in",
        });
      } else if (heroColRef.current) {
        gsap.to(heroColRef.current, { opacity: 0, duration: 0.35 });
      }

      const resolvedUser = body.userName || handle || "traveler";
      const resolvedNext = body.redirectTo || "/resume";
      setWelcomeData({ userName: resolvedUser, redirectTo: resolvedNext });

      window.setTimeout(
        () => {
          setPhase("welcome");
        },
        exitMs,
      );
    } catch {
      setSubmitting(false);
      setPhase("error");
      setError(
        "Can't reach the API. Make sure the backend is running, then try again.",
      );
      canvasRef.current?.triggerErrorFlash();
      cardRef.current?.playShake();
      if (!reducedMotion) {
        playErrorBuzz();
      }
    }
  };

  const isBusy =
    submitting || phase === "success" || phase === "welcome";

  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden">
      {/* Existing CrystalizedBall + Aurora atmosphere background preserved */}
      <LoginBackdrop />

      {/* Aurora Canvas: twinkling stars, vertical curtains, particle assembly, flashes & shooting star */}
      <AuroraCanvas
        ref={canvasRef}
        phase={phase}
        cardBounds={cardBounds}
        reducedMotion={reducedMotion}
      />

      {/* Pixel materialization layer: sits below the real card and above the
          atmospheric canvas, so assembled particles are covered by the card. */}
      <CardMaterializeCanvas
        ref={cardParticlesRef}
        reducedMotion={reducedMotion}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center gap-10 px-5 py-10 sm:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_440px] lg:items-center lg:gap-16 lg:px-12">
        <section ref={heroColRef} className="max-w-2xl">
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

        {phase !== "welcome" ? (
          <LoginCard
            ref={cardRef}
            phase={phase}
            handle={handle}
            code={code}
            error={error}
            expired={expired}
            deleted={deleted}
            busy={isBusy}
            reducedMotion={reducedMotion}
            onHandleChange={(val) => handleTypingChange(setHandle, val)}
            onCodeChange={(val) => handleTypingChange(setCode, val)}
            onFieldFocus={handleFieldFocus}
            onFieldBlur={handleFieldBlur}
            onSubmit={handleSubmit}
          />
        ) : (
          <div aria-hidden="true" className="hidden lg:block" />
        )}
      </div>

      {phase === "welcome" && welcomeData ? (
        <WelcomeScreen
          userName={welcomeData.userName}
          reducedMotion={reducedMotion}
        />
      ) : null}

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
        <Link
          href="/help"
          className="transition-colors hover:text-white/60 focus-visible:text-white/60 focus-visible:outline-none"
        >
          Help
        </Link>
        <span aria-hidden="true" className="text-white/10">
          /
        </span>
        <span>Resume Tailor · Phase 9 · Built for SRMIST KTR CSE</span>
      </footer>
    </main>
  );
}
