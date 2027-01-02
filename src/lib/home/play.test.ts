import { between, lightAt, newLight, NIGHT, readClock } from "./hours";
import { GOALS } from "./goals";
import { FIRST_SEEDS, FLOWERS, GIVES, SPLASH_DUST, SPOTS, VASE, WET } from "./garden";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, meet, openSession, readPage, saveLook, saveProfile, whoIs } from "./accounts.server";
import { ARCADE_DAILY, BEST, EGG_PRICE, FRIENDS, play, PLAY_DUST, PLAYS, readBag, START_BAG } from "./bag";
import { CRITTERS, GOODS, item } from "./goods";
import { carries, entry, knows, MANUAL } from "./manual";
import { closeness, COMMANDS, MEANT, nameOf, understand } from "./play";
import { EMPTY_LOOK, FREE_THINGS, MAX_HERD, outside, SHOP_PROPS } from "./shape";
import { SOUL_MD } from "./soul";
import { brief } from "./talk.server";
import { TALES } from "./tales";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
after(() => pg.close());
const NOBODY = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" };
const T0 = Date.parse("2026-12-27T18:00:00Z");

test("everything in a playground has a picture, a name, a line and a price tag that works", () => {
  for (const k of [...FREE_THINGS, ...SHOP_PROPS]) {
    assert.ok(existsSync(path(ROOT, `public/things/${k}.webp`)), k);
    assert.ok(nameOf(k), k);
    assert.ok(MEANT[`t:${k}`], k);
  }
  for (const c of CRITTERS) assert.ok(MEANT[`c:${c.id}`] && TALES[c.id], c.id);
  for (const g of GOODS.filter((x) => x.slot === "place")) for (const f of [`far/${g.id.slice(6)}.webp`, `far/s/${g.id.slice(6)}.webp`]) assert.ok(existsSync(path(ROOT, "public", f)), f);
  for (const g of GOODS.filter((x) => x.slot === "border")) assert.ok(existsSync(path(ROOT, `public/things/b-${g.id.slice(7)}.webp`)), g.id);
  assert.equal(item("title:journal")?.need.critters, CRITTERS.length, "the full journal means all of them");
  assert.equal(CRITTERS.find((c) => c.id === "tiger-beetle")?.rarity, "legendary");
  assert.equal(new Set(Object.values(MEANT)).size, Object.keys(MEANT).length, "no line twice");
});

test("he understands plain requests in three languages, and says so when he doesn't", () => {
  const near = [{ id: "alley-fox", kind: "meet" as const, name: "Alley Fox" }, { id: "tiger-beetle", kind: "meet" as const, name: "Tiger Beetle" }, { id: "slide", kind: "use" as const, name: "Slide" }, { id: "alley-fox", kind: "meet" as const, name: "Renard des ruelles" }];
  const is = (t: string, d: string, id: string) => assert.deepEqual(understand(t, near), { do: d, id }, t);
  is("go get the ball!", "tell", "fetch"); is("go see the fox", "meet", "alley-fox"); is("say hi to Tiger Beetle", "meet", "tiger-beetle"); is("try the slide", "use", "slide");
  is("baila conmigo", "tell", "dance"); is("escóndete, vamos a jugar escondite", "tell", "hide"); is("viens ici", "tell", "come"); is("va voir le renard", "meet", "alley-fox");
  is("good boy", "tell", "praise"); is("quantum mechanics", "tell", "what"); is("fais dodo", "tell", "nap");
  assert.equal(new Set(COMMANDS.map((c) => c.id)).size, COMMANDS.length);
});

test("friends are made a day at a time, and only with critters somebody has", () => {
  let b = readBag({ ...START_BAG, critters: { "porch-cat": 1, ladybug: 1 } });
  const go = (critter: string, day: number) => play(b, { do: "play", critter }, NOBODY, T0 + day * 86_400_000, 0.5);
  assert.deepEqual(go("tiger-beetle", 0), { ok: false, error: "locked" });
  const one = go("porch-cat", 0);
  assert.ok(one.ok && one.gave.dust === PLAY_DUST);
  b = one.ok ? one.bag : b;
  assert.deepEqual(go("porch-cat", 0), { ok: false, error: "already" });
  for (let d = 1; d < BEST; d += 1) { const r = go("porch-cat", d); assert.ok(r.ok); if (r.ok) b = r.bag; }
  assert.equal(b.bond["porch-cat"], BEST);
  assert.deepEqual([0, 1, FRIENDS, BEST].map(closeness), [0, 1, 2, 3]);
  assert.deepEqual(readBag(JSON.parse(JSON.stringify(b))).bond, b.bond, "it survives being saved");
  const busy = readBag({ ...START_BAG, critters: { ladybug: 1 }, mates: { day: "2026-12-27", who: CRITTERS.slice(0, PLAYS).map((c) => c.id) } });
  const late = play(busy, { do: "play", critter: "ladybug" }, NOBODY, T0, 0.5);
  assert.ok(late.ok && late.gave.dust === 0 && late.bag.bond.ladybug === 1, "still friends, just no more dust");
});

test("who's out to play", () => {
  const s = { critters: ["porch-cat", "ladybug", "alley-fox"], owner: false };
  assert.deepEqual(outside(EMPTY_LOOK, s), s.critters);
  assert.deepEqual(outside({ ...EMPTY_LOOK, pet: "alley-fox", herd: ["ladybug", "tiger-beetle"] }, s), ["alley-fox", "ladybug"]);
  assert.deepEqual(outside({ ...EMPTY_LOOK, herd: ["none"] }, s), []);
  assert.equal(outside({ ...EMPTY_LOOK, pet: "bone-hare", herd: CRITTERS.slice(0, 6).map((c) => c.id) }, { critters: [], owner: true }).length, MAX_HERD);
});

test("the manual covers every app, and its numbers are the real ones", () => {
  const apps = [.../APPS = \{([\s\S]*?)\} as const/.exec(readFileSync(path(ROOT, "src/app/content.tsx"), "utf8"))![1].matchAll(/(\w+): "/g)].map((m) => m[1]);
  assert.equal(apps.length, 23);
  for (const a of apps) if (a !== "help") assert.ok(entry(a), a);
  for (const spot of ["home", "page", "garden", "play.build", "club.more", "live.past", "battles.mine", "mini.trips", "letters", "letters.fire", "letters.group", "letters.news"]) assert.equal(entry(spot)?.id, spot);
  assert.equal(entry("club")?.id, "club.mine");
  const all = MANUAL.map((m) => m.how.join(" ")).join(" ");
  assert.match(all, new RegExp(`${EGG_PRICE} Moon Dust`));
  assert.match(all, new RegExp(`up to ${ARCADE_DAILY} dust`));
  assert.deepEqual([FRIENDS, BEST], [3, 7], "the words say three and seven");
  assert.deepEqual([SPOTS, FIRST_SEEDS.length, WET, VASE, GIVES, SPLASH_DUST], [4, 3, 24, 5, 3, 2], "and so does the garden");
  const beds = knows("what flowers can I plant in my garden?");
  for (const f of FLOWERS) assert.ok(beds.includes(f.name) && beds.includes(f.does), f.name);
  const climb = knows("what do the moon goals on the standings pay?");
  for (const g of GOALS) assert.ok(climb.includes(`${g.at.toLocaleString("en")} pays ${g.dust} dust`), String(g.at));
  assert.equal(new Set(MANUAL.map((m) => m.id)).size, MANUAL.length);
});

test("Tyrone knows the apps, the critters and what this person has, but only says the last part in private", async () => {
  const about = knows("how do I catch the tiger beetle?");
  assert.match(about, /Tiger Beetle: legendary/);
  assert.match(about, /green streak/);
  assert.match(about, /Playground: /);
  assert.doesNotMatch(knows("good morning"), /MOON CRITTERS/, "small talk stays small");
  assert.match(knows("how much is the trampoline, can I buy it?"), /Trampoline \(150 dust\)/);
  assert.match(knows("¿cómo hago una carpeta?"), /A folder holds 4/);
  assert.match(carries(readBag({ ...START_BAG, critters: { ladybug: 1 }, bond: { ladybug: 7 } }), { points: 0, lives: 0, streak: 0, critters: ["ladybug"], run: 0, trail: 0, hop: 0, maps: 0, got: [], owner: false }, "ladybug", T0), /found 1 of 35.*Ladybug[\s\S]*best friends/);
  const r = await join(sql, { email: "jess@example.com", username: "jess", password: "campfire coffee" });
  assert.ok(typeof r === "object");
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  await saveProfile(sql, await me(), { birth: { month: 6, day: 15 }, callName: "Jess", adult: true, rules: true, noTiktok: true, country: "CA", region: "Alberta", map: "off" });
  await meet(sql, await me());
  const [alone, together] = [await brief(sql, await me(), "what eggs have I got?", "chat"), await brief(sql, await me(), "what eggs have I got?", "fire")];
  assert.match(alone, /WHAT THEY'RE CARRYING/);
  assert.doesNotMatch(together, /WHAT THEY'RE CARRYING/);
  assert.ok(alone.indexOf("HOUSE RULES") < alone.indexOf("HOW THE SITE WORKS"));
  await saveLook(sql, await me(), { ...EMPTY_LOOK, herd: ["tiger-beetle"], things: [{ k: "chest", x: 1, z: 1, r: 0, s: 1 }] });
  const page = await readPage(sql, await me(), "jess");
  assert.deepEqual([page?.look.herd, page?.look.things.map((t) => t.k), page?.trip], [[], ["chest", "board"], ""]);
});

test("Georgie's part of the soul is Brent's, word for word", () => {
  assert.ok(SOUL_MD.includes("He fell out of the moon on a snowy night, with fireworks over the ridge, and landed right in front of you."));
  assert.ok(SOUL_MD.includes("Never make up what a member's Georgie did, found or visited. If you can't see it, say so."));
  assert.ok(SOUL_MD.trimEnd().endsWith("He can just scoot over and sit with them."));
});

test("the light: no jumps anywhere in the day, dark at night, and clouds take the edge off", () => {
  const [a, b] = [newLight(), newLight()];
  for (const air of ["clear", "overcast", "snow", "mist", "never heard of it"])
    for (let h = 0; h < 24; h += 0.05) {
      lightAt(h, air, a);
      lightAt(h + 0.05, air, b);
      for (const k of ["power", "fill", "lamps", "stars", "gain", "haze", "expose", "sunUp", "moonUp"] as const) assert.ok(Math.abs(a[k] - b[k]) < 0.32, `${k} jumps at ${h.toFixed(2)} (${air})`);
      for (const k of ["key", "sky", "top", "mid", "low"] as const) assert.ok(a[k].every((v, i) => v >= 0 && Math.abs(v - b[k][i]) < 0.09), `${k} jumps at ${h.toFixed(2)}`);
      assert.ok(a.from[1] > 0.15 && a.from[2] > 0.2, "light always comes from above and in front");
    }
  const [noon, night, grey] = [lightAt(12, "clear", newLight()), lightAt(0, "clear", newLight()), lightAt(12, "overcast", newLight())];
  assert.ok(noon.power > night.power * 2 && noon.stars === 0 && night.stars > 0.8 && noon.lamps < 0.1 && night.lamps === 1);
  assert.ok(grey.power < noon.power * 0.6 && grey.soft > noon.soft && grey.lamps > noon.lamps);
  assert.deepEqual([between(23, 1), between(1, 23), between(6, 18)], [2, -2, -12]);
  assert.deepEqual(readClock({ mode: "loop", hour: 30.123, pace: "quick", x: 1 }), { mode: "loop", hour: 6.12, pace: "quick" });
  assert.deepEqual([readClock(null), readClock({ hour: "9" })], [NIGHT, NIGHT]); // Anybody who's never touched it keeps the night they had.
});
