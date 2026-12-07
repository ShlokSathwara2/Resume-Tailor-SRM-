import type { ReactElement } from "react";

export type NeonLogoProps = {
  src?: string;
  text?: string;
  fontFamily?: string;
  fontWeight?: number;
  scale?: number;
  baseColor?: string;
  colors?: string[];
  heat?: number;
  radius?: number;
  softness?: number;
  swell?: number;
  idle?: "drift" | "lit" | "none";
  speed?: number;
  igniteOnClick?: boolean;
  interactive?: boolean;
  intro?: boolean;
  opacity?: number;
  dpr?: number;
  className?: string;
  [key: string]: unknown;
};

declare const NeonLogo: (props: NeonLogoProps) => ReactElement;

export default NeonLogo;
