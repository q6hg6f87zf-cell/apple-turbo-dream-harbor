import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { play, readBag, START_BAG, type Facts } from "./bag";
import { CRITTERS } from "./goods";
import { around, BETTER, dearest, HABITS, HABIT_IDS, habitsBrief, habitsShown, isHabit, knackOf, mark, news, NO_HABITS, NO_TALLY, partOf, readHabits, readQuirks, ready, whichHabit, type HabitId, type Habits, type Knack } from "./habits";
import { FAQ } from "../../app/faq";
import { MANUAL } from "./manual";
import { meant, understand } from "./play";
import { decide, type Around } from "./roam";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const read = (f: string) => readFileSync(path.join(ROOT, f), "utf8");
const day = (n: number) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
const ALL = Object.fromEntries(HABIT_IDS.map((id) => [id, 500])) as typeof NO_TALLY;
const having = (o: Partial<Habits["has"]>): Habits => ({ ...NO_HABITS, has: o });

test("every habit has a play, a story, and a line for each step of getting good at it", () => {
  const plays = [...read("src/scene/habits.js").matchAll(/^ {2}(?:async )?(\w+)\(a\) \{/gm)].map((m) => m[1]);
  assert.deepEqual(plays.sort(), [...HABIT_IDS].sort());
  const tales = [...read("src/scene/tales.js").matchAll(/^ {2}(\w+): \{ place: /gm)].map((m) => m[1]);
  assert.deepEqual(tales.sort(), [...HABIT_IDS].sort());
  for (const id of HABIT_IDS) {
    const h = HABITS[id];
    assert.equal(h.id, id);
    assert.equal(h.why(9, "alley fox").length, 3);
    for (const s of [h.name, h.does, h.hint, ...h.why(9, "alley fox"), ...h.lines]) assert.ok(s.length > 6 && !/undefined|NaN|—/.test(s), `${id}: ${s}`);
    for (const k of [0, 1, 2]) assert.equal(meant(`b:${id}${k}`), h.lines[k as Knack]);
    assert.ok(h.needs >= 3, `${id} would turn up before he'd had time to notice anything`);
  }
  assert.equal(new Set(HABIT_IDS.map((id) => HABITS[id].name)).size, HABIT_IDS.length);
  assert.equal(meant("b:nonsense1"), "");
});
test("he can copy any critter there is", () => {
  const src = read("src/scene/habits.js");
  const like = src.slice(src.indexOf("const LIKE = {"), src.indexOf("};", src.indexOf("const LIKE = {")));
  for (const c of CRITTERS) assert.match(like, new RegExp(`['\\s]${c.id}'?: \\[`), `no ears for the ${c.name}`);
});
test("there's a picture of him at every step of every one", () => {
  const src = read("src/scene/habits.js");
  const at = src.slice(src.indexOf("const MOMENT = {"));
  for (const id of HABIT_IDS) assert.equal((at.match(new RegExp(`\\b${id}: \\[(\\[[^\\]]*\\](?:, )?){3}\\]`)) ?? []).length, 2, id);
});
test("never more than one in a day, and each takes a bit longer than the last", () => {
  let h = NO_HABITS;
  const got: HabitId[] = [];
  for (let d = 0; d < 14; d += 1) {
    const r = around(h, ALL, 12, day(d));
    if (r.fresh) got.push(r.fresh);
    h = r.habits;
    assert.equal(around(h, ALL, 12, day(d)).fresh, null);
    assert.equal(around(h, ALL, 12, day(d)).habits, h, "nothing to save the second time");
  }
  // Late nights and early mornings are only ever counted here, so somebody who's never up late never gets the nightcap.
  assert.deepEqual([...got].sort(), HABIT_IDS.filter((id) => id !== "nightcap" && id !== "mug").sort());
  const t = { ...NO_TALLY, map: HABITS.map.needs };
  assert.equal(ready(NO_HABITS, t), "map");
  assert.equal(ready(having({ hat: { at: day(0) }, can: { at: day(1) } }), t), null);
  assert.equal(ready(having({ hat: { at: day(0) }, can: { at: day(1) } }), { ...NO_TALLY, map: Math.ceil(HABITS.map.needs * 1.5) }), "map");
});
test("late nights bring on the nightcap, a day at a time", () => {
  let h = NO_HABITS;
  let d = 0;
  while (!h.has.nightcap && d < 40) { for (const hour of [23, 23, 0, 3]) h = around(h, NO_TALLY, hour, day(d)).habits; assert.equal(h.days.late, d + 1); d += 1; }
  assert.equal(d, HABITS.nightcap.needs);
  assert.deepEqual([22, 23, 0, 3, 4, 5, 7, 8, 12].map(partOf), [null, "late", "late", "late", null, "early", "early", null, null]);
  assert.equal(mark(h, "late", day(d - 1)), h);
});
test("he gets better at it on the third day and the tenth", () => {
  assert.deepEqual([0, 1, 2, 3, 9, 10, 400].map((n) => knackOf(day(0), day(n))), [0, 0, 0, 1, 1, 2, 2]);
  assert.deepEqual([...BETTER], [3, 10]);
});
test("nobody hears about it before his own person, and nobody ever hears why", () => {
  const h: Habits = { ...NO_HABITS, days: { late: 41, early: 17, water: 23 }, last: { late: day(8), early: day(8), water: day(8) }, has: { nightcap: { at: day(0), seen: 1 }, mug: { at: day(8) }, hat: { at: day(1), seen: 1, off: 1 }, copycat: { at: day(2), seen: 1 } } };
  const out = habitsShown(h, { "alley-fox": 9, ladybug: 2, nobody: 90 }, day(9));
  assert.deepEqual(out, [{ id: "nightcap", k: 1 }, { id: "copycat", k: 1, pal: "alley-fox" }]);
  assert.equal(news(h), "mug");
  const sent = JSON.stringify(out);
  for (const secret of ["41", "17", "23", day(0), day(8), "late", ...HABIT_IDS.flatMap((id) => [HABITS[id].hint, ...HABITS[id].why(5, "x")])]) assert.ok(!sent.includes(secret), secret);
  assert.deepEqual(habitsShown(h, {}, day(9)).map((q) => q.id), ["nightcap"], "nobody to copy, nothing to do");
  // Where somebody else's Georgie goes out of the server, it's only ever that short version.
  for (const f of ["src/lib/home/accounts.server.ts", "src/lib/home/romp.server.ts"]) {
    const src = read(f);
    assert.match(src, /habitsShown\(/);
    assert.doesNotMatch(src, /habitsBrief|tallyOf|\.why\(|\.hint\b|HABITS\b/, f);
  }
  // What sets each one off isn't in anything everybody can read.
  const open = [...MANUAL.flatMap((m) => [m.name, m.what, ...m.how]), ...FAQ.map((q) => q.a)].join("\n");
  for (const id of HABIT_IDS) for (const s of [HABITS[id].hint, ...HABITS[id].why(5, "x")]) assert.ok(!open.includes(s), s);
  assert.doesNotMatch(open, /nightcap|past his bedtime|up late/i);
});
test("Tyrone knows where they came from, and that it's private", () => {
  const h = having({ stones: { at: day(0), seen: 1 }, hat: { at: day(3), seen: 1, off: 1 } });
  const b = habitsBrief(h, { ...NO_TALLY, stones: 22, map: 50 }, {}, day(5));
  assert.match(b, /private/i);
  assert.match(b, /22 critters/);
  assert.match(b, /asked him not to/);
  assert.match(b, /Don't say which/);
  assert.match(habitsBrief(NO_HABITS, NO_TALLY, {}, day(1)), /hasn't picked any up/);
});
test("whatever comes in, it reads as something sensible", () => {
  for (const v of [null, 5, "x", [], { has: { nightcap: 1, mug: { at: "soon" }, evil: { at: day(1) } }, days: { late: -4, early: "9" } }]) assert.deepEqual(readHabits(v), NO_HABITS);
  const h = having({ map: { at: day(1), seen: 1, off: 1 } });
  assert.deepEqual(readHabits(JSON.parse(JSON.stringify(h))), h);
  assert.deepEqual(readQuirks([{ id: "map", k: 7, pal: "nobody" }, { id: "evil", k: 1 }, null, 4]), [{ id: "map", k: 0 }]);
  assert.ok(isHabit("map") && !isHabit("constructor") && !isHabit(null));
  assert.equal(dearest({ ladybug: 3, "alley-fox": 3.5 }), "alley-fox");
});
test("picking one up and being asked to stop, through the same door as everything else", () => {
  const now = Date.UTC(2027, 0, 5, 20);
  const f = { points: 0, lives: [], drop: null, owner: false } as unknown as Facts;
  let b = play(START_BAG, { do: "around", hour: 12, tally: { ...NO_TALLY, cards: 40 } }, f, now, 0.5);
  assert.ok(b.ok && b.gave.habit === "cards");
  assert.equal(play(b.bag, { do: "around", hour: 12, tally: ALL }, f, now, 0.5).ok, false, "two in a day");
  assert.equal(play(b.bag, { do: "habit", id: "map" }, f, now, 0.5).ok, false, "not one he's got");
  const seen = play(b.bag, { do: "habit", id: "cards" }, f, now, 0.5);
  assert.ok(seen.ok && seen.bag.habits.has.cards!.seen && !seen.bag.habits.has.cards!.off);
  const off = play(seen.bag, { do: "habit", id: "cards", off: true }, f, now, 0.5);
  assert.ok(off.ok && off.bag.habits.has.cards!.off);
  const again = play(off.bag, { do: "habit", id: "cards" }, f, now, 0.5);
  assert.ok(again.ok && again.bag.habits.has.cards!.off, "looking at it again doesn't start him off again");
  const on = play(off.bag, { do: "habit", id: "cards", off: false }, f, now, 0.5);
  assert.ok(on.ok && !on.bag.habits.has.cards!.off && on.bag.habits.has.cards!.at === seen.bag.habits.has.cards!.at);
  assert.deepEqual(readBag(JSON.parse(JSON.stringify(on.bag))).habits, on.bag.habits);
  assert.ok(!play(START_BAG, { do: "around", hour: 12 }, f, now, 0.5).ok, "nothing to pick up, nothing to save");
  b = off;
});
test("which one he feels like doing", () => {
  const list = [{ id: "nightcap", k: 0 }, { id: "mug", k: 0 }, { id: "cards", k: 0 }] as const;
  let x = 0.123;
  const dice = () => (x = (x * 7.13 + 0.317) % 1);
  const often = (hour: number) => { const c: Record<string, number> = {}; for (let i = 0; i < 3000; i += 1) { const q = whichHabit([...list], hour, "cards", dice)!; c[q.id] = (c[q.id] ?? 0) + 1; } return c; };
  assert.ok(!often(12).cards, "never the same one twice running");
  assert.ok(often(23).nightcap > often(23).mug * 2);
  assert.ok(often(7).mug > often(7).nightcap * 0.9 && often(11).mug > often(11).nightcap * 2);
  assert.equal(whichHabit([], 9, "", dice), null);
  assert.equal(whichHabit([list[0]], 9, "nightcap", dice)!.id, "nightcap", "he's only got the one");
});
test("on the Home Screen he does them where there's room, and not all day long", () => {
  const perches = [{ id: "dock", kind: "dock" as const, l: 30, r: 398, y: 792 }, { id: "play", kind: "app" as const, l: 133, r: 195, y: 556 }];
  const a: Around = { perches, at: "play", x: 160, spirit: "fine", hour: 14, live: false, calls: [], last: [], habits: true };
  let x = 0.42;
  const dice = () => (x = (x * 9.301 + 0.4973) % 1);
  let n = 0;
  for (let i = 0; i < 4000; i += 1) { const p = decide(a, dice); if (p.do !== "habit") continue; n += 1; assert.equal(p.to, "dock"); assert.ok(p.x >= 92 && p.x <= 336); }
  assert.ok(n > 200);
  for (let i = 0; i < 2000; i += 1) { assert.notEqual(decide({ ...a, habits: false }, dice).do, "habit"); assert.notEqual(decide({ ...a, last: ["habit", "look", "sit"] }, dice).do, "habit"); }
});
test("asked for one in anybody's words, if he's got it", () => {
  const got: HabitId[] = ["stones", "mallow", "hat"];
  for (const [s, id] of [["stack some stones", "stones"], ["toast a marshmallow", "mallow"], ["ponte el sombrero", "hat"], ["empile des cailloux", "stones"], ["do one of your habits", ""], ["haz una costumbre", ""]] as const) assert.deepEqual(understand(s, [], got), { do: "habit", id }, s);
  assert.equal(understand("stack some stones", [], []).do, "tell");
  assert.deepEqual(understand("dance for me", [], got), { do: "tell", id: "dance" });
  assert.deepEqual(understand("go see the rocks", [{ id: "rocks", kind: "use", name: "Boulders" }, { id: "alley-fox", kind: "meet", name: "Alley Fox" }], []).do, "tell");
});
