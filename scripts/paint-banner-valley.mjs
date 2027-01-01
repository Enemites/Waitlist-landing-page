// Run with node scripts/paint-banner-valley.mjs to rebuild both fixed camera backgrounds.
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";

function paintValley(square) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = square ? 1080 : 1920);
  const h = (canvas.height = square ? 1080 : 1008);
  const ctx = canvas.getContext("2d");
  let seed = 7575;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const values = Float32Array.from({ length: 65536 }, random);
  const at = (x, y) => values[(x & 255) + ((y & 255) << 8)];
  const fade = (x) => x * x * (3 - 2 * x);
  const mix = (a, b, t) => a + (b - a) * t;
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const u = fade(x - i),
      v = fade(y - j);
    return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v);
  }

  const sunset = w * 0.625;
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.25);
  sky.addColorStop(0, "#ba8373");
  sky.addColorStop(0.46, "#ffc782");
  sky.addColorStop(1, "#e69a59");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  function glow(x, y, radius, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "#ffb65600");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  glow(sunset, 84, w * 0.46, "#fff0ac");
  function pine(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    for (let i = 1; i <= 7; i++) {
      const spread = size * (0.035 + 0.023 * i);
      const base = y - size * (1 - i * 0.14);
      ctx.lineTo(x + spread, base);
      ctx.lineTo(x, base - spread * 0.56);
      ctx.lineTo(x - spread, base);
      ctx.lineTo(x, base - spread);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Displaced ridgelines leave a saddle around the setting sun.
  const ridges = ["#cd8966", "#a86751", "#77504a", "#4f4140", "#323437", "#282e2a"];
  ridges.forEach((color, layer) => {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const offset = x / w;
      const shoulder = Math.min(1, Math.abs(offset - 0.625) * 2.6);
      const ridge =
        82 * noise(offset * 6, layer) +
        37 * noise(offset * 19, layer) +
        15 * noise(offset * 55, layer) +
        6 * noise(offset * 140, layer);
      const y = h * (0.109 + layer * 0.028) - shoulder * (125 - layer * 12) - (ridge - 67) * (0.5 + shoulder);
      ctx.fillRect(x, y, 1, h * 0.32);
      if (layer >= 2 && random() < 0.36) pine(x, y + 4, (layer - 1) * (2 + random() ** 2 * 7));
    }
    glow(sunset, 98 + layer * 20, w * 0.34, "#ffce8488");
  });
  // Warm light cuts through the distant haze.
  glow(sunset, 82, 160, "#fff3b4cb");
  glow(sunset, 73, 128, "#fff3b4cb");
  ctx.fillStyle = "#fffae3";
  ctx.beginPath();
  ctx.arc(sunset, 73, 28, 0, Math.PI * 2);
  ctx.fill();
  glow(sunset, 73, 90, "#fffdd9da");
  glow(sunset, 128, w * 0.32, "#ffa14830");

  // Paint the plain in perspective. Broad washes from the same noise field
  // determine the colour and the height of the blade clusters below.
  const horizon = Math.floor(h * 0.187);
  const pixels = ctx.getImageData(0, horizon, w, h - horizon);
  const density = new Float32Array(w * (h - horizon));
  const data = pixels.data;
  for (let row = 0; row < h - horizon; row++) {
    const t = row / (h - horizon);
    const depth = 1 / (0.36 + t);
    for (let x = 0; x < w; x++) {
      const i = row * w + x;
      const u = x / w;
      const a = (u - 0.5) * depth * 13,
        b = depth * 13;
      const roll = noise(a * 0.6, b * 0.9);
      const path = noise(a * 2, b * 2.9);
      const sod = noise(a * 7, b * 9);
      const grain = random() - 0.5;
      const stalks = (density[i] = Math.max(0, Math.min(1, (roll * 0.5 + path * 0.35 + sod * 0.15 - 0.24) * 2)));
      const shaft = Math.exp(-12 * (u - 0.61 + t * 0.27) ** 2) * (1 - t);
      const light = Math.max(
        0.1,
        0.38 +
          roll * 0.51 +
          path * 0.21 +
          sod * 0.15 +
          grain * 0.29 +
          (0.12 + shaft * 0.7) * (1 - t) -
          0.48 * t -
          0.34 * Math.abs(u - 0.5),
      );
      const haze = Math.exp(-9 * t) * (0.37 + shaft * 0.85);
      const dirt = (1 - stalks) * 22;
      const alpha = fade(Math.min(1, Math.max(0, (row + 20 * noise(u * 8, 0) - 11) / 55)));
      data[4 * i] = mix(data[4 * i], (51 + dirt) * light + haze * 136 + shaft * 34, alpha);
      data[4 * i + 1] = mix(data[4 * i + 1], (53 + dirt * 0.5) * light + haze * 80 + shaft * 14, alpha);
      data[4 * i + 2] = mix(data[4 * i + 2], 39 * light + haze * 52 + 5, alpha);
    }
  }
  ctx.putImageData(pixels, 0, horizon);

  // Back-lit seed heads collect in drifts along the flanks of the field.
  for (let i = 0; i < (square ? 50000 : 96000); i++) {
    const x = random() * w;
    const t = random();
    const row = Math.floor(t * (h - horizon));
    const y = row + horizon;
    const patch = density[row * w + Math.floor(x)];
    const fringe = Math.max(0, (Math.abs(x / w - 0.5) - 0.37) * 7, (t - 0.83) * 6);
    const tip = (1.6 + t * 7 + fringe * 18) * (0.33 + random()) * (0.2 + patch);
    if (tip < 0.9) continue;
    const catchLight = random();
    ctx.strokeStyle = catchLight < 0.46 ? "#100f0c77" : catchLight < 0.94 ? "#d8b67150" : "#ffdb8dba";
    ctx.lineWidth = 0.6 + t * 0.74;
    ctx.globalAlpha = Math.min(1, t * 7) * (0.54 + fringe * 0.44);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - tip * (random() * 0.7 + 0.07), y - tip);
    ctx.stroke();
  }
  // Clumps of pale, wind-bent grass at the near edge of the plain.
  for (let i = 0; i < 430; i++) {
    const x = random() * w;
    const y = h * (1.05 - random() ** 2 * (0.09 + 0.56 * ((2 * x) / w - 1) ** 6));
    const size = (8 + random() * 46) * (0.36 + noise(x * 0.016, y * 0.01));
    for (let j = 0; j < 15; j++) {
      const stem = size * (0.34 + random() * 0.74);
      const root = x + random() * size * 0.58;
      const end = root - stem * (0.22 + random() * 0.61);
      ctx.strokeStyle = j % 3 ? "#100f11" : "#ffce83";
      ctx.globalAlpha = 0.12 + random() * 0.47;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(root, y);
      ctx.quadraticCurveTo(root - stem * 0.2, y - stem * 0.75, end, y - stem);
      ctx.stroke();
      if (j % 6 === 0) {
        ctx.strokeStyle = "#ffd68e";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(end, y - stem);
        ctx.lineTo(end - stem * 0.15, y - stem * 1.12);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  // Keep the sun bright enough to read between the mountain silhouettes.
  glow(sunset, 73, 100, "#fff2b977");
  ctx.fillStyle = "#fff6d5";
  ctx.beginPath();
  ctx.arc(sunset, 73, 27, 0, Math.PI * 2);
  ctx.fill();
  const shade = ctx.createRadialGradient(w * 0.51, h * 0.46, h * 0.22, w * 0.51, h * 0.46, w * 0.61);
  shade.addColorStop(0, "#100f1300");
  shade.addColorStop(1, "#090a13a6");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  return canvas.toDataURL("image/webp", 0.91).split(",")[1];
}

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  ["/usr/bin/chromium", "/usr/bin/google-chrome"].find((file) => existsSync(file));
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage();
  for (const mode of ["wide", "square"]) {
    const encoded = await page.evaluate(paintValley, mode === "square");
    await writeFile(
      new URL(`../public/assets/realms/banner-valley-${mode}.webp`, import.meta.url),
      Buffer.from(encoded, "base64"),
    );
  }
} finally {
  await browser.close();
}
