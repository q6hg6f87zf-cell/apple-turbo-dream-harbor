import type { Sql } from "@/lib/db";
import { faceFor, tied, type Account } from "./accounts.server";
import { PIC } from "@/lib/live/faces.server";
import { SAID } from "@/lib/live/hear";
import { readLook, readProfile, tidy, type Mini } from "./shape";
import { engaged, type Fan, type Sent, type Span, type Sum, type Totals } from "./totals";

/** What really happened in a LIVE: who came, what they said, what they sent. Members only. */
export type RoomRow = { id: string; u: string | null; host: string; name: string; mini: Mini | null; face?: string; on: boolean; startedAt: string; endedAt: string | null; viewers: number; peak: number; likes: number; comments: number; shares: number; follows: number; gifts: number; coins: number; people: number; mine: boolean };
export type Guest = { key: string; name: string; at?: string; u?: string; mini?: Mini; face?: string; /** Their TikTok picture, if they've no page here. */ pic?: string; comments: number; likes: number; shares: number; follows: number; gifts: number; coins: number; me: boolean };
/** `handle` is their @ on TikTok, so two people with the same display name are never mixed up. */
export type Moment = { id: string; kind: "c" | "g" | "f" | "s"; name: string; at_?: string; u?: string; mini?: Mini; face?: string; pic?: string; host: boolean; body: string; coins: number; many: number; at: string };
export type Receipt = { room: RoomRow; crowd: [minute: number, viewers: number][]; guests: Guest[]; gifts: { name: string; pic: string; each: number; many: number; coins: number }[]; moments: Moment[]; more: boolean; /** There are more people than were sent. */ guestsMore: boolean; /** Only for whoever's LIVE it was: comments TikTok sent, how many had no name or number on them, and people here whose TikTok is private. */ sent?: { said: number; loose: number; shut: number }; /** Only for whoever's LIVE it was: TikTok's own running total, when it gave one. */ theirs?: number };
const num = (v: unknown) => Number(v ?? 0);
const iso = (v: string) => new Date(v).toISOString();
type R = Record<string, unknown>;
const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** Every shift keeps its own tally of what came down the line. This is the lot. */
const tallied = (heard: Record<string, unknown>) => { let said = 0, loose = 0; for (const h of Object.values(heard)) for (const [k, v] of Object.entries(obj(h))) { const [kind, how] = k.split("."); if (!SAID.has(kind)) continue; if (how) loose += num(v); else said += num(v); } return { said, loose }; };
const ROOM = `select r.session_id as id, r.host, (r.is_live and r.observed_at > now() - interval '2 minutes') as on, r.started_at::text as s, coalesce(r.ended_at, case when r.observed_at < now() - interval '2 minutes' then r.observed_at end)::text as e, r.viewers, r.peak, r.likes, r.comments, r.shares, r.follows, r.gifts, r.coins, r.theirs, r.heard, (select count(*) from live_guest g where g.session_id = r.session_id and g.shut) as shut,
    (select count(*) from live_guest g where g.session_id = r.session_id) as people, a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face, r.account_id is null as brent, r.account_id = $1 as mine
  from live_room r left join squad_account a on a.id = coalesce(r.account_id, (select id from squad_account where is_owner order by created_at limit 1))`;
const room = (r: R, me: Account): RoomRow => {
  const look = r.username ? readLook(r.page) : null;
  return { id: String(r.id), u: r.username ? String(r.username) : null, host: String(r.host), name: r.brent ? "Brent" : r.username ? readProfile(r.profile).callName : String(r.host), mini: look?.mini ?? null, face: look ? faceFor(look, r.face as string | null) : undefined, on: Boolean(r.on), startedAt: iso(String(r.s)), endedAt: r.e ? iso(String(r.e)) : null, viewers: num(r.viewers), peak: num(r.peak), likes: num(r.likes), comments: num(r.comments), shares: num(r.shares), follows: num(r.follows), gifts: num(r.gifts), coins: num(r.coins), people: num(r.people), mine: Boolean(r.brent ? me.owner : r.mine) };
};
export async function rooms(sql: Sql, me: Account, who: "brent" | "squad"): Promise<RoomRow[]> {
  return (await sql.query<R>(`${ROOM} where ${who === "brent" ? "r.account_id is null" : "r.account_id is not null and not a.banned"} order by r.started_at desc limit 40`, [me.id])).map((r) => room(r, me));
}
export async function roomsOn(sql: Sql, me: Account): Promise<RoomRow[]> {
  return (await sql.query<R>(`${ROOM} where r.is_live and r.observed_at > now() - interval '2 minutes' and r.account_id is not null and not a.banned order by r.viewers desc limit 12`, [me.id])).map((r) => room(r, me));
}
// Somebody hiding from the boards is hidden here too, except from themselves and whoever's LIVE it was.
const WHO = `left join squad_account a on ${tied("x.person_key")} and not a.banned`;
const HID = "(coalesce(a.hidden, false) and a.id <> $2)";
const shown = (r: R) => { const look = r.username && !r.hid ? readLook(r.page) : null; return { name: r.hid ? "A quiet star" : String(r.name), ...(r.handle && !r.hid ? { at: String(r.handle) } : {}), ...(look && { u: String(r.username), mini: look.mini, face: faceFor(look, r.face as string | null) }), ...(!look && r.pic && !r.hid ? { pic: String(r.pic) } : {}) }; };
export async function receipt(sql: Sql, me: Account, id: string, q: { before?: string; find?: string; kind?: string; /** The biggest first, not the latest. */ big?: boolean; /** Who showed up: only this count, a name or an @ to look for, and how many to send. */ by?: string; who?: string; many?: number } = {}): Promise<Receipt | null> {
  const r = (await sql.query<R>(`${ROOM} where r.session_id = $2`, [me.id, id]))[0];
  if (!r) return null;
  const top = room(r, me);
  const all = top.mine;
  const hid = all ? "false" : HID;
  const by = (["coins", "comments", "likes", "shares", "follows"] as const).find((x) => x === q.by);
  const most = Math.max(10, Math.min(2000, Math.trunc(q.many ?? 300) || 300));
  const seek = tidy(q.who, 40).replace(/^@/, "").replace(/[%_\\]/g, "");
  const kinds = q.kind === "c" || q.kind === "g" || q.kind === "f" || q.kind === "s" ? [q.kind] : ["c", "g", "f", "s"];
  const [crowd, guests, gifts, moments] = await Promise.all([
    q.before ? [] : sql.query<R>("select extract(epoch from at - $2::timestamptz) / 60 as m, viewers from live_crowd where session_id = $1 order by at", [id, top.startedAt]),
    q.before ? [] : sql.query<R>(`select x.*, a.username, a.page, a.id = $2 as me, ${hid} as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face, ${PIC("x.person_key")} from live_guest x ${WHO} where x.session_id = $1 and $2::uuid is not null and ($3 = '' or ((x.name ilike '%' || $3 || '%' or x.handle ilike '%' || $3 || '%') and not ${hid}))${by ? ` and x.${by} > 0` : ""} order by ${by ? `x.${by} desc, ` : ""}x.coins desc, x.comments desc, x.likes desc, x.shares desc, x.first_at limit ${most + 1}`, [id, me.id, seek]),
    q.before ? [] : sql.query<R>("select gift as name, max(pic) as pic, max(each) as each, sum(many) as many, sum(coins) as coins from live_gift where session_id = $1 and to_name is null group by gift order by sum(coins) desc, sum(many) desc limit 60", [id]),
    sql.query<R>(`select x.*, x.at::text as t, a.username, a.page, ${hid} as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face, ${PIC("x.person_key")} from live_moment x ${WHO}
      where x.session_id = $1 and x.kind = any($3::text[]) and ($4::timestamptz is null or x.at < $4::timestamptz) and ($5 = '' or (x.body ilike '%' || $5 || '%' or (x.name ilike '%' || $5 || '%' and not ${hid}))) and $2::uuid is not null order by ${q.big ? "x.coins desc, " : ""}x.at desc, x.id desc limit 81`,
    [id, me.id, kinds, q.before && !Number.isNaN(Date.parse(q.before)) ? q.before : null, tidy(q.find, 60).replace(/[%_\\]/g, "")]),
  ]);
  return {
    room: top, crowd: crowd.map((c) => [Math.round(num(c.m)), num(c.viewers)]),
    guestsMore: guests.length > most, ...(all && Object.keys(obj(r.heard)).length && { sent: { ...tallied(obj(r.heard)), shut: num(r.shut) } }),
    guests: guests.slice(0, most).map((g, i): Guest => ({ key: `${i}`, ...shown(g), comments: num(g.comments), likes: num(g.likes), shares: num(g.shares), follows: num(g.follows), gifts: num(g.gifts), coins: num(g.coins), me: Boolean(g.me) })),
    gifts: gifts.map((g) => ({ name: String(g.name), pic: String(g.pic ?? ""), each: num(g.each), many: num(g.many), coins: num(g.coins) })),
    moments: moments.slice(0, 80).map((m): Moment => ({ id: String(m.id), kind: m.kind as Moment["kind"], ...told(m), host: Boolean(m.host), body: String(m.body), coins: num(m.coins), many: num(m.many), at: iso(String(m.t)) })),
    more: moments.length > 80, ...(all && num(r.theirs) > 0 && { theirs: num(r.theirs) }),
  };
}
/** A handful of what was typed, from the parts of a LIVE where the chat was busiest, and when those were. */
export async function commentsOf(sql: Sql, me: Account, id: string, start: string, mine: boolean) {
  const hid = mine ? "false" : HID;
  const [busy, chat] = await Promise.all([
    sql.query<R>("select floor(extract(epoch from at - $2::timestamptz) / 600) as b, min(at)::text as t, count(*) as many from live_moment where session_id = $1 and kind = 'c' group by 1 having count(*) > 4 order by count(*) desc limit 3", [id, start]),
    sql.query<R>(`with c as (select x.*, floor(extract(epoch from x.at - $3::timestamptz) / 600) as b from live_moment x where x.session_id = $1 and x.kind = 'c' and length(x.body) between 5 and 240),
      q as (select b, row_number() over (order by count(*) desc) as r from c group by b),
      p as (select c.*, q.r, row_number() over (partition by c.b order by c.host desc, length(c.body) > 14 desc, md5(c.id)) as k from c join q using (b))
      select x.*, x.at::text as t, a.username, a.page, ${hid} as hid, null as face from p x ${WHO} where x.r <= 6 and x.k <= 11 and $2::uuid is not null order by x.at, x.id limit 60`, [id, me.id, start]),
  ]);
  return { busy: busy.map((b) => ({ at: iso(String(b.t)), many: num(b.many) })), chat: chat.map((c) => ({ at: iso(String(c.t)), name: shown(c).name, host: Boolean(c.host), body: String(c.body) })) };
}
/** A moment has its own "at", which is when. */
const told = (r: R) => { const { at: at_, ...rest } = shown(r); return { ...rest, ...(at_ && { at_ }) }; };

/** Whose LIVEs: Brent's own are the ones with no account on them. */
const MINE = (me: Account) => (me.owner ? "(l.account_id is null or l.account_id = $1)" : "l.account_id = $1");
const IN = "l.started_at >= ($2::date)::timestamp at time zone $4 and l.started_at < ($3::date + 1)::timestamp at time zone $4";
const LONG = "greatest(1, round(extract(epoch from coalesce(l.ended_at, l.observed_at) - l.started_at) / 60))";
async function sumOf(sql: Sql, me: Account, from: string, to: string, tz: string): Promise<Sum> {
  const a = [me.id, from, to, tz];
  const [r, p] = await Promise.all([
    sql.query<R>(`select count(*) as lives, sum(${LONG}) as minutes, sum(l.comments) as comments, sum(l.likes) as likes, sum(l.shares) as shares, sum(l.follows) as follows, sum(l.gifts) as gifts, sum(l.coins) as coins, max(l.peak) as peak from live_room l where ${MINE(me)} and ${IN}`, a),
    sql.query<R>(`with here as (select g.person_key, sum(g.coins) as coins from live_guest g join live_room l on l.session_id = g.session_id where ${MINE(me)} and ${IN} group by g.person_key)
      select count(*) as people, count(*) filter (where coins > 0) as givers, count(*) filter (where not exists (select 1 from live_guest g join live_room l on l.session_id = g.session_id where g.person_key = here.person_key and ${MINE(me)} and l.started_at < ($2::date)::timestamp at time zone $4)) as fresh from here`, a),
  ]);
  const x = { ...r[0], ...p[0] };
  return { lives: num(x.lives), minutes: num(x.minutes), people: num(x.people), fresh: num(x.fresh), comments: num(x.comments), likes: num(x.likes), shares: num(x.shares), follows: num(x.follows), gifts: num(x.gifts), coins: num(x.coins), givers: num(x.givers), peak: num(x.peak) };
}
/** Everything that happened across somebody's own LIVEs, between two dates. A LIVE that runs past midnight belongs to the day it started. */
export async function totals(sql: Sql, me: Account, s: Span): Promise<Totals> {
  const a = [me.id, s.from, s.to, s.tz];
  const [sum, was, days, fans, gifts, joined, lives, since] = await Promise.all([
    sumOf(sql, me, s.from, s.to, s.tz), sumOf(sql, me, s.was.from, s.was.to, s.tz),
    sql.query<R>(`select to_char(l.started_at at time zone $4, 'YYYY-MM-DD') as d, extract(dow from min(l.started_at) at time zone $4) as wd, count(*) as lives, sum(${LONG}) as minutes, sum(l.comments) as comments, sum(l.likes) as likes, sum(l.follows) as follows, sum(l.coins) as coins, max(l.peak) as peak,
      sum((select count(*) from live_guest g where g.session_id = l.session_id)) as people from live_room l where ${MINE(me)} and ${IN} group by 1 order by 1`, a),
    sql.query<R>(`with x as (select g.person_key, (array_agg(g.name order by g.last_at desc))[1] as name, max(g.handle) as handle, sum(g.coins) as coins, sum(g.gifts) as gifts, sum(g.comments) as comments, sum(g.likes) as likes, sum(g.shares) as shares, sum(g.follows) as follows, count(*) as lives, max(g.best) as best, max(g.last_at)::text as last
        from live_guest g join live_room l on l.session_id = g.session_id where ${MINE(me)} and ${IN} group by g.person_key)
      select x.*, a.username, a.page, false as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face, ${PIC("x.person_key")},
        not exists (select 1 from live_guest g join live_room l on l.session_id = g.session_id where g.person_key = x.person_key and ${MINE(me)} and l.started_at < ($2::date)::timestamp at time zone $4) as fresh
      from x left join squad_account a on ${tied("x.person_key")} and not a.banned and not a.hidden order by x.coins desc, x.comments desc, x.likes desc limit 1000`, a),
    sql.query<R>(`select g.gift as name, max(g.pic) as pic, max(g.each) as each, sum(g.many) as many, sum(g.coins) as coins from live_gift g join live_room l on l.session_id = g.session_id where g.to_name is null and ${MINE(me)} and ${IN} group by g.gift order by sum(g.coins) desc, sum(g.many) desc limit 100`, a),
    sql.query<R>(`select distinct on (m.person_key) m.name, m.handle, m.at::text as t, a.username from live_moment m join live_room l on l.session_id = m.session_id left join squad_account a on ${tied("m.person_key")} and not a.banned and not a.hidden where m.kind = 'f' and ${MINE(me)} and ${IN} order by m.person_key, m.at limit 2000`, a),
    sql.query<R>(`select l.*, ${LONG} as minutes, l.started_at::text as s, (select count(*) from live_guest g where g.session_id = l.session_id) as people from live_room l where ${MINE(me)} and ${IN} order by l.started_at desc limit 400`, a),
    sql.query<R>(`select to_char(min(l.started_at) at time zone $2, 'YYYY-MM-DD') as d from live_room l where ${MINE(me)}`, [me.id, s.tz]),
  ]);
  const week = new Map<number, Totals["week"][number]>();
  for (const d of days) { const w = week.get(num(d.wd)) ?? { wd: num(d.wd), lives: 0, coins: 0, people: 0, peak: 0 }; w.lives += num(d.lives); w.coins += num(d.coins); w.people += num(d.people); w.peak = Math.max(w.peak, num(d.peak)); week.set(w.wd, w); }
  return {
    from: s.from, to: s.to, tz: s.tz, sum, was: was.lives ? was : null, since: since[0]?.d ? String(since[0].d) : null,
    days: days.map((d) => ({ d: String(d.d), lives: num(d.lives), minutes: num(d.minutes), comments: num(d.comments), likes: num(d.likes), follows: num(d.follows), coins: num(d.coins), people: num(d.people), peak: num(d.peak) })),
    fans: fans.map((f, i): Fan => { const v = { comments: num(f.comments), likes: num(f.likes), shares: num(f.shares), follows: num(f.follows), lives: num(f.lives) }; return { key: `${i}`, at: "", ...shown(f), ...v, coins: num(f.coins), gifts: num(f.gifts), best: num(f.best), last: iso(String(f.last)), fresh: Boolean(f.fresh), score: engaged(v) }; }),
    gifts: gifts.map((g) => ({ name: String(g.name), pic: String(g.pic ?? ""), each: num(g.each), many: num(g.many), coins: num(g.coins) })),
    joined: joined.map((j) => ({ name: String(j.name), at: String(j.handle ?? ""), ...(j.username ? { u: String(j.username) } : {}), when: iso(String(j.t)) })).sort((x, y) => y.when.localeCompare(x.when)).slice(0, 500),
    lives: lives.map((l) => ({ id: String(l.session_id), startedAt: iso(String(l.s)), minutes: num(l.minutes), people: num(l.people), peak: num(l.peak), comments: num(l.comments), likes: num(l.likes), follows: num(l.follows), shares: num(l.shares), gifts: num(l.gifts), coins: num(l.coins) })),
    week: [...week.values()].sort((x, y) => x.wd - y.wd),
  };
}
/** Every gift, one line each: who, what, how many, what it cost and when. */
export async function ledger(sql: Sql, me: Account, s: Span, q: { by: string; find: string; from: number; all: boolean }): Promise<{ sent: Sent[]; more: boolean }> {
  const most = q.all ? 20_000 : 60;
  const order = { coins: "g.coins desc, g.at desc", each: "g.each desc, g.at desc", many: "g.many desc, g.at desc", old: "g.at" }[q.by] ?? "g.at desc";
  const rows = await sql.query<R>(`select g.*, g.at::text as t, a.username from live_gift g join live_room l on l.session_id = g.session_id left join squad_account a on ${tied("g.person_key")} and not a.banned and not a.hidden
    where ${MINE(me)} and ${IN} and ($5 = '' or g.name ilike '%' || $5 || '%' or g.handle ilike '%' || $5 || '%' or g.gift ilike '%' || $5 || '%') order by ${order}, g.id limit ${most + 1} offset $6::int`,
  [me.id, s.from, s.to, s.tz, tidy(q.find, 60).replace(/^@/, "").replace(/[%_\\]/g, ""), Math.max(0, Math.min(100_000, Math.trunc(q.from)))]);
  return { more: rows.length > most, sent: rows.slice(0, most).map((g) => ({ id: String(g.id), at: iso(String(g.t)), name: String(g.name), handle: String(g.handle), ...(g.username ? { u: String(g.username) } : {}), gift: String(g.gift), pic: String(g.pic), each: num(g.each), many: num(g.many), coins: num(g.coins), to: g.to_name ? String(g.to_name) : null, live: String(g.session_id), going: !g.done })) };
}
/** The host can take a LIVE's receipts down for good. */
export async function dropRoom(sql: Sql, me: Account, id: string) {
  return (await sql.query("delete from live_room where session_id = $1 and (account_id = $2 or ($3 and account_id is null)) returning session_id", [id, me.id, me.owner])).length > 0;
}
