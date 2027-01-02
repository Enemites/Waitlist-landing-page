import { ATLAS, VEGA, COMPANIES, type Battle, type Side } from "./battle";

// Centre meets centre. Each side then sends a different wing around the
// engagement and commits its reserve to cut off the other's flanking run.
// Reflect the encounter on alternate passes so the first move changes sides.
type Move = { at: number; side: Side; lane: number; path: [number, number][] };
const advance: Move[] = [
  {
    at: 0.6,
    side: ATLAS,
    lane: 1,
    path: [
      [-7, -0.6],
      [4, 0],
    ],
  },
  {
    at: 1.05,
    side: VEGA,
    lane: 1,
    path: [
      [8, 0.5],
      [-4, 0],
    ],
  },
  {
    at: 2.05,
    side: VEGA,
    lane: 0,
    path: [
      [6, -10],
      [-2, -8],
      [-7, -4.5],
    ],
  },
  {
    at: 2.55,
    side: ATLAS,
    lane: 2,
    path: [
      [-5, 10],
      [3, 8],
      [8, 4.5],
    ],
  },
  {
    at: 3.85,
    side: ATLAS,
    lane: 0,
    path: [
      [-9, -8],
      [-2, -7],
    ],
  },
  {
    at: 4.45,
    side: VEGA,
    lane: 2,
    path: [
      [9, 8],
      [2, 7],
    ],
  },
];

export class Choreography {
  private elapsed = 0;
  private next = 0;
  private reverse = false;
  private manual = false;
  private resting = 0;

  constructor(private battle: Battle) {}

  takeControl() {
    this.manual = true;
    this.resting = 0;
  }

  restart() {
    this.battle.reform();
    this.reverse = !this.reverse;
    this.next = this.resting = this.elapsed = 0;
    this.manual = false;
  }

  step(dt: number, holding: boolean) {
    const battle = this.battle;
    if (battle.phase === "reform" || holding) return;
    if (battle.phase === "won" || this.manual || this.next === advance.length) {
      this.resting += dt;
      const pause = battle.phase === "won" ? 2 : this.manual ? 14 : 5;
      if (this.resting >= pause) this.restart();
      return;
    }

    this.elapsed += dt;
    while (this.next < advance.length && this.elapsed >= advance[this.next].at) {
      const move = advance[this.next++];
      const side = this.reverse ? 1 - move.side : move.side;
      const company = battle.companies[side * COMPANIES + move.lane];
      const path = move.path.map(([x, y]) => ({ x: this.reverse ? -x : x, y }));
      if (company.size >= 6) battle.marchTo(company, path);
    }
  }
}
