/*
 * The match behind the banner field. Two sides of three companies share one field; a company follows
 * the line it is given. A banner changes sides when it is outnumbered where it stands, and being hit
 * from the side or behind counts for more, so where a plan arrives matters more than how fast.
 *
 * Coordinates: x runs from the Atlas side (negative) to the Vega side, y is the width of the field.
 */
export const ATLAS = 0;
export const VEGA = 1;
export type Side = typeof ATLAS | typeof VEGA;
export type Point = { x: number; y: number };

export const COMPANIES = 3;
const FILES = 5;
const RANKS = 6;
export const PER_SIDE = COMPANIES * FILES * RANKS;
export const TOTAL = PER_SIDE * 2;
export const FIELD = { x: 26, y: 14 };

const SPACING = 1.28;
const MARCH = 4.6;
const REACH = 2.9;
const CONTACT = 2.35;
const START_X = 13.2;
const LANES = [-9.4, 0, 9.4];

export type Unit = {
  x: number; y: number; vx: number; vy: number;
  side: Side; company: number; slot: number;
  /** Resolve, 1 when steady. At 0 the banner changes sides. */
  hold: number;
  /** Seconds since the last change of side, and the colour it is showing (0 Atlas, 1 Vega). */
  turned: number; tint: number;
  engaged: boolean;
};

export type Company = {
  side: Side; index: number; x: number; y: number; heading: number;
  path: Point[] | null; travelled: number; length: number;
  engaged: number; size: number; cx: number; cy: number;
};

export type Phase = "field" | "won" | "reform";

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function measure(path: Point[]) {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return total;
}

export function along(path: Point[], distance: number) {
  let left = distance;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= step || i === path.length - 1) {
      const t = step ? Math.min(1, left / step) : 1;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, heading: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    left -= step;
  }
  return { ...path[0], heading: 0 };
}

/** Round off a hand-drawn line without moving its ends. */
export function soften(path: Point[], passes = 2) {
  let line = path;
  for (let p = 0; p < passes && line.length > 2; p++) {
    const next = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

export class Battle {
  units: Unit[] = [];
  companies: Company[] = [];
  phase: Phase = "field";
  winner: Side | null = null;
  /** Seconds since the last order from either side. */
  quiet = 0;
  orders = 0;
  private clock = 0;
  private replies: { at: number; run: () => void }[] = [];
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
    for (const side of [ATLAS, VEGA] as const) {
      for (let c = 0; c < COMPANIES; c++) {
        const dir = side === ATLAS ? -1 : 1;
        this.companies.push({
          side, index: c, x: dir * START_X, y: LANES[c], heading: side === ATLAS ? 0 : Math.PI,
          path: null, travelled: 0, length: 0, engaged: 0, size: FILES * RANKS, cx: dir * START_X, cy: LANES[c],
        });
        for (let slot = 0; slot < FILES * RANKS; slot++) {
          this.units.push({
            x: 0, y: 0, vx: 0, vy: 0, side, company: side * COMPANIES + c, slot,
            hold: 1, turned: 99, tint: side, engaged: false,
          });
        }
      }
    }
    for (const u of this.units) {
      const post = this.post(u);
      u.x = post.x + (random() - 0.5) * 0.3;
      u.y = post.y + (random() - 0.5) * 0.3;
    }
  }

  count(side: Side) {
    return this.units.reduce((n, u) => n + (u.side === side ? 1 : 0), 0);
  }

  private post(u: Unit): Point {
    const c = this.companies[u.company];
    const file = (u.slot % FILES) - (FILES - 1) / 2;
    const rank = Math.floor(u.slot / FILES) - (RANKS - 1) / 2;
    // A shallow spearhead keeps the vanguard legible during a charge.
    const fx = -rank * SPACING * 1.08 + (1.2 - Math.abs(file)) * .72;
    const fy = file * SPACING;
    const cos = Math.cos(c.heading), sin = Math.sin(c.heading);
    return { x: c.x + fx * cos - fy * sin, y: c.y + fx * sin + fy * cos };
  }

  /** The company of a side that stands closest to a point. Companies that have lost their banners are skipped. */
  nearest(side: Side, at: Point, free = false) {
    let best: Company | null = null, distance = Infinity;
    for (const c of this.companies) {
      if (c.side !== side || c.size < 6 || (free && (c.path || c.engaged > 0.25))) continue;
      const d = Math.hypot(c.cx - at.x, c.cy - at.y);
      if (d < distance) { distance = d; best = c; }
    }
    return best;
  }

  order(company: Company, points: Point[]) {
    if (this.marchTo(company, points) && company.side === ATLAS) this.answer(company);
  }

  marchTo(company: Company, points: Point[]) {
    if (this.phase !== "field") return false;
    const path = [{ x: company.cx, y: company.cy }];
    for (const p of points) {
      const q = { x: clamp(p.x, -FIELD.x, FIELD.x), y: clamp(p.y, -FIELD.y, FIELD.y) };
      const last = path[path.length - 1];
      if (Math.hypot(q.x - last.x, q.y - last.y) > 0.5) path.push(q);
    }
    if (path.length < 2) return false;
    company.path = soften(path);
    company.length = measure(company.path);
    company.travelled = 0;
    company.x = company.cx;
    company.y = company.cy;
    this.quiet = 0;
    this.orders++;
    return true;
  }

  /** Vega reads the line and answers it: one company meets the plan, another looks for an opening. */
  private answer(plan: Company) {
    const path = plan.path!;
    const end = path[path.length - 1];
    this.replies.push({
      at: this.clock + 0.9 + this.random() * 0.5,
      run: () => {
        const guard = this.nearest(VEGA, end, true) ?? this.nearest(VEGA, end);
        if (!guard) return;
        const meet = along(path, measure(path) * 0.8);
        const reach = Math.hypot(meet.x - guard.cx, meet.y - guard.cy);
        const t = Math.min(1, 7 / Math.max(reach, 0.1));
        this.order(guard, [{ x: guard.cx + (meet.x - guard.cx) * t, y: guard.cy + (meet.y - guard.cy) * t }]);
      },
    });
    this.replies.push({
      at: this.clock + 1.8 + this.random() * 0.6,
      run: () => this.probe(),
    });
  }

  /** Vega sends a free company at the thinnest Atlas company, arriving from its open side. */
  private probe() {
    const open = this.companies.filter((c) => c.side === ATLAS && c.size > 5).sort((a, b) => a.size - b.size || b.engaged - a.engaged)[0];
    if (!open) return;
    const from = this.nearest(VEGA, { x: open.cx, y: open.cy }, true);
    if (!from) return;
    const wide = open.cy + (from.cy >= open.cy ? 1 : -1) * 5;
    this.order(from, [
      { x: (from.cx + open.cx) / 2 + 2, y: clamp(wide, -FIELD.y + 1, FIELD.y - 1) },
      { x: open.cx + 1, y: open.cy },
    ]);
  }

  /** Everyone walks back to their own line, in their own colour. */
  reform() {
    this.phase = "reform";
    this.quiet = 0;
    this.winner = null;
    this.replies = [];
    this.orders = 0;
    this.units.forEach((u, i) => {
      const side = (i < PER_SIDE ? ATLAS : VEGA) as Side;
      if (u.side !== side) { u.side = side; u.turned = 0; }
      u.company = Math.floor(i / (FILES * RANKS));
      u.slot = i % (FILES * RANKS);
      u.hold = 1;
      u.engaged = false;
    });
    for (const c of this.companies) {
      c.path = null;
      c.x = (c.side === ATLAS ? -1 : 1) * START_X;
      c.y = LANES[c.index];
      c.heading = c.side === ATLAS ? 0 : Math.PI;
    }
  }

  step(dt: number) {
    this.clock += dt;
    this.quiet += dt;
    for (const reply of this.replies.filter((r) => r.at <= this.clock)) reply.run();
    this.replies = this.replies.filter((r) => r.at > this.clock);
    this.contact(dt);
    this.march(dt);
    this.move(dt);
    if (this.phase === "field") {
      const atlas = this.count(ATLAS);
      if (atlas <= TOTAL * 0.38 || atlas >= TOTAL * 0.62) {
        this.phase = "won";
        this.winner = atlas > PER_SIDE ? ATLAS : VEGA;
        this.replies = [];
        for (const c of this.companies) c.path = null;
      }
    } else if (this.phase === "reform") {
      const home = this.units.every((u) => Math.hypot(u.vx, u.vy) < 0.55);
      if (home || this.quiet > 4.5) {
        this.phase = "field";
        this.quiet = 0;
      }
    }
  }

  private contact(dt: number) {
    const { units } = this;
    const friends = new Float32Array(units.length).fill(1);
    const foes = new Float32Array(units.length);
    const nearest = new Float32Array(units.length).fill(99);
    const dx = new Float32Array(units.length), dy = new Float32Array(units.length);
    const px = new Float32Array(units.length), py = new Float32Array(units.length);
    for (let i = 0; i < units.length; i++) {
      const a = units[i];
      for (let j = i + 1; j < units.length; j++) {
        const b = units[j];
        const ex = b.x - a.x, ey = b.y - a.y;
        const d2 = ex * ex + ey * ey;
        if (d2 > REACH * REACH) continue;
        const d = Math.sqrt(d2) || 0.01;
        const allies = a.side === b.side;
        if (allies) { friends[i]++; friends[j]++; } else {
          foes[i]++; foes[j]++;
          nearest[i] = Math.min(nearest[i], d);
          nearest[j] = Math.min(nearest[j], d);
          dx[i] += ex / d; dy[i] += ey / d;
          dx[j] -= ex / d; dy[j] -= ey / d;
        }
        const gap = allies ? 0.92 : this.phase === "reform" ? 0.6 : 1.5;
        if (d < gap) {
          const push = (gap - d) * 2.6;
          px[i] -= (ex / d) * push; py[i] -= (ey / d) * push;
          px[j] += (ex / d) * push; py[j] += (ey / d) * push;
        }
      }
    }
    units.forEach((u, i) => {
      u.vx += px[i]; u.vy += py[i];
      u.turned += dt;
      const c = this.companies[u.company];
      u.engaged = this.phase === "field" && nearest[i] < CONTACT;
      if (u.engaged) {
        const facing = (Math.cos(c.heading) * dx[i] + Math.sin(c.heading) * dy[i]) / (Math.hypot(dx[i], dy[i]) || 1);
        const open = facing < 0.2 ? 2.85 : facing < 0.55 ? 1.45 : 1;
        const pressure = (foes[i] * open) / friends[i];
        if (u.turned > 1.6) u.hold -= dt * 0.72 * Math.max(0, pressure - 0.78);
        if (u.hold <= 0) this.turn(u);
      } else {
        u.hold = Math.min(1, u.hold + dt * 0.18);
      }
    });
    // Keep the previous centres alive until every captured unit has picked
    // its nearest company. Clearing them earlier sent everyone to one wing.
    for (const c of this.companies) { c.engaged = 0; c.size = 0; c.cx = 0; c.cy = 0; }
    for (const u of units) {
      const c = this.companies[u.company];
      c.size++; c.cx += u.x; c.cy += u.y;
      if (u.engaged) c.engaged++;
    }
    for (const c of this.companies) {
      if (!c.size) { c.cx = c.x; c.cy = c.y; continue; }
      c.engaged /= c.size; c.cx /= c.size; c.cy /= c.size;
    }
  }

  private turn(u: Unit) {
    u.side = u.side === ATLAS ? VEGA : ATLAS;
    u.turned = 0;
    u.hold = 1;
    let best = -1, distance = Infinity;
    this.companies.forEach((c, i) => {
      if (c.side !== u.side || c.size < 1) return;
      const d = Math.hypot(c.cx - u.x, c.cy - u.y);
      if (d < distance) { distance = d; best = i; }
    });
    if (best < 0) best = u.side * COMPANIES;
    const taken = new Set(this.units.filter((o) => o.company === best).map((o) => o.slot));
    u.company = best;
    u.slot = 0;
    while (taken.has(u.slot)) u.slot++;
  }

  private march(dt: number) {
    for (const c of this.companies) {
      if (c.path) {
        // The line sets the pace, but it never leaves its banners behind.
        const lag = Math.hypot(c.x - c.cx, c.y - c.cy);
        const ramp = Math.min(1, .52 + c.travelled / 3, .3 + (c.length - c.travelled) / 3);
        const pace = MARCH * ramp * clamp(1.15 - c.engaged * 2.2, 0.07, 1) * clamp(1.9 - lag / 2.4, 0.1, 1);
        c.travelled = Math.min(c.length, c.travelled + pace * dt);
        const at = along(c.path, c.travelled);
        c.x = at.x; c.y = at.y;
        // Lead a bend before the centre reaches it. Limit the angular speed
        // so the outside files have time to follow.
        const ahead = along(c.path, c.travelled + 1.6);
        const bearing = Math.atan2(ahead.y - at.y, ahead.x - at.x);
        const error = wrap((c.travelled < c.length ? bearing : at.heading) - c.heading);
        c.heading += clamp(error * (1 - Math.exp(-dt * 5)), -1.55 * dt, 1.55 * dt);
        if (c.travelled >= c.length) c.path = null;
      } else if (this.phase === "field") {
        const foe = this.nearest(c.side === ATLAS ? VEGA : ATLAS, { x: c.cx, y: c.cy });
        if (foe && Math.hypot(foe.cx - c.cx, foe.cy - c.cy) < 12) {
          const face = Math.atan2(foe.cy - c.cy, foe.cx - c.cx);
          c.heading += clamp(wrap(face - c.heading), -0.3 * dt, 0.3 * dt);
        }
      }
    }
  }

  private move(dt: number) {
    for (const u of this.units) {
      const post = this.post(u);
      const ex = post.x - u.x, ey = post.y - u.y;
      const d = Math.hypot(ex, ey) || 0.001;
      const top = this.phase === "reform" ? 6.8 : MARCH * 1.35;
      const speed = Math.min(top, d * 1.9) * (u.engaged ? 0.3 : 1);
      const k = 1 - Math.exp(-dt * 5);
      u.vx += ((ex / d) * speed - u.vx) * k;
      u.vy += ((ey / d) * speed - u.vy) * k;
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      u.tint += (u.side - u.tint) * (1 - Math.exp(-dt * 4.5));
    }
  }
}
