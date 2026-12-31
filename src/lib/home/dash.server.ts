import type { Sql } from "@/lib/db";
import { allow, faceFor, type Account } from "./accounts.server";
import { dayOf, readBag, START_BAG } from "./bag";
import { DASH_DUST, GRACE, HERE, homeBy, isDeed, LINGERS, MOST_HOPS, MOST_STAY, pace, PAID_A_DAY, RACE_MOST, reaches, runCall, share, STAY, TOO_LATE, WAITS, type Beat, type Deed, type Guest, type Out, type Race, type Sent2, type Side, type Who } from "./dash";
import { glowOf } from "./dust";
import { NOT_SHUT } from "./friends.server";
import { habitsShown, readBond, readHabits } from "./habits";
import { everyPhone } from "./push.server";
import { readLook, readProfile } from "./shape";

/** Georgie on the move between phones. The rules are in dash.ts; this keeps track of where he is, and only ever does one of anything. */
type Person = { u: string; profile: unknown; page: unknown; face: string | null };
const FACE = "(select f.stamp from squad_face f where f.account_id = a.id) as face";
const who = (r: Person): Who => { const look = readLook(r.page); return { u: r.u, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face) }; };
const ms = (v: unknown) => (v === null || v === undefined ? 0 : Math.round(Number(v)));
const MS = (c: string) => `extract(epoch from ${c}) * 1000`;
/** Has the site open, on the home screen, and doesn't mind company. */
const ABOUT = `h.home and h.at > now() - interval '${HERE} milliseconds' and not a.banned and a.met_at is not null and not a.hidden and coalesce((a.settings ->> 'drops')::boolean, true) and coalesce((a.settings ->> 'roam')::boolean, true)`;

/**
 * What every open page asks: is anybody coming, where's mine, and is there a run on? Asking also says they're here. `home` is
 * whether they're looking at their home screen, which is the only place he'll turn up.
 */
export async function beat(sql: Sql, me: Account, home: boolean): Promise<Beat> {
  const [t] = await sql.query<{ about: number; t: number }>(
    `with me as (insert into squad_here as h (account_id, at, home) values ($1, now(), $2) on conflict (account_id) do update set at = now(), home = excluded.home returning 1)
     select ${MS("clock_timestamp()")} as t, (select count(*)::int from squad_here h join squad_account a on a.id = h.account_id where h.account_id <> $1 and ${ABOUT} and ${NOT_SHUT("$1", "a.id")}) as about from me`, [me.id, home]);
  // The database's clock and nobody else's: there can be a few machines answering, and they won't quite agree.
  const now = Math.round(Number(t.t));
  const [guest, out, race] = await Promise.all([visitor(sql, me, home), abroad(sql, me), onTheRun(sql, me, home, now)]);
  return { t: now, about: Number(t.about), guest, out, race };
}
/** They've gone off to do something else, so nobody should send him to a page that isn't there. */
export const gone = (sql: Sql, me: Account) => sql.query("update squad_here set home = false where account_id = $1", [me.id]);

/** Everybody he could go and see this minute. Whoever he knows best comes first. */
export async function whosAbout(sql: Sql, me: Account): Promise<(Who & { busy: boolean })[]> {
  const rows = await sql.query<Person & { busy: boolean }>(
    `select a.username as u, a.profile, a.page, ${FACE}, exists (select 1 from squad_dash d where d.host_id = a.id and d.how in ('going', 'there') and d.sent_at > now() - interval '3 minutes') as busy,
       (select count(*) from squad_dash d where d.from_id = $1 and d.host_id = a.id) + 3 * (select count(distinct r.day) from squad_romp r where r.paid and ((r.host_id = $1 and r.guest_id = a.id) or (r.guest_id = $1 and r.host_id = a.id))) as pals
     from squad_here h join squad_account a on a.id = h.account_id where a.id <> $1 and ${ABOUT} and ${NOT_SHUT("$1", "a.id")} order by exists (select 1 from squad_friend f where f.since is not null and ((f.from_id = $1 and f.to_id = a.id) or (f.to_id = $1 and f.from_id = a.id))) desc, pals desc, h.at desc limit 24`, [me.id]);
  return rows.map((r) => ({ ...who(r), busy: r.busy }));
}

// ---- one friend to another ----
/** Runs that finished by themselves: he waited and nobody came, or his time was up. */
const settle = (sql: Sql, id: string) => sql.query(
  `update squad_dash set how = case when how = 'going' then 'missed' else 'done' end, went_at = coalesce(went_at, now())
   where (from_id = $1 or host_id = $1) and ((how = 'going' and sent_at < now() - interval '${WAITS} milliseconds') or (how = 'there' and went_at <= now()))`, [id]);
type Row = Person & { id: number; trip: string; hop: number; side: number; high: number; how: string; did: unknown; paid: boolean; sent: unknown; came: unknown; went: unknown; by: string; habits: unknown; bond: unknown };
const LEG = `d.id::int as id, d.trip::text as trip, d.hop, d.side, d.high, d.how, d.did, d.paid, ${MS("d.sent_at")} as sent, ${MS("d.came_at")} as came, ${MS("d.went_at")} as went`;
const deeds = (v: unknown): Deed[] => (Array.isArray(v) ? v.filter(isDeed) : []);

async function visitor(sql: Sql, me: Account, home: boolean): Promise<Guest | null> {
  // He's in the moment their page is there to see it, and not before.
  if (home) await sql.query(`update squad_dash set how = 'there', came_at = clock_timestamp(), went_at = clock_timestamp() + interval '${STAY} milliseconds' where host_id = $1 and how = 'going' and sent_at > now() - interval '${WAITS} milliseconds'`, [me.id]);
  const [r] = await sql.query<Row>(
    `select ${LEG}, a.username as u, a.profile, a.page, ${FACE}, case when d.by_id = d.from_id then '' else (select b.profile ->> 'callName' from squad_account b where b.id = d.by_id) end as by, p.bag -> 'habits' as habits, p.bag -> 'bond' as bond
     from squad_dash d join squad_account a on a.id = d.from_id left join squad_purse p on p.account_id = a.id where d.host_id = $1 and d.how = 'there' and d.went_at > now() - interval '2 seconds' and not a.banned order by d.id desc limit 1`, [me.id]);
  if (!r) return null;
  return { id: r.id, who: who(r), habits: habitsShown(readHabits(r.habits), readBond(r.bond), dayOf(Date.now())), by: r.by ?? "", side: r.side < 0 ? -1 : 1, high: Number(r.high), came: ms(r.came), leaves: ms(r.went), hop: Number(r.hop), did: deeds(r.did) };
}
async function abroad(sql: Sql, me: Account): Promise<Out | null> {
  await settle(sql, me.id);
  const rows = await sql.query<Row>(
    `select ${LEG}, '' as by, null as habits, null as bond, a.username as u, a.profile, a.page, ${FACE} from squad_dash d join squad_account a on a.id = d.host_id
     where d.trip = (select trip from squad_dash where from_id = $1 and sent_at > now() - interval '10 minutes' order by id desc limit 1) order by d.id`, [me.id]);
  const r = rows.at(-1);
  // Home a while ago. There's nothing left to show.
  if (!r || ((r.how === "done" || r.how === "missed") && Date.now() - ms(r.went) > 45_000)) return null;
  return { trip: r.trip, id: r.id, how: r.how as Out["how"], at: who(r), side: r.side < 0 ? -1 : 1, high: Number(r.high), sent: ms(r.sent), came: ms(r.came), leaves: ms(r.went), did: rows.flatMap((x) => deeds(x.did)), dust: rows.filter((x) => x.paid).length * DASH_DUST, been: rows.filter((x) => x.how !== "missed").map((x) => readProfile(x.profile).callName) };
}
const place = (side: unknown, high: unknown): [Side, number] => [side === -1 ? -1 : 1, Math.min(0.95, Math.max(0.05, typeof high === "number" && Number.isFinite(high) ? high : 0.8))];

/** Off he goes. Everything that could be in the way is checked here, and the database only lets one of him be out at once. */
export async function send(sql: Sql, me: Account, to: string, side: unknown, high: unknown, now = Date.now()): Promise<Sent2> {
  const [purse] = await sql.query<{ bag: unknown }>("select bag from squad_purse where account_id = $1", [me.id]);
  const bag = readBag(purse?.bag);
  if (bag.trip) return { ok: false, error: "out" };
  if (glowOf(bag.fuel, now) <= 0) return { ok: false, error: "asleep" };
  if (!(await allow(sql, `dash:${me.id}`, 60, 60)) || !(await allow(sql, `dash:${me.id}:${to}`, 6, 10))) return { ok: false, error: "slow" };
  await settle(sql, me.id);
  const r = await leg(sql, me.id, me.id, to, 1, null, place(side, high), dayOf(now));
  return r === "ok" ? { ok: true, out: await abroad(sql, me) } : { ok: false, error: r };
}
async function leg(sql: Sql, from: string, by: string, to: string, hop: number, trip: string | null, [side, high]: [Side, number], day: string): Promise<"ok" | "nobody" | "busy" | "out"> {
  const [host] = await sql.query<{ id: string }>(`select a.id from squad_here h join squad_account a on a.id = h.account_id where a.username = $1 and a.id not in ($2, $3) and ${ABOUT} and ${NOT_SHUT("a.id", "$2")} and ${NOT_SHUT("a.id", "$3")}`, [to, from, by]);
  if (!host) return "nobody";
  await settle(sql, host.id);
  try {
    const done = await sql.query(
      `insert into squad_dash (trip, hop, from_id, host_id, by_id, side, high, day) values (coalesce($1::uuid, gen_random_uuid()), $2, $3, $4, $5, $6, $7, $8) on conflict do nothing returning id`, [trip, hop, from, host.id, by, side, high, day]);
    if (done.length) return "ok";
  } catch { /* Somebody got there first. */ }
  return (await sql.query("select 1 from squad_dash where from_id = $1 and how in ('going', 'there')", [from])).length ? "out" : "busy";
}
/** Whoever he's with flicks him on to somebody else. He's still on the same run, and his own person can see where he's got to. */
export async function passOn(sql: Sql, me: Account, id: number, to: string, side: unknown, high: unknown, now = Date.now()): Promise<Sent2> {
  if (!(await allow(sql, `pass:${me.id}`, 40, 60))) return { ok: false, error: "slow" };
  const [d] = await sql.query<{ from: string; trip: string; hop: number }>("select from_id as from, trip::text as trip, hop from squad_dash where id = $1 and host_id = $2 and how = 'there' and went_at > now()", [id, me.id]);
  if (!d) return { ok: false, error: "nobody" };
  if (Number(d.hop) >= MOST_HOPS) return { ok: false, error: "enough" };
  // Is there anybody there to have him? Only then does he leave.
  const [ok] = await sql.query(`select 1 from squad_here h join squad_account a on a.id = h.account_id where a.username = $1 and a.id not in ($2, $3) and ${ABOUT} and ${NOT_SHUT("a.id", "$2")} and ${NOT_SHUT("a.id", "$3")} and not exists (select 1 from squad_dash x where x.host_id = a.id and x.how in ('going', 'there') and x.sent_at > now() - interval '3 minutes')`, [to, d.from, me.id]);
  if (!ok) return { ok: false, error: "nobody" };
  const left = await sql.query("update squad_dash set how = 'done', went_at = now() where id = $1 and how = 'there' returning id", [id]);
  if (!left.length) return { ok: false, error: "nobody" };
  const r = await leg(sql, d.from, me.id, to, Number(d.hop) + 1, d.trip, place(side, high), dayOf(now));
  return r === "ok" ? { ok: true } : { ok: false, error: r };
}
/** Sent home, by either of them. */
export async function sendHome(sql: Sql, me: Account, id: number) {
  return (await sql.query("update squad_dash set how = case when how = 'going' then 'missed' else 'done' end, went_at = now() where id = $1 and (host_id = $2 or from_id = $2) and how in ('going', 'there') returning id", [id, me.id])).length > 0;
}
/** Something the two of them do while he's there. The first one that day pays them both, once. */
export async function doDeed(sql: Sql, me: Account, id: number, kind: Deed, now = Date.now()): Promise<{ dust: number } | null> {
  const [d] = await sql.query<{ from: string; day: string; fn: string; fu: string }>(
    `update squad_dash d set did = did || to_jsonb($3::text), went_at = greatest(d.went_at, least(d.came_at + interval '${MOST_STAY} milliseconds', now() + interval '${LINGERS} milliseconds')) from squad_account f where d.id = $1 and d.host_id = $2 and d.how = 'there' and d.went_at > now() - interval '1 second' and jsonb_array_length(d.did) < 12 and f.id = d.from_id returning d.from_id as from, d.day::text as day, f.profile ->> 'callName' as fn, f.username as fu`, [id, me.id, kind]);
  if (!d) return null;
  const day = dayOf(now);
  const paid = await sql.query<{ n: number }>(
    `with d as (update squad_dash x set paid = true where x.id = $1 and not x.paid
        and not exists (select 1 from squad_dash y where y.from_id = x.from_id and y.host_id = x.host_id and y.day = x.day and y.paid)
        and (select count(*) from squad_dash y where y.day = x.day and y.paid and y.from_id = x.from_id) < $5 and (select count(*) from squad_dash y where y.day = x.day and y.paid and y.host_id = x.host_id) < $5 returning x.from_id, x.host_id),
     p as (insert into squad_purse as p (account_id, bag) select w, jsonb_build_object('dust', $2::int + $3::int) from d, unnest(array[d.from_id, d.host_id]) w where $4::text is not null
       on conflict (account_id) do update set bag = jsonb_set(p.bag, '{dust}', to_jsonb(greatest(0, coalesce((p.bag ->> 'dust')::numeric, $2::int)) + $3::int)), rev = p.rev + 1, updated_at = now() returning 1)
     select count(*)::int as n from p`, [id, START_BAG.dust, DASH_DUST, day, PAID_A_DAY]);
  return { dust: Number(paid[0]?.n) ? DASH_DUST : 0 };
}
// ---- everybody at once ----
/** Brent says go. There's only ever one on at a time. */
export async function startRace(sql: Sql, me: Account, secs: number, now = Date.now()): Promise<string | null> {
  await sql.query("update squad_race set how = 'off' where how in ('gather', 'on') and coalesce(ends_at, starts_at) < now() - interval '10 minutes'");
  const [r] = await sql.query<{ id: string }>("insert into squad_race (by_id, starts_at, day) values ($1, now() + make_interval(secs => $2::int), $3) on conflict do nothing returning id", [me.id, secs, dayOf(now)]);
  return r?.id ?? null;
}
/** Tells everybody with alerts on, so they can get here in time. */
export const callOut = (sql: Sql, me: Account, secs: number, post: typeof fetch = fetch) => everyPhone(sql, me.id, (lang) => ({ title: "Moon Squad", body: runCall(lang, secs), url: "/" }), post);
export const stopRace = async (sql: Sql) => (await sql.query("update squad_race set how = 'off' where how in ('gather', 'on') returning id")).length > 0;
type RaceRow = { id: string; how: string; by_id: string; starts: unknown; ends: unknown; step: number; lanes: number; dust: number; egg: boolean; done: unknown; day: string };
const RACE = `r.id, r.how, r.by_id, ${MS("r.starts_at")} as starts, ${MS("r.ends_at")} as ends, r.step, r.lanes, r.dust, r.egg, r.day::text as day`;

/** The run that's on, if there is one, moved along to where it should be by now. Whoever asks first does the moving. */
async function onTheRun(sql: Sql, me: Account, home: boolean, now: number): Promise<Race | null> {
  let [r] = await sql.query<RaceRow>(`select ${RACE} from squad_race r where r.how in ('gather', 'on') or (r.how = 'done' and r.ends_at > now() - interval '30 seconds') order by r.made_at desc limit 1`);
  if (!r) return null;
  const mine = r.by_id === me.id;
  const starts = ms(r.starts);
  // Everybody on their home screen is in it, unless they'd rather he stayed away.
  const game = home && !mine && me.settings.drops && me.settings.roam;
  if (r.how === "gather") {
    if (game) await sql.query("insert into squad_racer (race_id, account_id) values ($1, $2) on conflict do nothing", [r.id, me.id]);
    if (now >= starts) { await setOff(sql, r.id, starts); [r] = await sql.query<RaceRow>(`select ${RACE} from squad_race r where r.id = $1`, [r.id]); }
  } else if (r.how === "on" && game && now < ms(r.ends) - TOO_LATE) await joinLate(sql, r, me.id, starts, now);
  if (r.how === "on" && now >= ms(r.ends)) { await payRace(sql, r.id); [r] = await sql.query<RaceRow>(`select ${RACE} from squad_race r where r.id = $1`, [r.id]); }
  if (r.how === "off") return null;
  const [people, count, by] = await Promise.all([
    sql.query<Person & { id: string; hidden: boolean; at: unknown; spot: number | null; caught: boolean; paid: number }>(
      `select a.id, a.username as u, a.profile, a.page, a.hidden, ${FACE}, ${MS("x.at")} as at, x.spot, x.caught, x.paid from squad_racer x join squad_account a on a.id = x.account_id
       where x.race_id = $1 and not a.banned and (x.account_id = $2 or x.at > now() - interval '9 seconds' or x.spot is null) order by x.spot nulls last, x.joined_at limit 14`, [r.id, me.id]),
    sql.query<{ n: number; c: number }>("select count(*)::int as n, count(*) filter (where caught)::int as c from squad_racer where race_id = $1", [r.id]),
    sql.query<Person & { habits: unknown; bond: unknown }>(`select a.username as u, a.profile, a.page, ${FACE}, p.bag -> 'habits' as habits, p.bag -> 'bond' as bond from squad_account a left join squad_purse p on p.account_id = a.id where a.id = $1`, [r.by_id]),
  ]);
  let meRow = people.find((p) => p.id === me.id);
  if (!meRow && r.how !== "gather") [meRow] = await sql.query<(typeof people)[number]>(`select a.id, a.username as u, a.profile, a.page, a.hidden, ${FACE}, ${MS("x.at")} as at, x.spot, x.caught, x.paid from squad_racer x join squad_account a on a.id = x.account_id where x.race_id = $1 and x.account_id = $2`, [r.id, me.id]);
  const line = people.filter((p) => p.id !== me.id || p.spot !== null || r.how === "gather").map((p) => { const w = who(p); const shy = p.hidden && p.id !== me.id; return { u: shy ? "" : w.u, name: shy ? "A quiet star" : w.name, mini: w.mini, face: shy ? undefined : w.face, at: ms(p.at), caught: p.caught }; });
  return {
    id: r.id, how: r.how as Race["how"], by: who(by[0]), habits: habitsShown(readHabits(by[0].habits), readBond(by[0].bond), dayOf(now)), starts, ends: ms(r.ends), step: Number(r.step), n: Number(count[0].n), caught: Number(count[0].c),
    me: meRow ? { spot: Number(meRow.spot ?? 0), at: ms(meRow.at), caught: meRow.caught, dust: Number(meRow.paid) } : null, line, dust: Number(r.dust), egg: r.egg,
  };
}
/** Puts everybody in line and works out the second he'll be at each of them. Once, by whoever gets here first. */
async function setOff(sql: Sql, id: string, starts: number) {
  await sql.query(
    `delete from squad_racer x using squad_race r where r.id = x.race_id and r.id = $1 and r.how = 'gather' and not exists (select 1 from squad_here h where h.account_id = x.account_id and h.home and h.at > now() - interval '15 seconds')`, [id]);
  const [{ n }] = await sql.query<{ n: number }>("select count(*)::int as n from squad_racer where race_id = $1", [id]);
  const { step, lanes } = pace(Number(n));
  await sql.query(
    `with r as (update squad_race set how = 'on', step = $2, lanes = $3, ends_at = to_timestamp($4::double precision / 1000) where id = $1 and how = 'gather' returning id),
     l as (select x.account_id, row_number() over (order by random()) as spot from squad_racer x join r on r.id = x.race_id)
     update squad_racer x set spot = l.spot, at = to_timestamp($5::double precision / 1000) + make_interval(secs => floor((l.spot - 1) / $3::double precision) * $2::double precision / 1000) from l where x.race_id = $1 and x.account_id = l.account_id`,
    [id, step, lanes, homeBy(starts, Number(n), step, lanes), reaches(starts, 1, step, lanes)]);
}
/** Turned up in the middle of it. He'll do them last. */
async function joinLate(sql: Sql, r: RaceRow, me: string, starts: number, now: number) {
  if ((await sql.query("select 1 from squad_racer where race_id = $1 and account_id = $2", [r.id, me])).length) return;
  // Two people turning up in the same breath can end up with the same spot. Then he's at both of them at once, which he's used to.
  const [x] = await sql.query<{ spot: number }>(
    `with r as (select id, step, lanes from squad_race where id = $1 and how = 'on' and ends_at > now() + interval '${TOO_LATE - 2000} milliseconds' for update),
     n as (select coalesce(max(spot), 0) + 1 as spot from squad_racer where race_id = $1)
     insert into squad_racer (race_id, account_id, spot, at) select r.id, $2, n.spot, to_timestamp($3::double precision / 1000) + make_interval(secs => floor((n.spot - 1) / r.lanes::double precision) * r.step / 1000.0) from r, n on conflict do nothing returning spot`,
    [r.id, me, reaches(starts, 1, Number(r.step), Number(r.lanes))]);
  if (!x) return;
  const spot = Number(x.spot);
  const at = Math.max(reaches(starts, spot, Number(r.step), Number(r.lanes)), now + 5_000);
  await sql.query("update squad_racer set at = to_timestamp($3::double precision / 1000) where race_id = $1 and account_id = $2", [r.id, me, at]);
  const ends = Math.max(ms(r.ends), at + Number(r.step) + 1_800);
  await sql.query("update squad_race set ends_at = greatest(ends_at, to_timestamp($2::double precision / 1000)) where id = $1", [r.id, ends]);
  r.ends = ends;
}
/** Got him as he went by. Only while he's there. */
export async function caughtHim(sql: Sql, me: Account, race: string): Promise<boolean> {
  return (await sql.query(
    `update squad_racer x set caught = true from squad_race r where r.id = x.race_id and x.race_id = $1 and x.account_id = $2 and r.how in ('on', 'done') and not x.caught
       and clock_timestamp() between x.at - interval '${GRACE} milliseconds' and x.at + make_interval(secs => r.step / 1000.0) + interval '${GRACE + 1500} milliseconds' returning 1`, [race, me.id])).length > 0;
}
/** He's home with what he's got. Everybody who was on it gets the same share, all at once and only ever once. */
async function payRace(sql: Sql, id: string) {
  const [c] = await sql.query<{ n: number; c: number }>("select count(*)::int as n, count(*) filter (where caught)::int as c from squad_racer where race_id = $1", [id]);
  const s = share(Number(c.n), Number(c.c));
  await sql.query(
    `with r as (update squad_race set how = 'done', dust = $2, egg = $3 where id = $1 and how = 'on' returning id, day),
     w as (update squad_racer x set paid = $2::int + case when x.caught then $4::int else 0 end from r where x.race_id = r.id
       and (select count(*) from squad_racer y join squad_race z on z.id = y.race_id where y.account_id = x.account_id and z.day = r.day and y.paid > 0) < $5 returning x.account_id, x.paid),
     p as (insert into squad_purse as p (account_id, bag) select w.account_id, jsonb_build_object('dust', $6::int + w.paid, 'eggs', $7::int + case when $3 then 1 else 0 end) from w where w.paid > 0
       on conflict (account_id) do update set bag = p.bag || jsonb_build_object('dust', greatest(0, coalesce((p.bag ->> 'dust')::numeric, $6::int)) + (excluded.bag ->> 'dust')::numeric - $6::int, 'eggs', greatest(0, coalesce((p.bag ->> 'eggs')::numeric, $7::int)) + case when $3 then 1 else 0 end), rev = p.rev + 1, updated_at = now() returning p.account_id)
     select w.account_id as id, w.paid as got from w`, [id, s.each, s.egg, s.extra, RACE_MOST, START_BAG.dust, START_BAG.eggs]);
}
