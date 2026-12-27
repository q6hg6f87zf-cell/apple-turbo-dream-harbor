import type { Sql } from "@/lib/db";
import { setting, standingOf, type Account } from "./accounts.server";
import { GAME_TIME, play, readBag, statsOf, type Act, type Bag, type Facts, type Played } from "./bag";
import { dropNow, type Drop } from "./drops";

/** What a member's carrying. The rules are in bag.ts; this only reads, checks and saves. */
export async function readFacts(sql: Sql, a: Account, now = Date.now()): Promise<Facts> {
  const [st, mine, drop] = await Promise.all([
    standingOf(sql, a.personKey),
    a.personKey ? sql.query<{ id: string }>("select session_id as id from live_visit where person_key = $1 and last_at > now() - interval '60 days' order by first_at desc limit 40", [a.personKey]) : Promise.resolve([]),
    readDrop(sql, now),
  ]);
  return { points: st?.points ?? 0, lives: st?.lives ?? 0, sessions: mine.map((m) => m.id).reverse(), drop: drop?.id ?? null, owner: a.owner, seed: a.id };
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
/** Does one thing with the purse. If something else changed it in between, it starts over with the new numbers. */
export async function doIt(sql: Sql, a: Account, act: Act, now = Date.now(), dice = Math.random): Promise<Played | { ok: false; error: "busy" }> {
  for (let i = 0; i < 4; i += 1) {
    const p = await readPurse(sql, a, now);
    const r = play(p.bag, act, p.facts, now, dice());
    if (!r.ok || (await put(sql, a.id, r.bag, p.rev))) return r;
  }
  return { ok: false, error: "busy" };
}
export async function startGame(sql: Sql, a: Account, game: "run" | "trail") {
  await sql.query("insert into squad_purse (account_id, game, game_at) values ($1, $2, now()) on conflict (account_id) do update set game = excluded.game, game_at = now()", [a.id, game]);
}
/** A score only counts for a game that was started here, once, and only if there was time to get it. */
export async function endGame(sql: Sql, a: Account, game: "run" | "trail", score: number): Promise<Awaited<ReturnType<typeof doIt>> | { ok: false; error: "too quick" }> {
  const took = await sql.query<{ ms: unknown }>(
    `with was as (select account_id, game_at from squad_purse where account_id = $1 and game = $2 for update)
     update squad_purse p set game = null from was where p.account_id = was.account_id returning extract(epoch from now() - was.game_at) * 1000 as ms`,
    [a.id, game],
  );
  const ms = Number(took[0]?.ms ?? 0);
  if (!took[0] || ms < GAME_TIME[game](score) || ms > 3 * 3600_000) return { ok: false, error: "too quick" };
  return doIt(sql, a, { do: "game", game, score });
}
