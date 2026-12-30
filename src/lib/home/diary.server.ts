import type { Sql } from "@/lib/db";
import type { Account } from "./accounts.server";
import type { Act, Bag, Gave } from "./bag";
import { choose, didOf, EVENING, everybody, isKind, readDiaryPage, SMALL_HOURS, type Did, type Diary, type Entry, type Kind, type Likeness } from "./diary";
import { isRomp } from "./romp";
import { readLook, type Mini } from "./shape";

/** Georgie's diary, kept. What he draws about is in diary.ts; this knows what happened, and writes one page a night. */
/** Something happened. It's only ever a nicety, so it never gets in the way of the thing itself. */
export async function did(sql: Sql, id: string, all: Did[]) {
  if (!all.length) return;
  try { for (const x of all) await sql.query("insert into squad_did (account_id, k, d) select $1, $2, $3::jsonb where (select count(*) from squad_did where account_id = $1 and at > now() - interval '20 hours') < 80", [id, x.k, JSON.stringify(x.d)]); } catch { /* He'll draw something else. */ }
}
export const noteAct = (sql: Sql, id: string, act: Act, gave: Gave, was: Bag, bag: Bag) => did(sql, id, didOf(act, gave, was, bag));

/** Everything between two moments, from wherever it was written down. People who've been shown out aren't in it. */
async function between(sql: Sql, me: Account, from: Date, to: Date): Promise<Did[]> {
  const span = [me.id, from.toISOString(), to.toISOString()];
  const T = (c: string) => `${c} >= $2::timestamptz and ${c} < $3::timestamptz`;
  const NAME = "a.username as u, a.profile ->> 'callName' as name";
  type P = { u: string; name: string };
  const [mine, came, went, romps, notes, fives, gifts, ran, drops, races] = await Promise.all([
    sql.query<{ k: string; d: Record<string, unknown> }>(`select k, d from squad_did where account_id = $1 and ${T("at")} order by id limit 120`, span),
    sql.query<P>(`select ${NAME} from squad_visit v join squad_account a on a.id = v.guest_id where v.host_id = $1 and ${T("v.at")} and not a.banned order by v.at limit 6`, span),
    sql.query<P>(`select ${NAME} from squad_visit v join squad_account a on a.id = v.host_id where v.guest_id = $1 and ${T("v.at")} and not a.banned order by v.at limit 1`, span),
    sql.query<P & { kind: string }>(`select distinct on (r.host_id, r.guest_id) ${NAME}, r.kind from squad_romp r join squad_account a on a.id = case when r.host_id = $1 then r.guest_id else r.host_id end where $1 in (r.host_id, r.guest_id) and ${T("r.at")} and not a.banned order by r.host_id, r.guest_id, r.id desc limit 4`, span),
    sql.query<P>(`select ${NAME} from squad_note n join squad_account a on a.id = n.from_id where n.to_id = $1 and n.from_id <> $1 and ${T("n.created_at")} and not a.banned order by n.created_at limit 5`, span),
    sql.query<P>(`select ${NAME} from squad_five f join squad_account a on a.id = f.from_id where f.to_id = $1 and ${T("f.at")} and not a.banned order by f.at limit 5`, span),
    sql.query<{ dust: number; eggs: number }>(`select dust, eggs from squad_bonus where account_id = $1 and ${T("seen_at")} order by at limit 2`, span),
    sql.query<P & { trip: string; did: unknown }>(`select d.trip::text as trip, d.did, ${NAME} from squad_dash d join squad_account a on a.id = d.host_id where d.from_id = $1 and ${T("d.came_at")} and not a.banned order by d.id limit 24`, span),
    sql.query<P & { did: unknown }>(`select d.did, ${NAME} from squad_dash d join squad_account a on a.id = d.from_id where d.host_id = $1 and ${T("d.came_at")} and not a.banned order by d.id limit 6`, span),
    sql.query<{ n: number; caught: boolean; all: boolean; mine: boolean }>(
      `select (select count(*)::int from squad_racer y where y.race_id = r.id) as n, coalesce(x.caught, false) as caught, r.egg as all, r.by_id = $1 as mine from squad_race r left join squad_racer x on x.race_id = r.id and x.account_id = $1
       where r.how = 'done' and (x.account_id is not null or r.by_id = $1) and ${T("r.ends_at")} order by r.ends_at desc limit 1`, span),
  ]);
  const him = (r: P) => ({ u: r.u, name: r.name });
  // The longest run of the day is the one he'd tell you about.
  const trips = new Map<string, (typeof ran)[number][]>();
  for (const r of ran) trips.set(r.trip, [...(trips.get(r.trip) ?? []), r]);
  const far = [...trips.values()].sort((a, b) => b.length - a.length)[0];
  const acts = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : []);
  return [
    ...mine.flatMap((r): Did[] => (isKind(r.k) ? [{ k: r.k, d: r.d ?? {} }] : [])),
    ...races.map((r): Did => ({ k: "race", d: { n: Number(r.n), caught: r.caught, all: r.all, mine: r.mine } })),
    ...(far ? [{ k: "ran" as const, d: { to: far.map(him), did: acts(far.flatMap((x) => acts(x.did))) } }] : []),
    ...drops.map((r): Did => ({ k: "drop", d: { ...him(r), did: acts(r.did) } })),
    ...romps.filter((r) => isRomp(r.kind)).map((r): Did => ({ k: "romp", d: { ...him(r), kind: r.kind } })),
    ...came.map((r): Did => ({ k: "came", d: him(r) })), ...went.map((r): Did => ({ k: "went", d: him(r) })),
    ...notes.map((r): Did => ({ k: "note", d: him(r) })), ...fives.map((r): Did => ({ k: "five", d: him(r) })),
    ...gifts.map((g): Did => ({ k: "gift", d: { dust: Number(g.dust), eggs: Number(g.eggs) } })),
  ];
}

const DAY = 864e5;
/** What time it is where they are, as if it were UTC. `off` is what their browser says it's out by, in minutes. */
const local = (now: number, off: number) => new Date(now - off * 60_000);
const readOff = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-840, Math.min(840, Math.round(v))) : 360);
const seedOf = (id: string, day: string) => { let h = 2166136261; for (const c of `${id}${day}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2_000_000_000 || 1; };
/**
 * Writes tonight's page if it's time and there isn't one: any time from eight in the evening, about the day so far. If they
 * didn't come by that late, it's waiting in the morning and it's about the day before. A day they weren't here has no page at
 * all: he only draws what he saw, and nobody should come back to a stack of empty ones.
 */
export async function write(sql: Sql, me: Account, offset: unknown, now = Date.now()): Promise<Entry | null> {
  const off = readOff(offset);
  const here = local(now, off);
  const late = here.getUTCHours() >= EVENING;
  const midnight = Date.UTC(here.getUTCFullYear(), here.getUTCMonth(), here.getUTCDate());
  const day = new Date(late ? midnight : midnight - DAY).toISOString().slice(0, 10);
  const last = await sql.query<{ day: string; page: unknown; upto: string }>("select day::text as day, page, upto::text as upto from squad_diary where account_id = $1 order by day desc limit 3", [me.id]);
  if (last[0] && last[0].day >= day) return null;
  // Up to now, or for a page in the morning, up to the small hours. Never further back than a couple of days.
  const to = late ? now : Math.min(now, midnight + SMALL_HOURS * 3600_000 + off * 60_000);
  const from = Math.max(last[0] ? Date.parse(last[0].upto) : 0, to - (late ? 1.2 : 1.4) * DAY);
  const facts = await between(sql, me, new Date(from), new Date(to));
  if (!late && !facts.length) return null;
  const { month, day: born } = me.profile.birth;
  if (month === Number(day.slice(5, 7)) && born === Number(day.slice(8, 10))) facts.unshift({ k: "birthday", d: { name: me.profile.callName } });
  const [{ n }] = await sql.query<{ n: number }>("select count(*)::int as n from squad_diary where account_id = $1", [me.id]);
  const page = choose(facts, last.flatMap((l): Kind[] => { const k = readDiaryPage(l.page)?.main.k; return k ? [k] : []; }), seedOf(me.id, day), Number(n) + 1);
  // What everybody had on, so he can get their hats right, and so an old page stays how it was.
  const like = (m: Mini): Likeness => [m.paint, m.glow, m.trim, m.hat];
  page.him = like(me.look.mini);
  const people = everybody(page);
  if (people.length || ["race", "live"].includes(page.main.k)) {
    const rows = await sql.query<{ u: string; page: unknown; owner: boolean }>("select username as u, page, is_owner as owner from squad_account where not banned and (username = any($1::text[]) or is_owner) limit 20", [people.map((x) => x.u)]);
    page.who = Object.fromEntries([...rows.filter((r) => r.owner).map((r): [string, Likeness] => ["Brent", like(readLook(r.page).mini)]), ...people.flatMap((x): [string, Likeness][] => { const r = rows.find((q) => q.u === x.u); return r ? [[x.name, like(readLook(r.page).mini)]] : []; })]);
  }
  const done = await sql.query("insert into squad_diary (account_id, day, page, upto) values ($1, $2, $3::jsonb, to_timestamp($4::double precision / 1000)) on conflict do nothing returning day", [me.id, day, JSON.stringify(page), to]);
  return done.length ? { day, page, read: false } : null;
}
/** Somebody who's been shown out, or has closed their account, is "a friend" from then on, on every page there is. */
async function decent(sql: Sql, pages: Entry[]): Promise<Entry[]> {
  const us = new Set<string>();
  const each = (f: (d: Record<string, unknown>) => void) => { for (const e of pages) for (const x of [e.page.main, ...e.page.bits]) { f(x.d); if (Array.isArray(x.d.to)) x.d.to.forEach((y) => y && typeof y === "object" && f(y as Record<string, unknown>)); } };
  each((d) => { if (typeof d.u === "string" && d.u) us.add(d.u); });
  if (!us.size) return pages;
  const ok = new Set((await sql.query<{ u: string }>("select username as u from squad_account where username = any($1::text[]) and not banned", [[...us]])).map((r) => r.u));
  each((d) => { if (typeof d.u === "string" && d.u && !ok.has(d.u)) { if (typeof d.name === "string") for (const e of pages) delete e.page.who?.[d.name]; d.name = "a friend"; d.u = ""; } });
  return pages;
}
export async function readDiary(sql: Sql, me: Account, before = "", most = 60): Promise<Diary> {
  const rows = await sql.query<{ day: string; page: unknown; read: boolean; n: number }>("select day::text as day, page, read_at is not null as read, count(*) over ()::int as n from squad_diary where account_id = $1 and ($2 = '' or day < $2::date) order by day desc limit $3", [me.id, before, most]);
  const pages = rows.flatMap((r): Entry[] => { const page = readDiaryPage(r.page); return page ? [{ day: r.day, page, read: r.read }] : []; });
  return { pages: await decent(sql, pages), n: Number(rows[0]?.n ?? 0) };
}
export const wasRead = (sql: Sql, me: Account) => sql.query("update squad_diary set read_at = now() where account_id = $1 and read_at is null", [me.id]);
/** For the card on the home screen: whether there's a page they haven't seen, and whether it's time for a new one. */
export async function diaryDue(sql: Sql, me: Account, offset: unknown, now = Date.now()): Promise<{ fresh: boolean; n: number }> {
  if (await write(sql, me, offset, now)) return { fresh: true, n: 1 };
  const [r] = await sql.query<{ n: number }>("select count(*)::int as n from squad_diary where account_id = $1 and read_at is null", [me.id]);
  return { fresh: Number(r.n) > 0, n: Number(r.n) };
}
/** The last few, in a line each, for Tyrone when it's just the two of them. */
export async function diaryBrief(sql: Sql, me: Account): Promise<string> {
  const { pages } = await readDiary(sql, me, "", 6);
  if (!pages.length) return "";
  const { caption } = await import("./diary");
  return `GEORGIE'S DIARY, his last few pages (he draws them, and this is what they're of): ${pages.map((p) => `${p.day}: ${caption(p.page.main)}`).join(" ")}`;
}
/** What's been written about is done with. */
export const tidyDid = (sql: Sql) => sql.query("delete from squad_did where at < now() - interval '40 days'");
