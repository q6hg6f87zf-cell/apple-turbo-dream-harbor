import assert from "node:assert/strict";
import { test } from "node:test";
import { arcadeMost, ARCADE, ARCADE_DAILY, GAME_DUST, GAME_TIME, JARS_TOP, play, readBag, START_BAG, statsOf, type Facts } from "./bag";
import { owns, toGet, item } from "./goods";
import { arrive, begin, perch, PLACES, placeAt, scoop, step, TOP, worth, type Go } from "../../scene/jars-rules.js";

const NOW = Date.parse("2027-01-05T18:00:00Z");
const FACTS = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" } as unknown as Facts;
/** The same dice every time. */
const dice = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ring = (x: number, y: number, r: number) => Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * 6.283) * r, y + Math.sin((i / 14) * 6.283) * r]);
const go = (w: Go, secs: number) => { const said: string[] = []; for (let i = 0; i < secs * 60 && w.state === "on"; i += 1) said.push(...step(w, 1 / 60)); return said; };

test("the arcade pays 87 a day, every game together, and not a speck more", () => {
  assert.equal(ARCADE_DAILY, 87);
  let bag = { ...START_BAG };
  let got = 0;
  for (const [game, score] of [["jars", 400], ["hop", 60], ["run", 900], ["trail", 20], ["jars", 400]] as const) {
    const r = play(bag, { do: "game", game, score }, FACTS, NOW, 0.5);
    assert.ok(r.ok);
    got += r.gave.dust ?? 0;
    bag = r.bag;
  }
  assert.equal(got, 87);
  assert.equal(bag.played.dust, 87);
  const more = play(bag, { do: "game", game: "jars", score: 500 }, FACTS, NOW, 0.5);
  assert.ok(more.ok && more.gave.dust === 0 && more.bag.jars === 500, "the height still counts");
  const next = play(bag, { do: "game", game: "jars", score: 90 }, FACTS, NOW + 86_400_000, 0.5);
  assert.ok(next.ok && next.gave.dust === 15, "and it starts again tomorrow");
  assert.equal(arcadeMost(START_BAG, NOW), 87);
});

test("what a climb pays, and that it can't be quicker than he can go", () => {
  assert.equal(GAME_DUST.jars(5), 0);
  assert.equal(GAME_DUST.jars(60), 10);
  assert.equal(GAME_DUST.jars(150), 25);
  assert.equal(GAME_DUST.jars(5000), 25);
  assert.equal(JARS_TOP, TOP, "the page and the server have to agree on how fast he can go");
  const w = begin({ rand: dice(5) });
  w.begun = true;
  let most = 0;
  for (let i = 0; i < 60 * 30; i += 1) { w.L = w.R = 26; w.tilt = w.turn = w.x = w.go = 0; w.sat = []; step(w, 1 / 60); most = Math.max(most, w.v); }
  assert.ok(most <= TOP);
  assert.ok(w.t * 1000 >= GAME_TIME.jars(Math.floor(w.top)), "flat out the whole way is still allowed");
});

test("his best is kept, and it opens what it should", () => {
  assert.ok(ARCADE.includes("jars"));
  assert.equal(readBag({ jars: 212 }).jars, 212);
  assert.equal(readBag({}).jars, 0);
  const at = (jars: number) => statsOf({ ...START_BAG, jars }, { points: 0, lives: 0, owner: false });
  assert.equal(owns("top:jar", at(149)), false);
  assert.equal(owns("top:jar", at(150)), true);
  assert.equal(owns("title:keeper", at(100)), true);
  assert.deepEqual(toGet(item("top:jar")!, at(75)), { how: "Climb 150 m in Firefly Jars", done: 0.5 });
});

test("a loop catches what's in it, and sends each to its own side", () => {
  const w = begin({ rand: dice(9) });
  const right = w.flies.filter((f) => f.x > 0 && f.y < 4).length;
  const r = scoop(w, ring(2, 2.3, 1.1));
  assert.equal(r.flies.length, right);
  assert.ok(r.flies.every((f) => f.side === 1) && !r.both);
  assert.equal(scoop(w, ring(2, 2.3, 1.1)).flies.length, 0, "nobody's caught twice");
  const all = scoop(w, [[-9, -9], [9, -9], [9, 9], [-9, 9]]);
  assert.ok(all.both && all.flies.length > 5);
  assert.ok(worth(6) > worth(1) && worth(40) === worth(7), "more at once is worth more each, up to a point");
});

test("the brighter side goes up, he rolls for the low one, and catching there saves him", () => {
  const up = begin({ rand: dice(3) });
  up.begun = true;
  up.L = 4; up.R = 9;
  go(up, 0.6);
  assert.ok(up.tilt > 0.05 && up.x < 0, "right's brighter, so he's rolling left");
  for (let i = 0; i < 5; i += 1) arrive(up, -1);
  go(up, 1.2);
  assert.ok(up.state === "on" && Math.abs(up.tilt) < 0.2);
  const off = begin({ rand: dice(3) });
  off.begun = true; off.y = off.top = 120; off.L = 0.2; off.R = 14;
  assert.ok(go(off, 12).includes("over") && off.x < 0, "left alone, he comes off the low end");
});

test("a moth weighs a jar down for a while, then goes", () => {
  const w = begin({ rand: dice(4) });
  w.begun = true; w.L = w.R = 8;
  perch(w, 1);
  go(w, 0.7);
  assert.ok(w.tilt < -0.03);
  w.L = w.R = 8;
  assert.ok(go(w, 4.5).includes("off"));
  assert.equal(w.sat.length, 0);
});

test("nothing starts till he's caught one, and every go comes to an end", () => {
  const idle = begin({ rand: dice(7) });
  go(idle, 60);
  assert.ok(idle.state === "on" && idle.y === 0);
  for (const y of [0, 15, 90, 300]) {
    const w = begin({ rand: dice(y + 11) });
    w.begun = true; w.y = w.top = y; w.L = w.R = 5;
    go(w, 120);
    assert.equal(w.state, "over", `from ${y} m with nobody catching`);
  }
  assert.ok(PLACES.every(([at], i) => placeAt(at) === i));
});
