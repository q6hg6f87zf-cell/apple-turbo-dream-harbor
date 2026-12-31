import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { cardIn, readFound, type Found, type LinkCard } from "./links";
import { saveMedia } from "./media.server";
import { tidy } from "./shape";

/**
 * Looks a link up once, on the server, and keeps what's on its card. Nobody's phone asks YouTube, TikTok or Spotify for anything
 * until they press play. Only the addresses written out here are ever asked, whatever was typed.
 */
const ASK = { youtube: "https://www.youtube.com/oembed?format=json&url=", tiktok: "https://www.tiktok.com/oembed?url=", spotify: "https://open.spotify.com/oembed?url=" };
const PICTURES = /^https:\/\/(?:i\.ytimg\.com|[\w.-]+\.tiktokcdn(?:-\w+)?\.com|i\.scdn\.co|[\w-]+\.spotifycdn\.com)\//;
const wait = () => ({ redirect: "manual" as const, signal: AbortSignal.timeout(6000) });
/** A picture bigger than this is no thumbnail. */
const MOST = 1_500_000;
async function follow(f: Found, send: typeof fetch): Promise<Found | null> {
  let at = f;
  for (let i = 0; i < 3 && !at.ref; i += 1) {
    const to = (await send(at.url, wait())).headers.get("location");
    const next = to && readFound(new URL(to, at.url).toString());
    if (!next || next.kind !== "tiktok") return null;
    at = next;
  }
  return at.ref ? at : null;
}
async function picture(sql: Sql, me: Account, url: unknown, send: typeof fetch): Promise<string | null> {
  if (typeof url !== "string" || !PICTURES.test(url)) return null;
  try {
    const r = await send(url, wait());
    if (!r.ok || Number(r.headers.get("content-length") ?? 0) > MOST) return null;
    const b = Buffer.from(await r.arrayBuffer());
    const id = b.length > MOST ? null : await saveMedia(sql, me, { data: b.toString("base64") });
    return id === "slow down" ? null : id;
  } catch { return null; }
}
/** Fills in the card for a message that's just gone up, and lets everybody's page know. True if there's a card. */
export async function lookUp(sql: Sql, me: Account, say: number, send: typeof fetch = fetch, from: "squad_say" | "squad_room_say" = "squad_say"): Promise<boolean> {
  const m = (await sql.query<{ body: string; link: string | null }>(`select body, link from ${from} where id = $1 and not gone`, [say]))[0];
  const f = m && cardIn(m.body);
  if (!f || m.link !== f.key) return false;
  const had = (await sql.query<{ ok: boolean; stale: boolean }>("select ok, at < now() - case when ok and media_id is null then interval '1 day' when ok then interval '100 years' else interval '1 hour' end as stale from squad_link where key = $1", [f.key]))[0];
  if (had && !had.stale) return had.ok;
  let row = { ok: false, ref: f.ref, url: f.url, title: "", by: "", media: null as string | null, plays: false };
  try {
    const at = f.ref ? f : await follow(f, send);
    if (at) {
      const r = await send(ASK[at.kind] + encodeURIComponent(at.url), wait());
      const o = r.ok ? ((await r.json()) as Record<string, unknown>) : null;
      const title = tidy(o?.title, 160);
      // YouTube says 401 for one that's there but isn't allowed to play anywhere else.
      if (o || (at.kind === "youtube" && r.status === 401)) row = { ok: true, ref: at.ref, url: at.url, title, by: tidy(o?.author_name, 60), media: await picture(sql, me, at.kind === "youtube" ? `https://i.ytimg.com/vi/${at.ref}/hqdefault.jpg` : o?.thumbnail_url, send), plays: Boolean(o) && at.kind !== "tiktok" };
    }
  } catch { /* It stays a plain link, and it's tried again next time somebody posts it. */ }
  await sql.query(
    `insert into squad_link (key, kind, ref, url, title, by, media_id, tall, plays, ok) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     on conflict (key) do update set ref = excluded.ref, url = excluded.url, title = excluded.title, by = excluded.by, media_id = excluded.media_id, plays = excluded.plays, ok = excluded.ok, at = now()`,
    [f.key, f.kind, row.ref, row.url, row.title, row.by, row.media, f.tall, row.plays, row.ok]);
  if (row.ok) for (const [t, rev] of [["squad_say", "squad_say_rev"], ["squad_room_say", "squad_room_rev"]]) await sql.query(`update ${t} set rev = nextval('${rev}') where link = $1 and not gone and at > now() - interval '7 days'`, [f.key]);
  return row.ok;
}
export const LINK_JSON = "(select jsonb_build_object('kind', l.kind, 'ref', l.ref, 'url', l.url, 'title', l.title, 'by', l.by, 'cover', l.media_id, 'tall', l.tall, 'plays', l.plays) from squad_link l where l.key = s.link and l.ok)";
export const readCard = (v: unknown): LinkCard | undefined => { const c = v as (LinkCard & { cover: string | null }) | null; if (!c) return undefined; const { cover, ...rest } = c; return { ...rest, ...(cover && { cover }) }; };
