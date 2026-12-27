import type { Sql } from "@/lib/db";
import { BLANK_MEMORY, jot, MOST_MEMORY, readDoc } from "./docs";
import { SOUL_MD } from "./soul";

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
export async function readMemory(sql: Sql, id: string) {
  return (await sql.query<{ body: string }>("select body from squad_doc where kind = 'memory' and account_id = $1 order by id desc limit 1", [id]))[0]?.body ?? BLANK_MEMORY;
}
export async function memoryPages(sql: Sql, id: string) {
  return (await sql.query<Doc>("select id::text, body, by, at::text from squad_doc where kind = 'memory' and account_id = $1 order by id desc limit 30", [id])).map(iso);
}
export async function saveMemory(sql: Sql, id: string, v: unknown, by: "me" | "tyrone" = "me") {
  const body = readDoc(v, MOST_MEMORY);
  await sql.query("insert into squad_doc (kind, account_id, body, by) values ('memory', $1, $2, $3)", [id, body || BLANK_MEMORY, by]);
  return body || BLANK_MEMORY;
}
/** Their right to be forgotten: every page of it, not only the last. */
export async function forgetAll(sql: Sql, id: string) {
  await sql.query("delete from squad_doc where kind = 'memory' and account_id = $1", [id]);
}
export async function jotDown(sql: Sql, id: string, notes: string[], where: "open" | "quiet") {
  if (!notes.length) return;
  let md = await readMemory(sql, id);
  let changed = false;
  for (const n of notes) { const next = jot(md, n, where); if (next) { md = next; changed = true; } }
  if (changed) await saveMemory(sql, id, md, "tyrone");
}
