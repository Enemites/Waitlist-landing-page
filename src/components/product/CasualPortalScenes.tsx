import { useEffect, useRef, useState } from "react";
import type { PlayId } from "./CasualReel";
import type { MotionBeat, WorldController } from "./portal-art/threeWorlds";

/*
 * Real-time Three.js 3D stylized game world canvas for Casual Realms:
 * - Gravity Bakery (Zero-G sunlit pastel pastry sky-island)
 * - Folding City (Monument-Valley × Inception living origami island)
 * - Turbo Toybox (Hot-Wheels × Toy Story miniature stunt racetrack)
 * Renders a pixel-matched WebP first-frame poster immediately on SSR/first paint,
 * preloads Three.js in parallel, and crossfades the live 60fps WebGL canvas seamlessly
 * once frame 1 has rendered — zero blue/black flash on initial load.
 */

export const PORTAL_POSTERS: Record<PlayId, { portrait: string; wide?: string }> = {
  rooftop: { portrait: "/assets/realms/posters/rooftop-portrait.webp" },
  archive: {
    portrait: "/assets/realms/posters/archive-portrait.webp",
    wide: "/assets/realms/posters/archive-wide.webp",
  },
  snowball: { portrait: "/assets/realms/posters/snowball-portrait.webp" },
};

// Warm up the async Three.js chunk and hero posters as soon as the client bundle evaluates.
let threeWorldsPromise: Promise<typeof import("./portal-art/threeWorlds")> | null = null;
function loadThreeWorlds() {
  if (!threeWorldsPromise) {
    threeWorldsPromise = import("./portal-art/threeWorlds");
  }
  return threeWorldsPromise;
}
if (typeof window !== "undefined") {
  void loadThreeWorlds();
  for (const url of [
    PORTAL_POSTERS.rooftop.portrait,
    PORTAL_POSTERS.archive.wide!,
    PORTAL_POSTERS.snowball.portrait,
  ]) {
    const img = new Image();
    img.src = url;
  }
}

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
  const [ready, setReady] = useState(false);

  const poster = wide && PORTAL_POSTERS[world].wide ? PORTAL_POSTERS[world].wide! : PORTAL_POSTERS[world].portrait;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let controller: WorldController | null = null;
    let mounting = false;
    let raf = 0;
    let visible = false;
    let start = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    setReady(false);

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

    const ensureMounted = () => {
      if (mounting || controller || cancelled) return;
      mounting = true;
      loadThreeWorlds()
        .then(({ mountThreeWorld }) => {
          if (cancelled || !canvasRef.current) return;
          try {
            controller = mountThreeWorld(canvasRef.current, world, wide);
            controller.update(0.8, stateRef.current.beat, stateRef.current.choice);
            setReady(true);
            sync();
          } catch {
            // Poster image stays cleanly visible if WebGL is unavailable.
          }
        })
        .catch(() => undefined);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) ensureMounted();
        sync();
      },
      { rootMargin: "320px 0px", threshold: 0.01 }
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
    <span className={`casual-3d-wrap ${className ?? (wide ? "casual-portal-world-art" : "casual-portal-art")}`} aria-hidden="true">
      <img
        src={poster}
        alt=""
        width={wide ? 1440 : 540}
        height={wide ? 900 : 960}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        draggable={false}
        className="casual-3d-poster"
      />
      <canvas
        ref={canvasRef}
        className="casual-3d-canvas"
        data-ready={ready ? "true" : "false"}
      />
    </span>
  );
}

