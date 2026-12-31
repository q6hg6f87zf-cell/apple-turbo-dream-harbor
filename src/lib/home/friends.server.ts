import type { Sql } from "@/lib/db";
import { allow, faceFor, type Account } from "./accounts.server";
import { HERE } from "./dash";
import { ASKS_A_DAY, friendWords, MOST_FRIENDS, MOST_WAITING, REST_DAYS, type Asked, type Friend, type FriendNews, type Friends, type Mate, type Tie } from "./friends";
import { tell } from "./push.server";
import { readSettings } from "./settings";
import { readLook, readProfile } from "./shape";
import { homeZone } from "./zone";

/** Who's friends with who. The two of them are the only ones ever told, and a no is never told to anybody. */
type P = { id: string; u: string; profile: unknown; page: unknown; face: string | null };
const WHO = "a.id, a.username as u, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face";
const mate = (r: P): Mate => { const look = readLook(r.page); return { u: r.u, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), ink: look.ink }; };
const PAIR = "least(from_id, to_id) = least($1::uuid, $2::uuid) and greatest(from_id, to_id) = greatest($1::uuid, $2::uuid)";
const them = async (sql: Sql, username: string) => (await sql.query<{ id: string; settings: unknown; is_owner: boolean }>("select id, settings, is_owner from squad_account where username = $1 and met_at is not null and not banned", [username]))[0] ?? null;

/** SQL for "neither of these two has shut the other out". */
export const NOT_SHUT = (a: string, b: string) => `not exists (select 1 from squad_block k where (k.by_id = ${a} and k.who_id = ${b}) or (k.by_id = ${b} and k.who_id = ${a}))`;
/** Whether one of them has blocked the other, whichever way round it was. */
export const shut = async (sql: Sql, a: string, b: string) => (await sql.query("select 1 from squad_block where (by_id = $1 and who_id = $2) or (by_id = $2 and who_id = $1) limit 1", [a, b])).length > 0;
/** The people they've blocked, so the page can fold away what those people say. */
export const shutOut = async (sql: Sql, me: Account): Promise<string[]> => (await sql.query<{ u: string }>("select a.username as u from squad_block b join squad_account a on a.id = b.who_id where b.by_id = $1", [me.id])).map((r) => r.u);

type Row = { from_id: string; since: string | null; no_at: string | null; pulled: boolean; rung_at: string | null };
const between = async (sql: Sql, a: string, b: string) => (await sql.query<Row>(`select from_id, since::text as since, no_at::text as no_at, pulled, rung_at::text as rung_at from squad_friend where ${PAIR}`, [a, b]))[0] ?? null;

/** How the two of them stand, as far as `me` should know. */
export async function tieWith(sql: Sql, me: Account, id: string, settings: unknown): Promise<Tie> {
  if (id === me.id) return "me";
  const [row, blocked] = await Promise.all([between(sql, me.id, id), sql.query("select 1 from squad_block where by_id = $1 and who_id = $2", [me.id, id])]);
  if (blocked.length) return "blocked";
  if (row?.since) return "friends";
  if (row && !row.pulled) { if (row.from_id === me.id) return "asked"; if (!row.no_at) return "asking"; }
  return readSettings(settings).asks ? "none" : "closed";
}

/** Asking. If they'd already asked, or had once and been turned down, this is the yes. */
export async function ask(sql: Sql, me: Account, username: string, send: typeof fetch = fetch): Promise<Asked> {
  const to = await them(sql, username);
  if (!to || to.id === me.id || username === "tyrone") return "nobody";
  if ((await sql.query("select 1 from squad_block where by_id = $1 and who_id = $2", [me.id, to.id])).length) return "blocked";
  const was = await between(sql, me.id, to.id);
  if (was?.since) return "friends";
  if (was && was.from_id === to.id && !was.pulled) return (await yes(sql, me, username, send)) === "ok" ? "friends" : "enough";
  if (!readSettings(to.settings).asks) return "closed";
  if (!(await allow(sql, `ask:${me.id}`, ASKS_A_DAY, 1440))) return "slow down";
  const [n] = await sql.query<{ waiting: number; mine: number }>("select count(*) filter (where since is null and from_id = $1 and not pulled)::int as waiting, count(*) filter (where since is not null)::int as mine from squad_friend where $1 in (from_id, to_id)", [me.id]);
  if (Number(n.waiting) >= MOST_WAITING || Number(n.mine) >= MOST_FRIENDS) return "enough";
  // Shut out: it looks as if it went, and it goes nowhere. Nobody should be able to find out they've been blocked by asking.
  const barred = await shut(sql, me.id, to.id);
  const [row] = await sql.query<{ id: string; quiet: boolean; ring: boolean }>(
    `insert into squad_friend as f (from_id, to_id, no_at) values ($1, $2, case when $3 then now() end)
     on conflict (least(from_id, to_id), greatest(from_id, to_id)) do update set from_id = $1, to_id = $2, asked_at = now(), pulled = false, told = false,
       no_at = case when $3 then now() when f.from_id = $1 and f.no_at > now() - make_interval(days => ${REST_DAYS}) then f.no_at end
       where f.since is null
     returning id::text, no_at is not null as quiet, (rung_at is null or rung_at < now() - interval '7 days') as ring`, [me.id, to.id, barred]);
  if (!row) return "friends";
  // One ring every half hour at most, however many people ask. The rest are there waiting when they look.
  if (!row.quiet && row.ring && (await allow(sql, `ask-ring:${to.id}`, 1, 30))) {
    await sql.query("update squad_friend set rung_at = now() where id = $1", [row.id]);
    await tell(sql, to.id, { title: "Moon Squad", body: friendWords(me.profile.callName, readSettings(to.settings).lang, "ask"), url: "/#folks" }, send).catch(() => 0);
  }
  return "ok";
}
/** Saying yes to somebody who asked, even if it was a no the first time. */
export async function yes(sql: Sql, me: Account, username: string, send: typeof fetch = fetch): Promise<"ok" | "nobody" | "enough"> {
  const to = await them(sql, username);
  if (!to || (await shut(sql, me.id, to.id))) return "nobody";
  const [n] = await sql.query<{ mine: number; theirs: number }>("select count(*) filter (where $1 in (from_id, to_id))::int as mine, count(*) filter (where $2 in (from_id, to_id))::int as theirs from squad_friend where since is not null and (from_id in ($1, $2) or to_id in ($1, $2))", [me.id, to.id]);
  if (Math.max(Number(n.mine), Number(n.theirs)) >= MOST_FRIENDS) return "enough";
  const lit = await sql.query("update squad_friend set since = now(), no_at = null, told = false where from_id = $2 and to_id = $1 and since is null and not pulled returning id", [me.id, to.id]);
  if (!lit.length) return "nobody";
  await tell(sql, to.id, { title: "Moon Squad", body: friendWords(me.profile.callName, readSettings(to.settings).lang, "yes"), url: "/#folks" }, send).catch(() => 0);
  return "ok";
}
/** A quiet no. It just stops being in the way. */
export const no = async (sql: Sql, me: Account, username: string) => (await sql.query("update squad_friend f set no_at = now() from squad_account a where a.username = $2 and f.from_id = a.id and f.to_id = $1 and f.since is null and f.no_at is null returning f.id", [me.id, username])).length > 0;
/** Taking back something they asked. It looks the same whether or not it had been answered. */
export const pull = async (sql: Sql, me: Account, username: string) => (await sql.query("update squad_friend f set pulled = true from squad_account a where a.username = $2 and f.to_id = a.id and f.from_id = $1 and f.since is null and not f.pulled returning f.id", [me.id, username])).length > 0;
/** Not friends any more. The other one isn't told. */
export const end = async (sql: Sql, me: Account, username: string) => (await sql.query("delete from squad_friend f using squad_account a where a.username = $2 and f.since is not null and ((f.from_id = $1 and f.to_id = a.id) or (f.to_id = $1 and f.from_id = a.id)) returning f.id", [me.id, username])).length > 0;
/** Shuts the door on somebody, both ways. Brent can't be blocked: he runs the place, and he's who you'd tell. */
export async function block(sql: Sql, me: Account, username: string): Promise<"ok" | "nobody" | "owner"> {
  const to = await them(sql, username);
  if (!to || to.id === me.id || username === "tyrone") return "nobody";
  if (to.is_owner) return "owner";
  await sql.query(
    `with b as (insert into squad_block (by_id, who_id) values ($1, $2) on conflict do nothing returning 1),
       d as (update squad_dash set how = case when how = 'going' then 'missed' else 'done' end, went_at = now() where how in ('going', 'there') and ((from_id = $1 and host_id = $2) or (from_id = $2 and host_id = $1)) returning 1),
       v as (delete from squad_visit where day >= current_date - 1 and ((guest_id = $1 and host_id = $2) or (guest_id = $2 and host_id = $1)) returning 1)
     delete from squad_friend where ${PAIR}`, [me.id, to.id]);
  return "ok";
}
export const unblock = async (sql: Sql, me: Account, username: string) => (await sql.query("delete from squad_block b using squad_account a where a.username = $2 and b.who_id = a.id and b.by_id = $1 returning 1", [me.id, username])).length > 0;

/** Every day either of them did something with the other: a visit, a game, a high five, a note, or a run over to their phone. */
const TOGETHER = `(select x.day from (
    select v.day from squad_visit v where (v.guest_id = $1 and v.host_id = a.id) or (v.guest_id = a.id and v.host_id = $1)
    union select r.day from squad_romp r where (r.guest_id = $1 and r.host_id = a.id) or (r.guest_id = a.id and r.host_id = $1)
    union select h.on_day from squad_five h where (h.from_id = $1 and h.to_id = a.id) or (h.from_id = a.id and h.to_id = $1)
    union select (n.created_at at time zone $2)::date from squad_note n where (n.from_id = $1 and n.to_id = a.id) or (n.from_id = a.id and n.to_id = $1)
    union select (l.at at time zone $2)::date from squad_letter l where l.extra is not null and ((l.from_id = $1 and l.to_id = a.id) or (l.from_id = a.id and l.to_id = $1))
    union select d.day from squad_dash d where d.how <> 'missed' and ((d.from_id = $1 and d.host_id = a.id) or (d.from_id = a.id and d.host_id = $1))) x)`;
export async function readFriends(sql: Sql, me: Account, today: string): Promise<Friends> {
  const [rows, others, barred] = await Promise.all([
    sql.query<P & { since: string; days: number; today: boolean; on: boolean; over: string | null }>(
      `select ${WHO}, f.since::text as since, t.days, t.today, coalesce((a.settings ->> 'glow')::boolean, true) and exists (select 1 from squad_here h where h.account_id = a.id and h.at > now() - interval '${HERE} milliseconds') as on,
         (select case when v.host_id = $1 then 'here' else 'there' end from squad_visit v where v.day = $3 and ((v.guest_id = $1 and v.host_id = a.id) or (v.guest_id = a.id and v.host_id = $1)) order by v.host_id = $1 desc limit 1) as over
       from squad_friend f join squad_account a on a.id = case when f.from_id = $1 then f.to_id else f.from_id end
         cross join lateral (select count(*)::int as days, coalesce(bool_or(x.day = $3::date), false) as today from ${TOGETHER} x) t
       where f.since is not null and $1 in (f.from_id, f.to_id) and not a.banned and a.met_at is not null order by "on" desc, t.days desc, f.since limit ${MOST_FRIENDS}`, [me.id, homeZone(), today]),
    sql.query<P & { at: string; mine: boolean }>(`select ${WHO}, f.asked_at::text as at, f.from_id = $1 as mine from squad_friend f join squad_account a on a.id = case when f.from_id = $1 then f.to_id else f.from_id end where f.since is null and not f.pulled and (f.from_id = $1 or (f.to_id = $1 and f.no_at is null)) and not a.banned order by f.asked_at desc limit 300`, [me.id]),
    sql.query<P>(`select ${WHO} from squad_block b join squad_account a on a.id = b.who_id where b.by_id = $1 order by b.at desc limit 500`, [me.id]),
  ]);
  return {
    friends: rows.map((r): Friend => ({ ...mate(r), days: Number(r.days), since: new Date(r.since).toISOString(), on: r.on, today: r.today, over: r.over === "here" || r.over === "there" ? r.over : "" })),
    asks: others.filter((r) => !r.mine).map((r) => ({ ...mate(r), at: new Date(r.at).toISOString() })),
    sent: others.filter((r) => r.mine).map(mate),
    blocked: barred.map(mate), open: me.settings.asks,
  };
}
/** For the Home Screen, every half minute. */
export async function friendNews(sql: Sql, me: Account): Promise<FriendNews> {
  const rows = await sql.query<P & { mine: boolean }>(`select ${WHO}, f.from_id = $1 as mine from squad_friend f join squad_account a on a.id = case when f.from_id = $1 then f.to_id else f.from_id end where not a.banned and ((f.to_id = $1 and f.since is null and f.no_at is null and not f.pulled) or (f.from_id = $1 and f.since is not null and not f.told)) order by f.since desc nulls last limit 120`, [me.id]);
  return { asks: rows.filter((r) => !r.mine).length, lit: rows.filter((r) => r.mine).slice(0, 5).map((r) => { const m = mate(r); return { u: m.u, name: m.name, mini: m.mini }; }) };
}
export const toldNews = (sql: Sql, me: Account) => sql.query("update squad_friend set told = true where from_id = $1 and since is not null and not told", [me.id]);
/** For Tyrone's private chat, and nowhere else: their own friends, best known first. */
export async function friendBrief(sql: Sql, me: Account, today: string): Promise<string> {
  const f = await readFriends(sql, me, today);
  if (!f.friends.length && !f.asks.length) return "";
  const best = [...f.friends].sort((a, b) => b.days - a.days).slice(0, 12);
  return ["THEIR FRIENDS (private to them, never bring it up at the campfire or with anybody else):", best.length ? `${f.friends.length} in all. ${best.map((x) => `${x.name} (${x.days} day${x.days === 1 ? "" : "s"} together${x.on ? ", on now" : ""})`).join(", ")}.` : "None yet.", f.asks.length ? `Waiting for an answer from them: ${f.asks.slice(0, 5).map((x) => x.name).join(", ")}.` : ""].filter(Boolean).join(" ");
}
