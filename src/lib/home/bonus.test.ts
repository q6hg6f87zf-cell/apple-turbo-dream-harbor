import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, leaveForGood, makeOwner, meet, openSession, saveProfile, saveSettings, setBanned, whoIs, type Account } from "./accounts.server";
import { START_BAG } from "./bag";
import { bonusWords, MOST_BONUS, readHanding, WHYS, type Handing } from "./bonus";
import { allMine, dustDesk, giftBrief, handOut, opened, ring, unopened } from "./bonus.server";
import { doIt, readPurse } from "./purse.server";
import { savePush } from "./push.server";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try, squad_setting, squad_live cascade"); });
after(() => pg.close());
async function person(username: string, more: object = {}): Promise<() => Promise<Account>> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r, JSON.stringify(r));
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off", ...more })).ok);
  await meet(sql, await me());
  return me;
}
const B = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const hand = (more: Partial<Handing> = {}): Handing => ({ batch: B(1), who: ["sarah"], dust: 100, eggs: 0, why: "Just because", ...more });
const dust = async (a: Account) => (await readPurse(sql, a)).bag.dust;

test("what the desk sends is checked: 1 to 200, a reason, and somebody to give it to", () => {
  const good = { batch: B(1), who: ["sarah", "sarah", "big_moose", "NOT ok", 7], dust: 200, why: "  Won the   game  " };
  assert.deepEqual(readHanding(good), { batch: B(1), who: ["sarah", "big_moose"], dust: 200, eggs: 0, why: "Won the game" });
  for (const d of [0, -5, 201, 1e9, 1.5, "50", null, NaN]) assert.equal(readHanding({ ...good, dust: d }), "dust", String(d));
  assert.deepEqual([4, 1].map((eggs) => (readHanding({ ...good, dust: 0, eggs }) as Handing).eggs), [4, 1]);
  for (const eggs of [5, -1, 1.5, "2", null]) assert.equal(readHanding({ ...good, eggs }), "dust", String(eggs));
  for (const w of ["", "   ", undefined, 7]) assert.equal(readHanding({ ...good, why: w }), "why");
  assert.equal(readHanding({ ...good, who: [] }), "who");
  assert.equal(readHanding({ ...good, batch: "x" }), "who");
  assert.equal(readHanding(null), "dust");
  assert.equal((readHanding({ ...good, why: "x".repeat(900) }) as Handing).why.length, 120);
  assert.equal(MOST_BONUS, 200);
});
test("everybody picked gets it once, whether or not they've ever opened their purse", async () => {
  const [sarah, moose, jess] = [await person("sarah"), await person("big_moose"), await person("jess")];
  await doIt(sql, await moose(), { do: "daily" });
  const had = await dust(await moose());
  const got = await handOut(sql, hand({ who: ["sarah", "big_moose", "nobody_here"] }));
  assert.deepEqual(got.map((g) => g.username).sort(), ["big_moose", "sarah"]);
  assert.equal(await dust(await sarah()), START_BAG.dust + 100);
  assert.equal((await readPurse(sql, await sarah())).bag.eggs, START_BAG.eggs, "and the rest of a new purse is still there");
  assert.equal(await dust(await moose()), had + 100);
  assert.equal(await dust(await jess()), START_BAG.dust);
  // The same tap again, because the signal dropped. Even with somebody added, only the new one's paid.
  assert.equal((await handOut(sql, hand({ who: ["sarah", "big_moose"] }))).length, 0);
  assert.deepEqual((await handOut(sql, hand({ who: ["sarah", "jess"] }))).map((g) => g.username), ["jess"]);
  assert.equal(await dust(await sarah()), START_BAG.dust + 100);
  // A new one's a new one.
  assert.equal((await handOut(sql, hand({ batch: B(2), dust: 1 }))).length, 1);
  assert.equal(await dust(await sarah()), START_BAG.dust + 101);
});
test("eggs land in the nest, with dust or on their own, once", async () => {
  const [sarah, moose] = [await person("sarah"), await person("big_moose")];
  await doIt(sql, await moose(), { do: "daily" });
  const had = (await readPurse(sql, await moose())).bag;
  const h = hand({ who: ["sarah", "big_moose"], dust: 0, eggs: 4 });
  assert.equal((await handOut(sql, h)).length, 2);
  assert.equal((await handOut(sql, h)).length, 0);
  assert.equal((await readPurse(sql, await sarah())).bag.eggs, START_BAG.eggs + 4);
  const now = (await readPurse(sql, await moose())).bag;
  assert.deepEqual([now.eggs, now.dust, now.day], [had.eggs + 4, had.dust, had.day]);
  assert.deepEqual((await unopened(sql, await sarah())).map((b) => [b.dust, b.eggs]), [[0, 4]]);
  assert.match(await giftBrief(sql, await sarah()), /4 eggs on/);
  assert.equal((await dustDesk(sql, await moose())).given[0].eggs, 4);
  await assert.rejects(handOut(sql, { ...h, batch: B(5), eggs: 5 }));
  await assert.rejects(handOut(sql, { ...h, batch: B(6), eggs: 0 }));
});
test("ten at once all land, and nothing they're doing at the same moment is lost", async () => {
  const sarah = await person("sarah");
  await Promise.all([...Array.from({ length: 10 }, (_, i) => handOut(sql, hand({ batch: B(i + 10), dust: 10 }))), doIt(sql, await sarah(), { do: "daily" })]);
  const { bag } = await readPurse(sql, await sarah());
  assert.ok(bag.day, "the daily was picked up");
  assert.ok(bag.dust > START_BAG.dust + 100, String(bag.dust));
});
test("somebody who's been removed, or never finished joining, doesn't get any", async () => {
  await person("sarah");
  assert.ok(await setBanned(sql, "sarah", true));
  await join(sql, { email: "gate@example.com", username: "still_there", password: "campfire coffee" });
  assert.equal((await handOut(sql, hand({ who: ["sarah", "still_there"] }))).length, 0);
});
test("it waits for them, they open their own and nobody else's, and he can see who said thanks", async () => {
  const [sarah, moose] = [await person("sarah"), await person("big_moose")];
  await handOut(sql, hand({ who: ["sarah", "big_moose"], why: "Won the scavenger hunt" }));
  await handOut(sql, hand({ batch: B(2), dust: 25 }));
  const mine = await unopened(sql, await sarah());
  assert.deepEqual(mine.map((b) => [b.dust, b.why]), [[100, "Won the scavenger hunt"], [25, "Just because"]]);
  await opened(sql, await moose(), mine[0].id, true);
  assert.equal((await unopened(sql, await sarah())).length, 2, "somebody else can't open it");
  assert.match(await giftBrief(sql, await sarah()), /25 Moon Dust on \d{4}-\d\d-\d\d, for "Just because" \(they haven't opened it yet/);
  await opened(sql, await sarah(), mine[0].id, true);
  await opened(sql, await sarah(), mine[1].id, false);
  assert.equal((await unopened(sql, await sarah())).length, 0);
  assert.equal((await allMine(sql, await sarah())).length, 2);
  await makeOwner(sql, (await moose()).id);
  const desk = await dustDesk(sql, await moose());
  assert.deepEqual(desk.given.map((g) => [g.batch, g.dust, g.n, g.seen, g.thanked]), [[B(2), 25, 1, 1, 0], [B(1), 100, 2, 1, 1]]);
  assert.deepEqual(desk.given[1].people.map((p) => p.u).sort(), ["big_moose", "sarah"]);
  assert.equal(desk.month, 225);
  const s = desk.friends.find((f) => f.u === "sarah")!;
  assert.deepEqual([s.dust, s.me, s.came], [START_BAG.dust + 125, false, false]);
  assert.equal(desk.friends.find((f) => f.u === "big_moose")!.me, true);
  await leaveForGood(sql, (await sarah()).id);
  assert.equal((await dustDesk(sql, await moose())).given[1]?.n, undefined, "and it goes when they do");
  assert.equal((await dustDesk(sql, await moose())).given[0].n, 1);
});
test("he can pick everybody who was at the last LIVE", async () => {
  const sarah = await person("sarah");
  await person("big_moose");
  const key = `moon_${"a".repeat(18)}`;
  await pg.query("insert into squad_person (person_key, name) values ($1, 'Sarah')", [key]).catch(() => pg.query("insert into squad_person (person_key) values ($1)", [key]));
  await pg.query("update squad_account set person_key = $1 where username = 'sarah'", [key]);
  await pg.exec("insert into squad_live (session_id, is_live, started_at, observed_at) values ('old-one', false, now() - interval '2 days', now()), ('last-one', false, now() - interval '3 hours', now())");
  await pg.query("insert into live_visit (session_id, person_key) values ('last-one', $1)", [key]);
  const { friends } = await dustDesk(sql, await sarah());
  assert.deepEqual(friends.filter((f) => f.came).map((f) => f.u), ["sarah"]);
});
test("phones that asked for alerts hear about it in their own language", async () => {
  const [sarah] = [await person("sarah"), await person("big_moose")];
  await saveSettings(sql, await sarah(), { lang: "fr" });
  const { generateKeyPairSync, randomBytes } = await import("node:crypto");
  const k = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
  const p256dh = Buffer.concat([Buffer.from([4]), Buffer.from(k.x!, "base64url"), Buffer.from(k.y!, "base64url")]).toString("base64url");
  await savePush(sql, (await sarah()).id, { endpoint: "https://web.push.apple.com/abc", p256dh, auth: randomBytes(16).toString("base64url") });
  const got = await handOut(sql, hand({ who: ["sarah", "big_moose"] }));
  assert.equal(got.find((g) => g.username === "sarah")!.lang, "fr");
  const sent: string[] = [];
  assert.equal(await ring(sql, got, hand(), (async (u: string) => { sent.push(String(u)); return new Response("", { status: 201 }); }) as unknown as typeof fetch), 1);
  assert.deepEqual(sent, ["https://web.push.apple.com/abc"]);
  assert.equal(await ring(sql, got, hand(), (async () => { throw new Error("no signal"); }) as unknown as typeof fetch), 0, "a phone that doesn't answer isn't a problem");
  assert.match(bonusWords(100, 1, "Just because", "fr"), /100 poussières de lune et un œuf\. Juste comme ça/);
  assert.equal(bonusWords(50, 0, "You made my night", "es"), "Brent te dio 50 de polvo lunar. You made my night");
  assert.ok(WHYS.every((w) => w.length === 3 && w.every(Boolean)));
});
