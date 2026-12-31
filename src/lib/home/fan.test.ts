import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { keyOf, Room } from "../live/hear";
import { listen } from "../live/ear.server";
import { join, leaveForGood, meet, openSession, readPage, saveProfile, setHidden, whoIs } from "./accounts.server";
import { play, START_BAG, waiting, type Facts } from "./bag";
import { FAN_POINTS, FAN_RATES, fanDust, fanFar, fanOwed, fanSum, LEAST_FAN, quietFor, readPlan, stepOf, tierOf, TOP_FAN, type FanNow } from "./fan";
import { fanDesk, saveFanPlan } from "./fan.server";
import { GOODS } from "./goods";
import { doIt, readPurse } from "./purse.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
before(async () => {
  await pg.waitReady;
  const dir = path(import.meta.dirname, "../../../migrations");
  for (const f of (await readdir(dir)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(dir, f), "utf8"));
});
beforeEach(() => pg.exec("truncate squad_account, squad_try, squad_setting, squad_person, squad_live, live_room, live_seen, live_fan, live_fan_rule, squad_fan_pay, live_ear cascade; insert into live_ear (id) values (1)"));
after(() => pg.close());

const F: Facts = { points: 0, lives: 0, sessions: [], drop: null, owner: false, seed: "a" };
const NOW = Date.parse("2026-12-31T19:00:00Z");
const me = (level: number, more: Partial<NonNullable<FanNow["me"]>> = {}, plan: Partial<FanNow> = {}): FanNow => ({ per: 100, past: "here", me: { level, best: level, from: level, asleep: false, score: null, at: "2026-12-31T03:00:00Z", paid: [], ...more }, ...plan });

test("a level pays the same share of what it took, all the way up", () => {
  assert.deepEqual([FAN_POINTS.length, TOP_FAN, stepOf(41), stepOf(0), stepOf(51)], [51, 50, 29_000, 0, 0]);
  for (let l = 2; l <= TOP_FAN; l += 1) assert.ok(stepOf(l) > stepOf(l - 1) || l === 2, `level ${l} takes more than the one before`);
  for (const per of FAN_RATES) {
    for (let l = 1; l <= TOP_FAN; l += 1) assert.ok(fanDust(l, per) >= Math.max(LEAST_FAN, fanDust(l - 1, per)), `${per} ${l}`);
    // Within half a dust of exactly in proportion, once it's past the least a level can pay.
    for (let l = 20; l <= TOP_FAN; l += 1) if (fanDust(l, per) > LEAST_FAN) assert.ok(Math.abs(fanDust(l, per) - stepOf(l) / per) <= 0.5);
  }
  assert.deepEqual([fanDust(5, 100), fanDust(20, 100), fanDust(30, 100), fanDust(41, 100), fanDust(50, 100)], [5, 12, 58, 290, 530]);
  // The whole climb's worth having, and it never buys out the Store.
  const store = GOODS.reduce((n, g) => n + (g.need.dust ?? 0), 0);
  const all = fanSum(Array.from({ length: TOP_FAN }, (_, i) => i + 1), 100);
  assert.ok(all > store * 0.1 && all < store * 0.35, `${all} of ${store}`);
});
test("what's owed: from where they were, or from the very bottom, and never the same level twice", () => {
  assert.deepEqual(fanOwed(undefined), []);
  assert.deepEqual(fanOwed({ per: 100, past: "here", me: null }), []);
  assert.deepEqual(fanOwed(me(40)), [], "the first time he's seen, there's nothing to pay");
  assert.deepEqual(fanOwed(me(41, { from: 40 })), [41]);
  assert.deepEqual(fanOwed(me(43, { from: 40, paid: [41] })), [42, 43]);
  assert.equal(fanOwed(me(40, {}, { past: "all" })).length, 40);
  // Brent changes his mind afterwards: what's been paid stays paid, and the rest turns up.
  assert.deepEqual(fanOwed(me(5, { from: 3, paid: [4, 5] }, { past: "all" })), [1, 2, 3]);
  assert.deepEqual(fanOwed(me(2, { best: 41, from: 40, paid: [41] })), [], "left the club and started again");
  assert.deepEqual(play(START_BAG, { do: "fan" }, F, NOW, 0), { ok: false, error: "nothing" });
  const r = play(START_BAG, { do: "fan" }, { ...F, fan: me(41, { from: 40 }) }, NOW, 0);
  assert.ok(r.ok);
  assert.deepEqual([r.gave, r.bag.dust, r.bag.eggs], [{ fans: [41], dust: 290 }, START_BAG.dust + 290, START_BAG.eggs]);
  assert.equal(waiting(START_BAG, { points: 0, sessions: [], drop: null, fan: me(42, { from: 40 }) }, NOW).fan, 2);
});
test("small print: settings, tiers, how far along, quiet days", () => {
  assert.deepEqual(readPlan(null), { on: false, per: 100, past: "here" });
  assert.deepEqual(readPlan({ on: "yes", per: 1, past: "every" }), { on: false, per: 100, past: "here" });
  assert.deepEqual(readPlan({ on: true, per: 50, past: "all" }), { on: true, per: 50, past: "all" });
  assert.deepEqual([1, 9, 10, 29, 30, 40, 49, 50].map((l) => tierOf(l).id), ["copper", "copper", "silver", "gold", "amethyst", "aurora", "aurora", "eclipse"]);
  assert.deepEqual(fanFar({ level: 40, score: 205_500 }), { far: 0.5, left: 14_500 });
  assert.equal(fanFar({ level: 40, score: 5 }), null, "a number that doesn't fit isn't shown");
  assert.equal(fanFar({ level: 50, score: 700_000 }), null);
  assert.equal(quietFor("2026-12-26T18:00:00Z", NOW), 5);
});

// ---- what comes down the line ----
const HOST = "9000";
let n = 0;
const msg = (type: string, data: object, id = `f${(n += 1)}`) => ({ type: `Webcast${type}Message`, data: { common: { msgId: id, roomId: "777000777" }, ...data } });
const badge = (level: number | string, more: object = {}) => ({ badgeScene: 10, displayStatus: 0, logExtra: { level: String(level) }, ...more });
const who = (id: number, more: object = {}) => ({ id: String(1000 + id), displayId: `rider${id}`, nickname: `Rider ${id}`, ...more });
const says = (id: number, more: object = {}, mid?: string) => msg("Chat", { user: who(id, more), content: "hi" }, mid);
const K = (id: number) => keyOf(String(1000 + id));
const frame = (...messages: object[]) => JSON.stringify({ messages });
const info = { type: "roomInfo", data: { roomInfo: { id: "777000777", ownerUserId: HOST } } };
const room = (...messages: object[]) => { const r = new Room("fancybannock_"); r.hear(frame(info, ...messages)); return r; };
const club = (level: number, anchorId: string, more: object = {}) => ({ fansClub: { data: { clubName: "x", level, anchorId, userFansClubStatus: 1, ...more } } });
const short = (r: Room) => r.take().fans.map((f) => [f.k, f.lv, f.how, f.z, f.s]);

test("one message is never believed, and two that agree are", () => {
  const a = { badges: [badge(41)] };
  const r = room(says(1, a, "same"), says(1, a, "same"));
  assert.deepEqual(short(r), [], "the same message twice is one message");
  r.hear(frame(says(1, a)));
  assert.deepEqual(short(r), [[K(1), 41, "badge", false, null]]);
  r.hear(frame(says(1, a), says(1, a)));
  assert.deepEqual(short(r), [], "nothing new to say");
  r.hear(frame(says(1, { badges: [badge(50)] }), says(1, a), says(1, { badges: [badge(42)] }), says(1, { badges: [badge(42)] })));
  assert.deepEqual(short(r), [[K(1), 42, "badge", false, null]], "a one-off 50 is a glitch, and 42 twice is a level up");
});
test("every spelling of the badge, and nothing that isn't one", () => {
  const twice = (more: object) => short(room(says(2, more), says(2, more)));
  assert.equal(twice({ badgeList: [{ badgeSceneType: "BADGE_SCENE_TYPE_FANS", privilegeLogExtra: { level: "7" } }] })[0][1], 7);
  assert.equal(twice({ badges: [{ badgeScene: 10, combine: { str: "12" } }] })[0][1], 12);
  assert.equal(twice({ badges: [badge(9, { displayStatus: 1 })] })[0][3], true, "gray");
  for (const no of [{ badges: [{ badgeScene: 8, logExtra: { level: "33" } }] }, { badges: [badge(0)] }, { badges: [badge(51)] }, { badges: [badge(-3)] }, { badges: "10" }, { fansClubInfo: { fansLevel: "30", fansScore: "40000" } }, {}])
    assert.deepEqual(twice(no), [], JSON.stringify(no));
});
test("another creator's club never counts here", () => {
  const twice = (more: object) => room(says(3, more), says(3, more));
  const other = twice(club(50, "12345"));
  assert.deepEqual([short(other), other.fanHeard["club.other"]], [[], 2]);
  assert.deepEqual(short(twice({ ...club(50, "12345"), badges: [badge(50)] })), [], "a badge that matches the other club is the other club's");
  assert.deepEqual(short(twice({ ...club(50, "12345"), badges: [badge(6)] })), [[K(3), 6, "badge", false, null]]);
  assert.deepEqual(short(twice({ fansClub: { data: { level: 50, anchorId: "12345" }, preferData: { 1: { level: 8, anchorId: HOST, userFansClubStatus: 2 } } } })), [[K(3), 8, "club", true, null]]);
  const whose = twice(club(20, ""));
  assert.deepEqual([short(whose), whose.fanHeard["club.whose"]], [[], 2], "no name on it, so nobody's guessing");
  const early = new Room("fancybannock_");
  early.hear(frame(says(3, club(20, HOST)), says(3, club(20, HOST))));
  assert.deepEqual([short(early), early.fanHeard["club.early"]], [[], 2]);
});
test("the host's own badge, people with only a name, a banner, and a message all about it", () => {
  const brent = { user: { id: HOST, displayId: "fancybannock_", nickname: "Brent", badges: [badge(30)] }, content: "hi" };
  assert.deepEqual(short(room(msg("Chat", brent), msg("Chat", brent))), []);
  const masked = { user: { nickname: "Someone", badges: [badge(30)] }, content: "hi" };
  assert.deepEqual(short(room(msg("Chat", masked), msg("Chat", masked))), []);
  const up = room(msg("Barrage", { msgType: 10, fansLevelParam: { currentGrade: 21, user: who(4) } }), says(4, { badges: [badge(21)] }));
  assert.deepEqual([short(up), up.fanHeard.banner], [[[K(4), 21, "badge", false, null]], 1]);
  const ev = (anchorid: string) => msg("FansEvent", { user: who(5), fansLevelInfo: { anchorid, level: "40", score: "205500", isSleeping: false, fansScoreRule: { level: 40, levelMinScore: "191000", levelMaxScore: "220000" } } });
  const r = room(ev(HOST), ev(HOST), ev("12345"));
  const got = r.take();
  assert.deepEqual([got.fans.map((f) => [f.lv, f.how, f.s]), got.rules], [[[40, "event", 205_500]], [{ lv: 40, lo: 191_000, hi: 220_000 }]]);
  // Somebody who's only watching, off the list at the top of the room.
  const list = () => msg("RoomUserSeq", { total: 5, ranksList: [{ user: who(6, { badges: [badge(15)] }) }] });
  assert.deepEqual(short(room(list(), list())), [[K(6), 15, "badge", false, null]]);
});
test("the count of what turned up has no names in it", () => {
  const r = room(says(1, { badges: [badge(41)] }), says(1, { ...club(41, HOST), badges: [badge(41)] }), says(2));
  assert.deepEqual(r.fanHeard, { "people.heard": 3, badge: 2, club: 1, agree: 1 });
});

// ---- start to finish ----
async function rider(username: string, id: number) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const mine = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await mine(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "US", region: "Texas", map: "off" })).ok);
  await meet(sql, await mine());
  await tie(made.id, id);
  return { id: made.id, me: mine };
}
const tie = async (account: string, id: number) => {
  await sql.query("insert into squad_person (person_key, name) values ($1, 'x') on conflict do nothing", [K(id)]);
  await sql.query("update squad_account set person_key = null where person_key = $1", [K(id)]);
  await sql.query("update squad_account set person_key = $2, proven = 'x' where id = $1", [account, K(id)]);
};
async function live(...messages: object[]) {
  process.env.TIKTOK_SIGN_API_KEY = "k";
  const s = { onmessage: null as null | ((e: object) => void), onclose: null as null | ((e: object) => void), onerror: null, close() { /* Gone. */ } };
  await sql.query("update live_ear set until = 'epoch'");
  const done = listen(sql, { now: true, open: () => s as unknown as WebSocket, flush: 15, shift: 4000, hand: async () => undefined });
  await new Promise((ok) => setTimeout(ok, 40));
  s.onmessage?.({ data: frame(info, ...messages) });
  await new Promise((ok) => setTimeout(ok, 60));
  s.onclose?.({ code: 4005, reason: "" });
  assert.equal(await done, "ended");
}
const at = (id: number, level: number) => [says(id, { badges: [badge(level)] }), says(id, { badges: [badge(level)] })];

test("a level heard in a LIVE, switched on, paid once however it's asked for", async () => {
  const jess = await rider("jess", 1);
  await live(...at(1, 40), ...at(7, 12));
  assert.equal((await readPurse(sql, await jess.me())).facts.fan, undefined, "nothing shows while it's off");
  assert.equal((await readPage(sql, await jess.me(), "jess"))!.fan, undefined);
  assert.deepEqual(await doIt(sql, await jess.me(), { do: "fan" }), { ok: false, error: "nothing" });
  // While it's off he can see what's coming in.
  const d = await fanDesk(sql);
  assert.deepEqual([d.plan.on, d.people.map((p) => [p.u, p.level, p.from]), d.others, d.due.here, d.due.all > 1900], [false, [["jess", 40, 40]], 1, 0, true]);
  assert.deepEqual([d.last!.heard.badge, d.last!.heard["people.heard"]], [4, 4]);
  assert.doesNotMatch(JSON.stringify(d.last), /rider|moon_/i);

  await live(...at(1, 41));
  await saveFanPlan(sql, { on: true, per: 100, past: "here" });
  const was = (await readPurse(sql, await jess.me())).bag.dust;
  const a = await jess.me();
  const all = await Promise.all([doIt(sql, a, { do: "fan" }), doIt(sql, a, { do: "fan" }), doIt(sql, a, { do: "fan" })]);
  assert.deepEqual(all.filter((r) => r.ok).map((r) => r.ok && [r.gave.fans, r.gave.dust]), [[[41], 290]]);
  assert.equal((await readPurse(sql, a)).bag.dust, was + 290);
  // The same LIVE heard again, a level that drops, and one that comes back.
  await live(...at(1, 41));
  await live(...at(1, 3));
  assert.equal((await readPage(sql, a, "jess"))!.fan!.level, 3);
  await live(...at(1, 41));
  assert.equal((await doIt(sql, a, { do: "fan" })).ok, false);
  await setHidden(sql, a, true);
  const bob = await rider("bob", 2);
  assert.equal((await readPage(sql, await bob.me(), "jess"))!.fan, undefined, "off the boards means off here too");
  assert.equal((await readPage(sql, await jess.me(), "jess"))!.fan!.level, 41);
});
test("one TikTok pays once, whichever account it's on, and so does an account, whichever TikTok it has", async () => {
  await saveFanPlan(sql, { on: true, per: 100, past: "all" });
  const jess = await rider("jess", 1);
  await live(...at(1, 5), ...at(2, 7));
  const got = async (r: { me(): ReturnType<typeof jess.me> }) => { const x = await doIt(sql, await r.me(), { do: "fan" }); return x.ok ? x.gave.fans : x.error; };
  assert.deepEqual(await got(jess), [1, 2, 3, 4, 5]);
  await tie(jess.id, 2);
  assert.deepEqual(await got(jess), [6, 7], "a different TikTok on the same account only pays what's new");
  const two = await rider("jess2", 1);
  assert.equal(await got(two), "nothing");
  await tie(two.id, 2);
  assert.deepEqual(await got(two), [1, 2, 3, 4, 5], "levels that TikTok hasn't been paid for, on an account that hasn't either");
  await leaveForGood(sql, two.id);
  const back = await rider("jess3", 2);
  assert.equal(await got(back), "nothing", "closing an account and coming back doesn't start it over");
});
test("somebody brand new starts from the bottom, and a new account's purse is made on the way", async () => {
  await saveFanPlan(sql, { on: true, per: 100, past: "here" });
  const newbie = await rider("newbie", 3);
  await live(...at(3, 1));
  const r = await doIt(sql, await newbie.me(), { do: "fan" });
  assert.ok(r.ok);
  assert.deepEqual([r.gave.fans, r.bag.dust], [[1], START_BAG.dust + LEAST_FAN]);
});
test("TikTok's own numbers are kept next to ours, and a batch that arrives late changes nothing", async () => {
  await live(msg("FansEvent", { user: who(5), fansLevelInfo: { anchorid: HOST, level: "40", fansScoreRule: { level: 40, levelMinScore: "191000", levelMaxScore: "220000" } } }), msg("FansEvent", { user: who(5), fansLevelInfo: { anchorid: HOST, level: "41", fansScoreRule: { level: 41, levelMinScore: "230000", levelMaxScore: "260000" } } }));
  assert.deepEqual((await fanDesk(sql)).rules, { known: 2, off: [{ level: 41, ours: 220_000, theirs: 230_000 }] });
  const put = (lv: number, w: number, s: number | null = null) => sql.query("select fan_take($1::jsonb)", [JSON.stringify({ fans: [{ k: K(8), lv, z: false, s, how: "badge", w }], rules: [] })]);
  await put(20, 2000, 8000); await put(19, 1000); await put(20, 3000);
  assert.deepEqual(await sql.query("select level, best, score::int as score from live_fan where person_key = $1", [K(8)]), [{ level: 20, best: 20, score: 8000 }]);
  await put(21, 4000);
  assert.deepEqual(await sql.query("select level, from_level, score from live_fan where person_key = $1", [K(8)]), [{ level: 21, from_level: 20, score: null }]);
});
