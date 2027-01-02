import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join as path } from "node:path";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import type { Sql } from "../db";
import { join, leaveForGood, makeOwner, meet, openSession, saveProfile, setBanned, whoIs } from "./accounts.server";
import { COPIES_KEPT, nameFor, readName, stale } from "./copies";
import { copies, copyHealth, goBack, lockUp, lookInside, makeCopy, nightly, openUp } from "./copies.server";
import { forgetAll, readMemory, saveMemory } from "./docs.server";
import { hush, listen, speak } from "./fire.server";
import { loadMedia, saveMedia, tidyStore } from "./media.server";
import { doIt, readPurse } from "./purse.server";
import { brief, dropThread, facts, threads } from "./talk.server";
import { tools } from "./look.server";

const DIR = path(import.meta.dirname, "../../../migrations");
async function fresh() {
  const pg = new PGlite();
  await pg.waitReady;
  for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".sql")).sort((a, b) => a.localeCompare(b))) await pg.exec(await readFile(path(DIR, f), "utf8"));
  return { pg, sql: { query: async (text: string, params: unknown[] = []) => (await pg.query(text, params)).rows } as unknown as Sql };
}
let a: Awaited<ReturnType<typeof fresh>>;
const CODE = "boss-code-123";
/** A bucket that remembers. */
const box = new Map<string, Buffer>();
const r2 = (async (u: string, o: RequestInit = {}) => {
  const url = new URL(u);
  const key = decodeURIComponent(url.pathname.split("/").slice(2).join("/"));
  const m = o.method ?? "GET";
  if (m === "PUT") { box.set(key, Buffer.from(o.body as Uint8Array)); return new Response(null); }
  if (m === "DELETE") { box.delete(key); return new Response(null, { status: 204 }); }
  if (m === "GET" && url.searchParams.has("list-type")) return new Response(`<ListBucketResult>${[...box].filter(([k]) => k.startsWith(url.searchParams.get("prefix")!)).map(([k, v]) => `<Contents><Key>${k}</Key><Size>${v.length}</Size></Contents>`).join("")}</ListBucketResult>`);
  const b = box.get(key);
  return !b ? new Response(null, { status: 404 }) : m === "HEAD" ? new Response(null, { headers: { "content-length": String(b.length) } }) : new Response(new Uint8Array(b));
}) as unknown as typeof fetch;
before(async () => { Object.assign(process.env, { R2_ACCOUNT_ID: "acc", R2_BUCKET: "moon", R2_ACCESS_KEY_ID: "k", R2_SECRET_ACCESS_KEY: "s", SQUAD_OWNER_CODE: CODE }); a = await fresh(); });
after(() => a.pg.close());
async function rider(sql: Sql, username: string, more: object = {}) {
  const made = await join(sql, { email: `${username}@example.com`, username, password: "campfire coffee" });
  assert.ok(typeof made === "object");
  const token = await openSession(sql, made.id);
  const me = async () => (await whoIs(sql, token))!;
  assert.ok((await saveProfile(sql, await me(), { callName: username, adult: true, rules: true, birth: { month: 6, day: 15 }, tiktok: username, country: "CA", region: "Alberta", map: "off", ...more })).ok);
  await meet(sql, await me());
  return { id: made.id, me };
}
const png = (n: number) => Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(n, 7)]);
/** Every row of every table that's in a copy, as text, so two databases can be held side by side. */
const all = async (sql: Sql) => Object.fromEntries(await Promise.all((await sql.query<{ name: string }>("select name from squad_tables() order by 1")).map(async ({ name }) => [name, (await sql.query<{ r: string }>(`select row_to_json(t)::text as r from ${name} t`)).map((x) => x.r).sort()] as const)));

test("the lock: opens with the code, not without it, and not if anything's been touched", async () => {
  const parts = [{ tbl: "squad_say", lines: '{"id":1,"body":"line\\nbreak # and a hash"}\n{"id":2,"body":"é 🌙"}' }, { tbl: "squad_doc", lines: '{"id":9}' }];
  const file = await lockUp(parts, ["squad_say", "squad_doc", "squad_purse"], CODE, new Date("2026-12-29T11:00:00Z"));
  const got = await openUp(file, ` ${CODE} `);
  assert.ok(typeof got === "object");
  assert.deepEqual([got.parts, got.head.at, got.head.tables.length], [parts, "2026-12-29T11:00:00.000Z", 3]);
  assert.equal(await openUp(file, "boss-code-124"), "code");
  assert.doesNotMatch(file.toString("latin1"), /line|break|hash/);
  for (const at of [30, file.length - 40]) { const bent = Buffer.from(file); bent[at] ^= 1; assert.ok(typeof (await openUp(bent, CODE)) === "string", `byte ${at}`); }
  for (const junk of [Buffer.alloc(0), Buffer.from("{}\n"), Buffer.from("hello there"), file.subarray(0, file.length - 30)]) assert.ok(typeof (await openUp(junk, CODE)) === "string");
});

test("names say when and why, and only old ones are thrown away", () => {
  const now = Date.parse("2026-12-29T11:04:09.500Z");
  assert.deepEqual(readName(`copies/${nameFor("night", now)}`, 5), { id: "2026-12-29T11-04-09Z.night.msq", at: "2026-12-29T11:04:09.000Z", kind: "night", bytes: 5 });
  for (const no of ["", "../../x.night.msq", "2026-12-29T11-04-09Z.other.msq", "media/2026-12-29T11-04-09Z.night.msq.exe"]) assert.equal(readName(no), null, no);
  const list = [0, 1, 13, 15, 40].map((d) => readName(nameFor("night", now - d * 864e5))!);
  assert.deepEqual(stale(list, now).map((c) => c.at.slice(0, 10)), ["2026-12-14", "2026-11-19"]);
  assert.equal(stale(list.slice(3), now).length, 0, "the last two stay, however old");
});

test("nothing's left out by accident", async () => {
  const names = (await a.sql.query<{ relname: string }>("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'")).map((r) => r.relname);
  const kept = new Set((await a.sql.query<{ name: string }>("select name from squad_tables()")).map((r) => r.name));
  // Add to this only when it's a pass, a code, something half-sent, or something that fills itself up again.
  assert.deepEqual(names.filter((n) => !kept.has(n)).sort(), ["hollow_command_receipt", "live_ear", "live_face", "live_seen", "squad_back", "squad_code", "squad_here", "squad_oops", "squad_paper_part", "squad_scrap", "squad_session", "squad_try", "tiktok_card", "tyrone_identity_claim"]);
});

test("lose the whole database, and get everybody back", async () => {
  const { sql } = a;
  const ann = await rider(sql, "ann");
  const bob = await rider(sql, "bob");
  await makeOwner(sql, ann.id);
  await sql.query("insert into squad_person (person_key, name, handle) values ('moon_aaaaaaaaaaaaaaaaaa', 'Ann', 'ann'), ('moon_bbbbbbbbbbbbbbbbbb', 'Bob', 'bob')");
  await sql.query("update squad_account set person_key = 'moon_aaaaaaaaaaaaaaaaaa' where id = $1", [ann.id]);
  await sql.query("insert into squad_board (period, period_key, label, generated_at) values ('all', 'all', 'All time', now())");
  await sql.query("insert into squad_board_row (period, person_key, points, lives) values ('all', 'moon_aaaaaaaaaaaaaaaaaa', 2150.5, 3)");
  await doIt(sql, await ann.me(), { do: "daily" });
  await saveMemory(sql, bob.id, "# memory.md\n\n## Between us\n- Has a dog called \"Toast\"\n");
  const pic = (await saveMedia(sql, await bob.me(), { data: png(5000).toString("base64"), w: 40, h: 30 }))!;
  const one = (await speak(sql, await bob.me(), "Evening.\nTwo lines, and a # hash", null, { media: pic }))!;
  await speak(sql, await ann.me(), "Évening 🌙", one.id);
  await sql.query("insert into squad_thread (account_id, title) values ($1, 'About trucks')", [bob.id]);
  await sql.query("insert into squad_turn (thread_id, who, body) select id, 'me', 'What truck should I get?' from squad_thread");
  await sql.query("insert into squad_ring (id, name, mime, side, bytes, sha, open, reach, ready, thumb) values ('r1', 'Harvest', 'image/webp', 512, 3000, $1, 20, 40, true, '\\x0102')", ["a".repeat(64)]);
  await sql.query("insert into squad_ring_part (ring_id, n, body) values ('r1', 0, decode($1, 'base64'))", [png(3000).toString("base64")]);

  assert.equal(await tidyStore(sql, 40, r2, 0), 1, "the picture moves out");
  const c = await makeCopy(sql, "night", r2);
  assert.ok(typeof c === "object" && c.bytes === box.get(`copies/${c.id}`)!.length);
  assert.ok(box.has("copy-files/rings/r1/0"));
  const was = await all(sql);

  // A new, empty database. All that's left of the old one is what's in the bucket.
  const b = await fresh();
  const boss = await rider(b.sql, "newbrent");
  await makeOwner(b.sql, boss.id);
  const look = await lookInside(b.sql, c.id, CODE, r2);
  assert.ok(typeof look === "object");
  assert.deepEqual([look.people, look.said, look.joined], [2, 2, ["newbrent"]]);
  assert.equal(await lookInside(b.sql, c.id, "nope", r2), "code");
  const back = await goBack(b.sql, c.id, CODE, r2);
  assert.ok(typeof back === "object", String(back));
  assert.equal(back.people, 2);
  const now = await all(b.sql);
  for (const t of Object.keys(was)) assert.deepEqual(now[t], was[t], t);
  assert.ok(now.squad_turn.length === 1 && now.squad_board_row.length === 1 && now.squad_ring_part.length === 1);
  // They can log in with the password they had, their picture opens, and new things get new numbers.
  assert.deepEqual((await loadMedia(b.sql, pic, bob.id, false, r2))!.body, png(5000));
  const again = await openSession(b.sql, bob.id);
  const me = (await whoIs(b.sql, again))!;
  assert.equal((await readMemory(b.sql, me.id)).includes("Toast"), true);
  assert.ok((await speak(b.sql, me, "Still here.", null))!.id > one.id + 1);
  await b.pg.close();
});

test("going back: things are as they were, and what people took away stays away", async () => {
  const { sql } = a;
  const [cat, dan, eve] = [await rider(sql, "cat"), await rider(sql, "dan"), await rider(sql, "eve")];
  await sql.query("update squad_account set is_owner = true where id = $1", [cat.id]);
  const rude = (await speak(sql, await dan.me(), "Something rude", null))!;
  await speak(sql, await eve.me(), "I'm answering Dan", rude.id);
  const eves = (await saveMedia(sql, await eve.me(), { data: png(900).toString("base64") }))!;
  await tidyStore(sql, 40, r2, 0);
  await saveMemory(sql, dan.id, "# memory.md\n\n## Between us\n- Owes Eve twenty bucks\n");
  await sql.query("insert into squad_thread (id, account_id, title) values ($1, $2, 'Secret plan'), ($3, $2, 'Recipes')", [randomUUID(), dan.id, randomUUID()]);
  await doIt(sql, await dan.me(), { do: "daily" });
  const dust = (await readPurse(sql, await dan.me())).bag.dust;
  const c = await makeCopy(sql, "night", r2);
  assert.ok(typeof c === "object");

  // A day goes by.
  await sql.query("update squad_purse set bag = jsonb_set(bag, '{dust}', '0') where account_id = $1", [dan.id]); // Something broke.
  await hush(sql, await cat.me(), rude.id);
  await forgetAll(sql, dan.id);
  const plan = (await threads(sql, dan.id)).find((t) => t.title === "Secret plan")!;
  await dropThread(sql, dan.id, plan.id, r2);
  await leaveForGood(sql, eve.id);
  const fay = await rider(sql, "fay");
  assert.equal((await sql.query("update squad_account set username = 'eve' where id = $1 returning id", [fay.id])).length, 1, "and somebody took her name");
  await setBanned(sql, "bob", true);
  await speak(sql, await cat.me(), "This one's after", null);
  const token = await openSession(sql, dan.id);

  assert.equal(await goBack(sql, c.id, "wrong", r2), "code");
  assert.equal((await readPurse(sql, await dan.me())).bag.dust, 0, "a wrong code changes nothing");
  const back = await goBack(sql, c.id, CODE, r2);
  assert.ok(typeof back === "object", String(back));
  assert.equal((await readPurse(sql, await dan.me())).bag.dust, dust, "his dust is back");
  assert.ok(await whoIs(sql, token), "and he's still signed in");
  assert.deepEqual((await sql.query<{ u: string }>("select username as u from squad_account where username in ('eve', 'fay')")).length, 0, "she closed her account, and he'd only just joined");
  const said = (await listen(sql, await cat.me())).said;
  assert.ok(!JSON.stringify(said).includes("rude") && !JSON.stringify(said).includes("answering Dan") && !JSON.stringify(said).includes("after"));
  assert.ok(!(await readMemory(sql, dan.id)).includes("twenty"));
  assert.deepEqual((await threads(sql, dan.id)).map((t) => t.title), ["Recipes"]);
  assert.equal((await sql.query<{ banned: boolean }>("select banned from squad_account where username = 'bob'"))[0].banned, true);
  assert.equal((await sql.query("select 1 from squad_back")).length, 0);
  // Her picture's gone from the bucket the next time it's tidied, not in two weeks.
  await tidyStore(sql, 5, r2);
  assert.ok(!box.has(`media/${eves}`));

  // Changed his mind. The copy it took first puts it all back.
  const undo = await goBack(sql, back.before.id, CODE, r2, Date.now() + 5000);
  assert.ok(typeof undo === "object", String(undo));
  assert.deepEqual((await sql.query<{ u: string }>("select username as u from squad_account where username = 'eve'")).length, 1);
  assert.ok(JSON.stringify((await listen(sql, await cat.me())).said).includes("This one's after"));
});

test("a copy from before a column or a table was added still goes back, and a bad one changes nothing", async () => {
  const { sql } = a;
  const file = await openUp(box.get(`copies/${(await copies(sql, r2)).copies[0].id}`)!, CODE);
  assert.ok(typeof file === "object");
  // As if it was made before `settings` and the wall were thought of.
  const old = file.parts.filter((p) => p.tbl !== "squad_wall").map((p) => (p.tbl === "squad_account" ? { ...p, lines: p.lines.split("\n").map((l) => { const { settings: _, ...r } = JSON.parse(l) as Record<string, unknown>; return JSON.stringify(r); }).join("\n") } : p));
  const dan = (await sql.query<{ id: string }>("select id from squad_account where username = 'dan'"))[0].id;
  await sql.query("insert into squad_wall (account_id, doc) values ($1, '{}')", [dan]);
  const id = nameFor("phone", Date.now() + 60_000);
  box.set(`copies/${id}`, await lockUp(old, file.head.tables.filter((t) => t !== "squad_wall"), CODE));
  assert.ok(typeof (await goBack(sql, id, CODE, r2, Date.now() + 70_000)) === "object");
  assert.equal((await sql.query("select 1 from squad_wall where account_id = $1", [dan])).length, 1, "what the copy never knew about is left alone");
  const was = await all(sql);
  const bad = nameFor("phone", Date.now() + 90_000);
  box.set(`copies/${bad}`, await lockUp(old.map((p) => (p.tbl === "squad_purse" ? { ...p, lines: p.lines.replace(/"rev":\d+/, '"rev":"many"') } : p)), file.head.tables, CODE));
  assert.equal(await goBack(sql, bad, CODE, r2, Date.now() + 95_000), "busy");
  assert.deepEqual(await all(sql), was, "half way through isn't a thing");
  assert.equal(await goBack(sql, nameFor("night", 5), CODE, r2), "gone");
});

test("every night: once, after four, tried again if it fails, and old ones go", async () => {
  const { sql } = a;
  const at = Date.parse("2027-01-15T12:00:00Z"); // Five in the morning where Brent is.
  box.set(`copies/${nameFor("night", at - 30 * 864e5)}`, Buffer.from("old"));
  assert.equal(await nightly(sql, r2, at - 3 * 3600_000), null, "too early");
  const broken = (async () => new Response(null, { status: 500 })) as unknown as typeof fetch;
  assert.equal(await nightly(sql, broken, at), null);
  assert.match((await copyHealth(sql, r2, at)).note, /didn't work|kept/);
  assert.equal(await nightly(sql, r2, at + 60_000), null, "gives it twenty minutes");
  const both = await Promise.all([nightly(sql, r2, at + 1_300_000), nightly(sql, r2, at + 1_300_000)]);
  assert.equal(both.filter(Boolean).length, 1, "one of them gets the job");
  assert.equal(await nightly(sql, r2, at + 4 * 3600_000), null, "done for today");
  assert.ok(![...box.keys()].some((k) => k.includes(new Date(at - 30 * 864e5).toISOString().slice(0, 10))));
  assert.deepEqual([(await copyHealth(sql, r2, at + 5 * 3600_000)).state, (await copies(sql, r2)).state], ["good", "on"]);
  assert.ok(COPIES_KEPT === 14);
});

test("a region somebody hides is never mentioned to Tyrone at the campfire, or looked up from there", async () => {
  const { sql } = a;
  const shy = await rider(sql, "shy", { region: "Saskatchewan", city: "Moose Jaw", show: [] });
  const open = await rider(sql, "open", { region: "Nova Scotia", show: ["region"] });
  const at = await brief(sql, await shy.me(), "What's the weather like?", "fire");
  assert.doesNotMatch(at, /Saskatchewan|Moose Jaw/);
  assert.match(at, /shy \(@shy\), from Canada\./);
  assert.match(await facts(sql, await open.me(), "hi"), /from Nova Scotia, Canada\./);
  const alone = await brief(sql, await shy.me(), "What's the weather like?", "chat");
  assert.match(alone, /from Saskatchewan, Canada \(they keep which part of the country to themselves/);
  const look = { web: true, x: false, asked: true, out: false };
  assert.doesNotMatch(JSON.stringify(tools(await shy.me(), { ...look, fire: true })), /Saskatchewan/);
  assert.match(JSON.stringify(tools(await shy.me(), look)), /Saskatchewan/);
  assert.match(JSON.stringify(tools(await open.me(), { ...look, fire: true })), /Nova Scotia/);
});
