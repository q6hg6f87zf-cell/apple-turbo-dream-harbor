import type { Sql } from "@/lib/db";
import { allow, faceFor, type Account } from "./accounts.server";
import type { Someone } from "./fire";
import { ringWords, type Ring } from "./notes";
import { bellWords, LASTS, LATE_MINUTES, MOST_PLANS, ringAt, type Answer, type Bell, type NextPlan, type readPlan } from "./plans";
import { tell } from "./push.server";
import { readSettings } from "./settings";
import { readLook, readProfile } from "./shape";

/**
 * Plans in groups and private chats. Whether somebody may make or answer one is settled by the chat it's in before any of this is asked,
 * and every time. A plan is only ever a message with a time on it, so when the message goes, so does the plan.
 */
type New = NonNullable<ReturnType<typeof readPlan>>;
const LAST = `interval '${LASTS / 60_000} minutes'`;
/** SQL for the plan on a message. $1 is who's looking, and `on` says which message. Somebody who's left the group isn't coming. */
export const PLAN_JSON = (on: string) => `(select jsonb_build_object('at', p.starts, 'ahead', p.ahead, 'off', p.off_at is not null, 'moved', p.moved_at is not null,
    'my', (select k.pick from squad_plan_who k where k.plan_id = p.id and k.account_id = $1),
    'who', coalesce((select jsonb_agg(jsonb_build_array(pa.username, k.pick) order by k.at, k.account_id) from squad_plan_who k join squad_account pa on pa.id = k.account_id and not pa.banned where k.plan_id = p.id
      and (p.room_id is null or exists (select 1 from squad_room_seat ps where ps.room_id = p.room_id and ps.account_id = k.account_id and ps.out_at is null))), '[]'))
  from squad_plan p where ${on})`;

const iso = (ms: number) => new Date(ms).toISOString();
/** Puts one up, message and all, in one go. Whoever makes it is in. `chat` is a group, or the other person. */
export async function makePlan(sql: Sql, me: Account, chat: { room: string } | { to: string }, p: New, now = Date.now()): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const room = "room" in chat;
  const other = room ? chat.room : chat.to;
  const [{ n }] = await sql.query<{ n: number }>(room ? "select count(*)::int as n from squad_plan p join squad_room_say s on s.id = p.say_id where p.room_id = $1 and p.off_at is null and p.starts > now() and not s.gone"
    : "select count(*)::int as n from squad_plan p join squad_letter l on l.id = p.letter_id where least(l.from_id, l.to_id) = least($1::uuid, $2::uuid) and greatest(l.from_id, l.to_id) = greatest($1::uuid, $2::uuid) and p.off_at is null and p.starts > now() and l.gone_at is null", room ? [other] : [other, me.id]);
  if (Number(n) >= MOST_PLANS) return { ok: false, error: "enough" };
  if (!(await allow(sql, `plan:${me.id}`, 20, 1440))) return { ok: false, error: "slow down" };
  const [r] = await sql.query<{ id: string }>(
    `with m as (insert into ${room ? "squad_room_say (room_id, account_id, body)" : "squad_letter (to_id, from_id, body)"} values ($1::uuid, $2::uuid, $3) returning id),
       p as (insert into squad_plan (${room ? "say_id, room_id" : "letter_id, room_id"}, starts, ahead, ring_at) select m.id, ${room ? "$1::uuid" : "null::uuid"}, $4::timestamptz, $5::smallint, $6::timestamptz from m returning id),
       w as (insert into squad_plan_who (plan_id, account_id, pick) select p.id, $2::uuid, 'in' from p)
     select id::text from m`, [other, me.id, p.what, iso(p.at), p.ahead, iso(ringAt(p.at, p.ahead, now))]);
  return { ok: true, id: Number(r.id) };
}
/** Coming, maybe or not. They can change their mind till it's over. */
export const answerPlan = async (sql: Sql, me: Account, on: string, id: number, pick: Answer): Promise<boolean> =>
  (await sql.query(`insert into squad_plan_who as w (plan_id, account_id, pick) select p.id, $2::uuid, $3::text from squad_plan p where p.${on} = $1 and p.off_at is null and p.starts > now() - ${LAST}
    on conflict (plan_id, account_id) do update set pick = excluded.pick, at = case when w.pick = excluded.pick then w.at else now() end returning 1`, [id, me.id, pick])).length > 0;
/** Another name or another time. Says whether the time moved, because then everybody who was coming has to know. Null if it couldn't be changed. */
export async function movePlan(sql: Sql, on: string, id: number, p: New, now = Date.now()): Promise<{ moved: boolean } | null> {
  const [r] = await sql.query<{ moved: boolean }>(
    `with o as (select id, starts, ahead from squad_plan where ${on} = $1 and off_at is null and starts > now() - ${LAST} for update)
     update squad_plan p set starts = $2::timestamptz, ahead = $3::smallint, moved_at = case when o.starts <> $2::timestamptz then now() else p.moved_at end,
       ring_at = case when o.starts <> $2::timestamptz or o.ahead <> $3::smallint then $4::timestamptz else p.ring_at end, rung_at = case when o.starts <> $2::timestamptz then null else p.rung_at end
     from o where p.id = o.id returning o.starts <> $2::timestamptz as moved`, [id, iso(p.at), p.ahead, iso(ringAt(p.at, p.ahead, now))]);
  return r ? { moved: r.moved } : null;
}
export const callOff = async (sql: Sql, on: string, id: number): Promise<boolean> => (await sql.query(`update squad_plan set off_at = now() where ${on} = $1 and off_at is null and starts > now() - ${LAST} returning 1`, [id])).length > 0;

/**
 * SQL for everybody a plan still matters to, if they can still see the chat it's in: nobody who's left the group, switched messages off, or
 * fallen out with whoever made it. `k` is their answer, `a` them, `b` whoever made it.
 */
const COMING = `squad_plan p left join squad_room_say s on s.id = p.say_id left join squad_letter l on l.id = p.letter_id
  join squad_account b on b.id = coalesce(s.account_id, l.from_id) and not b.banned join squad_plan_who k on k.plan_id = p.id join squad_account a on a.id = k.account_id`;
const STILL_ON = `p.off_at is null and not coalesce(s.gone, l.gone_at is not null) and not a.banned and a.grown_at is not null and a.grown_no is null and coalesce((a.settings ->> 'pms')::boolean, true)
  and not exists (select 1 from squad_block x where (x.by_id = a.id and x.who_id = b.id) or (x.by_id = b.id and x.who_id = a.id))
  and (p.room_id is null or exists (select 1 from squad_room_seat t where t.room_id = p.room_id and t.account_id = a.id and t.out_at is null))
  and (l.id is null or exists (select 1 from squad_friend f where f.since is not null and least(f.from_id, f.to_id) = least(l.from_id, l.to_id) and greatest(f.from_id, f.to_id) = greatest(l.from_id, l.to_id)))`;
/** Tells everybody who was coming, or might have been, that it's moved or it's off. Not about what it is: only that there's something to look at. */
export async function ringChange(sql: Sql, me: Account, on: string, id: number, how: Ring, send: typeof fetch = fetch): Promise<number> {
  const who = await sql.query<{ id: string; settings: unknown }>(`select a.id::text, a.settings from ${COMING} where p.${on} = $1 and k.pick <> 'no' and a.id <> $2 and ${how === "off" ? STILL_ON.replace("p.off_at is null and ", "") : STILL_ON}`, [id, me.id]);
  await Promise.all(who.map((w) => tell(sql, w.id, { title: "Moon Squad", body: ringWords(me.profile.callName, readSettings(w.settings).lang, how), url: "/#letters" }, send).catch(() => 0)));
  return who.length;
}
/**
 * Rings everybody who's in on a plan that's about to start. There's no clock on the server that runs by itself, so this is asked every half
 * minute by any page that's open, and by the outside timer if there is one (see docs). However many ask at once, each plan's only taken once.
 */
export async function remind(sql: Sql, send: typeof fetch = fetch, now = Date.now()): Promise<number> {
  const due = await sql.query<{ id: string }>(`update squad_plan set rung_at = now() where ring_at <= now() and rung_at is null and off_at is null and starts > now() - interval '${LATE_MINUTES} minutes' returning id::text`);
  if (!due.length) return 0;
  const who = await sql.query<{ plan: string; id: string; settings: unknown; starts: string; mine: boolean; by: unknown }>(
    `select p.id::text as plan, a.id::text, a.settings, p.starts::text, a.id = b.id as mine, b.profile as by from ${COMING} where p.id = any($1::bigint[]) and k.pick = 'in' and ${STILL_ON}`, [due.map((d) => d.id)]);
  let told = 0;
  for (let i = 0; i < who.length; i += 20) await Promise.all(who.slice(i, i + 20).map(async (w) => {
    const left = Date.parse(w.starts) - now;
    // Not one that turns up hours late because a phone was switched off, and not in place of another alert.
    const n = await tell(sql, w.id, { title: "Moon Squad", body: bellWords(readProfile(w.by).callName, w.mine, left, readSettings(w.settings).lang), url: "/#letters", tag: `plan-${w.plan}` }, send, Math.round(Math.max(0, left) / 1000) + LATE_MINUTES * 60).catch(() => 0);
    told += n;
  }));
  return told;
}
type W = { username: string; profile: unknown; page: unknown; face: string | null };
const someone = (h: W): Someone => { const look = readLook(h.page); return { u: h.username, name: readProfile(h.profile).callName, mini: look.mini, face: faceFor(look, h.face) }; };
/** What their own page should tell them about: anything they're in on that's ringing, or will in the next couple of minutes. */
export async function bells(sql: Sql, me: Account): Promise<Bell[]> {
  const rows = await sql.query<{ id: string; room: string | null; other: string | null; what: string; starts: string; ring: string; faces: W[] | null }>(
    `select p.id::text, p.room_id::text as room, (select o.username from squad_account o where o.id = case when l.from_id = $1 then l.to_id else l.from_id end) as other, coalesce(s.body, l.body) as what, p.starts::text, p.ring_at::text as ring,
       (select jsonb_agg(to_jsonb(x)) from (select w.username, w.profile, w.page, (select f.stamp from squad_face f where f.account_id = w.id) as face from squad_plan_who y join squad_account w on w.id = y.account_id and not w.banned where y.plan_id = p.id and y.pick = 'in' order by y.at limit 4) x) as faces
     from ${COMING} where a.id = $1 and k.account_id = $1 and k.pick = 'in' and p.ring_at < now() + interval '2 minutes' and p.starts > now() - interval '10 minutes' and ${STILL_ON} order by p.starts limit 5`, [me.id]);
  return rows.map((r) => ({ key: `${r.id}@${Date.parse(r.ring)}`, chat: r.room ? `g:${r.room}` : `@${r.other}`, what: r.what, at: new Date(r.starts).toISOString(), ring: new Date(r.ring).toISOString(), faces: (r.faces ?? []).map(someone) }));
}
/** The next one in a chat that isn't over. `where` says which chat, with $1 as who's looking. */
export async function nextPlan(sql: Sql, me: Account, chat: { room: string; since: string } | { other: string; cleared: number }): Promise<NextPlan | null> {
  const room = "room" in chat;
  const [r] = await sql.query<{ id: string; what: string; at: string; my: Answer | null; n: number }>(
    `select m.id::text, m.body as what, p.starts::text as at, (select k.pick from squad_plan_who k where k.plan_id = p.id and k.account_id = $1) as my,
       (select count(*)::int from squad_plan_who k join squad_account a on a.id = k.account_id and not a.banned where k.plan_id = p.id and k.pick = 'in' and (p.room_id is null or exists (select 1 from squad_room_seat t where t.room_id = p.room_id and t.account_id = a.id and t.out_at is null))) as n
     from squad_plan p join ${room ? "squad_room_say m on m.id = p.say_id join squad_account w on w.id = m.account_id and not w.banned" : "squad_letter m on m.id = p.letter_id"} where p.off_at is null and p.starts > now() - ${LAST} and m.id > $3::bigint
       and ${room ? "p.room_id = $2::uuid and not m.gone" : "least(m.from_id, m.to_id) = least($1::uuid, $2::uuid) and greatest(m.from_id, m.to_id) = greatest($1::uuid, $2::uuid) and m.gone_at is null"} order by p.starts, p.id limit 1`, room ? [me.id, chat.room, chat.since] : [me.id, chat.other, chat.cleared]);
  return r ? { id: Number(r.id), what: r.what, at: new Date(r.at).toISOString(), my: r.my, n: Number(r.n) } : null;
}
