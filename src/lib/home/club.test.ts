import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, meet, openSession, readPage, renewSession, saveLook, saveProfile, sessionCookie, setBanned, whoIs } from "./accounts.server";
import { claimFor, dayOf, EGG_PRICE, fromEgg, PITY, play, readBag, START_BAG, tracksFor, type Bag, type Facts } from "./bag";
import { CRAFTS } from "./crafts";
import { dropNow } from "./drops";
import { HOUR, PLOT, SPLASH_DUST } from "./garden";
import { readFire, summons } from "./fire";
import { hear, hush, listen, mark, report, seat, settle, speak } from "./fire.server";
import { CRITTERS, GOODS, inSlot, MINI_SLOTS, CARD_SLOTS, ODDS, owns, toGet, WAYS } from "./goods";
import { doIt, endGame, giveTo, readPurse, splashFor, startGame } from "./purse.server";
import { addPart, dropRing, editRing, finishRing, newRing, part, rings } from "./rings.server";
import { PART, readRing } from "./rings";
import { dress, EMPTY_LOOK, EMPTY_MINI, readLook, readMini } from "./shape";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DAY = 86_400_000;
const NOW = Date.parse("2026-12-27T20:00:00Z");
const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "jess" };
const NOBODY = { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, got: [], owner: false };

before(async () => {
  await pg.waitReady;
  const dir = path(import.meta.dirname, "../../../migrations");
  for (const f of (await readdir(dir)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(dir, f), "utf8"));
});
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting, squad_person, squad_say, squad_live cascade"));
after(() => pg.close());
async function rider(username: string) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "US", region: "Texas", map: "off" })).ok);
  await meet(sql, await me());
  return { token, id: made.id, me };
}
const did = (r: ReturnType<typeof play>) => { assert.ok(r.ok, JSON.stringify(r)); return r; };

test("every item has one way to get it, and every slot starts with something free", () => {
  assert.equal(new Set(GOODS.map((g) => g.id)).size, GOODS.length);
  for (const s of [...MINI_SLOTS, ...CARD_SLOTS]) assert.ok(inSlot(s)[0].need.free, s);
  for (const g of GOODS) {
    assert.equal(Object.keys(g.need).length, 1, g.id);
    if (g.need.critter) assert.ok(CRITTERS.some((c) => c.id === g.need.critter), g.id);
    assert.equal(owns(g.id, NOBODY), Boolean(g.need.free), g.id);
    assert.ok(toGet(g, NOBODY).how);
  }
  assert.equal(Math.round(Object.values(ODDS).reduce((a, b) => a + b, 0)), 100);
});

test("the daily claim grows with the streak, pays an egg on the seventh day, and starts over after a miss", () => {
  let b: Bag = START_BAG;
  for (let d = 0; d < 7; d += 1) b = did(play(b, { do: "daily" }, F, NOW + d * DAY, 0)).bag;
  assert.equal(b.streak, 7);
  assert.equal(b.eggs, START_BAG.eggs + 1);
  assert.deepEqual(play(b, { do: "daily" }, F, NOW + 6 * DAY, 0), { ok: false, error: "already" });
  b = did(play(b, { do: "daily" }, F, NOW + 9 * DAY, 0)).bag;
  assert.equal(b.streak, 1);
  assert.equal(b.longest, 7);
  // Midnight is Brent's midnight, not London's.
  assert.equal(dayOf(Date.parse("2026-12-28T05:30:00Z")), "2026-12-27");
  assert.equal(dayOf(Date.parse("2026-12-28T07:30:00Z")), "2026-12-28");
});

test("tracks: the right move catches it, a wrong one doesn't, and there's one try a day", () => {
  const x = tracksFor(F.seed, dayOf(NOW));
  assert.notEqual(x.rarity, "legendary");
  const got = did(play(START_BAG, { do: "track", way: x.way }, F, NOW, 0));
  assert.deepEqual([got.gave.critter, got.gave.caught, got.gave.fresh], [x.id, true, true]);
  const miss = did(play(START_BAG, { do: "track", way: WAYS.find((w) => w.id !== x.way)!.id }, F, NOW, 0));
  assert.equal(miss.gave.caught, false);
  assert.equal(Object.keys(miss.bag.critters).length, 0);
  assert.equal(play(got.bag, { do: "track", way: x.way }, F, NOW, 0).ok, false);
});

test("eggs: odds match what's shown, a dry spell ends, and a second one turns into dust", () => {
  const seen: Record<string, number> = {};
  for (let i = 0; i < 20_000; i += 1) { const r = fromEgg(i / 20_000, 0).rarity; seen[r] = (seen[r] ?? 0) + 1; }
  for (const [r, p] of Object.entries(ODDS)) assert.ok(Math.abs((seen[r] ?? 0) / 200 - p) < 0.2, `${r} ${seen[r]} ${p}`);
  for (let i = 0; i < 500; i += 1) assert.equal(fromEgg(i / 500, PITY - 1).rarity, "rare");
  assert.ok(fromEgg(1, 0) && fromEgg(0, 0));
  let b = did(play({ ...START_BAG, eggs: 2 }, { do: "hatch" }, F, NOW, 0)).bag;
  const again = did(play(b, { do: "hatch" }, F, NOW, 0));
  assert.equal(again.gave.fresh, false);
  assert.equal(again.bag.dust, START_BAG.dust + 3);
  b = again.bag;
  assert.deepEqual(play(b, { do: "hatch" }, F, NOW, 0), { ok: false, error: "eggs" });
  assert.deepEqual(play({ ...b, dust: EGG_PRICE - 1 }, { do: "egg" }, F, NOW, 0), { ok: false, error: "dust" });
});

test("LIVEs, drops and points each pay once", () => {
  const f = { ...F, points: 4000, sessions: ["a", "b"], drop: "d1" };
  let r = did(play(START_BAG, { do: "live" }, f, NOW, 0));
  assert.equal(r.gave.eggs, 2);
  assert.equal(play(r.bag, { do: "live" }, f, NOW, 0).ok, false);
  r = did(play(r.bag, { do: "drop" }, f, NOW, 0));
  assert.equal(play(r.bag, { do: "drop" }, f, NOW, 0).ok, false);
  r = did(play(r.bag, { do: "points" }, f, NOW, 0));
  assert.equal(r.gave.dust, 300); // A welcome, not a windfall.
  assert.equal(play(r.bag, { do: "points" }, f, NOW, 0).ok, false);
  assert.equal(did(play(r.bag, { do: "points" }, { ...f, points: 4025 }, NOW, 0)).gave.dust, 25);
});

test("the till: dust only buys what's for sale, once, and the arcade has a daily limit", () => {
  const rich = { ...START_BAG, dust: 500 };
  const r = did(play(rich, { do: "buy", item: "finish:pearl" }, F, NOW, 0));
  assert.equal(r.bag.dust, 440);
  assert.deepEqual(play(r.bag, { do: "buy", item: "finish:pearl" }, F, NOW, 0), { ok: false, error: "already" });
  assert.deepEqual(play(rich, { do: "buy", item: "finish:gold" }, F, NOW, 0), { ok: false, error: "locked" });
  assert.deepEqual(play(rich, { do: "buy", item: "nope" }, F, NOW, 0), { ok: false, error: "locked" });
  let b: Bag = START_BAG;
  for (let i = 0; i < 5; i += 1) b = did(play(b, { do: "game", game: "run", score: 900 }, F, NOW, 0)).bag;
  assert.equal(b.dust, START_BAG.dust + 87);
  assert.equal(b.run, 900);
});

test("a purse from the database can't bring in nonsense", () => {
  const b = readBag({ dust: -5, eggs: "9", got: ["finish:pearl", "nope", 4], critters: { "alley-fox": 2, dragon: 9 }, lives: "x", turned: "no" });
  assert.deepEqual([b.dust, b.eggs, b.got, b.critters, b.lives, b.turned], [0, 0, ["finish:pearl"], { "alley-fox": 2 }, [], -1]);
});

test("the server takes off what they haven't earned", async () => {
  const r = await rider("jess");
  const want = { ...EMPTY_LOOK, mini: { ...EMPTY_MINI, paint: "#112233", finish: "gold", hat: "fox" }, card: { frame: "prism", scene: "moon", foil: "waves", title: "none" }, pet: "alley-fox", herd: ["alley-fox"], things: [{ k: "disco", x: 1, z: 1, s: 1, r: 0 }, { k: "chest", x: 1, z: 1, s: 1, r: 0 }] };
  let look = await saveLook(sql, await r.me(), want);
  assert.deepEqual([look.mini.paint, look.mini.finish, look.mini.hat, look.card.frame, look.card.foil, look.pet, look.herd.length, look.things.map((t) => t.k).join()], ["#112233", "candy", "none", "silver", "soft", "", 0, "chest,board"]);
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb)", [r.id, JSON.stringify({ critters: { "alley-fox": 1 }, got: ["foil:waves"] })]);
  look = await saveLook(sql, await r.me(), want);
  assert.deepEqual([look.mini.finish, look.mini.hat, look.card.foil, look.pet, look.herd.length, look.things.length], ["candy", "fox", "waves", "alley-fox", 1, 2]);
  assert.equal(readMini({ paint: "red;}", hat: "<b>" }).paint, EMPTY_MINI.paint);
  assert.equal(dress(readLook(want), { ...NOBODY, owner: true }).mini.finish, "gold");
  assert.equal((await readPage(sql, await r.me(), "jess"))?.look.mini.hat, "fox");
});

test("two taps at once can't spend the same dust", async () => {
  const r = await rider("jess");
  const me = await r.me();
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb)", [r.id, JSON.stringify({ dust: 45, eggs: 0 })]);
  const all = await Promise.all([1, 2, 3].map(() => doIt(sql, me, { do: "egg" })));
  assert.equal(all.filter((x) => x.ok).length, 1);
  const { bag } = await readPurse(sql, me);
  assert.deepEqual([bag.dust, bag.eggs], [5, 1]);
});

test("a score needs a game that was started here, and enough time to get it", async () => {
  const me = await (await rider("jess")).me();
  assert.deepEqual(await endGame(sql, me, "run", 10), { ok: false, error: "too quick" });
  await startGame(sql, me, "run");
  assert.equal((await endGame(sql, me, "run", 5000)).ok, false);
  await startGame(sql, me, "run");
  await sql.query("update squad_purse set game_at = now() - interval '30 seconds'");
  assert.equal((await endGame(sql, me, "trail", 3)).ok, false); // Not the game they started.
  const r = await endGame(sql, me, "run", 400);
  assert.ok(r.ok && r.gave.dust === 25);
  assert.equal((await endGame(sql, me, "run", 400)).ok, false); // Once.
});

test("egg drops open on the hour while he's LIVE, or when Brent says so", () => {
  const live = { id: "s1", at: NOW };
  const at = (m: number) => dropNow(null, live, NOW + m * 60_000)?.id ?? null;
  assert.deepEqual([at(5), at(21), at(36), at(80), at(94), at(96)], [null, "s1:0", null, "s1:1", "s1:1", null]);
  assert.equal(dropNow({ id: "b", until: NOW + 1 }, live, NOW)?.id, "b");
  assert.equal(dropNow({ id: "b", until: NOW - 1 }, null, NOW), null);
});

test("Tyrone comes when he's called, keeps up with whoever he's talking to, and stays out of the rest", async () => {
  for (const t of ["Tyrone, tell us a joke", "hey tyrone", "is that true @tyrone?", "TYRONE!!", "ask TyroneBot"]) assert.ok(summons(t), t);
  for (const t of ["tyrones cousin", "morning everyone", "styrone"]) assert.ok(!summons(t), t);
  assert.ok(summons("and then what?", { talking: true }));
  assert.ok(!summons("thanks tyrone".replace(" tyrone", ""), { talking: true }));
  assert.ok(!summons("@jess and then what?", { talking: true }));

  const [a, b] = [await (await rider("ann")).me(), await (await rider("bob")).me()];
  assert.equal((await speak(sql, a, "morning all", null))?.woke, false);
  const called = (await speak(sql, a, "Tyrone, you up?", null))!;
  assert.ok(called.woke);
  assert.equal(await seat(sql, b, called.id), null); // Not Bob's to answer for.
  const s = (await seat(sql, a, called.id))!;
  assert.equal(await seat(sql, a, called.id), null); // Once.
  assert.deepEqual(hear(s.before, "ann", s.asked), [{ who: "me", text: "ann: morning all\nann: Tyrone, you up?" }]);
  let f = await listen(sql, b);
  assert.equal(f.said.at(-1)?.thinking, true);
  await settle(sql, s.id, "Always, partner.");
  f = await listen(sql, b, { after: f.rev });
  assert.equal(f.said.find((x) => x.id === s.id)?.body, "Always, partner.");
  assert.equal((await speak(sql, b, "same here", null))?.woke, false);
  assert.equal((await speak(sql, a, "so what's new", null))?.woke, false); // Bob spoke in between.
  assert.ok((await speak(sql, b, "good one", s.id))?.woke); // A reply to him counts.
});

test("the campfire: marks, taking down, reporting, and removed people go quiet", async () => {
  const [A, B] = [await rider("ann"), await rider("bob")];
  const [a, b] = [await A.me(), await B.me()];
  const m = (await speak(sql, a, "look at this moon", null))!;
  const first = await listen(sql, b);
  assert.deepEqual([first.here.n, first.said[0].from?.u, first.said[0].mine], [1, "ann", false]);
  await listen(sql, a);
  await mark(sql, b, m.id, "moon", true);
  await mark(sql, b, m.id, "moon", true);
  let now = await listen(sql, b, { after: first.rev });
  assert.deepEqual(now.said[0].marks.moon.slice(0, 2), [1, true]);
  assert.equal(now.here.n, 2);
  assert.equal(await hush(sql, b, m.id), false);
  await report(sql, m.id);
  assert.equal(await hush(sql, a, m.id), true);
  now = await listen(sql, b, { after: now.rev });
  assert.deepEqual([now.said[0].gone, now.said[0].body], [true, ""]);
  await speak(sql, a, "still here", null);
  await setBanned(sql, "ann", true);
  assert.ok(!(await listen(sql, b)).said.some((x) => x.from?.u === "ann"));
  assert.equal(readFire("free followers at http://bad.ru/x"), "");
  assert.equal(readFire("watch https://www.tiktok.com/@fancybannock_/live"), "watch https://www.tiktok.com/@fancybannock_/live");
  assert.equal(readFire("  \u202ehi\u0007 \n\n\n\nthere "), "hi \n\nthere");
});

test("a ring comes back exactly as it went in, or not at all", async () => {
  const file = randomBytes(PART + 12_345);
  const sha = createHash("sha256").update(file).digest("hex");
  const ring = { name: " Winter  Solstice ", about: "For the long night.", shelf: "Christmas 2026", mime: "image/png", side: 2048, bytes: file.length, sha, open: 31.4, reach: 46 };
  const id = (await newRing(sql, ring, Buffer.from("thumb")))!;
  assert.ok(id);
  assert.equal((await rings(sql)).length, 2); // Only the two that ship with the site, until it's all here.
  assert.ok(await addPart(sql, id, 0, file.subarray(0, PART)));
  assert.equal(await finishRing(sql, id), false);
  await addPart(sql, id, 1, Buffer.concat([file.subarray(PART, -1), Buffer.from([file.at(-1)! ^ 1])]));
  assert.equal(await finishRing(sql, id), false); // One wrong bit.
  await addPart(sql, id, 1, file.subarray(PART));
  assert.equal(await finishRing(sql, id), true);
  assert.equal(await addPart(sql, id, 0, Buffer.from("x")), false); // Closed for good.
  const back = Buffer.concat([(await part(sql, id, 0))!, (await part(sql, id, 1))!]);
  assert.ok(back.equals(file));
  assert.deepEqual((({ name, about, shelf }) => ({ name, about, shelf }))((await rings(sql))[0]), { name: "Winter Solstice", about: "For the long night.", shelf: "Christmas 2026" });
  assert.ok(await editRing(sql, id, { about: "New words.", retired: true }));
  assert.equal((await rings(sql)).length, 2);
  assert.equal((await rings(sql, true))[0].about, "New words.");
  assert.ok(await dropRing(sql, id));
  assert.equal(await dropRing(sql, "harvest-moon"), false);
  assert.equal(readRing({ ...ring, mime: "image/svg+xml" }), null);
  assert.equal(readRing({ ...ring, open: 3 }), null);
});

test("keep me signed in: a long cookie that renews, or one that ends with the visit", async () => {
  assert.match(sessionCookie("t", true, true), /Max-Age=7776000/);
  assert.ok(!sessionCookie("t", true, false).includes("Max-Age"));
  assert.match(sessionCookie("", true, false), /Max-Age=0/);
  const r = await rider("jess");
  const left = async (t: string) => Number((await sql.query<{ d: unknown }>("select extract(epoch from expires_at - now()) / 86400 as d from squad_session where token_hash = $1", [createHash("sha256").update(t).digest("hex")]))[0].d);
  assert.equal(await renewSession(sql, r.token), null); // Fresh enough already.
  await sql.query("update squad_session set expires_at = now() + interval '40 days'");
  assert.equal(await renewSession(sql, r.token), true);
  assert.ok((await left(r.token)) > 89);
  const brief = await openSession(sql, r.id, false);
  assert.ok((await left(brief)) <= 1);
});

test("a garden, all the way through the bag", () => {
  const rich: Bag = { ...START_BAG, dust: 500 };
  const go = (b: Bag, act: Parameters<typeof play>[1], now = NOW, roll = 0.5, f = F) => did(play(b, act, f, now, roll));
  assert.ok(!play({ ...rich, dust: PLOT - 1 }, { do: "garden", act: { do: "plot" } }, F, NOW, 0).ok);
  let b = go(rich, { do: "garden", act: { do: "plot" } }).bag;
  assert.equal(b.dust, 500 - PLOT);
  /** One of these, out and watered. */
  const having = (k: string): Bag => ({ ...b, garden: { ...b.garden, beds: [{ k, s: 1, g: 500, t: NOW, wet: NOW + 30 * HOUR, got: "", n: 0 }, null, null, null] } });
  assert.deepEqual(readBag(JSON.parse(JSON.stringify(b))).garden, b.garden);
  const trip = { do: "trip", to: "pines", pal: "", h: 1, pack: "satchel" } as const;
  const time = (x: Bag) => { const t = go({ ...x, trips: 5, been: { pines: 5 } }, trip).bag.trip!; return t.back - t.at; };
  assert.ok(time(having("tulip")) < time(b) * 0.91);
  const home = (x: Bag, been = {}, roll = 0.5) => { const out = go({ ...x, been }, trip, NOW - 30 * HOUR, roll).bag; return go(out, { do: "home" }, NOW, roll).gave; };
  assert.equal(home(having("dahlia")).finds, home(b).finds! + 1);
  const pour = (x: Bag) => go({ ...x, fuel: { at: NOW, n: 1 } }, { do: "pour", n: 2 }).bag.fuel.n;
  assert.equal(pour(having("lavender")), pour(b) + 2);
  const catchAll = (x: Bag) => { let n = 0; for (let y = x; n < 20; n += 1) { const r = play(y, { do: "speck" }, F, NOW, 0); if (!r.ok) break; y = r.bag; } return n; };
  assert.equal(catchAll(having("lily")), catchAll(b) + 2);
  const paid = (x: Bag, act: Parameters<typeof play>[1]) => go({ ...x, critters: x.critters }, act).gave.dust!;
  assert.equal(paid(having("daisy"), { do: "daily" }), paid(b, { do: "daily" }) + 2);
  assert.equal(paid(having("daisy"), { do: "daily" }), claimFor(having("daisy"), NOW), "the button says what it pays");
  assert.equal(paid(having("iris"), { do: "visit" }), paid(b, { do: "visit" }) + 3);
  const pal = CRITTERS[0].id;
  assert.equal(paid({ ...having("bramble"), critters: { [pal]: 1 } }, { do: "play", critter: pal }), paid({ ...b, critters: { [pal]: 1 } }, { do: "play", critter: pal }) + 1);
  // What the new ones and the trees do for everything else.
  const tree = (k: string): Bag => ({ ...b, garden: { ...b.garden, trees: b.garden.trees.map((x, i) => (i ? x : { k, s: 1, g: 500, t: NOW, wet: NOW + 90 * HOUR, got: "", n: 0 })) } });
  const live: Facts = { ...F, sessions: ["s1"] };
  const at = (x: Bag, act: Parameters<typeof play>[1], f = F, now = NOW, roll = 0.5) => { const r = play(x, act, f, now, roll); assert.ok(r.ok, JSON.stringify(r)); return r; };
  assert.deepEqual([at(b, { do: "live" }, live).gave.dust, at(tree("lemon"), { do: "live" }, live).gave.dust], [10, 13]);
  assert.deepEqual([at(b, { do: "splash", who: "juniper" }).gave.dust, at(tree("cherry"), { do: "splash", who: "juniper" }).gave.dust], [2, 3]);
  assert.deepEqual([at(having("sunflower"), { do: "rained", by: "juniper" }).gave.dust, at(b.garden.beds.some(Boolean) ? b : having("rose"), { do: "rained", by: "juniper" }).gave.dust], [1, undefined]);
  assert.equal(home(tree("orange")).dust, home(b).dust! + 3);
  const built = (x: Bag) => { const m = at({ ...x, dust: 500 }, { do: "make", k: CRAFTS[0].id, of: "" }).bag.making!; return m.back - m.at; };
  assert.equal(built(tree("maple")), Math.round(built(b) * 0.8));
  const most = (x: Bag) => at({ ...x, played: { day: dayOf(NOW), dust: 85 } }, { do: "game", game: "hop", score: 200 }).gave.dust;
  assert.deepEqual([most(b), most(having("foxglove"))], [2, 7]);
  // A magnolia gives an egg a second go, and only when the first one's somebody they've got.
  const all = Object.fromEntries(CRITTERS.filter((x) => x.rarity === "common").map((x) => [x.id, 1]));
  const met = (x: Bag) => { let n = 0; for (let i = 0; i < 200; i += 1) if (at({ ...x, critters: all, eggs: 1 }, { do: "hatch" }, F, NOW, (i + 0.5) / 200).gave.fresh) n += 1; return n; };
  assert.ok(met(tree("magnolia")) > met(b) * 1.3, `${met(tree("magnolia"))} and ${met(b)}`);
  // One day missed, and the black dahlia covers for it. Not two, and not twice in a week.
  const DAYMS = 24 * HOUR, gone = (x: Bag, days: number): Bag => ({ ...x, day: dayOf(NOW - days * DAYMS), streak: 9 });
  assert.equal(at(gone(b, 2), { do: "daily" }).bag.streak, 1);
  const kept = at(gone(having("blackdahlia"), 2), { do: "daily" });
  assert.deepEqual([kept.bag.streak, kept.gave.saved, kept.bag.garden.saved, kept.gave.dust], [10, true, dayOf(NOW), claimFor(gone(having("blackdahlia"), 2), NOW)]);
  assert.equal(at(gone(having("blackdahlia"), 3), { do: "daily" }).bag.streak, 1);
  assert.equal(at({ ...kept.bag, day: dayOf(NOW) }, { do: "daily" }, F, NOW + 2 * DAYMS).bag.streak, 1, "once a week");
  // He eats when there's room, and it keeps him going.
  const full = { ...b, garden: { ...b.garden, fruit: { apple: 2, blueberry: 1 } } };
  const fed = at({ ...full, fuel: { at: NOW, n: 0 } }, { do: "garden", act: { do: "eat", k: "apple" } });
  assert.deepEqual([fed.bag.fuel.n, fed.gave.fed, fed.gave.woke, fed.bag.garden.fruit.apple], [24, 24, true, 1]);
  assert.equal(at({ ...full, fuel: { at: NOW, n: 0 } }, { do: "garden", act: { do: "eat", k: "blueberry" } }).bag.xp, full.xp + 5);
  assert.ok(!play({ ...full, fuel: { at: NOW, n: 96 } }, { do: "garden", act: { do: "eat", k: "apple" } }, F, NOW, 0).ok, "not when he's full");
  // The last letter of a chapter always comes home with its seed.
  const last = home(b, { pines: 2, lake: 3, village: 3, peaks: 3 }, 0.9);
  assert.deepEqual([last.chapter, last.seed], [1, "tulip"]);
  // Brent's never short, and only he can skip a day.
  assert.ok(!play(b, { do: "skip" }, F, NOW, 0).ok);
  const own = { ...F, owner: true };
  let mine = go({ ...START_BAG, dust: 0 }, { do: "garden", act: { do: "plot" } }, NOW, 0, own).bag;
  assert.equal(mine.dust, 0);
  mine = go(mine, { do: "garden", act: { do: "plant", i: 0, k: "poppy" } }, NOW, 0.4, own).bag;
  mine = go(mine, { do: "skip" }, NOW, 0, own).bag;
  assert.ok(mine.garden.beds[0]!.g > 0 && mine.garden.book.poppy, "grown in a day, and in the book");
});
test("friends can water a garden and send flowers, and nobody ends up with more than was given", async () => {
  const [a, z] = [await rider("jess"), await rider("wren")];
  const [me, wren] = [await a.me(), await z.me()];
  assert.deepEqual(await splashFor(sql, me, "wren"), { ok: false, error: "locked" });
  assert.deepEqual(await splashFor(sql, me, "jess"), { ok: false, error: "nobody" });
  const save = (id: string, bag: object) => sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb) on conflict (account_id) do update set bag = excluded.bag, rev = squad_purse.rev + 1", [id, JSON.stringify(bag)]);
  const bed = { k: "poppy", s: 4, g: 3, t: Date.now(), wet: 0, got: "", n: 0 };
  await save(z.id, { dust: 10, garden: { own: true, beds: [bed] } });
  await save(a.id, { dust: 10, garden: { own: true, beds: [], cut: { rose: 1, peony: 1 } } });
  const s = await splashFor(sql, me, "wren");
  assert.ok(s.ok && s.gave.dust === SPLASH_DUST);
  assert.deepEqual(await splashFor(sql, me, "wren"), { ok: false, error: "already" });
  const page = (await readPage(sql, me, "wren"))!;
  assert.ok(page.garden?.beds[0]?.wet && !("cut" in page.garden));
  assert.deepEqual((await readPurse(sql, wren)).bag.garden.by.who, ["jess"]);
  const g = await giveTo(sql, me, "wren", "rose");
  assert.ok(g.ok && g.gave.dust === 3 && !g.bag.garden.cut.rose);
  assert.deepEqual(await giveTo(sql, me, "wren", "rose"), { ok: false, error: "locked" });
  const w = (await readPurse(sql, wren)).bag;
  assert.deepEqual([w.dust, w.garden.cut, w.garden.post[0].from], [13, { rose: 1 }, "jess"]);
  // Straight back again pays nobody twice.
  const back = await giveTo(sql, wren, "jess", "rose");
  assert.ok(back.ok && back.gave.dust === undefined);
  assert.equal((await readPurse(sql, me)).bag.dust, 10 + SPLASH_DUST + 3);
});
