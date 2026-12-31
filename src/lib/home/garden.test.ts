import assert from "node:assert/strict";
import { test } from "node:test";
import { ageAt, AGAIN, calling, covers, DAILY_DUST, dailyMost, dryBeds, FIRST_SEEDS, flower, FLOWERS, givesFor, GIVES, GROVE, GROWS, HOUR, isTree, lookAt, MEALS, MOONRISE, MOST_SPOTS, NEAR, NO_GARDEN, out, parched, PLOT, readGarden, seedFrom, shown, SPOTS, spotCost, sunny, tend, TREE_DUST, TREES, type Garden, type Tend } from "./garden";

const T0 = 1_790_000_000_000;
const DAY = "2026-12-28";
const ok = (g: Garden, a: Tend, at = T0, dust = 999, day = DAY, roll = 0.5, all = false) => { const r = tend(g, a, dust, at, day, roll, all); assert.ok(typeof r === "object", `${JSON.stringify(a)}: ${String(r)}`); return r; };
const plot = ok(NO_GARDEN, { do: "plot" }).garden;
/** Planted, watered every day, and grown right up. */
const grown = (k: string, from = plot, i = 0) => { let g = ok({ ...from, seeds: { ...from.seeds, [k]: 1 } }, { do: "plant", i, k }).garden; let t = T0; for (let d = 0; d < Math.max(8, Math.ceil(flower(k)!.hours / 23) + 1); d += 1) { g = ok(g, { do: "water", at: "all" }, t).garden; t += 23 * HOUR; } return { g: ok(g, { do: "water", at: "all" }, t).garden, t }; };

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
  assert.deepEqual([odd.spots, odd.beds[0], odd.seeds, odd.vase, odd.cut.rose], [MOST_SPOTS, null, {}, [], 99]);
});
test("visitors see the flowers and nothing else, and the dot means something", () => {
  const { g, t } = grown("rose");
  const s = shown(g, t, DAY)!;
  assert.deepEqual(Object.keys(s).sort(), ["beds", "dry", "trees", "vase"]);
  assert.equal(shown(NO_GARDEN, t, DAY), null);
  assert.equal(calling(g, t, DAY), true);
  assert.equal(calling(ok(g, { do: "gather", i: 0 }, t).garden, t, DAY), false);
  assert.equal(calling(NO_GARDEN, t, DAY), false);
});

/** A tree, put in a spot in the orchard and grown right up. */
const treed = (k: string, from = plot, at = 0) => grown(k, from, GROVE + at);
test("the first nine beds cost what they always did, and the ones by the river don't run away with it", () => {
  assert.deepEqual([4, 5, 6, 7, 8].map(spotCost), [30, 50, 70, 90, 110]);
  assert.deepEqual([NEAR, NEAR + 1, MOST_SPOTS - 1].map(spotCost), [120, 130, 200]);
});
test("a garden from before there was an orchard loses nothing", () => {
  const old = { own: true, spots: 9, beds: Array.from({ length: 9 }, (_, i) => ({ k: "rose", s: i + 1, g: 30, t: T0, wet: T0 + HOUR, got: "", n: 3 })), seeds: { rose: 2 }, cut: { lily: 4 }, vase: ["lily"], book: { rose: DAY }, took: { day: DAY, n: 4 }, gave: { day: "", n: 0 }, splash: { day: "", who: [] }, by: { day: "", who: [] }, rosed: DAY, post: [] };
  const now = readGarden(old);
  assert.deepEqual(JSON.parse(JSON.stringify({ ...now, trees: undefined, fruit: undefined, ate: undefined, moon: undefined, saved: undefined })), old);
  assert.deepEqual([now.trees.length, now.trees.every((x) => x === null), now.fruit, now.moon], [8, true, {}, false]);
});
test("trees go in the orchard and flowers go in beds, never the other way about", () => {
  const g: Garden = { ...plot, seeds: { cherry: 1, rose: 1 } };
  assert.equal(tend(g, { do: "plant", i: 0, k: "cherry" }, 0, T0, DAY, 0), "nothing");
  assert.equal(tend(g, { do: "plant", i: GROVE, k: "rose" }, 0, T0, DAY, 0), "nothing");
  assert.equal(tend(g, { do: "plant", i: GROVE + 8, k: "cherry" }, 0, T0, DAY, 0), "nothing");
  const on = ok(g, { do: "plant", i: GROVE + 7, k: "cherry" }).garden;
  assert.equal(on.trees[7]?.k, "cherry");
  assert.deepEqual(readGarden({ ...on, beds: [{ ...on.trees[7] }], trees: [{ ...on.trees[7], k: "rose" }] }).beds[0], null);
  assert.equal(readGarden({ ...on, trees: [{ ...on.trees[7], k: "rose" }] }).trees[0], null);
  // They drink deep: three days off one watering.
  const wet = ok(on, { do: "water", at: [GROVE + 7] }).garden;
  assert.equal(wet.trees[7]!.wet, T0 + 72 * HOUR);
  assert.deepEqual(dryBeds(wet, T0 + 73 * HOUR), [GROVE + 7]);
});
test("every tree flowers, gives, and lifts what the day allows", () => {
  for (const f of TREES) {
    const { g, t } = treed(f.id);
    assert.equal(lookAt(g, GROVE, t, DAY)?.bloom, true, f.id);
    assert.ok(g.book[f.id]);
    assert.equal(dailyMost(g, t), DAILY_DUST + TREE_DUST);
    const r = ok(g, { do: "gather", i: GROVE }, t);
    assert.equal(r.got, f.gives);
    // A sprig doesn't set it back, and there's one a day.
    const c = ok(g, { do: "cut", i: GROVE }, t);
    assert.deepEqual([c.garden.cut[f.id], lookAt(c.garden, GROVE, t, DAY)!.bloom], [1, true]);
    assert.equal(tend(c.garden, { do: "cut", i: GROVE }, 0, t, DAY, 0), "already");
    ok(c.garden, { do: "cut", i: GROVE }, t, 0, "2026-12-29");
    assert.equal(ok(g, { do: "dig", i: GROVE }, t).garden.seeds[f.id], f.id === "moon" ? 1 : 1);
    if (f.id !== "moon") ok(plot, { do: "packet", k: f.id, n: 1 });
  }
  assert.equal(new Set(GROWS.map((f) => f.id)).size, GROWS.length);
  assert.ok(FLOWERS.every((f) => !isTree(f.id)));
});
test("the moon tree can't be bought. It turns up once, when five others have flowered", () => {
  assert.equal(tend(plot, { do: "packet", k: "moon", n: 1 }, 9999, T0, DAY, 0), "locked");
  const book = Object.fromEntries(TREES.slice(0, MOONRISE - 1).map((f) => [f.id, DAY]));
  const four = ok({ ...plot, book, seeds: { rose: 1 } }, { do: "plant", i: 0, k: "rose" }).garden;
  assert.deepEqual([four.moon, four.seeds.moon], [false, undefined]);
  const five = ok({ ...four, book: { ...book, [TREES[MOONRISE - 1].id]: DAY } }, { do: "water", at: "all" }).garden;
  assert.deepEqual([five.moon, five.seeds.moon], [true, 1]);
  assert.equal(ok(five, { do: "water", at: "all" }).garden.seeds.moon, 1, "only the once");
});
test("fruit goes in the basket, and Georgie gets three goes at it a day", () => {
  for (const f of GROWS.filter((x) => x.fruit)) {
    const at = isTree(f.id) ? GROVE : 0, { g, t } = grown(f.id, plot, at), r = ok(g, { do: "gather", i: at }, t);
    assert.deepEqual([r.fruit, r.picked, r.garden.fruit[f.id]], [f.id, f.fruit!.n ?? 1, f.fruit!.n ?? 1]);
    assert.equal(ok(r.garden, { do: "eat", k: f.id }, t).fed, f.fruit!.hours);
  }
  let g: Garden = { ...plot, fruit: { apple: 5 } };
  assert.equal(tend(g, { do: "eat", k: "rose" }, 0, T0, DAY, 0), "locked");
  for (let i = 0; i < MEALS; i += 1) g = ok(g, { do: "eat", k: "apple" }).garden;
  assert.equal(tend(g, { do: "eat", k: "apple" }, 0, T0, DAY, 0), "already");
  assert.equal(g.fruit.apple, 5 - MEALS);
  assert.deepEqual(readGarden({ ...g, fruit: { apple: 2, rose: 4, triffid: 9 } }).fruit, { apple: 2 }, "nobody picks a rose off a rose");
  ok(g, { do: "eat", k: "apple" }, T0, 0, "2026-12-29");
});
test("the new ones do what they say", () => {
  const w = treed("wisteria");
  assert.equal(w.g.trees[0]!.wet, w.t + (72 + 24) * HOUR);
  const h = grown("hydrangea");
  assert.deepEqual([givesFor(h.g, h.t), givesFor(plot, T0)], [GIVES + 2, GIVES]);
  const s = grown("sunflower");
  assert.deepEqual([sunny(s.g, "juniper", s.t, DAY), sunny({ ...s.g, by: { day: DAY, who: ["juniper"] } }, "juniper", s.t, DAY), sunny(plot, "juniper", T0, DAY)], [1, 0, 0]);
  const b = grown("blackdahlia");
  assert.equal(covers(b.g, b.t + 90 * HOUR, "2026-12-30"), true, "dry or not");
  assert.equal(covers({ ...b.g, saved: "2026-12-28" }, b.t, "2026-12-30"), false);
  assert.equal(covers({ ...b.g, saved: "2026-12-28" }, b.t, "2027-01-04"), true, "once a week");
  assert.equal(covers(plot, T0, DAY), false);
});
test("gathering everything comes to exactly what tapping each one does", () => {
  const ids = ["rose", "peony", "strawberry", "bramble"];
  let g: Garden = { ...plot, seeds: { ...Object.fromEntries(ids.map((k) => [k, 1])), apple: 1 } };
  ids.forEach((k, i) => { g = ok(g, { do: "plant", i, k }).garden; });
  g = ok(g, { do: "plant", i: GROVE, k: "apple" }).garden;
  let t = T0;
  for (let n = 0; n < 400; n += 1) { g = ok(g, { do: "water", at: "all" }, t).garden; t += 6 * HOUR; }
  g = ok(g, { do: "water", at: "all" }, t).garden;
  const all = ok(g, { do: "harvest" }, t);
  let one = g, dust = 0, plants = 0;
  for (const i of [...ids.keys(), GROVE]) { const r = ok(one, { do: "gather", i }, t); one = r.garden; dust += r.dust; plants += 1; }
  assert.deepEqual(all.garden, one);
  assert.deepEqual([all.dust, all.haul!.plants, all.haul!.fruit], [dust, plants, one.fruit]);
  assert.equal(tend(all.garden, { do: "harvest" }, 0, t, DAY, 0), "nothing", "only the once");
  assert.ok(all.garden.took.n <= dailyMost(g, t));
  const dry = { ...g, beds: g.beds.map((b) => b && { ...b, wet: 0 }), trees: g.trees.map((b) => b && { ...b, wet: 0 }) };
  assert.equal(tend(dry, { do: "harvest" }, 0, t, DAY, 0), "nothing");
  assert.equal(parched(dry, t, DAY).length, 5);
  assert.equal(ok(ok(dry, { do: "water", at: "all" }, t).garden, { do: "harvest" }, t).haul!.plants, 5);
  assert.equal(tend(NO_GARDEN, { do: "harvest" }, 0, t, DAY, 0), "locked");
});
