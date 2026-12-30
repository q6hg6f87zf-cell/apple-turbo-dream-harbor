import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOf, play, readBag, START_BAG, statsOf, type Bag, type Facts } from "./bag";
import { GOODS, item, owns, type Stats } from "./goods";
import { handful, inReach, nearly, NO_PICK, OFF, pickFor, pickOf, priceOf, readGoal, readPicked, WINDOW } from "./shop";
import { readSettings, START_SETTINGS } from "./settings";

const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" };
const NOW = Date.parse("2027-01-04T20:00:00Z");
const DAY = dayOf(NOW);
const S: Stats = statsOf(START_BAG, F);
const next = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

test("there's one pick a day, the same for everybody, and it's a long while before one comes round again", () => {
  assert.equal(pickOf(DAY).id, pickOf(DAY).id);
  const start = "2027-03-01";
  const n = Math.floor(Date.parse(`${start}T12:00:00Z`) / 864e5) % WINDOW.length;
  const round = Array.from({ length: WINDOW.length }, (_, i) => pickOf(next(start, i - n)).id);
  assert.equal(new Set(round).size, WINDOW.length, "every one gets its day before any gets a second");
  assert.ok(WINDOW.length > 90, `${WINDOW.length} days' worth`);
  for (const g of WINDOW) assert.ok(g.need.dust! >= 50, g.id);
});
test("somebody who's already got it is shown something they haven't", () => {
  const one = pickOf(DAY);
  const mine = { ...S, got: [one.id] };
  const other = pickFor(DAY, mine, NO_PICK);
  assert.notEqual(other.id, one.id);
  assert.ok(!owns(other.id, mine));
  assert.equal(pickFor(DAY, { ...S, owner: true }, NO_PICK).id, one.id, "Brent sees what everybody's talking about");
  assert.equal(pickFor(DAY, { ...S, got: WINDOW.map((g) => g.id) }, NO_PICK).id, one.id, "and so does somebody who's bought the lot");
});
test("it's a fifth off, and nothing else is", () => {
  const one = pickOf(DAY);
  assert.equal(priceOf(one, DAY, S, NO_PICK), Math.round(one.need.dust! * (1 - OFF)));
  for (const g of GOODS) if (g.id !== one.id) assert.equal(priceOf(g, DAY, S, NO_PICK), g.need.dust, g.id);
});
test("the server charges what the window says, and only the once", () => {
  const one = pickOf(DAY);
  const b: Bag = { ...START_BAG, dust: 5000 };
  const r = play(b, { do: "buy", item: one.id }, F, NOW, 0);
  assert.ok(r.ok);
  assert.equal(r.bag.dust, 5000 - Math.round(one.need.dust! * 0.8));
  assert.deepEqual(r.bag.picked, { day: DAY, id: one.id });
  assert.equal(pickFor(DAY, statsOf(r.bag, F), r.bag.picked).id, one.id, "it stays in the window for the day");
  // Everything else is full price for the rest of the day, however many they buy.
  for (const g of WINDOW.filter((x) => x.id !== one.id)) assert.equal(priceOf(g, DAY, statsOf(r.bag, F), r.bag.picked), g.need.dust, g.id);
  const second = play(r.bag, { do: "buy", item: "hat:party" }, F, NOW, 0);
  assert.ok(second.ok && second.bag.dust === r.bag.dust - 30 && second.bag.picked.id === one.id);
  // And there's a new one tomorrow.
  const later = NOW + 864e5;
  const fresh = pickFor(dayOf(later), statsOf(r.bag, F), r.bag.picked);
  const again = play(r.bag, { do: "buy", item: fresh.id }, F, later, 0);
  assert.ok(again.ok && again.bag.dust === r.bag.dust - Math.round(fresh.need.dust! * 0.8));
});
test("being just short at full price is enough for the pick, and not for anything else", () => {
  const one = pickOf(DAY);
  const off = Math.round(one.need.dust! * 0.8);
  assert.ok(play({ ...START_BAG, dust: off }, { do: "buy", item: one.id }, F, NOW, 0).ok);
  assert.deepEqual(play({ ...START_BAG, dust: off - 1 }, { do: "buy", item: one.id }, F, NOW, 0), { ok: false, error: "dust" });
  assert.deepEqual(play({ ...START_BAG, dust: 5000 }, { do: "buy", item: "hat:crown" }, F, NOW, 0), { ok: false, error: "locked" });
});
test("somebody can own every single thing without losing the first ones", () => {
  const all = GOODS.filter((g) => g.need.dust !== undefined).map((g) => g.id);
  assert.equal(readBag({ ...START_BAG, got: all }).got.length, all.length);
});
test("what's in the bag is checked on the way in", () => {
  assert.deepEqual(readPicked({ day: "2027-01-04", id: "hat:wizard" }), { day: "2027-01-04", id: "hat:wizard" });
  for (const bad of [null, "x", { day: "soon", id: "hat:wizard" }, { day: "2027-01-04", id: "hat:nope" }]) assert.deepEqual(readPicked(bad), NO_PICK);
  assert.deepEqual(readBag({ dust: 5 }).picked, NO_PICK, "bags from before there was a window");
});
test("what they can get now is only ever that", () => {
  const list = inReach(100, DAY, { ...S, got: ["hat:party"] }, NO_PICK);
  assert.ok(list.length > 50);
  for (const g of list) assert.ok(g.need.dust! <= 125 && g.id !== "hat:party", g.id);
  assert.equal(inReach(0, DAY, S, NO_PICK).length, 0);
  const few = handful(list, DAY);
  assert.equal(few.length, 8);
  assert.equal(new Set(few.map((g) => g.slot)).size, 8, "one of each kind, not eight hats");
  assert.notDeepEqual(few.map((g) => g.id), handful(list, next(DAY, 1)).map((g) => g.id));
  assert.equal(handful(list.slice(0, 3), DAY).length, 3);
});
test("the nearest thing to earning is the nearest one", () => {
  assert.equal(nearly(S), null, "nothing to say to somebody who's just turned up");
  assert.equal(nearly({ ...S, run: 420, hop: 6 })?.g.need.run, 500);
  const near = nearly({ ...S, points: 480 });
  assert.equal(near?.g.need.points, 500);
  assert.ok(near!.done > 0.9 && near!.done < 1);
});
test("what they're saving for is kept with their own things, and it has to be real", () => {
  assert.equal(START_SETTINGS.goal, "");
  assert.equal(readSettings({ goal: "house:castle" }).goal, "house:castle");
  assert.equal(readSettings({ ...readSettings({ goal: "house:castle" }), lang: "fr" }).goal, "house:castle");
  for (const bad of ["house:nope", "hat:none", 4, null, { id: "x" }]) assert.equal(readGoal(bad), "");
  assert.ok(item("house:castle"));
});
