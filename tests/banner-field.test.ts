import assert from "node:assert/strict";
import test from "node:test";
import { ATLAS, Battle, VEGA } from "../src/components/product/banner-field/battle.ts";
import { Choreography } from "../src/components/product/banner-field/choreography.ts";
import { COLUMNS, ROWS, drape, follow, standardPose } from "../src/components/product/banner-field/cloth.ts";

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

function run(plan: "none" | "straight" | "flank", seed: number) {
  const battle = new Battle(seeded(seed));
  if (plan === "straight") {
    battle.order(battle.companies[0], [{ x: 14, y: -9.4 }]);
    battle.order(battle.companies[1], [{ x: 14, y: 0 }]);
    battle.order(battle.companies[2], [{ x: 14, y: 9.4 }]);
  }
  if (plan === "flank") {
    battle.order(battle.companies[1], [{ x: 8, y: 0 }]);
    battle.order(battle.companies[0], [
      { x: -6, y: -12 },
      { x: 6, y: -12 },
      { x: 14, y: -4 },
      { x: 10, y: 1 },
    ]);
  }
  let time = 0;
  while (time < 48 && battle.phase === "field") {
    battle.step(1 / 30);
    time += 1 / 30;
  }
  return battle;
}

test("The field stays even until someone draws a plan", () => {
  const battle = run("none", 11);
  assert.equal(battle.phase, "field");
  assert.equal(battle.count(ATLAS), 90);
  assert.equal(battle.count(VEGA), 90);
});

test("A straight charge and a flank do not settle the same way", () => {
  const straight = run("straight", 21);
  const flank = run("flank", 21);
  assert.notEqual(straight.count(ATLAS), flank.count(ATLAS));
  assert.equal(flank.winner, ATLAS);
  assert.ok(flank.count(ATLAS) > flank.count(VEGA));
});

test("The opening waits for a held gesture and yields to a visitor's plan", () => {
  const battle = new Battle(seeded(21));
  const scene = new Choreography(battle);
  scene.step(2, true);
  assert.equal(battle.orders, 0);
  scene.step(0.8, false);
  assert.equal(battle.orders, 1);
  scene.takeControl();
  scene.step(13, false);
  assert.equal(battle.orders, 1);
  scene.step(1, false);
  assert.equal(battle.phase, "reform");
  assert.equal(battle.quiet, 0);
});

test("The two sides regroup and advance again without any input", () => {
  const battle = new Battle(seeded(21));
  const scene = new Choreography(battle);
  let regrouped = false;
  for (let frame = 0; frame < 30 * 32; frame++) {
    scene.step(1 / 30, false);
    battle.step(1 / 30);
    if (battle.phase === "reform") regrouped = true;
    if (regrouped && battle.orders > 0) return;
  }
  assert.fail("Expected a second advance");
});

test("The centres meet before the flanks close, and the next attack comes from the other side", () => {
  const battle = new Battle(seeded(7));
  const scene = new Choreography(battle);
  const advance = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      scene.step(1 / 30, false);
      battle.step(1 / 30);
    }
  };
  advance(45);
  assert.deepEqual(
    battle.companies.map((c) => !!c.path),
    [false, true, false, false, true, false],
  );
  advance(84);
  assert.ok(battle.companies[1].engaged > 0 && battle.companies[4].engaged > 0);
  assert.ok(battle.companies[0].cx < battle.companies[2].cx);
  assert.ok(battle.companies[3].cx < battle.companies[5].cx);
  advance(90);
  assert.ok(battle.companies.every((c) => c.engaged > 0));
  scene.restart();
  for (let i = 0; i < 150 && battle.phase === "reform"; i++) advance(1);
  advance(24);
  assert.ok(battle.companies[4].path);
  assert.equal(battle.companies[1].path, null);
});

test("A captured unit joins the closest opposing formation", () => {
  const battle = new Battle(seeded(10));
  const unit = battle.units[0];
  const opposingCentre = battle.companies[4];
  unit.x = opposingCentre.cx;
  unit.y = opposingCentre.cy;
  unit.hold = 0;
  battle.step(1 / 30);
  assert.equal(unit.side, VEGA);
  assert.equal(unit.company, 4);
});

test("Standards trail opposite advances, turn gradually and stay sewn to the pole", () => {
  const battle = new Battle(seeded(41));
  const gold = battle.companies[1];
  const red = battle.companies[4];
  const pose = standardPose(gold);
  assert.ok(Math.cos(pose.heading) > 0);
  assert.ok(Math.cos(standardPose(red).heading) < 0);
  const cloth = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 3);
  drape(cloth, pose);
  const still = cloth.slice();
  gold.heading = Math.PI / 2;
  follow(pose, gold, 0, 4, 1 / 60);
  assert.ok(pose.heading > 0 && pose.heading < 0.2);
  for (let i = 0; i < 60; i++) follow(pose, gold, 0, 4, 1 / 60);
  assert.ok(Math.abs(pose.heading - gold.heading) < 0.03);
  drape(cloth, pose);
  assert.notEqual(cloth[2], still[2]);
  for (let row = 0; row <= ROWS; row++) {
    const start = row * (COLUMNS + 1) * 3;
    const hoist = start + COLUMNS * 3;
    assert.deepEqual(cloth.slice(hoist, hoist + 3), still.slice(hoist, hoist + 3));
    for (let i = start; i < hoist; i += 3) {
      const span = (p: Float32Array) => Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]);
      assert.ok(Math.abs(span(cloth) - span(still)) < 1e-6);
    }
  }
});
