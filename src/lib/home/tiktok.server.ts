import { createHash } from "node:crypto";
import type { Sql } from "@/lib/db";
import { liveKey } from "@/lib/live/ear.server";
import { PIC, picture } from "@/lib/live/faces.server";
import { address, keyOf } from "@/lib/live/hear";
import { allow, putSetting, setting, type Account } from "./accounts.server";
import { CARD_HOURS, CARDS_A_DAY, CARDS_EACH, HANDLE, readTikTok, type Shown, type TikTok } from "./tiktok";

/**
 * Somebody in the Standings with no page here: what TikTok shows about them, and a way to follow them there.
 * Only people Tyrone has met in a LIVE can be asked about, by the key the Standings already use, so this can't be used to look up
 * anybody else. Whoever's hiding from the boards has no card.
 */
type Row = { name: string; handle: string; hid: boolean; u: string | null; pic: string | null; state: "ok" | "quiet" | "gone" | null; card: (Shown & { held?: boolean }) | null; stamp: string | null; asked: string | null; at: string | null; old: boolean; grade: number | null; points: unknown; comments: unknown; likes: unknown; shares: unknown; lives: unknown; rank: unknown };
const KEY = /^moon_[0-9a-f]{18}$/;
type Ask = (handle: string, key: string) => Promise<{ status: number; body: unknown }>;
const asked: Ask = async (handle, key) => {
  const r = await fetch(`https://api.eulerstream.com/tiktok/users/${encodeURIComponent(handle)}/profile`, { headers: { "x-api-key": key, accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(9_000) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const perDay = () => Math.max(0, Number(process.env.TIKTOK_CARDS_A_DAY ?? CARDS_A_DAY) || 0);

/** People on the other side of a battle count as met too. Their names come from the battle. */
const MET = `select x.name, x.handle from (select name, handle, updated_at as at from squad_person where person_key = $1
    union all select s.v ->> 'n', s.v ->> 'u', b.started_at from live_battle b, jsonb_array_elements(b.sides) s (v) where s.v ->> 'k' = $1
    union all select g.name, g.handle, g.last_at from live_guest g where g.person_key = $1) x order by x.handle = '', x.at desc limit 1`;
async function look(sql: Sql, key: string): Promise<Row | null> {
  return (await sql.query<Row>(`with met as (${MET})
    select met.name, met.handle, (exists (select 1 from squad_account a where a.person_key = $1 and (a.hidden or a.banned)) or exists (select 1 from squad_member m where m.person_key = $1 and m.hidden)) as hid,
      (select a.username from squad_account a where a.person_key = $1 and a.met_at is not null and not a.banned limit 1) as u, ${PIC("$1::text")},
      c.state, c.card, c.stamp, c.handle as asked, c.at::text as at, coalesce(c.at < now() - make_interval(hours => $2::int), true) as old, g.level as grade, r.points, r.comments, r.likes, r.shares, r.lives,
      (select count(*) + 1 from squad_board_row z where z.period = 'all' and z.points > r.points) as rank
    from met left join tiktok_card c on c.person_key = $1 left join live_grade g on g.person_key = $1 left join squad_board_row r on r.period = 'all' and r.person_key = $1`, [key, CARD_HOURS]))[0] ?? null;
}
export async function tiktokCard(sql: Sql, me: Account, key: string, ask: Ask = asked, get = picture): Promise<TikTok | { u: string } | null> {
  if (!KEY.test(key)) return null;
  let r = await look(sql, key);
  if (!r || r.hid) return null;
  if (r.u) return { u: r.u };
  const at = HANDLE.test(r.handle) ? r.handle : "";
  // Nothing kept, or it's a day old, or they've changed their name since.
  if (at && (r.old || r.asked !== at) && liveKey() && (await allow(sql, `tiktok:${me.id}`, CARDS_EACH, 1440)) && (await allow(sql, "tiktok:everybody", perDay(), 1440))) {
    if (await refresh(sql, key, at, ask, get)) r = (await look(sql, key)) ?? r;
  }
  const same = r.asked === at && r.state !== null;
  const c = same && r.state === "ok" ? r.card : null;
  // One TikTok holds back gets a name and nothing else: no picture, and no door to them.
  const held = same && r.state === "quiet" && r.card?.held === true;
  const on = await gradesOn(sql);
  const n = (v: number | null | undefined) => (typeof v === "number" ? v : undefined);
  return {
    key, name: r.name || (at ? `@${at}` : "Somebody"), at: held ? "" : at, state: !at ? "quiet" : same ? r.state! : "wait", ...(r.pic && !held && { pic: r.pic }), ...(c && r.stamp && { big: `${key}.${r.stamp}` }),
    ...(c && { ...(c.bio && { bio: c.bio }), ...(c.tick && { tick: true }), followers: n(c.followers), following: n(c.following), likes: n(c.likes), videos: n(c.videos), seen: new Date(r.at!).toISOString() }),
    ...(on && r.grade ? { grade: r.grade } : {}), ...(r.lives !== null && r.lives !== undefined ? { here: { points: Number(r.points), comments: Number(r.comments), likes: Number(r.likes), shares: Number(r.shares), lives: Number(r.lives), rank: Number(r.rank) } } : {}),
  };
}
/** True if there's something new to read. An answer that's no answer leaves whatever we had. */
async function refresh(sql: Sql, key: string, at: string, ask: Ask, get: typeof picture): Promise<boolean> {
  const got = await ask(at, liveKey()).then((a) => readTikTok(a.status, a.body, at)).catch(() => ({ state: "wait" }) as const);
  if (got.state === "wait") return false;
  // The name's been picked up by somebody else. TikTok's number for a person never changes, and our key's made from it.
  const other = got.state === "ok" && Boolean(got.id) && keyOf(got.id) !== key && key !== looseKey(at);
  const state = other ? "gone" : got.state;
  const pic = state === "ok" && got.state === "ok" ? address(got.pic) : "";
  const body = pic ? await get(pic, 400_000).catch(() => null) : null;
  await sql.query(`insert into tiktok_card (person_key, handle, state, card, mime, body, stamp) values ($1, $2, $3, $4::jsonb, $5, decode($6, 'base64'), $7)
    on conflict (person_key) do update set handle = excluded.handle, state = excluded.state, card = excluded.card, mime = excluded.mime, body = excluded.body, stamp = excluded.stamp, at = now()`,
  [key, at, state, JSON.stringify(state === "ok" && got.state === "ok" ? got.card : got.state === "quiet" && got.held ? { held: true } : {}), body?.mime ?? null, body ? body.body.toString("base64") : null, body ? createHash("sha256").update(body.body).digest("hex").slice(0, 12) : ""]);
  return true;
}
/** Somebody TikTok only ever sent by their @ has a key made from that, so there's no number to check against. */
const looseKey = (at: string) => `moon_${createHash("sha256").update(`at:${at}`).digest("hex").slice(0, 18)}`;

/** The bigger copy of their picture. Nobody who's hiding has one. */
export async function loadBig(sql: Sql, key: string): Promise<{ mime: string; body: Uint8Array<ArrayBuffer> } | null> {
  if (!KEY.test(key)) return null;
  const r = (await sql.query<{ mime: string; body: string }>(`select c.mime, encode(c.body, 'base64') as body from tiktok_card c where c.person_key = $1 and c.state = 'ok' and c.body is not null
    and not exists (select 1 from squad_account a where a.person_key = c.person_key and (a.hidden or a.banned)) and not exists (select 1 from squad_member m where m.person_key = c.person_key and m.hidden)`, [key]))[0];
  return r ? { mime: r.mime, body: new Uint8Array(Buffer.from(r.body, "base64")) } : null;
}

// ---- gifter levels ----
/** Off until a real LIVE has shown that the levels coming in are the right ones, same as the Fan Club. */
export const gradesOn = async (sql: Sql): Promise<boolean> => (await setting<{ on?: boolean }>(sql, "gifter-levels"))?.on === true;
export const saveGrades = (sql: Sql, on: boolean) => putSetting(sql, "gifter-levels", { on });
export type GradeDesk = { on: boolean; people: { name: string; at: string; level: number; u?: string }[]; total: number; last: { at: string; heard: Record<string, number> } | null };
/** For Brent to hold up against TikTok before he switches it on. */
export async function gradeDesk(sql: Sql): Promise<GradeDesk> {
  const [on, people, total, last] = await Promise.all([
    gradesOn(sql),
    sql.query<{ name: string; handle: string; level: number; u: string | null }>("select p.name, p.handle, g.level, a.username as u from live_grade g join squad_person p on p.person_key = g.person_key left join squad_account a on a.person_key = g.person_key and a.met_at is not null and not a.banned where not coalesce(a.hidden, false) and not exists (select 1 from squad_member m where m.person_key = g.person_key and m.hidden) order by g.at desc limit 30"),
    sql.query<{ n: unknown }>("select count(*) as n from live_grade"),
    sql.query<{ at: string; fans: Record<string, Record<string, number>> }>("select started_at::text as at, fans from live_room where account_id is null and fans <> '{}' order by started_at desc limit 1"),
  ]);
  const heard: Record<string, number> = {};
  for (const shift of Object.values(last[0]?.fans ?? {})) for (const [k, v] of Object.entries(shift)) if (k.startsWith("grade")) heard[k] = (heard[k] ?? 0) + Number(v);
  return { on, total: Number(total[0]?.n ?? 0), people: people.map((p) => ({ name: p.name, at: p.handle, level: p.level, ...(p.u && { u: p.u }) })), last: last[0] ? { at: new Date(last[0].at).toISOString(), heard } : null };
}
