import { createHash } from "node:crypto";
import type { Sql } from "@/lib/db";
import type { Pic } from "./hear";

/**
 * Small copies of people's TikTok pictures, for the standings and the receipts. TikTok's own links stop working after a day or two,
 * so a link alone would leave a hole where the face was. They're the little ones, a few kilobytes each, and only members ever see them.
 */
const MOST = 120_000;
const AT_ONCE = 8;
type Get = (url: string) => Promise<Buffer | null>;

const kind = (b: Buffer) => (b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" ? "image/webp" : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : b.subarray(1, 4).toString("latin1") === "PNG" && b[0] === 0x89 ? "image/png" : "");
/** Straight from TikTok's picture servers, which is the only place `hear.ts` lets an address point. */
const fetched: Get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(6_000), redirect: "error" });
  if (!r.ok || Number(r.headers.get("content-length") ?? 0) > MOST) return null;
  return Buffer.from(await r.arrayBuffer());
};
/** One picture, if it really is one and it isn't too big. */
export async function picture(url: string, most = MOST): Promise<{ mime: string; body: Buffer } | null> {
  const r = await fetch(url, { signal: AbortSignal.timeout(6_000), redirect: "error" });
  if (!r.ok || Number(r.headers.get("content-length") ?? 0) > most) return null;
  const body = Buffer.from(await r.arrayBuffer());
  const mime = body.length >= 60 && body.length <= most ? kind(body) : "";
  return mime ? { mime, body } : null;
}
/** Keeps the ones we haven't got, or that have changed. Returns how many were new. */
export async function keepPics(sql: Sql, pics: Pic[], get: Get = fetched): Promise<number> {
  if (!pics.length) return 0;
  const have = new Map((await sql.query<{ k: string; src: string }>("select person_key as k, src from live_face where person_key = any($1::text[])", [pics.map((p) => p.k)])).map((r) => [r.k, r.src]));
  const want = pics.filter((p) => have.get(p.k) !== p.src).slice(0, 400);
  let kept = 0;
  const one = async (p: Pic) => {
    const body = await get(p.url).catch(() => null);
    const mime = body && body.length >= 60 && body.length <= MOST ? kind(body) : "";
    if (!body || !mime) return;
    await sql.query(
      `insert into live_face (person_key, src, mime, body, stamp) values ($1, $2, $3, decode($4, 'base64'), $5)
       on conflict (person_key) do update set src = excluded.src, mime = excluded.mime, body = excluded.body, stamp = excluded.stamp, at = now()`,
      [p.k, p.src, mime, body.toString("base64"), createHash("sha256").update(body).digest("hex").slice(0, 12)]);
    kept += 1;
  };
  const line = [...want];
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, line.length) }, async () => { for (let p = line.shift(); p; p = line.shift()) await one(p); }));
  return kept;
}
/** One picture. Somebody hiding from the boards doesn't have a face there either. */
export async function loadPic(sql: Sql, key: string): Promise<{ mime: string; body: Uint8Array<ArrayBuffer> } | null> {
  if (!/^moon_[0-9a-f]{18}$/.test(key)) return null;
  const r = (await sql.query<{ mime: string; body: string }>(
    `select f.mime, encode(f.body, 'base64') as body from live_face f where f.person_key = $1
       and not exists (select 1 from squad_account a where a.person_key = f.person_key and (a.hidden or a.banned))
       and not exists (select 1 from squad_member m where m.person_key = f.person_key and m.hidden)`, [key]))[0];
  return r ? { mime: r.mime, body: new Uint8Array(Buffer.from(r.body, "base64")) } : null;
}
/** What a page needs to ask for it, or nothing. `key` is the column with whoever it is. */
export const PIC = (key: string) => `(select ${key} || '.' || lf.stamp from live_face lf where lf.person_key = ${key}) as pic`;
