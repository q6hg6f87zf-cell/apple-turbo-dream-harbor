import type { Quirk } from "./habits";
import type { Mini } from "./shape";

/**
 * Georgie running from one phone to another. Two sorts: somebody flicks theirs off the edge of the screen and he turns up on a
 * friend's, and Brent sends his round everybody at once. The browser and the server share these rules. Nobody can ever keep
 * him: he always comes home by himself.
 */
/** How long he stays on somebody's phone if nobody does anything, in milliseconds. */
export const STAY = 30_000;
/** Do something with him and he'll stop a bit longer, but never past this. */
export const LINGERS = 12_000;
export const MOST_STAY = 60_000;
/** How long he'll wait at the edge for a phone that never answers. */
export const WAITS = 33_000;
/** How many phones he'll go to before he's had enough and comes home. */
export const MOST_HOPS = 6;
/** What each of them gets for the first time he drops in on them that day, and how many times a day that can happen to anybody. */
export const DASH_DUST = 4;
export const PAID_A_DAY = 5;
/** Somebody's still here if their page has asked for anything in this long. */
export const HERE = 42_000;
/** How often a page asks: nobody else about, somebody about, and somebody's Georgie out or a run on. A phone that's been put down, with the page still up, asks a good deal less. */
export const ASKS = { alone: 20_000, about: 5_000, busy: 1_600, race: 3_000, down: { alone: 36_000, about: 14_000 }, /** Nobody's touched it for this long. */ idle: 60_000 };
/** What they can do with him while he's there. */
export const DEEDS = ["five", "speck", "dance"] as const;
export type Deed = (typeof DEEDS)[number];
export const isDeed = (v: unknown): v is Deed => DEEDS.includes(v as Deed);
export type Side = -1 | 1;
export type Who = { u: string; name: string; mini: Mini; face?: string };
/** Somebody else's Georgie, on this phone or about to be. Times are the server's. */
export type Guest = { id: number; who: Who; habits: Quirk[]; /** Who sent him over, if it wasn't his own person. */ by: string; side: Side; high: number; came: number; leaves: number; hop: number; did: Deed[] };
/** Yours, somewhere else. */
export type Out = { trip: string; id: number; how: "going" | "there" | "done" | "missed"; at: Who; side: Side; high: number; sent: number; came: number; leaves: number; did: Deed[]; /** What he's come by on the way. */ dust: number; /** Everywhere he's been this time, in order. */ been: string[] };
/** The big one. `line` is who he's just been to and who's next. */
export type Race = {
  id: string; how: "gather" | "on" | "done"; by: Who; habits: Quirk[]; starts: number; ends: number; step: number; n: number; caught: number;
  me: { spot: number; at: number; caught: boolean; dust: number } | null;
  line: { u: string; name: string; mini: Mini; face?: string; at: number; caught: boolean }[];
  dust: number; egg: boolean;
};
export type Beat = { /** The server's clock, so every phone can agree on one. */ t: number; /** How many others have the site open. */ about: number; guest: Guest | null; out: Out | null; race: Race | null };

/** What comes back from sending him somewhere. */
export type Sent2 = { ok: boolean; error?: "nobody" | "busy" | "out" | "asleep" | "slow" | "enough"; out?: Out | null };

// ---- the big run ----
export const GATHERS = [60, 120, 180] as const;
/** Between the start and the first phone: he's got to leave Brent's. */
export const LEAD = 4_000;
/** The whole thing's kept to about this long, however many turn up. */
const MOST = 170_000;
const FAST = 2_800, SLOW = 5_200;
/** How long he's on each phone, and how many he's on at once. A big crowd gets him in twos or threes, all to the same second. */
export function pace(n: number): { step: number; lanes: number } {
  const lanes = Math.max(1, Math.ceil((n * FAST) / MOST));
  const rows = Math.max(1, Math.ceil(n / lanes));
  return { lanes, step: Math.round(Math.min(SLOW, Math.max(FAST, MOST / rows))) };
}
/** When he gets to somebody, going by where they are in the line. The first is 1. */
export const reaches = (starts: number, spot: number, step: number, lanes: number) => starts + LEAD + Math.floor((spot - 1) / lanes) * step;
/** When he's back with Brent: the last phone, and the way home. */
export const homeBy = (starts: number, n: number, step: number, lanes: number) => (n ? reaches(starts, n, step, lanes) + step : starts + LEAD) + 1_800;
/** Turn up in the middle and there's still time, unless he's all but home. */
export const TOO_LATE = 9_000;
/** A tap counts if he was there, give or take a slow phone. */
export const GRACE = 1_500;
export const RACE_MOST = 3;
/** The pot, shared the same for everybody who was on it, and a bit more for each one who caught him. */
export function share(n: number, caught: number): { each: number; extra: number; egg: boolean } {
  if (n < 1) return { each: 0, extra: 0, egg: false };
  return { each: 3 + Math.round((9 * Math.min(caught, n)) / n), extra: 3, egg: n >= 4 && caught >= n };
}
/** Whoever's got alerts on, told there's a run coming, in whatever they speak. */
export function runCall(lang: string, secs: number) {
  const m = Math.round(secs / 60);
  if (lang === "es") return `El Georgie de Brent va a correr por el teléfono de todos en ${m === 1 ? "un minuto" : `${m} minutos`}. Abre Moon Squad y atrápalo.`;
  if (lang === "fr") return `Le Georgie de Brent va courir sur le téléphone de tout le monde dans ${m === 1 ? "une minute" : `${m} minutes`}. Ouvre Moon Squad et attrape-le.`;
  return `Brent's Georgie is about to run through everybody's phone in ${m === 1 ? "a minute" : `${m} minutes`}. Open Moon Squad and catch him.`;
}
/** Keeps a phone's clock beside the server's. The quickest answer's the one to trust, since there was the least time for it to go stale. */
export function clock() {
  let off = 0;
  let best = Infinity;
  let n = 0;
  return {
    heard(t: number, sent: number, got: number) { const took = got - sent; n += 1; if (took <= best || n % 40 === 0) { best = took; off = t - (sent + got) / 2; } },
    /** The server's time, now. */
    now: (at = Date.now()) => at + off,
    /** The server's time, turned into this phone's. */
    here: (t: number) => t - off,
  };
}
