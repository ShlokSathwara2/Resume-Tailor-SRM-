"use client";

import { useRef } from "react";

export function TiltCard({
  children,
  className = "",
  intensity = 5,
}: {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}) {
  const objectRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const node = objectRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = node.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));

    node.style.setProperty("--tilt-x", `${(0.5 - py) * intensity}deg`);
    node.style.setProperty("--tilt-y", `${(px - 0.5) * intensity}deg`);
    node.style.setProperty("--glow-x", `${px * 100}%`);
    node.style.setProperty("--glow-y", `${py * 100}%`);
  }

  function resetTilt() {
    const node = objectRef.current;
    if (!node) return;
    node.style.setProperty("--tilt-x", "0deg");
    node.style.setProperty("--tilt-y", "0deg");
    node.style.setProperty("--glow-x", "50%");
    node.style.setProperty("--glow-y", "50%");
  }

  return (
    <div
      className={`tilt-scene ${className}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onPointerCancel={resetTilt}
    >
      <div ref={objectRef} className="tilt-object h-full">
        {children}
      </div>
    </div>
  );
}
