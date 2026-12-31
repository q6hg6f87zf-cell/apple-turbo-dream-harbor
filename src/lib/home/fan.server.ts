import type { Sql } from "@/lib/db";
import { putSetting, setting } from "./accounts.server";
import { FAN_POINTS, fanOwed, fanSum, readPlan, type FanMe, type FanNow, type FanPlan, type FanShown } from "./fan";

/** The Fan Club's half of the database. The rules are in fan.ts, and live_fan is filled by the listener. */
export const fanPlan = async (sql: Sql): Promise<FanPlan> => readPlan(await setting(sql, "fan-club"));
export const saveFanPlan = (sql: Sql, v: unknown) => putSetting(sql, "fan-club", readPlan(v));

type Row = { level: number; best: number; from_level: number; asleep: boolean; score: unknown; at: string; paid: number[] | null };
const one = (r: Row): FanMe => ({ level: r.level, best: r.best, from: r.from_level, asleep: r.asleep, score: r.score === null ? null : Number(r.score), at: new Date(r.at).toISOString(), paid: r.paid ?? [] });
/** Where they are and what's been paid, by their TikTok or by their account. Undefined while Brent's got it switched off. */
export async function readFan(sql: Sql, a: { id: string; personKey: string | null }): Promise<FanNow | undefined> {
  const [plan, rows] = await Promise.all([
    fanPlan(sql),
    a.personKey ? sql.query<Row>("select f.level, f.best, f.from_level, f.asleep, f.score, f.at::text as at, (select array_agg(distinct p.level::int) from squad_fan_pay p where p.person_key = f.person_key or p.account_id = $2) as paid from live_fan f where f.person_key = $1", [a.personKey, a.id]) : Promise.resolve([]),
  ]);
  return plan.on ? { per: plan.per, past: plan.past, me: rows[0] ? one(rows[0]) : null } : undefined;
}
/** For somebody's page. Nothing at all while it's off. */
export async function shownFan(sql: Sql, personKey: string | null): Promise<FanShown | undefined> {
  if (!personKey) return undefined;
  const [plan, rows] = await Promise.all([fanPlan(sql), sql.query<FanShown>("select level, asleep from live_fan where person_key = $1", [personKey])]);
  return plan.on && rows[0] ? { level: rows[0].level, asleep: rows[0].asleep } : undefined;
}

/** What the desk shows, so he can hold it up against TikTok before he switches it on. */
export type FanDesk = {
  plan: FanPlan;
  /** Everybody on the site whose level's been seen, highest first. */
  people: { u: string; name: string; at: string; level: number; from: number; asleep: boolean }[];
  /** Seen in a LIVE, with no account here. Just how many. */
  others: number;
  /** What came down the line in his last LIVE that sent anything. Counts, never names. */
  last: { at: string; heard: Record<string, number> } | null;
  /** Anywhere TikTok's own number for a level isn't the one in our table. `known` is how many it's told us. */
  rules: { known: number; off: { level: number; ours: number; theirs: number }[] };
  /** Moon Dust that'd be waiting for people right now, each way round, at the rate that's picked. */
  due: { here: number; all: number };
};
export async function fanDesk(sql: Sql): Promise<FanDesk> {
  const [plan, people, others, last, rules] = await Promise.all([
    fanPlan(sql),
    sql.query<Row & { u: string; name: string; handle: string }>(`select a.username as u, a.profile ->> 'callName' as name, a.proven as handle, f.level, f.best, f.from_level, f.asleep, f.score, f.at::text as at, (select array_agg(distinct p.level::int) from squad_fan_pay p where p.person_key = f.person_key or p.account_id = a.id) as paid
      from live_fan f join squad_account a on a.person_key = f.person_key where a.met_at is not null and not a.banned order by f.level desc, a.username limit 2000`),
    sql.query<{ n: unknown }>("select count(*) as n from live_fan f where not exists (select 1 from squad_account a where a.person_key = f.person_key and a.met_at is not null and not a.banned)"),
    sql.query<{ at: string; fans: Record<string, Record<string, number>> }>("select started_at::text as at, fans from live_room where account_id is null and fans <> '{}' order by started_at desc limit 1"),
    sql.query<{ level: number; low: unknown }>("select level, low from live_fan_rule order by level"),
  ]);
  const heard: Record<string, number> = {};
  // Each shift wrote its own column. Shifts overlap a little, so these run a touch high, which doesn't matter for what they're for.
  for (const shift of Object.values(last[0]?.fans ?? {})) for (const [k, n] of Object.entries(shift)) heard[k] = (heard[k] ?? 0) + Number(n);
  const waiting = (past: FanPlan["past"]) => people.reduce((n, r) => n + fanSum(fanOwed({ per: plan.per, past, me: one(r) }), plan.per), 0);
  return {
    plan, others: Number(others[0]?.n ?? 0),
    people: people.map((r) => ({ u: r.u, name: r.name, at: r.handle, level: r.level, from: r.from_level, asleep: r.asleep })),
    last: last[0] ? { at: new Date(last[0].at).toISOString(), heard } : null,
    rules: { known: rules.length, off: rules.filter((r) => Number(r.low) !== FAN_POINTS[r.level]).map((r) => ({ level: r.level, ours: FAN_POINTS[r.level], theirs: Number(r.low) })) },
    due: { here: waiting("here"), all: waiting("all") },
  };
}
