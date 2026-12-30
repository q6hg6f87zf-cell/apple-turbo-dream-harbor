import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, makeOwner, meet, openSession, saveProfile, saveSettings, setBanned, setHidden, whoIs, type Account } from "./accounts.server";
import { clock, DASH_DUST, homeBy, LEAD, MOST_HOPS, pace, reaches, runCall, share, STAY } from "./dash";
import { beat, caughtHim, doDeed, passOn, send, sendHome, startRace, stopRace, whosAbout } from "./dash.server";
import { doIt, readPurse } from "./purse.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try cascade"); });
after(() => pg.close());
async function person(username: string, awake = true): Promise<Account> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  const a = await me();
  if (awake) assert.ok((await doIt(sql, a, { do: "pour", n: 6 })).ok);
  return me();
}
const dust = async (a: Account) => (await readPurse(sql, a)).bag.dust;
const later = (secs: number) => sql.query("update squad_dash set sent_at = sent_at - make_interval(secs => $1::int), came_at = came_at - make_interval(secs => $1::int), went_at = went_at - make_interval(secs => $1::int)", [secs]);

test("he turns up on a friend's phone, and she's the only one he can be with", async () => {
  const [brent, sarah, mike] = [await person("brent"), await person("sarah"), await person("mike")];
  for (const a of [brent, sarah, mike]) await beat(sql, a, true);
  assert.deepEqual((await whosAbout(sql, brent)).map((w) => w.u).sort(), ["mike", "sarah"]);
  const went = await send(sql, brent, "sarah", -1, 0.6);
  assert.ok(went.ok && went.out?.how === "going" && went.out.at.u === "sarah");
  // There's one of him. He can't be sent twice, and nobody else can get to her while she's got him.
  assert.deepEqual(await send(sql, brent, "mike", 1, 0.5), { ok: false, error: "out" });
  assert.deepEqual(await send(sql, mike, "sarah", 1, 0.5), { ok: false, error: "busy" });
  const hers = await beat(sql, sarah, true);
  assert.equal(hers.guest?.who.u, "brent");
  assert.deepEqual([hers.guest?.side, Math.round((hers.guest?.high ?? 0) * 10)], [-1, 6]);
  assert.ok(hers.guest!.leaves - hers.guest!.came >= STAY - 5 && Math.abs(hers.guest!.came - hers.t) < 3000);
  assert.equal((await beat(sql, brent, true)).out?.how, "there");
  assert.equal((await beat(sql, mike, true)).guest, null);
  // Nobody can keep him.
  await later(31);
  assert.equal((await beat(sql, sarah, true)).guest, null);
  const back = (await beat(sql, brent, true)).out!;
  assert.deepEqual([back.how, back.been], ["done", ["sarah"]]);
  assert.ok((await send(sql, brent, "mike", 1, 0.5)).ok);
});
test("if nobody's there to see him, he comes home and it doesn't count", async () => {
  const [brent, sarah] = [await person("brent"), await person("sarah")];
  await beat(sql, sarah, true);
  assert.ok((await send(sql, brent, "sarah", 1, 0.5)).ok);
  // She's in an app. He doesn't turn up behind her back.
  assert.equal((await beat(sql, sarah, false)).guest, null);
  await later(36);
  assert.equal((await beat(sql, brent, true)).out?.how, "missed");
  assert.deepEqual(await send(sql, brent, "sarah", 1, 0.5), { ok: false, error: "nobody" });
});
test("only people who are here, and who'd like the company", async () => {
  const [brent, sarah, mike, jo, kay] = [await person("brent"), await person("sarah"), await person("mike"), await person("jo_1"), await person("kay")];
  for (const a of [brent, sarah, mike, jo, kay]) await beat(sql, a, true);
  await saveSettings(sql, sarah, { drops: false });
  await setHidden(sql, mike, true);
  await setBanned(sql, "jo_1", true);
  assert.deepEqual((await whosAbout(sql, brent)).map((w) => w.u), ["kay"]);
  assert.equal((await beat(sql, brent, true)).about, 1);
  for (const u of ["sarah", "mike", "jo_1", "brent", "nobody_here"]) assert.deepEqual(await send(sql, brent, u, 1, 0.5), { ok: false, error: "nobody" }, u);
  await sql.query("update squad_here set at = now() - interval '2 minutes'");
  assert.deepEqual(await whosAbout(sql, brent), []);
});
test("he has to be awake, and at home, to go", async () => {
  const [brent, sarah] = [await person("brent", false), await person("sarah")];
  await beat(sql, sarah, true);
  assert.deepEqual(await send(sql, brent, "sarah", 1, 0.5), { ok: false, error: "asleep" });
  assert.ok((await doIt(sql, brent, { do: "pour", n: 3 })).ok);
  assert.ok((await doIt(sql, brent, { do: "trip", to: "pines", pal: "", h: 1, pack: "satchel" })).ok);
  assert.deepEqual(await send(sql, brent, "sarah", 1, 0.5), { ok: false, error: "out" });
});
test("she can flick him on to somebody else, and his own person sees where he's got to", async () => {
  const people = [];
  for (const u of ["brent", "sarah", "mike", "kay", "lou", "ana", "bea", "cal"]) people.push(await person(u));
  for (const a of people) await beat(sql, a, true);
  const [brent, sarah, mike] = people;
  await send(sql, brent, "sarah", 1, 0.5);
  const g = (await beat(sql, sarah, true)).guest!;
  assert.deepEqual(await passOn(sql, sarah, g.id, "brent", 1, 0.5), { ok: false, error: "nobody" }, "not back to his own phone: that's home");
  assert.deepEqual(await passOn(sql, mike, g.id, "kay", 1, 0.5), { ok: false, error: "nobody" }, "he isn't Mike's to send");
  assert.ok((await passOn(sql, sarah, g.id, "mike", 1, 0.4)).ok);
  assert.equal((await beat(sql, sarah, true)).guest, null);
  const his = (await beat(sql, mike, true)).guest!;
  assert.deepEqual([his.who.u, his.by, his.hop], ["brent", "sarah", 2]);
  const out = (await beat(sql, brent, true)).out!;
  assert.deepEqual([out.at.u, out.how, out.been], ["mike", "there", ["sarah", "mike"]]);
  // Round and round, but not for ever.
  let [at, id] = [mike, his.id];
  for (let hop = 3; hop <= MOST_HOPS; hop += 1) { const next = people[hop]; assert.ok((await passOn(sql, at, id, next.username, 1, 0.5)).ok, String(hop)); at = next; id = (await beat(sql, at, true)).guest!.id; }
  assert.deepEqual(await passOn(sql, at, id, "sarah", 1, 0.5), { ok: false, error: "enough" });
  assert.equal(await sendHome(sql, brent, id), true, "his own person can always call him in");
  assert.equal((await beat(sql, brent, true)).out?.how, "done");
  assert.equal(await sendHome(sql, brent, id), false);
});
test("the first thing they do pays them both, once a day, and never more than a few a day", async () => {
  const [brent, sarah] = [await person("brent"), await person("sarah")];
  const was = [await dust(brent), await dust(sarah)];
  for (let i = 0; i < 2; i += 1) {
    await beat(sql, sarah, true);
    await send(sql, brent, "sarah", 1, 0.5);
    const g = (await beat(sql, sarah, true)).guest!;
    assert.equal(await doDeed(sql, brent, g.id, "five"), null, "he's on her phone, so it's hers to do");
    const paid = await Promise.all([doDeed(sql, sarah, g.id, "five"), doDeed(sql, sarah, g.id, "speck"), doDeed(sql, sarah, g.id, "dance")]);
    assert.equal(paid.reduce((t, p) => t + (p?.dust ?? 0), 0), i ? 0 : DASH_DUST);
    assert.equal((await beat(sql, brent, true)).out?.did.length, 3);
    await later(31);
  }
  assert.deepEqual([await dust(brent), await dust(sarah)], [was[0] + DASH_DUST, was[1] + DASH_DUST]);
});

test("the pace suits the crowd", () => {
  for (const n of [1, 2, 7, 30, 61, 100, 400]) {
    const { step, lanes } = pace(n);
    assert.ok(step >= 2800 && step <= 5200);
    const long = homeBy(0, n, step, lanes) / 1000;
    assert.ok(long < 195, `${n} people take ${long}s`);
    let last = 0;
    for (let i = 1; i <= n; i += 1) { const at = reaches(0, i, step, lanes); assert.ok(at >= last && at >= LEAD); last = at; }
    assert.ok(homeBy(0, n, step, lanes) > last + step);
  }
  assert.deepEqual([pace(10).lanes, pace(60).lanes, pace(61).lanes], [1, 1, 2]);
  assert.deepEqual([share(10, 10), share(10, 5), share(3, 3), share(0, 0)], [{ each: 12, extra: 3, egg: true }, { each: 8, extra: 3, egg: false }, { each: 12, extra: 3, egg: false }, { each: 0, extra: 0, egg: false }]);
  for (const l of ["en", "es", "fr"]) assert.ok(runCall(l, 60).length > 40 && runCall(l, 120).includes("2"));
});
test("every phone's on the same clock", () => {
  const c = clock();
  c.heard(1_000_500, 900_000, 900_200); // 200 ms there and back.
  assert.equal(Math.round(c.now(900_100)), 1_000_500);
  c.heard(1_009_000, 900_000, 908_000); // Terribly slow, so it's not to be trusted.
  assert.equal(Math.round(c.now(900_100)), 1_000_500);
  assert.equal(Math.round(c.here(1_000_500)), 900_100);
});
test("the big run: everybody once, all agreed on when, and home to Brent", async () => {
  const people: Account[] = [];
  for (let i = 0; i < 9; i += 1) people.push(await person(`p_${i}`));
  const [boss, ...rest] = people;
  await makeOwner(sql, boss.id);
  const brent = (await whoIs(sql, await openSession(sql, boss.id)))!;
  const id = (await startRace(sql, brent, 60))!;
  assert.equal(await startRace(sql, brent, 60), null, "one at a time");
  assert.equal((await beat(sql, brent, true)).race?.me, null, "it's his, so he isn't in the line");
  for (const a of rest.slice(0, 6)) assert.equal((await beat(sql, a, true)).race?.how, "gather");
  assert.equal((await beat(sql, rest[6], false)).race?.me, null, "in an app, so not in yet");
  await saveSettings(sql, rest[7], { drops: false });
  const no = (await whoIs(sql, await openSession(sql, rest[7].id)))!;
  assert.equal((await beat(sql, no, true)).race?.me, null, "and somebody who'd rather not isn't asked");
  // One of them's shut the page before it starts.
  await sql.query("update squad_here set at = now() - interval '1 minute' where account_id = $1", [rest[5].id]);
  await sql.query("update squad_race set starts_at = now() - interval '1 second'");
  // Everybody asks in the same breath. The line's only ever worked out once.
  const all = await Promise.all(rest.slice(0, 5).map((a) => beat(sql, a, true)));
  const at = all.map((b) => b.race!.me!);
  assert.deepEqual(at.map((m) => m.spot).sort(), [1, 2, 3, 4, 5]);
  assert.ok(new Set(all.map((b) => b.race!.starts)).size === 1 && new Set(all.map((b) => b.race!.ends)).size === 1);
  const { starts, step } = all[0].race!;
  for (const m of at) assert.ok(Math.abs(m.at - reaches(starts, m.spot, step, 1)) < 5, String(m.spot));
  // Somebody turns up late, and gets the end of the line.
  const late = (await beat(sql, rest[6], true)).race!;
  assert.equal(late.me?.spot, 6);
  assert.ok(late.me!.at >= Math.max(...at.map((m) => m.at)) + step - 5 && late.ends > late.me!.at + step);
  // Too early, then just right, then only once.
  assert.equal(await caughtHim(sql, rest[0], id), false);
  await sql.query("update squad_racer set at = now() - interval '1 second'");
  for (const a of rest.slice(0, 5)) assert.equal(await caughtHim(sql, a, id), true, a.username);
  assert.equal(await caughtHim(sql, rest[0], id), false);
  assert.equal(await caughtHim(sql, no, id), false);
  const was = await Promise.all(rest.map(dust));
  await sql.query("update squad_race set ends_at = now() - interval '1 second'");
  const ends = await Promise.all(rest.slice(0, 7).map((a) => beat(sql, a, true)));
  assert.deepEqual(ends.map((b) => b.race?.how), Array(7).fill("done"));
  const s = share(6, 5);
  const got = (await Promise.all(rest.map(dust))).map((d, i) => d - was[i]);
  assert.deepEqual(got, [...Array<number>(5).fill(s.each + s.extra), 0, s.each, 0], "paid the same, once, with a bit more for catching him");
  assert.equal((await beat(sql, rest[0], true)).race?.me?.dust, s.each + s.extra);
  // Another one, and this time everybody gets him.
  const eggs = async (a: Account) => (await readPurse(sql, a)).bag.eggs;
  const had = await eggs(rest[1]);
  await sql.query("update squad_race set ends_at = now() - interval '2 minutes'");
  const two = (await startRace(sql, brent, 60))!;
  for (const a of rest.slice(0, 5)) await beat(sql, a, true);
  await sql.query("update squad_race set starts_at = now() - interval '1 second' where id = $1", [two]);
  await beat(sql, rest[0], true);
  await sql.query("update squad_racer set at = now() where race_id = $1", [two]);
  for (const a of rest.slice(0, 5)) await caughtHim(sql, a, two);
  await sql.query("update squad_race set ends_at = now() - interval '1 second' where id = $1", [two]);
  assert.equal((await beat(sql, rest[1], true)).race?.egg, true);
  assert.equal(await eggs(rest[1]), had + 1);
});
test("nobody on the site is no trouble, and Brent can call it off", async () => {
  const brent = await person("brent");
  const id = await startRace(sql, brent, 60);
  await sql.query("update squad_race set starts_at = now() - interval '1 second'");
  const r = (await beat(sql, brent, true)).race!;
  assert.deepEqual([r.id, r.how, r.n], [id, "on", 0]);
  assert.equal(await stopRace(sql), true);
  assert.equal((await beat(sql, brent, true)).race, null);
  assert.ok(await startRace(sql, brent, 60));
});
