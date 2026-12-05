import { useEffect, useRef } from "react";
import type { PlayId } from "./CasualReel";
import type { MotionBeat, WorldController } from "./portal-art/threeWorlds";

/*
 * Real-time Three.js 3D stylized game world canvas for Casual Realms:
 * - Gravity Bakery (Zero-G sunlit pastel pastry sky-island)
 * - Folding City (Monument-Valley × Inception living origami island)
 * - Turbo Toybox (Hot-Wheels × Toy Story miniature stunt racetrack)
 * Dynamically imports Three.js on the client (SSR-safe & code-split),
 * pauses automatically off-screen, and cleanly disposes GPU memory on unmount.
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let controller: WorldController | null = null;
    let raf = 0;
    let visible = true;
    let start = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const tick = (now: number) => {
      raf = 0;
      if (cancelled || !controller || !visible || reducedMotion.matches) return;
      controller.update((now - start) / 1000, stateRef.current.beat, stateRef.current.choice);
      raf = requestAnimationFrame(tick);
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (cancelled || !controller) return;
      if (reducedMotion.matches) {
        controller.update(1.4, stateRef.current.beat, stateRef.current.choice);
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
      { threshold: 0.02 }
    );
    observer.observe(canvas);

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || !controller) return;
      if (rect.width > 0 && rect.height > 0) {
        controller.resize(rect.width, rect.height);
        if (reducedMotion.matches) {
          controller.update(1.4, stateRef.current.beat, stateRef.current.choice);
        }
      }
    });
    resizeObserver.observe(canvas);
    reducedMotion.addEventListener("change", sync);

    import("./portal-art/threeWorlds")
      .then(({ mountThreeWorld }) => {
        if (cancelled || !canvasRef.current) return;
        try {
          controller = mountThreeWorld(canvasRef.current, world, wide);
          controller.update(0.8, stateRef.current.beat, stateRef.current.choice);
          sync();
        } catch {
          // Graceful fallback if WebGL context is unavailable.
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      resizeObserver.disconnect();
      reducedMotion.removeEventListener("change", sync);
      controller?.dispose();
      controller = null;
    };
  }, [world, wide]);

  return (
    <canvas
      ref={canvasRef}
      className={className ?? (wide ? "casual-portal-world-art" : "casual-portal-art")}
      aria-hidden="true"
    />
  );
}

