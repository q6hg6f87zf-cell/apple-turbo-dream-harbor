/** Egg drops: short windows when everybody on the site can pick one up. */
export type Drop = { id: string; until: number };
export const DROP_MINUTES = 15;
const M = 60_000;
/** While Brent's LIVE, one opens 20 minutes in and then every hour. He can also start one himself, any time. */
export function dropNow(mine: Drop | null, live: { id: string; at: number } | null, now: number): Drop | null {
  if (mine && mine.until > now) return mine;
  if (!live) return null;
  const since = now - live.at - 20 * M;
  const k = Math.floor(since / (60 * M));
  return k >= 0 && since - k * 60 * M < DROP_MINUTES * M ? { id: `${live.id}:${k}`, until: live.at + (20 + k * 60 + DROP_MINUTES) * M } : null;
}
