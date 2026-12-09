import { AURORA_COLORS, AURORA_LIMITS } from "./constants";

export type CardBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};

type ParticleMode = "assemble" | "ambient" | "burst";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  angle: number;
  mode: ParticleMode;
};

function pickColor(palette: readonly string[]): string {
  return palette[Math.floor(Math.random() * palette.length)] ?? "#a5f3fc";
}

function pointOnCard(bounds: CardBounds): { x: number; y: number } {
  const perimeterBias = Math.random() < 0.72;
  if (perimeterBias) {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      return {
        x: bounds.left + Math.random() * bounds.width,
        y: bounds.top + (Math.random() - 0.5) * 14,
      };
    }
    if (edge === 1) {
      return {
        x: bounds.left + Math.random() * bounds.width,
        y: bounds.top + bounds.height + (Math.random() - 0.5) * 14,
      };
    }
    if (edge === 2) {
      return {
        x: bounds.left + (Math.random() - 0.5) * 14,
        y: bounds.top + Math.random() * bounds.height,
      };
    }
    return {
      x: bounds.left + bounds.width + (Math.random() - 0.5) * 14,
      y: bounds.top + Math.random() * bounds.height,
    };
  }

  return {
    x: bounds.left + Math.random() * bounds.width,
    y: bounds.top + Math.random() * bounds.height,
  };
}

/**
 * Canvas 2D particle engine for card assembly, typing sparks, and dissolve bursts.
 */
export class ParticleSystem {
  private particles: Particle[] = [];

  spawnIntro(width: number, height: number, bounds: CardBounds): void {
    this.particles = [];
    const count = AURORA_LIMITS.introParticleCount;
    const centerX = bounds.left + bounds.width * 0.5;
    const centerY = bounds.top + bounds.height * 0.5;

    for (let i = 0; i < count; i++) {
      const target = pointOnCard(bounds);
      const spreadAngle = Math.random() * Math.PI * 2;
      const spreadRadius =
        Math.max(width, height) * (0.28 + Math.random() * 0.45);
      const startX = centerX + Math.cos(spreadAngle) * spreadRadius;
      const startY = centerY + Math.sin(spreadAngle) * spreadRadius * 0.85;

      this.particles.push({
        x: startX,
        y: startY,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        targetX: target.x,
        targetY: target.y,
        size: 1.1 + Math.random() * 2.3,
        alpha: 0.35 + Math.random() * 0.65,
        life: 0,
        maxLife: 1.6 + Math.random() * 0.85,
        color: pickColor(AURORA_COLORS.particles),
        angle: spreadAngle,
        mode: "assemble",
      });
    }
  }

  emitTypingSpark(bounds: CardBounds, count = 6): void {
    if (this.particles.length > AURORA_LIMITS.maxParticles) return;

    for (let i = 0; i < count; i++) {
      const origin = pointOnCard(bounds);
      const cx = bounds.left + bounds.width * 0.5;
      const cy = bounds.top + bounds.height * 0.5;
      const angle = Math.atan2(origin.y - cy, origin.x - cx) + (Math.random() - 0.5) * 0.8;
      const speed = 28 + Math.random() * 68;

      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 14,
        targetX: origin.x,
        targetY: origin.y,
        size: 1.0 + Math.random() * 1.9,
        alpha: 0.75 + Math.random() * 0.25,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.55,
        color: pickColor(AURORA_COLORS.particles),
        angle,
        mode: "ambient",
      });
    }
  }

  burstFromRect(bounds: CardBounds): void {
    const cx = bounds.left + bounds.width * 0.5;
    const cy = bounds.top + bounds.height * 0.5;
    const count = AURORA_LIMITS.burstParticleCount;

    for (let i = 0; i < count; i++) {
      const origin = pointOnCard(bounds);
      const dx = origin.x - cx;
      const dy = origin.y - cy;
      const baseAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.55;
      const speed = 110 + Math.random() * 440;

      this.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed - 40,
        targetX: origin.x,
        targetY: origin.y,
        size: 1.4 + Math.random() * 2.8,
        alpha: 0.85 + Math.random() * 0.15,
        life: 0,
        maxLife: 1.25 + Math.random() * 1.2,
        color: pickColor(AURORA_COLORS.celebrationParticles),
        angle: baseAngle,
        mode: "burst",
      });
    }
  }

  updateAndDraw(ctx: CanvasRenderingContext2D, dt: number): void {
    if (!this.particles.length) return;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const next: Particle[] = [];
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      const progress = p.life / p.maxLife;

      if (p.mode === "assemble") {
        // Swirl tangentially early, then pull tightly into card perimeter
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const swirl = (1 - progress) * 2.2;
        const tx = -dy * swirl;
        const ty = dx * swirl;
        const pull = 3.6 + progress * 8.5;

        p.vx = (p.vx + (dx * pull + tx) * dt) * Math.exp(-3.4 * dt);
        p.vy = (p.vy + (dy * pull + ty) * dt) * Math.exp(-3.4 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.mode === "burst") {
        p.vx *= Math.exp(-1.15 * dt);
        p.vy = p.vy * Math.exp(-1.15 * dt) - 16 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.vx *= Math.exp(-2.2 * dt);
        p.vy = p.vy * Math.exp(-2.2 * dt) - 12 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      const fade =
        p.mode === "assemble"
          ? Math.sin(Math.min(1, progress * 1.35) * Math.PI * 0.5) *
            (1 - Math.max(0, (progress - 0.72) / 0.28))
          : 1 - progress * progress;
      const drawAlpha = Math.max(0, p.alpha * fade);
      if (drawAlpha <= 0.01) continue;

      ctx.globalAlpha = drawAlpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();

      next.push(p);
    }

    this.particles = next;
    ctx.restore();
  }
}
