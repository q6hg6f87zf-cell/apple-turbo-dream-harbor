import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { keyOf } from "../live/hear";
import { deskOf, listen as hearLive, roomKnocks, watchMe } from "../live/ear.server";
import { join, makeOwner, meet, openSession, readPage, saveProfile, saveSettings, setHidden, whoIs } from "./accounts.server";
import { BLANK_MEMORY, jotAll, mayShare, openHalf, readMemo, safeLength, splitNotes, writeMemo, type Jot } from "./docs";
import { amendMemory, forgetAll, jotDown, keepBasics, memoryPages, readAbout, readMemory, readSkills, readSoul, saveAbout, saveMemory, saveSkills, saveSoul } from "./docs.server";
import { aboutLives, coachBrief, findings, read as readLives } from "./coach";
import { editProfile, missing } from "./shape";
import type { Fan, Totals } from "./totals";
import { check, drum, hands, hits, lock, play, readDraw, readEntries, run, sha256, tidyEntries, type Entry } from "./draws";
import { addEntries, draws, editDraw, entriesOf, linkEntry, lockDraw, newDraw, onNow, reopenDraw, runDraw, sentPrize, tellDraw, untold } from "./draws.server";
import { amend, endPoll, listen, newPoll, newSticker, pin, search, speak, stickers, vote } from "./fire.server";
import { kindOf, loadMedia, saveMedia } from "./media.server";
import { receipt, rooms } from "./receipts.server";
import { idOf, join as weld, place, sweep } from "../../app/moveapps";
import { fitLayout, type Layout } from "./settings";
import { chart, readBirth, SIGNS } from "./stars";
import { answer, begin, brief, newsFor, think } from "./talk.server";
import { cry, happenings, saveEvent } from "./town.server";
import { readTie, readWorld } from "./world.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DIR = path(import.meta.dirname, "../../../migrations");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8"));
});
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting, squad_person, squad_say, squad_live, live_room, live_seen, squad_cheer, squad_event, squad_doc, live_ear cascade; insert into live_ear (id) values (1)"));
after(() => pg.close());
async function rider(username: string, more: object = {}) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  const r = await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "US", region: "Texas", map: "off", ...more });
  assert.ok(r.ok);
  await meet(sql, await me());
  return { id: made.id, me };
}

test("an update never deletes: every migration from here on only adds", async () => {
  for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql") && x >= "0021")) {
    // What a function does while the site runs is its own business; this is about what the update itself does.
    const s = (await readFile(path(DIR, f), "utf8")).replace(/--.*$/gm, "").replace(/\$\$[\s\S]*?\$\$/g, "").toLowerCase();
    assert.ok(!/\b(drop\s+(table|column|schema|type)|truncate|delete\s+from|rename\s+(to|column)|alter\s+column\s+\w+\s+(type|set\s+data))\b/.test(s), `${f} takes something away`);
    assert.ok(!/(^|;)\s*update\s/.test(s), `${f} rewrites something`);
  }
});

class Sock {
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null;
  onerror = null;
  close() { /* The listener hung up. */ }
}
const user = (id: string, h: string) => ({ userId: id, uniqueId: h, nickname: h.toUpperCase() });
let mid = 0;
const m = (type: string, u: object, data: object = {}) => ({ type: `Webcast${type}Message`, data: { common: { msgId: `k${(mid += 1)}`, roomId: "777001" }, user: u, ...data } });
async function live(frames: object[], desk?: Parameters<typeof hearLive>[1] extends infer O ? (O extends { desk?: infer D } ? D : never) : never) {
  process.env.TIKTOK_SIGN_API_KEY = "k";
  const s = new Sock();
  const done = hearLive(sql, { desk, now: true, open: () => s as unknown as WebSocket, flush: 15, shift: 4000 });
  await new Promise((ok) => setTimeout(ok, 30));
  s.onmessage?.({ data: JSON.stringify({ messages: frames }) });
  await new Promise((ok) => setTimeout(ok, 60));
  s.onclose?.({ code: 4005, reason: "" });
  assert.equal(await done, "ended");
}
const gift = (u: object, name: string, coins: number, many = 1) => m("Gift", u, { repeatCount: many, repeatEnd: 1, gift: { name, diamondCount: coins, type: 1 } });

test("receipts: what was said and sent, in full, and a link code never shows", async () => {
  const boss = await rider("brent1");
  await makeOwner(sql, boss.id);
  const jess = await rider("jess");
  const claim = (await jess.me()).claim;
  const frames = [m("RoomUserSeq", {}, { viewerCount: 42 }), m("Chat", user("111", "jess"), { content: `moon ${claim}` }), m("Chat", user("222", "bob"), { content: "evening all" }), gift(user("222", "bob"), "Rose", 1, 10), gift(user("111", "jess"), "Galaxy", 1000), m("Chat", user("999", "fancybannock_"), { content: "welcome in" }), m("Social", user("222", "bob"), { action: 1 })];
  await live(frames);
  const me = await jess.me();
  const [r] = await rooms(sql, me, "brent");
  assert.deepEqual([r.name, r.peak, r.comments, r.gifts, r.coins, r.follows, r.people, r.on, r.mine], ["Brent", 42, 3, 11, 1010, 1, 2, false, false]);
  const full = (await receipt(sql, me, r.id))!;
  assert.deepEqual(full.gifts.map(({ name, many, coins }) => ({ name, many, coins })), [{ name: "Galaxy", many: 1, coins: 1000 }, { name: "Rose", many: 10, coins: 10 }]);
  assert.equal(full.guests[0].name, "JESS");
  assert.equal(full.guests[0].u, "jess"); // Typing the code tied the TikTok to the account.
  const said = full.moments.filter((x) => x.kind === "c").map((x) => x.body);
  assert.ok(said.includes("evening all") && said.includes("welcome in") && !said.some((x) => x.includes(claim)));
  assert.equal((await receipt(sql, me, r.id, { find: "evening" }))!.moments.length, 1);
  assert.equal((await receipt(sql, me, r.id, { kind: "g" }))!.moments.length, 2);
  // The host's own words don't score, and hearing it all twice changes nothing.
  assert.equal((await sql.query("select 1 from live_visit")).length, 2);
  await sql.query("update live_ear set until = 'epoch'");
  await live(frames);
  assert.equal((await rooms(sql, me, "brent"))[0].coins, 1010);
  await setHidden(sql, me, true);
  const seen = (await receipt(sql, await (await rider("ann")).me(), r.id))!;
  assert.ok(seen.guests.some((g) => g.name === "A quiet star") && !JSON.stringify(seen).includes("JESS"));
});

test("a member's LIVE is theirs alone, and only once they've proved it's theirs", async () => {
  const ann = await rider("ann");
  assert.equal(await deskOf(sql, ann.id), null);
  assert.equal(await watchMe(sql, ann.id, true), "ok");
  const host = user("555", "ann");
  await live([m("Chat", user("222", "bob"), { content: "hi" })], (await deskOf(sql, ann.id))!);
  assert.equal((await rooms(sql, await ann.me(), "squad")).length, 0);
  await sql.query("update room_ear set until = 'epoch'");
  await live([m("Chat", user("222", "bob"), { content: `moon ${(await ann.me()).claim}` })], (await deskOf(sql, ann.id))!);
  assert.equal((await ann.me()).proven, "bob"); // Whoever typed it is who it belongs to.
  assert.equal((await rooms(sql, await ann.me(), "squad")).length, 0); // So a stranger's LIVE never gets kept.
  await sql.query(`update squad_account set proven = '', person_key = null, profile = profile || '{"tiktok":"ann"}'`);
  await sql.query("update room_ear set until = 'epoch'");
  await live([m("Chat", host, { content: `moon ${(await ann.me()).claim}` }), gift(user("222", "bob"), "Rose", 5)], (await deskOf(sql, ann.id))!);
  const [r] = await rooms(sql, await ann.me(), "squad");
  assert.deepEqual([r.host, r.coins, r.mine], ["ann", 5, true]);
  assert.equal((await sql.query("select 1 from live_visit")).length, 0); // No Moon Standings.
  assert.equal((await sql.query("select 1 from squad_live")).length, 0);
  for (const n of ["bee1", "bee2"]) await watchMe(sql, (await rider(n)).id, true);
  assert.equal(await watchMe(sql, (await rider("bee3")).id, true), "ok");
  // Only so many at once. The rest wait their turn, except one that's already under way.
  process.env.MEMBER_LIVES = "2";
  await sql.query("update room_ear set state = 'off', tried_at = 'epoch'");
  await sql.query("update room_ear set until = now() + interval '20 seconds', state = 'listening' where account_id in (select account_id from room_ear order by account_id limit 2)");
  assert.deepEqual(await roomKnocks(sql), []);
  await sql.query("update room_ear set state = 'next' where state = 'listening'");
  assert.equal((await roomKnocks(sql)).length, 2);
  delete process.env.MEMBER_LIVES;
});

test("draws: everybody's chance is their share of the tickets, in every style", () => {
  const list: Entry[] = [{ name: "A", tickets: 6 }, { name: "B", tickets: 3 }, { name: "C", tickets: 1 }];
  const seal = sha256("a secret");
  const deal = (style: "wheel" | "hat" | "balls", l = list) => { const d = lock(style, l, seal); assert.ok(typeof d === "object"); return d; };
  for (const s of [{ style: "wheel", knockout: false }, { style: "wheel", knockout: true }, { style: "hat", knockout: false }, { style: "balls", knockout: false }] as const) {
    const won: Record<string, number> = { A: 0, B: 0, C: 0 };
    const d = deal(s.style);
    const N = 3000;
    for (let i = 0; i < N; i += 1) won[play({ ...s, winners: 1 }, d, `s${i}`).winners[0]] += 1;
    assert.ok(Math.abs(won.A / N - 0.6) < 0.05 && Math.abs(won.C / N - 0.1) < 0.035, `${s.style} ${s.knockout} ${JSON.stringify(won)}`);
  }
  assert.deepEqual([drum(1), drum(100), drum(4368), drum(4369), drum(20_000)], [[16, 5], [16, 5], [16, 5], [24, 5], [24, 5]]);
  // Everybody's numbers: theirs alone, in proportion, and the same for anybody who works them out.
  const d = deal("balls");
  const h = hands(d);
  assert.deepEqual([...h].map(([n, c]) => [n, c.length]), [["A", 2616], ["B", 1308], ["C", 436]]);
  assert.equal(new Set([...h.values()].flat()).size, 4360);
  assert.deepEqual(hands(deal("balls")), h);
  assert.equal(hits("3-7-10", [10, 3, 1]), 2);
  for (let i = 0; i < 300; i += 1) for (const x of play({ style: "balls", knockout: false, winners: 3 }, d, `t${i}`).balls!.draws) assert.ok(x.name && x.nums.length === 5 && new Set(x.nums).size === 5, "no go's wasted");
  const three = run({ style: "balls", knockout: false, winners: 3 }, d, "a secret");
  assert.equal(new Set(three.winners).size, 3);
  for (const x of three.balls!.draws) if (x.name) assert.ok(h.get(x.name)!.includes([...x.nums].sort((a, b) => a - b).join("-")));
  // Checking it afterwards, honest and not.
  const how = { style: "balls", knockout: false, winners: 3, seal, deal: d, result: three } as const;
  assert.deepEqual(check(how), { seal: true, list: true, result: true });
  assert.deepEqual(check({ ...how, result: { ...three, winners: ["C", "B", "A"] } }).result, three.winners.join() === "C,B,A");
  assert.equal(check({ ...how, result: { ...three, secret: "another" } }).seal, false);
  assert.equal(check({ ...how, deal: { ...d, entries: [{ name: "A", tickets: 1 }, ...d.entries.slice(1)] } }).list, false);
  assert.equal(lock("hat", [], seal), "empty");
  for (const t of ["", "abc", "é".repeat(200), "x".repeat(55), "x".repeat(64)]) assert.equal(sha256(t), createHash("sha256").update(t).digest("hex"));
  // Two people called Jess stay two people. One person in twice is still one.
  assert.deepEqual(tidyEntries([{ id: "1", name: "Jess", at: "jess1", tickets: 2 }, { id: "2", name: "Jess", at: "jess2", tickets: 1 }, { id: "1", name: "Jessie", tickets: 3 }]).map((e) => [e.name, e.tickets]), [["Jess (@jess1)", 5], ["Jess (@jess2)", 1]]);
  assert.deepEqual(readEntries("Jess 3\n\nBob x2\nAnn, 4\nMary Jane\njess\nR2D2"), [{ name: "Jess", tickets: 4 }, { name: "Bob", tickets: 2 }, { name: "Ann", tickets: 4 }, { name: "Mary Jane", tickets: 1 }, { name: "R2D2", tickets: 1 }]);
  assert.equal(readDraw({ title: "x", style: "dice" }), null);
});

test("gifts turn into entries by themselves: enough in one LIVE, never added up across two", async () => {
  const boss = await rider("brent1");
  await makeOwner(sql, boss.id);
  const me = await boss.me();
  const id = (await newDraw(sql, me, { title: "Love away", prize: "A hoodie", style: "hat", official: true, rule: { min: 500, gift: "", each: false, word: "" } }))!;
  await live([gift(user("222", "bob"), "Lion", 300), gift(user("222", "bob"), "Rose", 200), gift(user("333", "kat"), "Rose", 499)]);
  await sql.query("update live_ear set until = 'epoch'");
  // Kat sends 499 again in another LIVE. Still not 500 in one.
  await live([gift(user("333", "kat"), "Rose", 499)].map((x) => ({ ...x, data: { ...x.data, common: { ...x.data.common, roomId: "777002" } } })));
  const brief2 = (l: Entry[]) => l.map((e) => [e.name, e.at, e.tickets]).sort();
  const first = (await entriesOf(sql, me, id))!;
  assert.deepEqual(brief2(first.live), [["BOB", "bob", 1]]);
  assert.deepEqual(first.close, [{ name: "KAT", at: "kat", coins: 499 }]);
  await editDraw(sql, me, id, { rule: { min: 200, gift: "rose", each: true, word: "" } });
  assert.deepEqual(tidyEntries((await entriesOf(sql, me, id))!.live).map((e) => [e.name, e.tickets]).sort(), [["BOB", 1], ["KAT", 4]]);
  await addEntries(sql, me, id, "Walk-in 2");
  const both = await Promise.all([runDraw(sql, me, id), runDraw(sql, me, id)]);
  const names = both.map((d) => d && typeof d === "object" && d.result!.winners[0]);
  assert.ok(names[0] && (names[1] === null || names[0] === names[1]));
  assert.equal(await runDraw(sql, me, id), null);
  // Nothing at the campfire while the wheel's still turning. Then once, however many times it's asked.
  assert.equal((await sql.query("select 1 from squad_say where event ->> 'kind' = 'draw'")).length, 0);
  assert.deepEqual(await untold(sql), []);
  assert.equal(await tellDraw(sql, id), false, "not before the show's over, whoever asks");
  await sql.query(`update squad_draw set closed_at = now() - interval '5 minutes', result = result || '{"starts":"2026-01-01T00:00:00Z"}' where id = $1`, [id]);
  assert.deepEqual(await untold(sql), [id]);
  await Promise.all([tellDraw(sql, id), tellDraw(sql, id)]);
  assert.deepEqual(await untold(sql), []);
  assert.equal(await addEntries(sql, me, id, "Late 1"), false);
  const f = await listen(sql, me);
  assert.equal(f.said.filter((s) => s.event?.kind === "draw").length, 1);
  const kat = await (await rider("kat")).me();
  assert.equal((await draws(sql, kat)).length, 1); // Official ones are there for everybody to check.
  const own = (await newDraw(sql, kat, { title: "Mine", style: "wheel", official: true, seen: false }))!;
  assert.equal((await entriesOf(sql, kat, own))!.draw.official, false);
  assert.equal(await entriesOf(sql, me, own), null);
});

test("a draw can be just for people on the site, and whoever runs it sees who missed out", async () => {
  const boss = await rider("brent3");
  await makeOwner(sql, boss.id);
  const me = await boss.me();
  const kat = await rider("katy2");
  await sql.query("insert into squad_person (person_key, name) values ($1, 'KAT') on conflict do nothing", [keyOf("333")]);
  await sql.query("update squad_account set person_key = $2, proven = 'kat' where id = $1", [kat.id, keyOf("333")]);
  const rule = { min: 100, gift: "", each: true, word: "", site: true };
  const id = (await newDraw(sql, me, { title: "Dust", prize: "100 Moon Dust", style: "wheel", official: true, rule }))!;
  await live([gift(user("222", "bob"), "Lion", 300), gift(user("333", "kat"), "Rose", 250), gift(user("444", "sue"), "Rose", 40)]);
  const d = (await entriesOf(sql, me, id))!;
  assert.deepEqual(d.live.map((e) => [e.u, e.tickets]), [["katy2", 2]]);
  assert.deepEqual(d.away, [{ name: "BOB", at: "bob" }], "sue never got there, so she's not on the list");
  assert.deepEqual(d.close, [], "nobody's nearly in a draw they can't be in");
  assert.deepEqual((await entriesOf(sql, await kat.me(), id))!.away, [], "nobody else sees that");
  // Switch it off, and everybody's back in.
  await editDraw(sql, me, id, { rule: { ...rule, site: false } });
  const all = (await entriesOf(sql, me, id))!;
  assert.deepEqual([all.live.length, all.away.length, all.close.length], [2, 0, 1]);
});

test("draws know who's who: same name, new name, typed or sent, on the site or not", async () => {
  const boss = await rider("brent2");
  await makeOwner(sql, boss.id);
  const me = await boss.me();
  const kat = await rider("katy");
  await sql.query("insert into squad_person (person_key, name) values ($1, 'KAT')", [keyOf("333")]);
  await sql.query("update squad_account set person_key = $2, proven = 'kat' where id = $1", [kat.id, keyOf("333")]);
  const id = (await newDraw(sql, me, { title: "Who", style: "balls", rule: { min: 100, gift: "", each: true, word: "Moon me!" } }))!;
  await live([gift(user("333", "kat"), "Lion", 200), gift({ ...user("444", "two"), nickname: "KAT" }, "Lion", 100), m("Chat", user("555", "quiet"), { content: "ok MOON ME please" }), m("Chat", user("666", "nope"), { content: "moon men" })]);
  await addEntries(sql, me, id, "@kat 3\nWalk In 2\n@stranger");
  const now = (await entriesOf(sql, me, id))!;
  const list = tidyEntries([...now.typed, ...now.live]);
  assert.deepEqual(list.map((e) => [e.name, e.at, e.u, e.tickets]), [["@kat", "kat", "katy", 5], ["Walk In", undefined, undefined, 2], ["@stranger", "stranger", undefined, 1], ["KAT", "two", undefined, 1], ["QUIET", "quiet", undefined, 1]]);
  // A typed name that's somebody here is only ever offered, and it's the host who says yes.
  await rider("walkin", { callName: "Walk In" });
  const typed = (await entriesOf(sql, me, id))!.typed.find((e) => e.name === "Walk In")!;
  assert.deepEqual([typed.u, typed.maybe], [undefined, { u: "walkin", name: "Walk In" }]);
  assert.equal(await linkEntry(sql, await kat.me(), id, typed.n, "katy"), false);
  assert.equal(await linkEntry(sql, me, id, typed.n, "walkin"), true);
  assert.equal((await entriesOf(sql, me, id))!.typed.find((e) => e.name === "Walk In")!.u, "walkin");
  // Locked: the numbers are out before anything's drawn, the secret isn't, and nothing can be slipped in.
  const locked = await lockDraw(sql, me, id);
  assert.ok(locked && typeof locked === "object" && locked.deal && !locked.result);
  assert.ok(!JSON.stringify(locked).includes((await sql.query<{ secret: string }>("select secret from squad_draw where id = $1", [id]))[0].secret));
  assert.equal(await addEntries(sql, me, id, "Late"), false);
  const seen = (await entriesOf(sql, await kat.me(), id))!;
  assert.equal(seen.draw.deal!.entries.find((e) => e.id === seen.me)?.name, "@kat", "she can find her own numbers");
  assert.equal(await onNow(sql, await kat.me()).then((o) => o?.id), id);
  assert.equal(await reopenDraw(sql, await kat.me(), id), false);
  assert.equal(await reopenDraw(sql, me, id), true);
  await addEntries(sql, me, id, "Late");
  const done = await runDraw(sql, me, id);
  assert.ok(done && typeof done === "object" && done.deal!.again === 1 && done.deal!.entries.length === 6);
  assert.deepEqual(check(done), { seal: true, list: true, result: true });
  assert.equal(await reopenDraw(sql, me, id), false);
  assert.equal(await sentPrize(sql, me, id, true), true);
});

const add = (part: "likes" | "lore" | "fire" | "us", text: string): Jot => ({ do: "add", part, text });
test("memory.md: plain headings, his notes never show, and nothing's written over", async () => {
  assert.deepEqual(splitNotes("Fine dog, partner. [[remember: Has a dog called Biscuit]]\n[[likes: Loves jam]]\n[[change: Works at the mill -> Works at the harbour]]\n[[forget: Looking for a truck]]"), { said: "Fine dog, partner.", notes: [add("us", "Has a dog called Biscuit"), add("likes", "Loves jam"), { do: "change", from: "Works at the mill", to: "Works at the harbour" }, { do: "forget", text: "Looking for a truck" }], acts: [], fire: null, reel: null });
  for (const cut of ["Hi there [", "Hi there [[", "Hi there [[remember: Has", "Hi there [[remember: Has a dog]", "Hi there [[likes: jam]]\n[[us: x]]"]) assert.equal("Hi there [[remember: x".slice(0, safeLength(cut)), "Hi there");
  assert.equal(safeLength("see [1] and [2] ok"), 18);
  const a = jotAll(BLANK_MEMORY, [add("us", "Has a dog called Biscuit"), add("likes", "Loves saskatoon jam")], "chat")!;
  assert.match(a, /dislikes\n- Loves saskatoon jam \(just us\)\n[\s\S]*Just between us\n- Has a dog called Biscuit\n/);
  assert.equal(openHalf(a), ""); // Said in private, so it stays there, whatever heading it's under.
  const b = jotAll(a, [add("likes", "Hates raisins"), add("fire", "Drives a truck")], "fire")!;
  assert.equal(readMemo("## Fine to mention at the campfire\n- Has a dog").fire[0]?.text, "Has a dog", "pages from before keep their place");
  assert.equal(openHalf(b), "## Likes and dislikes\n- Hates raisins\n## Campfire notes\n- Drives a truck");
  assert.equal(jotAll(b, [add("fire", "has a dog called biscuit.")], "chat"), null); // Already written down.
  assert.equal(openHalf("no headings at all, all private"), "");
  assert.equal(openHalf("## My own heading\n- something\n## Squad lore\n- The jam war"), "## Squad lore\n- The jam war");
});
test("memory.md: private lines can't be passed on, changed or found out from the campfire", () => {
  const md = jotAll(BLANK_MEMORY, [add("us", "Works at the mill"), add("lore", "Won the jam war")], "chat")!;
  assert.equal(jotAll(md, [{ do: "forget", text: "Works at the mill" }, { do: "change", from: "Won the jam war", to: "Lost the jam war" }], "fire"), null);
  // Asking for the campfire in private isn't enough: they have to have said it's fine.
  assert.equal(openHalf(jotAll(BLANK_MEMORY, [add("fire", "Has a cat called Toast")], "chat")!), "");
  assert.match(openHalf(jotAll(BLANK_MEMORY, [add("fire", "Has a cat called Toast")], "chat", mayShare("You can tell everybody about Toast"))!), /Toast/);
  assert.ok(mayShare("that's fine to share") && mayShare("puedes contarlo") && !mayShare("don't tell everybody") && !mayShare("I have a cat"));
  const now = jotAll(md, [{ do: "change", from: "works at the mill", to: "Works at the harbour since May" }], "chat")!;
  assert.ok(now.includes("harbour since May") && !now.includes("at the mill"));
  assert.ok(!jotAll(now, [{ do: "forget", text: "harbour" }], "chat")!.includes("harbour"));
  const two = jotAll(BLANK_MEMORY, [add("us", "Has a sister in Calgary"), add("us", "Has a brother in Calgary")], "chat")!;
  assert.equal(jotAll(two, [{ do: "forget", text: "Calgary" }], "chat"), null); // Which one? He doesn't guess.
  assert.equal(writeMemo(readMemo(now)), now);
});
test("the world map: a random spot till they pin it, and only the pin gets out", async () => {
  const jess = await rider("jess", { country: "CA", region: "Alberta", city: "Jasper", show: ["region"], map: "on" });
  const moose = await rider("moose", { country: "US", region: "Texas", city: "Marfa", show: ["region", "city"], map: "on" });
  const seen = async () => (await readWorld(sql, await moose.me())).dots.find((d) => d.u === "jess");
  const first = (await seen())!;
  assert.ok(!first.pinned && first.where === "Alberta, Canada" && first.lat > 49 && first.lat < 60);
  assert.deepEqual(await seen(), first); // It doesn't wander about from one look to the next.
  assert.ok(!JSON.stringify(await readWorld(sql, await moose.me())).includes("Jasper"));
  assert.equal((await readTie(sql, await moose.me(), "jess"))!.km, null); // Two random spots aren't any distance apart.
  const save = async (r: typeof jess, c: object) => assert.ok((await saveProfile(sql, await r.me(), c)).ok);
  await save(jess, { map: "on", pin: { lat: 52.873412, lon: -118.081234 } });
  const now = (await seen())!;
  assert.deepEqual([now.lat, now.lon, now.pinned], [52.87, -118.08, true]);
  assert.ok(!JSON.stringify((await sql.query("select profile from squad_account where id = $1", [jess.id]))).includes("52.873"), "the exact one is never kept");
  assert.equal((await readTie(sql, await moose.me(), "jess"))!.km, null);
  await save(moose, { map: "on", pin: { lat: 30.31, lon: -104.02 } });
  const km = (await readTie(sql, await moose.me(), "jess"))!.km!;
  assert.ok(km > 2600 && km < 2900, String(km));
  await save(jess, { pin: null });
  assert.deepEqual(await seen(), first);
  await save(jess, { map: "on", pin: { lat: 52.87, lon: -118.08 } });
  await save(jess, { map: "off" });
  assert.equal(await seen(), undefined);
  assert.ok(!JSON.stringify((await sql.query("select profile from squad_account where id = $1", [jess.id]))).includes("52.87"), "off the map means gone");
});
test("memory.md: a line at a time, on top of whatever Tyrone's written since, and one sitting is one version", async () => {
  const jess = await rider("jess");
  await saveMemory(sql, jess.id, BLANK_MEMORY, "tyrone");
  const lore = (text: string) => ({ side: "open" as const, tab: "lore" as const, text });
  assert.ok((await amendMemory(sql, jess.id, [{ now: lore("Built a raft") }]))!.includes("- Built a raft\n"));
  await amendMemory(sql, jess.id, [{ now: lore("Sank a raft") }]);
  assert.equal((await memoryPages(sql, jess.id)).length, 2);
  await jotDown(sql, jess.id, [{ do: "add", part: "us", text: "Can't swim" }], "chat");
  // Their page was opened before he wrote that. Both are there after.
  const now = (await amendMemory(sql, jess.id, [{ was: lore("Built a raft"), now: { ...lore("Built a raft"), side: "quiet" } }]))!;
  assert.ok(now.includes("Can't swim") && now.includes("- Built a raft (just us)\n- Sank a raft\n"));
  assert.equal(await readMemory(sql, jess.id), now.trimEnd());
  assert.deepEqual((await memoryPages(sql, jess.id)).map((p) => p.by), ["me", "tyrone", "me", "tyrone"]);
  // Another day is another version, and a page that's full says so and stays as it was.
  await sql.query("update squad_doc set at = at - interval '1 day'");
  await amendMemory(sql, jess.id, [{ was: lore("Sank a raft") }]);
  assert.equal((await memoryPages(sql, jess.id)).length, 5);
  const was = await readMemory(sql, jess.id);
  assert.equal(await amendMemory(sql, jess.id, Array.from({ length: 55 }, (_, i) => ({ now: lore(`${i} ${"x".repeat(230)}`) }))), null);
  assert.equal(await readMemory(sql, jess.id), was);
  // Nothing to do writes nothing.
  await amendMemory(sql, jess.id, [{ was: lore("Never there") }]);
  assert.equal((await memoryPages(sql, jess.id)).length, 5);
});
test("memory.md: filled in from the door, private where they said so, and kept in step", async () => {
  const birth = { month: 3, day: 9, year: 0 };
  const jess = await rider("jess", { birth, country: "CA", region: "Alberta", tiktok: "jess.moon", noTiktok: false, city: "Banff", show: ["region", "tiktok"] });
  await keepBasics(sql, jess.id, (await jess.me()).profile, "December 28, 2026");
  const md = await readMemory(sql, jess.id);
  assert.match(md, /Goes by jess\n- Birthday is March 9 \(just us\)\n- Lives in Alberta, Canada\n- Lives in or near Banff \(just us\)\n- On TikTok as @jess\.moon\n/);
  assert.ok(!openHalf(md).includes("March") && openHalf(md).includes("Alberta") && !openHalf(md).includes("Banff"));
  await saveMemory(sql, jess.id, md.replace("## The basics\n", "## The basics\n- Left handed\n"));
  const p = editProfile((await jess.me()).profile, { country: "US", region: "Texas", show: ["birthday"] });
  assert.ok(p.ok);
  await keepBasics(sql, jess.id, p.ok ? p.value : (await jess.me()).profile);
  const next = await readMemory(sql, jess.id);
  assert.ok(next.includes("Left handed") && next.includes("Lives in Texas") && !next.includes("Alberta") && next.includes("Joined the squad on December 28, 2026") && openHalf(next).includes("March 9"));
  assert.equal(missing({ ...(await jess.me()).profile, birth: { ...birth, month: 0, day: 0, time: "", tz: "", lat: null, lon: null, place: "" } }), "birth");
  assert.ok(await jotDown(sql, jess.id, [add("us", "Has a dog called Biscuit")], "chat"));
  assert.equal((await memoryPages(sql, jess.id)).length, 4); // Every page is still there.
  const said = await brief(sql, await jess.me(), "hello", "fire");
  assert.ok(!said.includes("Biscuit") && said.includes("March 9") && (await brief(sql, await jess.me(), "hello", "chat")).includes("Biscuit"));
  assert.match(await brief(sql, await jess.me(), "hello", "chat", "2027-03-09"), /BIRTHDAY/);
  await forgetAll(sql, jess.id);
  assert.equal(await readMemory(sql, jess.id), BLANK_MEMORY);
  assert.ok((await readSoul(sql)).startsWith("# Tyrone"));
  await saveSoul(sql, "# Tyrone\nA changed soul, long enough to count as one.");
  assert.ok((await brief(sql, await jess.me(), "hi", "fire")).includes("changed soul"));
  // An edit part-way through a conversation beats what he said before it.
  const j = await jess.me();
  const old = (await begin(sql, jess.id, null, "What model are you?"))!;
  await answer(sql, old, "T-0888, partner.");
  assert.equal(await newsFor(sql, j, old.thread), "");
  await saveSoul(sql, "# Tyrone\n\nYou are Tyrone, T-0900.\n\n## How you talk\nLike a cowboy.");
  const news = await newsFor(sql, j, old.thread);
  assert.ok(news.includes("You are Tyrone, T-0900.") && !news.includes("Like a cowboy") && !news.includes("memory page"));
  assert.ok((await newsFor(sql, j, null)).includes("T-0900"));
  await jotDown(sql, jess.id, [add("us", "Has a boat")], "chat");
  await saveMemory(sql, jess.id, "# Jess\n\n## Just between us\n- Likes trains");
  assert.ok((await newsFor(sql, j, old.thread)).includes("memory page") && !(await newsFor(sql, j, null)).includes("memory page"));
  const later = (await begin(sql, jess.id, null, "Hello"))!;
  await answer(sql, later, "Evenin'.");
  assert.equal(await newsFor(sql, j, later.thread), ""); // A conversation that started after it has nothing to unlearn.
  await jotDown(sql, jess.id, [add("us", "Has a horse")], "chat");
  assert.equal(await newsFor(sql, j, later.thread), ""); // His own notes aren't news to him.
  await forgetAll(sql, jess.id);
  await keepBasics(sql, jess.id, j.profile);
  assert.ok((await newsFor(sql, j, later.thread)).includes("memory page"));
  const sent: { messages: { role: string }[] }[] = [];
  const fake = (async (_: unknown, o: { body: string }) => { sent.push(JSON.parse(o.body)); return new Response("data: [DONE]\n\n"); }) as unknown as typeof fetch;
  for await (const _ of think([{ who: "me", text: "hi" }, { who: "tyrone", text: "T-0888" }, { who: "me", text: "Which model?", news }], "sys", fake)) void _;
  assert.deepEqual(sent[0].messages.map((m) => m.role), ["system", "user", "assistant", "system", "user"]);
  await saveSettings(sql, await jess.me(), { lang: "fr" });
  assert.match(await brief(sql, await jess.me(), "hi", "chat"), /Answer in French/);
});

/** A made-up month of LIVEs: Fridays are good, and the last few are better than the first few. */
const night = (i: number, coins: number, more = {}) => ({ id: `${i}`, startedAt: new Date(Date.UTC(2026, 10, 1 + i * 3, 3)).toISOString(), minutes: 60, people: 20 + i, peak: 9, comments: 100, likes: 10, follows: 2, shares: 0, gifts: 3, coins, ...more });
const fan = (name: string, more: Partial<Fan>): Fan => ({ key: name, name, at: name, coins: 0, gifts: 0, comments: 10, likes: 0, shares: 0, follows: 0, lives: 3, best: 0, score: 0, last: "2026-11-28T04:00:00.000Z", fresh: false, ...more });
const month = (lives: Totals["lives"], fans: Fan[]): Totals => ({ from: "2026-11-01", to: "2026-11-30", tz: "America/Edmonton", sum: { lives: lives.length, minutes: 600, people: 40, fresh: 5, comments: 1000, likes: 100, shares: 4, follows: 20, gifts: 30, coins: 5000, givers: 5, peak: 9 }, was: null, days: [], fans, gifts: [], joined: [], lives, week: [], since: "2026-11-01" });
test("coach: trends only when there's enough to see one, and one wild night can't fool him", async () => {
  const few = month([night(1, 100), night(2, 9000)], []);
  assert.deepEqual(findings(few).map((f) => f.id), ["few"]);
  assert.match(coachBrief(few, ""), /too few to call anything a trend/);
  const t = month([100, 100, 100, 100, 100, 200, 220, 200, 210, 90000].map((c, i) => night(i, c)), [
    fan("big", { coins: 4000, comments: 1 }), fan("ann", { coins: 300, comments: 90, lives: 9 }), fan("gone", { comments: 60, lives: 4, last: "2026-11-05T04:00:00.000Z" }), fan("newbie", { fresh: true, lives: 2 }), fan("chatty", { comments: 80 }), fan("bob", { coins: 200 })]);
  const r = readLives(t);
  assert.deepEqual([r.halves[0].was, r.halves[0].now, r.halves[0].change], [100, 210, 110]); // Not the 90,000.
  assert.deepEqual([r.leans, r.fading.map((f) => f.name), r.rising.map((f) => f.name)], [100, ["gone"], ["newbie"]]);
  assert.ok(r.quiet.some((f) => f.name === "chatty") && !r.quiet.some((f) => f.name === "gone"));
  assert.ok(findings(t).some((f) => f.id === "coins" && f.tone === "up") && findings(t).length <= 5);
  assert.ok(aboutLives("how were my diamonds last week?") && aboutLives("mis directos") && !aboutLives("tell me a joke"));
  const [jess, bob] = [await rider("jess"), await rider("bob")];
  await saveAbout(sql, jess.id, "I play guitar, mostly requests.");
  assert.equal(await readAbout(sql, bob.id), "");
  assert.match(await brief(sql, await jess.me(), "how are my lives doing", "chat"), /nothing's been counted[\s\S]*play guitar/);
  await sql.query("insert into live_room (session_id, account_id, host, is_live, started_at, ended_at, coins) values ('tt_1', $1, 'jess', false, now() - interval '3 hours', now() - interval '1 hour', 700)", [jess.id]);
  await saveSkills(sql, "# Helping\nMy own way of coaching, long enough to keep.");
  const said = await brief(sql, await jess.me(), "how are my lives doing", "chat");
  assert.ok((await readSkills(sql)).includes("My own way") && said.includes("My own way") && said.includes("play guitar") && said.includes("700 coins"));
  const fire = await brief(sql, await jess.me(), "how are my lives doing", "fire");
  assert.ok(!fire.includes("700 coins") && !fire.includes("play guitar"));
});
test("the campfire: polls, stickers, edits, pins and search", async () => {
  const [ann, bob] = [await (await rider("ann")).me(), await (await rider("bob")).me()];
  const gif = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(80, 1)]);
  assert.equal(kindOf(Buffer.from("<svg onload=x>".padEnd(60))), null);
  const pic = (await saveMedia(sql, ann, { data: gif.toString("base64"), w: 10, h: 10 }))!;
  assert.equal(await loadMedia(sql, pic, bob.id), null); // Not shared yet.
  assert.equal(await speak(sql, bob, "", null, { media: pic }), null); // Not Bob's to send.
  assert.ok(await speak(sql, ann, "", null, { media: pic }));
  assert.equal((await loadMedia(sql, pic, bob.id))!.mime, "image/gif");
  assert.equal(await newSticker(sql, bob, pic, "stolen"), false);
  assert.ok(await newSticker(sql, ann, pic, "Happy moose"));
  const [st] = await stickers(sql, bob);
  assert.ok(await speak(sql, bob, "", null, { sticker: st.id }));
  const id = (await newPoll(sql, ann, { question: "Pie or cake?", options: ["Pie", "Cake", "Pie", ""], minutes: 60 }))!;
  assert.equal(await newPoll(sql, ann, { question: "One?", options: ["Only"], minutes: 60 }), null);
  let p = (await listen(sql, bob)).said.find((s) => s.id === id)!.poll!;
  assert.equal(p.options.length, 2);
  await vote(sql, bob, p.id, 0);
  await vote(sql, bob, p.id, 1); // Changed his mind.
  await vote(sql, ann, p.id, 1);
  p = (await listen(sql, bob)).said.find((s) => s.id === id)!.poll!;
  assert.deepEqual([p.voters, p.options.map((o) => o.votes), p.options[1].mine], [2, [0, 2], true]);
  assert.equal(await endPoll(sql, bob, p.id), false);
  assert.ok(await endPoll(sql, ann, p.id));
  assert.equal(await vote(sql, bob, p.id, 0), false);
  const s = (await speak(sql, ann, "the mooose is loose", null))!;
  assert.equal(await amend(sql, bob, s.id, "nope"), false);
  assert.ok(await amend(sql, ann, s.id, "the moose is loose"));
  assert.deepEqual((await search(sql, bob, "MOOSE is")).map((x) => [x.body, x.edited]), [["the moose is loose", true]]);
  assert.equal((await search(sql, bob, "%")).length, 0);
  await pin(sql, s.id, true);
  assert.equal((await listen(sql, bob)).pinned?.id, s.id);
});

test("the crier: birthdays, milestones and events, each shouted once", async () => {
  const noon = Date.parse("2026-12-27T19:00:00Z");
  const birth = { month: 12, day: 27, year: 1990, time: "", tz: "" };
  const [ann, bob, cat] = [await rider("ann", { birth, show: ["birthday"] }), await rider("bob", { birth, show: ["birthday"] }), await rider("cat", { birth })];
  await saveSettings(sql, await bob.me(), { cheer: false });
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb)", [ann.id, JSON.stringify({ longest: 8, critters: { "little-moon": 1 } })]);
  assert.ok(await saveEvent(sql, { title: "Movie night", at: new Date(Date.now() + 40 * 60_000).toISOString() }));
  assert.equal(await saveEvent(sql, { title: "Bad link", at: new Date().toISOString(), link: "javascript:alert(1)" }), false);
  assert.equal(await cry(sql, noon), 4);
  assert.equal(await cry(sql, noon + 1000), 0);
  assert.equal(await cry(sql, noon + 10 * 60_000), 0); // Everything's been said.
  const kinds = (await listen(sql, await cat.me())).said.map((s) => `${s.event?.kind}:${s.event?.u ?? ""}`).sort();
  assert.deepEqual(kinds, ["birthday:ann", "legendary:ann", "soon:", "streak:ann"]);
  assert.ok((await happenings(sql, await cat.me())).some((h) => h.title === "Movie night"));
  assert.ok(!JSON.stringify(await readPage(sql, await cat.me(), "ann")).includes("1990"));
});

test("a home screen keeps every app exactly once, whatever was saved", () => {
  const start: Layout = { dock: ["a", "b"], pages: [["c", "d", "e"]], widgets: ["today"] };
  const all = ["a", "b", "c", "d", "e", "f"];
  const flat = (l: Layout) => [...l.dock, ...l.pages.flat().flatMap((s) => (typeof s === "string" ? (s ? [s] : []) : s.apps))].sort();
  assert.deepEqual(flat(fitLayout(null, all, start)), all);
  const odd = fitLayout({ dock: ["c", "c", "gone"], pages: [[{ id: "1", name: "<b>Fun</b>", apps: ["d", "e", "d"] }, "a", { id: "2", name: "", apps: ["b"] }], "x" as never], widgets: ["rank", "rank", "nope" as never] }, all, start);
  assert.deepEqual(flat(odd), all);
  assert.deepEqual(odd.pages[0][0], { id: "1", name: "bFun/b", apps: ["d", "e"] });
  assert.equal(odd.pages[0][2], "b"); // A folder of one is just an app.
  assert.deepEqual(odd.widgets, ["rank"]);
});

test("the stars agree with the almanac", () => {
  // Checked against published charts: 1 January 2000, noon in London.
  const c = chart(readBirth({ month: 1, day: 1, year: 2000, time: "12:00", tz: "Europe/London", lat: 51.48, lon: 0 }))!;
  assert.deepEqual([c.sun, c.moon, c.rising, c.mercury, c.venus, c.mars, c.jupiter, c.saturn, c.animal], ["Capricorn", "Scorpio", "Aries", "Capricorn", "Sagittarius", "Aquarius", "Aries", "Taurus", "Rabbit"]);
  assert.deepEqual(chart(readBirth({ month: 8, day: 1 })), { sun: "Leo" }); // No year, so nothing that needs one.
  assert.equal(chart(readBirth({ month: 2, day: 31 })), null);
  assert.ok(SIGNS.includes(c.sun));
});
test("moving apps about never loses one or makes two", () => {
  const all = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"];
  const start: Layout = { dock: ["a", "b", "c", "d"], pages: [["e", "f", "g", "h", "i", "j", "k", "l"], ["m"]], widgets: [] };
  const flat = (l: Layout) => [...l.dock, ...l.pages.flat().flatMap((s) => (typeof s === "string" ? (s ? [s] : []) : s.apps))].sort();
  let l = start;
  let seed = 7;
  const dice = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let i = 0; i < 3000; i += 1) {
    const things = [...l.dock, ...l.pages.flat().flatMap((s) => (typeof s === "string" ? (s ? [s] : []) : [idOf(s), ...s.apps]))];
    const id = things[dice(things.length)];
    const onto = l.pages.flat().filter(Boolean).map(idOf);
    const k = dice(4);
    l = k === 0 ? place(l, id, { dock: true, i: dice(5) }) : k === 1 && onto.length ? weld(l, id, onto[dice(onto.length)], `n${i}`) : k === 2 ? sweep(l) : place(l, id, { page: dice(l.pages.length + 1), i: dice(10) });
    assert.deepEqual(flat(l), all, `step ${i}`);
    assert.ok(l.dock.length <= 4 && l.pages.every((p) => p.length <= 8 && p.every((s) => typeof s === "string" || (s.apps.length > 1 && s.apps.length <= 4))));
    assert.deepEqual(flat(fitLayout(JSON.parse(JSON.stringify(l)) as Layout, all, start)), all);
  }
});
test("a home screen stays exactly how it was left", async () => {
  const all = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
  const start: Layout = { dock: ["a", "b"], pages: [["c", "d", "e", "f", "g", "h", "i", "j"]], widgets: ["today"] };
  // Dropped into the open, it stays there and leaves its gap behind.
  let l = place({ ...start, pages: [["c", "d", "e"], ["f", "g", "h", "i", "j"]] }, "c", { page: 0, i: 7 });
  assert.deepEqual(l.pages[0], ["", "d", "e", "", "", "", "", "c"]);
  // Into a spot that's taken: only the ones between it and the gap move.
  l = place(l, "c", { page: 0, i: 1 });
  assert.deepEqual(l.pages[0].slice(0, 4), ["d", "c", "e", ""]);
  for (const a of ["e", "f", "g"]) l = weld(l, a, typeof l.pages[0][0] === "string" ? "d" : idOf(l.pages[0][0]), "x");
  assert.deepEqual((l.pages[0][0] as { apps: string[] }).apps, ["d", "e", "f", "g"]);
  assert.equal(weld(l, "h", "f:x", "y"), l, "four's the most a folder holds");
  l = sweep(l);
  // Saved, signed out, back in on a newer version of the site with one app more and one fewer.
  const r = await join(sql, { email: "home@example.com", username: "home_body", password: "campfire coffee" });
  assert.ok("id" in r);
  await saveSettings(sql, (await whoIs(sql, await openSession(sql, r.id)))!, { layout: l });
  const back = (await whoIs(sql, await openSession(sql, r.id)))!.settings.layout;
  assert.deepEqual(back, l);
  assert.deepEqual(fitLayout(back, all, start), l, "reading it changes nothing");
  // The campfire went into Messages, so Messages sits where it did, and leaves a gap where it was.
  const apps = ["world", "letters", "tyrone", "you", "folks", "live"], fresh: Layout = { dock: ["world", "letters", "tyrone", "you"], pages: [["live", "folks"]], widgets: [] };
  const into = (old: Layout) => fitLayout(old, apps, fresh, { fire: "letters" });
  assert.deepEqual(into({ dock: ["world", "fire", "tyrone", "you"], pages: [["folks", "letters", "live"]], widgets: [] }), { dock: ["world", "letters", "tyrone", "you"], pages: [["folks", "", "live"]], widgets: [] });
  assert.deepEqual(into({ dock: ["letters", "tyrone"], pages: [["world", { id: "1", name: "Chat", apps: ["fire", "folks", "you"] }, "live"]], widgets: [] }), { dock: ["letters", "tyrone"], pages: [["world", { id: "1", name: "Chat", apps: ["folks", "you"] }, "live"]], widgets: [] });
  const settled = into({ dock: ["world", "fire", "tyrone", "you"], pages: [["letters", "folks", "live"]], widgets: [] });
  assert.deepEqual(into(settled), settled, "and it only happens once");
  const later = fitLayout(back, [...all.filter((x) => x !== "c"), "new"], start);
  assert.deepEqual(later.pages[0], [l.pages[0][0]], "the one that's gone leaves a gap");
  assert.deepEqual(later.pages[1], [...l.pages[1], "new"], "and the new one goes last");
  await saveSettings(sql, (await whoIs(sql, await openSession(sql, r.id)))!, { lang: "fr" });
  assert.deepEqual((await whoIs(sql, await openSession(sql, r.id)))!.settings.layout, l, "changing something else leaves it alone");
});
