/**
 * Brent's Fan Club on TikTok: what each level takes, what it pays here, and nothing else. No clock, dice or database, so the
 * server, the practice copy and the tests all run the same sums. bag.ts pays it out.
 *
 * TikTok hasn't published what a level takes. FAN_POINTS is a table a LIVE agency in Japan put together (last updated November 17, 2026), so it's a good guide and
 * not gospel. Whenever TikTok's own numbers come down the line they're kept in `live_fan_rule`, and Brent's desk shows both. To
 * change what a level's worth, change this list or FAN_PLAN. Anything already collected stays collected.
 */
/** Fan points in all, by level. 0 is not being in it. A coin sent is a point, and turning up is worth a few dozen a day. */
export const FAN_POINTS = [
  0, 26, 100, 180, 280, 400, 530, 690, 880, 1090, 1350, 1640, 1990, 2400, 2870, 3420, 4070, 4840, 5730, 6770, 7980, 9400, 11_100, 13_000, 15_300, 18_000,
  21_100, 24_700, 29_000, 34_000, 39_800, 46_700, 54_700, 64_100, 75_000, 87_800, 102_000, 120_400, 141_000, 165_000, 191_000,
  220_000, 252_000, 286_000, 323_000, 363_000, 405_000, 450_000, 498_000, 549_000, 602_000,
];
export const TOP_FAN = FAN_POINTS.length - 1;
/** No level's worth less than this, or the first dozen wouldn't be worth a tap. */
export const LEAST_FAN = 5;
/** How many fan points make one Moon Dust. Brent picks one at his desk. */
export const FAN_RATES = [200, 100, 50, 25] as const;
/**
 * `past` is what somebody gets for the levels they had before the site first saw them: nothing, so everybody climbs from where they
 * are, or all of them at once.
 */
export type FanPlan = { on: boolean; per: number; past: "here" | "all" };
/** Off until a real LIVE has shown that the levels coming in are the right ones. */
export const FAN_PLAN: FanPlan = { on: false, per: 100, past: "here" };
export function readPlan(v: unknown): FanPlan {
  const p = (v && typeof v === "object" ? v : {}) as Partial<FanPlan>;
  return { on: p.on === true, per: FAN_RATES.find((r) => r === p.per) ?? FAN_PLAN.per, past: p.past === "all" ? "all" : "here" };
}
/** What one level takes, from the one before it. */
export const stepOf = (level: number) => (level < 1 || level > TOP_FAN ? 0 : FAN_POINTS[level] - FAN_POINTS[level - 1]);
/** What one level pays: the same share of whatever it took, all the way up. */
export const fanDust = (level: number, per: number) => (level < 1 || level > TOP_FAN ? 0 : Math.max(LEAST_FAN, Math.round(stepOf(level) / per)));
export const fanSum = (levels: number[], per: number) => levels.reduce((n, l) => n + fanDust(l, per), 0);

/** Somebody's place in it. `best` only ever goes up, and `from` is where they were when the site first saw them. */
export type FanMe = { level: number; best: number; from: number; /** Gray: TikTok's paused it until they send another Heart Me. */ asleep: boolean; /** TikTok's own count of their points, when it's sent one. */ score: number | null; /** When a LIVE last showed it. */ at: string; /** Levels that have paid. */ paid: number[] };
/** What the page gets. Left out altogether while Brent's got it switched off. `me` is null until a LIVE's shown their level. */
export type FanNow = { per: number; past: FanPlan["past"]; me: FanMe | null };
/** Levels they've reached and haven't been paid for, lowest first. */
export function fanOwed(f: FanNow | null | undefined): number[] {
  if (!f?.me) return [];
  const { best, from, paid } = f.me;
  const start = f.past === "all" ? 0 : from;
  return Array.from({ length: Math.max(0, Math.min(TOP_FAN, best) - start) }, (_, i) => start + i + 1).filter((l) => !paid.includes(l));
}
/** How far they are into the level they're on, from 0 to 1, but only when TikTok's said how many points they have. */
export function fanFar(me: Pick<FanMe, "level" | "score">): { far: number; left: number } | null {
  if (me.score === null || me.level >= TOP_FAN) return null;
  const [low, high] = [FAN_POINTS[me.level], FAN_POINTS[me.level + 1]];
  // The table's somebody else's. If TikTok's number doesn't sit inside the level it says they're on, don't pretend to know.
  return me.score < low || me.score >= high ? null : { far: (me.score - low) / (high - low), left: high - me.score };
}
/** Whole days since a LIVE last showed it. */
export const quietFor = (at: string, now: number) => Math.max(0, Math.floor((now - Date.parse(at)) / 86_400_000));
/** From this many quiet days it's worth a word, before TikTok turns it gray at about seven. */
export const FAN_WARN = 4;
export const FAN_GRAY = 7;

/** What the badge is made of. It changes every ten levels, and again at the very top. */
export const FAN_TIERS = [
  { at: 1, id: "copper", name: "Copper" }, { at: 10, id: "silver", name: "Silver" }, { at: 20, id: "gold", name: "Gold" },
  { at: 30, id: "amethyst", name: "Amethyst" }, { at: 40, id: "aurora", name: "Aurora" }, { at: 50, id: "eclipse", name: "Eclipse" },
] as const;
export type FanTier = (typeof FAN_TIERS)[number];
export const tierOf = (level: number): FanTier => [...FAN_TIERS].reverse().find((t) => level >= t.at) ?? FAN_TIERS[0];
/** What anybody looking at somebody's page sees. */
export type FanShown = { level: number; asleep: boolean };
