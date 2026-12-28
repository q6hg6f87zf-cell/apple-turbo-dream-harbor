import type { Sql } from "@/lib/db";
import { allow, type Account } from "./accounts.server";

/** Photos, GIFs, stickers and voice messages. Checked by what's inside them, not by what they claim to be. */
export type Media = { mime: string; body: Buffer; name: string };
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
/** What they may be called, and what has to be inside for us to believe it. Nothing that runs, nothing that opens as a web page. */
const DOCS: Record<string, { mime: string; as: string; is(b: Buffer): boolean }> = {
  pdf: { mime: "application/pdf", as: "application/pdf", is: (b) => b.subarray(0, 1024).includes("%PDF-") },
  mp3: { mime: "audio/mpeg", as: "audio/mpeg", is: (b) => b.subarray(0, 3).toString("latin1") === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) },
  ...Object.fromEntries(["txt", "md", "csv"].map((k) => [k, { mime: "text/plain", as: "text/plain; charset=utf-8", is: (b: Buffer) => { try { return !new TextDecoder("utf-8", { fatal: true }).decode(b).includes("\u0000"); } catch { return false; } } }])),
  ...Object.fromEntries((Object.entries({ docx: ["word/", "wordprocessingml.document"], xlsx: ["xl/", "spreadsheetml.sheet"], pptx: ["ppt/", "presentationml.presentation"] })).map(([k, [dir, as]]) => [k, { mime: "application/zip-office", as: `application/vnd.openxmlformats-officedocument.${as}`, is: (b: Buffer) => b.subarray(0, 4).toString("latin1") === "PK\x03\x04" && b.includes("[Content_Types].xml") && b.includes(dir) && !b.includes("vbaProject.bin") }])),
};
const extOf = (name: string) => /\.([a-z0-9]{2,5})$/i.exec(name)?.[1].toLowerCase() ?? "";
/** A name that's safe to hand to any phone or computer. */
export const fileName = (v: unknown) => (typeof v === "string" ? v.normalize("NFC").replace(/[^\p{L}\p{N} ._()-]+/gu, " ").replace(/\.{2,}/g, ".").replace(/\s+/g, " ").replace(/^[. ]+/, "") : "").slice(-100).trim();
export const fileKind = (name: string, b: Buffer): string | null => { const d = DOCS[extOf(name)]; return d?.is(b) ? d.mime : null; };
const whole = (v: unknown, most: number) => (typeof v === "number" && v > 0 && v <= most ? Math.round(v) : 0);
export async function saveMedia(sql: Sql, me: Account, b: Record<string, unknown>): Promise<string | "slow down" | null> {
  if (typeof b.data !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(b.data)) return null;
  const body = Buffer.from(b.data, "base64");
  const name = fileName(b.name);
  const mime = name ? fileKind(name, body) : kindOf(body);
  // Grok only reads JPEG and PNG, so anything else can bring a still along for him to look at.
  const pic = typeof b.still === "string" && /^[A-Za-z0-9+/]+=*$/.test(b.still) ? Buffer.from(b.still, "base64") : null;
  const still = pic && pic.length < 700_000 && kindOf(pic) === "image/jpeg" ? pic.toString("base64") : null;
  if (!mime || body.length > MOST_MEDIA || body.length < 40) return null;
  if (!me.owner && !(await allow(sql, `media:${me.id}`, 80, 1440))) return "slow down";
  const today = Number((await sql.query<{ n: unknown }>("select coalesce(sum(octet_length(body)), 0) as n from squad_media where account_id = $1 and at > now() - interval '1 day'", [me.id]))[0].n);
  if (!me.owner && today + body.length > MEDIA_A_DAY) return "slow down";
  return (await sql.query<{ id: string }>("insert into squad_media (account_id, mime, body, w, h, seconds, still, name) values ($1, $2, decode($3, 'base64'), $4, $5, $6, decode($7, 'base64'), $8) returning id", [me.id, mime, body.toString("base64"), whole(b.w, 8000), whole(b.h, 8000), whole(b.seconds, 120), still, name]))[0].id;
}
/** `mine` limits it to somebody's own uploads. Otherwise it has to have been shared at the campfire, or be a sticker. */
export async function loadMedia(sql: Sql, id: string, mine: string): Promise<Media | null> {
  const r = (await sql.query<{ mime: string; name: string; b: string }>(
    `select m.mime, m.name, encode(m.body, 'base64') as b from squad_media m join squad_account a on a.id = m.account_id where m.id = $1 and (m.account_id = $2
       or exists (select 1 from squad_ticket t join squad_account o on o.id = $2 and o.is_owner where t.media_id = m.id)
       or (not a.banned and (exists (select 1 from squad_say s where s.media_id = m.id and not s.gone) or exists (select 1 from squad_sticker k where k.media_id = m.id and not k.gone) or exists (select 1 from squad_episode e where e.poster_id = m.id and e.live and not e.gone) or exists (select 1 from squad_story t where t.poster_id = m.id and not t.gone))))`, [id, mine]))[0];
  return r ? { mime: r.name ? DOCS[extOf(r.name)]?.as ?? "application/octet-stream" : r.mime, name: r.name, body: Buffer.from(r.b, "base64") } : null;
}
/** A picture the way Grok takes them, or null if there's nothing he could look at. */
export async function eyesOn(sql: Sql, id: string, mine: string): Promise<string | null> {
  const m = await loadMedia(sql, id, mine);
  if (!m?.mime.startsWith("image/")) return null;
  if (m.mime === "image/jpeg" || m.mime === "image/png") return `data:${m.mime};base64,${m.body.toString("base64")}`;
  const s = (await sql.query<{ b: string | null }>("select encode(still, 'base64') as b from squad_media where id = $1", [id]))[0]?.b;
  return s ? `data:image/jpeg;base64,${s.replace(/\s/g, "")}` : null;
}
