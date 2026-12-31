import type { Sql } from "@/lib/db";
import { allow, type Account } from "./accounts.server";
import { COPIES_KEPT } from "./copies";
import { bucket, fetchFrom, putIn, scrap } from "./video.server";

/** Photos, GIFs, stickers, voice messages and short videos. Checked by what's inside them, not by what they claim to be. */
export type Media = { mime: string; body: Buffer; name: string };
export const MOST_MEDIA = 2_900_000;
export const MEDIA_A_DAY = 60 * 1024 * 1024;
/** How many things somebody can send up in a day, now that ten go on one message. */
export const MEDIA_EACH_DAY = 240;
/** SQL for how a picture, a file or a voice message is told to the page. `x` is its row. */
export const MEDIA_JSON = "jsonb_build_object('id', x.id, 'kind', case when x.name <> '' or x.mime not like 'image/%' and x.mime not in ('audio/webm', 'audio/mp4', 'audio/ogg', 'video/mp4') then 'file' when x.mime like 'video/%' then 'video' when x.mime like 'audio/%' then 'voice' else 'photo' end, 'name', x.name, 'bytes', greatest(x.bytes, octet_length(x.body)), 'w', x.w, 'h', x.h, 'seconds', x.seconds)";
/** SQL for a whole list of them, in the order they were sent. */
export const PACK_JSON = (ids: string) => `(select jsonb_agg(${MEDIA_JSON} order by t.i) from unnest(${ids}) with ordinality as t (id, i) join squad_media x on x.id = t.id)`;
/** The ones on a list that are really theirs, in order. `hush` is for a private or a group chat, and those can't be put anywhere else. */
export async function theirsOf(sql: Sql, me: Account, ids: string[], hush = false): Promise<string[]> {
  if (!ids.length) return [];
  const have = new Set((await sql.query<{ id: string }>("select id::text from squad_media where id = any($1::uuid[]) and account_id = $2 and hush = $3", [ids, me.id, hush])).map((r) => r.id));
  return ids.filter((id) => have.has(id));
}
export function kindOf(b: Buffer): string | null {
  const s = b.subarray(0, 16).toString("latin1");
  if (s.startsWith("\x89PNG\r\n\x1a\n")) return "image/png";
  if (s.startsWith("\xff\xd8\xff")) return "image/jpeg";
  if (s.startsWith("GIF87a") || s.startsWith("GIF89a")) return "image/gif";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "image/webp";
  if (s.startsWith("\x1a\x45\xdf\xa3")) return "audio/webm";
  if (s.startsWith("OggS")) return "audio/ogg";
  // The same wrapper holds sound or a video. A video says so inside.
  if (s.slice(4, 8) === "ftyp") return b.includes("vide") && (b.includes("avc1") || b.includes("vp09") || b.includes("hvc1")) ? "video/mp4" : "audio/mp4";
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
  if (!me.owner && !(await allow(sql, `media:${me.id}`, MEDIA_EACH_DAY, 1440))) return "slow down";
  const today = Number((await sql.query<{ n: unknown }>("select coalesce(sum(greatest(bytes, octet_length(body))), 0) as n from squad_media where account_id = $1 and at > now() - interval '1 day'", [me.id]))[0].n);
  if (!me.owner && today + body.length > MEDIA_A_DAY) return "slow down";
  const id = (await sql.query<{ id: string }>("insert into squad_media (account_id, mime, body, w, h, seconds, still, name, paper, hush) values ($1, $2, decode($3, 'base64'), $4, $5, $6, decode($7, 'base64'), $8, $9, $10) returning id", [me.id, mime, body.toString("base64"), whole(b.w, 8000), whole(b.h, 8000), whole(b.seconds, 120), still, name, b.paper === true && mime.startsWith("image/"), b.hush === true]))[0].id;
  if (typeof b.small === "string") await saveSmall(sql, me.id, id, b.small);
  if (body.length > ROOMY) await stow(sql, id).catch(() => false);
  return id;
}
/** The small copy, made by the phone that has the real one. Only the owner's word counts, and only once. */
export async function saveSmall(sql: Sql, owner: string, id: string, data: unknown): Promise<boolean> {
  if (typeof data !== "string" || data.length > 220_000 || !/^[A-Za-z0-9+/]+=*$/.test(data)) return false;
  const b = Buffer.from(data, "base64");
  if (b.length < 40 || b.length > 160_000 || !["image/jpeg", "image/webp"].includes(kindOf(b) ?? "")) return false;
  return (await sql.query("update squad_media set small = decode($3, 'base64') where id = $1 and account_id = $2 and small is null and mime like 'image/%' returning id", [id, owner, b.toString("base64")])).length > 0;
}

// ---- out of the database and into the bucket ----
/** Anything smaller than this costs nothing worth saving, so it stays where it is. */
const ROOMY = 120_000;
/**
 * Moves one file to the bucket. It's written there, read back to see it arrived whole, and only then let go of here, so
 * whatever goes wrong half way, there's always a copy. Without a bucket nothing moves, and everything still works.
 */
export async function stow(sql: Sql, id: string, send: typeof fetch = fetch): Promise<boolean> {
  const b = bucket();
  if (!b) return false;
  const m = (await sql.query<{ mime: string; n: unknown; b: string }>("select mime, octet_length(body) as n, encode(body, 'base64') as b from squad_media where id = $1 and kept = '' and octet_length(body) > 0", [id]))[0];
  if (!m) return false;
  const path = `media/${id}`;
  if ((await putIn(b, path, Buffer.from(m.b, "base64"), m.mime, send)) !== Number(m.n)) return false;
  return (await sql.query("update squad_media set kept = $2, bytes = octet_length(body), body = ''::bytea where id = $1 and kept = '' returning id", [id, path])).length > 0;
}
/**
 * A few at a time: whatever's still in the database, and whatever's in the bucket that shouldn't be. A file whose row has gone waits
 * until the last nightly copy that mentions it has gone too, so going back to one never finds a hole where a picture was.
 */
export async function tidyStore(sql: Sql, most = 6, send: typeof fetch = fetch, over = ROOMY): Promise<number> {
  const b = bucket();
  if (!b) return 0;
  let moved = 0;
  for (const x of await sql.query<{ id: string }>("select id from squad_media where kept = '' and octet_length(body) > $1 order by at limit $2", [over, most])) if (await stow(sql, x.id, send).catch(() => false)) moved += 1;
  for (const x of await sql.query<{ path: string }>(`select path from squad_scrap where at < now() - interval '${COPIES_KEPT + 1} days' order by at limit 30`)) { await scrap(b, x.path, send); await sql.query("delete from squad_scrap where path = $1", [x.path]); }
  return moved;
}
/** What it's all taking up, for the desk. */
export async function storeSize(sql: Sql) {
  const r = (await sql.query<{ here: unknown; there: unknown; waiting: unknown }>("select coalesce(sum(octet_length(body)), 0)::text as here, coalesce(sum(bytes) filter (where kept <> ''), 0)::text as there, count(*) filter (where kept = '' and octet_length(body) > $1) as waiting from squad_media", [ROOMY]))[0];
  return { on: Boolean(bucket()), here: Number(r.here), there: Number(r.there), waiting: Number(r.waiting) };
}
/** SQL for whether $2 is in a group and was there when something was said. `s` is the message. */
const IN_ROOM = "exists (select 1 from squad_room_seat t join squad_account y on y.id = t.account_id join squad_room g on g.id = t.room_id where t.room_id = s.room_id and t.account_id = $2 and t.out_at is null and t.since < s.id and (g.kind = 'news' or (y.grown_at is not null and y.grown_no is null)))";
/** SQL for whether a picture's behind a chat: for everybody in a group, for both of two friends, or for one person alone. */
const HUNG = "exists (select 1 from squad_letter_look w where w.back ->> 'photo' = m.id::text WHO) or exists (select 1 from squad_letter_seat w where w.back ->> 'photo' = m.id::text ME) or exists (select 1 from squad_room_seat w where w.back ->> 'photo' = m.id::text ME)";
/**
 * `mine` limits it to somebody's own uploads. Otherwise it has to have been shared at the campfire, or be a sticker. What's in a private
 * message or a group is only for the people in it, and for Brent once somebody's put it in a report.
 */
export async function loadMedia(sql: Sql, id: string, mine: string, small = false, send: typeof fetch = fetch): Promise<Media | null> {
  const r = (await sql.query<{ mime: string; name: string; b: string; kept: string; s: string | null }>(
    `select m.mime, m.name, m.kept, ${small ? "encode(m.small, 'base64')" : "null"} as s, encode(${small ? "case when m.small is null then m.body else ''::bytea end" : "m.body"}, 'base64') as b from squad_media m join squad_account a on a.id = m.account_id where m.id = $1 and (m.account_id = $2
       or exists (select 1 from squad_ticket t join squad_account o on o.id = $2 and o.is_owner where t.media_id = m.id)
       or (m.hush and exists (select 1 from squad_account o join squad_letter_report r on r.picked @> jsonb_build_array(jsonb_build_object('pics', jsonb_build_array(jsonb_build_object('id', m.id::text)))) where o.id = $2 and o.is_owner))
       or (m.hush and not a.banned and (exists (select 1 from squad_letter l where l.media <> '{}' and l.media @> array[m.id] and l.gone_at is null and $2 in (l.from_id, l.to_id))
         or exists (select 1 from squad_room_say s where s.media <> '{}' and s.media @> array[m.id] and not s.gone and ${IN_ROOM})
         or exists (select 1 from squad_room g join squad_room_seat t on t.room_id = g.id and t.account_id = $2 and t.out_at is null where g.back ->> 'photo' = m.id::text)
         or ${HUNG.replace("WHO", "and $2 in (w.low_id, w.high_id)").replaceAll("ME", "and w.account_id = $2")}))
       or (not a.banned and (exists (select 1 from squad_say s where s.media_id = m.id and not s.gone) or exists (select 1 from squad_say s where s.more <> '{}' and s.more @> array[m.id] and not s.gone) or exists (select 1 from squad_link l where l.media_id = m.id and l.ok) or exists (select 1 from squad_sticker k where k.media_id = m.id and not k.gone) or exists (select 1 from squad_episode e where e.poster_id = m.id and e.live and not e.gone) or exists (select 1 from squad_story t where t.poster_id = m.id and not t.gone) or exists (select 1 from squad_wall w where w.account_id = m.account_id and w.pics @> array[m.id]) or exists (select 1 from squad_setting f where f.name = 'fire-back' and a.is_owner and f.value ->> 'auto' = 'false' and f.value -> 'back' ->> 'photo' = m.id::text))))`, [id, mine]))[0];
  if (!r) return null;
  if (r.s) { const body = Buffer.from(r.s, "base64"); return { mime: kindOf(body) ?? "image/jpeg", name: "", body }; }
  if (r.kept) {
    const b = bucket();
    const body = b && (await fetchFrom(b, r.kept, send));
    // It exists, it just can't be reached this second. That's not the same as not being there.
    if (!body) throw new Error("bucket");
    return { mime: r.name ? DOCS[extOf(r.name)]?.as ?? "application/octet-stream" : r.mime, name: r.name, body };
  }
  return r ? { mime: r.name ? DOCS[extOf(r.name)]?.as ?? "application/octet-stream" : r.mime, name: r.name, body: Buffer.from(r.b, "base64") } : null;
}
/** Whatever was only ever sent in a private or a group chat goes once nothing's left that shows it. */
export const letGo = (sql: Sql) => sql.query(`delete from squad_media m where m.hush and m.at < now() - interval '3 days' and not exists (select 1 from squad_letter l where l.media <> '{}' and l.media @> array[m.id]) and not exists (select 1 from squad_room_say s where s.media <> '{}' and s.media @> array[m.id])
  and not exists (select 1 from squad_room g where g.back ->> 'photo' = m.id::text) and not (${HUNG.replace("WHO", "").replaceAll("ME", "")}) and not exists (select 1 from squad_letter_report r where r.picked @> jsonb_build_array(jsonb_build_object('pics', jsonb_build_array(jsonb_build_object('id', m.id::text)))))`);
/** A picture the way Grok takes them, or null if there's nothing he could look at. */
export async function eyesOn(sql: Sql, id: string, mine: string): Promise<string | null> {
  const m = await loadMedia(sql, id, mine).catch(() => null);
  if (!m?.mime.startsWith("image/")) return null;
  if (m.mime === "image/jpeg" || m.mime === "image/png") return `data:${m.mime};base64,${m.body.toString("base64")}`;
  const s = (await sql.query<{ b: string | null }>("select encode(still, 'base64') as b from squad_media where id = $1", [id]))[0]?.b;
  return s ? `data:image/jpeg;base64,${s.replace(/\s/g, "")}` : null;
}
