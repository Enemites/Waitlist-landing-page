import type { PlayId } from "../CasualReel";

export type MotionBeat = "arrive" | "signal" | "choose" | "outcome";

export interface MotionRenderOptions {
  beat?: MotionBeat;
  choice?: string | null;
  wide?: boolean;
}

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ============================================================================
 * 1. PAPER DRIFT — Cozy Golden-Hour Coastal Arcade (Studio Ghibli / Alto mood)
 * ============================================================================ */
function drawPaperDrift(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  opts: MotionRenderOptions
) {
  const beat = opts.beat ?? "arrive";
  const choice = opts.choice ?? null;
  const gust = beat === "signal" ? 1.55 : beat === "choose" ? 1.3 : beat === "outcome" ? 1.75 : 1;

  // 1. Sunlit coral-to-buttercream golden hour sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, "#1d3557");
  sky.addColorStop(0.24, "#e06d53");
  sky.addColorStop(0.55, "#f4a261");
  sky.addColorStop(0.84, "#ffd89b");
  sky.addColorStop(1, "#fff1cc");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // 2. Warm setting sun + soft rotating sunbeams
  const sunX = w * 0.56;
  const sunY = h * 0.34;
  const sunR = Math.min(w, h) * 0.16;

  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(t * 0.04);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    const ray = ctx.createLinearGradient(0, 0, 0, Math.max(w, h) * 0.75);
    ray.addColorStop(0, "rgba(255, 245, 214, 0.16)");
    ray.addColorStop(1, "rgba(255, 245, 214, 0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(-sunR * 0.25, 0);
    ctx.lineTo(sunR * 0.25, 0);
    ctx.lineTo(sunR * 1.2, Math.max(w, h) * 0.75);
    ctx.lineTo(-sunR * 1.2, Math.max(w, h) * 0.75);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.6);
  halo.addColorStop(0, "rgba(255, 249, 224, 0.92)");
  halo.addColorStop(0.35, "rgba(255, 214, 140, 0.42)");
  halo.addColorStop(1, "rgba(255, 162, 97, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.6, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#fff9e6";
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.68, 0, TAU);
  ctx.fill();

  // 3. Geometric drifting clouds
  const drawCloud = (cx: number, cy: number, scale: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = `rgba(255, 244, 225, ${alpha})`;
    ctx.beginPath();
    ctx.arc(-44, 6, 26, 0, TAU);
    ctx.arc(-10, -10, 36, 0, TAU);
    ctx.arc(30, -2, 28, 0, TAU);
    ctx.arc(54, 10, 20, 0, TAU);
    roundRectPath(ctx, -64, 4, 134, 26, 13);
    ctx.fill();
    ctx.restore();
  };
  const drift1 = ((t * 14 * gust) % (w + 260)) - 130;
  const drift2 = (((t * 9 * gust) + w * 0.55) % (w + 260)) - 130;
  const drift3 = (((t * 18 * gust) + w * 0.25) % (w + 260)) - 130;
  drawCloud(drift1, h * 0.18, w / 420, 0.84);
  drawCloud(drift2, h * 0.27, (w / 420) * 0.72, 0.65);
  drawCloud(drift3, h * 0.42, (w / 420) * 0.55, 0.48);

  // 4. Distant sunlit harbor sea & gentle glints
  const seaY = h * 0.62;
  const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
  seaGrad.addColorStop(0, "#264653");
  seaGrad.addColorStop(0.5, "#1b3440");
  seaGrad.addColorStop(1, "#0f1e26");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, seaY, w, h - seaY);

  // Shimmering sun path on water
  ctx.fillStyle = "rgba(255, 225, 168, 0.42)";
  for (let i = 0; i < 9; i++) {
    const ry = seaY + 10 + i * (h * 0.022);
    const rw = (w * 0.22 - i * 6) + Math.sin(t * 2.2 + i * 1.4) * 12;
    const rx = sunX - rw / 2 + Math.cos(t * 1.5 + i) * 8;
    roundRectPath(ctx, rx, ry, Math.max(16, rw), 3.2, 2);
    ctx.fill();
  }

  // 5. Layered coastal terracotta town silhouettes + clocktower + bakery chimney
  // Far hill + lighthouse
  ctx.fillStyle = "#5c3042";
  ctx.beginPath();
  ctx.moveTo(0, seaY + 4);
  ctx.quadraticCurveTo(w * 0.24, seaY - h * 0.07, w * 0.48, seaY + 4);
  ctx.lineTo(0, seaY + 4);
  ctx.fill();

  // Mid town roofs (left & right framing)
  const roofBase = h * 0.74;
  ctx.fillStyle = "#412031";
  // Clocktower on right-mid
  const ctX = w * 0.74;
  const ctW = w * 0.13;
  const ctTop = h * 0.48;
  ctx.fillRect(ctX, ctTop, ctW, roofBase - ctTop + h * 0.3);
  ctx.beginPath();
  ctx.moveTo(ctX - 6, ctTop);
  ctx.lineTo(ctX + ctW / 2, ctTop - h * 0.065);
  ctx.lineTo(ctX + ctW + 6, ctTop);
  ctx.closePath();
  ctx.fill();

  // Clock face glowing warm cream
  const clkX = ctX + ctW / 2;
  const clkY = ctTop + ctW * 0.56;
  const clkR = ctW * 0.3;
  ctx.fillStyle = "#fff1cc";
  ctx.beginPath();
  ctx.arc(clkX, clkY, clkR, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#412031";
  ctx.lineWidth = Math.max(1.5, w * 0.004);
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + Math.cos(t * 0.4 - 1.2) * clkR * 0.65, clkY + Math.sin(t * 0.4 - 1.2) * clkR * 0.65);
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + Math.cos(t * 0.05) * clkR * 0.45, clkY + Math.sin(t * 0.05) * clkR * 0.45);
  ctx.stroke();

  // Left bakery building + warm chimney steam
  ctx.fillStyle = "#2b1624";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.64);
  ctx.lineTo(w * 0.26, h * 0.57);
  ctx.lineTo(w * 0.42, h * 0.66);
  ctx.lineTo(w * 0.42, h);
  ctx.closePath();
  ctx.fill();

  // Chimney
  const chimX = w * 0.24;
  const chimY = h * 0.55;
  ctx.fillRect(chimX, chimY, w * 0.055, h * 0.08);
  // Rising warm bakery steam puffs
  for (let i = 0; i < 6; i++) {
    const p = (t * 0.45 * gust + i / 6) % 1;
    const sx = chimX + w * 0.028 + Math.sin(p * 5 + i) * 14 + p * 38;
    const sy = chimY - p * h * 0.2;
    const sr = lerp(w * 0.014, w * 0.048, p);
    ctx.fillStyle = `rgba(255, 246, 224, ${(1 - p) * 0.55})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.fill();
  }

  // Warm lit bakery windows
  ctx.fillStyle = "#ffd166";
  roundRectPath(ctx, w * 0.1, h * 0.67, w * 0.07, h * 0.055, 5);
  ctx.fill();
  roundRectPath(ctx, w * 0.22, h * 0.67, w * 0.07, h * 0.055, 5);
  ctx.fill();

  // Foreground dark roof silhouette for crisp text contrast at bottom
  const fgGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  fgGrad.addColorStop(0, "#1c1221");
  fgGrad.addColorStop(1, "#0d0912");
  ctx.fillStyle = fgGrad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.77);
  ctx.lineTo(w * 0.34, h * 0.72);
  ctx.lineTo(w * 0.64, h * 0.79);
  ctx.lineTo(w, h * 0.71);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // 6. Kinetic wind ribbons flowing across the sky
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const baseY = h * (0.24 + i * 0.11);
    const phase = t * (1.2 + i * 0.22) * gust + i * 2.1;
    const grad = ctx.createLinearGradient(0, baseY, w, baseY);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, `rgba(255, 249, 232, ${0.26 + (i % 2) * 0.14})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.5, w * 0.005);
    ctx.beginPath();
    for (let x = 0; x <= w; x += w / 28) {
      const nx = x / w;
      const y = baseY + Math.sin(nx * 5.2 - phase) * (h * 0.024) - nx * h * 0.04;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 7. Hero Origami Paper Plane + dashed motion trail
  const planeProgress = beat === "outcome" && choice === "jump" ? 0.18 : beat === "outcome" && choice === "zip" ? 0.68 : 0.46;
  const px = w * planeProgress + Math.sin(t * 1.4 * gust) * w * 0.07;
  const py = h * (beat === "outcome" && choice === "jump" ? 0.26 : 0.38) + Math.cos(t * 1.8 * gust) * h * 0.032;
  const bank = Math.sin(t * 1.8 * gust) * 0.16 - 0.14;

  // Dashed motion trail behind paper plane
  ctx.save();
  ctx.strokeStyle = "rgba(255, 250, 235, 0.72)";
  ctx.lineWidth = Math.max(2, w * 0.0055);
  ctx.setLineDash([8, 9]);
  ctx.lineDashOffset = -t * 48 * gust;
  ctx.beginPath();
  ctx.moveTo(px - w * 0.38, py + h * 0.11 + Math.sin(t * 1.2) * 14);
  ctx.quadraticCurveTo(px - w * 0.16, py + h * 0.09, px - w * 0.03, py + 4);
  ctx.stroke();
  ctx.restore();

  // Paper plane geometry (multi-faceted sunlit origami)
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(bank);
  const ps = w * 0.145;
  // Soft drop glow
  ctx.shadowColor = "rgba(65, 32, 49, 0.32)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 10;
  // Top lit wing
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(ps * 0.68, 0);
  ctx.lineTo(-ps * 0.52, -ps * 0.34);
  ctx.lineTo(-ps * 0.24, 0.03 * ps);
  ctx.closePath();
  ctx.fill();
  // Shaded center crease
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#e6d8c3";
  ctx.beginPath();
  ctx.moveTo(ps * 0.68, 0);
  ctx.lineTo(-ps * 0.24, 0.03 * ps);
  ctx.lineTo(-ps * 0.34, ps * 0.26);
  ctx.closePath();
  ctx.fill();
  // Lower warm reflected wing
  ctx.fillStyle = "#ffeed6";
  ctx.beginPath();
  ctx.moveTo(ps * 0.68, 0);
  ctx.lineTo(-ps * 0.34, ps * 0.26);
  ctx.lineTo(-ps * 0.52, ps * 0.18);
  ctx.closePath();
  ctx.fill();
  // Tiny crimson wax seal on wing
  ctx.fillStyle = "#e63946";
  ctx.beginPath();
  ctx.arc(ps * 0.04, -ps * 0.08, ps * 0.065, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 8. Minimal stylized coastal gull gliding in upper right (more prominent on signal)
  const gx = w * 0.78 + Math.cos(t * 1.1 * gust) * w * 0.05;
  const gy = h * 0.26 + Math.sin(t * 1.7 * gust) * h * 0.025;
  const wingFlap = Math.sin(t * 4.2 * gust) * 7;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.strokeStyle = "#fff9ec";
  ctx.lineWidth = Math.max(2.4, w * 0.007);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, wingFlap);
  ctx.quadraticCurveTo(-8, -10 - wingFlap * 0.4, 0, 0);
  ctx.quadraticCurveTo(8, -10 - wingFlap * 0.4, 20, wingFlap);
  ctx.stroke();
  ctx.restore();
}

/* ============================================================================
 * 2. LAST TRAIN 00:04 — Stylish Rainy Midnight Metro Mystery (Swiss Noir / Shinkai)
 * ============================================================================ */
function drawLastTrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  opts: MotionRenderOptions
) {
  const beat = opts.beat ?? "arrive";
  const choice = opts.choice ?? null;
  const wide = opts.wide ?? false;
  // In wide hero mode, place the glowing open train doorway & 00:04 sign around 69% horizontally
  // so it centers cleanly inside the clipped hero phone card (--focus-x: 70%) AND leaves
  // dark atmospheric space on the left for the scroll-arrival typography!
  const focalX = wide ? w * 0.68 : w * 0.5;
  const unit = Math.min(w, h);

  // 1. Deep midnight indigo station atmosphere
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#060913");
  bg.addColorStop(0.45, "#0e1629");
  bg.addColorStop(0.72, "#131f38");
  bg.addColorStop(1, "#060810");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. Architectural tunnel ceiling ribs & recessed cool fluorescent strips
  const ceilingY = h * 0.14;
  ctx.strokeStyle = "rgba(148, 179, 255, 0.08)";
  ctx.lineWidth = 2;
  for (let i = -3; i <= 5; i++) {
    const px = focalX + i * unit * 0.28;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h * 0.68);
    ctx.stroke();
  }

  // Overhead light strips with subtle realistic pulse
  const flicker = beat === "signal" ? (Math.sin(t * 24) > 0.7 ? 0.55 : 1) : 0.94 + Math.sin(t * 2.1) * 0.06;
  const lightPositions = wide ? [0.22, 0.46, 0.68, 0.88] : [0.2, 0.5, 0.8];
  for (const lp of lightPositions) {
    const lx = w * lp;
    const lw = unit * 0.16;
    // Downward volumetric light cone
    const cone = ctx.createLinearGradient(lx, ceilingY, lx, h * 0.68);
    cone.addColorStop(0, `rgba(186, 214, 255, ${0.15 * flicker})`);
    cone.addColorStop(1, "rgba(186, 214, 255, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - lw * 0.5, ceilingY);
    ctx.lineTo(lx + lw * 0.5, ceilingY);
    ctx.lineTo(lx + lw * 1.4, h * 0.68);
    ctx.lineTo(lx - lw * 1.4, h * 0.68);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = `rgba(232, 244, 255, ${0.9 * flicker})`;
    roundRectPath(ctx, lx - lw / 2, ceilingY - 3, lw, 5, 3);
    ctx.fill();
  }

  // 3. Sleek Swiss-transit split-flap departure sign ("00:04") above focal point
  const signW = unit * (wide ? 0.24 : 0.3);
  const signH = unit * (wide ? 0.075 : 0.095);
  const signX = focalX - signW / 2;
  const signY = wide ? h * 0.31 : h * 0.21;
  // Hanging rods
  ctx.strokeStyle = "#2b3854";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(signX + signW * 0.2, 0);
  ctx.lineTo(signX + signW * 0.2, signY);
  ctx.moveTo(signX + signW * 0.8, 0);
  ctx.lineTo(signX + signW * 0.8, signY);
  ctx.stroke();

  ctx.fillStyle = "#0b101d";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, signX, signY, signW, signH, 8);
  ctx.fill();
  ctx.stroke();

  // Pulsing signal dot (mint on arrive, vermilion on signal/choose)
  const dotPulse = 0.6 + Math.sin(t * (beat === "choose" ? 8 : 3)) * 0.4;
  const dotColor = beat === "arrive" ? `rgba(52, 211, 153, ${dotPulse})` : `rgba(244, 63, 94, ${dotPulse})`;
  ctx.fillStyle = dotColor;
  ctx.beginPath();
  ctx.arc(signX + signH * 0.48, signY + signH / 2, signH * 0.15, 0, TAU);
  ctx.fill();

  // Crisp glowing "00:04" typography on the departure board
  ctx.fillStyle = "#f8fafc";
  ctx.font = `700 ${Math.round(signH * 0.5)}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const colonVisible = Math.floor(t * 2) % 2 === 0;
  ctx.fillText(colonVisible ? "00:04" : "00 04", signX + signH * 0.85, signY + signH * 0.53);

  // 4. The Midnight Metro Carriage
  const trainTop = wide ? h * 0.41 : h * 0.35;
  const trainH = wide ? h * 0.31 : h * 0.34;
  const trainShift = beat === "outcome" && choice === "descend" ? -((t * 140) % (w * 0.5)) : 0;

  ctx.save();
  ctx.translate(trainShift, 0);

  // Train body
  const bodyGrad = ctx.createLinearGradient(0, trainTop, 0, trainTop + trainH);
  bodyGrad.addColorStop(0, "#23304a");
  bodyGrad.addColorStop(0.16, "#172033");
  bodyGrad.addColorStop(1, "#0d1322");
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(-w * 0.5, trainTop, w * 2, trainH);

  // Signature mint-and-vermilion transit stripe along carriage
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-w * 0.5, trainTop + trainH * 0.72, w * 2, 4);
  ctx.fillStyle = "#f43f5e";
  ctx.fillRect(-w * 0.5, trainTop + trainH * 0.76, w * 2, 2.5);

  // Side illuminated train windows (warm sodium amber)
  const doorW = unit * 0.25;
  const doorX = focalX - doorW / 2;
  const winW = unit * 0.22;
  const winH = trainH * 0.42;
  const winY = trainTop + trainH * 0.16;

  const drawWindow = (wx: number) => {
    const wg = ctx.createLinearGradient(wx, winY, wx, winY + winH);
    wg.addColorStop(0, "#ffe4a0");
    wg.addColorStop(0.55, "#ffb347");
    wg.addColorStop(1, "#d97724");
    ctx.fillStyle = wg;
    roundRectPath(ctx, wx, winY, winW, winH, 10);
    ctx.fill();

    // Swinging metro hand-straps inside window
    ctx.strokeStyle = "rgba(45, 24, 12, 0.55)";
    ctx.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      const sx = wx + winW * (0.24 + s * 0.26);
      const sway = Math.sin(t * 1.8 + s * 0.9) * 3.5;
      ctx.beginPath();
      ctx.moveTo(sx, winY);
      ctx.lineTo(sx + sway, winY + winH * 0.34);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx + sway, winY + winH * 0.4, 4.5, 0, TAU);
      ctx.stroke();
    }
  };

  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const wx = focalX + k * (doorW + winW * 0.28) - winW / 2;
    drawWindow(wx);
  }

  // 5. Center Open Glowing Train Doorway (Warm Amber Portal!)
  const openAmt = beat === "choose" ? 0.82 + Math.sin(t * 6) * 0.04 : 1;
  const doorwayGrad = ctx.createLinearGradient(focalX, trainTop, focalX, trainTop + trainH);
  doorwayGrad.addColorStop(0, "#fff4d2");
  doorwayGrad.addColorStop(0.5, "#ffbd59");
  doorwayGrad.addColorStop(1, "#e67e22");
  ctx.fillStyle = doorwayGrad;
  roundRectPath(ctx, doorX, trainTop + trainH * 0.08, doorW, trainH * 0.92, 8);
  ctx.fill();

  // Sliding door panels partially framing edges
  const leafW = doorW * (1 - openAmt) * 0.5 + doorW * 0.08;
  ctx.fillStyle = "#162035";
  ctx.fillRect(doorX, trainTop + trainH * 0.08, leafW, trainH * 0.92);
  ctx.fillRect(doorX + doorW - leafW, trainTop + trainH * 0.08, leafW, trainH * 0.92);

  // Red blinking door chime indicator light above door
  const blink = beat === "choose" ? (Math.sin(t * 10) > 0 ? 1 : 0.2) : 0.7;
  ctx.fillStyle = `rgba(244, 63, 94, ${blink})`;
  ctx.shadowColor = "#f43f5e";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(focalX, trainTop + trainH * 0.04, 4.5, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Stylish silhouetted passenger with iconic BUTTER-YELLOW UMBRELLA in the glowing doorway!
  const figX = focalX + Math.sin(t * 0.7) * 3;
  const figFootY = trainTop + trainH * 0.98;
  const figH = trainH * 0.66;
  ctx.fillStyle = "#0b101d";
  // Coat silhouette
  ctx.beginPath();
  ctx.moveTo(figX - figH * 0.14, figFootY);
  ctx.lineTo(figX - figH * 0.11, figFootY - figH * 0.68);
  ctx.quadraticCurveTo(figX, figFootY - figH * 0.78, figX + figH * 0.11, figFootY - figH * 0.68);
  ctx.lineTo(figX + figH * 0.15, figFootY);
  ctx.closePath();
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.arc(figX, figFootY - figH * 0.84, figH * 0.095, 0, TAU);
  ctx.fill();

  // Iconic bright yellow umbrella held tilted beside them
  const umbX = figX + figH * 0.2;
  const umbY = figFootY - figH * 0.92;
  ctx.strokeStyle = "#0b101d";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(umbX, umbY);
  ctx.lineTo(umbX - figH * 0.08, figFootY - figH * 0.42);
  ctx.stroke();

  ctx.fillStyle = "#ffd43b";
  ctx.beginPath();
  ctx.arc(umbX, umbY + figH * 0.04, figH * 0.25, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // 6. Wet Reflective Platform + Spilling Amber Light Cone
  const platY = trainTop + trainH;
  const platGrad = ctx.createLinearGradient(0, platY, 0, h);
  platGrad.addColorStop(0, "#11192b");
  platGrad.addColorStop(0.55, "#0a0f1c");
  platGrad.addColorStop(1, "#05070e");
  ctx.fillStyle = platGrad;
  ctx.fillRect(0, platY, w, h - platY);

  // Tactile yellow platform safety edge
  ctx.fillStyle = "rgba(250, 204, 21, 0.75)";
  ctx.fillRect(0, platY + 2, w, 4);

  // Warm amber doorway reflection spilling onto wet tiles
  const spill = ctx.createLinearGradient(focalX, platY, focalX, h);
  spill.addColorStop(0, "rgba(255, 190, 92, 0.46)");
  spill.addColorStop(0.45, "rgba(255, 152, 62, 0.16)");
  spill.addColorStop(1, "rgba(255, 140, 50, 0)");
  ctx.fillStyle = spill;
  ctx.beginPath();
  ctx.moveTo(focalX - doorW * 0.45, platY);
  ctx.lineTo(focalX + doorW * 0.45, platY);
  ctx.lineTo(focalX + doorW * 1.35, h);
  ctx.lineTo(focalX - doorW * 1.35, h);
  ctx.closePath();
  ctx.fill();

  // Subtle horizontal wet tile shimmer lines
  ctx.strokeStyle = "rgba(255, 224, 166, 0.12)";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const ry = platY + 14 + i * ((h - platY) / 9);
    const rw = doorW * (0.65 + i * 0.14) + Math.sin(t * 2.5 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(focalX - rw / 2, ry);
    ctx.lineTo(focalX + rw / 2, ry);
    ctx.stroke();
  }

  // 7. Kinetic diagonal rain streaks across the station
  ctx.save();
  ctx.strokeStyle = "rgba(186, 220, 255, 0.24)";
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  const drops = wide ? 56 : 36;
  for (let i = 0; i < drops; i++) {
    const seed = (i * 97.31) % 1;
    const speed = 280 + (i % 5) * 65;
    const rx = ((seed * w + t * 55) % (w + 80)) - 40;
    const ry = (((i * 61.7) + t * speed) % (h + 60)) - 30;
    const len = 14 + (i % 4) * 7;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - len * 0.22, ry + len);
    ctx.stroke();
  }
  ctx.restore();
}

/* ============================================================================
 * 3. KITCHEN CHAOS — Pop-Art Vivid Diner Meltdown (Kurzgesagt / Overcooked)
 * ============================================================================ */
function drawKitchenChaos(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  opts: MotionRenderOptions
) {
  const beat = opts.beat ?? "arrive";
  const intensity = beat === "signal" ? 1.45 : beat === "choose" ? 1.75 : beat === "outcome" ? 1.3 : 1;

  // 1. Rich stylized diner teal-emerald tiled backdrop (high contrast for pop colors & white text)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#0f2e32");
  bg.addColorStop(0.55, "#154449");
  bg.addColorStop(1, "#0b1a1d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric diner tile grid
  const tile = Math.max(26, w * 0.095);
  ctx.strokeStyle = "rgba(153, 246, 228, 0.08)";
  ctx.lineWidth = 1.2;
  for (let x = 0; x < w; x += tile) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h * 0.72);
    ctx.stroke();
  }
  for (let y = 0; y < h * 0.72; y += tile) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // 2. Overhead stainless ticket rail with swinging cream order slips
  const railY = h * 0.17;
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(0, railY, w, 6);
  for (let i = 0; i < 4; i++) {
    const tx = w * (0.16 + i * 0.2);
    const swing = Math.sin(t * (2.2 * intensity) + i * 1.3) * (0.06 * intensity);
    ctx.save();
    ctx.translate(tx, railY + 5);
    ctx.rotate(swing);
    ctx.fillStyle = i === 1 ? "#fef08a" : "#fffbeb";
    roundRectPath(ctx, -w * 0.065, 0, w * 0.13, h * 0.09, 4);
    ctx.fill();
    // Stylized order lines on slip
    ctx.fillStyle = i === 1 ? "#ef4444" : "#94a3b8";
    ctx.fillRect(-w * 0.042, h * 0.022, w * 0.084, 3.5);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-w * 0.042, h * 0.042, w * 0.062, 3);
    ctx.fillRect(-w * 0.042, h * 0.06, w * 0.072, 3);
    ctx.restore();
  }

  // 3. Oversized Pop-Art Analog Kitchen Timer (upper right)
  const tmX = w * 0.8;
  const tmY = h * 0.31;
  const tmR = w * 0.11;
  const urgent = beat === "signal" || beat === "choose";
  // Outer cherry-red bezel
  ctx.fillStyle = urgent ? "#ff2e4c" : "#f43f5e";
  ctx.beginPath();
  ctx.arc(tmX, tmY, tmR * 1.15, 0, TAU);
  ctx.fill();
  // Cream face
  ctx.fillStyle = "#fffbeb";
  ctx.beginPath();
  ctx.arc(tmX, tmY, tmR * 0.92, 0, TAU);
  ctx.fill();
  // Sweeping red pie wedge (countdown!)
  const sweep = ((t * 0.55 * intensity) % 1) * TAU;
  ctx.fillStyle = "rgba(244, 63, 94, 0.28)";
  ctx.beginPath();
  ctx.moveTo(tmX, tmY);
  ctx.arc(tmX, tmY, tmR * 0.82, -Math.PI / 2, -Math.PI / 2 + sweep);
  ctx.closePath();
  ctx.fill();
  // Hand
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tmX, tmY);
  ctx.lineTo(tmX + Math.cos(-Math.PI / 2 + sweep) * tmR * 0.72, tmY + Math.sin(-Math.PI / 2 + sweep) * tmR * 0.72);
  ctx.stroke();

  // 4. Rising playful geometric steam puffs behind the pot
  const potX = w * 0.5;
  const potY = h * 0.58;
  for (let i = 0; i < 7; i++) {
    const p = (t * 0.52 * intensity + i / 7) % 1;
    const sx = potX + Math.sin(p * 6 + i * 1.7) * (w * 0.12);
    const sy = potY - h * 0.06 - p * h * 0.32;
    const sr = lerp(w * 0.03, w * 0.085, p);
    ctx.fillStyle = `rgba(255, 251, 235, ${(1 - p) * 0.36})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.fill();
  }

  // 5. Stylized Kurzgesagt-style roaring flames rising from the stockpot!
  const drawFlame = (cx: number, cy: number, fw: number, fh: number, color: string, phase: number) => {
    const sway = Math.sin(t * 7.5 * intensity + phase) * (fw * 0.14);
    const stretch = 1 + Math.cos(t * 9.2 * intensity + phase) * 0.08;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - fw * 0.5, cy);
    ctx.bezierCurveTo(
      cx - fw * 0.58,
      cy - fh * 0.45 * stretch,
      cx - fw * 0.18 + sway,
      cy - fh * 0.78 * stretch,
      cx + sway,
      cy - fh * stretch
    );
    ctx.bezierCurveTo(
      cx + fw * 0.22 + sway,
      cy - fh * 0.74 * stretch,
      cx + fw * 0.58,
      cy - fh * 0.42 * stretch,
      cx + fw * 0.5,
      cy
    );
    ctx.closePath();
    ctx.fill();
  };

  // Warm tangerine glow behind flames
  const flameGlow = ctx.createRadialGradient(potX, potY - h * 0.08, 10, potX, potY - h * 0.08, w * 0.45);
  flameGlow.addColorStop(0, "rgba(255, 138, 43, 0.52)");
  flameGlow.addColorStop(0.55, "rgba(255, 90, 54, 0.18)");
  flameGlow.addColorStop(1, "rgba(255, 90, 54, 0)");
  ctx.fillStyle = flameGlow;
  ctx.beginPath();
  ctx.arc(potX, potY - h * 0.08, w * 0.45, 0, TAU);
  ctx.fill();

  const fScale = beat === "choose" ? 1.24 : beat === "signal" ? 1.12 : 1;
  drawFlame(potX - w * 0.11, potY - h * 0.03, w * 0.2, h * 0.19 * fScale, "#ff5a36", 0.5);
  drawFlame(potX + w * 0.11, potY - h * 0.03, w * 0.19, h * 0.18 * fScale, "#ff5a36", 2.1);
  drawFlame(potX, potY - h * 0.02, w * 0.28, h * 0.26 * fScale, "#ff7b29", 0);
  drawFlame(potX, potY - h * 0.02, w * 0.18, h * 0.19 * fScale, "#ffb703", 1.2);
  drawFlame(potX, potY - h * 0.02, w * 0.1, h * 0.12 * fScale, "#fff3b0", 2.7);

  // 6. Gleaming Copper Stockpot + Bouncing Lid!
  const potW = w * 0.46;
  const potH = h * 0.15;
  // Side handles
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = Math.max(4, w * 0.014);
  ctx.beginPath();
  ctx.arc(potX - potW * 0.5, potY + potH * 0.34, potH * 0.18, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(potX + potW * 0.5, potY + potH * 0.34, potH * 0.18, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Copper pot body
  const copper = ctx.createLinearGradient(potX - potW / 2, potY, potX + potW / 2, potY);
  copper.addColorStop(0, "#9a3412");
  copper.addColorStop(0.28, "#ea580c");
  copper.addColorStop(0.5, "#fdba74");
  copper.addColorStop(0.75, "#c2410c");
  copper.addColorStop(1, "#7c2d12");
  ctx.fillStyle = copper;
  roundRectPath(ctx, potX - potW / 2, potY, potW, potH, 16);
  ctx.fill();

  // Rim highlight
  ctx.fillStyle = "#fed7aa";
  roundRectPath(ctx, potX - potW * 0.53, potY - 6, potW * 1.06, 11, 5);
  ctx.fill();

  // Bouncing rattling pot lid floating slightly above the flames
  const lidBounce = Math.abs(Math.sin(t * 8.5 * intensity)) * 12;
  const lidTilt = Math.sin(t * 7.2 * intensity) * 0.14 - 0.12;
  ctx.save();
  ctx.translate(potX + w * 0.04, potY - h * 0.055 - lidBounce);
  ctx.rotate(lidTilt);
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.ellipse(0, 0, potW * 0.44, 10, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(0, -10, 7, 0, TAU);
  ctx.fill();
  ctx.restore();

  // 7. Sizzling golden spark stars & herbs popping around the pot
  for (let i = 0; i < 10; i++) {
    const p = (t * 0.85 * intensity + i * 0.17) % 1;
    const angle = -Math.PI * 0.88 + (i / 9) * Math.PI * 0.76;
    const dist = p * w * 0.34;
    const sx = potX + Math.cos(angle) * dist;
    const sy = potY - h * 0.04 + Math.sin(angle) * dist - p * p * 18;
    const r = (1 - p) * (i % 2 === 0 ? 5.5 : 3.5);
    ctx.fillStyle = i % 3 === 0 ? "#4ade80" : i % 2 === 0 ? "#fde047" : "#fb923c";
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, r), 0, TAU);
    ctx.fill();
  }

  // 8. Dark espresso diner counter foreground (for crisp white card caption contrast)
  const counterY = potY + potH - 4;
  const counterGrad = ctx.createLinearGradient(0, counterY, 0, h);
  counterGrad.addColorStop(0, "#1c1917");
  counterGrad.addColorStop(0.18, "#14110f");
  counterGrad.addColorStop(1, "#090807");
  ctx.fillStyle = counterGrad;
  ctx.fillRect(0, counterY, w, h - counterY);
  // Subtle warm brass counter edge
  ctx.fillStyle = "rgba(251, 191, 36, 0.35)";
  ctx.fillRect(0, counterY, w, 2.5);
}

/* ============================================================================
 * Unified dispatcher
 * ============================================================================ */
export function renderMotionWorld(
  ctx: CanvasRenderingContext2D,
  world: PlayId,
  w: number,
  h: number,
  t: number,
  opts: MotionRenderOptions = {}
) {
  ctx.save();
  if (world === "rooftop") {
    drawPaperDrift(ctx, w, h, t, opts);
  } else if (world === "archive") {
    drawLastTrain(ctx, w, h, t, opts);
  } else {
    drawKitchenChaos(ctx, w, h, t, opts);
  }
  ctx.restore();
}
