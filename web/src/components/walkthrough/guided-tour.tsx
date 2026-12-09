"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { WALKTHROUGH_CHAPTERS } from "@/lib/walkthrough";

import s from "./walkthrough.module.css";

type Spotlight = {
  top: number;
  left: number;
  width: number;
  height: number;
  cardTop: number;
  cardLeft: number;
  arrowLeft: number;
  placement: "below" | "center" | "sheet";
};

const CARD_WIDTH = 404;
const SPOTLIGHT_PAD = 7;
const GAP = 18;

function measureSpotlight(
  element: HTMLElement,
  viewportWidth: number,
): Spotlight {
  const rect = element.getBoundingClientRect();
  if (viewportWidth < 640) {
    return {
      top: rect.top - SPOTLIGHT_PAD,
      left: rect.left - SPOTLIGHT_PAD,
      width: rect.width + SPOTLIGHT_PAD * 2,
      height: rect.height + SPOTLIGHT_PAD * 2,
      cardTop: 0,
      cardLeft: 0,
      arrowLeft: 0,
      placement: "sheet",
    };
  }
  const width = Math.min(CARD_WIDTH, viewportWidth - 24);
  const centeredLeft = Math.max(
    12,
    Math.min(
      rect.left + rect.width / 2 - width / 2,
      viewportWidth - width - 12,
    ),
  );
  const cardTop = Math.max(
    76,
    Math.min(rect.bottom + GAP, window.innerHeight - 330),
  );
  return {
    top: rect.top - SPOTLIGHT_PAD,
    left: rect.left - SPOTLIGHT_PAD,
    width: rect.width + SPOTLIGHT_PAD * 2,
    height: rect.height + SPOTLIGHT_PAD * 2,
    cardTop,
    cardLeft: centeredLeft,
    arrowLeft: Math.max(
      22,
      Math.min(rect.left + rect.width / 2 - centeredLeft, width - 22),
    ),
    placement: "below",
  };
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="m5.5 5.5 9 9m0-9-9 9"
        stroke="currentColor"
        strokeWidth="1.6"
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

export function GuidedTour({
  initialStep = 0,
  onClose,
  onComplete,
  onStepChange,
}: {
  initialStep?: number;
  onClose: () => void;
  onComplete: () => void;
  onStepChange: (step: number) => void;
}) {
  const [step, setStep] = useState(() =>
    Math.max(0, Math.min(initialStep, WALKTHROUGH_CHAPTERS.length)),
  );
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const totalSteps = WALKTHROUGH_CHAPTERS.length;
  const chapter = step > 0 ? WALKTHROUGH_CHAPTERS[step - 1] : null;
  const isWelcome = step === 0;
  const isLast = step === totalSteps;

  useEffect(() => {
    onStepChange(step);
  }, [onStepChange, step]);

  useEffect(() => {
    cardRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (isWelcome) {
      const frame = window.requestAnimationFrame(() => setSpotlight(null));
      return () => window.cancelAnimationFrame(frame);
    }
    const selector = `[data-nav-key="${chapter?.key ?? ""}"]`;
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
      const frame = window.requestAnimationFrame(() => setSpotlight(null));
      return () => window.cancelAnimationFrame(frame);
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    element.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: reduced ? "auto" : "smooth",
    });

    const update = () =>
      setSpotlight(measureSpotlight(element, window.innerWidth));

    update();
    const frame = window.requestAnimationFrame(update);
    const first = window.setTimeout(update, 320);
    const second = window.setTimeout(update, 700);

    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [chapter?.key, isWelcome]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setStep((current) =>
          Math.min(current + 1, totalSteps),
        );
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setStep((current) => Math.max(0, current - 1));
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose, totalSteps]);

  function advance() {
    if (isLast) {
      onComplete();
      return;
    }
    setStep((current) => Math.min(current + 1, totalSteps));
  }

  function trapTab(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const root = event.currentTarget;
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

  const sheet = spotlight?.placement === "sheet";

  return (
    <div
      className={s.tourRoot}
      role="dialog"
      aria-modal="true"
      aria-label="Guided tour of the workspace tabs"
      onKeyDown={trapTab}
      style={
        chapter
          ? ({ "--accent": chapter.accent } as React.CSSProperties)
          : undefined
      }
    >
      <div aria-hidden="true" className={s.tourShade} hidden={Boolean(spotlight)} />
      {spotlight ? (
        <span
          aria-hidden="true"
          className={s.spotlight}
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      ) : null}

      <div
        ref={cardRef}
        tabIndex={-1}
        className={`${s.tourCard} ${
          isWelcome ? s.tourCardCenter : ""
        } ${sheet ? s.tourCardSheet : ""}`}
        style={
          spotlight && !sheet
            ? {
                top: spotlight.cardTop,
                left: spotlight.cardLeft,
                width: Math.min(CARD_WIDTH, window.innerWidth - 24),
              }
            : undefined
        }
      >
        {spotlight && !sheet ? (
          <span
            aria-hidden="true"
            className={s.tourArrow}
            style={{ left: spotlight.arrowLeft }}
          />
        ) : null}

        <div className={s.tourTop}>
          <span className={s.tourStep}>
            {isWelcome ? "Welcome" : `${step} / ${totalSteps}`}
          </span>
          {chapter ? (
            <span className={s.tourChapter}>{chapter.kicker}</span>
          ) : (
            <span className={s.tourChapter}>Guided tour</span>
          )}
          <button
            type="button"
            className={s.tourClose}
            onClick={onClose}
            aria-label="Close guided tour"
          >
            <CloseIcon />
          </button>
        </div>

        {isWelcome ? (
          <>
            <h2 className={s.tourTitle}>Nine tabs. One workflow.</h2>
            <p className={s.tourSummary}>
              This tour walks the live header, one tab at a time, and tells you
              exactly what each screen is for. It takes about a minute. Leave
              whenever you like; Help can replay it.
            </p>
            <div className={s.tourWelcomeGrid}>
              <span>
                <b>01–03</b>
                Research and proof
              </span>
              <span>
                <b>04–06</b>
                Choose and prepare
              </span>
              <span>
                <b>07–09</b>
                Tailor, track, learn
              </span>
            </div>
            <div className={s.tourActions}>
              <button
                type="button"
                className={s.tourGhost}
                onClick={onClose}
              >
                Not now
              </button>
              <button
                type="button"
                className={s.tourPrimary}
                onClick={() => setStep(1)}
              >
                Start the tour
                <ArrowIcon />
              </button>
            </div>
          </>
        ) : chapter ? (
          <>
            <span className={s.tourKicker}>{chapter.label}</span>
            <h2 className={s.tourTitle}>{chapter.headline}</h2>
            <p className={s.tourSummary}>{chapter.summary}</p>
            <ul className={s.tourPoints}>
              {chapter.points.map((point) => (
                <li key={point}>
                  <span>✓</span>
                  {point}
                </li>
              ))}
            </ul>
            <div className={s.tourActions}>
              <button
                type="button"
                className={s.tourGhost}
                onClick={() =>
                  setStep((current) => Math.max(0, current - 1))
                }
              >
                Back
              </button>
              <Link
                href={chapter.href}
                className={s.tourOpen}
                onClick={() => onStepChange(step)}
              >
                Open this tab
              </Link>
              <button
                type="button"
                className={s.tourPrimary}
                onClick={advance}
              >
                {isLast ? "Finish" : "Next"}
                <ArrowIcon />
              </button>
            </div>
            <div className={s.tourProgress} aria-hidden="true">
              {WALKTHROUGH_CHAPTERS.map((item, index) => (
                <span
                  key={item.key}
                  className={index < step ? s.tourProgressOn : ""}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      <p className={s.srOnly} aria-live="polite">
        {isWelcome
          ? "Guided tour. Nine tabs. One workflow."
          : chapter
            ? `Step ${step} of ${totalSteps}: ${chapter.label}. ${chapter.headline}`
            : ""}
      </p>
    </div>
  );
}
