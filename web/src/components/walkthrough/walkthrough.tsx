"use client";

import { useCallback, useEffect, useState } from "react";

import {
  WALKTHROUGH_EVENT,
  type WalkthroughRequest,
} from "@/lib/walkthrough";

import { GuidedTour } from "./guided-tour";
import { IntroFilm } from "./intro-film";

type Mode = "intro" | "tour" | null;

type ActiveTour = {
  step: number;
  at: number;
};

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked; the tour still works for this page view.
  }
}

function removeKey(storage: Storage, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore blocked storage.
  }
}

export function Walkthrough({ userId }: { userId: string }) {
  const [mode, setMode] = useState<Mode>(null);
  const [introStart, setIntroStart] = useState<number | undefined>(undefined);
  const [tourStart, setTourStart] = useState(0);

  const seenKey = `rt.walkthrough.seen.v1.${userId}`;
  const activeKey = `rt.walkthrough.active.v1.${userId}`;

  useEffect(() => {
    if (!userId) return;
    let timer: number | undefined;

    const frame = window.requestAnimationFrame(() => {
      const active = readJson<ActiveTour>(window.sessionStorage, activeKey);
      if (
        active &&
        Number.isFinite(active.step) &&
        Date.now() - active.at < 6 * 60 * 60 * 1000
      ) {
        setTourStart(Math.max(0, Math.min(active.step, 9)));
        setMode("tour");
        return;
      }
      if (active) removeKey(window.sessionStorage, activeKey);

      if (readJson<{ seenAt: number }>(window.localStorage, seenKey)) {
        return;
      }

      timer = window.setTimeout(() => {
        setIntroStart(undefined);
        setMode("intro");
      }, 1200);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      if (timer) window.clearTimeout(timer);
    };
  }, [activeKey, seenKey, userId]);

  useEffect(() => {
    function handleRequest(event: Event) {
      const detail = (event as CustomEvent<WalkthroughRequest>).detail;
      if (!detail) return;
      if (detail.mode === "intro") {
        removeKey(window.sessionStorage, activeKey);
        setIntroStart(
          typeof detail.chapter === "number" ? detail.chapter : undefined,
        );
        setMode("intro");
        return;
      }
      removeKey(window.sessionStorage, activeKey);
      setTourStart(
        typeof detail.step === "number"
          ? Math.max(0, Math.min(detail.step, 9))
          : 0,
      );
      setMode("tour");
    }

    window.addEventListener(WALKTHROUGH_EVENT, handleRequest);
    return () => window.removeEventListener(WALKTHROUGH_EVENT, handleRequest);
  }, [activeKey]);

  useEffect(() => {
    if (!mode) return;
    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPadding = body.style.paddingRight;
    const scrollbar =
      window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPadding;
    };
  }, [mode]);

  const markSeen = useCallback(() => {
    writeJson(window.localStorage, seenKey, {
      seenAt: Date.now(),
    });
  }, [seenKey]);

  const clearActive = useCallback(() => {
    removeKey(window.sessionStorage, activeKey);
  }, [activeKey]);

  const handleIntroClose = useCallback(() => {
    markSeen();
    clearActive();
    setMode(null);
  }, [clearActive, markSeen]);

  const handleIntroTour = useCallback(() => {
    markSeen();
    clearActive();
    setTourStart(0);
    setMode("tour");
  }, [clearActive, markSeen]);

  const handleTourClose = useCallback(() => {
    markSeen();
    clearActive();
    setMode(null);
  }, [clearActive, markSeen]);

  const handleTourComplete = useCallback(() => {
    markSeen();
    clearActive();
    setMode(null);
  }, [clearActive, markSeen]);

  const handleStepChange = useCallback(
    (step: number) => {
      writeJson(window.sessionStorage, activeKey, {
        step,
        at: Date.now(),
      });
    },
    [activeKey],
  );

  if (!userId || !mode) return null;

  if (mode === "intro") {
    return (
      <IntroFilm
        startChapter={introStart}
        onClose={handleIntroClose}
        onStartTour={handleIntroTour}
      />
    );
  }

  return (
    <GuidedTour
      initialStep={tourStart}
      onClose={handleTourClose}
      onComplete={handleTourComplete}
      onStepChange={handleStepChange}
    />
  );
}
