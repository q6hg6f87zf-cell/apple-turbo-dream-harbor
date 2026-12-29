import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, makeOwner, meet, openSession, saveProfile, saveSettings, whoIs, type Account } from "./accounts.server";
import { callOver } from "./calls.server";
import { atsIn, callWords, DOORS, doorAt, doorsIn, offers, peopleIn } from "./doors";
import { savePush } from "./push.server";
import { TAKEN } from "./shape";

const pg = new PGlite();
const sql = { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql;
const ROOT = path(import.meta.dirname, "../../..");
before(async () => {
  await pg.waitReady;
  for (const f of (await readdir(path(ROOT, "migrations"))).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(ROOT, "migrations", f), "utf8"));
});
beforeEach(async () => { await pg.exec("truncate squad_account, squad_try, squad_setting cascade"); });
after(() => pg.close());

test("every app has a way in, except the two you're already talking to", async () => {
  const list = /export const APPS = \{([\s\S]*?)\} as const/.exec(await readFile(path(ROOT, "src/app/content.tsx"), "utf8"))![1];
  const ALL = [...list.matchAll(/(\w+): "/g)].map((m) => m[1]);
  assert.ok(ALL.length > 15);
  assert.deepEqual(ALL.filter((a) => !DOORS.some((d) => d.id === a)).sort(), ["fire", "tyrone"]);
  const names = DOORS.flatMap((d) => d.names);
  assert.equal(new Set(names).size, names.length, "one name, one app");
  for (const d of DOORS) { assert.ok(ALL.includes(d.id), d.id); assert.ok(d.names.every((n) => /^[a-z0-9_]{3,20}$/.test(n)), d.id); for (const n of d.names) assert.ok(TAKEN.includes(n), `nobody can sign up as ${n}`); }
  assert.ok(existsSync(path(ROOT, "public/icons/draws.webp")));
});
test("what a message points at", () => {
  assert.deepEqual(doorsIn("We're going to @draws now, then @Store. Did I say @draws?").map((d) => d.id), ["draws", "store"]);
  assert.deepEqual(doorsIn("(@sorteos) y luego la @tienda").map((d) => d.id), ["draws", "store"]);
  assert.deepEqual(doorsIn("write to me@draws.com or @drawsy or drop@live"), []);
  assert.equal(doorsIn("@live @store @garden @arcade @world").length, 3);
  assert.deepEqual(peopleIn("@kat_y come look, @Tyrone and @everybody, it's @draws time with @big_moose."), ["kat_y", "big_moose"]);
  assert.deepEqual(atsIn("@Kat_Y @kat_y"), ["kat_y"]);
  assert.equal(doorAt("@Garden")!.id, "garden");
  assert.equal(offers("")[0].id, "draws");
  assert.deepEqual(offers("dr").map((d) => d.id), ["draws"]);
  assert.equal(offers("st")[0].names[0].slice(0, 2), "st");
  assert.deepEqual(offers("zzz"), []);
});
async function person(username: string): Promise<() => Promise<Account>> {
  const r = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok("id" in r);
  const token = await openSession(sql, r.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off" })).ok);
  await meet(sql, await me());
  const { generateKeyPairSync, randomBytes } = await import("node:crypto");
  const k = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).publicKey.export({ format: "jwk" });
  await savePush(sql, r.id, { endpoint: `https://web.push.apple.com/${username}`, p256dh: Buffer.concat([Buffer.from([4]), Buffer.from(k.x!, "base64url"), Buffer.from(k.y!, "base64url")]).toString("base64url"), auth: randomBytes(16).toString("base64url") });
  return me;
}
test("somebody who's called over hears about it, unless they're sat there. Only Brent can ring everybody", async () => {
  const [kat, moose, jess] = [await person("kat_y"), await person("big_moose"), await person("jess")];
  const rang: string[] = [];
  const send = (async (u: string) => { rang.push(String(u).split("/").at(-1)!); return new Response("", { status: 201 }); }) as unknown as typeof fetch;
  assert.deepEqual(await callOver(sql, await moose(), "@kat_y @big_moose @nobody_here come see @draws", send), ["kat_y"]);
  assert.deepEqual(rang, ["kat_y"]);
  assert.deepEqual(await callOver(sql, await moose(), "@everybody look", send), [], "only words, from anybody else");
  await makeOwner(sql, (await moose()).id);
  await pg.query("update squad_account set fire_at = now() where username = 'jess'");
  assert.deepEqual(await callOver(sql, await moose(), "we're going to @draws, @everybody", send), ["kat_y"], "Jess can already see it");
  await saveSettings(sql, await kat(), { lang: "es" });
  assert.deepEqual(callWords("Brent", "come  to\n@draws", "es", true), { title: "Brent llama a todo el mundo a la fogata", body: "come to @draws" });
  assert.equal([...callWords("Brent", "x".repeat(400), "en", false).body].length, 140);
  void jess;
});
