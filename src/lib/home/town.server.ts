import type { FriendNews } from "./friends";
import { unread } from "./notes.server";
import { newsCard, roomsUnread } from "./rooms.server";
import { friendNews } from "./friends.server";
import type { Bonus } from "./bonus";
import { unopened } from "./bonus.server";
import type { Caller } from "./romp";
import { atTheDoor } from "./romp.server";
import { helpDots } from "./tickets.server";
import type { Sql } from "@/lib/db";
import { roomKnocks } from "@/lib/live/ear.server";
import { putSetting, setting, type Account } from "./accounts.server";
import { dayOf, readBag } from "./bag";
import { onNow, tellDraw, untold } from "./draws.server";
import { cheer } from "./fire.server";
import { critter, CRITTERS } from "./goods";
import { roomsOn, type RoomRow } from "./receipts.server";
import { faceFor } from "./accounts.server";
import { readLook, readProfile, tidy, type Mini } from "./shape";
import { homeZone } from "./zone";
import type { Bell } from "./plans";
import { bells } from "./plans.server";
import { anyFight } from "./battles.server";

/** What's on, what's coming, and Tyrone's shouts at the campfire. */
export type Happening = { id: string; kind: "event" | "birthday"; title: string; about: string; link: string; at: string; going: number; mine: boolean; u?: string; mini?: Mini; face?: string };
export type Now = { v: string; /** Who wants to be friends, and who's just said yes. */ friends: FriendNews; /** Private messages they haven't read. */ letters: number; said: number; last: { name: string; body: string } | null; rooms: RoomRow[]; /** Somebody's in a battle this minute. */ fight: boolean; next: Happening[]; knocks: string[]; /** Georgies who came over today that they haven't seen yet. */ door: Pick<Caller, "u" | "name" | "mini">[]; /** A draw that's about to start or going on right now. */ draw: { id: string; title: string; host: string; starts: string | null; official: boolean } | null; /** Tickets with something new in them. */ help: { mine: number; desk: number }; /** Dust from Brent they haven't opened yet, oldest first. */ gifts: Bonus[]; /** Plans they're in on that are about to start. */ plans: Bell[] };
const CLUB = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];
const LIVES = [10, 25, 50, 100, 250, 500];
const STREAK = [7, 30, 100, 365];
const TZ = homeZone();
const n = (v: number) => v.toLocaleString("en-CA");
const top = (list: number[], v: number) => list.filter((x) => v >= x).at(-1) ?? 0;

/** Birthdays this month and events ahead. */
export async function happenings(sql: Sql, me: Account, days = 60): Promise<Happening[]> {
  const [events, people] = await Promise.all([
    sql.query<Record<string, unknown>>("select e.id, e.title, e.about, e.link, e.starts_at::text as at, (select count(*) from squad_event_in i where i.event_id = e.id) as going, exists (select 1 from squad_event_in i where i.event_id = e.id and i.account_id = $1) as mine from squad_event e where not e.gone and e.starts_at > now() - interval '3 hours' and e.starts_at < now() + make_interval(days => $2::int) order by e.starts_at limit 60", [me.id, days]),
    sql.query<Record<string, unknown>>(
      `select a.username, a.profile, a.page, (select f.stamp from squad_face f where f.account_id = a.id) as face, d.at::text as at from squad_account a, generate_series(0, $1::int) g (i), lateral (select ((now() at time zone '${TZ}')::date + g.i) as at) d
       where a.met_at is not null and not a.banned and (a.id = $2 or not a.hidden and a.profile -> 'show' ? 'birthday') and (a.profile -> 'birth' ->> 'month')::int = extract(month from d.at) and (a.profile -> 'birth' ->> 'day')::int = extract(day from d.at) order by d.at limit 60`, [Math.min(days, 366), me.id]),
  ]);
  return [
    ...events.map((e): Happening => ({ id: String(e.id), kind: "event", title: String(e.title), about: String(e.about), link: String(e.link), at: new Date(String(e.at)).toISOString(), going: Number(e.going), mine: Boolean(e.mine) })),
    ...people.map((p): Happening => { const look = readLook(p.page); return { id: `b:${p.username}:${p.at}`, kind: "birthday", title: readProfile(p.profile).callName, about: "", link: "", at: `${String(p.at).slice(0, 10)}T12:00:00.000Z`, going: 0, mine: false, u: String(p.username), mini: look.mini, face: faceFor(look, p.face as string | null) }; }),
  ].sort((a, b) => a.at.localeCompare(b.at));
}
/** Goes round once every few minutes, called by whoever's here. Each shout has a key, so it can't happen twice. */
export async function cry(sql: Sql, now = Date.now()) {
  const last = (await setting<number>(sql, "crier")) ?? 0;
  if (now - last < 4 * 60_000) return 0;
  await putSetting(sql, "crier", now);
  let told = 0;
  const tell = async (...a: Parameters<typeof cheer> extends [Sql, ...infer R] ? R : never) => { if (told < 6 && (await cheer(sql, ...a))) told += 1; };
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  const [, m, d] = day.split("-").map(Number);
  const people = await sql.query<{ id: string; username: string; profile: unknown; settings: { cheer?: boolean } | null; bag: unknown; points: unknown; lives: unknown }>(
    `select a.id, a.username, a.profile, a.settings, p.bag, r.points, r.lives from squad_account a left join squad_purse p on p.account_id = a.id left join squad_board_row r on r.period = 'all' and r.person_key = a.person_key
     where a.met_at is not null and not a.banned and not a.hidden and coalesce((a.settings ->> 'cheer')::boolean, true)`);
  for (const a of people) {
    const p = readProfile(a.profile);
    const who = { u: a.username, name: p.callName };
    // Birthdays wait for a decent hour.
    if (hour >= 7 && p.show.includes("birthday") && p.birth.month === m && p.birth.day === d) await tell(`birthday:${a.id}:${day.slice(0, 4)}`, { kind: "birthday", ...who }, `Happy birthday, ${p.callName}! I'll be damned, another lap round the sun and you're still upright. Wish 'em a good one, partners.`);
    const club = top(CLUB, Number(a.points ?? 0));
    if (club) await tell(`club:${a.id}:${club}`, { kind: "club", ...who, n: club }, `${p.callName} just reached the ${n(club)} Club. That's a lot of showing up, partner.`);
    const lives = top(LIVES, Number(a.lives ?? 0));
    if (lives) await tell(`lives:${a.id}:${lives}`, { kind: "lives", ...who, n: lives }, `${lives} LIVEs for ${p.callName}. Your chair's got a groove in it, partner.`);
    if (!a.bag) continue;
    const bag = readBag(a.bag);
    const streak = top(STREAK, bag.longest);
    if (streak) await tell(`streak:${a.id}:${streak}`, { kind: "streak", ...who, n: streak }, `${streak} days in a row from ${p.callName}. I set my clock by that.`);
    const found = Object.keys(bag.critters);
    if (found.length >= CRITTERS.length) await tell(`critters:${a.id}:${CRITTERS.length}`, { kind: "critters", ...who, n: CRITTERS.length }, `${p.callName} found every last critter in Moon Club. All ${CRITTERS.length}. I'll be damned.`);
    for (const c of found) if (critter(c)?.rarity === "legendary") await tell(`legendary:${a.id}:${c}`, { kind: "legendary", ...who, what: critter(c)!.name }, `${p.callName} has a ${critter(c)!.name}. My sensors are still arguing about it.`);
  }
  const events = await sql.query<{ id: string; title: string; mins: unknown }>("select id, title, extract(epoch from starts_at - now()) / 60 as mins from squad_event where not gone and starts_at between now() - interval '20 minutes' and now() + interval '24 hours'");
  for (const e of events) {
    if (Number(e.mins) <= 5) await tell(`event:${e.id}`, { kind: "event", what: e.title }, `It's time, partners: ${e.title}.`);
    else if (Number(e.mins) <= 60) await tell(`hour:${e.id}`, { kind: "soon", what: e.title, n: 1 }, `${e.title} starts within the hour. Boots on.`);
    else await tell(`day:${e.id}`, { kind: "soon", what: e.title, n: 24 }, `Coming up in the next day: ${e.title}.`);
  }
  for (const id of await untold(sql)) await tellDraw(sql, id);
  const polls = await sql.query<{ id: string; question: string; win: string | null }>(
    `update squad_poll p set told = true where p.ends_at <= now() and not p.told returning p.id, p.question, (select string_agg(p.options ->> x.pick::int, ', ') from (select pick, rank() over (order by count(*) desc) as r from squad_vote where poll_id = p.id group by pick) x where x.r = 1) as win`);
  for (const p of polls) if (p.win) await tell(`poll:${p.id}`, { kind: "poll", what: p.question, name: p.win }, `The votes are in. "${p.question}" went to ${p.win}.`);
  return told;
}
export async function readNow(sql: Sql, me: Account, said: number): Promise<Now> {
  const [letters, friends, gifts, door, rooms, next, knocks, help, draw, plans, fight, last] = await Promise.all([Promise.all([unread(sql, me), roomsUnread(sql, me), newsCard(sql, me)]).then(([a, b, c]) => a + b + (c.muted ? 0 : c.fresh)), friendNews(sql, me), unopened(sql, me), atTheDoor(sql, me, dayOf(Date.now())), roomsOn(sql, me), happenings(sql, me, 30), roomKnocks(sql), helpDots(sql, me), onNow(sql, me), bells(sql, me), anyFight(sql),
    sql.query<{ name: string | null; body: string; what: string }>("select a.profile ->> 'callName' as name, left(s.body, 120) as body, case when s.poll_id is not null then 'poll' when s.media_id is not null then 'photo' when s.sticker_id is not null then 'sticker' when s.gif is not null then 'gif' else '' end as what from squad_say s left join squad_account a on a.id = s.account_id where not s.gone and not s.thinking and (a.id is null or not a.banned) order by s.id desc limit 1")]);
  return { v: (process.env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 12), said, last: last[0] ? { name: last[0].name ?? "Tyrone", body: last[0].body || ({ poll: "Started a poll", photo: "Sent a photo", sticker: "Sent a sticker", gif: "Sent a GIF" }[last[0].what] ?? "") } : null, rooms, fight, next: next.slice(0, 6), knocks, draw, help, gifts, door, friends, letters, plans };
}
export async function saveEvent(sql: Sql, raw: Record<string, unknown>) {
  const title = tidy(raw.title, 80);
  const at = typeof raw.at === "string" ? Date.parse(raw.at) : NaN;
  const link = tidy(raw.link, 300);
  if (!title || !(at > Date.now() - 864e5 && at < Date.now() + 730 * 864e5) || (link && !/^https:\/\/[^\s"<>]+$/.test(link))) return false;
  await sql.query("insert into squad_event (title, about, link, starts_at) values ($1, $2, $3, $4)", [title, tidy(raw.about, 600), link, new Date(at).toISOString()]);
  return true;
}
export const dropEvent = async (sql: Sql, id: string) => (await sql.query("update squad_event set gone = true where id = $1 returning id", [id])).length > 0;
export async function goTo(sql: Sql, me: Account, id: string, on: boolean) {
  await (on ? sql.query("insert into squad_event_in (event_id, account_id) select id, $2 from squad_event where id = $1 and not gone on conflict do nothing", [id, me.id]) : sql.query("delete from squad_event_in where event_id = $1 and account_id = $2", [id, me.id]));
}
