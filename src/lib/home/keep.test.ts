import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { deskOf, listen as hearLive, watchMe } from "../live/ear.server";
import { join, makeOwner, meet, openSession, readPage, saveProfile, saveSettings, setHidden, whoIs } from "./accounts.server";
import { BLANK_MEMORY, jot, OPEN, openHalf, QUIET, safeLength, splitNotes } from "./docs";
import { jotDown, memoryPages, readMemory, readSoul, saveMemory, saveSoul } from "./docs.server";
import { combos, drum, readDraw, readEntries, run, type Entry } from "./draws";
import { addEntries, draws, editDraw, entriesOf, newDraw, runDraw, tellDraw, untold } from "./draws.server";
import { amend, endPoll, listen, newPoll, newSticker, pin, search, speak, stickers, vote } from "./fire.server";
import { kindOf, loadMedia, saveMedia } from "./media.server";
import { receipt, rooms } from "./receipts.server";
import { idOf, join as weld, place, sweep } from "../../app/moveapps";
import { fitLayout, type Layout } from "./settings";
import { chart, readBirth, SIGNS } from "./stars";
import { brief } from "./talk.server";
import { cry, happenings, saveEvent } from "./town.server";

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
  const r = await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, tiktok: username, country: "US", region: "Texas", map: "off", ...more });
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
  assert.deepEqual(full.gifts, [{ name: "Galaxy", many: 1, coins: 1000 }, { name: "Rose", many: 10, coins: 10 }]);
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
  assert.equal(await watchMe(sql, (await rider("bee3")).id, true), "full");
});

test("draws: everybody's chance is their share of the tickets, in every style", () => {
  const list: Entry[] = [{ name: "A", tickets: 6 }, { name: "B", tickets: 3 }, { name: "C", tickets: 1 }];
  const dice = (n: number) => Math.floor(Math.random() * n);
  for (const s of [{ style: "wheel", knockout: false }, { style: "wheel", knockout: true }, { style: "hat", knockout: false }, { style: "balls", knockout: false }] as const) {
    const won: Record<string, number> = { A: 0, B: 0, C: 0 };
    const N = s.style === "balls" ? 1500 : 6000;
    for (let i = 0; i < N; i += 1) { const r = run({ ...s, winners: 1 }, list, dice, String(i)); assert.ok(typeof r === "object"); won[r.winners[0]] += 1; }
    assert.ok(Math.abs(won.A / N - 0.6) < 0.05 && Math.abs(won.C / N - 0.1) < 0.035, `${s.style} ${s.knockout} ${JSON.stringify(won)}`);
  }
  assert.deepEqual([drum(500), drum(1001), drum(1002), drum(20_000)], [[14, 4], [14, 4], [16, 5], [24, 6]]);
  const held = combos(list, 14, 4, "seed", 100);
  assert.equal(held.size, 1000);
  assert.deepEqual([...combos(list, 14, 4, "seed", 100)], [...held]); // Anybody can check it.
  const r = run({ style: "balls", knockout: false, winners: 3 }, list, dice, "x");
  assert.ok(typeof r === "object" && new Set(r.winners).size === 3);
  assert.equal(run({ style: "hat", knockout: false, winners: 1 }, [], dice, ""), "empty");
  assert.deepEqual(readEntries("Jess 3\n\nBob x2\nAnn, 4\nMary Jane\njess\nR2D2"), [{ name: "Jess", tickets: 4 }, { name: "Bob", tickets: 2 }, { name: "Ann", tickets: 4 }, { name: "Mary Jane", tickets: 1 }, { name: "R2D2", tickets: 1 }]);
  assert.equal(readDraw({ title: "x", style: "dice" }), null);
});

test("gifts turn into entries by themselves: enough in one LIVE, never added up across two", async () => {
  const boss = await rider("brent1");
  await makeOwner(sql, boss.id);
  const me = await boss.me();
  const id = (await newDraw(sql, me, { title: "Love away", prize: "A hoodie", style: "hat", official: true, rule: { min: 500, gift: "", each: false } }))!;
  await live([gift(user("222", "bob"), "Lion", 300), gift(user("222", "bob"), "Rose", 200), gift(user("333", "kat"), "Rose", 499)]);
  await sql.query("update live_ear set until = 'epoch'");
  // Kat sends 499 again in another LIVE. Still not 500 in one.
  await live([gift(user("333", "kat"), "Rose", 499)].map((x) => ({ ...x, data: { ...x.data, common: { ...x.data.common, roomId: "777002" } } })));
  assert.deepEqual((await entriesOf(sql, me, id))!.live, [{ name: "BOB", tickets: 1 }]);
  await editDraw(sql, me, id, { rule: { min: 200, gift: "rose", each: true } });
  assert.deepEqual((await entriesOf(sql, me, id))!.live.sort((a, b) => a.name.localeCompare(b.name)), [{ name: "BOB", tickets: 1 }, { name: "KAT", tickets: 4 }]);
  await addEntries(sql, me, id, "Walk-in 2");
  const both = await Promise.all([runDraw(sql, me, id), runDraw(sql, me, id)]);
  const names = both.map((d) => d && typeof d === "object" && d.result!.winners[0]);
  assert.ok(names[0] && (names[1] === null || names[0] === names[1]));
  assert.equal(await runDraw(sql, me, id), null);
  // Nothing at the campfire while the wheel's still turning. Then once, however many times it's asked.
  assert.equal((await sql.query("select 1 from squad_say where event ->> 'kind' = 'draw'")).length, 0);
  assert.deepEqual(await untold(sql), []);
  await sql.query("update squad_draw set closed_at = now() - interval '5 minutes' where id = $1", [id]);
  assert.deepEqual(await untold(sql), [id]);
  await Promise.all([tellDraw(sql, id), tellDraw(sql, id)]);
  assert.deepEqual(await untold(sql), []);
  assert.equal(await addEntries(sql, me, id, "Late 1"), false);
  const f = await listen(sql, me);
  assert.equal(f.said.filter((s) => s.event?.kind === "draw").length, 1);
  const kat = await (await rider("kat")).me();
  assert.equal((await draws(sql, kat)).length, 1); // Official ones are there for everybody to check.
  const own = (await newDraw(sql, kat, { title: "Mine", style: "wheel", official: true }))!;
  assert.equal((await entriesOf(sql, kat, own))!.draw.official, false);
  assert.equal(await entriesOf(sql, me, own), null);
});

test("memory.md: two halves, his notes never show, and nothing's written over", async () => {
  assert.deepEqual(splitNotes("Fine dog, partner. [[remember: Has a dog called Biscuit]]"), { said: "Fine dog, partner.", notes: ["Has a dog called Biscuit"] });
  for (const cut of ["Hi there [", "Hi there [[", "Hi there [[remember: Has", "Hi there [[remember: Has a dog]"]) assert.equal("Hi there [[remember: x".slice(0, safeLength(cut)), "Hi there");
  assert.equal(safeLength("see [1] and [2] ok"), 18);
  const a = jot(BLANK_MEMORY, "Has a dog called Biscuit", "quiet")!;
  const b = jot(a, "- Drives a truck", "open")!;
  assert.equal(openHalf(b), "- Drives a truck");
  assert.equal(jot(b, "has a dog called biscuit.", "open"), null);
  assert.ok(b.indexOf("Biscuit") > b.indexOf(QUIET) && b.indexOf("truck") < b.indexOf(QUIET) && b.indexOf("truck") > b.indexOf(OPEN));
  assert.equal(openHalf("no headings at all, all private"), "");
  const jess = await rider("jess");
  await jotDown(sql, jess.id, ["Has a dog called Biscuit"], "quiet");
  await jotDown(sql, jess.id, ["Drives a truck"], "open");
  const me = await jess.me();
  const [chat, fire] = [await brief(sql, me, "hi", "chat"), await brief(sql, me, "hi", "fire")];
  assert.ok(chat.includes("Biscuit") && chat.includes("truck") && fire.includes("truck") && !fire.includes("Biscuit"));
  await saveMemory(sql, jess.id, "# Mine now");
  assert.equal(await readMemory(sql, jess.id), "# Mine now");
  assert.deepEqual((await memoryPages(sql, jess.id)).map((p) => p.by), ["me", "tyrone", "tyrone"]);
  assert.ok((await readSoul(sql)).startsWith("# Tyrone"));
  await saveSoul(sql, "# Tyrone\nA changed soul, long enough to count as one.");
  assert.ok((await brief(sql, me, "hi", "fire")).includes("changed soul"));
  await saveSettings(sql, me, { lang: "fr" });
  assert.match(await brief(sql, await jess.me(), "hi", "chat"), /Answer in French/);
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
  const [ann, bob, cat] = [await rider("ann", { birth }), await rider("bob", { birth }), await rider("cat", { birth, show: [] })];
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
  const later = fitLayout(back, [...all.filter((x) => x !== "c"), "new"], start);
  assert.deepEqual(later.pages[0], [l.pages[0][0]], "the one that's gone leaves a gap");
  assert.deepEqual(later.pages[1], [...l.pages[1], "new"], "and the new one goes last");
  await saveSettings(sql, (await whoIs(sql, await openSession(sql, r.id)))!, { lang: "fr" });
  assert.deepEqual((await whoIs(sql, await openSession(sql, r.id)))!.settings.layout, l, "changing something else leaves it alone");
});
