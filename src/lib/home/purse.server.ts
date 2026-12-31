import { shut } from "./friends.server";
import { settleDares } from "./notes.server";
import type { Sql } from "@/lib/db";
import { byName, faceFor, setting, standingOf, type Account } from "./accounts.server";
import { dayOf, GAME_TIME, play, readBag, statsOf, type Act, type Arcade, type Bag, type Facts, type Played } from "./bag";
import { noteAct } from "./diary.server";
import { fanDust } from "./fan";
import { readFan } from "./fan.server";
import { wornOf } from "./journey";
import { readLook, readProfile, type Mini } from "./shape";
import { solves, starMap } from "./starmap";
import { dropNow, type Drop } from "./drops";

/** What a member's carrying. The rules are in bag.ts; this only reads, checks and saves. */
export async function readFacts(sql: Sql, a: Account, now = Date.now()): Promise<Facts> {
  const [st, mine, drop, fan] = await Promise.all([
    standingOf(sql, a.personKey),
    a.personKey ? sql.query<{ id: string }>("select session_id as id from live_visit where person_key = $1 and last_at > now() - interval '60 days' order by first_at desc limit 40", [a.personKey]) : Promise.resolve([]),
    readDrop(sql, now),
    readFan(sql, a),
  ]);
  return { points: st?.points ?? 0, lives: st?.lives ?? 0, sessions: mine.map((m) => m.id).reverse(), drop: drop?.id ?? null, owner: a.owner, seed: a.id, worn: wornOf(a.look.mini), ...(fan && { fan }) };
}
/** The egg drop that's open right now: Brent's own, or one of the hourly ones while he's LIVE. */
export async function readDrop(sql: Sql, now = Date.now()): Promise<Drop | null> {
  const [mine, live] = await Promise.all([
    setting<Drop>(sql, "egg-drop"),
    sql.query<{ id: string; at: string }>("select session_id as id, started_at::text as at from squad_live where is_live and observed_at > now() - interval '2 minutes' order by started_at desc limit 1"),
  ]);
  return dropNow(mine, live[0] ? { id: live[0].id, at: Date.parse(live[0].at) } : null, now);
}
export async function readPurse(sql: Sql, a: Account, now = Date.now()) {
  const [facts, rows] = await Promise.all([readFacts(sql, a, now), sql.query<{ bag: unknown; rev: number }>("select bag, rev from squad_purse where account_id = $1", [a.id])]);
  const bag = readBag(rows[0]?.bag);
  return { bag, facts, stats: statsOf(bag, facts), rev: rows[0]?.rev ?? -1 };
}
async function put(sql: Sql, id: string, bag: Bag, rev: number) {
  const done = rev < 0
    ? await sql.query("insert into squad_purse (account_id, bag) values ($1, $2::jsonb) on conflict do nothing returning rev", [id, JSON.stringify(bag)])
    : await sql.query("update squad_purse set bag = $2::jsonb, rev = rev + 1, updated_at = now() where account_id = $1 and rev = $3 returning rev", [id, JSON.stringify(bag), rev]);
  return done.length > 0;
}
/**
 * Fan Club levels: the dust and the note of what it was for go in together, or not at all. If another tap, another phone or another
 * account with the same TikTok got there first, the note can't be written twice, so the dust doesn't land either.
 */
async function putFans(sql: Sql, a: Account, bag: Bag, rev: number, levels: number[], per: number) {
  const save = rev < 0
    ? "insert into squad_purse (account_id, bag) select $1, $2::jsonb where $3::integer < 0 on conflict do nothing returning account_id"
    : "update squad_purse set bag = $2::jsonb, rev = rev + 1, updated_at = now() where account_id = $1 and rev = $3::integer returning account_id";
  try {
    return (await sql.query(
      `with p as (${save}) insert into squad_fan_pay (person_key, level, account_id, dust) select $4, t.level, p.account_id, t.dust from p, unnest($5::integer[], $6::integer[]) as t (level, dust) returning level`,
      [a.id, JSON.stringify(bag), rev, a.personKey, levels, levels.map((l) => fanDust(l, per))])).length > 0;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return false;
    throw error;
  }
}
/** Does one thing with the purse. If something else changed it in between, it starts over with the new numbers. */
export async function doIt(sql: Sql, a: Account, act: Act, now = Date.now(), dice = Math.random): Promise<Played | { ok: false; error: "busy" }> {
  for (let i = 0; i < 4; i += 1) {
    const p = await readPurse(sql, a, now);
    const r = play(p.bag, act, p.facts, now, dice());
    if (!r.ok) return r;
    if (r.gave.fans ? await putFans(sql, a, r.bag, p.rev, r.gave.fans, p.facts.fan!.per) : await put(sql, a.id, r.bag, p.rev)) { await noteAct(sql, a.id, act, r.gave, p.bag, r.bag); return r; }
  }
  return { ok: false, error: "busy" };
}
// ---- the garden, between friends ----
/** Only somebody who can be found. Yourself doesn't count. */
async function friend(sql: Sql, me: Account, username: string) {
  const a = await byName(sql, username);
  return a && a.id !== me.id && !(await shut(sql, me.id, a.id)) ? a : null;
}
/** Waters a friend's garden. Theirs first: if there's nothing to water, you haven't used up your turn. */
export async function splashFor(sql: Sql, me: Account, username: string, now = Date.now()): Promise<Played | { ok: false; error: "busy" | "nobody" }> {
  const to = await friend(sql, me, username);
  if (!to) return { ok: false, error: "nobody" };
  const mine = play((await readPurse(sql, me, now)).bag, { do: "splash", who: to.username }, await readFacts(sql, me, now), now, 0);
  if (!mine.ok) return mine;
  const theirs = await doIt(sql, to, { do: "rained", by: me.username }, now);
  return theirs.ok ? doIt(sql, me, { do: "splash", who: to.username }, now) : theirs;
}
/** A flower from your basket into theirs. If it can't get there, it comes back. */
export async function giveTo(sql: Sql, me: Account, username: string, k: string, now = Date.now()): Promise<Played | { ok: false; error: "busy" | "nobody" }> {
  const to = await friend(sql, me, username);
  if (!to) return { ok: false, error: "nobody" };
  const mine = await doIt(sql, me, { do: "give", k }, now);
  if (!mine.ok) return mine;
  const theirs = await doIt(sql, to, { do: "given", k, from: me.username }, now);
  if (theirs.ok) return mine;
  await doIt(sql, me, { do: "given", k, from: "", back: true }, now);
  return theirs;
}
/** A seed or some fruit for a friend, by private message. Out of one pocket before it's in the other, and back again if it can't be. */
export async function handOver(sql: Sql, me: Account, to: Account, what: "seed" | "fruit", k: string, now = Date.now()): Promise<Played | { ok: false; error: "busy" }> {
  const mine = await doIt(sql, me, { do: "part", what, k }, now);
  if (!mine.ok) return mine;
  const theirs = await doIt(sql, to, { do: "gift", what, k }, now);
  if (theirs.ok) return mine;
  await doIt(sql, me, { do: "gift", what, k }, now);
  return theirs;
}
export async function startGame(sql: Sql, a: Account, game: Arcade) {
  await sql.query("insert into squad_purse (account_id, game, game_at) values ($1, $2, now()) on conflict (account_id) do update set game = excluded.game, game_at = now()", [a.id, game]);
}
/** A score only counts for a game that was started here, once, and only if there was time to get it. */
export async function endGame(sql: Sql, a: Account, game: Arcade, score: number): Promise<Awaited<ReturnType<typeof doIt>> | { ok: false; error: "too quick" }> {
  const took = await sql.query<{ ms: unknown }>(
    `with was as (select account_id, game_at from squad_purse where account_id = $1 and game = $2 for update)
     update squad_purse p set game = null from was where p.account_id = was.account_id returning extract(epoch from now() - was.game_at) * 1000 as ms`,
    [a.id, game],
  );
  const ms = Number(took[0]?.ms ?? 0);
  if (!took[0] || ms < GAME_TIME[game](score) || ms > 3 * 3600_000) return { ok: false, error: "too quick" };
  const r = await doIt(sql, a, { do: "game", game, score });
  if (r.ok && score > 0) { await keepScore(sql, a.id, game, score); await settleDares(sql, a.id, game, score); }
  return r;
}
/** `EVER` is the best there's been. Everything else is one day. */
export const EVER = "1970-01-01";
/** Higher is better, except the Star Map, where it's how long it took. */
export async function keepScore(sql: Sql, id: string, game: Arcade | "map", score: number, day = dayOf(Date.now())) {
  const pick = game === "map" ? "least" : "greatest";
  for (const d of [day, EVER]) await sql.query(`insert into squad_score as s (game, day, account_id, score) values ($1, $2, $3, $4) on conflict (game, day, account_id) do update set score = ${pick}(s.score, excluded.score), at = case when ${pick}(s.score, excluded.score) = s.score then s.at else now() end`, [game, d, id, score]);
}
export type Score = { u?: string; name: string; mini?: Mini; face?: string; score: number; me: boolean };
/** The squad's best: today's and ever. Somebody hiding from the boards has no name here either. */
export async function scores(sql: Sql, me: Account, game: Arcade | "map", day = dayOf(Date.now())): Promise<{ today: Score[]; ever: Score[] }> {
  const one = async (d: string) => (await sql.query<{ username: string; profile: unknown; page: unknown; hidden: boolean; face: string | null; id: string; score: unknown }>(
    `select a.id, a.username, a.profile, a.page, a.hidden, (select f.stamp from squad_face f where f.account_id = a.id) as face, s.score from squad_score s join squad_account a on a.id = s.account_id
     where s.game = $1 and s.day = $2 and not a.banned order by s.score ${game === "map" ? "asc" : "desc"}, s.at limit 20`, [game, d])).map((r): Score => {
    const mine = r.id === me.id;
    if (r.hidden && !mine) return { name: "A quiet star", score: Number(r.score), me: false };
    const look = readLook(r.page);
    return { u: r.username, name: readProfile(r.profile).callName, mini: look.mini, face: faceFor(look, r.face), score: Number(r.score), me: mine };
  });
  const [today, ever] = await Promise.all([one(day), one(EVER)]);
  return { today, ever };
}
// ---- the day's Star Map ----
/** The clock starts the first time they open it, and it's ours, not theirs. */
export async function openMap(sql: Sql, a: Account, day = dayOf(Date.now())): Promise<{ day: string; since: number; ms: number | null }> {
  await sql.query("insert into squad_puzzle (account_id, day) values ($1, $2) on conflict do nothing", [a.id, day]);
  const r = (await sql.query<{ since: unknown; ms: number | null }>("select extract(epoch from now() - started_at) * 1000 as since, ms from squad_puzzle where account_id = $1 and day = $2", [a.id, day]))[0];
  return { day, since: Math.round(Number(r.since)), ms: r.ms };
}
export async function solveMap(sql: Sql, a: Account, day: string, path: unknown) {
  // Just after midnight, yesterday's still counts if that's the one they had open.
  const now = Date.now();
  if (day !== dayOf(now) && day !== dayOf(now - 6 * 3600_000)) return { ok: false as const, error: "old" };
  if (!solves(starMap(day), path)) return { ok: false as const, error: "wrong" };
  const done = await sql.query<{ ms: number }>("update squad_puzzle set ms = least(86400000, greatest(1000, extract(epoch from now() - started_at) * 1000))::int where account_id = $1 and day = $2 and ms is null returning ms", [a.id, day]);
  if (!done[0]) return { ok: false as const, error: "already" };
  const r = await doIt(sql, a, { do: "map", day });
  await keepScore(sql, a.id, "map", done[0].ms, day);
  return r.ok ? { ...r, ms: done[0].ms } : r;
}
