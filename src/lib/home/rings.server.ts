import { createHash } from "node:crypto";
import type { Sql } from "@/lib/db";
import { PART, readRing, type Ring } from "./rings";

/** Brent's rings. The bytes he uploads are the bytes everybody gets back: nothing here ever opens or shrinks the picture. */
type Row = { id: string; name: string; about: string; shelf: string; mime: Ring["mime"]; side: number; bytes: number; sha: string; open: unknown; reach: unknown; shipped: boolean; retired: boolean };
const ring = (r: Row): Ring => ({ id: r.id, name: r.name, about: r.about, shelf: r.shelf, mime: r.mime, side: r.side, bytes: r.bytes, sha: r.sha, open: Number(r.open), reach: Number(r.reach), shipped: r.shipped, retired: r.retired });
const COLS = "id, name, about, shelf, mime, side, bytes, sha, open, reach, shipped, retired";

export async function rings(sql: Sql, all = false): Promise<Ring[]> {
  return (await sql.query<Row>(`select ${COLS} from squad_ring where ready and (not retired or $1) order by at desc`, [all])).map(ring);
}
export async function newRing(sql: Sql, raw: unknown, thumb: Buffer): Promise<string | null> {
  const r = readRing(raw);
  if (!r || !thumb.length || thumb.length > 200_000) return null;
  await sql.query("delete from squad_ring where not ready and at < now() - interval '1 hour'"); // Uploads that never finished.
  const row = await sql.query<{ id: string }>(
    "insert into squad_ring (name, about, shelf, mime, side, bytes, sha, open, reach, thumb) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, decode($10, 'base64')) returning id",
    [r.name, r.about, r.shelf, r.mime, r.side, r.bytes, r.sha, r.open, r.reach, thumb.toString("base64")],
  );
  return row[0].id;
}
export async function addPart(sql: Sql, id: string, n: number, body: Buffer) {
  if (!body.length || body.length > PART || !(n >= 0 && n < 20)) return false;
  return (await sql.query("insert into squad_ring_part (ring_id, n, body) select id, $2, decode($3, 'base64') from squad_ring where id = $1 and not ready on conflict (ring_id, n) do update set body = excluded.body returning n", [id, n, body.toString("base64")])).length > 0;
}
/** Every piece is here and adds up to exactly the file he picked. Otherwise it never goes on the shelf. */
export async function finishRing(sql: Sql, id: string): Promise<boolean> {
  const want = (await sql.query<{ sha: string; bytes: number }>("select sha, bytes from squad_ring where id = $1 and not ready", [id]))[0];
  if (!want) return false;
  const h = createHash("sha256");
  let size = 0;
  for (let n = 0; n < Math.ceil(want.bytes / PART); n += 1) {
    const p = await part(sql, id, n);
    if (!p) return false;
    h.update(p);
    size += p.length;
  }
  if (size !== want.bytes || h.digest("hex") !== want.sha) return false;
  await sql.query("update squad_ring set ready = true, at = now() where id = $1", [id]);
  return true;
}
export async function part(sql: Sql, id: string, n: number): Promise<Buffer | null> {
  const r = (await sql.query<{ b: string }>("select encode(body, 'base64') as b from squad_ring_part where ring_id = $1 and n = $2", [id, n]))[0];
  return r ? Buffer.from(r.b, "base64") : null;
}
export async function thumbOf(sql: Sql, id: string): Promise<Buffer | null> {
  const r = (await sql.query<{ b: string | null }>("select encode(thumb, 'base64') as b from squad_ring where id = $1", [id]))[0];
  return r?.b ? Buffer.from(r.b, "base64") : null;
}
export async function editRing(sql: Sql, id: string, c: { name?: unknown; about?: unknown; shelf?: unknown; retired?: unknown }) {
  const now = (await sql.query<Row>(`select ${COLS} from squad_ring where id = $1`, [id]))[0];
  const next = now && readRing({ ...ring(now), ...c });
  if (!next) return false;
  await sql.query("update squad_ring set name = $2, about = $3, shelf = $4, retired = $5 where id = $1", [id, next.name, next.about, next.shelf, typeof c.retired === "boolean" ? c.retired : now.retired]);
  return true;
}
/** Gone for good. The two that ship with the site can only be put away. */
export async function dropRing(sql: Sql, id: string) {
  return (await sql.query("delete from squad_ring where id = $1 and not shipped returning id", [id])).length > 0;
}
