/**
 * What Georgie runs on. Moon Dust goes on his antenna, poured, the way Tyrone does it in the series. Plenty of it and his
 * antenna glows and he can't keep still. Not much and he slows right down. None, and his screen goes dark until somebody pours.
 *
 * It's never a punishment. He's asleep, that's all: nothing's lost, nothing's late, and he's always one free pour from waking up.
 * No clock of its own. Everything's worked out from how much there was and when.
 */
export type Fuel = { /** When it was last topped up. 0 is never: he's just arrived, and he's waiting for his first. */ at: number; /** Hours he had left right then. */ n: number };
export const NO_FUEL: Fuel = { at: 0, n: 0 };
const HOUR = 3_600_000;
/** Four days, from bright to dark. */
export const FULL = 96;
/** What one Moon Dust gives him. Twelve fills him from nothing. */
export const GRAIN = 8;
/** The specks that drift down on the Home Screen are free: so many a day, so many hours each. */
export const SPECKS = 5;
export const SPECK = 6;
/** Tyrone's own jar. For his very first time, and for anybody who's got none left. */
export const JAR = 48;
/** Any brighter than this and he's really glowing. Any lower than that and he's tired. */
export const BRIGHT = 0.6;
export const LOW = 0.25;
/** Glowing when he sets off gets him home this much sooner. */
export const SPRING = 0.1;

export function readFuel(v: unknown): Fuel {
  const f = (v && typeof v === "object" ? v : {}) as Partial<Fuel>;
  const ok = (x: unknown, max: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : 0);
  const at = Math.trunc(ok(f.at, 8.64e15));
  return at ? { at, n: Math.round(ok(f.n, FULL) * 100) / 100 } : NO_FUEL;
}
/** Hours left, right now. A phone whose clock's behind doesn't get him any more than he had. */
export const hoursLeft = (f: Fuel, now: number) => (f.at ? Math.max(0, Math.min(f.n, f.n - (now - f.at) / HOUR)) : 0);
/** How brightly he's glowing, 0 to 1. */
export const glowOf = (f: Fuel, now: number) => hoursLeft(f, now) / FULL;
export type Spirit = "out" | "low" | "fine" | "bright";
export const spiritOf = (glow: number): Spirit => (glow <= 0 ? "out" : glow < LOW ? "low" : glow < BRIGHT ? "fine" : "bright");
/** How much Moon Dust would fill him right up. The first hour off the top doesn't count, or he'd be asking for more the second after he was filled. */
export const roomFor = (f: Fuel, now: number) => Math.max(0, Math.ceil((FULL - 1 - hoursLeft(f, now)) / GRAIN));
export const topUp = (f: Fuel, now: number, hours: number): Fuel => ({ at: now, n: Math.round(Math.min(FULL, hoursLeft(f, now) + hours) * 100) / 100 });
/** Tyrone only gets his own jar out when he's needed: he's dark, and it's his first time or there's nothing in your pocket. */
export const jarOpen = (f: Fuel, dust: number, now: number) => hoursLeft(f, now) <= 0 && (f.at === 0 || dust < 1);
