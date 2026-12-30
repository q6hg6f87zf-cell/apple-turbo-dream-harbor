import assert from "node:assert/strict";
import { test } from "node:test";
import { answer, between, feeler, pullOf, type Felt } from "./tilt";

const near = (a: number, b: number, by = 0.02) => assert.ok(Math.abs(a - b) < by, `${a} isn't ${b}`);
const held = (f: ReturnType<typeof feeler>, beta: number, gamma: number, secs: number, jolt = 0): Felt => { let r!: Felt; for (let t = 0; t < secs; t += 1 / 60) r = f.step(pullOf(beta, gamma), jolt, 1 / 60); return r; };

test("down is down, however it's held", () => {
  for (const [beta, gamma, turned, x, y] of [[90, 0, 0, 0, 1], [-90, 0, 0, 0, -1], [0, 90, 0, 1, 0], [0, -90, 0, -1, 0], [0, 0, 0, 0, 0], [45, 0, 0, 0, 0.707], /* Turned on its side, and the page has turned with it. */ [0, -90, 90, 0, 1], [0, 90, 270, 0, 1], [-90, 0, 180, 0, 1]] as const) {
    const p = pullOf(beta, gamma, turned);
    near(p.x, x); near(p.y, y);
  }
});
test("a hand's never quite steady, and he doesn't mind that", () => {
  const f = feeler();
  for (let i = 0; i < 3000; i += 1) { const r = f.step(pullOf(48 + 9 * Math.sin(i / 40), 9 * Math.sin(i / 23)), 5 * Math.abs(Math.sin(i / 7)), 1 / 60); assert.equal(r.side, "down"); assert.equal(r.slip, false); assert.equal(r.tossed, false); }
});
test("tip it far enough and he slips, and level it and he's all right", () => {
  const f = feeler();
  held(f, 60, 0, 1);
  const r = held(f, 50, 60, 0.4);
  assert.ok(r.slip && r.side === "down" && r.lean > 0.3);
  assert.ok(held(f, 50, -60, 0.6).lean < -0.3);
  assert.equal(held(f, 60, 2, 0.5).slip, false);
});
test("turned right over he's on the ceiling, and a quarter turn puts him on the wall", () => {
  const f = feeler();
  assert.equal(held(f, 60, 0, 1).side, "down");
  assert.equal(held(f, -70, 0, 0.5).side, "up");
  assert.equal(held(f, 5, 85, 0.5).side, "right");
  assert.equal(held(f, 5, -85, 0.5).side, "left");
  assert.equal(held(f, 70, 0, 0.5).side, "down");
  // Put down flat, he stays where he was.
  assert.equal(held(f, -70, 0, 0.5).side, "up");
  assert.equal(held(f, 3, 2, 2).side, "up");
});
test("nearly flat is nearly flat: he holds on, and reading in bed doesn't put him on the ceiling", () => {
  const f = feeler();
  assert.equal(held(f, 28, 16, 1).slip, false);
  assert.equal(held(f, 28, 34, 1).slip, true);
  assert.equal(held(f, 28, 0, 1).slip, false);
  assert.equal(held(f, 175, 0, 1).side, "down");
  assert.equal(held(f, -155, 0, 2).side, "down");
  assert.equal(held(f, -120, 0, 1).side, "up");
});
test("somebody lying on their side can have him back", () => {
  const f = feeler();
  assert.equal(held(f, 10, 78, 3).side, "right");
  assert.equal(held(f, 10, 78, 14).side, "down");
  const r = held(f, 14, 72, 20);
  assert.ok(r.side === "down" && !r.slip);
  // Sat up again.
  assert.equal(held(f, 60, 0, 1).side, "down");
  assert.equal(held(f, 10, 78, 1).side, "right");
  // The same goes for hanging about on a slope.
  const g = feeler();
  assert.equal(held(g, 50, 60, 2).slip, true);
  assert.equal(held(g, 50, 60, 8).slip, false);
});
test("a shake's a shake, and putting it down isn't", () => {
  const f = feeler();
  assert.equal(f.step(pullOf(60, 0), 40, 1 / 60).tossed, false);
  assert.equal(held(f, 60, 0, 1).tossed, false);
  let r!: Felt;
  for (let i = 0; i < 60; i += 1) r = f.step(pullOf(60, 0), 24 * Math.abs(Math.sin(i / 3)), 1 / 60);
  assert.ok(r.tossed);
  assert.equal(held(f, 60, 0, 2).tossed, false);
});
test("no reading at all is the same as holding it up straight", () => {
  const f = feeler();
  held(f, -70, 0, 1);
  assert.deepEqual(f.step(null, 0, 1 / 60), { side: "down", lean: 0, slip: false, shake: 0, tossed: false });
});
test("the short way round", () => { near(between(3, -3), 0.283); near(between(-3, 3), -0.283); near(between(0, Math.PI / 2), Math.PI / 2); });
test("he knocks back what you knocked, and finishes the one everybody knows", () => {
  assert.deepEqual(answer([5]), { at: [0], tune: false });
  const r = answer([1, 1.3, 1.45, 3]);
  assert.equal(r.at.length, 4);
  near(r.at[1], 0.3); near(r.at[2], 0.45); near(r.at[3], 1.15);
  const t = answer([0, 0.4, 0.6, 0.8, 1.2]);
  assert.ok(t.tune && t.at.length === 2);
  assert.equal(answer([0, 0.3, 0.6, 0.9, 1.2]).tune, false);
  assert.equal(answer(Array.from({ length: 30 }, (_, i) => i * 0.2)).at.length, 9);
});
