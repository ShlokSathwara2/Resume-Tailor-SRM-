"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";

import { BrandMark } from "./brand-mark";
import { WelcomeScene } from "./welcome-scene";

const WORD_ONE = ["R", "E", "S", "U", "M", "E"] as const;
const WORD_TWO = ["T", "A", "I", "L", "O", "R"] as const;

const ORBIT_STAGES = [
  {
    step: "01 / PROOF CORE",
    title: "Every claim anchored.",
    copy: "Metrics carry how they were measured and a receipt before they ever reach a resume bullet.",
    start: 0.2,
    peakStart: 0.27,
    peakEnd: 0.41,
    end: 0.47,
  },
  {
    step: "02 / 360° ANATOMY",
    title: "Six layers. Exploded.",
    copy: "Master resume, proof bank, skill graph, company atlas, eligibility gate and clean export.",
    start: 0.45,
    peakStart: 0.52,
    peakEnd: 0.66,
    end: 0.72,
  },
  {
    step: "03 / TARGET FIT",
    title: "Rebuilt per drive.",
    copy: "Read-only company intelligence paired with an editable proof bank built for 2027 & 2028.",
    start: 0.7,
    peakStart: 0.76,
    peakEnd: 0.89,
    end: 0.96,
  },
] as const;

function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 10h11M11 5.5 15.5 10 11 14.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

function stageOpacity(
  progress: number,
  start: number,
  peakStart: number,
  peakEnd: number,
  end: number,
): number {
  if (progress <= start || progress >= end) return 0;
  if (progress < peakStart) return (progress - start) / (peakStart - start);
  if (progress > peakEnd) return 1 - (progress - peakEnd) / (end - peakEnd);
  return 1;
}

export function WelcomeHero({
  hasSession,
  entryHref,
}: {
  hasSession: boolean;
  entryHref: string;
}) {
  const heroRef = useRef<HTMLElement>(null);
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const stageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const degreeRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef(0);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let raf = 0;
    let active = true;
    let last = performance.now();
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let smoothProgress = 0;

    const paint = (now: number) => {
      raf = 0;
      if (!active) return;

      const rect = hero.getBoundingClientRect();
      const travel = Math.max(1, hero.offsetHeight - window.innerHeight);
      const rawProgress = clamp(-rect.top / travel, 0, 1);

      const delta = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;

      if (reducedMotion) {
        smoothProgress = rawProgress;
      } else {
        smoothProgress += (rawProgress - smoothProgress) * (1 - Math.exp(-delta * 9));
        if (Math.abs(rawProgress - smoothProgress) < 0.0003) {
          smoothProgress = rawProgress;
        }
        pointerX += (targetX - pointerX) * (1 - Math.exp(-delta * 6));
        pointerY += (targetY - pointerY) * (1 - Math.exp(-delta * 6));
      }

      progressRef.current = smoothProgress;

      // Hero intro block glides out smoothly as scroll starts
      const heroExit = clamp(smoothProgress / 0.25, 0, 1);
      hero.style.setProperty("--hero-progress", smoothProgress.toFixed(4));
      hero.style.setProperty("--hero-exit", heroExit.toFixed(4));

      // Staggered smooth letter-by-letter drop on scroll (R, E, S, U, M, E -> T, A, I, L, O, R)
      const totalLetters = letterRefs.current.length;
      for (let i = 0; i < totalLetters; i++) {
        const el = letterRefs.current[i];
        if (!el) continue;
        const start = 0.02 + i * 0.012;
        const span = 0.14;
        const local = reducedMotion ? 0 : clamp((smoothProgress - start) / span, 0, 1);
        const eased = local * local * (3 - 2 * local);
        el.style.setProperty("--char-scroll", eased.toFixed(4));
      }

      if (wordmarkRef.current && !reducedMotion) {
        wordmarkRef.current.style.transform = `translate3d(${pointerX * 10}px, ${pointerY * 7}px, 0)`;
      }

      // Orbit callout stages during 360° camera fly-around
      ORBIT_STAGES.forEach((stage, idx) => {
        const node = stageRefs.current[idx];
        if (!node) return;
        const alpha = stageOpacity(
          smoothProgress,
          stage.start,
          stage.peakStart,
          stage.peakEnd,
          stage.end,
        );
        node.style.opacity = alpha.toFixed(3);
        node.style.transform = `translate3d(0, ${((1 - alpha) * 20).toFixed(1)}px, 0)`;
        node.style.pointerEvents = alpha > 0.35 ? "auto" : "none";
      });

      if (degreeRef.current) {
        const deg = Math.round(smoothProgress * 360);
        degreeRef.current.textContent = `${String(deg).padStart(3, "0")}° / 360°`;
      }

      const needsSettle =
        Math.abs(rawProgress - smoothProgress) > 0.0005 ||
        Math.abs(targetX - pointerX) > 0.001 ||
        Math.abs(targetY - pointerY) > 0.001;

      if (!reducedMotion && active && (needsSettle || rawProgress >= 0)) {
        raf = requestAnimationFrame(paint);
      }
    };

    const start = () => {
      if (!reducedMotion && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(paint);
      }
    };

    const renderReduced = () => {
      if (!reducedMotion) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(paint);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reducedMotion || event.pointerType === "touch") return;
      const rect = hero.getBoundingClientRect();
      targetX = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      targetY = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    };
    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (reducedMotion) {
        renderReduced();
      } else {
        start();
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      if (active) {
        if (reducedMotion) renderReduced();
        else start();
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    observer.observe(hero);

    hero.addEventListener("pointermove", onPointerMove);
    hero.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", renderReduced, { passive: true });
    window.addEventListener("resize", renderReduced);
    document.addEventListener("visibilitychange", onVisibility);

    if (reducedMotion) renderReduced();
    else start();

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", renderReduced);
      window.removeEventListener("resize", renderReduced);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  let runningIndex = 0;

  return (
    <section className="welcome-hero" ref={heroRef} aria-labelledby="welcome-title">
      <div className="welcome-hero__sticky">
        <WelcomeScene progressRef={progressRef} />
        <div className="welcome-hero__scrim" aria-hidden="true" />
        <div className="welcome-grid" aria-hidden="true" />

        <header className="welcome-nav">
          <Link href="/" className="welcome-nav__brand" aria-label="Resume Tailor home">
            <BrandMark size="sm" />
            <span>Resume Tailor</span>
          </Link>

          <nav className="welcome-nav__links" aria-label="Landing">
            <a href="#proof">Proof room</a>
            <a href="#system">The system</a>
            <a href="#enter">Enter</a>
          </nav>

          <Link href={entryHref} className="welcome-nav__cta">
            {hasSession ? "Open workspace" : "Sign in"}
            <Arrow />
          </Link>
        </header>

        <div className="welcome-hero__content">
          <div className="welcome-kicker">
            <span className="welcome-kicker__line" />
            <span>SRMIST KTR · CSE PLACEMENT OPERATING SYSTEM</span>
          </div>

          <h1 id="welcome-title" className="sr-only">
            Resume Tailor — the proof-first career system
          </h1>

          <div className="welcome-kinetic" ref={wordmarkRef} aria-hidden="true">
            <div className="welcome-kinetic__row">
              {WORD_ONE.map((char) => {
                const idx = runningIndex++;
                return (
                  <span
                    key={`w1-${idx}`}
                    ref={(el) => {
                      letterRefs.current[idx] = el;
                    }}
                    className="welcome-kinetic__char"
                    style={{ "--char-index": idx } as CSSProperties}
                  >
                    <span className="welcome-kinetic__glyph">{char}</span>
                  </span>
                );
              })}
            </div>
            <div className="welcome-kinetic__row welcome-kinetic__row--accent">
              {WORD_TWO.map((char) => {
                const idx = runningIndex++;
                return (
                  <span
                    key={`w2-${idx}`}
                    ref={(el) => {
                      letterRefs.current[idx] = el;
                    }}
                    className="welcome-kinetic__char welcome-kinetic__char--accent"
                    style={{ "--char-index": idx } as CSSProperties}
                  >
                    <span className="welcome-kinetic__glyph">{char}</span>
                  </span>
                );
              })}
              <span
                ref={(el) => {
                  const idx = WORD_ONE.length + WORD_TWO.length;
                  letterRefs.current[idx] = el;
                }}
                className="welcome-kinetic__char welcome-kinetic__char--dot"
                style={
                  {
                    "--char-index": WORD_ONE.length + WORD_TWO.length,
                  } as CSSProperties
                }
              >
                <span className="welcome-kinetic__glyph">.</span>
              </span>
            </div>
            <p className="welcome-kinetic__tag">PROOF-FIRST CAREER SYSTEM</p>
          </div>

          <div className="welcome-hero__lede">
            <p className="welcome-hero__statement">
              Every bullet has a receipt.
              <span>
                A living proof bank for the resume you keep rebuilding — measured,
                linked and mapped to the companies in front of you.
              </span>
            </p>

            <div className="welcome-actions">
              <Link href={entryHref} className="welcome-button welcome-button--primary">
                <span>{hasSession ? "Enter the proof room" : "Open the proof room"}</span>
                <Arrow />
              </Link>
              <a href="#proof" className="welcome-button welcome-button--ghost">
                <span>See the artefacts</span>
                <span aria-hidden="true" className="welcome-button__glyph">
                  ↘
                </span>
              </a>
            </div>
          </div>
        </div>

        <div className="welcome-orbit-stages" aria-hidden="true">
          {ORBIT_STAGES.map((stage, idx) => (
            <div
              key={stage.step}
              ref={(el) => {
                stageRefs.current[idx] = el;
              }}
              className="welcome-orbit-stage"
            >
              <span className="welcome-orbit-stage__kicker">{stage.step}</span>
              <h2 className="welcome-orbit-stage__title">{stage.title}</h2>
              <p className="welcome-orbit-stage__copy">{stage.copy}</p>
            </div>
          ))}
        </div>

        <div className="welcome-hero__meta">
          <div className="welcome-meta__stats">
            <span><b>20</b> proof artefacts</span>
            <span><b>57</b> mapped skills</span>
            <span><b>06</b> target archetypes</span>
          </div>
          <div className="welcome-scroll" aria-hidden="true">
            <span>SCROLL TO ORBIT 360°</span>
            <div className="welcome-scroll__rail">
              <span />
            </div>
            <span ref={degreeRef}>000° / 360°</span>
          </div>
        </div>
      </div>
    </section>
  );
}
