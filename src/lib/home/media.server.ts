import type { Sql } from "@/lib/db";
import { allow, type Account } from "./accounts.server";

/** Photos, GIFs, stickers and voice messages. Checked by what's inside them, not by what they claim to be. */
export type Media = { mime: string; body: Buffer };
export const MOST_MEDIA = 2_900_000;
export const MEDIA_A_DAY = 60 * 1024 * 1024;
export function kindOf(b: Buffer): string | null {
  const s = b.subarray(0, 16).toString("latin1");
  if (s.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (s.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (s.startsWith("GIF87a") || s.startsWith("GIF89a")) return "image/gif";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "image/webp";
  if (s.startsWith("\x1a\x45\xdf\xa3")) return "audio/webm";
  if (s.startsWith("OggS")) return "audio/ogg";
  if (s.slice(4, 8) === "ftyp") return "audio/mp4";
  return null;
}
const whole = (v: unknown, most: number) => (typeof v === "number" && v > 0 && v <= most ? Math.round(v) : 0);
export async function saveMedia(sql: Sql, me: Account, b: Record<string, unknown>): Promise<string | "slow down" | null> {
  if (typeof b.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(b.data)) return null;
  const body = Buffer.from(b.data, "base64");
  const mime = kindOf(body);
  if (!mime || body.length > MOST_MEDIA || body.length < 40) return null;
  if (!me.owner && !(await allow(sql, `media:${me.id}`, 80, 1440))) return "slow down";
  const today = Number((await sql.query<{ n: unknown }>("select coalesce(sum(octet_length(body)), 0) as n from squad_media where account_id = $1 and at > now() - interval '1 day'", [me.id]))[0].n);
  if (!me.owner && today + body.length > MEDIA_A_DAY) return "slow down";
  return (await sql.query<{ id: string }>("insert into squad_media (account_id, mime, body, w, h, seconds) values ($1, $2, decode($3, 'base64'), $4, $5, $6) returning id", [me.id, mime, body.toString("base64"), whole(b.w, 8000), whole(b.h, 8000), whole(b.seconds, 120)]))[0].id;
}
/** `mine` limits it to somebody's own uploads. Otherwise it has to have been shared at the campfire, or be a sticker. */
export async function loadMedia(sql: Sql, id: string, mine: string): Promise<Media | null> {
  const r = (await sql.query<{ mime: string; b: string }>(
    `select m.mime, encode(m.body, 'base64') as b from squad_media m join squad_account a on a.id = m.account_id where m.id = $1 and (m.account_id = $2
       or (not a.banned and (exists (select 1 from squad_say s where s.media_id = m.id and not s.gone) or exists (select 1 from squad_sticker k where k.media_id = m.id and not k.gone))))`, [id, mine]))[0];
  return r ? { mime: r.mime, body: Buffer.from(r.b, "base64") } : null;
}
