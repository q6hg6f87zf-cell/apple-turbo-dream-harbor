/**
 * The Moon Standings climb. Every goal is a number of all-time Moon Points, the ones Tyrone counts on Brent's LIVEs. Reach one and
 * it pays once, in Moon Dust and further up in eggs too, and the higher it is the more it pays. bag.ts pays it out.
 */
export type Goal = { at: number; dust: number; eggs: number };
const rung = (at: number, dust: number, eggs = 0): Goal => ({ at, dust, eggs });
export const GOALS: Goal[] = [
  rung(100, 10), rung(250, 15), rung(500, 25), rung(1000, 40), rung(2000, 60, 1), rung(3500, 75, 1), rung(5000, 90, 2), rung(7500, 110, 2), rung(10000, 140, 3), rung(15000, 160, 3),
  rung(20000, 200, 4), rung(35000, 240, 4), rung(50000, 300, 5), rung(75000, 350, 5), rung(100000, 450, 6), rung(200000, 600, 8), rung(500000, 900, 10), rung(1000000, 1500, 15),
];
/** Goals they've passed and haven't been paid for. `paid` is the highest one that's been collected. */
export const owed = (points: number, paid: number) => GOALS.filter((g) => g.at > paid && g.at <= points);
export const tally = (list: Goal[]) => list.reduce((a, g) => ({ dust: a.dust + g.dust, eggs: a.eggs + g.eggs }), { dust: 0, eggs: 0 });
/** The one they're climbing towards, and how far they are from the last one to it: 0 to 1. */
export function nextGoal(points: number): { goal: Goal | null; far: number; left: number } {
  const i = GOALS.findIndex((g) => g.at > points);
  if (i < 0) return { goal: null, far: 1, left: 0 };
  const from = i ? GOALS[i - 1].at : 0;
  return { goal: GOALS[i], far: Math.max(0, Math.min(1, (points - from) / (GOALS[i].at - from))), left: Math.max(1, Math.ceil(GOALS[i].at - points)) };
}
