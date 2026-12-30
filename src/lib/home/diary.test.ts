import { draw, lookOf } from "../../app/doodles";
import { FLOWERS, TREES } from "./garden";
import { CRITTERS } from "./goods";
import { HABIT_IDS } from "./habits";
import { PLACES } from "./trips";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { giveFive, join, leaveNote, meet, openSession, saveProfile, setBanned, visit, whoIs, type Account } from "./accounts.server";
import { START_BAG } from "./bag";
import { beat, doDeed, passOn, send, sendHome } from "./dash.server";
import { caption, choose, didOf, EVERY_TAKE, gathered, KINDS, readDiaryPage, take, topHere, type Did, type Kind, HERE_KINDS, type DiaryPage } from "./diary";
import { diaryBrief, diaryDue, readDiary, tidyDid, wasRead, write } from "./diary.server";
import { doIt } from "./purse.server";
import { romp } from "./romp.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try cascade"); });
after(() => pg.close());
async function person(username: string, birth = { month: 6, day: 15 }): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  return me();
}
/** Whatever offset makes it this hour where they are, right now. */
const at = (hour: number) => { const d = new Date(); let off = (d.getUTCHours() - hour) * 60; if (off > 720) off -= 1440; if (off < -720) off += 1440; return off; };

test("everything he could draw has something written under it, and something from Tyrone", () => {
  const d = { c: "lynx-kit", first: true, rare: "rare", to: "pines", pal: "ladybug", n: 3, name: "Sarah", kind: "race", k: "rose", game: "run", u: "sarah" };
  for (const k of KINDS) { const line = caption({ k, d: k === "ran" ? { to: [{ u: "s", name: "Sarah" }] } : d }); assert.ok(line.length > 8 && /[.]$/.test(line) && !/undefined|NaN|null/.test(line), `${k}: ${line}`); }
  for (const k of KINDS) { const line = caption({ k, d: {} }); assert.ok(!/undefined|NaN|null/.test(line), `${k} with nothing: ${line}`); assert.ok(take({ v: 1, n: 1, seed: 3, main: { k, d: {} }, bits: [] })); }
  assert.ok(EVERY_TAKE.length > 45 && EVERY_TAKE.every((t) => !/—/.test(t)));
  assert.equal(caption({ k: "came", d: { name: "Sarah", more: ["Mike"] } }), "Sarah's Georgie came over to play, and so did Mike's.");
});
test("he draws the biggest thing, puts the rest round the edge, and doesn't go on about it", () => {
  const day: Did[] = [{ k: "play", d: { c: "ladybug" } }, { k: "hatch", d: { c: "little-moon", first: true, rare: "legendary" } }, { k: "five", d: { name: "Mike" } }];
  for (let s = 1; s < 60; s += 1) { const p = choose(day, [], s, 9); assert.equal(p.main.k, "hatch"); assert.equal(p.bits.length, 2); }
  assert.deepEqual(choose(day, [], 7, 4), choose(day, [], 7, 4), "the same page every time he's asked");
  const two: Did[] = [{ k: "trip", d: { to: "pines" } }, { k: "note", d: { name: "Mike" } }];
  let other = 0;
  for (let s = 1; s < 200; s += 1) if (choose(two, ["trip", "trip", "trip"], s, 9).main.k === "note") other += 1;
  assert.ok(other > 190, "three trips in a row's enough");
  assert.equal(choose([], [], 5, 9).main.k, "quiet");
  assert.equal(choose(day, [], 5, 1).main.k, "new", "the first page is always the night he landed");
  assert.equal(choose([{ k: "birthday", d: {} }, ...day], ["birthday"], 5, 40).main.k, "birthday");
  assert.deepEqual(gathered([{ k: "note", d: { name: "A" } }, { k: "note", d: { name: "B" } }, { k: "note", d: { name: "A" } }]), [{ k: "note", d: { name: "A", more: ["B"] } }]);
  assert.equal(topHere({ knocked: 3, ceiling: 1 }), "ceiling");
  assert.equal(topHere({}), null);
});
test("only what matters to him counts", () => {
  const b = START_BAG;
  const say = (...a: Parameters<typeof didOf>) => didOf(...a).map((x): Kind => x.k);
  assert.deepEqual(say({ do: "daily" }, { dust: 10 }, b, { ...b, streak: 3 }), []);
  assert.deepEqual(say({ do: "daily" }, { dust: 10 }, b, { ...b, streak: 30 }), ["streak"]);
  assert.deepEqual(say({ do: "buy", item: "hat:fox" }, {}, b, b), []);
  assert.deepEqual(say({ do: "home" }, { to: "pines", part: 3, chapter: 1 }, b, b), ["chapter"]);
  assert.deepEqual(say({ do: "home" }, { to: "pines", part: 3 }, b, b), ["letter"]);
  assert.deepEqual(say({ do: "home" }, { to: "pines", part: 1 }, b, b), ["trip"]);
  assert.deepEqual([3, 5, 7].map((n) => say({ do: "play", critter: "ladybug" }, {}, b, { ...b, bond: { ladybug: n } })[0]), ["friend", "play", "bff"]);
  assert.deepEqual(say({ do: "game", game: "run", score: 40 }, { best: false }, b, b), []);
  assert.deepEqual(say({ do: "garden", act: { do: "gather", i: 0 } }, {}, { ...b, garden: { ...b.garden, beds: [{ k: "rose" } as never] } }, b), ["bloom"]);
});
test("a page a night, from eight o'clock, about what really happened", async () => {
  const [me, sarah] = [await person("jess"), await person("sarah")];
  assert.equal(await write(sql, me, at(15)), null, "it's the middle of the afternoon, and there's nothing from last night");
  assert.ok((await doIt(sql, me, { do: "hatch" })).ok);
  await visit(sql, sarah, "jess", "2030-01-01");
  await leaveNote(sql, sarah, "jess", "hi");
  await giveFive(sql, sarah, "jess");
  const one = (await write(sql, me, at(21)))!;
  assert.deepEqual([one.page.n, one.page.main.k], [1, "new"]);
  assert.ok(one.page.bits.length === 2);
  assert.equal(await write(sql, me, at(22)), null, "one's enough");
  // The next night there's a new one, and nothing's written about twice.
  await sql.query("update squad_diary set day = day - 1, upto = upto - interval '1 hour'");
  await sql.query("update squad_did set at = at - interval '2 hours'"); await sql.query("update squad_visit set at = at - interval '2 hours'"); await sql.query("update squad_note set created_at = created_at - interval '2 hours'"); await sql.query("update squad_five set at = at - interval '2 hours'");
  await romp(sql, me, "jess", "sarah", "race", "2030-01-01");
  const two = (await write(sql, me, at(21)))!;
  assert.deepEqual([two.page.n, two.page.main.k, caption(two.page.main)], [2, "romp", "He raced sarah's Georgie round the island."]);
  assert.deepEqual(two.page.bits, []);
  const all = await readDiary(sql, me);
  assert.deepEqual([all.n, all.pages.map((p) => p.page.n), all.pages.map((p) => p.read)], [2, [2, 1], [false, false]]);
  assert.deepEqual(await diaryDue(sql, me, at(21)), { fresh: true, n: 2 });
  await wasRead(sql, me);
  assert.deepEqual(await diaryDue(sql, me, at(21)), { fresh: false, n: 0 });
  assert.equal((await readDiary(sql, sarah)).n, 0, "his and nobody else's");
  assert.match(await diaryBrief(sql, me), /He raced sarah's Georgie/);
  // She gets shown out. Her name comes off every page she's on.
  await setBanned(sql, "sarah", true);
  assert.equal(caption((await readDiary(sql, me)).pages[0].page.main), "He raced a friend's Georgie round the island.");
});
test("didn't come by that evening: it's there in the morning. Didn't come by at all: no page, and no telling off", async () => {
  const me = await person("jess");
  assert.ok((await write(sql, me, at(21))));
  await sql.query("update squad_diary set day = day - 3, upto = upto - interval '3 days'");
  assert.equal(await write(sql, me, at(9)), null, "away for days, and nothing to draw");
  const sarah = await person("sarah");
  await visit(sql, sarah, "jess", "2030-01-01");
  await sql.query("update squad_visit set at = now() - interval '14 hours'");
  const p = (await write(sql, me, at(9)))!;
  assert.equal(p.page.main.k, "came");
  const today = new Date(Date.now() - at(9) * 60_000).toISOString().slice(0, 10);
  assert.ok(p.day < today, `${p.day} is before ${today}`);
  assert.equal(await write(sql, me, at(10)), null);
  assert.ok(await write(sql, me, at(20)), "and tonight's is still to come");
});
test("a birthday beats everything, and silly clocks don't get anybody anywhere", async () => {
  const d = new Date(Date.now() - at(21) * 60_000);
  const me = await person("jess", { month: d.getUTCMonth() + 1, day: d.getUTCDate() });
  await sql.query("insert into squad_diary (account_id, day, page, upto) values ($1, '2020-01-01', '{\"n\":1,\"seed\":1,\"main\":{\"k\":\"new\",\"d\":{}},\"bits\":[]}', now() - interval '20 days')", [me.id]);
  assert.equal((await write(sql, me, at(21)))?.page.main.k, "birthday");
  for (const off of [NaN, 1e9, "x", null, -1e9]) await write(sql, me, off);
  assert.ok((await readDiary(sql, me)).n <= 4);
  assert.equal(readDiaryPage({ main: { k: "robbery" } }), null);
  assert.equal(readDiaryPage(null), null);
});
test("a run goes in both diaries: how far he got, and who dropped in", async () => {
  const [jess, sarah, mike] = [await person("jess"), await person("sarah"), await person("mike")];
  for (const a of [jess, sarah, mike]) { assert.ok((await doIt(sql, a, { do: "pour", n: 6 })).ok); await beat(sql, a, true); await write(sql, a, at(21)); }
  await sql.query("update squad_diary set day = day - 1, upto = now() - interval '1 second'");
  await send(sql, jess, "sarah", 1, 0.5);
  const g = (await beat(sql, sarah, true)).guest!;
  await doDeed(sql, sarah, g.id, "five");
  assert.ok((await passOn(sql, sarah, g.id, "mike", 1, 0.5)).ok);
  const h = (await beat(sql, mike, true)).guest!;
  await sendHome(sql, mike, h.id);
  assert.equal(caption((await write(sql, jess, at(21)))!.page.main), "He ran to sarah's phone, and then mike's.");
  assert.equal(caption((await write(sql, sarah, at(21)))!.page.main), "jess's Georgie turned up on your phone.");
  assert.equal((await write(sql, mike, at(21)))!.page.main.k, "drop");
  await sql.query("insert into squad_did (account_id, at, k) values ($1, now() - interval '50 days', 'pour')", [jess.id]);
  await tidyDid(sql);
  assert.equal((await sql.query("select 1 from squad_did where at < now() - interval '40 days'")).length, 0);
});

test("he can draw every sort of day there is, the same way twice, and keeps it on the paper", () => {
  const me = lookOf(["#3a2a20", "#5cff9a", "#ffb52e", "cowboy"]);
  const days: Did[] = [
    ...KINDS.filter((k) => k !== "quiet").map((k): Did => ({ k, d: { name: "Zoë 🌙 O'Neil", u: "zoe", more: ["Tuck"], c: "alley-fox", to: k === "ran" ? [{ u: "a", name: "Wren" }, { u: "b", name: "" }] : "lake", k: "rose", n: 4200, id: "mug", game: "run", kind: "race" } })),
    ...CRITTERS.flatMap((c): Did[] => [{ k: "hatch", d: { c: c.id, rare: c.rarity } }]), ...PLACES.map((p): Did => ({ k: "trip", d: { to: p.id, pal: "creek-otter" } })), ...HABIT_IDS.map((id): Did => ({ k: "habit", d: { id } })),
    ...[...FLOWERS, ...TREES].map((f): Did => ({ k: f.fruit ? "fruit" : "bloom", d: { k: f.id, tree: TREES.includes(f) } })), ...["five", "catch", "dance", "race", "fire"].map((kind): Did => ({ k: "romp", d: { name: "Tuck", kind } })), ...[0, 1, 2, 3, 4].map((way): Did => ({ k: "quiet", d: { way } })),
    // And if something's missing, he draws what he can.
    ...KINDS.map((k): Did => ({ k, d: {} })),
  ];
  days.forEach((main, i) => {
    const page: DiaryPage = { v: 1, n: i + 1, seed: 100 + i * 31, main, bits: [days[(i + 7) % days.length], days[(i + 19) % days.length]] };
    const a = draw(page, { me, name: "Jess", here: HERE_KINDS[i % HERE_KINDS.length] });
    assert.ok(a.length > 25, `${main.k} is nearly empty`);
    for (const s of a) { assert.ok(s.xy.length >= 4 && s.xy.length % 2 === 0); for (let j = 0; j < s.xy.length; j += 2) assert.ok(Number.isFinite(s.xy[j]) && s.xy[j] > -30 && s.xy[j] < 130 && s.xy[j + 1] > -30 && s.xy[j + 1] < 140, `${main.k} ${JSON.stringify(main.d)} runs off the page at ${s.xy[j]},${s.xy[j + 1]}`); }
    assert.deepEqual(draw(page, { me, name: "Jess", here: HERE_KINDS[i % HERE_KINDS.length] }), a);
    assert.ok(caption(main).length > 8 && !/undefined|null|NaN/.test(caption(main)), caption(main));
  });
});
