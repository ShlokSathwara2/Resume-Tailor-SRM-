"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  CardMaterializeCanvas,
  type CardMaterializeHandle,
} from "./aurora-login/card-materialize-canvas";

function subscribeReducedMotion(callback: () => void): () => void {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The signup and recovery panel, assembled from its own pixels exactly like
 * the sign-in card. The real form stays in the DOM and becomes interactive
 * as soon as the assembly lands.
 */
export function AuthCardReveal({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
  const cardRef = useRef<HTMLElement>(null);
  const particlesRef = useRef<CardMaterializeHandle>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const card = cardRef.current;
    const particles = particlesRef.current;
    if (!card) return;
    let cancelled = false;

    if (reducedMotion) {
      card.style.opacity = "1";
      card.style.visibility = "visible";
      const frame = requestAnimationFrame(() => {
        if (!cancelled) setReady(true);
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
      };
    }

    const timer = window.setTimeout(() => {
      const run = particles?.playEntry(card) ?? Promise.resolve(false);
      void run.then((played) => {
        if (cancelled) return;
        if (!played) {
          card.style.opacity = "1";
          card.style.visibility = "visible";
        }
        setReady(true);
      });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      particles?.stop();
    };
  }, [reducedMotion]);

  return (
    <>
      <CardMaterializeCanvas
        ref={particlesRef}
        reducedMotion={reducedMotion}
      />

      <section
        ref={cardRef}
        inert={!ready}
        className="auth-card glass-panel relative rounded-3xl p-6 sm:p-8"
      >
        <div className="hairline absolute inset-x-8 top-0 h-px" />
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-white/45">{subtitle}</p>

        {children}

        <p className="mt-7 text-center text-[11px] leading-5 text-white/25">
          Read-only company intelligence · Data from the SRMIST placement portal,
          2024–2027
        </p>
      </section>
    </>
  );
}
