import assert from "node:assert/strict";
import { test } from "node:test";
import { ageAt, AGAIN, calling, DAILY_DUST, dryBeds, FIRST_SEEDS, flower, FLOWERS, HOUR, lookAt, MOST_SPOTS, NO_GARDEN, out, PLOT, readGarden, seedFrom, shown, SPOTS, spotCost, tend, type Garden, type Tend } from "./garden";

const T0 = 1_790_000_000_000;
const DAY = "2026-12-28";
const ok = (g: Garden, a: Tend, at = T0, dust = 999, day = DAY, roll = 0.5, all = false) => { const r = tend(g, a, dust, at, day, roll, all); assert.ok(typeof r === "object", `${JSON.stringify(a)}: ${String(r)}`); return r; };
const plot = ok(NO_GARDEN, { do: "plot" }).garden;
/** Planted, watered every day, and grown right up. */
const grown = (k: string, from = plot, i = 0) => { let g = ok({ ...from, seeds: { ...from.seeds, [k]: 1 } }, { do: "plant", i, k }).garden; let t = T0; for (let d = 0; d < 8; d += 1) { g = ok(g, { do: "water", at: "all" }, t).garden; t += 23 * HOUR; } return { g: ok(g, { do: "water", at: "all" }, t).garden, t }; };

test("a plot costs dust, and comes with something to put in it", () => {
  assert.equal(tend(NO_GARDEN, { do: "plot" }, PLOT - 1, T0, DAY, 0), "dust");
  assert.deepEqual(Object.keys(plot.seeds).sort(), [...FIRST_SEEDS].sort());
  assert.equal(plot.beds.length, SPOTS);
  assert.equal(tend(plot, { do: "plot" }, 999, T0, DAY, 0), "already");
  let g = plot;
  for (let n = SPOTS; n < MOST_SPOTS; n += 1) { const r = ok(g, { do: "spot" }); assert.equal(r.dust, -spotCost(n)); g = r.garden; }
  assert.equal(tend(g, { do: "spot" }, 999, T0, DAY, 0), "already");
});
test("things only grow while the ground's wet, and nothing's ever lost", () => {
  let g = ok(plot, { do: "plant", i: 1, k: "rose" }).garden;
  assert.equal(g.seeds.rose, undefined);
  assert.equal(lookAt(g, 1, T0 + 50 * HOUR, DAY)!.age, 0, "dry");
  g = ok(g, { do: "water", at: [1] }).garden;
  assert.equal(ageAt(g.beds[1]!, T0 + 12 * HOUR), 12 / 30);
  assert.equal(ageAt(g.beds[1]!, T0 + 400 * HOUR), 24 / 30, "a day of water's a day of growing, however long you're away");
  assert.deepEqual(dryBeds(g, T0 + 25 * HOUR), [1]);
  g = ok(g, { do: "water", at: "all" }, T0 + 400 * HOUR).garden;
  assert.equal(lookAt(g, 1, T0 + 407 * HOUR, DAY)!.bloom, true);
  // Watering twice in a row doesn't make a day longer than a day.
  const twice = ok(ok(plot, { do: "plant", i: 0, k: "rose" }).garden, { do: "water", at: "all" }).garden;
  assert.equal(ok(twice, { do: "water", at: "all" }, T0 + 1000).garden.beds[0]!.wet, T0 + 1000 + 24 * HOUR);
});
test("every flower's got something to give, up to what a day allows", () => {
  for (const f of FLOWERS) {
    const { g, t } = grown(f.id);
    assert.equal(lookAt(g, 0, t, DAY)?.bloom, true, f.id);
    assert.ok(g.book[f.id], `${f.id} goes in the book`);
    const r = ok(g, { do: "gather", i: 0 }, t);
    assert.equal(r.got, f.gives);
    assert.equal(tend(r.garden, { do: "gather", i: 0 }, 0, t, DAY, 0), "already");
    ok(ok(r.garden, { do: "water", at: "all" }, t + 24 * HOUR).garden, { do: "gather", i: 0 }, t + 24 * HOUR, 0, "2026-12-29");
  }
  let g: Garden = { ...plot, spots: 9, beds: Array.from({ length: 9 }, () => ({ k: "comet", s: 1, g: 120, t: T0, wet: T0 + HOUR, got: "", n: 0 })) };
  let sum = 0;
  for (let i = 0; i < 9; i += 1) { const r = ok(g, { do: "gather", i }); sum += r.dust; g = r.garden; }
  assert.equal(sum, DAILY_DUST);
  assert.equal(tend({ ...g, beds: g.beds.map((b) => b && { ...b, wet: 0, got: "" }) }, { do: "gather", i: 0 }, 0, T0, DAY, 0), "locked", "not while it's dry");
});
test("each one does what it says", () => {
  const poppy = grown("poppy");
  let g = ok({ ...poppy.g, seeds: { rose: 1 } }, { do: "plant", i: 1, k: "rose" }, poppy.t).garden;
  g = ok(g, { do: "water", at: "all" }, poppy.t).garden;
  assert.equal(lookAt(g, 1, poppy.t + 8 * HOUR, DAY)!.age, 10 / 30, "a quarter faster");
  const bell = grown("bluebell");
  assert.equal(bell.g.beds[0]!.wet, bell.t + 48 * HOUR);
  assert.equal(grown("desert").g.beds[0]!.wet - grown("desert").t, 168 * HOUR);
  const weed = grown("fireweed");
  assert.ok(flower(ok(weed.g, { do: "gather", i: 0 }, weed.t).seed!)?.dust, "a seed you could've bought");
  assert.ok(ok(grown("peony").g, { do: "gather", i: 0 }, grown("peony").t).xp);
  const o = grown("orchid");
  assert.equal(ok({ ...o.g, beds: [{ ...o.g.beds[0]!, n: 6 }] }, { do: "gather", i: 0 }, o.t).eggs, 1);
  assert.ok(out(poppy.g, "poppy", poppy.t) && !out(poppy.g, "poppy", poppy.t + 30 * HOUR), "only while it's got water");
});
test("cut one, and there's another on the way", () => {
  const { g, t } = grown("peony");
  const r = ok(g, { do: "cut", i: 0 }, t);
  assert.deepEqual([r.garden.cut.peony, r.bloom], [1, "peony"]);
  assert.equal(Math.round(lookAt(r.garden, 0, t, DAY)!.age * 100) / 100, AGAIN);
  const v = ok(r.garden, { do: "vase", ks: ["peony"] }, t).garden;
  assert.deepEqual([v.vase, v.cut], [["peony"], {}]);
  assert.equal(tend(v, { do: "vase", ks: ["peony", "peony"] }, 0, t, DAY, 0), "locked", "only what's been cut");
  assert.deepEqual(ok(v, { do: "vase", ks: [] }, t).garden.cut, { peony: 1 }, "back in the basket");
  assert.equal(ok(g, { do: "dig", i: 0 }, t).garden.seeds.peony, 1);
});
test("rare ones only ever come home from trips", () => {
  for (const f of FLOWERS.filter((x) => x.leg)) {
    assert.equal(tend(plot, { do: "packet", k: f.id, n: 1 }, 9999, T0, DAY, 0), "locked", f.id);
    assert.equal(seedFrom(f.leg!, true, 0.99), f.id);
    assert.equal(seedFrom(f.leg!, false, 0.5), undefined);
  }
  assert.deepEqual(FLOWERS.flatMap((f) => f.leg ?? []), [1, 2, 3, 4, 5, 6]);
  assert.equal(tend(plot, { do: "plant", i: 0, k: "comet" }, 0, T0, DAY, 0), "locked");
  ok(plot, { do: "plant", i: 0, k: "comet" }, T0, 0, DAY, 0, true);
});
test("whatever's been saved reads back, and nonsense doesn't", () => {
  const { g } = grown("lily");
  assert.deepEqual(readGarden(JSON.parse(JSON.stringify(g))), g);
  assert.deepEqual(readGarden(null), { ...NO_GARDEN, beds: [null, null, null, null] });
  const odd = readGarden({ own: true, spots: 400, beds: [{ k: "triffid" }, 7], seeds: { rose: -4, lily: "x" }, vase: ["triffid"], cut: { rose: 1e9 } });
  assert.deepEqual([odd.spots, odd.beds[0], odd.seeds, odd.vase, odd.cut.rose], [9, null, {}, [], 99]);
});
test("visitors see the flowers and nothing else, and the dot means something", () => {
  const { g, t } = grown("rose");
  const s = shown(g, t, DAY)!;
  assert.deepEqual(Object.keys(s).sort(), ["beds", "dry", "vase"]);
  assert.equal(shown(NO_GARDEN, t, DAY), null);
  assert.equal(calling(g, t, DAY), true);
  assert.equal(calling(ok(g, { do: "gather", i: 0 }, t).garden, t, DAY), false);
  assert.equal(calling(NO_GARDEN, t, DAY), false);
});
