// Bake the two camera compositions with node scripts/render-banner-relief.mjs.
// The surface uses stepped, bevelled strata. The moving pieces cast their
// shadows and reflected colour over the centre in WebGL.
import sharp from "sharp";

const { exp, sin, cos, floor, max, min, hypot } = Math;
const clamp = (x) => max(0, min(1, x));
const bell = (x) => exp(-x * x);
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));

// Two opposing folds leave the central plain open for the formations.
function terrain(x, y, square) {
  const u = x + 0.06 * sin(8 * y - 4 * x) + 0.034 * sin(11 * x + 5 * y);
  const v = y + 0.027 * cos(12 * x + 6 * y) + 0.016 * sin(23 * x - 4 * y);
  const far =
    0.135 + 0.34 * bell((u + 0.025) / 0.33) + 0.145 * bell((u - 0.34) / 0.185) + 0.24 * bell((u - 1.07) / 0.21);
  const near = 0.98 - 0.43 * bell((u - 1.17) / 0.42) - 0.19 * bell((u + 0.09) / 0.18);
  const top = (far - v) * (0.77 + 0.29 * cos(10 * x + 4 * y));
  const bottom = (v - near) * (0.92 + 0.27 * sin(13 * x - 6 * y));
  return max(top, bottom) - (square ? 0.038 : 0);
}

// From Competitive's panel outline, amber accent and warm white type.
const bronze = [73, 62, 48];
const amber = [239, 189, 112];
const ivory = [242, 238, 231];

function relief(width, height, square) {
  const rgb = new Uint8ClampedArray(width * height * 3);
  let seed = 19;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Keep three scanlines so adjacent samples give the local normal.
  const row = (j) =>
    Float32Array.from({ length: width + 2 }, (_, i) => terrain((i - 1) / width, j / height, square));
  let above = row(-1),
    line = row(0);
  const density = square ? 30 : 42;
  for (let j = 0; j < height; j++) {
    const below = row(j + 1);
    const y = j / height;
    for (let i = 0; i < width; i++) {
      const x = i / width;
      const level = line[i + 1] * density;
      const grain = rand() + rand() - 1;
      const offset = (j * width + i) * 3;
      let shade, gold, gloss;
      if (level < 0) {
        // A broad, angled pool of light on the satin surface.
        const key = bell((x - 0.5 + 0.34 * (y - 0.46)) / 0.42) * bell((y - 0.36) / 0.5);
        const occlusion = 1 - 0.47 * exp(level * 1.48) - 0.22 * exp(level * 0.34);
        shade = (0.68 + 0.29 * key) * occlusion;
        gold = (0.03 + 0.255 * key) * occlusion;
        gloss = 0.052 * key * occlusion;
      } else {
        const dx = line[i + 2] - line[i];
        const dy = below[i + 1] - above[i + 1];
        const len = hypot(dx, dy) + 1e-9;
        const orientation = (-dx * 0.86 - dy * 0.51) / len;
        const layer = floor(level);
        const t = level - layer;
        const light = 0.5 + 0.5 * orientation;
        const glint = bell((orientation - 0.83) / 0.195) + 0.68 * bell((orientation + 0.33) / 0.18);
        const wall = ease((0.27 - t) * 50);
        const edge = bell((t - 0.27) / 0.045);
        const ambient = (1 - 0.78 * exp(-(1 - t) * 4.5)) * (1 - 0.61 * exp(-t * 20));
        const face = (1 - 0.56 * wall) * ambient;
        const inlay = layer === 2 || layer === 10;
        shade = 0.31 + (0.48 + 0.35 * light) * face;
        gold = (0.09 + 0.105 * light + 0.145 * glint + 0.055 * sin(layer * 0.55 + x * 4)) * face;
        if (inlay) gold += (0.37 + 0.39 * glint) * (0.58 * edge + 0.78 * wall);
        gloss = (0.14 + 0.3 * glint) * edge;
      }
      for (let c = 0; c < 3; c++) {
        rgb[offset + c] = bronze[c] * shade + amber[c] * gold + ivory[c] * gloss + grain * 8;
      }
    }
    above = line;
    line = below;
  }
  return sharp(rgb, { raw: { width, height, channels: 3 } });
}

for (const [shape, w, h] of [
  ["wide", 2080, 1092],
  ["square", 1200, 1200],
]) {
  const path = new URL("../public/assets/realms/banner-relief-" + shape + ".webp", import.meta.url);
  await relief(w * 2, h * 2, shape === "square")
    .resize(w, h)
    .webp({ quality: 92 })
    .toFile(path.pathname);
}
