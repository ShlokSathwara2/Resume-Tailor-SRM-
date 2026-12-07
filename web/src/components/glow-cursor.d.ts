import type { CSSProperties, ReactElement, ReactNode } from "react";

export interface GlowCursorProps {
  color?: string;
  secondaryColor?: string;
  intensity?: number;
  trailWidth?: number;
  linger?: number;
  glow?: number;
  hotspot?: number;
  followSpeed?: number;
  grain?: number;
  clickBurst?: boolean;
  quality?: "low" | "medium" | "high";
  theme?: "dark" | "light";
  blendMode?: string;
  maxDevicePixelRatio?: number;
  enabled?: boolean;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

declare function GlowCursor(props: GlowCursorProps): ReactElement;

export default GlowCursor;
