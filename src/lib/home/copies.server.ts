import { createCipheriv, createDecipheriv, randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import type { Sql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { setting } from "./accounts.server";
import { nameFor, readName, stale, type Copies, type Copy, type Inside, type Kind, type Night } from "./copies";
import { tidyStore } from "./media.server";
import { tell } from "./push.server";
import { bucket, fetchFrom, link, listIn, putIn, scrap, there, type Bucket } from "./video.server";
import { homeZone } from "./zone";

/**
 * A copy of everything, every night, kept outside the database, and the way to go back to one.
 *
 * Each is one file: a line anybody can read (when it was made), then the lot, zipped and locked with Brent's owner code. So a file
 * on its own tells nobody anything, and it takes both his account and his code to put one back. Pictures and other big files live in
 * the same bucket already, so a copy only points at them. The database does the reading and the putting back (0041_copies.sql).
 */
const WHERE = "copies/";
const RINGS = "copy-files/rings/";
const NIGHT = "copy-night";
const [zip, unzip] = [promisify(gzip), promisify(gunzip)];
type Part = { tbl: string; lines: string };
type Head = { v: 1; at: string; site: string; tables: string[]; salt: string; iv: string };

// ---- the file ----
const keyFor = (code: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(code.trim(), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));
export async function lockUp(parts: Part[], tables: string[], code: string, at = new Date()): Promise<Buffer> {
  const [salt, iv] = [randomBytes(16), randomBytes(12)];
  const head: Head = { v: 1, at: at.toISOString(), site: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 12), tables, salt: salt.toString("base64url"), iv: iv.toString("base64url") };
  const top = Buffer.from(`${JSON.stringify(head)}\n`);
  const c = createCipheriv("aes-256-gcm", await keyFor(code, salt), iv);
  // The line on top is covered by the lock too, so nobody can change the date on one.
  c.setAAD(top);
  // JSON never has a line break or starts a line with "#", so a line that does is the name of a table.
  const body = await zip(Buffer.concat(parts.flatMap((p) => [Buffer.from(`#${p.tbl}\n`), Buffer.from(p.lines), Buffer.from("\n")])), { level: 5 });
  return Buffer.concat([top, c.update(body), c.final(), c.getAuthTag()]);
}
/** "code" when it was locked with a different one, "file" when it isn't a copy at all or some of it's missing. */
export async function openUp(file: Buffer, code: string): Promise<{ head: Head; parts: Part[] } | "code" | "file"> {
  const cut = file.indexOf(10);
  let head: Head;
  try {
    head = JSON.parse(file.subarray(0, Math.max(0, cut)).toString("utf8")) as Head;
    if (cut < 0 || cut > 20_000 || head.v !== 1 || !Array.isArray(head.tables) || file.length < cut + 40) return "file";
  } catch { return "file"; }
  let whole: Buffer;
  try {
    const d = createDecipheriv("aes-256-gcm", await keyFor(code, Buffer.from(head.salt, "base64url")), Buffer.from(head.iv, "base64url"));
    d.setAAD(file.subarray(0, cut + 1));
    d.setAuthTag(file.subarray(file.length - 16));
    whole = Buffer.concat([d.update(file.subarray(cut + 1, file.length - 16)), d.final()]);
  } catch { return "code"; }
  const parts: Part[] = [];
  const all = await unzip(whole);
  for (let at = 0; at < all.length; ) {
    const name = all.indexOf(10, at);
    let end = all.indexOf("\n#", name);
    if (end < 0) end = all.length - 1;
    parts.push({ tbl: all.toString("utf8", at + 1, name), lines: all.toString("utf8", name + 1, end) });
    at = end + 1;
  }
  return { head, parts };
}

// ---- making one ----
const code = () => env("SQUAD_OWNER_CODE");
const tablesOf = async (sql: Sql) => (await sql.query<{ name: string }>("select name from squad_tables() order by name")).map((t) => t.name);
/** The rings Brent's uploaded are big and never change, so each piece is put beside the copies once and left there. */
async function keepRings(sql: Sql, b: Bucket, send: typeof fetch) {
  const have = new Set((await listIn(b, RINGS, send))?.map((x) => x.path) ?? []);
  for (const p of await sql.query<{ ring_id: string; n: number }>("select ring_id, n from squad_ring_part where octet_length(body) > 0")) {
    const path = `${RINGS}${p.ring_id}/${p.n}`;
    if (have.has(path)) continue;
    const r = (await sql.query<{ b: string }>("select encode(body, 'base64') as b from squad_ring_part where ring_id = $1 and n = $2", [p.ring_id, p.n]))[0];
    if (r) await putIn(b, path, Buffer.from(r.b, "base64"), "application/octet-stream", send);
  }
}
export async function makeCopy(sql: Sql, kind: Kind, send: typeof fetch = fetch, now = Date.now()): Promise<Copy | string> {
  const [b, c] = [bucket(), code()];
  if (!b) return "There's nowhere to keep it. The four R2 settings aren't in Vercel.";
  if (!c) return "There's nothing to lock it with. SQUAD_OWNER_CODE isn't in Vercel.";
  // Every picture that's still in the database moves out first, so a copy stays small however many there are. Any that won't go come along.
  for (const by = Date.now() + 60_000; Date.now() < by && (await tidyStore(sql, 20, send, 0)) >= 20; );
  await keepRings(sql, b, send);
  const tables = await tablesOf(sql);
  const file = await lockUp(await sql.query<Part>("select tbl, lines from squad_copy()"), tables, c, new Date(now));
  const id = nameFor(kind, now);
  // Asked how much of it arrived, because a copy that's half there is worse than none.
  if ((await putIn(b, WHERE + id, file, "application/octet-stream", send, 200_000)) !== file.length) return "Cloudflare didn't take the whole of it.";
  return readName(id, file.length)!;
}
export async function copies(sql: Sql, send: typeof fetch = fetch): Promise<Copies> {
  const b = bucket();
  const night = await setting<Night>(sql, NIGHT);
  if (!b || !code()) return { state: b ? "nocode" : "nobucket", copies: [], night };
  const all = await listIn(b, WHERE, send);
  return { state: all ? "on" : "away", copies: (all ?? []).flatMap((x) => readName(x.path, x.bytes) ?? []).sort((x, y) => y.at.localeCompare(x.at)), night };
}
const dayAt = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: homeZone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
/**
 * Tonight's, if it's due. Every open page asks now and then, and one of them gets the job: the first after four in the morning where
 * Brent is. If nobody turns up there's nothing new to copy. Three goes, then he's told.
 */
export async function nightly(sql: Sql, send: typeof fetch = fetch, now = Date.now()): Promise<Copy | null> {
  if (!bucket() || !code() || dayAt(now - 4 * 3600_000) !== dayAt(now)) return null;
  const day = dayAt(now);
  const mine = (await sql.query<{ value: Night }>(
    `insert into squad_setting (name, value) values ('${NIGHT}', $1::jsonb) on conflict (name) do update
       set value = jsonb_build_object('day', $2::text, 'at', $3::bigint, 'ok', false, 'said', '', 'tries', case when squad_setting.value ->> 'day' = $2 then (squad_setting.value ->> 'tries')::int + 1 else 1 end), updated_at = now()
     where squad_setting.value ->> 'day' <> $2 or (squad_setting.value ->> 'ok' = 'false' and (squad_setting.value ->> 'tries')::int < 3 and (squad_setting.value ->> 'at')::bigint < $3::bigint - 1200000) returning value`,
    [JSON.stringify({ day, at: now, ok: false, said: "", tries: 1 } satisfies Night), day, now]))[0]?.value;
  if (!mine) return null;
  const end = (ok: boolean, said: string) => sql.query(`update squad_setting set value = value || $1::jsonb, updated_at = now() where name = '${NIGHT}'`, [JSON.stringify({ ok, said: said.slice(0, 300) })]);
  try {
    const made = await makeCopy(sql, "night", send, now);
    if (typeof made === "string") throw new Error(made);
    await end(true, "");
    const b = bucket()!;
    for (const old of stale((await copies(sql, send)).copies, now)) await scrap(b, WHERE + old.id, send);
    return made;
  } catch (e) {
    const said = e instanceof Error ? e.message : "It failed.";
    console.error("[copy]", said);
    await end(false, said).catch(() => undefined);
    if (mine.tries >= 3) for (const o of await sql.query<{ id: string }>("select id from squad_account where is_owner")) await tell(sql, o.id, { title: "Moon Squad", body: "Last night's copy of the site didn't work. Have a look on your desk.", url: "/#you" }, send).catch(() => 0);
    return null;
  }
}

// ---- going back ----
const good = (id: unknown) => (typeof id === "string" && readName(id)?.id === id ? id : null);
/** A link for his phone to save one with, good for ten minutes. */
export function saveLink(id: unknown): string | null {
  const [b, name] = [bucket(), good(id)];
  return b && name ? link(b, "GET", WHERE + name, 600, new Date(), { "response-content-disposition": `attachment; filename="moon-squad-${name}"` }) : null;
}
/** Somewhere to send one from his phone. */
export function bringLink(now = Date.now()): { put: string; id: string } | null {
  const b = bucket();
  const id = nameFor("phone", now);
  return b ? { put: link(b, "PUT", WHERE + id, 1800), id } : null;
}
async function fetchCopy(id: unknown, said: string, send: typeof fetch) {
  const [b, name] = [bucket(), good(id)];
  const file = b && name ? await fetchFrom(b, WHERE + name, send, 120_000) : null;
  return file ? openUp(file, said) : ("gone" as const);
}
type Trouble = "code" | "file" | "gone" | "copy" | "busy";
const linesOf = (parts: Part[], tbl: string) => parts.filter((p) => p.tbl === tbl).flatMap((p) => p.lines.split("\n")).map((l) => JSON.parse(l) as Record<string, unknown>);
/** Opens one without touching anything, and works out what going back to it would undo. */
export async function lookInside(sql: Sql, id: unknown, said: string, send: typeof fetch = fetch): Promise<Inside | Trouble> {
  const c = await fetchCopy(id, said, send);
  if (typeof c === "string") return c;
  const people = linesOf(c.parts, "squad_account");
  const had = people.map((p) => String(p.id));
  const talk = c.parts.filter((p) => p.tbl === "squad_say").reduce((n, p) => n + p.lines.split("\n").length, 0);
  const [joined, since] = await Promise.all([
    sql.query<{ u: string; n: unknown }>("select username as u, count(*) over () as n from squad_account where met_at is not null and not (id::text = any($1::text[])) order by met_at limit 12", [had]),
    sql.query<{ n: unknown }>("select count(*) as n from squad_say where at > $1::timestamptz and not gone and account_id is not null", [c.head.at]),
  ]);
  return { at: c.head.at, people: people.filter((p) => p.met_at).length, said: talk, tables: c.head.tables.length, joined: joined.map((j) => j.u), joinedMore: Math.max(0, Number(joined[0]?.n ?? 0) - joined.length), since: Number(since[0]?.n ?? 0) };
}
/** Goes back to one. How things are right now is copied first, so this can be undone the same way, and without that copy it won't start. */
export async function goBack(sql: Sql, id: unknown, said: string, send: typeof fetch = fetch, now = Date.now()): Promise<{ before: Copy; people: number } | Trouble> {
  const c = await fetchCopy(id, said, send);
  if (typeof c === "string") return c;
  if (!c.parts.some((p) => p.tbl === "squad_account")) return "file";
  const before = await makeCopy(sql, "before", send, now);
  if (typeof before === "string") { console.error("[copy]", before); return "copy"; }
  const night = await setting<Night>(sql, NIGHT);
  try {
    await sql.query("delete from squad_back");
    for (const [n, p] of c.parts.entries()) await sql.query("insert into squad_back (n, tbl, lines) values ($1, $2, $3)", [n, p.tbl, p.lines]);
    await sql.query("select squad_go_back($1::text[])", [c.head.tables]);
  } catch (e) {
    console.error("[copy]", e instanceof Error ? e.message : "failed");
    await sql.query("delete from squad_back").catch(() => []);
    return "busy";
  }
  // Which night was done last is about now, not about then.
  if (night) await sql.query(`insert into squad_setting (name, value) values ('${NIGHT}', $1::jsonb) on conflict (name) do update set value = excluded.value`, [JSON.stringify(night)]);
  const b = bucket()!;
  for (const p of await sql.query<{ ring_id: string; n: number }>("select ring_id, n from squad_ring_part where octet_length(body) = 0")) {
    const body = await fetchFrom(b, `${RINGS}${p.ring_id}/${p.n}`, send);
    if (body) await sql.query("update squad_ring_part set body = decode($3, 'base64') where ring_id = $1 and n = $2", [p.ring_id, p.n, body.toString("base64")]);
  }
  return { before, people: Number((await sql.query<{ n: unknown }>("select count(*) as n from squad_account where met_at is not null"))[0].n) };
}
/** For the checks on his desk: is there one, is it recent, and is the newest really there? */
export async function copyHealth(sql: Sql, send: typeof fetch = fetch, now = Date.now()): Promise<{ state: "good" | "bad" | "off"; note: string }> {
  const c = await copies(sql, send);
  if (c.state === "nobucket") return { state: "off", note: "Add the four R2 settings in Vercel and a copy of the site is made every night." };
  if (c.state === "nocode") return { state: "bad", note: "Set SQUAD_OWNER_CODE in Vercel. It's what the copies are locked with." };
  if (c.state === "away") return { state: "bad", note: "The bucket didn't answer when I asked what's in it. Check that its key can read, write and list." };
  const last = c.copies.find((x) => x.kind !== "phone");
  if (!last) return { state: c.night && !c.night.ok ? "bad" : "good", note: c.night?.said || "The first one's made after four in the morning, as soon as somebody's here." };
  const days = Math.floor((now - Date.parse(last.at)) / 864e5);
  if (!(await there(bucket()!, WHERE + last.id, send))) return { state: "bad", note: "The newest copy is on the list but can't be read." };
  if (c.night && !c.night.ok && c.night.said) return { state: "bad", note: `Last night's didn't work: ${c.night.said}` };
  return { state: "good", note: `${c.copies.length} kept. The newest is ${days < 1 ? "less than a day" : days === 1 ? "a day" : `${days} days`} old.` };
}
