import type { Battle, Point } from "./battle";

// Stagger the centre and wings. The other side still chooses its own counter
// using the same rules as when the visitor directs a formation.
const advance = [
  {
    at: 1.4,
    company: 1,
    path: [
      { x: -6, y: -2 },
      { x: 8, y: 0 },
    ],
  },
  {
    at: 4.5,
    company: 2,
    path: [
      { x: -4, y: 10 },
      { x: 6, y: 8 },
      { x: 10, y: 3 },
    ],
  },
  {
    at: 7.5,
    company: 0,
    path: [
      { x: -5, y: -10 },
      { x: 4, y: -7 },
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
      if (this.resting >= (battle.phase === "won" ? 3 : 14)) {
        this.restart();
      }
      return;
    }

    this.elapsed += dt;
    const move = advance[this.next];
    if (this.elapsed < move.at) return;
    const company = battle.companies[this.reverse ? 2 - move.company : move.company];
    const path: Point[] = this.reverse ? move.path.map(({ x, y }) => ({ x, y: -y })) : move.path;
    if (company.size >= 6) battle.order(company, path);
    this.next++;
  }
}
