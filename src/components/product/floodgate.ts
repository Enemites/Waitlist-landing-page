// The street grid, waterworks and team positions all share the same ground plane.
export const project = (u: number, v: number, z = 0) => [380 + u - v, 214 + (u + v) * 0.52 - z] as const;

type Point = readonly [number, number];
export function drawFloodgate(ctx: CanvasRenderingContext2D) {
  let seed = 83;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (colors: string[]) => colors[Math.floor(random() * colors.length)];
  const p = project;

  function path(points: Point[], stroke: string, width = 1, fill?: string) {
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function glow([x, y]: Point, radius: number, color: string) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color.slice(0, 7) + "00");
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function slab(u: number, v: number, w: number, d: number, z: number, color: string, edge = "#88796a77") {
    path([p(u, v, z), p(u + w, v, z), p(u + w, v + d, z), p(u, v + d, z)], edge, 0.7, color);
  }

  function block(u: number, v: number, w: number, d: number, h: number, top: string, base = 0) {
    const z = base + h;
    const a = p(u, v + d, z),
      b = p(u + w, v + d, z),
      c = p(u + w, v, z);
    const foot = p(u + w, v + d, base);
    path([a, b, foot, p(u, v + d, base)], "#665748", 0.55, "#272322");
    path([b, c, p(u + w, v, base), foot], "#595247", 0.55, "#141618");
    slab(u, v, w, d, z, top);
    path([a, b, c], "#dbbb8d70", 0.8);
  }

  function light(point: Point, radius = 13) {
    glow(point, radius, "#ff8d2966");
    glow(point, 4, "#ffad37bd");
    ctx.fillStyle = "#ffdc92";
    ctx.fillRect(point[0] - 1, point[1] - 1, 2, 2);
  }

  // Low rooftops, mechanical floors and rows of lit windows.
  function building(u: number, v: number, w: number, d: number, h: number) {
    slab(u - 4, v + 2, w + 6, d + 5, 0, "#00000088", "#0000");
    block(u, v, w, d, h, pick(["#534a3e", "#3e3933", "#383332", "#484139", "#303033"]));
    slab(u + 2, v + 2, w - 4, d - 4, h, "#12161945");
    for (let i = 0; i < 3; i++) {
      block(u + 4 + random() * (w - 14), v + 4 + random() * (d - 14), 6, 5, 2 + random() * 4, "#5c5143", h);
    }
    for (let z = 5; z < h - 2; z += 5) {
      for (let k = 3; k < w - 1; k += 4) {
        path([p(u + k, v + d, z), p(u + k + 2, v + d, z)], random() < 0.12 ? "#edb569" : "#100f11", 1.8);
      }
      for (let k = 3; k < d - 1; k += 4) {
        path([p(u + w, v + k, z), p(u + w, v + k + 2, z)], random() < 0.08 ? "#ecad61" : "#38332d", 1.5);
      }
    }
  }

  function station(u: number, v: number) {
    slab(u - 31, v - 31, 62, 62, 0, "#39312a", "#e3ab6e");
    for (const offset of [-15, 15]) {
      const [x, y] = p(u - 6, v + offset);
      const steel = ctx.createLinearGradient(x - 16, y, x + 16, y);
      ["#332c23", "#896f50", "#443c33", "#191718"].forEach((c, i) => steel.addColorStop(i / 3, c));
      ctx.fillStyle = steel;
      ctx.fillRect(x - 16, y - 24, 32, 24);
      for (let i = 0; i <= 24; i += 6) {
        ctx.beginPath();
        ctx.ellipse(x, y - i, 16, 8, 0, 0, i === 24 ? 2 * Math.PI : Math.PI);
        ctx.fillStyle = i === 24 ? "#635442" : steel;
        ctx.fill();
        ctx.strokeStyle = "#be986184";
        ctx.stroke();
      }
      path(
        [
          [x - 10, y - 24],
          [x + 10, y - 24],
        ],
        "#281f1c",
        3,
      );
    }
    block(u + 13, v - 28, 14, 56, 10, "#6b573f");
    light(p(u + 25, v - 25, 11));
  }

  // Lay out both banks from back to front. Leave the central avenue open.
  ctx.save();
  ctx.scale(ctx.canvas.width / 760, ctx.canvas.height / 440);
  ctx.fillStyle = "#19191a";
  ctx.fillRect(0, 0, 760, 440);
  ctx.lineJoin = "round";
  for (const side of [-1, 1]) {
    const quay = side * 88;
    block(side < 0 ? -520 : 88, -510, 432, 1020, 14, "#292724", -14);
    for (let v = -460; v < 460; v += 20) {
      path([p(quay, v), p(quay, v, -14)], "#191a1a", 1.5);
      if (v % 60 === 0) light(p(quay, v));
    }
    for (let i = 0; i < 6; i++) {
      const u = side * (95 + 80 * i);
      path([p(u, -430), p(u, 430)], "#121316", 10);
      path([p(u, -430), p(u, 430)], "#b69b7159", 0.8);
    }
    for (let v = -360; v <= 360; v += 80) {
      path([p(quay, v), p(side * 520, v)], "#171618", 14);
      path([p(quay, v - 6), p(side * 520, v - 6)], "#695945", 0.8);
      for (let i = 110; i < 500; i += 19) path([p(side * i, v), p(side * (i + 8), v)], "#ac855655");
    }
    for (let i = 0; i < 6; i++) {
      const u = side < 0 ? -167 - 80 * (5 - i) : 103 + 80 * i;
      for (let v = -392; v < 392; v += 80) {
        const [x, y] = p(u, v);
        if (x < -80 || x > 840 || y < -80 || y > 500) continue;
        if (Math.abs(u + 32) === 135 && v === 88) {
          station(u + 32, v + 32);
          continue;
        }
        const height = Math.abs(u + 32) > 210 && v !== 8 ? 78 : 27;
        for (const a of [0, 32]) {
          const depth = random() < 0.4 ? 58 : 26;
          for (let b = 0; b < 60; b += depth + 6) {
            building(u + a, v + b, 23 + random() * 6, depth, 7 + Math.floor(random() * height));
          }
        }
        light(p(u - 4, v - 4));
      }
    }
  }

  // Water, broken reflections along the embankments and the far rail crossing.
  slab(-88, -510, 176, 1020, -14, "#10242c");
  glow(p(0, 0), 230, "#30616a88");
  for (let i = 0; i < 4000; i++) {
    const u = random() * 174 - 87,
      v = random() * 720 - 360;
    const color = Math.abs(u) > 69 ? "#f6b45456" : pick(["#a6d5d828", "#070c1199", "#83afbd24"]);
    path([p(u, v, -14), p(u, v + random() * 11, -14)], color, 0.4 + random());
  }
  block(-91, -208, 182, 13, 5, "#46403b", -5);
  for (let j = -65; j <= 65; j += 65) block(j, -207, 5, 15, 10, "#544339", -15);

  // Five floodgate bays, each with a sluice, a lit gantry and a downstream wake.
  for (let i = 0; i < 5; i++) {
    const u = -85 + i * 34;
    block(u, 115, 34, 10, 22, "#706453", -13);
    for (let k = 0; k < 65; k++) {
      const a = u + random() * 28 + 3,
        v = 126 + random() ** 2 * 60;
      path([p(a, v, -14), p(a, v + random() * 14, -14)], "#9ed9e545", 1 + random());
    }
    for (let j = 4; j < 33; j += 5) path([p(u + j, 125, 6), p(u + j, 125, -10)], "#0d1114", 2);
  }
  for (let u = -85; u <= 85; u += 34) {
    block(u - 4, 108, 8, 24, 32, "#928069", -14);
    block(u - 5, 107, 10, 26, 2, "#ab916b", 18);
    light(p(u, 131, 20), 20);
  }

  // Steel bridge with lower chords, cross bracing and lights on both railings.
  for (const u of [-62, 62]) block(u - 4, -15, 8, 30, 12, "#635c54", -14);
  block(-92, -12, 184, 24, 5, "#433b30", -5);
  path([p(-92, 0), p(92, 0)], "#e9c995", 1);
  for (const v of [-12, 12]) {
    for (let i = 0; i < 18; i++) {
      const u = -90 + i * 10;
      const h = (x: number) => 6 + 24 * (1 - (x / 90) ** 2);
      path([p(u, v, h(u)), p(u, v), p(u + 10, v, h(u + 10)), p(u, v, h(u))], "#171614", 3);
      path([p(u, v, h(u)), p(u, v), p(u + 10, v, h(u + 10))], "#ab9070", 1);
      path([p(u, v, h(u)), p(u + 10, v, h(u + 10))], "#edcf98", 2);
      if (i % 3 === 0) light(p(u, v, 2));
    }
  }
  ctx.restore();
}
