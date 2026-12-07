import type { CSSProperties, ReactElement } from "react";

export type CrystalizedBallProps = {
  preset?: string;
  color?: string;
  rimColor?: string;
  theme?: "dark" | "light";
  size?: number;
  strands?: number;
  crackle?: number;
  flares?: number;
  glow?: number;
  sparks?: number;
  particleCount?: number;
  fill?: number;
  motion?: "rise" | "fall" | "drift" | "orbit";
  particleShape?: "square" | "round";
  depth?: number;
  sway?: number;
  twinkle?: number;
  haze?: number;
  speed?: number;
  dustSpeed?: number;
  interactive?: boolean;
  hoverStrength?: number;
  intro?: boolean;
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
};

declare const CrystalizedBall: (props: CrystalizedBallProps) => ReactElement;

export default CrystalizedBall;
