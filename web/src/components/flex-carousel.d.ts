import type { CSSProperties, ReactElement } from "react";

export type FlexCarouselItem = {
  src: string;
  alt?: string;
  title?: string;
  subtitle?: string;
};

export type FlexCarouselPreset = "liquid" | "ribbon" | "vortex" | "arch";
export type FlexCarouselIntro = "rise" | "bloom" | "spin" | "deal" | "none";
export type FlexCarouselFit = "natural" | "portrait" | "square" | "landscape";
export type FlexCarouselCurl = "twist" | "rise" | "fall";

export type FlexCarouselProps = {
  items?: FlexCarouselItem[];
  preset?: FlexCarouselPreset;
  intro?: FlexCarouselIntro;
  cardHeight?: number;
  gap?: number;
  radius?: number;
  fit?: FlexCarouselFit;
  lensWidth?: number;
  lensHeight?: number;
  tilt?: number;
  roundness?: number;
  bend?: number;
  reach?: number;
  curl?: FlexCarouselCurl;
  dispersion?: number;
  liquid?: number;
  followCursor?: boolean;
  squeeze?: number;
  focusOnClick?: boolean;
  autoplay?: boolean;
  interval?: number;
  captions?: boolean;
  captureWheel?: boolean;
  scrollDrive?: boolean;
  ariaLabel?: string;
  onChange?: (index: number, item: FlexCarouselItem) => void;
  onSelect?: (index: number, item: FlexCarouselItem) => void;
  className?: string;
  style?: CSSProperties;
};

declare const FlexCarousel: (props: FlexCarouselProps) => ReactElement;

export default FlexCarousel;
