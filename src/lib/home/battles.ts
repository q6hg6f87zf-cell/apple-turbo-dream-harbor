import type { Mini } from "./shape";

/**
 * Battles on TikTok: what one is, who won, and what somebody's record comes to. No clock, dice or database, so the server, the
 * practice copy and the tests all run the same sums. live/fight.ts is what hears them.
 *
 * The one rule that matters: a winner is only ever named when TikTok's own "it's over" message came with everybody's score, and the
 * score and the result agree. Anything less says so in plain words. A wrong result is worse than none.
 */
export type Won = "won" | "lost" | "drew" | "";
/** `cut` is one somebody ended before the clock did. It never counts for or against anybody. */
export type State = "on" | "over" | "cut";
/** Two hosts, two teams, or everybody for themselves. */
export type Sort = "duel" | "team" | "many";

/** One host in it, as the page gets them. `team` is the same for hosts on the same side. */
export type Side = { key: string; name: string; /** Their @, unless they're hiding. */ at?: string; u?: string; mini?: Mini; face?: string; pic?: string; team: string; /** On the same side as whoever's LIVE it is. */ ours: boolean; /** Whoever's LIVE it is. */ host: boolean; score: number };
export type Battle = {
  id: string; /** The LIVE it happened in. */ live: string; sort: Sort; state: State; won: Won; startedAt: string; /** When the clock runs out. Null when TikTok hasn't said. */ endsAt: string | null; endedAt: string | null;
  ours: number; theirs: number; sides: Side[]; mine: boolean;
};
/** Somebody who pitched in. `part` is how much of it was them, from 0 to 1. */
export type Hand = { key: string; name: string; at?: string; u?: string; mini?: Mini; face?: string; pic?: string; grade?: number; comments: number; likes: number; shares: number; gifts: number; /** TikTok's own battle points for them. */ points: number; part: number; me: boolean };
export type Whole = Battle & { beats: Beat[]; hands: Hand[]; people: number; sums: { comments: number; likes: number; shares: number; gifts: number }; /** Only for whoever's LIVE it was: what TikTok sent about it. */ heard?: Record<string, number> };
/** The score so far, so many seconds in. */
export type Beat = [second: number, ours: number, theirs: number];

/** The score on each side: everybody on ours added up, and the best of the rest. */
export function tallies(sides: Pick<Side, "team" | "ours" | "score">[]): { ours: number; theirs: number } {
  const teams = new Map<string, number>();
  let ours = 0;
  for (const s of sides) if (s.ours) ours += s.score; else teams.set(s.team, (teams.get(s.team) ?? 0) + s.score);
  return { ours, theirs: Math.max(0, ...teams.values()) };
}
/**
 * Who won, going by TikTok's last word. `said` is its own result for the host: 0 won, 1 lost, 2 a draw, and null when it left it out.
 * It leaves a 0 out of a message altogether, so null may well mean "won" and is only a maybe. If the scores say otherwise, nobody's named.
 */
export function verdict(said: number | null, ours: number, theirs: number): Won {
  const by: Won = ours > theirs ? "won" : ours < theirs ? "lost" : "drew";
  if (said === null) return ours + theirs > 0 ? by : "";
  return ({ 0: "won", 1: "lost", 2: "drew" } as Record<number, Won>)[said] === by ? by : "";
}

/** How much of the pull was each person's. Taps, comments and battle points each count the same, and a kind nobody did is left out. */
export function parts<T extends Pick<Hand, "comments" | "likes" | "points">>(all: T[]): (T & { part: number })[] {
  const sum = (k: "comments" | "likes" | "points") => all.reduce((n, h) => n + h[k], 0);
  const kinds = (["likes", "comments", "points"] as const).map((k) => [k, sum(k)] as const).filter(([, n]) => n > 0);
  return all.map((h) => ({ ...h, part: kinds.length ? kinds.reduce((n, [k, all_]) => n + h[k] / all_, 0) / kinds.length : 0 }));
}

/** What the battles come to. Newest first going in. */
export type Record_ = { fought: number; won: number; lost: number; drew: number; /** Wins in a row, up to the latest one. */ run: number; longest: number; best: number; /** Finished with nobody named. */ open: number };
export function recordOf(all: Pick<Battle, "state" | "won" | "ours">[]): Record_ {
  const done = all.filter((b) => b.state === "over");
  const called = done.filter((b) => b.won);
  let [run, longest, now] = [0, 0, 0];
  for (const b of called) { if (b.won !== "won") break; run += 1; }
  for (const b of called) { now = b.won === "won" ? now + 1 : 0; longest = Math.max(longest, now); }
  const n = (w: Won) => called.filter((b) => b.won === w).length;
  return { fought: all.filter((b) => b.state !== "on").length, won: n("won"), lost: n("lost"), drew: n("drew"), run, longest, best: Math.max(0, ...done.map((b) => b.ours)), open: done.length - called.length };
}
/** Everybody they've faced more than once, or ever, with how it's gone. Only the other side, never a teammate. */
export type Rival = { side: Side; times: number; won: number; lost: number; drew: number; last: string };
export function rivalsOf(all: Pick<Battle, "state" | "won" | "sides" | "startedAt">[]): Rival[] {
  const by = new Map<string, Rival>();
  for (const b of all) {
    if (b.state === "on") continue;
    for (const s of b.sides) {
      if (s.ours || !s.name) continue;
      const r = by.get(s.key) ?? { side: s, times: 0, won: 0, lost: 0, drew: 0, last: b.startedAt };
      r.times += 1;
      if (b.won) r[b.won] += 1;
      by.set(s.key, r);
    }
  }
  return [...by.values()].sort((a, b) => b.times - a.times || b.last.localeCompare(a.last));
}
/** How far the moons have swung, from 0 (all theirs) to 1 (all ours). Level until somebody scores. */
export const swing = (ours: number, theirs: number) => (ours + theirs > 0 ? ours / (ours + theirs) : 0.5);
/** The best stretch: the most gained over half a minute. */
export function surge(beats: Beat[], span = 30): { from: number; gained: number } | null {
  let best: { from: number; gained: number } | null = null;
  for (let i = 0, j = 0; j < beats.length; j += 1) {
    while (beats[j][0] - beats[i][0] > span) i += 1;
    const gained = beats[j][1] - beats[i][1];
    if (gained > 0 && gained > (best?.gained ?? 0)) best = { from: beats[i][0], gained };
  }
  return best;
}
/** How many times the lead changed hands. */
export function turns(beats: Beat[]): number {
  let [n, was] = [0, 0];
  for (const [, a, b] of beats) { const now = Math.sign(a - b); if (now && was && now !== was) n += 1; if (now) was = now; }
  return n;
}
