/**
 * Card phases and Moon Clubs, worked out the way Tyrone works them out, so a card means the same thing in both places.
 * Phases: tyrone-bot src/observatory/cards/cinematic.js, rarityFor(). Clubs: tyrone-bot src/utils/moonClubs.js, TIERS.
 * Change both together.
 */
export type Phase = "uncharted" | "crescent" | "half" | "full" | "eclipse";
export const CLUBS = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000];

export const PHASES: { id: Phase; name: string; how: string; foil: number }[] = [
  { id: "uncharted", name: "Uncharted", how: "Everyone starts here. Say hi in a LIVE and it lights up.", foil: 0 },
  { id: "crescent", name: "Crescent", how: "You've been seen in a LIVE.", foil: 0.3 },
  { id: "half", name: "Half Moon", how: "500 lifetime Moon Points, or top 30 in the squad.", foil: 0.5 },
  { id: "full", name: "Full Moon", how: "1,000 lifetime Moon Points, or top 10 in the squad.", foil: 0.75 },
  { id: "eclipse", name: "Eclipse", how: "Top 3 in the squad. Someone can take it from you.", foil: 1 },
];
export const phaseInfo = (id: Phase) => PHASES.find((p) => p.id === id) ?? PHASES[0];

export function clubs(points: number) {
  const now = CLUBS.filter((c) => points >= c).at(-1) ?? 0;
  const next = CLUBS.find((c) => c > points) ?? null;
  return { now, next, progress: next ? Math.min(1, points / next) : 1 };
}
/** `rank` is the lifetime place among squad members, not among everyone who ever commented. */
export function phaseOf(points: number | null, rank: number | null): Phase {
  if (points === null) return "uncharted";
  if (rank && rank <= 3) return "eclipse";
  if (points >= 1000 || (rank && rank <= 10)) return "full";
  if (points >= 500 || (rank && rank <= 30)) return "half";
  return "crescent";
}
