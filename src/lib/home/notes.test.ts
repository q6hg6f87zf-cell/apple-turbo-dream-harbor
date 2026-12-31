import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, leaveForGood, makeOwner, meet, openSession, saveProfile, saveSettings, whoIs, type Account } from "./accounts.server";
import { ask, block, end, readFriends, unblock, yes } from "./friends.server";
import { ageOn, GIFTS_A_DAY, KEPT_DAYS, ringWords } from "./notes";
import { loadMedia, saveMedia } from "./media.server";
import { amendLetter, box, checkAge, clear, gateOf, hangBack, letterDesk, markOn, mute, nudge, playWith, report, say, setGate, settled, settleDares, takeBack, thread, tidyLetters, unread } from "./notes.server";
import { doIt, keepScore, readPurse } from "./purse.server";
import { homeDay } from "./zone";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try cascade"); });
after(() => pg.close());
const tokens = new Map<string, string>();
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  tokens.set(r.id, token);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  return me();
}
const today = homeDay();

const phone = (a: Account) => sql.query("insert into squad_push (endpoint, account_id, p256dh, auth) values ($1, $2, $3, $4)", [`https://web.push.apple.com/${a.username}`, a.id, "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", "tBHItJI5svbpez7KI4CCXg"]);
const rung: string[] = [];
const ear = (async (u: string) => { rung.push(String(u).split("/").pop()!); return new Response(null, { status: 201 }); }) as unknown as typeof fetch;


const again = async (a: Account) => (await whoIs(sql, tokens.get(a.id)!))!;
const grown = async (...all: Account[]) => { for (const a of all) assert.equal(await checkAge(sql, a, 1990, 6, 15), "in"); };
const pals = async (a: Account, b: Account) => { await ask(sql, a, b.username, ear); await yes(sql, b, a.username, ear); };
const words = async (a: Account, b: Account) => (await thread(sql, a, b.username))!.letters.map((l) => l.body);
async function two() { const [a, b] = [await person("anna"), await person("bert")]; await pals(a, b); await grown(a, b); rung.length = 0; return [a, b] as const; }

test("ages, on the strictest clock there is", () => {
  const now = Date.parse("2026-12-31T06:00:00Z");
  assert.equal(ageOn(2008, 12, 30, now), 18);
  assert.equal(ageOn(2008, 12, 31, now), 17, "not till it's their birthday everywhere");
  for (const [y, m, d] of [[2008, 2, 30], [1899, 1, 1], [2030, 1, 1], ["1990", 1, 1], [1990.5, 1, 1], [null, 1, 1]]) assert.equal(ageOn(y, m, d, now), null);
  assert.equal(ageOn(2004, 2, 29, now), 22);
});
test("the age check keeps whether they passed, and never the date", async () => {
  const a = await person("anna");
  assert.equal(await gateOf(sql, a), "new");
  assert.equal(await checkAge(sql, a, 1990, 13, 1), "date");
  assert.equal(await checkAge(sql, a, 1990, 6, 14), "differs", "it has to be the birthday they gave");
  assert.equal(await checkAge(sql, a, 1990, 6, 15), "in");
  const [row] = await sql.query("select * from squad_account where id = $1", [a.id]);
  assert.doesNotMatch(JSON.stringify(row), /1990/);
});
test("too young is a no, and another year doesn't get round it", async () => {
  const a = await person("anna"), b = await person("bert"); await pals(a, b); await grown(b);
  assert.equal(await checkAge(sql, a, new Date().getUTCFullYear() - 15, 6, 15), "no");
  assert.equal(await checkAge(sql, a, 1990, 6, 15), "no");
  assert.deepEqual(await say(sql, a, "bert", "hi", null, ear), { ok: false, error: "age" });
  assert.equal(await thread(sql, a, "bert"), null);
  assert.deepEqual((await box(sql, a)).chats, []);
  // The friend only sees that messages aren't on. Nothing says why.
  assert.deepEqual([(await box(sql, b)).chats[0].way, await say(sql, b, "anna", "hi", null, ear)], ["wait", { ok: false, error: "wait" }]);
  assert.deepEqual((await letterDesk(sql)).young.map((y) => y.u), ["anna"]);
  assert.ok(await setGate(sql, "anna", false));
  assert.equal(await checkAge(sql, a, 1990, 6, 15), "in");
});
test("the year on their page has to be the year they give", async () => {
  const a = await person("anna");
  await sql.query("update squad_account set profile = jsonb_set(profile, '{birth,year}', '1980') where id = $1", [a.id]);
  assert.equal(await checkAge(sql, await again(a), 1990, 6, 15), "differs");
  assert.equal(await checkAge(sql, await again(a), 1980, 6, 15), "in");
});
test("friends only, both grown, and it stops the moment either of those does", async () => {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cora")];
  await grown(a, b, c);
  assert.deepEqual(await say(sql, a, "bert", "hello", null, ear), { ok: false, error: "nobody" });
  await pals(a, b);
  assert.ok((await say(sql, a, "bert", "hello", null, ear)).ok);
  assert.deepEqual([await words(a, b), await words(b, a)], [["hello"], ["hello"]]);
  assert.equal(await thread(sql, c, "anna"), null);
  assert.doesNotMatch(JSON.stringify([await box(sql, c), await letterDesk(sql)]), /hello/);
  await end(sql, b, "anna");
  assert.deepEqual(await say(sql, a, "bert", "still there?", null, ear), { ok: false, error: "shut" });
  assert.deepEqual([(await thread(sql, a, "bert"))!.way, await words(a, b)], ["shut", ["hello"]], "what was said is still there to read, or report");
  await pals(a, b); await block(sql, b, "anna");
  assert.deepEqual([(await box(sql, a)).chats[0].way, (await box(sql, b)).chats[0].way], ["shut", "barred"]);
  assert.equal((await say(sql, a, "bert", "x", null, ear)).ok, false); assert.equal((await say(sql, b, "anna", "x", null, ear)).ok, false);
  assert.equal(await unread(sql, b), 0);
  await unblock(sql, b, "anna");
  assert.equal((await say(sql, a, "bert", "x", null, ear)).ok, false, "unblocking isn't being friends again");
});
test("messages can be switched off, and it looks the same as never having turned them on", async () => {
  const [a, b] = await two();
  await saveSettings(sql, b, { pms: false });
  assert.deepEqual(await say(sql, a, "bert", "x", null, ear), { ok: false, error: "wait" });
  assert.deepEqual(await say(sql, await again(b), "anna", "x", null, ear), { ok: false, error: "off" });
});
test("the same rules on words as the campfire, and trying again never says it twice", async () => {
  const [a, b] = await two();
  assert.equal((await say(sql, a, "bert", "   ", null, ear)).ok, false);
  assert.equal((await say(sql, a, "bert", "look at www.bad.ru/x", null, ear)).ok, false);
  const [x, y] = await Promise.all([say(sql, a, "bert", "once", "nonce-1234", ear), say(sql, a, "bert", "once", "nonce-1234", ear)]);
  assert.deepEqual(x, y); assert.deepEqual(await words(b, a), ["once"]);
});
test("a phone rings once, never with the words, and not while they're looking", async () => {
  const [a, b] = await two(); await phone(b);
  await say(sql, a, "bert", "one", null, ear); await say(sql, a, "bert", "two", null, ear);
  assert.deepEqual(rung, ["bert"]);
  assert.equal(await unread(sql, b), 2);
  await thread(sql, b, "anna"); assert.equal(await unread(sql, b), 0);
  await say(sql, a, "bert", "three", null, ear); assert.equal(rung.length, 1, "they've got it open");
  await sql.query("update squad_letter_seat set open_at = now() - interval '1 minute', rung_at = now() - interval '5 minutes'");
  await mute(sql, b, "anna", true); await say(sql, a, "bert", "four", null, ear); assert.deepEqual([rung.length, await unread(sql, b)], [1, 0]);
  await mute(sql, b, "anna", false); await say(sql, a, "bert", "five", null, ear); assert.equal(rung.length, 2);
  assert.doesNotMatch(ringWords("Anna", "en", "say"), /one|two/);
});
test("polls only bring what's changed, and going back brings the rest", async () => {
  const [a, b] = await two();
  await sql.query("insert into squad_letter (from_id, to_id, body) select $1, $2, 'm' || g from generate_series(1, 95) g", [a.id, b.id]);
  const t = (await thread(sql, b, "anna"))!; assert.deepEqual([t.letters.length, t.more, t.letters.at(-1)!.body], [40, true, "m95"]);
  const older = (await thread(sql, b, "anna", { before: t.letters[0].id }))!; assert.deepEqual([older.letters.length, older.letters.at(-1)!.body, older.more], [40, "m55", true]);
  assert.equal((await thread(sql, b, "anna", { after: t.rev }))!.letters.length, 0);
  assert.ok(await markOn(sql, b, t.letters[3].id, "heart"));
  const n = (await thread(sql, a, "bert", { after: t.rev }))!; assert.deepEqual(n.letters.map((l) => [l.id, l.theirs, l.mark]), [[t.letters[3].id, "heart", undefined]]);
});
test("read marks and writing only show when both would show theirs", async () => {
  const [a, b] = await two();
  const s = await say(sql, a, "bert", "hey", null, ear); assert.ok(s.ok);
  assert.equal((await thread(sql, a, "bert"))!.read, 0);
  await thread(sql, b, "anna", { writing: true });
  const t = (await thread(sql, a, "bert"))!; assert.deepEqual([t.read, t.writing], [s.id, true]);
  await saveSettings(sql, b, { receipts: false });
  assert.equal((await thread(sql, a, "bert"))!.read, 0);
  await saveSettings(sql, b, { receipts: true }); await saveSettings(sql, a, { receipts: false });
  assert.equal((await thread(sql, await again(a), "bert"))!.read, 0);
});
test("only your own can be taken back, and the words are gone for both", async () => {
  const [a, b] = await two(); const s = await say(sql, a, "bert", "oops", null, ear); assert.ok(s.ok);
  assert.equal(await takeBack(sql, b, s.id), false); assert.ok(await takeBack(sql, a, s.id));
  for (const [x, y] of [[a, b], [b, a]] as const) { const t = (await thread(sql, x, y.username))!; assert.deepEqual([t.letters[0].gone, t.letters[0].body], [true, ""]); assert.equal((await box(sql, x)).chats[0].last!.body, ""); }
  assert.equal(await markOn(sql, b, s.id, "heart"), false);
  await sql.query("update squad_letter set gone_at = now() - interval '40 days'"); await tidyLetters(sql);
  assert.equal((await sql.query<{ body: string }>("select body from squad_letter"))[0].body, "");
});
test("nobody outside can react to it, take it back or read it", async () => {
  const [a] = await two(); const c = await person("cora"); await grown(c); await pals(a, c);
  const s = await say(sql, a, "bert", "secret", null, ear); assert.ok(s.ok);
  assert.equal(await markOn(sql, c, s.id, "heart"), false); assert.equal(await takeBack(sql, c, s.id), false);
  assert.equal(await report(sql, c, "bert", "mean", "", [s.id], ear), "nobody");
  await report(sql, c, "anna", "mean", "", [s.id], ear);
  assert.doesNotMatch(JSON.stringify(await letterDesk(sql)), /secret/);
});
test("clearing empties your side and leaves theirs, till both have", async () => {
  const [a, b] = await two(); await say(sql, a, "bert", "old", null, ear);
  assert.ok(await clear(sql, b, "anna")); assert.deepEqual([await words(b, a), await words(a, b), (await box(sql, b)).chats[0].last], [[], ["old"], null]);
  await sql.query("update squad_letter set at = now() - interval '40 days'");
  await tidyLetters(sql); assert.equal((await words(a, b)).length, 1);
  await clear(sql, a, "bert"); await tidyLetters(sql); assert.equal((await sql.query("select 1 from squad_letter")).length, 0);
  assert.ok(KEPT_DAYS === 30);
});
test("a report carries what was picked and nothing else, taken back or not, and Brent's phone rings", async () => {
  const [a, b] = await two(), brent = await person("brent"); await makeOwner(sql, brent.id); await phone(brent); rung.length = 0;
  const x = await say(sql, b, "anna", "nasty", null, ear), y = await say(sql, b, "anna", "private thing", null, ear); assert.ok(x.ok && y.ok);
  await takeBack(sql, b, x.id);
  assert.equal(await report(sql, a, "bert", "sideways", "", [], ear), "check");
  assert.equal(await report(sql, a, "bert", "young", "sounds like a kid", [x.id], ear), "ok");
  const { told } = await letterDesk(sql);
  assert.deepEqual([told[0].about, told[0].by, told[0].why, told[0].picked.map((p) => [p.by, p.body, p.gone])], ["bert", "anna", "young", [["bert", "nasty", true]]]);
  assert.doesNotMatch(JSON.stringify(told), /private thing/); assert.deepEqual(rung, ["brent"]);
  assert.ok(await setGate(sql, "bert", true));
  assert.deepEqual(await say(sql, b, "anna", "hello?", null, ear), { ok: false, error: "age" });
  assert.equal((await thread(sql, a, "bert"))!.way, "wait");
  assert.ok(await settled(sql, told[0].id)); assert.equal(await setGate(sql, "brent", true), false);
});
test("a gift leaves one pocket and lands in the other, once, and only so many a day", async () => {
  const [a, b] = await two();
  await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb) on conflict (account_id) do update set bag = excluded.bag", [a.id, JSON.stringify({ garden: { own: true, seeds: { rose: 9, moon: 1 }, fruit: { apple: 1 } } })]);
  const seeds = async (x: Account) => (await readPurse(sql, x)).bag.garden.seeds.rose ?? 0;
  const had = await seeds(b);
  assert.ok((await playWith(sql, a, "bert", { k: "gift", what: "seed", id: "rose" }, ear)).ok);
  assert.deepEqual([await seeds(a), await seeds(b) - had], [8, 1]);
  assert.ok((await playWith(sql, a, "bert", { k: "gift", what: "fruit", id: "apple" }, ear)).ok);
  assert.equal((await readPurse(sql, b)).bag.garden.fruit.apple, 1);
  for (const g of [{ what: "fruit", id: "apple" }, { what: "seed", id: "moon" }, { what: "seed", id: "__proto__" }, { what: "dust", id: "9" }]) assert.equal((await playWith(sql, a, "bert", { k: "gift", ...g }, ear)).ok, false, JSON.stringify(g));
  for (let i = 0; i < GIFTS_A_DAY - 2; i += 1) assert.ok((await playWith(sql, a, "bert", { k: "gift", what: "seed", id: "rose" }, ear)).ok);
  assert.deepEqual(await playWith(sql, a, "bert", { k: "gift", what: "seed", id: "rose" }, ear), { ok: false, error: "enough" });
  assert.equal(await seeds(a) + await seeds(b) - had, 9);
  assert.equal((await thread(sql, a, "bert"))!.gifts, 0);
  assert.equal((await readFriends(sql, a, today)).friends[0].days, 1, "a gift counts towards the lantern");
});
test("a dare is only settled by a better score after it", async () => {
  const [a, b] = await two();
  const dare = () => playWith(sql, a, "bert", { k: "dare", game: "hop" }, ear);
  assert.deepEqual(await dare(), { ok: false, error: "unplayed" });
  await keepScore(sql, a.id, "hop", 12);
  assert.ok((await dare()).ok); assert.deepEqual(await dare(), { ok: false, error: "waiting" });
  const won = async () => { const l = (await thread(sql, a, "bert"))!.letters[0].extra!; return l.k === "dare" ? l.won : -1; };
  await settleDares(sql, b.id, "hop", 12); assert.equal(await won(), undefined);
  await settleDares(sql, b.id, "run", 99); assert.equal(await won(), undefined);
  await settleDares(sql, b.id, "hop", 13); await settleDares(sql, b.id, "hop", 20); assert.equal(await won(), 13);
  await keepScore(sql, b.id, "hop", 40); assert.deepEqual(await dare(), { ok: false, error: "beaten" });
});
test("sending Georgie and a nudge", async () => {
  const [a, b] = await two(); await phone(b);
  assert.ok((await playWith(sql, a, "bert", { k: "visit" }, ear)).ok); assert.deepEqual(rung, ["bert"]);
  assert.deepEqual(await playWith(sql, a, "bert", { k: "visit" }, ear), { ok: false, error: "already" });
  assert.deepEqual((await thread(sql, a, "bert"))!.did, ["visit"]);
  const c = await person("cora"); await phone(c); await pals(a, c); rung.length = 0;
  assert.equal(await nudge(sql, a, "cora", ear), "ok"); assert.equal(await nudge(sql, a, "cora", ear), "already"); assert.deepEqual(rung, ["cora"]);
  assert.equal(await nudge(sql, a, "bert", ear), "ready");
});
test("leaving takes every message with it", async () => {
  const [a, b] = await two(); await say(sql, a, "bert", "x", null, ear); await report(sql, a, "bert", "other", "", [], ear); await doIt(sql, b, { do: "visit" });
  await leaveForGood(sql, b.id);
  assert.equal((await sql.query("select 1 from squad_letter union all select 1 from squad_letter_seat union all select 1 from squad_letter_report")).length, 0);
});

test("answering one, and putting one right within the hour", async () => {
  const [a, b] = await two();
  const first = await say(sql, a, "bert", "See you at the fier", null, null, {});
  assert.ok(first.ok);
  const back = await say(sql, b, "anna", "On my way", null, null, { to: first.id });
  assert.ok(back.ok);
  const mine = (await thread(sql, a, "bert"))!.letters, theirs = (await thread(sql, b, "anna"))!.letters;
  assert.deepEqual([mine[1].re?.id, mine[1].re?.mine, mine[1].re?.body, theirs[1].re?.mine], [first.id, true, "See you at the fier", false]);
  assert.equal(await amendLetter(sql, b, first.id, "Mine now"), false, "nobody fixes somebody else's");
  assert.equal(await amendLetter(sql, a, first.id, "https://bad.example.com"), false);
  assert.equal(await amendLetter(sql, a, first.id, "See you at the fire"), true);
  const now = (await thread(sql, b, "anna"))!.letters;
  assert.deepEqual([now[0].body, now[0].edited, now[1].re?.body], ["See you at the fire", true, "See you at the fire"]);
  await sql.query("update squad_letter set at = now() - interval '61 minutes' where id = $1", [first.id]);
  assert.equal(await amendLetter(sql, a, first.id, "Too late"), false);
  // What it first said goes to Brent if it's reported, and isn't kept for ever.
  assert.equal(await report(sql, b, "anna", "mean", "", [first.id], ear), "ok");
  await makeOwner(sql, a.id);
  assert.equal((await letterDesk(sql)).told[0].picked[0].was, "See you at the fier");
  await sql.query("update squad_letter set at = now() - interval '40 days' where id = $1", [first.id]);
  await tidyLetters(sql);
  assert.equal((await sql.query<{ was: string | null }>("select was from squad_letter where id = $1", [first.id]))[0].was, null);
  // One from another conversation can't be quoted into this one.
  const c = await person("cleo"); await pals(a, c); await grown(c);
  const other = await say(sql, a, "cleo", "Just for Cleo", null, null, {});
  assert.ok(other.ok);
  await say(sql, a, "bert", "Hello again", null, null, { to: other.id });
  assert.equal((await thread(sql, b, "anna"))!.letters.at(-1)!.re, undefined);
});
test("a big one: once for whoever it's sent to, and gone again with the reaction", async () => {
  const [a, b] = await two();
  const l = await say(sql, a, "bert", "I hatched it", null, null, {});
  assert.ok(l.ok);
  assert.equal(await markOn(sql, b, l.id, "tada", true), true);
  const seen = (await thread(sql, a, "bert"))!.letters[0];
  assert.equal(seen.theirs, "tada"); assert.ok(seen.boom && Math.abs(seen.boom - Date.now()) < 60_000);
  assert.equal((await thread(sql, b, "anna"))!.letters[0].big, true);
  assert.equal((await thread(sql, b, "anna"))!.letters[0].boom, undefined);
  await markOn(sql, b, l.id, "tada");
  assert.equal((await thread(sql, a, "bert"))!.letters[0].boom, undefined);
  assert.equal(await markOn(sql, b, l.id, "c:ember-fox"), false, "only critters they've met");
});
test("what's behind a private chat: theirs, or both of theirs, and never anybody else's picture", async () => {
  const [a, b] = await two();
  const pine = { k: "pinewood", c: "#112233", c2: "#445566" }, dots = { k: "dots", c: "#000000", c2: "#ffffff" };
  assert.equal(await hangBack(sql, a, "bert", pine, true), "ok");
  assert.equal(await hangBack(sql, a, "bert", dots, true), "ok");
  const t = (await thread(sql, b, "anna"))!;
  assert.deepEqual([t.back, t.own], [dots, null]);
  assert.deepEqual(t.letters.map((l) => l.extra?.k), ["back"], "trying a few is one change");
  assert.equal(await unread(sql, b), 0, "and it isn't a message to be read");
  assert.equal(await takeBack(sql, a, t.letters[0].id), false);
  assert.equal(await hangBack(sql, b, "anna", pine, false), "ok");
  assert.deepEqual([(await thread(sql, b, "anna"))!.own, (await thread(sql, a, "bert"))!.own, (await thread(sql, a, "bert"))!.back], [pine, null, dots]);
  assert.equal(await hangBack(sql, b, "anna", { k: "aurora" }, false), "check", "not without buying it");
  assert.equal(await hangBack(sql, b, "anna", { k: "aurora" }, true), "check");
  const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(60, 7)]).toString("base64");
  const c = await person("cleo");
  const [pic, cleos] = [await saveMedia(sql, a, { data: png, w: 10, h: 10, hush: true }), await saveMedia(sql, c, { data: png, w: 10, h: 10, hush: true })] as string[];
  assert.equal(await hangBack(sql, a, "bert", { k: "photo", photo: cleos }, true), "check");
  assert.equal(await hangBack(sql, a, "bert", { k: "photo", photo: pic }, false), "ok");
  assert.equal(await loadMedia(sql, pic, b.id), null, "one that's only theirs is only theirs");
  assert.equal(await hangBack(sql, a, "bert", { k: "photo", photo: pic }, true), "ok");
  assert.ok(await loadMedia(sql, pic, b.id)); assert.equal(await loadMedia(sql, pic, c.id), null);
  await end(sql, a, "bert");
  assert.equal(await hangBack(sql, a, "bert", null, true), "shut");
  assert.equal(await hangBack(sql, b, "anna", null, false), "ok", "their own side is still theirs");
});
