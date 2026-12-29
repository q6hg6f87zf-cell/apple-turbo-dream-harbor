import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, leaveForGood, meet, openSession, saveProfile, setBanned, visit, whoIs, type Account } from "./accounts.server";
import { readPurse } from "./purse.server";
import { isRomp, knock, ROMP_DUST } from "./romp";
import { atTheDoor, company, companyBrief, ringBell, romp } from "./romp.server";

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
const D = "2026-12-29";
const dust = async (a: Account) => (await readPurse(sql, a)).bag.dust;

test("whoever gets a visitor finds out, sees him in their own playground, and is only told once", async () => {
  const [brent, sarah] = [await person("brent"), await person("sarah")];
  assert.deepEqual(await atTheDoor(sql, sarah, D), []);
  assert.equal(await visit(sql, brent, "sarah", D), "ok");
  assert.deepEqual((await atTheDoor(sql, sarah, D)).map((x) => x.u), ["brent"]);
  // Brent looking doesn't use up Sarah's surprise, and she isn't there yet.
  const his = (await company(sql, brent, "sarah", D))!;
  assert.deepEqual([his.callers.map((c) => c.u), his.host, his.last], [["brent"], false, null]);
  assert.equal((await atTheDoor(sql, sarah, D)).length, 1);
  const hers = (await company(sql, sarah, "", D))!;
  assert.deepEqual([hers.callers[0].u, hers.callers[0].here, hers.host], ["brent", true, true]);
  assert.deepEqual(await atTheDoor(sql, sarah, D), []);
  assert.equal((await company(sql, brent, "sarah", D))!.host, true, "now he can tell she's there");
  assert.deepEqual((await company(sql, sarah, "", "2026-12-30"))!.callers, [], "he's gone home by the next day");
  assert.equal(await company(sql, brent, "nobody", D), null);
});
test("either one can start something, both see the same one, and nobody else can", async () => {
  const [brent, sarah, moose] = [await person("brent"), await person("sarah"), await person("moose")];
  await visit(sql, brent, "sarah", D);
  const a = (await romp(sql, brent, "sarah", "", "race", D))!;
  assert.deepEqual([a.last.kind, a.last.u, a.last.by], ["race", "brent", "brent"]);
  const seen = (await company(sql, sarah, "", D))!.last!;
  assert.equal(seen.id, a.last.id, "the same number, so the same winner");
  assert.ok(seen.ago < 60_000);
  const b = (await romp(sql, sarah, "", "brent", "fire", D))!;
  assert.equal((await company(sql, brent, "sarah", D))!.last!.id, b.last.id);
  assert.equal(await romp(sql, moose, "sarah", "brent", "five", D), null);
  assert.equal(await romp(sql, moose, "sarah", "", "five", D), null, "his Georgie isn't there");
  assert.equal(await romp(sql, brent, "sarah", "", "five", "2026-12-30"), null, "the visit's over");
  assert.ok(!isRomp("fight") && isRomp("five"));
});
test("the first thing they do each day pays them both, once, however fast they tap", async () => {
  const [brent, sarah] = [await person("brent"), await person("sarah")];
  await visit(sql, brent, "sarah", D);
  const [x, y] = [await dust(brent), await dust(sarah)];
  const all = await Promise.all([romp(sql, brent, "sarah", "", "five", D), romp(sql, sarah, "", "brent", "dance", D), romp(sql, brent, "sarah", "", "catch", D)]);
  assert.deepEqual(all.map((r) => r!.dust).sort((p, q) => q - p), [ROMP_DUST, 0, 0]);
  assert.deepEqual([await dust(brent), await dust(sarah)], [x + ROMP_DUST, y + ROMP_DUST]);
  assert.ok((await company(sql, sarah, "", D))!.callers[0].paid);
  // The days add up whichever way round the visit goes.
  await visit(sql, sarah, "brent", "2026-12-30");
  await romp(sql, sarah, "brent", "", "race", "2026-12-30");
  assert.equal((await company(sql, brent, "", "2026-12-30"))!.callers[0].days, 2);
  assert.match(await companyBrief(sql, brent, "2026-12-30"), /over at theirs today: sarah's Georgie.*Plays most with: sarah's \(2 days\)/);
});
test("anybody who's banned or gone isn't there any more", async () => {
  const [brent, sarah] = [await person("brent"), await person("sarah")];
  await visit(sql, brent, "sarah", D);
  await romp(sql, brent, "sarah", "", "five", D);
  await setBanned(sql, "brent", true);
  assert.deepEqual((await company(sql, sarah, "", D))!.callers, []);
  assert.equal(await romp(sql, sarah, "", "brent", "five", D), null);
  assert.equal(await companyBrief(sql, sarah, D), "");
  await setBanned(sql, "brent", false);
  await leaveForGood(sql, brent.id);
  assert.deepEqual((await company(sql, sarah, "", D))!.callers, []);
  assert.equal((await sql.query("select 1 from squad_romp")).length, 0);
});
test("the alert's in their language, and only goes to phones that asked", async () => {
  const [brent] = [await person("brent"), await person("sarah")];
  assert.equal(await ringBell(sql, brent, "sarah"), 0);
  assert.equal(await ringBell(sql, brent, "nobody"), 0);
  assert.match(knock("Brent", "en"), /^Brent's Georgie/);
  assert.match(knock("Brent", "es"), /^El Georgie de Brent/);
  assert.match(knock("Brent", "fr"), /^Le Georgie de Brent/);
});
