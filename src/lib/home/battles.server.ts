import type { Sql } from "@/lib/db";
import { PIC } from "@/lib/live/faces.server";
import { faceFor, tied, type Account } from "./accounts.server";
import { parts, recordOf, rivalsOf, type Battle, type Beat, type Hand, type Record_, type Rival, type Side, type State, type Won, type Whole } from "./battles";
import { gradesOn } from "./tiktok.server";
import { readLook, readProfile } from "./shape";

/** The battles half of the database. The rules are in battles.ts, and live_battle is filled by the listener. Members only. */
type R = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const iso = (v: unknown) => new Date(String(v)).toISOString();
type Kept = { k: string; n: string; u: string; t: string; s: number; me: boolean; ours: boolean };
/** Once the bell's gone and nobody's heard how it ended, it's over. Twenty seconds covers a slow message. */
const ON = "(b.state = 'on' and r.is_live and r.observed_at > now() - interval '2 minutes' and coalesce(b.ends_at + interval '20 seconds', b.observed_at + interval '3 minutes') > now())";
const SELECT = `select b.id, b.session_id as live, b.sort, case when b.state = 'on' and not ${ON} then 'over' else b.state end as state, b.won, b.started_at::text as s, b.ends_at::text as e, b.ended_at::text as z, b.ours, b.theirs, b.sides, b.battle_id as bid,
    r.account_id is null as brent, r.account_id, a.username, a.profile, a.page, a.hidden, (select f.stamp from squad_face f where f.account_id = a.id) as face
  from live_battle b join live_room r on r.session_id = b.session_id left join squad_account a on a.id = coalesce(r.account_id, (select id from squad_account where is_owner order by created_at limit 1))
  where (a.id is null or not a.banned)`;

/** Who the hosts are here, if they're anybody here. A rival who's hiding from the boards is hidden in this as well. */
async function dressed(sql: Sql, me: Account, rows: R[]): Promise<Battle[]> {
  const keys = [...new Set(rows.flatMap((r) => (r.sides as Kept[]).map((s) => s.k)))];
  const known = new Map((keys.length ? await sql.query<R>(`select k.k, a.id, a.username, a.page, a.profile, a.met_at is not null as met, coalesce(a.hidden, false) or coalesce(a.banned, false) or exists (select 1 from squad_member m where m.person_key = k.k and m.hidden) as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face, ${PIC("k.k")}
    from unnest($1::text[]) k (k) left join squad_account a on a.person_key = k.k`, [keys]) : []).map((r) => [String(r.k), r]));
  return rows.map((r): Battle => {
    const mine = r.brent ? me.owner : r.account_id === me.id;
    const host = r.username ? { u: String(r.username), look: readLook(r.page), name: r.brent ? "Brent" : readProfile(r.profile).callName } : null;
    const sides = (r.sides as Kept[]).map((s): Side => {
      const base = { key: s.k, team: s.t, ours: Boolean(s.ours), host: Boolean(s.me), score: num(s.s) };
      // Whoever's LIVE it is switched this on for themselves, under their own name.
      if (s.me && host) return { ...base, name: host.name, at: s.u, u: host.u, mini: host.look.mini, face: faceFor(host.look, r.face as string | null) };
      const k = known.get(s.k);
      if (k?.hid && k.id !== me.id) return { ...base, name: "A quiet star" };
      const look = k?.met ? readLook(k.page) : null;
      return { ...base, name: s.n || (s.u ? `@${s.u}` : ""), ...(s.u && { at: s.u }), ...(look ? { u: String(k!.username), mini: look.mini, face: faceFor(look, k!.face as string | null) } : k?.pic ? { pic: String(k.pic) } : {}) };
    });
    // Whoever's LIVE it is goes first, then their teammates, then everybody else from the top.
    sides.sort((a, b) => Number(b.host) - Number(a.host) || Number(b.ours) - Number(a.ours) || b.score - a.score);
    const state = r.state as State;
    return { id: String(r.id), live: String(r.live), sort: r.sort as Battle["sort"], state, won: state === "over" ? (r.won as Won) : "", startedAt: iso(r.s), endsAt: r.e ? iso(r.e) : null, endedAt: state === "on" ? null : iso(r.z ?? r.e ?? r.s), ours: num(r.ours), theirs: num(r.theirs), sides, mine };
  });
}
/** When two people here fight each other, both LIVEs wrote it down. Once is enough in a list of everybody's: yours if it's yours. */
const once = (rows: R[], me: Account) => { const seen = new Map<string, R>(); for (const r of rows) { const was = seen.get(String(r.bid)); const mine = r.brent ? me.owner : r.account_id === me.id; if (!was || mine) seen.set(String(r.bid), r); } return rows.filter((r) => seen.get(String(r.bid)) === r); };

export type Arena = { /** The server's clock, so every countdown's the same. */ now: number; on: Battle[]; squad: Battle[]; mine: Battle[]; record: Record_; rivals: Rival[]; /** Everybody here whose battles have been watched, best record first. */ table: { u: string; name: string; side: Side; record: Record_ }[] };
export async function arena(sql: Sql, me: Account): Promise<Arena> {
  const [all, own] = await Promise.all([
    sql.query<R>(`${SELECT} and b.started_at > now() - interval '60 days' order by b.started_at desc limit 300`),
    sql.query<R>(`${SELECT} and (r.account_id = $1 or ($2 and r.account_id is null)) order by b.started_at desc limit 400`, [me.id, me.owner]),
  ]);
  const [squad, mine] = await Promise.all([dressed(sql, me, all), dressed(sql, me, own)]);
  const ids = new Set(once(all, me).map((r) => String(r.id)));
  const hosts = new Map<string, Battle[]>();
  for (const b of squad) { const h = b.sides.find((s) => s.host); if (h?.u) hosts.set(h.u, [...(hosts.get(h.u) ?? []), b]); }
  return {
    now: Date.now(), on: squad.filter((b) => b.state === "on" && ids.has(b.id)), squad: squad.filter((b) => b.state !== "on" && ids.has(b.id)).slice(0, 60), mine: mine.filter((b) => b.state !== "on").slice(0, 200),
    record: recordOf(mine), rivals: rivalsOf(mine).slice(0, 30),
    table: [...hosts].map(([u, bs]) => { const side = bs[0].sides.find((s) => s.host)!; return { u, name: side.name, side, record: recordOf(bs) }; }).filter((t) => t.record.fought).sort((a, b) => b.record.won - a.record.won || a.record.lost - b.record.lost),
  };
}
/** Just the ones that are on, for while somebody's watching. */
export const fighting = async (sql: Sql, me: Account): Promise<Battle[]> => dressed(sql, me, once(await sql.query<R>(`${SELECT} and ${ON} order by b.started_at desc limit 12`), me));
export const anyFight = async (sql: Sql): Promise<boolean> => (await sql.query(`select 1 from live_battle b join live_room r on r.session_id = b.session_id left join squad_account a on a.id = r.account_id where (a.id is null or not a.banned) and ${ON} limit 1`)).length > 0;

const MOST_HANDS = 60;
export async function battle(sql: Sql, me: Account, id: string): Promise<(Whole & { now: number }) | null> {
  const r = (await sql.query<R>(`${SELECT} and b.id = $1`, [id]))[0];
  if (!r) return null;
  const top = (await dressed(sql, me, [r]))[0];
  const until = top.state === "on" ? null : top.endsAt && top.endedAt && top.endsAt < top.endedAt ? top.endsAt : top.endedAt;
  const hid = top.mine ? "false" : "((coalesce(a.hidden, false) or coalesce(m.hidden, false)) and a.id is distinct from $2)";
  const [beats, hands, heard, grades] = await Promise.all([
    sql.query<{ beats: Record<string, [number, number]> }>("select beats from live_battle where id = $1", [id]),
    sql.query<R>(`with g as (select person_key, max(name) as name, max(handle) as handle, sum(many) as gifts from live_gift where session_id = $3 and to_name is null and at >= $4::timestamptz and ($5::timestamptz is null or at <= $5::timestamptz + interval '3 seconds') group by person_key),
        x as (select coalesce(h.person_key, g.person_key) as person_key, coalesce(nullif(h.name, ''), g.name, '') as name, coalesce(nullif(h.handle, ''), g.handle, '') as handle, coalesce(h.comments, 0) as comments, coalesce(h.likes, 0) as likes, coalesce(h.shares, 0) as shares, coalesce(h.points, 0) as points, coalesce(g.gifts, 0) as gifts
          from (select * from live_rally where battle = $1) h full join g on g.person_key = h.person_key)
      select x.*, a.username, a.page, a.id = $2 as me, ${hid} as hid, (select f.stamp from squad_face f where f.account_id = a.id) as face, v.level as grade, ${PIC("x.person_key")}
        from x left join squad_account a on ${tied("x.person_key")} and not a.banned left join squad_member m on m.person_key = x.person_key and m.hidden left join live_grade v on v.person_key = x.person_key
        where not exists (select 1 from live_battle b, jsonb_array_elements(b.sides) s (v) where b.id = $1 and s.v ->> 'k' = x.person_key)`, [id, me.id, top.live, top.startedAt, until]),
    top.mine ? sql.query<{ heard: Record<string, Record<string, number>> }>("select heard from live_room where session_id = $1", [top.live]) : Promise.resolve([]),
    gradesOn(sql),
  ]);
  const all = parts(hands.map((h): Omit<Hand, "part"> => {
    const look = h.username && !h.hid ? readLook(h.page) : null;
    return { key: String(h.person_key), name: h.hid ? "A quiet star" : String(h.name), ...(h.handle && !h.hid ? { at: String(h.handle) } : {}), ...(look ? { u: String(h.username), mini: look.mini, face: faceFor(look, h.face as string | null) } : h.pic && !h.hid ? { pic: String(h.pic) } : {}), ...(grades && h.grade && !h.hid ? { grade: num(h.grade) } : {}), comments: num(h.comments), likes: num(h.likes), shares: num(h.shares), gifts: num(h.gifts), points: num(h.points), me: Boolean(h.me) };
  })).sort((a, b) => b.part - a.part || b.shares - a.shares || b.gifts - a.gifts).map((h, i) => ({ ...h, key: h.name === "A quiet star" ? `q${i}` : h.key }));
  const from = Date.parse(top.startedAt) / 1000;
  const tally: Record<string, number> = {};
  for (const shift of Object.values(heard[0]?.heard ?? {})) for (const [k, n] of Object.entries(shift)) if (k.startsWith("battle.")) tally[k] = (tally[k] ?? 0) + Number(n);
  const add = (k: "comments" | "likes" | "shares" | "gifts") => all.reduce((n, h) => n + h[k], 0);
  return {
    ...top, now: Date.now(), people: all.length, hands: all.slice(0, MOST_HANDS), sums: { comments: add("comments"), likes: add("likes"), shares: add("shares"), gifts: add("gifts") },
    beats: Object.entries(beats[0]?.beats ?? {}).map(([t, [a, b]]): Beat => [Math.max(0, Math.round(Number(t) - from)), num(a), num(b)]).sort((a, b) => a[0] - b[0]),
    ...(top.mine && Object.keys(tally).length && { heard: tally }),
  };
}
/** The battles in one LIVE, for its receipt. */
export const battlesIn = async (sql: Sql, me: Account, live: string): Promise<Battle[]> => dressed(sql, me, await sql.query<R>(`${SELECT} and b.session_id = $1 order by b.started_at`, [live]));
