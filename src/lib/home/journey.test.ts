import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join as path } from "node:path";
import { test } from "node:test";
import { crewOf, keepsOf, play, readBag, START_BAG, statsOf, type Act, type Bag, type Facts } from "./bag";
import { CRITTERS, GOODS, inSlot, item, owns, toGet } from "./goods";
import { kinOf, NO_SKILLS, SKILLS, TOP_KIN, TOP_SKILL } from "./growth";
import { CHARMS, COST, FIND_IDS, FINDS, legDone, legOf, LEGS, legsDone, nerve, nextStop, openTo, rich, ROAD, saidOf, SUITS, suited, TOP_GEAR, TREAT, TREAT_TAKES, worth, wornOf } from "./journey";
import { allDone, LETTERS } from "./letters";
import { dress, readLook } from "./shape";
import { away, chance, charmLine, LENGTHS, oddsOf, packLine, PACKS, PLACES, type Crew, type Hours } from "./trips";

const ROOT = path(import.meta.dirname, "../../..");
const SOMEBODY: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "x" };
const BOSS: Facts = { ...SOMEBODY, owner: true };
const T0 = Date.UTC(2026, 11, 28, 18);
const bag = (more: Partial<Bag> = {}) => readBag({ ...START_BAG, trips: 1, ...more });
const must = (b: Bag, a: Act, f = SOMEBODY, now = T0, roll = 0.5) => { const r = play(b, a, f, now, roll); assert.ok(r.ok, `${JSON.stringify(a)}: ${JSON.stringify(r)}`); return r; };
const wont = (b: Bag, a: Act, f = SOMEBODY, now = T0) => { const r = play(b, a, f, now, 0.5); assert.ok(!r.ok, JSON.stringify(a)); return r.error; };
const upTo = (n: number) => Object.fromEntries(ROAD.slice(0, n).map((p) => [p, 3]));

test("six chapters of four, every place in exactly one, and everything has its picture", () => {
  assert.deepEqual(LEGS.map((l) => [l.n, l.places.length]), [1, 2, 3, 4, 5, 6].map((n) => [n, 4]));
  assert.deepEqual([...new Set(ROAD)].length, 24);
  assert.deepEqual(PLACES.map((p) => p.id), ROAD);
  assert.deepEqual(LETTERS.map((l) => l.place), ROAD, "the letters are in the order he takes them");
  for (const l of LEGS) { assert.ok(item(l.prize) && item(l.prize)!.need.chapter === l.n, l.prize); assert.ok(l.why.length > 40 && l.end.length > 60 && !/—/.test(l.why + l.end)); }
  for (const k of FIND_IDS) assert.ok(existsSync(path(ROOT, `public/finds/${k}.webp`)) && FINDS[k].name, k);
  assert.deepEqual(LEGS.map((l) => l.find), FIND_IDS, "one kind of find to a chapter");
  for (const p of ROAD) { assert.ok(CHARMS[p], p); assert.equal(SUITS[p].length, 5, p); for (const x of SUITS[p]) assert.ok(item(x), `${p} wants ${x}`); }
  // Every chapter prize and every thing that suits somewhere has something to draw.
  const mini = ["mini", "wheels", "auras", "hats", "tops", "backs"].map((f) => readFileSync(path(ROOT, `src/scene/${f}.js`), "utf8")).join("\n");
  const packs = readFileSync(path(ROOT, "src/scene/packs.js"), "utf8");
  for (const g of GOODS.filter((x) => ["hat", "top", "wheel", "aura"].includes(x.slot) && x.need.chapter)) assert.match(mini, new RegExp(`\\b${g.id.split(":")[1]}\\b`), g.id);
  for (const g of inSlot("pack")) assert.ok(packs.includes(`  ${g.id.split(":")[1]}(g, k, tick)`) && PACKS[g.id.split(":")[1]], g.id);
});
test("one place at a time, and nobody loses a place they've already been to", () => {
  assert.ok(openTo("pines", {}) && !openTo("lake", {}) && !openTo("lake", { pines: 2 }) && openTo("lake", { pines: 3 }) && !openTo("village", { pines: 3 }));
  assert.ok(openTo("moon", { moon: 1 }), "been there before the chapters came along");
  assert.ok(openTo("moon", {}, true) && !openTo("narnia", {}, true));
  assert.equal(nextStop({}), "pines");
  assert.equal(nextStop({ pines: 3, village: 3 }), "lake", "skipped ones come first");
  assert.equal(nextStop(upTo(24)), null);
  assert.deepEqual([legsDone(upTo(3)), legsDone(upTo(4)), legsDone(upTo(24))], [[], [1], [1, 2, 3, 4, 5, 6]]);
  assert.equal(wont(bag(), { do: "trip", to: "lake", pal: "", h: 1, pack: "satchel" }), "locked");
  assert.equal(wont(bag({ been: upTo(4) }), { do: "trip", to: "rail", pal: "", h: 1, pack: "satchel" }), "locked");
  assert.ok(play(bag(), { do: "trip", to: "moon", pal: "", h: 1, pack: "satchel" }, BOSS, T0, 0.5).ok, "the boss can look anywhere");
});
test("the whole journey, start to finish, on the server's rules alone", () => {
  let b = readBag(undefined);
  let now = T0;
  const opened: string[] = [];
  const won: number[] = [];
  let trips = 0;
  while (!allDone(b.been)) {
    const to = nextStop(b.been)!;
    // Nothing further on is open yet, whoever asks nicely.
    for (const p of ROAD.slice(ROAD.indexOf(to) + 1)) assert.equal(openTo(p, b.been), false, p);
    const h: Hours = trips % 3 === 0 ? 8 : 4;
    const off = must(b, { do: "trip", to, pal: "", h, pack: "satchel", charm: keepsOf(b).at(-1) ?? "" }, SOMEBODY, now, (trips * 0.37) % 1);
    if (trips === 0) assert.equal(off.bag.trip!.back - now, 10 * 60_000, "ten minutes, the first time");
    now = off.bag.trip!.back;
    const back = must(readBag(JSON.parse(JSON.stringify(off.bag))), { do: "home" }, SOMEBODY, now, (trips * 0.61) % 1);
    if (back.gave.opened) opened.push(back.gave.opened);
    if (back.gave.chapter) { won.push(back.gave.chapter); assert.equal(back.gave.prize, LEGS[back.gave.chapter - 1].prize); assert.ok(back.gave.eggs! >= 1 && back.gave.finds! >= 6); assert.ok(owns(back.gave.prize!, statsOf(back.bag, SOMEBODY))); }
    assert.equal(back.gave.find, legOf(to).find);
    b = back.bag;
    trips += 1;
    assert.ok(trips < 80, "it ends");
  }
  assert.deepEqual(opened, ROAD.slice(1));
  assert.deepEqual(won, [1, 2, 3, 4, 5, 6]);
  assert.ok(trips >= 36 && trips <= 72, `${trips} trips`);
  assert.equal(keepsOf(b).length, 24);
  // By then he's found enough to have one thing at the very top, and not enough for everything.
  const spent = Object.values(COST).reduce((t, c) => { for (const [k, n] of Object.entries(c.finds)) t[k] = (t[k] ?? 0) + n; return t; }, {} as Record<string, number>);
  for (const [k, n] of Object.entries(spent)) assert.ok(b.finds[k as "amber"]! >= n, `${k}: ${b.finds[k as "amber"]} of ${n}`);
  assert.equal(toGet(item("pack:mailbag")!, statsOf(bag(), SOMEBODY)).how, "Finish chapter 6 of Georgie's journey");
});
test("chapters further out ask more and give more", () => {
  const c = (to: string, more: Partial<Crew> = {}): Crew => ({ pal: "", kin: 1, pack: "satchel", packAt: 1, skills: NO_SKILLS, to, charm: "", charmAt: 1, suit: 0, been: upTo(24), ...more });
  for (let i = 1; i < 6; i += 1) {
    const [a, z] = [LEGS[i - 1].places[0], LEGS[i].places[0]];
    assert.ok(rich(z) > rich(a) && nerve(z) < nerve(a) && oddsOf(4, c(z)).dust > oddsOf(4, c(a)).dust && oddsOf(8, c(z)).egg > oddsOf(8, c(a)).egg);
  }
  assert.ok(nerve("moon") >= 0.4, "but never hopeless");
  // While a letter's still to deliver, the first two chapters are quick. After that they take as long as anywhere.
  assert.deepEqual([{}, { pines: 3 }].map((been) => away(4, c("pines", { been, packAt: 1, pack: "lamp" }))), [2 * 3600_000, 4 * 3600_000]);
  assert.equal(away(4, c("desert", { been: {}, pack: "lamp" })), 4 * 3600_000);
});
test("building things up: it takes what it says, does what it says, and stops at five", () => {
  const rich2 = bag({ dust: 5000, been: upTo(4), finds: Object.fromEntries(FIND_IDS.map((k) => [k, 200])) });
  let b = rich2;
  for (let lv = 2; lv <= TOP_GEAR; lv += 1) {
    const was = b;
    const r = must(b, { do: "build", id: "pack:satchel" });
    assert.equal(r.gave.level, lv);
    assert.equal(was.dust - r.bag.dust, COST[lv].dust);
    for (const k of FIND_IDS) assert.equal((was.finds[k] ?? 0) - (r.bag.finds[k] ?? 0), COST[lv].finds[k] ?? 0);
    b = readBag(JSON.parse(JSON.stringify(r.bag)));
  }
  assert.equal(wont(b, { do: "build", id: "pack:satchel" }), "already");
  assert.equal(wont(rich2, { do: "build", id: "pack:chest" }), "locked", "not his");
  assert.equal(wont(rich2, { do: "build", id: "keep:moon" }), "locked", "nobody's given him that yet");
  assert.equal(wont(rich2, { do: "build", id: "hat:crown" }), "locked");
  assert.equal(wont(bag({ dust: 5000, been: upTo(4), finds: { amber: 7 } }), { do: "build", id: "keep:pines" }), "dust");
  assert.equal(must(rich2, { do: "build", id: "keep:pines" }).bag.gear["keep:pines"], 2);
  assert.deepEqual(readBag({ gear: { "pack:satchel": 99, "pack:rocket": 3, "keep:lake": 1, "keep:peaks": 4, "hat:crown": 5, junk: 2 } } as never).gear, { "pack:satchel": 5, "keep:peaks": 4 });
  assert.deepEqual(readBag({ finds: { amber: 3.7, brass: -2, gold: 9, iron: "8" } } as never).finds, { amber: 3 });
  // Every level of everything is better than the one before, and the words say so.
  for (const [k, g] of [...Object.entries(PACKS), ...Object.entries(CHARMS)]) for (let lv = 2; lv <= TOP_GEAR; lv += 1) assert.ok(worth(g, lv) >= worth(g, lv - 1) && (g.perk === "finds" || worth(g, lv) > worth(g, lv - 1)), `${k} ${lv}`);
  assert.equal(new Set([1, 2, 3, 4, 5].map((n) => packLine("ranger", n))).size, 5);
  assert.match(charmLine("volcano", 1), /14% better when he's brave/);
  for (const g of [...Object.values(PACKS), ...Object.values(CHARMS)]) assert.ok(saidOf(g, 5).includes("5"));
});
test("what's in his pocket and what he's got on really help, and nobody can say they're wearing what they aren't", () => {
  const b = bag({ been: upTo(9), got: ["hat:cowboy", "eyes:shades"] });
  const c = (charm = "", suit = 0) => crewOf(b, "", "lamp", "desert", charm, suit);
  assert.equal(Math.round((chance("courage", c("peaks")) - chance("courage", c())) * 100), 8);
  assert.equal(Math.round((chance("speed", c("", 3)) - chance("speed", c())) * 100), 15);
  assert.ok(oddsOf(4, c("desert")).dust > oddsOf(4, c()).dust && oddsOf(4, c("ghost")).finds === oddsOf(4, c()).finds + 1);
  assert.equal(wont(b, { do: "trip", to: "desert", pal: "", h: 4, pack: "satchel", charm: "moon" }), "locked");
  assert.equal(wont(b, { do: "trip", to: "desert", pal: "", h: 4, pack: "satchel", charm: "junk" }), "locked");
  const off = must(b, { do: "trip", to: "desert", pal: "", h: 4, pack: "satchel", charm: "pines" }, { ...SOMEBODY, worn: ["hat:cowboy", "eyes:shades", "wheel:wood", "finish:lava", "top:flame"] });
  assert.deepEqual([off.bag.trip!.charm, off.bag.trip!.suit], ["pines", 3], "three's the most that counts");
  assert.equal(must(b, { do: "trip", to: "desert", pal: "", h: 4, pack: "satchel" }).bag.trip!.suit, 0);
  assert.deepEqual(wornOf({ hat: "cowboy", eyes: "shades" }), ["eyes:shades", "hat:cowboy"]);
  assert.deepEqual(suited("desert", ["hat:crown"]), []);
  // However good he gets, it's never certain, never instant, and never a dust machine.
  const best: Crew = { pal: "black-wolf", kin: TOP_KIN, pack: "mailbag", packAt: 5, skills: Object.fromEntries(SKILLS.map((k) => [k, TOP_SKILL])) as typeof NO_SKILLS, to: "moon", charm: "moon", charmAt: 5, suit: 3, been: upTo(24) };
  for (const k of SKILLS) assert.ok(chance(k, best) <= 0.95);
  for (const l of LENGTHS) assert.ok(away(l.h, best) >= l.h * 3600_000 * 0.4 && oddsOf(l.h, best).egg <= 0.9);
  const day = Math.max(...LENGTHS.flatMap((l) => CRITTERS.flatMap((x) => Object.keys(PACKS).map((pack) => { const who = { ...best, pal: x.id, pack }; return (oddsOf(l.h, who).dust * 86_400_000) / away(l.h, who); }))));
  assert.ok(day < 1200, `${Math.round(day)} dust a day, at the very most, with a trip every waking minute`);
});
test("something shiny for a critter helps it grow, and costs what it says", () => {
  const b = bag({ critters: { "alley-fox": 1 }, finds: { amber: 7, iron: 2 } });
  const one = must(b, { do: "treat", critter: "alley-fox", find: "amber" });
  assert.deepEqual([one.bag.finds.amber, one.bag.kin["alley-fox"], one.gave.grew], [7 - TREAT_TAKES, TREAT.amber, undefined]);
  assert.equal(must(one.bag, { do: "treat", critter: "alley-fox", find: "amber" }).gave.grew, 2);
  assert.equal(wont(b, { do: "treat", critter: "alley-fox", find: "iron" }), "dust");
  assert.equal(wont(b, { do: "treat", critter: "black-wolf", find: "amber" }), "locked");
  assert.equal(wont(bag({ critters: { "alley-fox": 1 }, kin: { "alley-fox": 900 }, finds: { amber: 9 } }), { do: "treat", critter: "alley-fox", find: "amber" }), "already");
  assert.equal(kinOf(900).level, TOP_KIN);
});
test("how built up his pack looks comes from the bag, never from whoever's asking", () => {
  const s = statsOf(bag({ gear: { "pack:satchel": 3 } }), SOMEBODY);
  assert.equal(dress(readLook({ kit: { pack: "satchel", home: true, lv: 5 } }), s).kit.lv, 3);
  assert.equal(dress(readLook({ kit: { pack: "satchel", home: true, lv: 5 } }), statsOf(bag(), SOMEBODY)).kit.lv, undefined);
  assert.equal(dress(readLook({ kit: { pack: "satchel", home: true } }), s).mini.kit?.lv, 3);
  assert.ok(legDone(LEGS[0], upTo(4)));
});
