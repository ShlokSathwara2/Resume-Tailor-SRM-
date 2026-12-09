import { AURORA_TIMINGS } from "./constants";

type Rect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type MaterialParticle = {
  color: string;
  alpha: number;
  size: number;
  delay: number;
  duration: number;
  targetX: number;
  targetY: number;
  startX: number;
  startY: number;
  controlX: number;
  controlY: number;
  velocityX: number;
  velocityY: number;
  spin: number;
  trail: boolean;
};

type Mode = "idle" | "entry" | "exit";

const MAX_PARTICLES = 5600;
const EXIT_GRAVITY = 620;
const ENTRY_WAVE_SEC = 1.05;
const EXIT_WAVE_SEC = AURORA_TIMINGS.cardExitSec;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function easeOutQuint(value: number): number {
  return 1 - Math.pow(1 - value, 5);
}

function quadratic(
  start: number,
  control: number,
  end: number,
  t: number,
): number {
  const inverse = 1 - t;
  return inverse * inverse * start + 2 * inverse * t * control + t * t * end;
}

function setMask(
  element: HTMLElement,
  frontPercent: number,
  /** Entry reveals ahead of the wipe; exit keeps the closing edge exact. */
  leading = false,
): void {
  const front = clamp(frontPercent, 0, 100);
  const feather = 13;

  if (front <= 0.2) {
    const hidden =
      "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 100%)";
    element.style.maskImage = hidden;
    element.style.webkitMaskImage = hidden;
    return;
  }

  if (leading && front >= 99.9) {
    // Without this the trailing feather would keep the last rows partially
    // transparent and then pop when the mask is cleared.
    clearMask(element);
    return;
  }

  const mask = leading
    ? `linear-gradient(to bottom, #000 0%, #000 ${front.toFixed(2)}%, rgba(0,0,0,0) ${Math.min(100, front + feather).toFixed(2)}%)`
    : `linear-gradient(to bottom, #000 0%, #000 ${Math.max(0, front - feather).toFixed(2)}%, rgba(0,0,0,0) ${front.toFixed(2)}%)`;

  element.style.maskImage = mask;
  element.style.webkitMaskImage = mask;
}

function clearMask(element: HTMLElement): void {
  element.style.maskImage = "";
  element.style.webkitMaskImage = "";
}

function prepareCard(element: HTMLElement): void {
  element.classList.add("login-card--ready");
  element.classList.remove("login-card--hidden");
  element.style.opacity = "1";
  element.style.visibility = "visible";
  clearMask(element);
}

function hideCard(element: HTMLElement): void {
  element.classList.add("login-card--hidden");
  element.style.opacity = "0";
  element.style.visibility = "hidden";
  clearMask(element);
}

/**
 * Turns the real login card into a cloud of pixels, then paints those pixels
 * back into their exact positions while the card reveals behind them.
 *
 * The card itself stays in the DOM (accessible and focusable after the intro),
 * so the effect never replaces the form with a picture.
 */
export class CardMaterializer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private frame = 0;
  private mode: Mode = "idle";
  private particles: MaterialParticle[] = [];
  private card: HTMLElement | null = null;
  private runStartedAt = 0;
  private runToken = 0;
  private settled: ((completed: boolean) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D is unavailable.");
    }
    this.ctx = context;
    this.resize();
  }

  resize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  stop(): void {
    this.runToken += 1;
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    this.mode = "idle";
    this.particles = [];
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.settled?.(false);
    this.settled = null;
  }

  async playEntry(card: HTMLElement): Promise<boolean> {
    this.stop();
    const token = this.runToken;

    const snapshot = await this.capture(card);
    if (token !== this.runToken) return false;
    if (!snapshot) {
      prepareCard(card);
      clearMask(card);
      return false;
    }

    const rect = card.getBoundingClientRect();
    const particles = this.sample(snapshot, rect, "entry");
    if (!particles.length) {
      prepareCard(card);
      return false;
    }

    prepareCard(card);
    setMask(card, 0);
    this.card = card;
    this.particles = particles;
    this.mode = "entry";
    this.runStartedAt = performance.now();

    return new Promise<boolean>((resolve) => {
      this.settled = (completed) => {
        if (completed && this.card) {
          clearMask(this.card);
          this.card.classList.add("login-card--ready");
          this.card.classList.remove("login-card--hidden");
        }
        this.mode = "idle";
        this.particles = [];
        this.ctx.clearRect(0, 0, this.width, this.height);
        resolve(completed);
      };
      this.frame = requestAnimationFrame(this.tick);
    });
  }

  async playExit(card: HTMLElement): Promise<boolean> {
    this.stop();
    const token = this.runToken;

    const snapshot = await this.capture(card);
    if (token !== this.runToken) return false;
    if (!snapshot) {
      hideCard(card);
      return false;
    }

    const rect = card.getBoundingClientRect();
    const particles = this.sample(snapshot, rect, "exit");
    if (!particles.length) {
      hideCard(card);
      return false;
    }

    this.card = card;
    this.particles = particles;
    this.mode = "exit";
    setMask(card, 100);
    this.runStartedAt = performance.now();

    return new Promise<boolean>((resolve) => {
      this.settled = (completed) => {
        if (completed && this.card) hideCard(this.card);
        this.mode = "idle";
        this.particles = [];
        this.ctx.clearRect(0, 0, this.width, this.height);
        resolve(completed);
      };
      this.frame = requestAnimationFrame(this.tick);
    });
  }

  private async capture(card: HTMLElement): Promise<HTMLCanvasElement | null> {
    let timer = 0;
    try {
      if (document.fonts?.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((resolve) => window.setTimeout(resolve, 400)),
        ]);
      }

      // Loaded on demand so the login route stays light until the card is
      // actually ready to be sampled.
      const { toCanvas } = await import("html-to-image");
      const snapshot = toCanvas(card, {
        pixelRatio: 1,
        // The particles only need the card's colour field, so skip webfont
        // embedding. It avoids a cross-origin stylesheet fetch that can hang
        // or reject in locked-down browsers.
        skipFonts: true,
        backgroundColor: "rgba(0,0,0,0)",
        cacheBust: true,
        style: {
          opacity: "1",
          visibility: "visible",
          transform: "none",
          transformOrigin: "center",
          boxShadow: "none",
          backdropFilter: "none",
          maskImage: "none",
        },
      });

      const timeout = new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), 1600);
      });

      return await Promise.race([snapshot, timeout]);
    } catch (error) {
      console.warn("Login card snapshot failed; falling back to a fade.", error);
      return null;
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  }

  private sample(
    image: HTMLCanvasElement,
    rect: Rect,
    mode: "entry" | "exit",
  ): MaterialParticle[] {
    const context = image.getContext("2d", { willReadFrequently: true });
    if (!context) return [];

    const imageWidth = image.width;
    const imageHeight = image.height;
    const data = context.getImageData(0, 0, imageWidth, imageHeight).data;
    const step = imageWidth < 380 ? 3 : 4;
    const scaleX = rect.width / imageWidth;
    const scaleY = rect.height / imageHeight;
    const particles: MaterialParticle[] = [];

    for (let y = 0; y < imageHeight; y += step) {
      for (let x = 0; x < imageWidth; x += step) {
        const offset = (y * imageWidth + x) * 4;
        const alpha = data[offset + 3] ?? 0;
        if (alpha < 18) continue;

        const red = data[offset] ?? 0;
        const green = data[offset + 1] ?? 0;
        const blue = data[offset + 2] ?? 0;
        const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
        const effective = luminance * (alpha / 255);
        if (effective < 25) continue;

        const targetX = rect.left + x * scaleX;
        const targetY = rect.top + y * scaleY;
        const normalizedY = clamp((y * scaleY) / Math.max(1, rect.height), 0, 1);
        const bright = clamp(effective / 235, 0, 1);

        const particle: MaterialParticle = {
          color: `rgb(${red}, ${green}, ${blue})`,
          alpha: clamp(0.35 + (alpha / 255) * 0.75, 0.28, 1),
          size: 1.1 + bright * 2.4,
          delay: 0,
          duration: 0.62,
          targetX,
          targetY,
          startX: targetX,
          startY: targetY,
          controlX: targetX,
          controlY: targetY,
          velocityX: 0,
          velocityY: 0,
          spin: 0,
          trail: bright > 0.45,
        };

        if (mode === "entry") {
          // Calm convergence only: a wide ambient cloud drifts inward and
          // fades into each pixel. No burst, no gravity — the outward blast
          // stays exclusive to the successful-login exit.
          const spreadX = Math.max(160, rect.width * 0.85 + 120);
          const spreadY = Math.max(180, rect.height * 0.85 + 140);
          particle.startX =
            targetX + (Math.random() - 0.5) * spreadX;
          particle.startY =
            targetY + (Math.random() - 0.5) * spreadY;
          particle.controlX = targetX + (Math.random() - 0.5) * 30;
          particle.controlY = targetY + (Math.random() - 0.5) * 30;
          particle.delay =
            normalizedY * ENTRY_WAVE_SEC + Math.random() * 0.18;
          particle.duration = 0.68 + Math.random() * 0.32;
        } else {
          const centerX = rect.left + rect.width * 0.5;
          const centerY = rect.top + rect.height * 0.5;
          const awayX = targetX - centerX;
          const awayY = targetY - centerY;
          const magnitude = Math.max(1, Math.hypot(awayX, awayY));
          const outward = 90 + Math.random() * 330;
          particle.startX = targetX + (Math.random() - 0.5) * 4;
          particle.startY = targetY + (Math.random() - 0.5) * 4;
          particle.velocityX =
            (awayX / magnitude) * outward + (Math.random() - 0.5) * 130;
          particle.velocityY =
            (awayY / magnitude) * outward * 0.45 -
            40 -
            Math.random() * 150;
          particle.delay =
            (1 - normalizedY) * EXIT_WAVE_SEC + Math.random() * 0.07;
          particle.duration = 0.62 + Math.random() * 0.5;
          particle.spin = (Math.random() - 0.5) * 320;
          particle.trail = Math.random() > 0.35;
        }

        particles.push(particle);
      }
    }

    if (particles.length <= MAX_PARTICLES) return particles;

    // Keep a uniform sample rather than a noisy corner if the card is huge.
    const stride = particles.length / MAX_PARTICLES;
    return Array.from(
      { length: MAX_PARTICLES },
      (_, index) => particles[Math.floor(index * stride)]!,
    );
  }

  private tick = (now: number): void => {
    const elapsed = Math.max(0, (now - this.runStartedAt) / 1000);
    const ctx = this.ctx;
    const card = this.card;

    ctx.clearRect(0, 0, this.width, this.height);

    if (this.mode === "entry") {
      // Linear so the final rows get the same screen time as the top ones;
      // an ease-out curve leaves the bottom lingering half-visible.
      const reveal = clamp(
        (elapsed - 0.55) / (AURORA_TIMINGS.cardAssemblySec - 0.75),
        0,
        1,
      );
      if (card) setMask(card, reveal * 100, true);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      for (const particle of this.particles) {
        const local = (elapsed - particle.delay) / particle.duration;
        if (local <= 0) continue;
        const t = easeOutQuint(clamp(local, 0, 1));
        const x = quadratic(particle.startX, particle.controlX, particle.targetX, t);
        const y = quadratic(particle.startY, particle.controlY, particle.targetY, t);
        const fade = t >= 0.82 ? clamp((1 - t) / 0.18, 0, 1) : 1;

        if (particle.trail) {
          const trailT = easeOutQuint(clamp(local - 0.055, 0, 1));
          const trailX = quadratic(
            particle.startX,
            particle.controlX,
            particle.targetX,
            trailT,
          );
          const trailY = quadratic(
            particle.startY,
            particle.controlY,
            particle.targetY,
            trailT,
          );
          ctx.globalAlpha = 0.14 * fade;
          ctx.strokeStyle = particle.color;
          ctx.lineWidth = Math.max(0.8, particle.size * 0.6);
          ctx.beginPath();
          ctx.moveTo(trailX, trailY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }

        ctx.globalAlpha = particle.alpha * fade;
        ctx.fillStyle = particle.color;
        const size = particle.size;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);

        if (particle.alpha > 0.8) {
          ctx.globalAlpha = 0.22 * fade;
          ctx.fillRect(x - size, y - size, size * 2, size * 2);
        }
      }
      ctx.restore();

      if (elapsed > AURORA_TIMINGS.cardAssemblySec) {
        this.finishRun();
        return;
      }
    } else if (this.mode === "exit") {
      const close = clamp(elapsed / EXIT_WAVE_SEC, 0, 1);
      if (card) setMask(card, (1 - close) * 100);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";

      for (const particle of this.particles) {
        const local = (elapsed - particle.delay) / particle.duration;
        if (local <= 0) continue;
        const t = clamp(local, 0, 1);
        const time = Math.max(0, elapsed - particle.delay);
        const x =
          particle.startX + particle.velocityX * time + particle.spin * time * time * 0.06;
        const y =
          particle.startY +
          particle.velocityY * time +
          0.5 * EXIT_GRAVITY * time * time;
        const fade = Math.pow(1 - t, 1.35);

        if (particle.trail) {
          const trailTime = Math.max(0, time - 0.035);
          const trailX =
            particle.startX +
            particle.velocityX * trailTime +
            particle.spin * trailTime * trailTime * 0.06;
          const trailY =
            particle.startY +
            particle.velocityY * trailTime +
            0.5 * EXIT_GRAVITY * trailTime * trailTime;
          ctx.globalAlpha = 0.24 * fade;
          ctx.strokeStyle = particle.color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(trailX, trailY);
          ctx.lineTo(x, y);
          ctx.stroke();
        }

        ctx.globalAlpha = particle.alpha * fade;
        ctx.fillStyle = particle.color;
        const size = particle.size + t * 1.4;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      ctx.restore();

      if (elapsed > EXIT_WAVE_SEC + 0.42) {
        this.finishRun();
        return;
      }
    } else {
      this.frame = 0;
      return;
    }

    this.frame = requestAnimationFrame(this.tick);
  };

  private finishRun(): void {
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
    const finish = this.settled;
    this.settled = null;
    finish?.(true);
  }
}
