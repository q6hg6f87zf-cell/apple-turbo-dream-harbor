import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join as signUp, meet, openSession, readHome, saveLook, saveProfile, whoIs } from "../home/accounts.server";
import { answer, begin, facts, recent, say, think, threads, turnsOf, undo } from "../home/talk.server";
import { apart, lightOf, loadFace, readFace, readTie, readWorld, saveFace } from "../home/world.server";
import { EMPTY_PROFILE } from "../home/shape";
import { parseSync } from "../squad/contract";
import { applySync, readBoard, readPulse } from "../squad/store";
import { claim, listen, readEar } from "./ear.server";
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
  await pg.exec("truncate live_visit, live_tie, live_base, live_rank, live_seen, squad_source, squad_live, squad_person, squad_member, squad_board, squad_board_row, squad_account, squad_try, squad_setting cascade; update live_ear set holder = '', until = 'epoch', tried_at = 'epoch', state = 'new'");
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
  assert.deepEqual(got.events.map((e) => `${e.n}:${e.t}:${e.v}`), ["jess:c:1", "Katy:c:1", "jess:l:15", "jess:g:5", "jess:f:1", "katy:s:1"]);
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

async function member(username: string, extra: object = {}) {
  const made = await signUp(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const who = async () => (await whoIs(sql, token))!;
  const r = await saveProfile(sql, await who(), { callName: username, adult: true, rules: true, noTiktok: true, country: "IS", map: "on", ...extra });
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
  const ann = await member("ann", { country: "CA", region: "Alberta", city: "Edmonton", show: ["region", "city", "epic"], games: { epic: "a" } });
  const bo = await member("bob", { country: "CA", region: "Alberta", city: "Calgary", show: ["region", "epic"], games: { epic: "b" } });
  await member("cyd", { map: "off" });
  const dee = await member("dee", { country: "BR", region: "", show: [] }).catch(() => null);
  const w = await readWorld(sql, await ann());
  assert.equal(w.off, dee ? 1 : 1);
  assert.equal(w.dots[0].me, true);
  assert.equal(w.dots[0].where, "Edmonton, Alberta, Canada");
  const b = w.dots.find((d) => d.u === "bob")!;
  assert.equal(b.where, "Alberta, Canada");
  assert.doesNotMatch(JSON.stringify(w), /Calgary|example\.com/);
  const at = lightOf((await ann()).id, (await ann()).profile)!;
  assert.deepEqual(at, lightOf((await ann()).id, (await ann()).profile), "it stays put");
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
  assert.equal(lightOf("x", { ...EMPTY_PROFILE, country: "" }), null);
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
  await saveLook(sql, (await bo()).id, { about: "I fix trucks" });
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
