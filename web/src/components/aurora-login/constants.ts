export type AuroraAuthPhase =
  | "intro"
  | "idle"
  | "typing"
  | "error"
  | "success"
  | "welcome";

export const AURORA_COLORS = {
  calm: {
    bottom: "#2dd4bf",
    mid: "#34d399",
    top: "#a78bfa",
    glow: "#22d3ee",
    violet: "#8b5cf6",
  },
  error: {
    bottom: "#f97316",
    mid: "#ef4444",
    top: "#fb7185",
  },
  celebration: [
    { bottom: "#34d399", mid: "#2dd4bf", top: "#60a5fa" },
    { bottom: "#22d3ee", mid: "#a78bfa", top: "#e879f9" },
    { bottom: "#facc15", mid: "#34d399", top: "#38bdf8" },
    { bottom: "#f472b6", mid: "#c084fc", top: "#22d3ee" },
  ],
  particles: ["#ffffff", "#a5f3fc", "#2dd4bf", "#c4b5fd", "#f0abfc"],
  celebrationParticles: ["#34d399", "#22d3ee", "#facc15", "#e879f9", "#ffffff"],
} as const;

export const AURORA_TIMINGS = {
  introDurationSec: 2.0,
  cardAssemblySec: 2.35,
  cardExitSec: 1.15,
  cardRevealDelaySec: 0.7,
  cardRevealDurationSec: 1.25,
  errorFlashSec: 0.42,
  errorShakeSec: 0.5,
  dissolveSec: 0.5,
  flashPeakOpacity: 0.9,
  flashSettleOpacity: 0.16,
  welcomeDelaySec: 0.42,
  welcomeRedirectMs: 1800,
} as const;

export const AURORA_LIMITS = {
  starCount: 150,
  bandCount: 32,
  introParticleCount: 420,
  burstParticleCount: 360,
  maxParticles: 650,
  maxDpr: 2,
  cardTiltMaxDeg: 6,
} as const;
