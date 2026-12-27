import type { Sql } from "@/lib/db";
import { faceFor, type Account } from "./accounts.server";
import { readLook, readProfile, tidy, type Mini } from "./shape";

/** What really happened in a LIVE: who came, what they said, what they sent. Members only. */
export type RoomRow = { id: string; u: string | null; host: string; name: string; mini: Mini | null; face?: string; on: boolean; startedAt: string; endedAt: string | null; viewers: number; peak: number; likes: number; comments: number; shares: number; follows: number; gifts: number; coins: number; people: number; mine: boolean };
export type Guest = { key: string; name: string; u?: string; mini?: Mini; face?: string; comments: number; likes: number; shares: number; follows: number; gifts: number; coins: number; me: boolean };
export type Moment = { id: string; kind: "c" | "g" | "f" | "s"; name: string; u?: string; mini?: Mini; face?: string; host: boolean; body: string; coins: number; many: number; at: string };
export type Receipt = { room: RoomRow; crowd: [minute: number, viewers: number][]; guests: Guest[]; gifts: { name: string; many: number; coins: number }[]; moments: Moment[]; more: boolean };
const num = (v: unknown) => Number(v ?? 0);
const iso = (v: string) => new Date(v).toISOString();
type R = Record<string, unknown>;
const ROOM = `select r.session_id as id, r.host, (r.is_live and r.observed_at > now() - interval '2 minutes') as on, r.started_at::text as s, coalesce(r.ended_at, case when r.observed_at < now() - interval '2 minutes' then r.observed_at end)::text as e, r.viewers, r.peak, r.likes, r.comments, r.shares, r.follows, r.gifts, r.coins,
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
const WHO = "left join squad_account a on a.person_key = x.person_key and not a.banned";
const HID = "(coalesce(a.hidden, false) and a.id <> $2)";
const shown = (r: R) => { const look = r.username && !r.hid ? readLook(r.page) : null; return { name: r.hid ? "A quiet star" : String(r.name), ...(look && { u: String(r.username), mini: look.mini, face: faceFor(look, r.face as string | null) }) }; };
export async function receipt(sql: Sql, me: Account, id: string, q: { before?: string; find?: string; kind?: string } = {}): Promise<Receipt | null> {
  const r = (await sql.query<R>(`${ROOM} where r.session_id = $2`, [me.id, id]))[0];
  if (!r) return null;
  const top = room(r, me);
  const all = top.mine;
  const hid = all ? "false" : HID;
  const kinds = q.kind === "c" || q.kind === "g" || q.kind === "f" || q.kind === "s" ? [q.kind] : ["c", "g", "f", "s"];
  const [crowd, guests, gifts, moments] = await Promise.all([
    q.before ? [] : sql.query<R>("select extract(epoch from at - $2::timestamptz) / 60 as m, viewers from live_crowd where session_id = $1 order by at", [id, top.startedAt]),
    q.before ? [] : sql.query<R>(`select x.*, a.username, a.page, a.id = $2 as me, ${hid} as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face from live_guest x ${WHO} where x.session_id = $1 and $2::uuid is not null order by x.coins desc, x.comments desc, x.likes desc limit 300`, [id, me.id]),
    q.before ? [] : sql.query<R>("select body as name, sum(many) as many, sum(coins) as coins from live_moment where session_id = $1 and kind = 'g' group by body order by sum(coins) desc, sum(many) desc limit 60", [id]),
    sql.query<R>(`select x.*, x.at::text as t, a.username, a.page, ${hid} as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face from live_moment x ${WHO}
      where x.session_id = $1 and x.kind = any($3::text[]) and ($4::timestamptz is null or x.at < $4::timestamptz) and ($5 = '' or (x.body ilike '%' || $5 || '%' or (x.name ilike '%' || $5 || '%' and not ${hid}))) and $2::uuid is not null order by x.at desc, x.id desc limit 81`,
    [id, me.id, kinds, q.before && !Number.isNaN(Date.parse(q.before)) ? q.before : null, tidy(q.find, 60).replace(/[%_\\]/g, "")]),
  ]);
  return {
    room: top, crowd: crowd.map((c) => [Math.round(num(c.m)), num(c.viewers)]),
    guests: guests.map((g, i): Guest => ({ key: `${i}`, ...shown(g), comments: num(g.comments), likes: num(g.likes), shares: num(g.shares), follows: num(g.follows), gifts: num(g.gifts), coins: num(g.coins), me: Boolean(g.me) })),
    gifts: gifts.map((g) => ({ name: String(g.name), many: num(g.many), coins: num(g.coins) })),
    moments: moments.slice(0, 80).map((m): Moment => ({ id: String(m.id), kind: m.kind as Moment["kind"], ...shown(m), host: Boolean(m.host), body: String(m.body), coins: num(m.coins), many: num(m.many), at: iso(String(m.t)) })),
    more: moments.length > 80,
  };
}
/** The host can take a LIVE's receipts down for good. */
export async function dropRoom(sql: Sql, me: Account, id: string) {
  return (await sql.query("delete from live_room where session_id = $1 and (account_id = $2 or ($3 and account_id is null)) returning session_id", [id, me.id, me.owner])).length > 0;
}
