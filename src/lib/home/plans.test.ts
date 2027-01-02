import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { phaseOn, shadowOf, skyAt } from "../../app/plansky";
import type { Sql } from "../db";
import { join, leaveForGood, meet, openSession, saveProfile, saveSettings, whoIs, type Account } from "./accounts.server";
import { listen, search as fireSearch } from "./fire.server";
import { ask, block, end, yes } from "./friends.server";
import { amendLetter, answerWith, box, changePlanWith, checkAge, mute, planWith, takeBack, thread, unread } from "./notes.server";
import { bellWords, inAWhile, LASTS, MOST_PLANS, MOST_WHAT, readPlan, ringAt, stageOf } from "./plans";
import { bells, remind } from "./plans.server";
import { addTo, amendIn, answerIn, changePlanIn, dropIn, leaveRoom, makeRoom, muteRoom, openRoom, planIn, roomSearch, rooms } from "./rooms.server";
import { NEWS } from "./rooms";
import { readNow } from "./town.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const DIR = path(import.meta.dirname, "../../../migrations");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try, squad_room, squad_say, squad_cheer cascade"); rung.length = 0; });
after(() => pg.close());
const tokens = new Map<string, string>();
const rung: string[] = [];
const ear = (async (u: string) => { rung.push(String(u).split("/").pop()!); return new Response(null, { status: 201 }); }) as unknown as typeof fetch;
const heard = () => rung.splice(0).sort();
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof r === "object");
  tokens.set(r.id, await openSession(sql, r.id));
  const me = async () => (await whoIs(sql, tokens.get(r.id)!))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  assert.equal(await checkAge(sql, await me(), 1990, 6, 15), "in");
  await sql.query("insert into squad_push (endpoint, account_id, p256dh, auth) values ($1, $2, $3, $4)", [`https://web.push.apple.com/${username}`, r.id, "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", "tBHItJI5svbpez7KI4CCXg"]);
  return me();
}
const again = async (a: Account) => (await whoIs(sql, tokens.get(a.id)!))!;
const pals = async (a: Account, b: Account) => { await ask(sql, a, b.username, ear); await yes(sql, b, a.username, ear); };
async function three() {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cleo")];
  await pals(a, b); await pals(a, c);
  const r = await makeRoom(sql, a, { name: "Ride", who: ["bert", "cleo"] }, ear);
  assert.ok(r.ok);
  rung.length = 0;
  return { a, b, c, id: r.id };
}
const HOUR = 3600_000;
const soon = (ms: number) => new Date(Math.floor((Date.now() + ms) / 60_000) * 60_000).toISOString();
const film = (ms = 5 * HOUR, more = {}) => ({ what: "Secret film night", at: soon(ms), ahead: 15, ...more });
const made = async (me: Account, room: string, p = film()) => { const r = await planIn(sql, me, room, p); assert.ok(r.ok, JSON.stringify(r)); return r.id; };
const card = async (me: Account, room: string, id: number) => (await openRoom(sql, me, room))!.said.find((s) => s.id === id)!;
/** As if the clock had gone on to when it rings. */
const due = () => sql.query("update squad_plan set ring_at = now() - interval '1 second', starts = now() + interval '15 minutes' where rung_at is null");

test("what somebody asks for: a name, and a time that's still to come and not years off", () => {
  const now = Date.parse("2027-01-02T03:00:00Z"), ok = { what: "  LIVE   Saturday ", at: "2027-01-03T03:00:30.500Z", ahead: 60 };
  assert.deepEqual(readPlan(ok, now), { what: "LIVE Saturday", at: Date.parse("2027-01-03T03:00:00Z"), ahead: 60 });
  for (const bad of [{ what: "" }, { what: " \n " }, { what: 4 }, { at: "2027-01-02T02:59:00Z" }, { at: "2029-01-01T00:00:00Z" }, { at: "Saturday" }, { at: "2027-01-03T03:00:00-07:00" }, { at: 1 }, { ahead: 5 }, { ahead: "15" }, { ahead: undefined }]) assert.equal(readPlan({ ...ok, ...bad }, now), null, JSON.stringify(bad));
  assert.ok(readPlan({ ...ok, what: "x".repeat(400) }, now)!.what.length <= MOST_WHAT);
});
test("the same moment for everybody, and when each of them hears about it", () => {
  const at = Date.parse("2027-03-14T09:30:00Z"); // Two hours after the clocks change in the mountains.
  assert.equal(new Date(at).toLocaleTimeString("en-US", { timeZone: "America/Edmonton", timeStyle: "short" }), "3:30\u202fAM".replace("\u202f", new Date(at).toLocaleTimeString("en-US", { timeStyle: "short" }).includes("\u202f") ? "\u202f" : " "));
  assert.equal(ringAt(at, 60, at - 3 * HOUR), at - HOUR);
  assert.equal(ringAt(at, 1440, at - 3 * HOUR), at, "the day before has gone, so it's when it starts");
  const p = { at: new Date(at).toISOString() };
  assert.deepEqual([-60 * HOUR, -11 * HOUR, -HOUR, -1, 0, LASTS - 1, LASTS].map((d) => stageOf(p, at + d)), ["ahead", "day", "soon", "soon", "now", "now", "over"]);
  assert.equal(stageOf({ ...p, off: true }, at), "off");
});
test("what a phone says is never what the plan is, in any of the three languages", () => {
  assert.equal(bellWords("Anna", false, 15 * 60_000, "en"), "Anna's plan starts in 15 minutes");
  assert.equal(bellWords("Anna", true, 0, "en"), "Your plan is starting now");
  assert.equal(bellWords("$& Anna", false, HOUR, "es"), "El plan de $& Anna empieza dentro de 60 minutos");
  assert.equal(bellWords("Anna", false, 24 * HOUR, "fr"), "Le plan de Anna commence dans 24 heures");
  assert.equal(bellWords("Anna", false, 0, "constructor"), "Anna's plan is starting now");
  assert.equal(inAWhile(20_000, "en"), "in 1 minute");
});
test("the sky goes dark and comes back, and the moon fills up", () => {
  assert.deepEqual([0, 5, 12, 18, 20, 23.9].map((h) => skyAt(h).sun), [false, false, true, true, false, false]);
  for (let h = 0; h < 24; h += 0.25) { const s = skyAt(h); assert.ok([s.stars, s.x, s.y].every((n) => n >= 0 && n <= 1), `${h}`); assert.match(s.top + s.near, /^rgb\(\d+ \d+ \d+\)rgb\(\d+ \d+ \d+\)$/); }
  assert.ok(Math.abs(phaseOn(Date.parse("2027-01-22T12:17:00Z")) - 0.5) < 0.02, "January's full moon");
  assert.ok(Math.min(phaseOn(Date.parse("2027-01-07T20:24:00Z")), 1 - phaseOn(Date.parse("2027-01-07T20:24:00Z"))) < 0.02, "and its new one");
  assert.match(shadowOf(0.25), /^M50 0A/);
});
test("a plan in a group: whoever makes it is in, and everybody's answer is on it", async () => {
  const { a, b, c, id } = await three();
  const at = film().at, p = await made(a, id);
  assert.deepEqual((await card(b, id, p)).plan, { at, ahead: 15, my: null, who: [["anna", "in"]] });
  assert.equal((await card(b, id, p)).body, "Secret film night");
  assert.ok(await answerIn(sql, b, id, p, "maybe")); assert.ok(await answerIn(sql, c, id, p, "no")); assert.ok(await answerIn(sql, b, id, p, "in"));
  assert.deepEqual((await card(b, id, p)).plan, { at, ahead: 15, my: "in", who: [["anna", "in"], ["cleo", "no"], ["bert", "in"]] });
  for (const pick of ["yes", "", null, 1, ["in"]]) assert.equal(await answerIn(sql, b, id, p, pick), false);
  assert.deepEqual((await openRoom(sql, c, id))!.room.next, { id: p, what: "Secret film night", at, my: "no", n: 2 });
  await leaveRoom(sql, b, id);
  assert.deepEqual((await card(a, id, p)).plan!.who, [["anna", "in"], ["cleo", "no"]], "somebody who's left isn't coming");
  assert.equal((await openRoom(sql, a, id))!.room.next!.n, 1);
});
test("nobody outside can see one, answer it, or touch it, and it never turns up at the campfire", async () => {
  const { a, b, id } = await three();
  const p = await made(a, id);
  const d = await person("dora"); await pals(a, d);
  assert.deepEqual(await planIn(sql, d, id, film()), { ok: false, error: "nobody" });
  assert.equal(await answerIn(sql, d, id, p, "in"), false);
  assert.equal(await changePlanIn(sql, d, id, p, null, ear), "nobody");
  const own = await makeRoom(sql, d, { who: ["anna"], name: "Other" }, ear);
  if (own.ok) assert.equal(await answerIn(sql, d, own.id, p, "in"), false, "not by way of a group of their own");
  assert.equal(await answerWith(sql, d, p, "in"), false, "or as a private message");
  assert.equal((await planIn(sql, a, NEWS, film())).ok, false);
  assert.doesNotMatch(JSON.stringify([await listen(sql, b), await fireSearch(sql, b, "film"), await rooms(sql, d), await readNow(sql, d, 0), await bells(sql, d)]), /Secret film/);
  assert.ok((await addTo(sql, a, id, ["dora"], ear)).ok);
  const late = (await openRoom(sql, d, id))!;
  assert.equal(late.room.next, null, "somebody who's come in late doesn't see one from before");
  assert.equal(late.said.some((s) => s.plan), false);
  assert.equal(await answerIn(sql, d, id, p, "in"), false);
});
test("only whoever made it can move it or call it off, and everybody who's coming is told once", async () => {
  const { a, b, c, id } = await three();
  const p = await made(a, id);
  await answerIn(sql, b, id, p, "in"); await answerIn(sql, c, id, p, "no");
  assert.equal(await changePlanIn(sql, b, id, p, film(9 * HOUR), ear), "nobody");
  assert.equal(await changePlanIn(sql, a, id, p, film(-HOUR), ear), "plan");
  assert.equal(await changePlanIn(sql, a, id, p, film(5 * HOUR, { what: "Film, and popcorn" }), ear), "ok");
  assert.deepEqual(heard(), [], "another name's nothing to ring anybody about");
  assert.equal((await card(b, id, p)).body, "Film, and popcorn");
  assert.equal((await card(b, id, p)).plan!.moved, undefined);
  const to = film(9 * HOUR);
  assert.equal(await changePlanIn(sql, a, id, p, to, ear), "ok");
  assert.deepEqual(heard(), ["bert"]);
  const now = await openRoom(sql, b, id);
  assert.deepEqual(now!.said.at(-1)!.did, { k: "moved", at: to.at, say: p });
  assert.deepEqual(now!.said.find((s) => s.id === p)!.plan, { at: to.at, ahead: 15, moved: true, my: "in", who: [["anna", "in"], ["bert", "in"], ["cleo", "no"]] });
  assert.equal(await changePlanIn(sql, a, id, p, null, ear), "ok");
  assert.deepEqual(heard(), ["bert"]);
  assert.equal((await openRoom(sql, b, id))!.room.next, null);
  assert.equal(await answerIn(sql, b, id, p, "no"), false);
  assert.equal(await changePlanIn(sql, a, id, p, null, ear), "nobody", "it's off already");
  await due();
  assert.equal(await remind(sql, ear), 0);
});
test("taken down, it's gone from everywhere, and it can't be put right like something they said", async () => {
  const { a, b, id } = await three();
  const p = await made(a, id);
  await answerIn(sql, b, id, p, "in");
  assert.equal(await amendIn(sql, a, id, p, "Something else"), false);
  assert.deepEqual((await roomSearch(sql, b, id, "film")).map((h) => h.id), [p], "it can be found by what it's called");
  assert.ok(await dropIn(sql, a, p));
  const g = (await openRoom(sql, b, id))!;
  assert.equal(g.room.next, null);
  assert.equal(g.said.find((s) => s.id === p)?.plan, undefined);
  assert.equal(await answerIn(sql, b, id, p, "no"), false);
  await due();
  assert.equal(await remind(sql, ear), 0);
  assert.deepEqual(await bells(sql, b), []);
});
test("the reminder: everybody who's in, once, however many pages ask", async () => {
  const { a, b, c, id } = await three();
  const p = await made(a, id);
  await answerIn(sql, b, id, p, "in"); await answerIn(sql, c, id, p, "maybe");
  assert.equal(await remind(sql, ear), 0, "it's hours off");
  assert.ok(await muteRoom(sql, b, id, true));
  await due();
  const all = await Promise.all([1, 2, 3, 4].map(() => remind(sql, ear)));
  assert.equal(all.reduce((x, y) => x + y), 2);
  assert.deepEqual(heard(), ["anna", "bert"], "they said they'd come, so it's them that asked for it, quiet chat or not");
  assert.equal(await remind(sql, ear), 0);
  const [bell] = await bells(sql, b);
  assert.deepEqual([bell.chat, bell.what, bell.faces.map((f) => f.u)], [`g:${id}`, "Secret film night", ["anna", "bert"]]);
  assert.deepEqual(await bells(sql, c), []);
  assert.deepEqual((await readNow(sql, b, 0)).plans, await bells(sql, b));
  // Moved, so it rings again.
  await changePlanIn(sql, a, id, p, film(9 * HOUR), ear); heard();
  await due(); await remind(sql, ear);
  assert.deepEqual(heard(), ["anna", "bert"]);
});
test("a reminder nobody was about for: a bit late still goes, and hours late doesn't", async () => {
  const { a, id } = await three();
  await made(a, id);
  await sql.query("update squad_plan set ring_at = now() - interval '25 minutes', starts = now() - interval '10 minutes'");
  assert.equal(await remind(sql, ear), 1);
  await made(a, id);
  await sql.query("update squad_plan set ring_at = now() - interval '3 hours', starts = now() - interval '165 minutes' where rung_at is null");
  assert.equal(await remind(sql, ear), 0);
  assert.equal(await answerIn(sql, a, id, (await openRoom(sql, a, id))!.said.at(-1)!.id, "no"), false, "it's over");
});
test("nobody hears about one they can't get to any more", async () => {
  const { a, b, c, id } = await three();
  const p = await made(a, id);
  await answerIn(sql, b, id, p, "in"); await answerIn(sql, c, id, p, "in");
  await saveSettings(sql, b, { pms: false });
  await block(sql, c, "anna");
  await due(); await remind(sql, ear);
  assert.deepEqual(heard(), ["anna"]);
  assert.deepEqual([await bells(sql, await again(b)), await bells(sql, c)], [[], []]);
  assert.equal(await answerIn(sql, await again(b), id, p, "no"), false);
});
test("ten coming up in one chat is plenty, and the soonest is the one at the top", async () => {
  const { a, b, id } = await three();
  const all: number[] = [];
  for (let i = 0; i < MOST_PLANS; i += 1) all.push(await made(i % 2 ? a : b, id, film((20 - i) * HOUR)));
  assert.deepEqual(await planIn(sql, a, id, film()), { ok: false, error: "enough" });
  assert.equal((await openRoom(sql, a, id))!.room.next!.id, all.at(-1));
  await changePlanIn(sql, a, id, all.at(-1)!, null, ear);
  assert.equal((await openRoom(sql, a, id))!.room.next!.id, all.at(-2));
  assert.ok((await planIn(sql, a, id, film())).ok);
});
test("a plan between two friends, from making it to calling it off", async () => {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cleo")];
  assert.deepEqual(await planWith(sql, a, "bert", film(), ear), { ok: false, error: "nobody" });
  await pals(a, b); await pals(a, c); heard();
  assert.deepEqual(await planWith(sql, a, "bert", film(-HOUR), ear), { ok: false, error: "plan" });
  const r = await planWith(sql, a, "bert", film(), ear);
  assert.ok(r.ok); assert.deepEqual(heard(), ["bert"]);
  assert.equal(await unread(sql, b), 1);
  const see = async (me: Account, u: string) => (await thread(sql, me, u))!;
  const t = await see(b, "anna");
  assert.deepEqual([t.letters[0].body, t.letters[0].plan, t.next], ["Secret film night", { at: film().at, ahead: 15, my: null, who: [["anna", "in"]] }, { id: r.id, what: "Secret film night", at: film().at, my: null, n: 1 }]);
  assert.equal(await answerWith(sql, c, r.id, "in"), false);
  assert.ok(await answerWith(sql, b, r.id, "in"));
  assert.deepEqual((await see(a, "bert")).letters[0].plan!.who, [["anna", "in"], ["bert", "in"]]);
  assert.equal(await amendLetter(sql, a, r.id, "Changed"), false);
  assert.equal(await changePlanWith(sql, b, r.id, null, ear), "nobody");
  const to = film(30 * HOUR);
  assert.equal(await changePlanWith(sql, a, r.id, to, ear), "ok");
  assert.deepEqual(heard(), ["bert"]);
  assert.deepEqual((await see(b, "anna")).letters.at(-1)!.extra, { k: "moved", id: r.id, at: to.at });
  await mute(sql, b, "anna", true);
  await due(); assert.equal(await remind(sql, ear), 2); assert.deepEqual(heard(), ["anna", "bert"]);
  assert.equal((await bells(sql, b))[0].chat, "@anna");
  assert.equal((await bells(sql, a))[0].chat, "@bert");
  assert.equal(await changePlanWith(sql, a, r.id, null, ear), "ok");
  assert.deepEqual((await see(b, "anna")).letters.at(-1)!.extra, { k: "moved", id: r.id, off: true });
  assert.ok((await box(sql, b)).chats.length);
  assert.doesNotMatch(JSON.stringify(await box(sql, c)), /Secret film/);
});
test("not friends any more, or taken back: no reminder, and no answering it", async () => {
  const [a, b] = [await person("anna"), await person("bert")];
  await pals(a, b);
  const [x, y] = [await planWith(sql, a, "bert", film(), ear), await planWith(sql, a, "bert", film(7 * HOUR), ear)];
  assert.ok(x.ok && y.ok);
  await answerWith(sql, b, x.id, "in"); await answerWith(sql, b, y.id, "in");
  assert.ok(await takeBack(sql, a, x.id));
  assert.equal((await thread(sql, b, "anna"))!.next!.id, y.id);
  await end(sql, b, "anna"); heard();
  await due(); await remind(sql, ear);
  assert.deepEqual(heard(), []);
  assert.equal(await answerWith(sql, b, y.id, "no"), false);
});
test("when somebody goes for good, what they said to other people's plans goes too, and so do their own", async () => {
  const { a, b, id } = await three();
  const [mine, theirs] = [await made(a, id), await made(b, id)];
  await answerIn(sql, b, id, mine, "in"); await answerIn(sql, a, id, theirs, "in");
  await leaveForGood(sql, b.id);
  assert.equal((await sql.query("select 1 from squad_plan_who where account_id = $1", [b.id])).length, 0);
  assert.deepEqual((await card(a, id, mine)).plan!.who, [["anna", "in"]]);
  await due(); await remind(sql, ear);
  assert.equal(heard().includes("bert"), false);
});
