import { randomUUID } from "node:crypto";
import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import { cheer } from "./fire.server";
import { saveMedia } from "./media.server";
import { tidy } from "./shape";
import { SHELVES, type Shelf } from "./shelves";
import { bucket, link, scrap, there } from "./video.server";

/** The series and their episodes. Brent adds them, members watch, and everybody's place is remembered. */
export type Episode = { id: string; title: string; about: string; kind: "file" | "youtube" | "tiktok"; src: string; poster: string | null; seconds: number; w: number; h: number; live: boolean; at: string; spot: number; done: boolean; loved: boolean; loves: number; views: number };
export type Story = { id: string; title: string; about: string; shelf: Shelf; art: string; poster: string | null; episodes: Episode[] };
type R = Record<string, unknown>;
const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);
const whole = (v: unknown, most: number) => (typeof v === "number" && v > 0 ? Math.min(most, Math.round(v)) : 0);
const FILE = /^episodes\/[0-9a-f-]{36}\.(mp4|m4v|mov|webm)$/;

export async function stories(sql: Sql, me: Account): Promise<{ stories: Story[]; upload: boolean }> {
  const [s, e] = await Promise.all([
    sql.query<R>("select id, title, about, shelf, art, poster_id from squad_story where not gone order by place, at"),
    sql.query<R>(
      `select e.*, e.at::text as t, coalesce(w.spot, 0) as spot, coalesce(w.done, false) as done, coalesce(w.loved, false) as loved,
         (select count(*) from squad_watch x where x.episode_id = e.id and x.loved) as loves, (select count(*) from squad_watch x where x.episode_id = e.id) as views
       from squad_episode e left join squad_watch w on w.episode_id = e.id and w.account_id = $1 where not e.gone and (e.live or $2) order by e.at, e.id`, [me.id, me.owner]),
  ]);
  return {
    upload: me.owner && Boolean(bucket()),
    stories: s.map((x): Story => ({
      id: String(x.id), title: String(x.title), about: String(x.about), shelf: x.shelf as Shelf, art: String(x.art), poster: x.poster_id ? String(x.poster_id) : null,
      episodes: e.filter((y) => y.story_id === x.id).map((y): Episode => ({ id: String(y.id), title: String(y.title), about: String(y.about), kind: y.kind as Episode["kind"], src: y.kind === "file" ? "" : String(y.src), poster: y.poster_id ? String(y.poster_id) : null, seconds: Number(y.seconds), w: Number(y.w), h: Number(y.h), live: Boolean(y.live), at: new Date(String(y.t)).toISOString(), spot: Number(y.spot), done: Boolean(y.done), loved: Boolean(y.loved), loves: Number(y.loves), views: Number(y.views) })),
    })),
  };
}
/** A link to play one, good for six hours. Opening it counts as a view, once a person. */
export async function playLink(sql: Sql, me: Account, id: string): Promise<string | null> {
  const r = (await sql.query<{ kind: string; src: string }>("select kind, src from squad_episode where id = $1 and not gone and (live or $2)", [id, me.owner]))[0];
  if (!r) return null;
  await sql.query("insert into squad_watch (episode_id, account_id) values ($1, $2) on conflict do nothing", [id, me.id]);
  const b = bucket();
  return r.kind !== "file" ? r.src : b ? link(b, "GET", r.src, 6 * 3600) : null;
}
export async function mark(sql: Sql, me: Account, id: string, c: R) {
  await sql.query(
    `insert into squad_watch as w (episode_id, account_id, spot, done, loved) select e.id, $2, coalesce($3::int, 0), coalesce($4::boolean, false), coalesce($5::boolean, false) from squad_episode e where e.id = $1 and not e.gone
     on conflict (episode_id, account_id) do update set spot = coalesce($3::int, w.spot), done = w.done or coalesce($4::boolean, false), loved = coalesce($5::boolean, w.loved), at = now()`,
    [id, me.id, typeof c.spot === "number" ? whole(c.spot, 86_400) : null, typeof c.done === "boolean" ? c.done : null, typeof c.loved === "boolean" ? c.loved : null]);
}
/** Where to put a new file. Only for Brent. */
export function newFile(kind: unknown): { put: string; src: string } | null {
  const b = bucket();
  const end = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-m4v": "m4v" }[String(kind)];
  if (!b || !end) return null;
  const src = `episodes/${randomUUID()}.${end}`;
  return { put: link(b, "PUT", src, 6 * 3600), src };
}
/** A YouTube or TikTok address, however it was copied. Short links are followed to the real one. */
export async function readLink(v: unknown, send: typeof fetch = fetch): Promise<{ kind: "youtube" | "tiktok"; src: string } | null> {
  let s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  if (s && !/^https?:\/\//i.test(s)) s = `https://${s}`;
  for (let i = 0; i < 4; i += 1) {
    let u: URL;
    try { u = new URL(s); } catch { return null; }
    const host = u.hostname.replace(/^(www|m)\./, "");
    if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
      const id = host === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([\w-]+)/.exec(u.pathname)?.[1];
      return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", src: id } : null;
    }
    if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) return null;
    const id = /\/video\/(\d{8,25})/.exec(u.pathname)?.[1];
    if (id) return { kind: "tiktok", src: id };
    try {
      const r = await send(u.toString(), { redirect: "manual", signal: AbortSignal.timeout(6000) });
      const to = r.headers.get("location");
      if (!to) return null;
      s = new URL(to, u).toString();
    } catch { return null; }
  }
  return null;
}
/**
 * The picture that goes with a pasted link, copied here once. Otherwise everybody's browser would be calling YouTube or TikTok just
 * by opening the app, and the privacy page says it doesn't.
 */
async function coverOf(sql: Sql, me: Account, v: { kind: string; src: string }, send: typeof fetch): Promise<string | null> {
  try {
    const wait = { signal: AbortSignal.timeout(6000) };
    let url = `https://i.ytimg.com/vi/${v.src}/hqdefault.jpg`;
    if (v.kind === "tiktok") {
      const o = (await (await send(`https://www.tiktok.com/oembed?url=${encodeURIComponent(`https://www.tiktok.com/@tiktok/video/${v.src}`)}`, wait)).json()) as { thumbnail_url?: string };
      url = o.thumbnail_url ?? "";
      if (!/^https:\/\/[\w.-]+\.tiktokcdn(-\w+)?\.com\//.test(url)) return null;
    }
    const r = await send(url, wait);
    const id = r.ok ? await saveMedia(sql, me, { data: Buffer.from(await r.arrayBuffer()).toString("base64") }) : null;
    return id === "slow down" ? null : id;
  } catch {
    return null;
  }
}
export async function saveEpisode(sql: Sql, me: Account, c: R, send: typeof fetch = fetch): Promise<string | { error: string }> {
  const id = uuid(c.id);
  const title = tidy(c.title, 100);
  const about = typeof c.about === "string" ? c.about.replace(/[\u0000-\u0009\u000b-\u001f]/g, " ").trim().slice(0, 1000) : ""; // eslint-disable-line no-control-regex
  if (!title) return { error: "title" };
  let made = id;
  if (id) {
    const r = await sql.query("update squad_episode set title = $2, about = $3, live = $4, poster_id = coalesce($5::uuid, poster_id), story_id = coalesce($6::uuid, story_id) where id = $1 and not gone returning id", [id, title, about, c.live === true, uuid(c.poster), uuid(c.story)]);
    if (!r.length) return { error: "nobody" };
  } else {
    const file = typeof c.src === "string" && FILE.test(c.src) ? c.src : "";
    const b = bucket();
    const from = file ? (b && (await there(b, file, send)) ? { kind: "file", src: file } : null) : await readLink(c.link, send);
    if (!from) return { error: file ? "file" : "link" };
    if (!uuid(c.story)) return { error: "story" };
    made = (await sql.query<{ id: string }>("insert into squad_episode (story_id, title, about, kind, src, poster_id, seconds, w, h, live) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) returning id", [uuid(c.story), title, about, from.kind, from.src, uuid(c.poster) ?? (from.kind === "file" ? null : await coverOf(sql, me, from, send)), whole(c.seconds, 86_400), whole(c.w, 9999), whole(c.h, 9999), c.live === true]))[0].id;
  }
  // Told once, the first time everybody can see it.
  if (c.live === true) {
    const s = (await sql.query<{ title: string }>("select s.title from squad_story s join squad_episode e on e.story_id = s.id where e.id = $1", [made]))[0];
    await cheer(sql, `episode:${made}`, { kind: "episode", what: title, more: s?.title }, `New in ${s?.title ?? "Stories"}: ${title}. Grab a chair, partners.`);
  }
  return String(made);
}
export async function dropEpisode(sql: Sql, id: string) {
  const r = (await sql.query<{ kind: string; src: string }>("update squad_episode set gone = true where id = $1 and not gone returning kind, src", [id]))[0];
  const b = bucket();
  if (r?.kind === "file" && b) await scrap(b, r.src);
  return Boolean(r);
}
export async function saveStory(sql: Sql, c: R): Promise<boolean> {
  const title = tidy(c.title, 80);
  if (!title) return false;
  const about = tidy(c.about, 600);
  const shelf = SHELVES.find((s) => s === c.shelf) ?? null;
  return (await (uuid(c.id) ? sql.query("update squad_story set title = $2, about = $3, poster_id = coalesce($4::uuid, poster_id), shelf = coalesce($5, shelf) where id = $1 and not gone returning id", [c.id, title, about, uuid(c.poster), shelf]) : sql.query("insert into squad_story (title, about, poster_id, place, shelf) values ($1, $2, $3, (select coalesce(max(place), 0) + 1 from squad_story), $4) returning id", [title, about, uuid(c.poster), shelf ?? "squad"]))).length > 0;
}
export const dropStory = async (sql: Sql, id: string) => (await sql.query("update squad_story set gone = true where id = $1 and not exists (select 1 from squad_episode where story_id = $1 and not gone) returning id", [id])).length > 0;
