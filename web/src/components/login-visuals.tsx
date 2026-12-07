"use client";

import dynamic from "next/dynamic";

const NeonLogo = dynamic(() => import("./neon-logo"), {
  ssr: false,
  loading: () => (
    <span className="text-gradient flex h-full items-center text-5xl font-semibold tracking-tight sm:text-6xl">
      Resume Tailor
    </span>
  ),
});

const CrystalizedBall = dynamic(() => import("./crystalized-ball"), {
  ssr: false,
  loading: () => null,
});

export function LoginBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 opacity-75">
        <CrystalizedBall
          preset="nebula"
          color="#8b5cf6"
          rimColor="#22d3ee"
          theme="dark"
          size={0.92}
          particleCount={12000}
          fill={0.55}
          hoverStrength={0.65}
          interactive
          intro
        />
      </div>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,transparent_0%,rgba(5,4,10,0.08)_42%,rgba(5,4,10,0.9)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#05040a] to-transparent" />
    </div>
  );
}

export function LoginWordmark() {
  return (
    <div className="relative h-36 w-full max-w-xl sm:h-44">
      <NeonLogo
        text="Resume Tailor"
        fontFamily="Geist, ui-sans-serif, system-ui, sans-serif"
        fontWeight={700}
        scale={0.9}
        baseColor="#c4b5fd"
        colors={[
          "#ffffff",
          "#f5d0fe",
          "#e879f9",
          "#c084fc",
          "#a5f3fc",
          "#67e8f9",
          "#38bdf8",
          "#818cf8",
        ]}
        heat={0.68}
        radius={1.25}
        softness={0.18}
        swell={0.12}
        idle="drift"
        speed={1.6}
        igniteOnClick
        interactive
        intro
        className="h-full w-full"
        role="img"
        aria-label="Resume Tailor"
      />
    </div>
  );
}
