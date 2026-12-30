import { homeZone } from "../home/zone";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join as signUp, meet, openSession, readHome, saveLook, saveProfile, whoIs } from "../home/accounts.server";
import { answer, begin, facts, recent, say, think, threads, turnsOf, undo } from "../home/talk.server";
import { apart, rollFor, loadFace, readFace, readTie, readWorld, saveFace } from "../home/world.server";
import { lightOf } from "../home/light";
import { ledger, receipt, totals } from "../home/receipts.server";
import { change, csv, daysIn, readSpan } from "../home/totals";
import { EMPTY_PROFILE } from "../home/shape";
import { parseSync } from "../squad/contract";
import { applySync, readBoard, readPulse } from "../squad/store";
import { claim, deskOf, listen, readEar, relay, roomKnocks, watchMe } from "./ear.server";
import { keepPics, loadPic } from "./faces.server";
import { keyOf, Room } from "./hear";

const MIGRATIONS = join(import.meta.dirname, "../../../migrations");
const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(MIGRATIONS)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(join(MIGRATIONS, f), "utf8"));
});
beforeEach(async () => {
  process.env.TIKTOK_SIGN_API_KEY = "test-key";
  await pg.exec("truncate live_room, live_visit, live_tie, live_base, live_rank, live_seen, squad_source, squad_live, squad_person, squad_member, squad_board, squad_board_row, squad_account, squad_try, squad_setting cascade; update live_ear set holder = '', until = 'epoch', tried_at = 'epoch', state = 'new'");
});
after(() => pg.close());

let n = 0;
/** The names v2 of the feed uses. `old` is how v1 spelled them. */
const user = (id: number, handle: string, name = handle) => ({ id: String(1000 + id), displayId: handle, nickname: name });
const old = (id: number, handle: string, name = handle) => ({ userId: String(1000 + id), uniqueId: handle, nickname: name });
const msg = (type: string, data: object, id = String(++n)) => ({ type: `Webcast${type}Message`, data: { common: { msgId: id, roomId: "777000777" }, ...data } });
const chat = (u: object, content: string, id?: string) => msg("Chat", { user: u, content }, id);
const frame = (...messages: object[]) => JSON.stringify({ timestamp: 1, messages });
const K = (id: number) => keyOf(String(1000 + id));

/** A socket that plays a script instead of calling TikTok. */
function fake(script: (ws: { say(f: string): void; shut(code: number): void }) => void) {
  const seen: string[] = [];
  const open = (url: string) => {
    seen.push(url);
    const ws = { onmessage: null as null | ((e: object) => void), onclose: null as null | ((e: object) => void), onerror: null, close() {} };
    setTimeout(() => script({ say: (data) => ws.onmessage?.({ data }), shut: (code) => ws.onclose?.({ code, reason: "" }) }), 5);
    return ws as unknown as WebSocket;
  };
  return { open, seen };
}
const quick = { now: true, shift: 30_000, callNext: 25_000, flush: 40 };

test("reads both spellings of the feed, and skips Brent, junk and half-finished streaks", () => {
  const r = new Room("fancybannock_");
  r.hear("not json");
  r.hear(frame({ type: "roomInfo", data: { roomInfo: { id: "777000777", createTime: Math.floor(Date.now() / 1000) - 600, userCount: 12 } } }));
  r.hear(frame(chat(user(1, "jess"), "hi"), msg("Chat", { user: old(2, "Katy"), comment: "hey @jess and @nobody" }), chat(user(9, "fancybannock_"), "welcome @jess")));
  r.hear(JSON.stringify(msg("Like", { user: user(1, "jess"), count: 15, total: 900 })));
  r.hear(JSON.stringify([msg("Like", { user: user(1, "jess"), likeCount: 99_999, totalLikeCount: 950 })]));
  const rose = { giftId: 5, gift: { type: 1, diamondCount: 1 } };
  r.hear(frame(msg("Gift", { user: user(1, "jess"), ...rose, repeatCount: 3, repeatEnd: 0 }), msg("Gift", { user: user(1, "jess"), ...rose, repeatCount: 5, repeatEnd: 1 }), msg("Gift", { user: user(1, "jess"), toUser: user(2, "katy"), gift: { type: 2, diamondCount: 50 }, repeatCount: 1 })));
  r.hear(frame({ type: "WebcastSocialMessage", data: { user: user(1, "jess"), common: { msgId: "s1", displayText: { key: "pm_main_follow_message_viewer_2" } } } }, msg("Social", { user: user(2, "katy"), action: "3" }), msg("RoomUserSeq", { total: "41" })));
  const got = r.take();
  assert.equal(r.id, "777000777");
  assert.ok(Date.now() - r.startedAt > 500_000);
  assert.equal(r.viewers, 41);
  assert.equal(r.likes, 950);
  assert.deepEqual(got.events.map((e) => `${e.n}:${e.t}:${e.v}`), ["jess:c:1", "Katy:c:1", "jess:l:15", "jess:f:1", "katy:s:1"]);
  assert.deepEqual(got.gifts.map((g) => [g.n, g.m, g.each, g.f, g.tn ?? null]), [["jess", 5, 1, true, null], ["jess", 1, 50, true, "katy"]]);
  assert.deepEqual(got.ties.map((t) => [t.a, t.b, t.t]), [[K(2), K(1), "m"], [K(1), K(2), "g"]]);
  assert.equal(r.take().events.length, 0);
});

test("a whole LIVE: counted, scored, and closed when it ends", async () => {
  const f = fake((ws) => {
    ws.say(frame({ type: "roomInfo", data: { id: "777000777", create_time: Math.floor(Date.now() / 1000) - 60 } }));
    ws.say(frame(...Array.from({ length: 12 }, () => chat(user(1, "jess"), "yo")), msg("Social", { user: user(1, "jess"), action: 1 }), msg("Member", { user: user(3, "lurk") }), msg("Gift", { user: user(2, "katy"), gift: { type: 2, diamondCount: 100 }, repeatCount: 1 }), msg("RoomUserSeq", { total: 30 })));
    setTimeout(() => ws.shut(4005), 120);
  });
  assert.equal(await listen(sql, { ...quick, open: f.open }), "ended");
  const url = new URL(f.seen[0]);
  assert.equal(url.searchParams.get("uniqueId"), "fancybannock_");
  assert.equal(url.searchParams.get("apiKey"), "test-key");
  const b = (await readBoard(sql, null, "week", "points"))!;
  // Jess: 12 comments = 2, follow 10, joined in 5. Katy: 100 diamonds = 10.
  assert.deepEqual(b.rows.map((r) => [r.name, r.value]), [["jess", 17], ["katy", 10]]);
  const p = await readPulse(sql);
  assert.equal(p.live, null);
  assert.deepEqual(p.week, { people: 3, comments: 12, likes: 0, lives: 1 });
  assert.equal(p.knock, false, "it only just looked");
  assert.doesNotMatch(JSON.stringify(await sql.query("select * from live_visit")), /yo/);
});

test("two shifts overlap and nothing is counted twice", async () => {
  const same = chat(user(1, "jess"), "once only", "dup-1");
  const first = fake((ws) => { ws.say(frame(same, msg("Like", { user: user(1, "jess"), count: 10, total: 10 }, "dup-2"))); });
  const one = listen(sql, { ...quick, callNext: 0, open: first.open });
  await new Promise((ok) => setTimeout(ok, 200));
  assert.equal((await readEar(sql)).knock, true, "calls the next shift while still listening");
  assert.ok((await readPulse(sql)).live?.counted);
  const second = fake((ws) => { ws.say(frame(same, msg("Like", { user: user(1, "jess"), count: 10, total: 10 }, "dup-2"), chat(user(1, "jess"), "new"))); setTimeout(() => ws.shut(4005), 150); });
  const two = listen(sql, { ...quick, now: false, open: second.open });
  assert.equal(await one, "relieved");
  assert.equal(await two, "ended");
  assert.deepEqual(await sql.query("select comments, likes::int as likes from live_visit"), [{ comments: 2, likes: 10 }]);
});

test("only one listener at a time, and it rests when he isn't on", async () => {
  const f = fake((ws) => ws.shut(4404));
  const both = await Promise.all([listen(sql, { ...quick, open: f.open }), listen(sql, { ...quick, open: f.open })]);
  assert.deepEqual(both.map(String).sort(), ["null", "off"]);
  assert.equal((await readEar(sql)).knock, false);
  assert.equal(await listen(sql, { ...quick, now: false, open: f.open }), null, "a visitor can't make it look again straight away");
  await sql.query("update live_ear set tried_at = now() - interval '3 minutes'");
  assert.equal((await readEar(sql)).knock, true);
  assert.equal(await listen(sql, { ...quick, open: fake((ws) => ws.shut(4401)).open }), "badkey");
  delete process.env.TIKTOK_SIGN_API_KEY;
  assert.deepEqual([(await readEar(sql)).state, (await readPulse(sql)).knock], ["nokey", false]);
});

test("a dropped line is picked back up in the same LIVE", async () => {
  let calls = 0;
  const f = fake((ws) => { calls += 1; ws.say(frame(chat(user(1, "jess"), "hi"))); setTimeout(() => ws.shut(calls === 1 ? 4500 : 4005), 90); });
  assert.equal(await listen(sql, { ...quick, open: f.open }), "ended");
  assert.equal(calls, 2);
  assert.equal(Number((await sql.query<{ c: number }>("select sum(comments)::int as c from live_visit"))[0].c), 2);
  assert.equal((await sql.query("select 1 from squad_live")).length, 1);
});

test("Tyrone's old totals become the starting line for All time", async () => {
  const row = { key: K(1), name: "Jess", points: 500, comments: 1000, likes: 5, shares: 1, lives: 40, movement: null };
  const p = parseSync({ v: 1, revision: 1, sentAt: Date.now() - 1000, live: null, members: [], boards: [{ period: "all", key: "all", label: "All time", totals: { people: 1, comments: 1000, likes: 5, shares: 1, lives: 40 }, rows: [row] }] });
  assert.ok(p.ok);
  await applySync(sql, p.value);
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(chat(user(1, "jess"), "hi"))); setTimeout(() => ws.shut(4005), 90); }).open });
  const all = (await readBoard(sql, null, "all", "points"))!;
  assert.deepEqual(all.rows.map((r) => r.value), [505]);
  assert.deepEqual((await readBoard(sql, null, "all", "lives"))!.rows.map((r) => r.value), [41]);
  assert.deepEqual((await readBoard(sql, null, "week", "points"))!.rows.map((r) => r.value), [5]);
});

const gift = (u: object, name: string, each: number, repeatCount: number, more: object = {}, id?: string) => msg("Gift", { user: u, giftId: 7000 + each, gift: { name, diamondCount: each, type: 1, image: { urlList: ["https://p16-webcast.tiktokcdn.com/img/rose.png~tplv.webp"] } }, repeatCount, ...more }, id);
const books = () => sql.query<Record<string, unknown>>("select name, handle, gift, each, many, coins::int as coins, done, to_name from live_gift order by at, id");
const sums = async () => (await sql.query<Record<string, number>>("select (select gifts from live_room) as gifts, (select coins::int from live_room) as coins, (select coalesce(sum(coins), 0)::int from live_guest) as guests, (select coalesce(sum(diamonds), 0)::int from live_visit) as score, (select coalesce(sum(coins), 0)::int from live_moment where kind = 'g') as told"))[0];

test("a streak is on the books from its first tap, and only ever goes up", async () => {
  const j = user(1, "jess");
  const f = fake((ws) => {
    ws.say(frame(gift(j, "Rose", 1, 1, { groupId: "g1", repeatEnd: 0 })));
    setTimeout(() => ws.say(frame(gift(j, "Rose", 1, 7, { groupId: "g1", repeatEnd: 0 }))), 90);
    // Out of order, then the same news again.
    setTimeout(() => ws.say(frame(gift(j, "Rose", 1, 4, { groupId: "g1", repeatEnd: 0 }), gift(j, "Rose", 1, 7, { groupId: "g1", repeatEnd: 0 }))), 180);
    // A second streak of the same thing, and it never gets its ending: the line drops.
    setTimeout(() => ws.say(frame(gift(j, "Rose", 1, 30, { groupId: "g2", repeatEnd: 0 }))), 260);
    setTimeout(() => ws.shut(4005), 340);
  });
  assert.equal(await listen(sql, { ...quick, open: f.open }), "ended");
  assert.deepEqual((await books()).map((r) => [r.name, r.handle, r.gift, r.many, r.coins, r.done]), [["jess", "jess", "Rose", 7, 7, false], ["jess", "jess", "Rose", 30, 30, false]]);
  assert.deepEqual(await sums(), { gifts: 37, coins: 37, guests: 37, score: 37, told: 37 });
});

test("two listeners at once, on a streak that's still going, count it once", async () => {
  const j = user(1, "jess");
  const first = fake((ws) => { ws.say(frame(gift(j, "Galaxy", 1000, 2, { groupId: "x", repeatEnd: 0 }))); });
  const one = listen(sql, { ...quick, callNext: 0, hand: async () => undefined, open: first.open });
  await new Promise((ok) => setTimeout(ok, 200));
  const second = fake((ws) => { ws.say(frame(gift(j, "Galaxy", 1000, 2, { groupId: "x", repeatEnd: 0 }), gift(j, "Galaxy", 1000, 5, { groupId: "x", repeatEnd: 1 }))); setTimeout(() => ws.shut(4005), 150); });
  const two = listen(sql, { ...quick, now: false, open: second.open });
  assert.equal(await one, "relieved");
  assert.equal(await two, "ended");
  assert.deepEqual((await books()).map((r) => [r.many, r.coins, r.done]), [[5, 5000, true]]);
  assert.deepEqual(await sums(), { gifts: 5, coins: 5000, guests: 5000, score: 5000, told: 5000 });
});

test("gifts to somebody else in the room are shown and never counted", async () => {
  const f = fake((ws) => { ws.say(frame(gift(user(1, "jess"), "Rose", 1, 9, { groupId: "a", repeatEnd: 1, toUser: user(5, "guest") }), gift(user(1, "jess"), "Rose", 1, 2, { groupId: "b", repeatEnd: 1, toUser: user(9, "fancybannock_") }))); setTimeout(() => ws.shut(4005), 120); });
  await listen(sql, { ...quick, open: f.open });
  assert.deepEqual((await books()).map((r) => [r.many, r.to_name]), [[9, "guest"], [2, null]]);
  assert.deepEqual(await sums(), { gifts: 2, coins: 2, guests: 2, score: 2, told: 2 });
});

test("a database hiccup loses nothing", async () => {
  let bad = 3;
  const shaky = { query: async (t: string, p?: unknown[]) => { if (/live_take|room_take|gift_take/.test(t) && bad > 0) { bad -= 1; throw new Error("gone fishing"); } return sql.query(t, p); } } as unknown as Sql;
  const f = fake((ws) => { ws.say(frame(chat(user(1, "jess"), "hi"), gift(user(1, "jess"), "Rose", 1, 3, { groupId: "a", repeatEnd: 1 }))); setTimeout(() => ws.say(frame(chat(user(1, "jess"), "still here"))), 100); setTimeout(() => ws.shut(4005), 420); });
  assert.equal(await listen(shaky, { ...quick, open: f.open }), "ended");
  assert.equal(bad, 0);
  assert.deepEqual(await sums(), { gifts: 3, coins: 3, guests: 3, score: 3, told: 3 });
  assert.equal((await sql.query("select 1 from live_moment where kind = 'c'")).length, 2);
});

test("a whole evening of gifts adds up to the coin, whatever order the news arrives in", async () => {
  // 60 people, 400 streaks, each heard as several rising counts, shuffled a little, a third of them never closed, and a fifth heard twice.
  let s = 7;
  const dice = (k: number) => { s = (s * 48271) % 2147483647; return s % k; };
  const want = new Map<string, number>();
  const all: object[] = [];
  for (let i = 0; i < 400; i += 1) {
    const who = dice(60);
    const each = [1, 5, 10, 99, 500][dice(5)];
    const top = 1 + dice(40);
    want.set(`p${who}`, (want.get(`p${who}`) ?? 0) + each * top);
    const steps = [...new Set([1, Math.ceil(top / 3), Math.ceil(top / 2), top])];
    const closed = dice(3) > 0;
    const news = steps.map((m) => gift(user(100 + who, `p${who}`), `G${each}`, each, m, { groupId: String(i), repeatEnd: closed && m === top ? 1 : 0 }));
    if (dice(2)) news.reverse();
    all.push(...news, ...(dice(5) ? [] : [news[0]]));
  }
  const f = fake((ws) => { for (let i = 0; i < all.length; i += 50) setTimeout(() => ws.say(frame(...all.slice(i, i + 50))), i / 2); setTimeout(() => ws.shut(4005), all.length / 2 + 200); });
  await listen(sql, { ...quick, open: f.open });
  const total = [...want.values()].reduce((a, b) => a + b, 0);
  const got = await sums();
  assert.deepEqual([got.coins, got.guests, got.score, got.told], [total, total, total, total]);
  assert.deepEqual(Object.fromEntries((await sql.query<{ name: string; c: number }>("select name, sum(coins)::int as c from live_gift group by name")).map((r) => [r.name, r.c])), Object.fromEntries(want));
});

test("the ending shift calls the next one, and anybody can ring the bell without starting two", async () => {
  let rang = 0;
  const f = fake((ws) => { ws.say(frame(chat(user(1, "jess"), "hi"))); });
  assert.equal(await listen(sql, { ...quick, shift: 8_400, callNext: 100, hand: async () => { rang += 1; }, open: f.open }), "shift");
  assert.equal(rang, 1);
  assert.deepEqual((await relay(sql)).map((d) => d.host), ["fancybannock_"], "a shift that ended early is picked up at once");
  await sql.query("update live_ear set state = 'off', tried_at = now() - interval '100 seconds', until = 'epoch'");
  assert.equal((await relay(sql)).length, 0, "nobody LIVE: no hurry");
  await sql.query("update live_ear set tried_at = now() - interval '5 minutes'");
  assert.equal((await relay(sql)).length, 1);
});

async function member(username: string, extra: object = {}) {
  const made = await signUp(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const who = async () => (await whoIs(sql, token))!;
  const r = await saveProfile(sql, await who(), { birth: { month: 6, day: 15 }, callName: username, adult: true, rules: true, noTiktok: true, country: "IS", map: "on", ...extra });
  assert.ok(r.ok, r.ok ? "" : r.field);
  assert.equal(await meet(sql, await who()), null);
  return who;
}

test("typing your code in the LIVE proves the TikTok is yours, once", async () => {
  const jess = await member("jess");
  const home = await readHome(sql, await jess());
  assert.ok(home.state === "in" && /^[0-9A-F]{6}$/.test(home.claim));
  const code = home.claim;
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(chat(user(1, "jess.moon"), `ok moon ${code.toLowerCase()}`))); setTimeout(() => ws.shut(4005), 90); }).open });
  const now = await jess();
  assert.equal(now.personKey, K(1));
  assert.equal(now.profile.tiktok, "jess.moon");
  assert.equal(now.claim, "");
  assert.equal(await claim(sql, { code, key: K(2), handle: "thief" }), false, "a used code is dead");
  assert.equal((await readBoard(sql, now.personKey, "week", "points"))!.me?.rank, 1);
});

test("the map: only those who said yes, near and never exact, with what's been counted", async () => {
  const ann = await member("ann", { country: "CA", region: "Alberta", city: "Edmonton", show: ["region", "city", "epic"], games: { epic: "a" }, pin: { lat: 53.63, lon: -113.6 } });
  const bo = await member("bob", { country: "CA", region: "Alberta", city: "Calgary", show: ["region", "epic"], games: { epic: "b" }, pin: { lat: 51.05, lon: -114.07 } });
  await member("cyd", { map: "off" });
  const dee = await member("dee", { country: "BR", region: "", show: [] }).catch(() => null);
  const w = await readWorld(sql, await ann());
  assert.equal(w.off, dee ? 1 : 1);
  assert.equal(w.dots[0].me, true);
  assert.equal(w.dots[0].where, "Edmonton, Alberta, Canada");
  const b = w.dots.find((d) => d.u === "bob")!;
  assert.equal(b.where, "Alberta, Canada");
  assert.doesNotMatch(JSON.stringify(w), /Calgary|example\.com/);
  const at = lightOf((await ann()).profile, rollFor((await ann()).id, (await ann()).profile))!;
  assert.deepEqual(at, lightOf((await ann()).profile, rollFor((await ann()).id, (await ann()).profile)), "it stays put");
  const off = apart(at, { lat: 53.55, lon: -113.5 });
  assert.ok(off > 4 && off < 30, `${off} km from the town centre`);
  // They were in the same LIVE and one mentioned the other.
  await sql.query("insert into squad_person (person_key, name) values ($1, 'Ann'), ($2, 'Bo')", [K(1), K(2)]);
  await sql.query("update squad_account set person_key = case username when 'ann' then $1 else $2 end where username in ('ann', 'bob')", [K(1), K(2)]);
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(chat(user(1, "ann"), "hi"), chat(user(2, "bob"), "hi @ann"))); setTimeout(() => ws.shut(4005), 90); }).open });
  const tie = (await readTie(sql, await ann(), "bob"))!;
  assert.deepEqual([tie.you?.lives, tie.you?.mentions, tie.unlinked], [1, 1, null]);
  assert.deepEqual(tie.same, ["Both in Alberta", "Both on Fortnite"]);
  assert.ok(tie.km !== null && tie.km < 600);
  assert.equal((await readWorld(sql, await ann())).ties.length, 1);
  await sql.query("update squad_account set hidden = true where username = 'bob'");
  assert.equal((await readWorld(sql, await ann())).ties.length, 0, "hidden members have no lines");
  assert.equal((await readTie(sql, await ann(), "bob"))!.you, null);
  assert.equal(lightOf({ ...EMPTY_PROFILE, country: "" }, [0.5, 0.5, 0.5]), null);
  void bo;
});

test("a picture has to really be a picture", async () => {
  const jess = await member("jess");
  const webp = Buffer.concat([Buffer.from("RIFF\0\0\0\0WEBPVP8 "), Buffer.alloc(200, 7)]);
  assert.equal(readFace(`data:image/webp;base64,${Buffer.from("<script>".padEnd(300, "x")).toString("base64")}`), null);
  assert.equal(readFace(`data:image/svg+xml;base64,${webp.toString("base64")}`), null);
  const good = readFace(`data:image/webp;base64,${webp.toString("base64")}`)!;
  const stamp = await saveFace(sql, (await jess()).id, good);
  assert.equal((await jess()).face, stamp);
  assert.deepEqual(Buffer.from((await loadFace(sql, "jess"))!.body), webp);
});

test("Tyrone: streams, remembers the thread, and knows only what pages show", async () => {
  const jess = await member("jess");
  const bo = await member("bob", { country: "CA", region: "Alberta", city: "Secretville", show: [], snapchat: "bo_snaps" });
  await saveLook(sql, await bo(), { about: "I fix trucks" });
  const known = await facts(sql, await jess(), "what do you know about Bob?");
  assert.match(known, /bob \(@bob\), from Canada/);
  assert.match(known, /I fix trucks/);
  assert.doesNotMatch(known, /Secretville|bo_snaps|example\.com/);
  assert.doesNotMatch(await facts(sql, await jess(), "elbow room"), /@bob/);
  const parts = ['data: {"choices":[{"delta":{"reasoning_content":"hmm"}}]}\n\ndata: {"choi', 'ces":[{"delta":{"content":"Howdy"}}]}\n\n', 'data: {"choices":[{"delta":{"content":", partner."}}]}\n\ndata: [DONE]\n\n'];
  let asked: { model?: string; stream?: boolean; messages?: { role: string }[] } = {};
  const send = (async (_u: string, o: RequestInit) => { asked = JSON.parse(String(o.body)); return new Response(new ReadableStream({ start(c) { for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close(); } })); }) as unknown as typeof fetch;
  let out = "";
  for await (const t of think([{ who: "me", text: "hi" }], known, send)) out += t;
  assert.equal(out, "Howdy, partner.");
  assert.equal(asked.stream, true);
  const me = (await jess()).id;
  const at = (await begin(sql, me, null, "hi there\nfriend"))!;
  const id = at.thread;
  const more = (await begin(sql, me, id, "again"))!;
  assert.equal(more.thread, id);
  await answer(sql, more, "Still here.");
  await answer(sql, at, out); // Arrived late, still sits under the question it answers.
  assert.deepEqual((await turnsOf(sql, me, id)).map((t) => t.text), ["hi there\nfriend", "Howdy, partner.", "again", "Still here."]);
  await undo(sql, (await begin(sql, me, id, "never answered"))!);
  await undo(sql, (await begin(sql, me, null, "nor this"))!);
  assert.deepEqual((await threads(sql, me)).map((t) => t.title), ["hi there friend"]);
  assert.equal((await recent(sql, me, id)).length, 4);
  assert.deepEqual(await turnsOf(sql, (await bo()).id, id), [], "nobody else can open it");
  assert.equal(await begin(sql, (await bo()).id, id, "x"), null);
  assert.equal(say("  a\u0000b\r\nc  "), "a b\nc");
});

test("somebody TikTok half hides still counts: no number, no @, or nothing at all", () => {
  const r = new Room("fancybannock_");
  const jess = { ...user(1, "jess", "Jess"), secret: 1 };
  r.hear(frame({ type: "roomInfo", data: { roomInfo: { id: "777000777" } } }, chat(jess, "hi")));
  // The same person, with the number left off this time. Then somebody with only an @, somebody with only a name, and nobody at all.
  r.hear(frame(chat({ id: "0", displayId: "jess", nickname: "Jess" }, "still me"), chat({ displayId: "shy_one", nickname: "Shy" }, "hello"), chat({ nickname: "Just a name" }, "evening"), chat({}, "can you see this?")));
  // A question, and a comment with no message number, heard by two listeners.
  const bare = { type: "WebcastChatMessage", data: { common: { roomId: "777000777", createTime: String(Date.now()) }, user: user(3, "kat"), content: "no ticket" } };
  r.hear(frame(msg("QuestionNew", { details: { text: "what's your sign?", user: user(4, "bo") } }), bare));
  const got = r.take();
  assert.deepEqual(got.moments.map((m) => [m.n, m.x]), [["Jess", "hi"], ["Jess", "still me"], ["Shy", "hello"], ["Just a name", "evening"], ["Somebody private", "can you see this?"], ["bo", "what's your sign?"], ["kat", "no ticket"]]);
  assert.equal(got.moments[0].k, got.moments[1].k); // One Jess, not two.
  assert.ok(got.moments.every((m) => /^moon_[0-9a-f]{18}$/.test(m.k)));
  assert.deepEqual([...got.loose.keys()], ["shy_one"]);
  assert.equal(got.shut.length, 3); // Jess says so herself, and two came with next to nothing.
  const other = new Room("fancybannock_");
  other.hear(frame({ type: "roomInfo", data: { roomInfo: { id: "777000777" } } }, bare));
  assert.equal(other.take().moments[0].i, got.moments.at(-1)!.i);
  assert.equal(r.heard.chat, 6);
  assert.equal(r.heard["chat.at"] + r.heard["chat.name"], 4);
});
test("the people TikTok lists in the room are in it, even if they never say a word", () => {
  const r = new Room("fancybannock_");
  const seq = msg("RoomUserSeq", { total: "31", ranksList: [{ user: user(5, "lurker", "Lurker") }, { user: user(9, "fancybannock_") }, { user: {} }] });
  r.hear(frame({ type: "roomInfo", data: { roomInfo: { id: "777000777" } } }, seq, seq));
  assert.deepEqual(r.take().moments.map((m) => [m.n, m.t]), [["Lurker", "j"]]);
  assert.equal(r.viewers, 31);
});
test("pictures: a copy of our own, fetched once, only from TikTok, and not for somebody hiding", async () => {
  const at = (n: string, pass: string) => `https://p16-sign-va.tiktokcdn.com/tos-maliva-avt-0068/${n}~c5_100x100.webp?x-expires=${pass}`;
  const r = new Room("fancybannock_");
  r.hear(frame(chat({ ...user(1, "jess"), avatarThumb: { urlList: ["https://evil.example/a.webp", at("one", "1")] } }, "hi"), chat({ ...user(2, "kat"), profilePicture: { url: ["https://evil.example/b.webp"] } }, "hey")));
  const first = r.take().pics;
  assert.deepEqual(first.map((p) => [p.k, p.src]), [[K(1), "/tos-maliva-avt-0068/one"]]);
  r.hear(frame(chat({ ...user(1, "jess"), avatarThumb: { urlList: [at("one", "2")] } }, "again")));
  assert.equal(r.take().pics.length, 0); // Same picture, new pass.
  let asked = 0;
  const webp = Buffer.concat([Buffer.from("RIFF0000WEBP"), Buffer.alloc(80, 7)]);
  const get = async () => { asked += 1; return webp; };
  assert.equal(await keepPics(sql, first, get), 1);
  assert.equal(await keepPics(sql, first, get), 0);
  assert.equal(asked, 1);
  assert.equal(await keepPics(sql, [{ k: K(3), src: "/x", url: "x" }], async () => Buffer.from("<html>".padEnd(90, " "))), 0); // Not a picture.
  assert.equal((await loadPic(sql, K(1)))!.mime, "image/webp");
  assert.equal(await loadPic(sql, "moon_nope"), null);
  await sql.query("insert into squad_person (person_key, name) values ($1, 'JESS')", [K(1)]);
  await sql.query("insert into squad_member (discord_id, person_key, name, active, hidden) values ('100000000000000001', $1, 'JESS', true, true)", [K(1)]);
  assert.equal(await loadPic(sql, K(1)), null);
});
test("a receipt answers one question at a time, and finds anybody who was there", async () => {
  await signUp(sql, { username: "brent", password: "a long password", email: "b@example.com" });
  const me = (await sql.query<{ id: string }>("select id from squad_account"))[0];
  const who = await sql.query<Record<string, unknown>>("select * from squad_account where id = $1", [me.id]);
  await sql.query("insert into squad_person (person_key, name, handle) values ($1, 'Shy', 'shy_one')", [K(8)]);
  const { open } = fake(async (ws) => {
    ws.say(frame({ type: "roomInfo", data: { roomInfo: { id: "777000777", createTime: Math.floor(Date.now() / 1000) - 600, userCount: 12 } } }));
    ws.say(frame(chat({ ...user(1, "jess", "JESS"), secret: 1 }, "one"), chat(user(1, "jess", "JESS"), "two"), chat({ displayId: "shy_one", nickname: "Shy" }, "hello"), msg("Like", { user: user(2, "kat", "KAT"), count: 40 }), msg("Member", { user: user(3, "bo", "BO") })));
    await new Promise((ok) => setTimeout(ok, 150));
    ws.shut(4005);
  });
  await listen(sql, { ...quick, open });
  const acc = { ...who[0], id: me.id, owner: true, username: "brent" } as unknown as Parameters<typeof receipt>[1];
  const all = (await receipt(sql, acc, "tt_777000777"))!;
  assert.deepEqual(all.guests.map((g) => g.name).sort(), ["BO", "JESS", "KAT", "Shy"]);
  assert.deepEqual((await receipt(sql, acc, "tt_777000777", { by: "comments" }))!.guests.map((g) => [g.name, g.comments]), [["JESS", 2], ["Shy", 1]]);
  assert.deepEqual((await receipt(sql, acc, "tt_777000777", { by: "likes" }))!.guests.map((g) => g.name), ["KAT"]);
  assert.deepEqual((await receipt(sql, acc, "tt_777000777", { who: "@bo" }))!.guests.map((g) => g.name), ["BO"]);
  assert.ok((await sql.query("select 1 from live_guest where person_key = $1", [K(8)])).length, "an @ we know goes back to the person we know");
});
test("LIVE totals: any dates, the days before, and every gift by itself", async () => {
  const who = await member("host");
  await sql.query("update squad_account set proven = 'host_tt' where username = 'host'");
  const me = await who();
  assert.equal(await watchMe(sql, me.id, true), "ok");
  await sql.query("update room_ear set on_until = 'epoch'");
  assert.equal((await deskOf(sql, me.id))?.host, "host_tt", "once it's proven it stays on");
  assert.deepEqual(await roomKnocks(sql), [me.id]);
  const live = async (room: string, daysAgo: number, body: (say: (...m: object[]) => void) => void) => {
    const f = fake((ws) => { body((...m) => ws.say(frame(...m).replaceAll("777000777", room))); setTimeout(() => ws.shut(4005), 100); });
    assert.equal(await listen(sql, { ...quick, desk: (await deskOf(sql, me.id))!, open: f.open }), "ended");
    await sql.query("update live_room set started_at = now() - make_interval(days => $2::int), ended_at = now() - make_interval(days => $2::int) + interval '90 minutes' where session_id = $1", [`tt_${room}`, daysAgo]);
  };
  await live("111", 40, (say) => say(chat(user(1, "jess"), "early"), gift(user(1, "jess"), "Rose", 1, 100, { groupId: "a", repeatEnd: 1 })));
  await live("222", 5, (say) => say(chat(user(1, "jess"), "one"), chat(user(2, "katy"), "two"), chat(user(2, "katy"), "three"), gift(user(1, "jess"), "Rose", 1, 10, { groupId: "b", repeatEnd: 1 }), msg("Social", { user: user(2, "katy"), action: 1 })));
  await live("333", 3, (say) => say(gift(user(1, "jess"), "Galaxy", 1000, 2, { groupId: "c", repeatEnd: 1 }), chat(user(3, "moose"), "yo")));
  const now = Date.now();
  const d = (n: number) => new Date(now - n * 86_400_000).toISOString().slice(0, 10);
  const span = readSpan(new URLSearchParams({ from: d(29), to: d(0), tz: "UTC" }))!;
  const t = await totals(sql, me, span);
  assert.deepEqual([t.sum.lives, t.sum.coins, t.sum.gifts, t.sum.comments, t.sum.people, t.sum.fresh, t.sum.follows, t.sum.minutes, t.sum.givers], [2, 2010, 12, 4, 3, 2, 1, 180, 1]);
  assert.deepEqual([t.was?.lives, t.was?.coins, t.since], [1, 100, d(40)]);
  assert.deepEqual(t.days.map((x) => [x.d, x.coins]), [[d(5), 10], [d(3), 2000]]);
  assert.deepEqual(t.fans.map((x) => [x.name, x.at, x.coins, x.comments, x.lives, x.fresh]), [["jess", "jess", 2010, 1, 2, false], ["katy", "katy", 0, 2, 1, true], ["moose", "moose", 0, 1, 1, true]]);
  assert.deepEqual(t.joined.map((x) => x.name), ["katy"]);
  assert.deepEqual(t.gifts.map((g) => [g.name, g.many, g.coins]), [["Galaxy", 2, 2000], ["Rose", 10, 10]]);
  const l = await ledger(sql, me, span, { by: "coins", find: "@jess", from: 0, all: false });
  assert.deepEqual(l.sent.map((g) => [g.gift, g.each, g.many, g.coins, g.handle]), [["Galaxy", 1000, 2, 2000, "jess"], ["Rose", 1, 10, 10, "jess"]]);
  assert.match(csv(l.sent), /Galaxy,1000,2,2000,Host/);
  // Somebody else sees none of it.
  const other = await (await member("nosy"))();
  assert.equal((await totals(sql, other, span)).sum.lives, 0);
  assert.equal((await ledger(sql, other, span, { by: "", find: "", from: 0, all: true })).sent.length, 0);
  assert.equal(await watchMe(sql, me.id, false), "ok");
  assert.equal(await deskOf(sql, me.id), null);
});

test("dates: whole days, both ends, never more than 180 at once", () => {
  const q = (from: string, to: string, tz = "America/Edmonton") => readSpan(new URLSearchParams({ from, to, tz }));
  assert.deepEqual(q("2026-12-01", "2026-12-31")?.was, { from: "2026-10-31", to: "2026-11-30" });
  assert.equal(daysIn("2026-07-01", "2026-12-27"), 180);
  assert.ok(q("2026-07-01", "2026-12-27"));
  for (const [a, b] of [["2026-06-30", "2026-12-27"], ["2026-12-02", "2026-12-01"], ["2026-02-30", "2026-03-01"], ["x", "y"]]) assert.equal(q(a, b), null);
  assert.equal(q("2026-12-01", "2026-12-01", "Not/AZone")?.tz, homeZone());
  assert.deepEqual([change(150, 100), change(50, 100), change(5, 0)], [50, -50, null]);
});
