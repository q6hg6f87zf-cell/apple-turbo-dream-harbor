import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join as signUp, meet, type Account, openSession, saveProfile, whoIs } from "../home/accounts.server";
import { arena, battle, battlesIn, fighting } from "../home/battles.server";
import { parts, recordOf, rivalsOf, surge, swing, tallies, turns, verdict, type Battle } from "../home/battles";
import { gradeDesk, loadBig, saveGrades, tiktokCard } from "../home/tiktok.server";
import { readTikTok } from "../home/tiktok";
import { readBoard } from "../squad/store";
import { listen } from "./ear.server";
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
  await pg.exec("truncate live_room, live_visit, live_base, live_seen, squad_live, squad_person, squad_member, squad_board, squad_board_row, squad_account, squad_try, squad_setting, tiktok_card, live_grade, live_face cascade; update live_ear set holder = '', until = 'epoch', tried_at = 'epoch', state = 'new'");
});
after(() => pg.close());

let n = 0;
const HOST = "7000000001", RIVAL = "7000000002", MATE = "7000000003", OTHER = "7000000004";
const ROOM = "777000777";
const user = (id: number, handle: string, name = handle, more: object = {}) => ({ id: String(1000 + id), displayId: handle, nickname: name, ...more });
const K = (id: number) => keyOf(String(1000 + id));
const msg = (type: string, data: object, id = String(++n)) => ({ type: `Webcast${type}`, data: { common: { msgId: id, roomId: ROOM }, ...data } });
const frame = (...messages: object[]) => JSON.stringify({ messages });
const info = () => ({ type: "roomInfo", data: { roomInfo: { id: ROOM, createTime: Math.floor(Date.now() / 1000) - 600, ownerUserId: HOST, userCount: 12 } } });
const anchor = (id: string, handle: string, name: string) => ({ user: { userId: id, nickName: name, displayId: handle, avatarThumb: { urlList: [`https://p16.tiktokcdn.com/img/${handle}~100x100.webp?x=1`] } } });
const setting = (b: string, s: number, more: object = {}) => ({ battleId: b, startTimeMs: String(s), duration: 300, battleType: 1, ...more });
const open = (b: string, s: number, more: object = {}) => msg("LinkMicBattle", { battleId: b, battleSetting: setting(b, s), action: 4, anchorInfo: { [HOST]: anchor(HOST, "fancybannock_", "Brent"), [RIVAL]: anchor(RIVAL, "rivalguy", "Rival Guy") }, ...more });
/** The older spelling of the score, the one the site asks for. */
const score = (b: string, s: number, ours: number, theirs: number, when: number, more: object = {}) => msg("LinkMicArmies", { battleId: b, battleItems: { [HOST]: { hostScore: String(ours), userArmy: [{ userId: "1001", score: String(Math.round(ours / 2)), nickname: "Jess" }] }, [RIVAL]: { hostScore: String(theirs), userArmy: [{ userId: "9999", score: "50", nickname: "Theirs" }] } }, battleStatus: 1, scoreUpdateTime: String(when), battleSettings: setting(b, s), ...more });
const finish = (b: string, s: number, ours: number, theirs: number, result: [number | undefined, number | undefined]) => msg("LinkMicBattle", { battleId: b, battleSetting: setting(b, s), action: 5, battleResult: { [HOST]: { userId: HOST, score: String(ours), ...(result[0] !== undefined && { result: result[0] }) }, [RIVAL]: { userId: RIVAL, score: String(theirs), ...(result[1] !== undefined && { result: result[1] }) } } });
const room = () => { const r = new Room("fancybannock_"); r.hear(frame(info())); return r; };
const B = "7300000000000000001";

test("the sums: who's ahead, who pitched in, and what a record comes to", () => {
  assert.deepEqual(tallies([{ team: "a", ours: true, score: 10 }, { team: "a", ours: true, score: 5 }, { team: "b", ours: false, score: 9 }, { team: "c", ours: false, score: 12 }]), { ours: 15, theirs: 12 });
  // Nobody's named unless TikTok's result and its scores agree.
  assert.equal(verdict(0, 10, 5), "won"); assert.equal(verdict(1, 5, 10), "lost"); assert.equal(verdict(2, 5, 5), "drew");
  assert.equal(verdict(0, 5, 10), ""); assert.equal(verdict(1, 10, 5), ""); assert.equal(verdict(2, 5, 6), ""); assert.equal(verdict(7, 5, 6), "");
  // A zero is left out of a message, so a missing one goes by the scores, and two noughts say nothing.
  assert.equal(verdict(null, 10, 5), "won"); assert.equal(verdict(null, 0, 0), "");
  const p = parts([{ comments: 10, likes: 0, points: 0 }, { comments: 0, likes: 500, points: 0 }, { comments: 10, likes: 500, points: 90 }]);
  assert.ok(Math.abs(p.reduce((a, h) => a + h.part, 0) - 1) < 1e-9);
  assert.ok(p[2].part > p[0].part && Math.abs(p[0].part - 1 / 6) < 1e-9);
  assert.equal(parts([{ comments: 0, likes: 0, points: 0 }])[0].part, 0);
  const b = (won: Battle["won"], ours = 10, state: Battle["state"] = "over") => ({ won, ours, state });
  assert.deepEqual(recordOf([b("won", 50), b("won"), b("", 999, "cut"), b("", 70), b("lost"), b("won"), b("won"), b("won"), b("drew"), b("", 5, "on")]), { fought: 9, won: 5, lost: 1, drew: 1, run: 2, longest: 3, best: 70, open: 1 });
  assert.equal(swing(0, 0), 0.5); assert.equal(swing(30, 10), 0.75);
  assert.deepEqual(surge([[0, 0, 0], [10, 5, 0], [40, 60, 0], [60, 62, 9]]), { from: 10, gained: 55 });
  assert.equal(turns([[0, 0, 0], [2, 5, 0], [4, 5, 9], [6, 9, 9], [8, 20, 9]]), 2);
});

test("a battle from the first bell to the last", () => {
  const r = room();
  const s = Date.now() - 60_000;
  r.hear(frame(open(B, s)));
  let got = r.battles().fights;
  assert.equal(got.length, 1);
  assert.deepEqual([got[0].sort, got[0].state, got[0].won, got[0].e - got[0].s], ["duel", "on", "", 300_000]);
  assert.deepEqual(got[0].sides.map((x) => [x.n, x.u, x.me, x.ours]), [["Brent", "fancybannock_", true, true], ["Rival Guy", "rivalguy", false, false]]);
  r.hear(frame(score(B, s, 200, 120, 2000)));
  // An older score that turns up late is left alone.
  r.hear(frame(score(B, s, 90, 120, 1000)));
  got = r.battles().fights;
  assert.deepEqual([got[0].ours, got[0].theirs, got[0].won], [200, 120, ""]);
  // Only people on our side are kept.
  assert.deepEqual(got[0].hands, [{ k: keyOf("1001"), n: "Jess", p: 100 }]);
  assert.equal(r.battles().fights.length, 0);
  r.hear(frame(finish(B, s, 500, 480, [0, 1])));
  // Nothing after TikTok's last word changes it.
  r.hear(frame(score(B, s, 1, 9000, 9999)));
  got = r.battles().fights;
  assert.deepEqual([got[0].state, got[0].won, got[0].final, got[0].ours, got[0].theirs], ["over", "won", true, 500, 480]);
  assert.ok(r.heard["battle.score"] === 3 && r.heard["battle.result"] === 1);
});

test("a winner's only named when TikTok's said so and it adds up", () => {
  const s = Date.now() - 60_000;
  const end = (...m: object[]) => { const r = room(); r.hear(frame(open(B, s), score(B, s, 300, 200, 1), ...m)); const f = r.battles().fights[0]; return [f.state, f.won, f.final]; };
  assert.deepEqual(end(finish(B, s, 300, 400, [0, 1])), ["over", "", true]); // Says we won, with fewer points.
  assert.deepEqual(end(finish(B, s, 300, 300, [2, 2])), ["over", "drew", true]);
  assert.deepEqual(end(finish(B, s, 310, 300, [undefined, 1])), ["over", "won", true]);
  assert.deepEqual(end(finish(B, s, 200, 300, [undefined, undefined])), ["over", "lost", true]);
  // The bell with no result: over, and nobody's named.
  assert.deepEqual(end(score(B, s, 900, 10, 5, { battleStatus: 2 })), ["over", "", false]);
  assert.deepEqual(end(msg("LinkMicBattle", { battleId: B, action: 5 })), ["over", "", false]);
  // Our half of the result alone isn't a result.
  assert.deepEqual(end(msg("LinkMicBattle", { battleId: B, action: 5, battleResult: { [HOST]: { score: "900", result: 0 } } })), ["over", "", false]);
  // Somebody left early, or cut it short.
  assert.deepEqual(end(msg("LinkMicBattle", { battleId: B, action: 6 })), ["cut", "", false]);
  assert.deepEqual(end(msg("LinkMicBattle", { battleId: B, action: 6 }), finish(B, s, 900, 1, [0, 1])), ["cut", "", true]);
});

test("the newer spelling, lists in place of maps, names in place of numbers", () => {
  const r = room();
  const s = Date.now() - 30_000;
  r.hear(frame(msg("LinkMicBattle", { battleId: B, battleSettings: setting(B, s, { extraDurationSecond: "30" }), action: "LINK_MIC_BATTLE_BATTLE_ACTION_OPEN", anchorsInfo: [{ key: HOST, value: anchor(HOST, "fancybannock_", "Brent") }, { key: RIVAL, value: anchor(RIVAL, "rivalguy", "Rival Guy") }] }),
    msg("LinkMicArmies", { battleId: B, armies: { [HOST]: { hostscore: "70", userArmies: [{ userId: "1001", score: "40", nickname: "Jess" }, { userId: "1002", score: "20", nickname: "m***", isEnigma: true }] }, [RIVAL]: { hostscore: "80" } }, triggerReason: "SCORE_UPDATE", updateBattleScoreTime: "5" }),
    msg("LinkMicBattle", { battleId: B, action: "BATTLE_ACTION_FINISH", battleResult: [{ key: HOST, value: { score: "90", result: "RESULT_LOSE" } }, { key: RIVAL, value: { score: "95", result: "RESULT_WIN" } }] })));
  const f = r.battles().fights[0];
  assert.deepEqual([f.e - f.s, f.won, f.ours, f.theirs], [330_000, "lost", 90, 95]);
  // Somebody who's hiding their name on TikTok isn't written down.
  assert.deepEqual(f.hands.map((h) => h.n), ["Jess"]);
});

test("teams, and everybody for themselves", () => {
  const s = Date.now() - 30_000;
  const four = { [HOST]: anchor(HOST, "fancybannock_", "Brent"), [RIVAL]: anchor(RIVAL, "rivalguy", "Rival Guy"), [MATE]: anchor(MATE, "mate", "Mate"), [OTHER]: anchor(OTHER, "other", "Other") };
  const points = { [HOST]: { hostScore: "10" }, [MATE]: { hostScore: "20" }, [RIVAL]: { hostScore: "25" }, [OTHER]: { hostScore: "3" } };
  const r = room();
  r.hear(frame(msg("LinkMicBattle", { battleId: B, battleSetting: setting(B, s, { battleType: 2 }), action: 4, anchorInfo: four, teamUsers: [{ teamId: "1", userIds: [HOST, MATE] }, { teamId: "2", userIds: [RIVAL, OTHER] }] }), msg("LinkMicArmies", { battleId: B, battleItems: points })));
  const t = r.battles().fights[0];
  assert.deepEqual([t.sort, t.ours, t.theirs, t.sides.filter((x) => x.ours).map((x) => x.n).sort()], ["team", 30, 28, ["Brent", "Mate"]]);
  const q = room();
  q.hear(frame(msg("LinkMicBattle", { battleId: B, battleSetting: setting(B, s), action: 4, anchorInfo: four }), msg("LinkMicArmies", { battleId: B, battleItems: points })));
  const m = q.battles().fights[0];
  assert.deepEqual([m.sort, m.ours, m.theirs], ["many", 10, 25]);
});

test("asked for and turned down isn't a battle, junk isn't either, and one with no side of ours waits", () => {
  const r = room();
  r.hear(frame(msg("LinkMicBattle", { battleId: B, action: 1 }), msg("LinkMicBattle", { battleId: B, action: 2 }), msg("LinkMicBattle", { action: 4 }), msg("LinkMicArmies", { battleId: "nope", battleItems: {} }), msg("LinkMicArmies", { battleId: B })));
  assert.equal(r.battles().fights.length, 0);
  const q = new Room("fancybannock_");
  q.hear(frame(msg("LinkMicArmies", { battleId: B, battleItems: { [HOST]: { hostScore: "5" }, [RIVAL]: { hostScore: "6" } } }), msg("ChatMessage", { user: user(1, "jess"), content: "go go" })));
  for (let i = 0; i < 5; i += 1) assert.deepEqual(q.battles(), { fights: [], rally: [] });
  assert.equal(q.heard["battle.nohost"], 1);
  // Then it hears which one's ours, and nothing that happened while it waited is lost.
  q.hear(frame(open(B, Date.now() - 5_000)));
  const late = q.battles();
  assert.deepEqual([late.fights[0].ours, late.fights[0].theirs, late.rally.length], [5, 6, 1]);
});

test("only what's done while it's on counts as helping", () => {
  const r = room();
  const s = Date.now() - 60_000;
  r.hear(frame(msg("ChatMessage", { user: user(1, "jess"), content: "before" })));
  r.hear(frame(open(B, s), score(B, s, 1, 2, 1)));
  r.hear(frame(msg("ChatMessage", { user: user(1, "jess"), content: "during" }, "c1"), msg("LikeMessage", { user: user(2, "katy"), likeCount: 15, totalLikeCount: 900 }, "l1"), msg("ChatMessage", { user: { id: HOST, displayId: "fancybannock_", nickname: "Brent" }, content: "come on!" }), msg("MemberMessage", { user: user(3, "new"), action: 1 })));
  r.hear(frame(finish(B, s, 5, 2, [0, 1])));
  r.hear(frame(msg("ChatMessage", { user: user(1, "jess"), content: "after the bell" }, "c2")));
  const { rally } = r.battles();
  // It finished a while before its clock ran out, and the clock's what counts.
  assert.deepEqual(rally.map((x) => [x.i, x.t, x.v]), [["c1", "c", 1], ["l1", "l", 15], ["c2", "c", 1]]);
  // The rest of the LIVE counts just as it always did.
  assert.equal(r.take().events.filter((e) => e.t === "c").length, 3);
});

// ---- with a database ----
type Ws = { say(f: string): void; shut(code: number): void };
const fake = (script: (ws: Ws) => void) => (_: string) => {
  const ws = { onmessage: null as null | ((e: object) => void), onclose: null as null | ((e: object) => void), onerror: null, close() {} };
  setTimeout(() => script({ say: (data) => ws.onmessage?.({ data }), shut: (code) => ws.onclose?.({ code, reason: "" }) }), 5);
  return ws as unknown as WebSocket;
};
const quick = { now: true, shift: 30_000, callNext: 25_000, flush: 40 };
async function member(username: string, set = ""): Promise<Account> {
  const made = await signUp(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const r = await saveProfile(sql, (await whoIs(sql, token))!, { birth: { month: 6, day: 15 }, callName: username, adult: true, rules: true, noTiktok: true, country: "IS", map: "on" });
  assert.ok(r.ok);
  assert.equal(await meet(sql, (await whoIs(sql, token))!), null);
  const key = /moon_[0-9a-f]{18}/.exec(set)?.[0];
  if (key) await sql.query("insert into squad_person (person_key, name) values ($1, $2) on conflict do nothing", [key, username]);
  if (set) await sql.query(`update squad_account set ${set.replace(/^, /, "")} where id = $1`, [made.id]);
  return (await whoIs(sql, token))!;
}

test("it's written down once however many times it's heard, and read back from everybody's side", async () => {
  const me = await member("jess", `, person_key = '${K(1)}', proven = 'jess'`);
  const s = Date.now() - 20_000;
  const all = [info(), open(B, s), score(B, s, 200, 100, 10), msg("ChatMessage", { user: user(1, "jess", "Jess"), content: "let's go" }, "c1"), msg("LikeMessage", { user: user(2, "katy", "Katy"), likeCount: 15, totalLikeCount: 15 }, "l1"), msg("GiftMessage", { user: user(1, "jess", "Jess"), giftId: 5655, repeatCount: 3, repeatEnd: 1, groupId: "8", gift: { name: "Rose", diamondCount: 1, type: 1 } }, "g1")];
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(...all)); setTimeout(() => { ws.say(frame(...all)); ws.shut(4005); }, 200); }) });
  let a = await arena(sql, me);
  const id = `tt_${ROOM}:${B}`;
  assert.deepEqual(a.squad.concat(a.on).map((b) => [b.id, b.ours, b.theirs, b.won]), [[id, 200, 100, ""]]);
  let w = (await battle(sql, me, id))!;
  assert.deepEqual(w.hands.map((h) => [h.name, h.comments, h.likes, h.gifts, h.points, h.me, h.u]), [["Jess", 1, 0, 3, 100, true, "jess"], ["Katy", 0, 15, 0, 0, false, undefined]]);
  assert.equal(w.heard, undefined);
  // Another listener who only came in for the end, and was never told who's who.
  await pg.exec("update live_ear set until = 'epoch'");
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(info(), score(B, s, 400, 300, 50), finish(B, s, 410, 300, [0, 1]))); ws.say(frame(score(B, s, 1, 2, 5))); setTimeout(() => ws.shut(4005), 150); }) });
  w = (await battle(sql, me, id))!;
  assert.deepEqual([w.state, w.won, w.ours, w.theirs, w.sides.map((x) => x.name)], ["over", "won", 410, 300, ["Brent", "Rival Guy"]]);
  assert.ok(w.beats.length >= 1 && w.beats.every(([t]) => t >= 0 && t < 400));
  a = await arena(sql, me);
  assert.deepEqual([a.mine.length, a.record.won, a.squad.length], [0, 0, 1]);
  assert.equal((await battlesIn(sql, me, `tt_${ROOM}`)).length, 1);
  // Nothing about it touched anybody's Moon Points: a battle's help is on its own.
  assert.equal((await sql.query<{ c: number }>("select comments as c from live_visit where person_key = $1", [K(1)]))[0].c, 1);
  // Taking the LIVE's receipts down takes its battles with them.
  await sql.query("delete from live_room");
  assert.equal((await sql.query("select 1 from live_rally")).length, 0);
});

test("one that's on, and one nobody heard the end of", async () => {
  const me = await member("jess");
  await sql.query("insert into live_room (session_id, host, started_at, is_live) values ('tt_1', 'fancybannock_', now() - interval '1 hour', true)");
  const put = (b: string, ago: number) => sql.query("select battle_take($1::jsonb)", [JSON.stringify({ session: "tt_1", rally: [], fights: [{ b, sort: "duel", state: "on", won: "", final: false, s: Date.now() - ago, e: Date.now() - ago + 300_000, ours: 5, theirs: 3, sides: [{ k: K(1), n: "Brent", u: "x", t: "a", s: 5, me: true, ours: true }, { k: K(2), n: "R", u: "r", t: "b", s: 3, me: false, ours: false }], beats: {}, hands: [], w: 1 }] })]);
  await put("111", 60_000);
  await put("222", 900_000);
  assert.deepEqual((await fighting(sql, me)).map((b) => b.id), ["tt_1:111"]);
  const old = (await battle(sql, me, "tt_1:222"))!;
  assert.deepEqual([old.state, old.won], ["over", ""]);
  await sql.query("update live_room set is_live = false");
  assert.equal((await fighting(sql, me)).length, 0);
});

test("a member's battles wait until their TikTok's proven, and somebody hiding stays hidden", async () => {
  const jess = await member("jess", ", proven = '', profile = profile || '{\"tiktok\":\"fancybannock2\"}'");
  await sql.query("insert into room_ear (account_id, on_until) values ($1, now() + interval '1 hour')", [jess.id]);
  const s = Date.now() - 20_000;
  const desk = { id: jess.id, host: "fancybannock2", proven: false };
  await listen(sql, { ...quick, desk, open: fake((ws) => { ws.say(frame(info(), open(B, s), score(B, s, 2, 1, 1))); setTimeout(() => ws.shut(4005), 150); }) });
  assert.equal((await sql.query("select 1 from live_battle")).length, 0);
  await sql.query("update squad_account set proven = 'fancybannock2' where id = $1", [jess.id]);
  await pg.exec("update room_ear set until = 'epoch', on_until = now() + interval '1 hour'");
  const shy = await member("shy", `, hidden = true, person_key = '${keyOf(RIVAL)}'`);
  await listen(sql, { ...quick, desk: { ...desk, proven: true }, open: fake((ws) => { ws.say(frame(info(), open(B, s), score(B, s, 2, 1, 1), finish(B, s, 9, 1, [0, 1]))); setTimeout(() => ws.shut(4005), 150); }) });
  const other = await member("other");
  const seen = (await arena(sql, other)).squad[0];
  assert.deepEqual(seen.sides.map((x) => [x.name, x.at, x.u]), [["jess", "fancybannock_", "jess"], ["A quiet star", undefined, undefined]]);
  assert.equal((await arena(sql, shy)).squad[0].sides[1].name, "Rival Guy");
  const mine = await arena(sql, jess);
  assert.deepEqual([mine.record.won, mine.record.run, mine.mine.length, mine.rivals.length], [1, 1, 1, 1]);
  assert.ok((await battle(sql, jess, mine.mine[0].id))!.heard!["battle.result"] >= 1);
});

test("rivals are only ever the other side", () => {
  const side = (key: string, ours: boolean) => ({ key, name: key, team: ours ? "a" : "b", ours, host: key === "me", score: 1 });
  const b = (won: Battle["won"], ...s: ReturnType<typeof side>[]) => ({ state: "over" as const, won, sides: [side("me", true), ...s], startedAt: "2027-01-01T00:00:00Z" });
  assert.deepEqual(rivalsOf([b("won", side("x", false), side("pal", true)), b("lost", side("x", false)), b("", side("y", false))]).map((r) => [r.side.key, r.times, r.won, r.lost]), [["x", 2, 1, 1], ["y", 1, 0, 0]]);
});

// ---- gifter levels ----
const badge = (level: unknown, more: object = {}) => ({ badges: [{ badgeScene: 8, logExtra: { level }, ...more }] });
test("a gifter level's only believed the second time, and never when they've hidden it", async () => {
  const r = room();
  const say = (id: number, b: object) => r.hear(frame(msg("ChatMessage", { user: user(id, `p${id}`, `P${id}`, b), content: "hi" })));
  say(1, badge("23")); assert.deepEqual(r.take().grades, []);
  say(1, badge("23")); assert.deepEqual(r.take().grades.map((g) => [g.k, g.lv]), [[K(1), 23]]);
  say(1, badge("23")); assert.deepEqual(r.take().grades, []);
  say(1, badge("24")); assert.deepEqual(r.take().grades, []);
  say(1, badge("24")); assert.deepEqual(r.take().grades.map((g) => g.lv), [24]);
  for (let i = 0; i < 3; i += 1) { say(2, badge("30", { display: false })); say(3, badge("99")); say(4, { badges: [{ badgeScene: 10, logExtra: { level: "12" } }] }); say(5, badge("")); say(6, { badges: [{ badgeScene: "BADGE_SCENE_TYPE_USER_GRADE", combine: { str: "7" } }] }); }
  assert.deepEqual(r.take().grades.map((g) => [g.k, g.lv]), [[K(6), 7]]);
  assert.ok(r.fanHeard["grade.hidden"] === 3 && r.fanHeard["grade.odd"] === 3 && r.fanHeard["grade.bare"] === 3);
});
test("gifter levels stay off everywhere until Brent switches them on", async () => {
  const me = await member("boss", `, person_key = '${K(9)}'`);
  await listen(sql, { ...quick, open: fake((ws) => { ws.say(frame(info(), ...[1, 2].map(() => msg("ChatMessage", { user: user(1, "jess", "Jess", badge("23")), content: "hi" })))); setTimeout(() => ws.shut(4005), 150); }) });
  await sql.query("select live_boards()");
  const row = async () => (await readBoard(sql, null, "all", "points"))!.rows.find((r) => r.key === K(1))!;
  assert.deepEqual([(await row()).grade, (await row()).card], [undefined, true]);
  assert.deepEqual((await gradeDesk(sql)).people.map((p) => [p.at, p.level]), [["jess", 23]]);
  await saveGrades(sql, true);
  assert.equal((await row()).grade, 23);
  const c = await tiktokCard(sql, me, K(1), async () => ({ status: 500, body: null }));
  assert.ok(c && "grade" in c && c.grade === 23 && c.state === "wait" && c.here?.comments === 2);
});

// ---- TikTok cards ----
const profile = (over: object = {}, stats: object = {}) => ({ code: 200, user: { id: "1001", unique_id: "jess", nickname: "Jess", bio: "Hi\u202e there\n\n\nfriend", is_verified: true, is_private: false, avatar: { thumb: null, medium: "https://p16.tiktokcdn.com/img/big~720x720.webp?x=1", large: null }, stats: { follower_count: 1234, following_count: 56, like_count: 7890, video_count: 12, ...stats }, ...over } });
test("a profile's read for what TikTok shows anybody, and a private one for nothing", () => {
  const ok = readTikTok(200, profile(), "jess");
  assert.ok(ok.state === "ok");
  assert.deepEqual(ok.card, { bio: "Hi there\nfriend", tick: true, followers: 1234, following: 56, likes: 7890, videos: 12 });
  assert.deepEqual(readTikTok(200, profile({ is_private: true }), "jess"), { state: "quiet" });
  // If it doesn't say whether it's private, it's treated as if it is.
  assert.deepEqual(readTikTok(200, profile({ is_private: null }), "jess"), { state: "quiet" });
  assert.deepEqual(readTikTok(200, { code: 403, detail: { reason: "ftc" } }, "jess"), { state: "quiet", held: true });
  assert.deepEqual(readTikTok(403, { code: 403, message: "key" }, "jess"), { state: "wait" });
  assert.deepEqual(readTikTok(200, profile({ unique_id: "somebodyelse" }), "jess"), { state: "gone" });
  assert.deepEqual(readTikTok(404, null, "jess"), { state: "gone" });
  assert.deepEqual(readTikTok(429, { code: 429 }, "jess"), { state: "wait" });
  assert.equal((readTikTok(200, profile({}, { follower_count: null }), "jess") as { card: { followers: null } }).card.followers, null);
});
test("a card's looked up once a day, only for people who've been met, and never for anybody hiding", async () => {
  const me = await member("boss");
  const pic = async () => ({ mime: "image/webp", body: Buffer.alloc(900, 7) });
  let asks = 0;
  let body: object = profile();
  const ask = async () => { asks += 1; return { status: 200, body }; };
  await sql.query("insert into squad_person (person_key, name, handle) values ($1, 'Jess', 'jess'), ($2, 'Katy', 'katy')", [K(1), K(2)]);
  const card = async (k = K(1)) => tiktokCard(sql, me, k, ask, pic);
  const c = await card();
  assert.ok(c && "state" in c);
  assert.deepEqual([c.state, c.at, c.followers, c.bio, c.tick, c.here], ["ok", "jess", 1234, "Hi there\nfriend", true, undefined]);
  assert.match(c.big!, /^moon_[0-9a-f]{18}\.[0-9a-f]{12}$/);
  assert.equal((await loadBig(sql, K(1)))!.body.length, 900);
  await card(); assert.equal(asks, 1);
  assert.equal(await card(keyOf("424242")), null);
  assert.equal(await card("jess"), null);
  assert.equal(asks, 1);
  // A day later it's asked again. If TikTok won't answer, yesterday's card still stands.
  await pg.exec("update tiktok_card set at = now() - interval '2 days'");
  body = { code: 500 };
  const old = await card(); assert.ok(old && "followers" in old && old.followers === 1234 && Number(asks) === 2);
  // They went private since: everything that was kept about them goes.
  body = profile({ is_private: true });
  const shut = await card(); assert.ok(shut && "state" in shut);
  assert.deepEqual([shut.state, shut.followers, shut.bio, shut.big], ["quiet", undefined, undefined, undefined]);
  assert.deepEqual((await sql.query("select card, body from tiktok_card where person_key = $1", [K(1)]))[0], { card: {}, body: null });
  assert.equal(await loadBig(sql, K(1)), null);
  // TikTok holds this one back altogether: a name, and no door to them.
  await pg.exec("update tiktok_card set at = now() - interval '2 days'");
  body = { code: 403, detail: { reason: "ftc" } };
  const held = await card(); assert.ok(held && "state" in held);
  assert.deepEqual([held.state, held.at, held.pic, held.name], ["quiet", "", undefined, "Jess"]);
  // Somebody else has that name now.
  body = { ...profile(), user: { ...profile().user, unique_id: "katy", id: "555555" } };
  const gone = await card(K(2)); assert.ok(gone && "state" in gone && gone.state === "gone" && gone.followers === undefined);
  // Hiding, or here already.
  await member("katy", `, person_key = '${K(2)}'`);
  assert.deepEqual(await card(K(2)), { u: "katy" });
  await sql.query("update squad_account set hidden = true where username = 'katy'");
  assert.equal(await card(K(2)), null);
});
test("the whole site only looks up so many new people a day", async () => {
  process.env.TIKTOK_CARDS_A_DAY = "2";
  try {
    const me = await member("boss");
    let asks = 0;
    const ask = async (h: string) => { asks += 1; return { status: 200, body: { code: 200, user: { ...profile().user, unique_id: h, id: String(1000 + Number(h.slice(1))) } } }; };
    for (let i = 1; i <= 4; i += 1) { await sql.query("insert into squad_person (person_key, name, handle) values ($1, $2, $2)", [K(i), `p${i}`]); await tiktokCard(sql, me, K(i), ask, async () => null); }
    assert.equal(asks, 2);
    const c = await tiktokCard(sql, me, K(4), ask, async () => null);
    assert.ok(c && "state" in c && c.state === "wait" && c.at === "p4");
  } finally { delete process.env.TIKTOK_CARDS_A_DAY; }
});
