import assert from "node:assert/strict";
import { test } from "node:test";
import { play, readBag, START_BAG, type Bag, type Facts } from "./bag";
import { LILY } from "./garden";
import { BRIGHT, FULL, glowOf, GRAIN, hoursLeft, JAR, jarOpen, readFuel, roomFor, SPECK, SPECKS, spiritOf } from "./dust";

const H = 3_600_000;
const now = Date.UTC(2026, 11, 29, 20);
const facts: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" };
const go = (b: Bag, a: Parameters<typeof play>[1], at = now) => { const r = play(b, a, facts, at, 0.5); assert.ok(r.ok, JSON.stringify(a)); return r; };

test("he turns up dark, and the first pour's on Tyrone", () => {
  assert.equal(spiritOf(glowOf(START_BAG.fuel, now)), "out");
  assert.ok(jarOpen(START_BAG.fuel, START_BAG.dust, now));
  const r = go(START_BAG, { do: "jar" });
  assert.equal(r.gave.woke, true);
  assert.equal(r.bag.dust, START_BAG.dust);
  assert.equal(hoursLeft(r.bag.fuel, now), JAR);
  // That was it. It isn't a tap that's always running.
  assert.equal(play(r.bag, { do: "jar" }, facts, now, 0.5).ok, false);
  assert.equal(play(r.bag, { do: "jar" }, facts, now + 200 * H, 0.5).ok, false);
  // With nothing in their pocket and him gone dark, there's always the jar.
  assert.ok(play({ ...r.bag, dust: 0 }, { do: "jar" }, facts, now + 200 * H, 0.5).ok);
});
test("it runs down by itself and never below nothing", () => {
  const b = go({ ...START_BAG, dust: 40 }, { do: "pour", n: 12 }).bag;
  assert.equal(b.dust, 28);
  assert.equal(glowOf(b.fuel, now), 1);
  assert.equal(hoursLeft(b.fuel, now + 10 * H), FULL - 10);
  assert.equal(hoursLeft(b.fuel, now + 9000 * H), 0);
  assert.equal(hoursLeft(b.fuel, now - 50 * H), FULL);
  assert.deepEqual([1, BRIGHT, 0.4, 0.1, 0].map(spiritOf), ["bright", "bright", "fine", "low", "out"]);
});
test("nobody pays for more than he can take, or more than they've got", () => {
  assert.equal(go({ ...START_BAG, dust: 400 }, { do: "pour", n: 99 }).bag.dust, 400 - FULL / GRAIN);
  const poor = go({ ...START_BAG, dust: 2 }, { do: "pour", n: 12 });
  assert.equal(poor.bag.dust, 0);
  assert.equal(poor.gave.poured, 2);
  const full = go({ ...START_BAG, dust: 400 }, { do: "pour", n: 12 }).bag;
  assert.equal(roomFor(full.fuel, now), 0);
  assert.equal(roomFor(full.fuel, now + 30 * 60_000), 0, "not asking for more half an hour later");
  assert.equal(play(full, { do: "pour", n: 1 }, facts, now, 0.5).ok, false);
  for (const n of [0, -4, Number.NaN, 1e12, 0.4]) { const r = play({ ...START_BAG, dust: 5 }, { do: "pour", n }, facts, now, 0.5); if (r.ok) assert.ok(r.bag.dust >= 0 && r.bag.dust <= 5); }
  assert.equal(play({ ...START_BAG, dust: 0 }, { do: "pour", n: 3 }, facts, now, 0.5).ok, false);
});
test("specks are free, wake him up, and there's only so many a day", () => {
  let b: Bag = START_BAG;
  for (let i = 0; i < SPECKS; i += 1) { const r = go(b, { do: "speck" }); assert.equal(r.gave.woke, i === 0); b = r.bag; }
  assert.equal(hoursLeft(b.fuel, now), SPECKS * SPECK);
  assert.equal(b.dust, START_BAG.dust);
  assert.equal(play(b, { do: "speck" }, facts, now, 0.5).ok, false);
  assert.ok(play(b, { do: "speck" }, facts, now + 26 * H, 0.5).ok);
  // Full already, so it goes in their pocket.
  const full = go({ ...START_BAG, dust: 400 }, { do: "pour", n: 12 }).bag;
  assert.equal(go(full, { do: "speck" }).bag.dust, full.dust + 1);
});
test("glowing gets him home sooner, and dark never keeps him in", () => {
  const trip = { do: "trip", to: "pines", pal: "", h: 8, pack: "satchel" } as const;
  const been = { ...START_BAG, trips: 3 };
  const dark = go(been, trip).bag.trip!;
  const lit = go(go({ ...been, dust: 40 }, { do: "pour", n: 12 }).bag, trip).bag.trip!;
  assert.ok(Math.abs((lit.back - now) / (dark.back - now) - 0.9) < 0.001);
});
test("whatever's been saved, it reads", () => {
  assert.deepEqual(readFuel({ at: "x", n: 4 }), { at: 0, n: 0 });
  assert.deepEqual(readFuel({ at: now, n: 1e9 }), { at: now, n: FULL });
  assert.deepEqual(readBag({ fuel: 4, specks: { day: "2026-12-29", n: 900 } }).specks, { day: "2026-12-29", n: SPECKS + LILY });
  assert.deepEqual(readBag({}).fuel, { at: 0, n: 0 });
});
