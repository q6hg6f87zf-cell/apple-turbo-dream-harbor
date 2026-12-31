import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { giveFive, join, leaveForGood, leaveNote, makeOwner, meet, openSession, readHome, readPage, saveProfile, saveSettings, setBanned, visit, whoIs, type Account } from "./accounts.server";
import { beat, send, whosAbout } from "./dash.server";
import { ASKS_A_DAY, LAMPS, lampFor, nextLamp } from "./friends";
import { ask, block, end, friendBrief, friendNews, no, pull, readFriends, toldNews, unblock, yes } from "./friends.server";
import { callOver } from "./calls.server";
import { splashFor } from "./purse.server";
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
async function person(username: string): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  return me();
}
const today = homeDay();
const tie = async (a: Account, b: Account) => (await readPage(sql, a, b.username))!.tie;
const phone = (a: Account) => sql.query("insert into squad_push (endpoint, account_id, p256dh, auth) values ($1, $2, $3, $4)", [`https://web.push.apple.com/${a.username}`, a.id, "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", "tBHItJI5svbpez7KI4CCXg"]);
const rung: string[] = [];
const ear = (async (u: string) => { rung.push(String(u).split("/").pop()!); return new Response(null, { status: 201 }); }) as unknown as typeof fetch;

test("it takes both of them, and both sides see it", async () => {
  const [brent, kat] = [await person("brent"), await person("kat")];
  await phone(kat); await phone(brent); rung.length = 0;
  assert.equal(await tie(brent, kat), "none");
  assert.equal(await ask(sql, brent, "kat", ear), "ok");
  assert.deepEqual([await tie(brent, kat), await tie(kat, brent)], ["asked", "asking"]);
  assert.deepEqual(rung, ["kat"]);
  assert.equal((await readFriends(sql, brent, today)).friends.length, 0, "asking isn't being");
  assert.equal((await friendNews(sql, kat)).asks, 1);
  assert.equal(await yes(sql, brent, "kat", ear), "nobody", "nobody says yes for somebody else");
  assert.equal(await yes(sql, kat, "brent", ear), "ok");
  assert.deepEqual([await tie(brent, kat), await tie(kat, brent)], ["friends", "friends"]);
  assert.deepEqual(rung, ["kat", "brent"]);
  assert.deepEqual((await friendNews(sql, brent)).lit.map((x) => x.u), ["kat"]);
  assert.deepEqual((await friendNews(sql, kat)), { asks: 0, lit: [] });
  await toldNews(sql, brent);
  assert.deepEqual((await friendNews(sql, brent)).lit, []);
  assert.equal(await ask(sql, brent, "kat", ear), "friends");
  assert.match(await friendBrief(sql, brent, today), /1 in all. kat \(0 days/);
});
test("asking somebody who's already asked you is a yes, even at the same moment", async () => {
  const [a, b] = [await person("anna"), await person("bert")];
  assert.equal(await ask(sql, a, "bert"), "ok");
  assert.equal(await ask(sql, b, "anna"), "friends");
  assert.equal(await tie(a, b), "friends");
  assert.equal((await sql.query("select 1 from squad_friend")).length, 1);
});
test("a no is quiet, and asking again goes nowhere", async () => {
  const [a, b] = [await person("anna"), await person("bert")];
  await phone(b); rung.length = 0;
  await ask(sql, a, "bert", ear);
  assert.ok(await no(sql, b, "anna"));
  assert.deepEqual([await tie(a, b), await tie(b, a)], ["asked", "none"], "it still looks like it's waiting");
  assert.equal((await readFriends(sql, a, today)).sent.length, 1);
  // Taking it back and trying again doesn't get round it, and doesn't ring.
  assert.ok(await pull(sql, a, "bert"));
  assert.equal(await tie(a, b), "none");
  assert.equal(await ask(sql, a, "bert", ear), "ok");
  assert.equal((await friendNews(sql, b)).asks, 0);
  assert.deepEqual(rung, ["bert"]);
  // The one who said no can change their mind.
  assert.equal(await ask(sql, b, "anna"), "friends");
});
test("taking a request back takes it off their page, and asking over and over only rings once", async () => {
  const [a, b] = [await person("anna"), await person("bert")];
  await phone(b); rung.length = 0;
  for (let i = 0; i < 4; i += 1) { await ask(sql, a, "bert", ear); await pull(sql, a, "bert"); }
  assert.equal((await friendNews(sql, b)).asks, 0);
  assert.equal(await yes(sql, b, "anna"), "nobody", "nothing left to say yes to");
  assert.deepEqual(rung, ["bert"]);
});
test("only so many a day, and nobody who's not taking any", async () => {
  const a = await person("anna"), b = await person("bert");
  await saveSettings(sql, b, { asks: false });
  assert.equal(await ask(sql, a, "bert"), "closed");
  assert.equal(await tie(a, b), "closed");
  assert.equal(await ask(sql, a, "anna"), "nobody");
  assert.equal(await ask(sql, a, "ghost"), "nobody");
  await sql.query("update squad_try set n = $1", [ASKS_A_DAY]);
  await person("cora");
  // They can still be asked by somebody they've turned to first.
  assert.equal(await ask(sql, b, "anna"), "ok");
  assert.equal(await ask(sql, a, "bert"), "friends");
});
test("the daily limit", async () => {
  const a = await person("anna");
  for (let i = 0; i <= ASKS_A_DAY; i += 1) await person(`p${i}x`);
  const said = []; for (let i = 0; i <= ASKS_A_DAY; i += 1) said.push(await ask(sql, a, `p${i}x`));
  assert.deepEqual([said.filter((x) => x === "ok").length, said.at(-1)], [ASKS_A_DAY, "slow down"]);
});
test("a block works both ways, everywhere, and is never announced", async () => {
  const [a, b] = [await person("anna"), await person("bert")];
  await phone(a); await phone(b);
  await ask(sql, a, "bert"); await yes(sql, b, "anna"); await visit(sql, b, "anna", today);
  assert.equal(await block(sql, a, "bert"), "ok");
  assert.deepEqual([await tie(a, b), await tie(b, a)], ["blocked", "none"]);
  assert.deepEqual([(await readFriends(sql, a, today)).friends.length, (await readFriends(sql, b, today)).friends.length, (await readFriends(sql, b, today)).blocked.length], [0, 0, 0]);
  assert.equal((await readPage(sql, a, "anna"))!.guests.length, 0, "his Georgie's gone home");
  for (const [x, y] of [[a, "bert"], [b, "anna"]] as const) {
    assert.equal(await visit(sql, x, y, today), "nobody");
    assert.equal(await giveFive(sql, x, y), false);
    assert.equal(await leaveNote(sql, x, y, "hi"), false);
    assert.equal((await splashFor(sql, x, y)).ok, false);
    assert.deepEqual(await callOver(sql, x, `@${y} hello`, ear), []);
  }
  // From his side it looks like any other time he's asked.
  assert.equal(await ask(sql, b, "anna"), "ok");
  assert.equal(await tie(b, a), "asked");
  assert.deepEqual([await friendNews(sql, a), (await readFriends(sql, a, today)).asks], [{ asks: 0, lit: [] }, []]);
  assert.equal(await ask(sql, a, "bert"), "blocked");
  assert.equal(await yes(sql, a, "bert"), "nobody");
  // And his Georgie can't run over to her phone.
  await beat(sql, a, true); await beat(sql, b, true);
  assert.deepEqual([(await whosAbout(sql, a)).length, (await whosAbout(sql, b)).length, (await beat(sql, b, true)).about], [0, 0, 0]);
  assert.equal((await send(sql, b, "anna", 1, 0.5)).ok, false);
  const home = await readHome(sql, a); assert.deepEqual(home.state === "in" && home.shut, ["bert"]);
  const his = await readHome(sql, b); assert.deepEqual(his.state === "in" && his.shut, []);
  assert.ok(await unblock(sql, a, "bert"));
  assert.equal((await whosAbout(sql, a)).length, 1);
  assert.equal(await visit(sql, b, "anna", "2030-01-01"), "ok");
});
test("Brent can't be blocked, and nobody can block themselves", async () => {
  const [a, b] = [await person("anna"), await person("brent")];
  await makeOwner(sql, b.id);
  assert.equal(await block(sql, a, "brent"), "owner");
  assert.equal(await block(sql, a, "anna"), "nobody");
  assert.equal(await block(sql, a, "tyrone"), "nobody");
});
test("the lantern warms up by the day, whoever did it, and never goes out", async () => {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cora")];
  await ask(sql, a, "bert"); await yes(sql, b, "anna");
  for (const d of ["2026-10-01", "2026-10-02", "2026-11-20"]) await visit(sql, a, "bert", d);
  await visit(sql, b, "anna", "2026-10-02"); await visit(sql, a, "cora", "2026-10-05");
  let f = (await readFriends(sql, a, "2026-11-20")).friends[0];
  assert.deepEqual([f.days, f.today, f.over], [3, true, "there"]);
  assert.deepEqual([(await readFriends(sql, b, "2026-11-21")).friends[0].days, (await readFriends(sql, b, "2026-11-21")).friends[0].today], [3, false]);
  await giveFive(sql, c, "anna");
  f = (await readFriends(sql, a, today)).friends[0];
  assert.equal(f.days, 3, "somebody else's days don't count");
  assert.deepEqual([lampFor(0).id, lampFor(4).id, lampFor(5).id, lampFor(400).id, nextLamp(5)!.id, nextLamp(100)], ["tin", "tin", "copper", "moon", "silver", null]);
  assert.ok(LAMPS.every((l, i) => !i || l.days > LAMPS[i - 1].days));
});
test("who's on is only shown if they let it be", async () => {
  const a = await person("anna"); const b = await person("bert");
  await ask(sql, a, "bert"); await yes(sql, b, "anna");
  assert.equal((await readFriends(sql, a, today)).friends[0].on, false);
  await beat(sql, b, false);
  assert.equal((await readFriends(sql, a, today)).friends[0].on, true);
  await saveSettings(sql, b, { glow: false });
  assert.equal((await readFriends(sql, a, today)).friends[0].on, false);
});
test("unfriending is quiet, somebody banned drops off, and leaving takes it all away", async () => {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cora")];
  await ask(sql, a, "bert"); await yes(sql, b, "anna"); await ask(sql, a, "cora"); await yes(sql, c, "anna");
  assert.ok(await end(sql, b, "anna"));
  assert.deepEqual([await tie(a, b), await friendNews(sql, a).then((n) => n.lit.map((x) => x.u))], ["none", ["cora"]]);
  await setBanned(sql, "cora", true);
  assert.equal((await readFriends(sql, a, today)).friends.length, 0);
  await setBanned(sql, "cora", false);
  await block(sql, a, "bert");
  await leaveForGood(sql, a.id);
  assert.equal((await sql.query("select 1 from squad_friend union all select 1 from squad_block")).length, 0);
});
test("nobody else can see who's friends with who", async () => {
  const [a, b, c] = [await person("anna"), await person("bert"), await person("cora")];
  await ask(sql, a, "bert"); await yes(sql, b, "anna"); await block(sql, a, "cora");
  const seen = JSON.stringify([await readPage(sql, c, "anna"), await readPage(sql, c, "bert"), await readFriends(sql, c, today), await friendNews(sql, c)]);
  assert.doesNotMatch(seen, /friends":\[\{|"tie":"blocked"|blocked":\[\{|lit":\[\{/);
});
