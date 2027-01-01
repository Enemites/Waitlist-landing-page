import assert from "node:assert/strict";
import test from "node:test";
import { ATLAS, Battle, VEGA } from "../src/components/product/banner-field/battle.ts";
import { Choreography } from "../src/components/product/banner-field/choreography.ts";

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
    battle.order(battle.companies[0], [{ x: -6, y: -12 }, { x: 6, y: -12 }, { x: 14, y: -4 }, { x: 10, y: 1 }]);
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
  scene.step(1.5, false);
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
