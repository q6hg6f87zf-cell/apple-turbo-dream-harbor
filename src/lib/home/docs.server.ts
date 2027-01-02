import type { Sql } from "@/lib/db";
import { FILM_MD } from "./author.server";
import { SKILLS_MD } from "./coach";
import { amendAll, type Edit } from "./book";
import { BLANK_MEMORY, isBlank, jotAll, MOST_MEMORY, readDoc, withBasics, type Jot } from "./docs";
import type { Profile } from "./shape";
import { LIBRARY_MD, MOST_LIBRARY, shelve } from "./library";
import { SOUL_MD } from "./soul";
import { pruneMemory } from "./memory";

/** Soul and memories. Saving writes a new page and leaves the old ones, so nothing's ever lost to a slip or an update. */
type Doc = { id: string; body: string; by: "me" | "tyrone"; at: string };
const iso = (d: Doc) => ({ ...d, at: new Date(d.at).toISOString() });
export async function readSoul(sql: Sql) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'soul' order by id desc limit 1"))[0]?.body ?? SOUL_MD;
}
export async function saveSoul(sql: Sql, v: unknown) {
  const body = readDoc(v, 20_000);
  if (body.length < 40) return false;
  await sql.query("insert into squad_doc (kind, body) values ('soul', $1)", [body]);
  return true;
}
/** skills.md: how he helps people with their LIVEs. */
export async function readSkills(sql: Sql) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'skills' order by id desc limit 1"))[0]?.body ?? SKILLS_MD;
}
export async function saveSkills(sql: Sql, v: unknown) {
  const body = readDoc(v, 20_000);
  if (body.length < 40) return false;
  await sql.query("insert into squad_doc (kind, body) values ('skills', $1)", [body]);
  return true;
}
/** film.md: how he makes a video. */
export async function readFilmMd(sql: Sql) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'film' order by id desc limit 1"))[0]?.body ?? FILM_MD;
}
export async function saveFilmMd(sql: Sql, v: unknown) {
  const body = readDoc(v, 20_000);
  if (body.length < 40) return false;
  await sql.query("insert into squad_doc (kind, body) values ('film', $1)", [body]);
  return true;
}
/** library.md: the squad's rules, people, history and jokes. */
export async function readLibrary(sql: Sql) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'library' order by id desc limit 1"))[0]?.body ?? LIBRARY_MD;
}
export async function saveLibrary(sql: Sql, v: unknown, by: "me" | "tyrone" = "me") {
  const body = readDoc(v, MOST_LIBRARY);
  if (body.length < 20) return false;
  await sql.query("insert into squad_doc (kind, body, by) values ('library', $1, $2)", [body, by]);
  return true;
}
/** Something Brent asked him to write in it. */
export async function toLibrary(sql: Sql, said: string) {
  const next = shelve(await readLibrary(sql), said);
  return next ? saveLibrary(sql, next, "tyrone") : false;
}
/** What somebody says their own LIVEs are like. Only they and Tyrone see it. */
export const MOST_ABOUT = 2000;
export async function readAbout(sql: Sql, id: string) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'live' and account_id = $1 order by id desc limit 1", [id]))[0]?.body ?? "";
}
export async function saveAbout(sql: Sql, id: string, v: unknown) {
  const body = readDoc(v, MOST_ABOUT);
  if (body !== (await readAbout(sql, id))) await sql.query("insert into squad_doc (kind, account_id, body) values ('live', $1, $2)", [id, body]);
  return body;
}
export async function readMemory(sql: Sql, id: string) {
  return pruneMemory((await sql.query<{ body: string }>("select body from squad_doc where kind = 'memory' and account_id = $1 order by id desc limit 1", [id]))[0]?.body ?? BLANK_MEMORY);
}
export async function memoryPages(sql: Sql, id: string) {
  return (await sql.query<Doc>("select id::text, body, by, at::text from squad_doc where kind = 'memory' and account_id = $1 order by id desc limit 30", [id])).map(iso);
}
export async function saveMemory(sql: Sql, id: string, v: unknown, by: "me" | "tyrone" = "me") {
  const body = readDoc(v, MOST_MEMORY);
  await sql.query("insert into squad_doc (kind, account_id, body, by) values ('memory', $1, $2, $3)", [id, body || BLANK_MEMORY, by]);
  return body || BLANK_MEMORY;
}
/**
 * Changes to single lines, put on the page as it is right now, so something Tyrone wrote a second ago is never lost under
 * them. One sitting is one version: a dozen little changes in a row would push everything older off the end of the list.
 */
export async function amendMemory(sql: Sql, id: string, edits: Edit[]): Promise<string | null> {
  const was = await readMemory(sql, id);
  const all = amendAll(was, edits);
  if (all === was) return was;
  if (all.length > MOST_MEMORY) return null;
  const next = readDoc(all, MOST_MEMORY);
  const kept = await sql.query("update squad_doc set body = $2, at = now() where id = (select id from squad_doc where kind = 'memory' and account_id = $1 order by id desc limit 1) and by = 'me' and at > now() - interval '15 minutes' returning id", [id, next]);
  return kept.length ? next : saveMemory(sql, id, next);
}
/** Their right to be forgotten: every page of it, not only the last. */
export async function forgetAll(sql: Sql, id: string) {
  // Written down first, so a copy from before this can't bring any of it back.
  await sql.query("insert into squad_gone (what, id) values ('memory', $1) on conflict (what, id) do update set at = now()", [id]);
  await sql.query("delete from squad_doc where kind = 'memory' and account_id = $1", [id]);
  await sql.query("update squad_batch_item set applied_at = now() where account_id = $1 and applied_at is null", [id]);
}
/** What they told him at the door, on the page before they've said a word to him, and kept in step after that. */
export async function keepBasics(sql: Sql, id: string, p: Profile, joined = "") {
  const was = await readMemory(sql, id);
  const next = withBasics(was, p, joined);
  if (next !== was && !(isBlank(was) && isBlank(next))) await saveMemory(sql, id, next, "tyrone");
}
/** Writes down, changes or lets go of what he's noted. Returns how many things he had to say, if the page changed. */
export async function jotDown(sql: Sql, id: string, notes: Jot[], where: "chat" | "fire", share = false): Promise<number> {
  if (!notes.length) return 0;
  const next = jotAll(await readMemory(sql, id), notes, where, share);
  if (!next) return 0;
  // Keep the page small enough to send with every message. See memory.ts.
  await saveMemory(sql, id, pruneMemory(next), "tyrone");
  return notes.length;
}
