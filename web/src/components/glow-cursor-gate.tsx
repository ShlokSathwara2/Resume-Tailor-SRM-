"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";

// Kept out of every route's initial bundle; mounts right after hydration.
const GlowCursor = dynamic(() => import("./glow-cursor"), { ssr: false });

/**
 * The cursor trail is an atmosphere layer for the public showcase and auth
 * pages. Signed-in dashboards get the static aurora/ripple treatment only.
 */
export function GlowCursorGate() {
  const pathname = usePathname();
  if (
    pathname !== "/" &&
    pathname !== "/login" &&
    pathname !== "/signup" &&
    pathname !== "/recover"
  ) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20" aria-hidden="true">
      <GlowCursor
        color="#8b5cf6"
        secondaryColor="#22d3ee"
        intensity={0.95}
        trailWidth={2.4}
        linger={1.35}
        glow={1.05}
        hotspot={0.55}
        followSpeed={0.55}
        grain={0.05}
        clickBurst
        quality="medium"
        theme="dark"
        maxDevicePixelRatio={1.5}
        className="h-full w-full"
      />
    </div>
  );
}
