import assert from "node:assert/strict";
import { test } from "node:test";
import { closest, decide, leap, onRounds, type Around, type Deed, type Perch } from "./roam";

const app = (id: string, x: number, y: number): Perch => ({ id, kind: "app", l: x, r: x + 62, y });
const PERCHES: Perch[] = [{ id: "dock", kind: "dock", l: 30, r: 398, y: 792 }, app("live", 33, 556), app("play", 133, 556), app("club", 233, 556), app("store", 333, 556), app("mini", 33, 659), app("stories", 133, 659), { id: "card", kind: "card", l: 30, r: 220, y: 453 }, { id: "name", kind: "name", l: 90, r: 280, y: 103 }];
const base: Around = { perches: PERCHES, at: "dock", x: 200, spirit: "fine", hour: 14, live: false, calls: [], last: [] };
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const many = (a: Partial<Around>, n = 4000) => { const r = dice(77); const c: Partial<Record<Deed, number>> = {}; for (let i = 0; i < n; i += 1) { const p = decide({ ...base, ...a }, r); c[p.do] = (c[p.do] ?? 0) + 1; } return c; };

test("wherever he decides to go, it's there, and he fits on it", () => {
  const r = dice(5);
  const last: Deed[] = [];
  let [at, x] = ["dock", 200];
  for (let i = 0; i < 6000; i += 1) {
    const p = decide({ ...base, at, x, last, spirit: (["low", "fine", "bright"] as const)[i % 3], hour: i % 24, live: i % 7 === 0, calls: i % 5 ? [] : ["club"] }, r);
    const to = PERCHES.find((q) => q.id === p.to);
    assert.ok(to, p.to);
    assert.ok(p.x >= to.l && p.x <= to.r, `${p.do} ${p.to} ${p.x}`);
    assert.ok(p.long > 0 && p.long < 61);
    if (p.do === "nap") assert.equal(p.to, "dock");
    if (p.do !== "hop") assert.notEqual(p.do, last.at(-1));
    last.push(p.do); last.splice(0, last.length - 4); at = p.to; x = p.x;
  }
});
test("dust decides how lively he is", () => {
  const [low, fine, bright] = (["low", "fine", "bright"] as const).map((spirit) => many({ spirit }));
  assert.ok(!low.hop && !low.trick && low.nap! > 1000);
  assert.ok(!fine.nap && fine.hop! > 600);
  assert.ok(bright.trick! > fine.trick! * 2 && !bright.nap);
  assert.deepEqual(Object.keys(many({ spirit: "out" })), ["nap"]);
});
test("he sleeps at night, runs to a LIVE, and points out what's waiting", () => {
  assert.ok(many({ hour: 2 }).nap! > 900);
  assert.ok(many({ live: true }).live! > 2500);
  assert.equal(many({ live: true, last: ["live"] }).live, undefined);
  assert.equal(many({ live: true, spirit: "low" }).live, undefined);
  assert.ok(many({ calls: ["club"] }).show! > 200);
  assert.equal(many({}).show, undefined);
});
test("with nowhere much to go, he still finds something to do", () => {
  const c = many({ perches: [PERCHES[0]], calls: ["club"], live: true });
  assert.ok(!c.hop && !c.peek && !c.show && !c.live && c.roll! > 200);
});
test("he lands where he meant to", () => {
  for (const [a, b] of [[[200, 792], [64, 556]], [[64, 556], [200, 792]], [[64, 556], [364, 556]]] as [[number, number], [number, number]][]) {
    const j = leap(a, b);
    assert.ok(Math.abs(a[0] + j.vx * j.long - b[0]) < 0.01);
    assert.ok(Math.abs(a[1] + j.vy * j.long + (j.g * j.long ** 2) / 2 - b[1]) < 0.01);
    assert.ok(j.long > 0.3 && j.long < 1.4, String(j.long));
  }
  assert.equal(closest(PERCHES, 60, 700)?.id, "mini");
  assert.equal(closest([], 0, 0), undefined);
});
test("he only goes on his rounds after dark, when nobody's about", () => {
  const a = { hour: 22, idle: 30, since: 900, spirit: "fine" as const, live: false, perches: PERCHES };
  assert.ok(onRounds(a) && onRounds({ ...a, hour: 3 }));
  for (const no of [{ hour: 14 }, { idle: 5 }, { since: 60 }, { spirit: "low" as const }, { spirit: "out" as const }, { live: true }, { perches: PERCHES.slice(0, 1) }]) assert.equal(onRounds({ ...a, ...no }), false);
});
