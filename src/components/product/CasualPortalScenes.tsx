import { useEffect, useRef } from "react";
import type { PlayId } from "./CasualReel";
import { renderMotionWorld, type MotionBeat } from "./portal-art/motionWorlds";

/*
 * Live 60fps code motion-graphics canvas for Casual Realms worlds:
 * - Paper Drift (Golden-hour coastal arcade)
 * - Last Train 00:04 (Rainy midnight metro mystery)
 * - Kitchen Chaos (Pop-art diner meltdown)
 * Automatically pauses off-screen via IntersectionObserver and renders a crisp
 * static frame under prefers-reduced-motion.
 */

export default function CasualPortalArt({
  world,
  wide = false,
  beat = "arrive",
  choice = null,
  className,
}: {
  world: PlayId;
  wide?: boolean;
  beat?: MotionBeat;
  choice?: string | null;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ beat, choice });
  stateRef.current = { beat, choice };

  const w = wide ? 1280 : 540;
  const h = wide ? 720 : 960;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = true;
    let start = performance.now();

    const paint = (timeSec: number) => {
      ctx.clearRect(0, 0, w, h);
      renderMotionWorld(ctx, world, w, h, timeSec, {
        beat: stateRef.current.beat,
        choice: stateRef.current.choice,
        wide,
      });
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible || reducedMotion.matches) return;
      paint((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reducedMotion.matches) {
        paint(2.4);
      } else if (visible) {
        start = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync();
      },
      { threshold: 0.05 }
    );
    observer.observe(canvas);
    reducedMotion.addEventListener("change", sync);
    paint(0.4);
    sync();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      reducedMotion.removeEventListener("change", sync);
    };
  }, [world, w, h, wide]);

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      className={className ?? (wide ? "casual-portal-world-art" : "casual-portal-art")}
      aria-hidden="true"
    />
  );
}

