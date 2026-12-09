"use client";

import gsap from "gsap";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import {
  AURORA_COLORS,
  AURORA_LIMITS,
  AURORA_TIMINGS,
  type AuroraAuthPhase,
} from "./constants";
import { ParticleSystem, type CardBounds } from "./particle-system";

export type AuroraCanvasHandle = {
  triggerIntro: (bounds: CardBounds | null) => void;
  triggerTypingSpark: (bounds: CardBounds | null) => void;
  triggerErrorFlash: () => void;
  triggerSuccessSequence: (bounds: CardBounds | null) => void;
};

type AuroraCanvasProps = {
  phase: AuroraAuthPhase;
  cardBounds: CardBounds | null;
  reducedMotion: boolean;
};

type Star = {
  xFrac: number;
  yFrac: number;
  size: number;
  baseAlpha: number;
  phase: number;
  speed: number;
};

type CurtainBand = {
  xFrac: number;
  widthFrac: number;
  heightFrac: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  paletteIdx: number;
};

type ShootingStar = {
  active: boolean;
  progress: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
};

function createStars(): Star[] {
  return Array.from({ length: AURORA_LIMITS.starCount }, () => ({
    xFrac: Math.random(),
    yFrac: Math.random() * 0.85,
    size: 0.65 + Math.random() * 1.55,
    baseAlpha: 0.22 + Math.random() * 0.58,
    phase: Math.random() * Math.PI * 2,
    speed: 0.8 + Math.random() * 1.8,
  }));
}

function createBands(): CurtainBand[] {
  return Array.from({ length: AURORA_LIMITS.bandCount }, (_, idx) => ({
    xFrac: (idx + 0.5) / AURORA_LIMITS.bandCount,
    widthFrac: 0.032 + Math.random() * 0.048,
    heightFrac: 0.42 + Math.random() * 0.36,
    swayAmp: 0.015 + Math.random() * 0.032,
    swaySpeed: 0.25 + Math.random() * 0.38,
    phase: Math.random() * Math.PI * 2,
    opacity: 0.055 + Math.random() * 0.075,
    paletteIdx: idx % AURORA_COLORS.celebration.length,
  }));
}

export const AuroraCanvas = forwardRef<AuroraCanvasHandle, AuroraCanvasProps>(
  function AuroraCanvas({ phase, cardBounds, reducedMotion }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const particlesRef = useRef<ParticleSystem | null>(null);
    if (!particlesRef.current) {
      particlesRef.current = new ParticleSystem();
    }

    const phaseRef = useRef<AuroraAuthPhase>(phase);
    const boundsRef = useRef<CardBounds | null>(cardBounds);
    const reducedRef = useRef<boolean>(reducedMotion);

    useEffect(() => {
      phaseRef.current = phase;
    }, [phase]);

    useEffect(() => {
      boundsRef.current = cardBounds;
    }, [cardBounds]);

    useEffect(() => {
      reducedRef.current = reducedMotion;
    }, [reducedMotion]);

    // Animated timeline scalar uniforms driven by GSAP
    const fxRef = useRef({
      overexposure: reducedMotion ? 0 : 1,
      auroraBrightness: 1,
      auroraBlurPx: reducedMotion ? 16 : 38,
      auroraSpeed: 1,
      errorMix: 0,
      celebrationMix: 0,
      whiteFlash: 0,
      typingBoost: 0,
    });

    const shootingStarRef = useRef<ShootingStar>({
      active: false,
      progress: 0,
      startX: 0.14,
      startY: 0.14,
      endX: 0.86,
      endY: 0.48,
    });

    // React to typing / idle state transitions smoothly
    useEffect(() => {
      const fx = fxRef.current;
      if (reducedMotion) {
        gsap.set(fx, {
          typingBoost: phase === "typing" ? 0.35 : 0,
        });
        return;
      }

      gsap.to(fx, {
        typingBoost: phase === "typing" ? 1 : 0,
        auroraBrightness: phase === "typing" ? 1.32 : 1,
        duration: 0.45,
        ease: "power2.out",
        overwrite: "auto",
      });
    }, [phase, reducedMotion]);

    useImperativeHandle(ref, () => ({
      triggerIntro(bounds) {
        const canvas = canvasRef.current;
        const fx = fxRef.current;
        if (reducedRef.current) {
          gsap.set(fx, {
            overexposure: 0,
            auroraBrightness: 1,
            auroraBlurPx: 14,
          });
          return;
        }

        if (canvas && bounds) {
          particlesRef.current?.spawnIntro(
            canvas.clientWidth || window.innerWidth,
            canvas.clientHeight || window.innerHeight,
            bounds,
          );
        }

        gsap.killTweensOf(fx);
        fx.overexposure = 1;
        fx.auroraBrightness = 2.15;
        fx.auroraBlurPx = 42;

        gsap.to(fx, {
          overexposure: 0,
          auroraBrightness: 1,
          auroraBlurPx: 18,
          duration: AURORA_TIMINGS.introDurationSec,
          ease: "power3.out",
        });
      },

      triggerTypingSpark(bounds) {
        if (reducedRef.current || !bounds) return;
        particlesRef.current?.emitTypingSpark(bounds, 5);
      },

      triggerErrorFlash() {
        const fx = fxRef.current;
        if (reducedRef.current) return;

        gsap
          .timeline()
          .to(fx, {
            errorMix: 1,
            auroraBrightness: 1.55,
            duration: 0.14,
            ease: "power2.out",
          })
          .to(fx, {
            errorMix: 0,
            auroraBrightness: 1,
            duration: AURORA_TIMINGS.errorFlashSec,
            ease: "power2.inOut",
          });
      },

      triggerSuccessSequence(bounds) {
        const fx = fxRef.current;
        if (reducedRef.current) {
          gsap.to(fx, {
            celebrationMix: 1,
            auroraBrightness: 1.35,
            duration: 0.6,
          });
          return;
        }

        if (bounds) {
          particlesRef.current?.burstFromRect(bounds);
        }

        const star = shootingStarRef.current;
        star.active = false;
        star.progress = 0;

        gsap
          .timeline()
          .to(
            fx,
            {
              whiteFlash: AURORA_TIMINGS.flashPeakOpacity,
              duration: 0.28,
              ease: "power2.out",
            },
            0.35,
          )
          .to(
            fx,
            {
              celebrationMix: 1,
              auroraBrightness: 1.65,
              auroraSpeed: 2.35,
              duration: 1.1,
              ease: "power2.inOut",
            },
            0.38,
          )
          .to(
            fx,
            {
              whiteFlash: AURORA_TIMINGS.flashSettleOpacity,
              duration: 0.9,
              ease: "power2.out",
            },
            0.66,
          )
          .to(
            fx,
            {
              whiteFlash: 0,
              duration: 0.85,
              ease: "sine.out",
            },
            1.6,
          )
          .call(
            () => {
              star.active = true;
              star.progress = 0;
            },
            undefined,
            1.15,
          );
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const stars = createStars();
      const bands = createBands();

      let width = 1;
      let height = 1;
      let dpr = 1;
      let raf = 0;
      let elapsed = 0;
      let last = performance.now();
      let alive = true;

      const resize = () => {
        width = Math.max(1, window.innerWidth);
        height = Math.max(1, window.innerHeight);
        dpr = Math.min(window.devicePixelRatio || 1, AURORA_LIMITS.maxDpr);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const drawFrame = (now: number) => {
        raf = 0;
        if (!alive || document.hidden) return;

        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const fx = fxRef.current;
        if (!reducedRef.current) {
          elapsed += dt * fx.auroraSpeed;
        }

        ctx.clearRect(0, 0, width, height);

        // 1. Softly twinkling starfield (~150 stars)
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const twinkle = reducedRef.current
            ? 0.75
            : 0.45 + 0.55 * Math.sin(elapsed * s.speed + s.phase);
          ctx.globalAlpha = s.baseAlpha * twinkle;
          ctx.fillStyle = i % 5 === 0 ? "#a5f3fc" : i % 7 === 0 ? "#e9d5ff" : "#ffffff";
          ctx.beginPath();
          ctx.arc(s.xFrac * width, s.yFrac * height, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // 2. Vertical swaying aurora curtain bands (additive blending)
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        if (fx.auroraBlurPx > 1 && !reducedRef.current) {
          ctx.filter = `blur(${fx.auroraBlurPx.toFixed(1)}px)`;
        }

        for (let i = 0; i < bands.length; i++) {
          const b = bands[i];
          const sway = reducedRef.current
            ? 0
            : Math.sin(elapsed * b.swaySpeed + b.phase) * b.swayAmp +
              Math.cos(elapsed * (b.swaySpeed * 0.6) + b.phase * 1.4) *
                (b.swayAmp * 0.5);
          const breathe = reducedRef.current
            ? 1
            : 0.84 + 0.16 * Math.sin(elapsed * 0.55 + b.phase);

          const bandW = b.widthFrac * width;
          const bandH = b.heightFrac * height * breathe;
          const x = (b.xFrac + sway) * width - bandW * 0.5;
          const yTop = height * 0.04;

          const grad = ctx.createLinearGradient(x, yTop + bandH, x, yTop);
          const cel = AURORA_COLORS.celebration[b.paletteIdx];

          if (fx.errorMix > 0.15) {
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.25, AURORA_COLORS.error.bottom);
            grad.addColorStop(0.6, AURORA_COLORS.error.mid);
            grad.addColorStop(1, "rgba(0,0,0,0)");
          } else if (fx.celebrationMix > 0.25) {
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.22, cel.bottom);
            grad.addColorStop(0.58, cel.mid);
            grad.addColorStop(0.86, cel.top);
            grad.addColorStop(1, "rgba(0,0,0,0)");
          } else {
            grad.addColorStop(0, "rgba(0,0,0,0)");
            grad.addColorStop(0.24, AURORA_COLORS.calm.bottom);
            grad.addColorStop(0.52, AURORA_COLORS.calm.mid);
            grad.addColorStop(0.84, AURORA_COLORS.calm.top);
            grad.addColorStop(1, "rgba(0,0,0,0)");
          }

          ctx.globalAlpha = Math.min(
            0.38,
            b.opacity * fx.auroraBrightness * (1 + fx.overexposure * 0.9),
          );
          ctx.fillStyle = grad;
          ctx.fillRect(x, yTop, bandW, bandH);
        }
        ctx.restore();

        // 3. Typing / focus local glow boost behind the login card
        const activeBounds = boundsRef.current;
        if (activeBounds && fx.typingBoost > 0.02) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const cx = activeBounds.left + activeBounds.width * 0.5;
          const cy = activeBounds.top + activeBounds.height * 0.5;
          const r = Math.max(activeBounds.width, activeBounds.height) * 0.85;
          const pulse = 0.88 + 0.12 * Math.sin(elapsed * 4.5);
          const halo = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
          halo.addColorStop(0, `rgba(45, 212, 191, ${0.22 * fx.typingBoost * pulse})`);
          halo.addColorStop(0.45, `rgba(167, 139, 250, ${0.16 * fx.typingBoost * pulse})`);
          halo.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = halo;
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.restore();
        }

        // 4. Particles (entry assembly, typing sparks, success dissolve burst)
        particlesRef.current?.updateAndDraw(ctx, dt);

        // 5. Diagonal shooting star during welcome celebration
        const star = shootingStarRef.current;
        if (star.active && !reducedRef.current) {
          star.progress += dt / 1.15;
          if (star.progress >= 1) {
            star.active = false;
          } else {
            const p = star.progress;
            const headX = (star.startX + (star.endX - star.startX) * p) * width;
            const headY = (star.startY + (star.endY - star.startY) * p) * height;
            const tailFrac = Math.max(0, p - 0.18);
            const tailX =
              (star.startX + (star.endX - star.startX) * tailFrac) * width;
            const tailY =
              (star.startY + (star.endY - star.startY) * tailFrac) * height;
            const fade = Math.sin(p * Math.PI);

            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const tailGrad = ctx.createLinearGradient(tailX, tailY, headX, headY);
            tailGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
            tailGrad.addColorStop(0.6, `rgba(165, 243, 252, ${0.65 * fade})`);
            tailGrad.addColorStop(1, `rgba(255, 255, 255, ${fade})`);
            ctx.strokeStyle = tailGrad;
            ctx.lineWidth = 2.6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(headX, headY);
            ctx.stroke();

            ctx.fillStyle = `rgba(255, 255, 255, ${fade})`;
            ctx.beginPath();
            ctx.arc(headX, headY, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 6. Overexposed entry bloom / error crimson flash / celebration white flash
        if (fx.overexposure > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const bloom = ctx.createRadialGradient(
            width * 0.55,
            height * 0.45,
            20,
            width * 0.55,
            height * 0.45,
            Math.max(width, height) * 0.75,
          );
          bloom.addColorStop(0, `rgba(255, 255, 255, ${0.65 * fx.overexposure})`);
          bloom.addColorStop(0.4, `rgba(165, 243, 252, ${0.42 * fx.overexposure})`);
          bloom.addColorStop(0.75, `rgba(192, 132, 252, ${0.28 * fx.overexposure})`);
          bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = bloom;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        if (fx.errorMix > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = "screen";
          ctx.fillStyle = `rgba(239, 68, 68, ${0.28 * fx.errorMix})`;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        if (fx.whiteFlash > 0.01) {
          ctx.save();
          ctx.fillStyle = `rgba(244, 251, 255, ${fx.whiteFlash})`;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        if (!reducedRef.current) {
          raf = requestAnimationFrame(drawFrame);
        }
      };

      const startLoop = () => {
        if (!alive || document.hidden) return;
        if (!raf) {
          last = performance.now();
          raf = requestAnimationFrame(drawFrame);
        }
      };

      const onVisibility = () => {
        if (document.hidden) {
          cancelAnimationFrame(raf);
          raf = 0;
        } else {
          startLoop();
        }
      };

      resize();
      startLoop();

      window.addEventListener("resize", resize);
      document.addEventListener("visibilitychange", onVisibility);

      return () => {
        alive = false;
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", resize);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[2] h-full w-full"
      />
    );
  },
);
