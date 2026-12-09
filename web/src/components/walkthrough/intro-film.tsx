"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import {
  WALKTHROUGH_CHAPTERS,
  type WalkthroughChapter,
} from "@/lib/walkthrough";

import { ChapterScene } from "./mock-scenes";
import s from "./walkthrough.module.css";

type FilmStep =
  | { kind: "title"; duration: number }
  | { kind: "chapter"; index: number; duration: number }
  | { kind: "finale"; duration: number };

const CHAPTER_DURATION = 8000;

const FILM_STEPS: readonly FilmStep[] = [
  { kind: "title", duration: 5000 },
  ...WALKTHROUGH_CHAPTERS.map((_, index) => ({
    kind: "chapter" as const,
    index,
    duration: CHAPTER_DURATION,
  })),
  { kind: "finale", duration: 7000 },
];

const TOTAL_DURATION = FILM_STEPS.reduce(
  (total, step) => total + step.duration,
  0,
);

const TITLE_COPY = {
  kicker: "Welcome to Resume Tailor",
  headline: "Every tab. One clear pass. 90 seconds.",
  summary:
    "Before you add a single bullet, see how the workspace fits together — from company research to the final tracked application.",
  points: [
    "Nine tabs, explained in the order you will use them",
    "A live guided tour highlights each tab next",
    "Replay the whole thing from Help whenever you want",
  ],
} as const;

const FINALE_COPY = {
  kicker: "Walkthrough complete",
  headline: "Start with proof. Then choose the target.",
  summary:
    "The strongest path: build the master resume, check Targets, parse a Live JD, then Tailor two honest copies for the role.",
  points: [
    "Master resume first — it is the source of truth",
    "Targets and Live JD decide where to spend effort",
    "Tailor, save the snapshots, then track the application",
  ],
} as const;

function ChevronLeft() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="m12.5 5-5 5 5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="m7.5 5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M7 4.5v11l8-5.5-8-5.5Z" fill="currentColor" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M7 4.5v11M13 4.5v11"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 10h11M11 5.5 15.5 10 11 14.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function stepMeta(step: FilmStep): {
  scene: WalkthroughChapter["key"] | "title" | "finale";
  kicker: string;
  headline: string;
  summary: string;
  points: readonly string[];
  accent: string;
  label: string;
  chapterNumber: number | null;
} {
  if (step.kind === "title") {
    return {
      scene: "title",
      ...TITLE_COPY,
      accent: "#a78bfa",
      label: "Welcome",
      chapterNumber: null,
    };
  }
  if (step.kind === "finale") {
    return {
      scene: "finale",
      ...FINALE_COPY,
      accent: "#6ee7b7",
      label: "Ready",
      chapterNumber: null,
    };
  }
  const chapter = WALKTHROUGH_CHAPTERS[step.index];
  return {
    scene: chapter.key,
    kicker: chapter.kicker,
    headline: chapter.headline,
    summary: chapter.summary,
    points: chapter.points,
    accent: chapter.accent,
    label: chapter.label,
    chapterNumber: step.index + 1,
  };
}

export function IntroFilm({
  startChapter,
  onClose,
  onStartTour,
}: {
  startChapter?: number;
  onClose: () => void;
  onStartTour: () => void;
}) {
  const [index, setIndex] = useState(() => {
    if (typeof startChapter !== "number") return 0;
    return Math.max(
      0,
      Math.min(startChapter + 1, WALKTHROUGH_CHAPTERS.length),
    );
  });
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(true);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(0);

  const step = FILM_STEPS[index];
  const meta = stepMeta(step);
  const isFinale = step.kind === "finale";

  const clearElapsed = useCallback(() => {
    elapsedRef.current = 0;
    setElapsedMs(0);
  }, []);

  const goTo = useCallback(
    (nextIndex: number) => {
      setIndex(
        Math.max(0, Math.min(nextIndex, FILM_STEPS.length - 1)),
      );
      clearElapsed();
    },
    [clearElapsed],
  );

  const next = useCallback(() => {
    setIndex((current) => {
      if (current >= FILM_STEPS.length - 1) return current;
      return current + 1;
    });
    clearElapsed();
  }, [clearElapsed]);

  const previous = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
    clearElapsed();
  }, [clearElapsed]);

  const togglePlay = useCallback(() => {
    if (isFinale && !playing) {
      goTo(0);
      setPlaying(true);
      return;
    }
    setPlaying((current) => !current);
  }, [goTo, isFinale, playing]);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      const next = elapsedRef.current + delta;
      if (next < step.duration) {
        elapsedRef.current = next;
        setElapsedMs(next);
        return;
      }
      if (isFinale) {
        elapsedRef.current = step.duration;
        setElapsedMs(step.duration);
        setPlaying(false);
        return;
      }
      elapsedRef.current = 0;
      setElapsedMs(0);
      setIndex((current) => Math.min(current + 1, FILM_STEPS.length - 1));
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing, isFinale, step.duration, index]);

  useEffect(() => {
    function handleVisibility() {
      if (document.hidden) setPlaying(false);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [next, onClose, previous]);

  const before = FILM_STEPS.slice(0, index).reduce(
    (total, current) => total + current.duration,
    0,
  );
  const overall = Math.min(
    100,
    ((before + Math.min(elapsedMs, step.duration)) / TOTAL_DURATION) * 100,
  );
  const stepProgress = Math.min(100, (elapsedMs / step.duration) * 100);

  function trapTab(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const root = rootRef.current;
    if (!root) return;
    const nodes = Array.from(
      root.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((node) => node.offsetParent !== null);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Resume Tailor 90-second product walkthrough"
      tabIndex={-1}
      onKeyDown={trapTab}
      className={s.introRoot}
      style={{ "--accent": meta.accent } as React.CSSProperties}
    >
      <div aria-hidden="true" className={s.introAmbient}>
        <span className={s.ambientOrbA} />
        <span className={s.ambientOrbB} />
        <span className={s.ambientOrbC} />
        <span className={s.ambientGrid} />
        <span className={s.ambientScan} />
      </div>

      <div className={s.introShell}>
        <header className={s.introTop}>
          <div className={s.introIdentity}>
            <BrandMark size="sm" />
            <span>
              <strong>Resume Tailor</strong>
              <em>Product walkthrough</em>
            </span>
          </div>
          <span className={s.introBadge}>
            <i />
            90-second tour
          </span>
          <button type="button" className={s.skipButton} onClick={onClose}>
            Skip walkthrough
            <kbd>Esc</kbd>
          </button>
        </header>

        <div
          className={s.overallTrack}
          role="progressbar"
          aria-label="Walkthrough progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(overall)}
        >
          <span style={{ width: `${overall}%` }} />
        </div>

        <div className={s.filmGrid}>
          <div key={`copy-${index}`} className={s.filmCopy}>
            <p className={s.filmKicker}>
              {meta.chapterNumber ? (
                <span className={s.chapterNumber}>
                  {String(meta.chapterNumber).padStart(2, "0")}
                </span>
              ) : (
                <span className={s.chapterNumber}>RT</span>
              )}
              {meta.kicker}
            </p>
            <h2 className={s.filmTitle}>{meta.headline}</h2>
            <p className={s.filmSummary}>{meta.summary}</p>
            <ul className={s.filmPoints}>
              {meta.points.map((point) => (
                <li key={point}>
                  <span className={s.pointMark}>✓</span>
                  {point}
                </li>
              ))}
            </ul>
            <p className={s.filmHint}>
              <span className={s.hintKey}>←</span>
              <span className={s.hintKey}>→</span>
              Move between chapters
            </p>
          </div>

          <div className={s.stageColumn}>
            <span aria-hidden="true" className={s.stageGlow} />
            <div className={s.stageShell}>
              <div className={s.stageBar}>
                <span className={s.stageDots} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className={s.stageLabel}>{meta.label}</span>
                <span className={s.stageUrl}>resume-tailor / workspace</span>
              </div>
              <div key={`scene-${index}`} className={s.stageViewport}>
                <ChapterScene scene={meta.scene} />
              </div>
              <div className={s.stageProgress} aria-hidden="true">
                <span style={{ width: `${stepProgress}%` }} />
              </div>
            </div>
            <p className={s.stageCaption}>
              {meta.chapterNumber
                ? `Chapter ${meta.chapterNumber} of ${WALKTHROUGH_CHAPTERS.length}`
                : meta.label}
              <span>Live product view</span>
            </p>
          </div>
        </div>

        <footer className={s.introFooter}>
          <div className={s.transport} aria-label="Walkthrough controls">
            <button
              type="button"
              onClick={previous}
              disabled={index === 0}
              aria-label="Previous chapter"
              className={s.transportButton}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isFinale ? "Replay walkthrough" : playing ? "Pause walkthrough" : "Play walkthrough"}
              className={`${s.transportButton} ${s.playButton}`}
            >
              {isFinale ? <PlayIcon /> : playing ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button
              type="button"
              onClick={next}
              disabled={index === FILM_STEPS.length - 1}
              aria-label="Next chapter"
              className={s.transportButton}
            >
              <ChevronRight />
            </button>
          </div>

          <div className={s.chapterRail} aria-label="Jump to a chapter">
            {WALKTHROUGH_CHAPTERS.map((chapter, chapterIndex) => {
              const position = chapterIndex + 1;
              const active = index === position;
              const complete = index > position;
              return (
                <button
                  key={chapter.key}
                  type="button"
                  className={`${s.chapterDot} ${
                    active ? s.chapterDotActive : ""
                  } ${complete ? s.chapterDotComplete : ""}`}
                  onClick={() => goTo(position)}
                  aria-label={`Chapter ${position}: ${chapter.label}`}
                  aria-current={active ? "step" : undefined}
                  title={chapter.label}
                >
                  <span>{chapterIndex + 1}</span>
                  <em>{chapter.label}</em>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={s.introCta}
            onClick={onStartTour}
          >
            {isFinale ? "Start guided tour" : "Skip to guided tour"}
            <ArrowIcon />
          </button>
        </footer>
      </div>

      <p className={s.srOnly} aria-live="polite">
        {meta.chapterNumber
          ? `Chapter ${meta.chapterNumber} of ${WALKTHROUGH_CHAPTERS.length}: ${meta.label}. ${meta.headline}`
          : meta.headline}
      </p>
    </div>
  );
}
