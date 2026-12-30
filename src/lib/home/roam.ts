import type { Spirit } from "./dust";

/**
 * What Georgie decides to do next on the Home Screen. Only the deciding: no page, no 3D and no clock, so it can be tested
 * every which way. The moving about is in app/roaming.ts and he's drawn by scene/roam.js.
 */
/** Somewhere he can stand: the top edge of something, in page pixels. */
export type Perch = { id: string; kind: "dock" | "app" | "card" | "name"; l: number; r: number; y: number; /** Where it really ends, left and right. He keeps back from there. */ e?: [number, number] };
export type Deed = "look" | "roll" | "hop" | "peek" | "sit" | "trick" | "polish" | "show" | "live" | "nap" | "yawn" | "gaze" | "habit" | "rounds";
export type Plan = { do: Deed; /** Which perch, and how far along it. */ to: string; x: number; /** Seconds, where he gets to choose. */ long: number };
export type Around = {
  perches: Perch[]; at: string; x: number; spirit: Spirit; hour: number; live: boolean;
  /** Apps with something waiting in them. */
  calls: string[];
  /** Whether he's picked up any habits. */
  habits?: boolean;
  /** What he's done lately, newest last. */
  last: Deed[];
};
/** Seven in the evening he starts to flag. By eleven he'd rather be asleep. */
export const bedtime = (hour: number) => hour >= 23 || hour < 6;
/** After dark, when nobody's touched anything for a bit, the lights go down and he goes round with his antenna lit. Not every five minutes. */
export const onRounds = (a: { hour: number; idle: number; since: number; spirit: Spirit; live: boolean; perches: Perch[] }) => (a.hour >= 20 || a.hour < 6) && a.idle > 24 && a.since > 240 && a.spirit !== "out" && a.spirit !== "low" && !a.live && a.perches.some((p) => p.kind === "dock") && a.perches.some((p) => p.kind === "app");
const HOME: Deed[] = ["look", "roll", "sit", "nap", "yawn", "gaze", "trick"];
/** How likely each thing is, by how much dust he's got in him. */
const WANTS: Record<Exclude<Spirit, "out">, Partial<Record<Deed, number>>> = {
  low: { nap: 5, yawn: 3, sit: 3, look: 2, roll: 1, habit: 1 },
  fine: { look: 3, roll: 3, hop: 5, sit: 3, peek: 2.5, polish: 2.5, gaze: 1.5, yawn: 0.4, trick: 0.8, show: 3, habit: 4.5 },
  bright: { look: 1.5, roll: 3.5, hop: 7, sit: 1.5, peek: 3, polish: 2, gaze: 0.8, trick: 4, show: 3, habit: 5 },
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const middle = (p: Perch) => (p.l + p.r) / 2;
/** Everywhere he could go for this, closest first. */
const near = (a: Around, ps: Perch[]) => { const here = a.perches.find((p) => p.id === a.at); const y = here?.y ?? 0; return [...ps].sort((p, q) => Math.hypot(middle(p) - a.x, p.y - y) - Math.hypot(middle(q) - a.x, q.y - y)); };
/** Picks one, leaning towards what's close. */
const pickNear = (a: Around, ps: Perch[], dice: () => number) => { const s = near(a, ps); return s[Math.min(s.length - 1, Math.floor(dice() ** 1.7 * s.length))]; };
const along = (p: Perch, dice: () => number) => { const w = p.r - p.l; const pad = Math.min(w / 2, 26); return p.l + pad + dice() * (w - pad * 2); };

export function decide(a: Around, dice: () => number): Plan {
  const here = a.perches.find((p) => p.id === a.at) ?? a.perches[0];
  const stay = (d: Deed, long: number): Plan => ({ do: d, to: here.id, x: a.x, long });
  if (a.spirit === "out") return stay("nap", 60);
  const apps = a.perches.filter((p) => p.kind === "app" || p.kind === "dock");
  // Somebody's LIVE. Nothing else matters for a bit, and then it matters again.
  const live = a.live && a.perches.find((p) => p.id === "live");
  if (live && a.spirit !== "low" && !a.last.slice(-2).includes("live") && dice() < 0.75) return { do: "live", to: live.id, x: middle(live), long: 5 };
  const want: Partial<Record<Deed, number>> = { ...WANTS[a.spirit] };
  if (bedtime(a.hour)) { want.nap = (want.nap ?? 0) + (a.spirit === "bright" ? 6 : 14); want.yawn = (want.yawn ?? 0) + 2; want.gaze = (want.gaze ?? 0) + 2; }
  const icons = a.perches.filter((p) => p.kind === "app");
  const calling = icons.filter((p) => a.calls.includes(p.id));
  // His habits need room to swing an antenna, so it's the dock or a card, and not every other minute.
  const wide = a.perches.filter((p) => p.r - p.l > 150);
  if (!a.habits || !wide.length || a.last.includes("habit")) delete want.habit;
  if (!calling.length) delete want.show;
  if (!icons.length) { delete want.peek; delete want.polish; }
  if (a.perches.length < 2) delete want.hop;
  // Never the same twice running, and nothing he's only just done.
  for (const d of a.last.slice(-3)) if (want[d]) want[d] = d === a.last.at(-1) && d !== "hop" ? 0 : want[d]! * 0.4;
  const list = Object.entries(want) as [Deed, number][];
  let n = dice() * list.reduce((t, [, w]) => t + w, 0);
  const what = (list.find(([, w]) => w > 0 && (n -= w) < 0) ?? ["look", 1])[0];
  const between = (lo: number, hi: number) => lo + dice() * (hi - lo);
  // He naps on the dock. That's his spot, and it's out of everybody's way.
  if (what === "nap") { const dock = a.perches.find((p) => p.kind === "dock") ?? here; const left = dice() < 0.5; const w = dock.r - dock.l; return { do: "nap", to: dock.id, x: dock.l + w * (left ? between(0.1, 0.26) : between(0.74, 0.9)), long: between(16, 34) }; }
  if (what === "habit") { const p = pickNear(a, wide, dice); return { do: "habit", to: p.id, x: clamp(along(p, dice), p.l + 62, p.r - 62), long: 1 }; }
  if (what === "roll") return { do: "roll", to: here.id, x: along(here, dice), long: 1 };
  if (what === "hop") { const p = pickNear(a, a.perches.filter((q) => q.id !== here.id && (q.kind !== "name" || a.spirit === "bright")), dice) ?? here; return { do: "hop", to: p.id, x: p.kind === "app" ? middle(p) : along(p, dice), long: between(1, 3) }; }
  if (what === "peek" || what === "polish" || what === "show") { const p = pickNear(a, what === "show" ? calling : icons, dice); return { do: what, to: p.id, x: middle(p), long: what === "peek" ? between(3, 5) : between(2, 3.5) }; }
  if (what === "sit" && apps.length && dice() < 0.5) { const p = pickNear(a, apps, dice); return { do: "sit", to: p.id, x: p.kind === "app" ? middle(p) : along(p, dice), long: between(6, 12) }; }
  return stay(HOME.includes(what) ? what : "look", what === "sit" ? between(6, 12) : what === "gaze" ? between(5, 9) : between(1.5, 3.5));
}
/** The closest perch to a point, for landing on when the one he was on has gone. */
export const closest = (ps: Perch[], x: number, y: number): Perch | undefined => [...ps].sort((p, q) => Math.hypot(Math.max(p.l - x, 0, x - p.r), p.y - y) - Math.hypot(Math.max(q.l - x, 0, x - q.r), q.y - y))[0];
/** A jump from here to there: how long it takes and how high it goes over the taller of the two. Gravity's the moon's, near enough. */
export function leap(from: [number, number], to: [number, number], over = 34): { long: number; vx: number; vy: number; g: number } {
  const g = 1500;
  const top = Math.min(from[1], to[1]) - over;
  const up = Math.sqrt(2 * g * (from[1] - top));
  const long = up / g + Math.sqrt((2 * (to[1] - top)) / g);
  return { long, vx: (to[0] - from[0]) / long, vy: -up, g };
}
