import { createHash } from "node:crypto";
import type { Sql } from "@/lib/db";
import { PART, readRing, type Ring, type RingSet } from "./rings";
import { tidy } from "./shape";

/** Brent's rings. The bytes he uploads are the bytes everybody gets back: nothing here ever opens or shrinks the picture. */
type Row = { id: string; name: string; about: string; shelf: string; mime: Ring["mime"]; side: number; bytes: number; sha: string; open: unknown; reach: unknown; shipped: boolean; retired: boolean; at: string; worn: boolean; wearers: unknown };
const ring = (r: Row): Ring => ({ id: r.id, name: r.name, about: r.about, shelf: r.shelf, mime: r.mime, side: r.side, bytes: r.bytes, sha: r.sha, open: Number(r.open), reach: Number(r.reach), shipped: r.shipped, retired: r.retired, at: new Date(r.at).toISOString(), worn: Boolean(r.worn), wearers: Number(r.wearers ?? 0) });
const COLS = "id, name, about, shelf, mime, side, bytes, sha, open, reach, shipped, retired, at::text as at";

/** Everything on show. Retired collections stay on show for good; a single ring Brent's put away doesn't. */
export async function rings(sql: Sql, all = false, me: string | null = null): Promise<Ring[]> {
  return (await sql.query<Row>(`select ${COLS}, exists (select 1 from squad_ring_worn w where w.ring_id = squad_ring.id and w.account_id = $2::uuid) as worn, (select count(*) from squad_ring_worn w where w.ring_id = squad_ring.id) as wearers from squad_ring where ready and (not retired or $1) order by squad_ring.at desc`, [all, me])).map(ring);
}
export async function ringSets(sql: Sql): Promise<RingSet[]> {
  return (await sql.query<{ name: string; about: string; o: string; r: string | null; place: number }>("select name, about, opened_at::text as o, retired_at::text as r, place from squad_ring_set order by place, opened_at desc")).map((s) => ({ name: s.name, about: s.about, openedAt: new Date(s.o).toISOString(), retiredAt: s.r ? new Date(s.r).toISOString() : "", place: s.place }));
}
/** Names, describes, retires or brings back a collection. Renaming one takes its rings along. */
export async function saveSet(sql: Sql, v: Record<string, unknown>): Promise<boolean> {
  const name = tidy(v.name, 40);
  const to = tidy(v.to, 40) || name;
  if (!name) return false;
  await sql.query("insert into squad_ring_set (name) values ($1) on conflict do nothing", [name]);
  if (to !== name) {
    if ((await sql.query("select 1 from squad_ring_set where name = $1", [to])).length) return false;
    await sql.query("update squad_ring_set set name = $2 where name = $1", [name, to]);
    await sql.query("update squad_ring set shelf = $2 where shelf = $1", [name, to]);
  }
  if (typeof v.about === "string") await sql.query("update squad_ring_set set about = $2 where name = $1", [to, tidy(v.about, 600)]);
  if (typeof v.retired === "boolean") await sql.query("update squad_ring_set set retired_at = case when $2 then coalesce(retired_at, now()) end where name = $1", [to, v.retired]);
  if (typeof v.place === "number") await sql.query("update squad_ring_set set place = $2 where name = $1", [to, Math.trunc(Math.max(-999, Math.min(999, v.place)))]);
  return true;
}
/** They made a picture with it. Only counts for one they were allowed to use. */
export async function wore(sql: Sql, id: string, me: string) {
  return (await sql.query("insert into squad_ring_worn (ring_id, account_id) select r.id, $2 from squad_ring r left join squad_ring_set s on s.name = r.shelf where r.id = $1 and r.ready and not r.retired and s.retired_at is null on conflict do nothing returning ring_id", [id, me])).length > 0;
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
  await sql.query("insert into squad_ring_set (name) select shelf from squad_ring where id = $1 and shelf <> '' on conflict do nothing", [id]);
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
  if (next.shelf) await sql.query("insert into squad_ring_set (name) values ($1) on conflict do nothing", [next.shelf]);
  return true;
}
/** Gone for good. The two that ship with the site can only be put away. */
export async function dropRing(sql: Sql, id: string) {
  return (await sql.query("delete from squad_ring where id = $1 and not shipped returning id", [id])).length > 0;
}
