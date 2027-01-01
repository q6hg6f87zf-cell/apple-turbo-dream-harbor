import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, openSession, whoIs } from "./accounts.server";
import { fromEgg, PITY, play, readBag, START_BAG, tracksFor, type Act, type Bag, type Facts } from "./bag";
import { out } from "./garden";
import { critter, CRITTERS, item, ODDS, owns } from "./goods";
import { MELT, moonChance, MOONFOLK, moonOdds, MOON_BEST, MOON_RARE, unmet } from "./moonegg";
import { doIt, readPurse } from "./purse.server";

const NOW = Date.parse("2027-01-02T20:00:00Z");
const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "jess" };
const go = (b: Bag, a: Act, roll = 0.5) => play(b, a, F, NOW, roll);
const did = (b: Bag, a: Act, roll = 0.5) => { const r = go(b, a, roll); assert.ok(r.ok, JSON.stringify(a)); return r; };
/** The same numbers every time it's run, and nothing like a pattern. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const all = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 1]));

test("five eggs make one Moon Egg: nothing else goes, and the same press twice only counts once", () => {
  const b: Bag = { ...START_BAG, eggs: 7, dust: 100, dry: 4 };
  const one = did(b, { do: "melt", n: 0 });
  assert.deepEqual([one.bag.eggs, one.bag.moons, one.bag.melted, one.bag.dust, one.bag.dry, one.gave.lunar], [2, 1, 1, 100, 4, true]);
  assert.deepEqual(go({ ...one.bag, eggs: 20 }, { do: "melt", n: 0 }), { ok: false, error: "already" });
  assert.deepEqual(go(one.bag, { do: "melt", n: 1 }), { ok: false, error: "eggs" });
  assert.deepEqual(go({ ...b, eggs: MELT - 1 }, { do: "melt", n: 0 }), { ok: false, error: "eggs" });
  assert.equal(readBag(JSON.parse(JSON.stringify(one.bag))).moons, 1, "and it's kept");
  const two = did(one.bag, { do: "moon", n: 0 }, 0.1);
  assert.deepEqual([two.bag.moons, two.bag.mooned, two.bag.eggs, two.bag.dry, two.gave.fresh], [0, 1, 2, 4, true]);
  assert.equal(critter(two.gave.critter!)!.rarity, "legendary");
  assert.deepEqual(go({ ...two.bag, moons: 3 }, { do: "moon", n: 0 }), { ok: false, error: "already" });
  assert.deepEqual(go(two.bag, { do: "moon", n: 1 }), { ok: false, error: "eggs" });
  for (const n of [-1, 1.5, Number.NaN, 7]) assert.equal(go(b, { do: "melt", n }).ok, false, String(n));
});

test("a legendary never comes out of an ordinary egg, not on the twelfth, not with a magnolia, and it never leaves tracks", () => {
  assert.equal(ODDS.legendary, 0);
  for (let i = 0; i <= 4000; i += 1) for (const dry of [0, 5, PITY - 1, PITY + 3]) assert.notEqual(fromEgg(i / 4000, dry).rarity, "legendary");
  const yard: Bag = { ...START_BAG, eggs: 1, critters: all(CRITTERS.filter((c) => c.rarity !== "legendary").map((c) => c.id)), garden: { ...START_BAG.garden, own: true, trees: [{ k: "magnolia", s: 1, g: 500, t: NOW, wet: NOW + 90 * 3_600_000, got: "", n: 0 }, ...START_BAG.garden.trees.slice(1)] } };
  assert.ok(out(yard.garden, "magnolia", NOW));
  for (let i = 0; i < 2000; i += 1) assert.notEqual(critter(did(yard, { do: "hatch" }, i / 2000).gave.critter!)!.rarity, "legendary");
  for (let d = 1; d < 29; d += 1) for (const seed of ["jess", "wren", "bayou", "june"]) assert.notEqual(tracksFor(seed, `2027-02-${String(d).padStart(2, "0")}`).rarity, "legendary");
});

test("a Moon Egg: four in five rare, one in five legendary, and somebody new every time till there's nobody left", () => {
  assert.deepEqual(moonOdds({}), { rare: 80, legendary: 20 });
  assert.deepEqual(moonOdds(all(MOON_RARE)), { rare: 0, legendary: 100 });
  assert.deepEqual(moonOdds(all(MOON_BEST)), { rare: 100, legendary: 0 });
  assert.ok(Math.abs(MOONFOLK.reduce((n, id) => n + moonChance(id, {}), 0) - 100) < 1e-9);
  assert.equal(moonChance("porch-cat", {}), 0);
  const r = dice(11);
  for (let p = 0; p < 300; p += 1) {
    let b: Bag = { ...START_BAG, eggs: 500 };
    for (let n = 0; n < MOONFOLK.length; n += 1) {
      b = did(b, { do: "melt", n: b.melted }).bag;
      const shown = moonOdds(b.critters);
      const h = did(b, { do: "moon", n: b.mooned }, r());
      assert.equal(h.gave.fresh, true, "always somebody new");
      assert.ok(shown[critter(h.gave.critter!)!.rarity as "rare" | "legendary"] > 0, "never what the screen said couldn't happen");
      b = h.bag;
    }
    // Everybody's home, so there's no more of it, and the eggs stay eggs.
    assert.equal(unmet(b.critters).length, 0);
    assert.deepEqual(go(b, { do: "melt", n: b.melted }), { ok: false, error: "nothing" });
    // One they were already holding isn't wasted: it pays.
    const late = did({ ...b, moons: 1 }, { do: "moon", n: b.mooned }, r());
    assert.ok(late.gave.fresh === false && late.gave.dust! > 0);
  }
  // And never more of them at once than there are people to meet.
  const near: Bag = { ...START_BAG, eggs: 50, critters: all(MOONFOLK.slice(1)) };
  const last = did(near, { do: "melt", n: 0 }).bag;
  assert.deepEqual(go(last, { do: "melt", n: 1 }), { ok: false, error: "nothing" });
});

test("nobody who'd filled the Field Journal lost it when four more turned up", () => {
  const first = CRITTERS.filter((c) => !["beaver", "platypus", "reindeer", "mountain-lion"].includes(c.id)).map((c) => c.id);
  const s = (critters: string[]) => ({ points: 0, lives: 0, streak: 0, critters, run: 0, trail: 0, hop: 0, jars: 0, maps: 0, got: [], owner: false });
  const it = "title:journal";
  assert.equal(item(it)!.need.critters, CRITTERS.length);
  assert.equal(first.length, 31);
  assert.ok(owns(it, s(first)));
  assert.ok(!owns(it, s(first.slice(1))) && !owns(it, s([...first.slice(1), "beaver", "platypus", "reindeer"])));
  assert.ok(owns(it, s(CRITTERS.map((c) => c.id))));
});

// ---- the real thing, with a real database ----
const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
before(async () => {
  await pg.waitReady;
  const dir = path(import.meta.dirname, "../../../migrations");
  for (const f of (await readdir(dir)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(dir, f), "utf8"));
});
after(() => pg.close());
test("on the server: a dozen of the same press at once takes five eggs and hatches one critter", async () => {
  const made = await join(sql, { email: "ada@example.com", username: "ada", password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = (await whoIs(sql, token))!;
  await readPurse(sql, me, NOW);
  await pg.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb) on conflict (account_id) do update set bag = excluded.bag", [me.id, JSON.stringify({ ...START_BAG, eggs: 12, dust: 90 })]);
  const at = async () => (await readPurse(sql, me, NOW)).bag;
  const before2 = await at();
  const melts = await Promise.all(Array.from({ length: 12 }, () => doIt(sql, me, { do: "melt", n: 0 }, NOW)));
  assert.equal(melts.filter((r) => r.ok).length, 1);
  assert.deepEqual(((b) => [b.eggs, b.moons, b.melted, b.dust])(await at()), [before2.eggs - 5, 1, 1, before2.dust]);
  const hatches = await Promise.all(Array.from({ length: 12 }, () => doIt(sql, me, { do: "moon", n: 0 }, NOW, () => 0.05)));
  assert.equal(hatches.filter((r) => r.ok).length, 1);
  const b = await at();
  assert.deepEqual([b.moons, b.mooned, Object.keys(b.critters).length], [0, 1, Object.keys(before2.critters).length + 1]);
  assert.equal(critter(Object.keys(b.critters).at(-1)!)!.rarity, "legendary");
});
