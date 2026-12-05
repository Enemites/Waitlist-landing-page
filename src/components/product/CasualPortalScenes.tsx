import type { PlayId } from "./CasualReel";

/*
 * High-craft game key art for the Casual Realms worlds.
 * Each world loads a crisp, optimized WebP artwork composited directly on the GPU
 * so scrolling, clipping, and hover stay locked at 60fps.
 */

export const PORTAL_ART: Record<PlayId, { portrait: string; wide?: string; alt: string }> = {
  rooftop: {
    portrait: "/assets/realms/casual-midnight-vault.webp",
    alt: "Midnight Vault heist chamber with crimson laser grid and golden vault door",
  },
  archive: {
    portrait: "/assets/realms/casual-signal-zero-reel.webp",
    wide: "/assets/realms/casual-signal-zero-wide.webp",
    alt: "Signal Zero dark orbital station airlock opening into space",
  },
  snowball: {
    portrait: "/assets/realms/casual-crownfall.webp",
    alt: "Crownfall shattered floating sky-citadel with glowing emerald bridges",
  },
};

export default function CasualPortalArt({
  world,
  wide = false,
}: {
  world: PlayId;
  wide?: boolean;
}) {
  const art = PORTAL_ART[world];
  const src = wide && art.wide ? art.wide : art.portrait;

  return (
    <img
      src={src}
      alt=""
      width={wide ? 1600 : 900}
      height={wide ? 900 : 1600}
      loading="eager"
      decoding="async"
      draggable={false}
      className={wide ? "casual-portal-world-art" : "casual-portal-art"}
      aria-hidden="true"
    />
  );
}

