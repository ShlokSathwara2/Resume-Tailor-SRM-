"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

import { CardMaterializer } from "./card-materializer";

export type CardMaterializeHandle = {
  playEntry: (card: HTMLElement) => Promise<boolean>;
  playExit: (card: HTMLElement) => Promise<boolean>;
  stop: () => void;
};

export const CardMaterializeCanvas = forwardRef<
  CardMaterializeHandle,
  { reducedMotion: boolean }
>(function CardMaterializeCanvas({ reducedMotion }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const materializerRef = useRef<CardMaterializer | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;

    const materializer = new CardMaterializer(canvas);
    materializerRef.current = materializer;

    const onResize = () => materializer.resize();
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      materializer.stop();
      materializerRef.current = null;
    };
  }, [reducedMotion]);

  useImperativeHandle(
    ref,
    () => ({
      async playEntry(card) {
        return materializerRef.current?.playEntry(card) ?? false;
      },
      async playExit(card) {
        return materializerRef.current?.playExit(card) ?? false;
      },
      stop() {
        materializerRef.current?.stop();
      },
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="login-card-particles pointer-events-none fixed inset-0 z-[5] h-full w-full"
    />
  );
});
