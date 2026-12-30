/**
 * How the Store decides things: what's in the window today, what anything costs right now, and what somebody's nearly got.
 * No clock and no database, so the server charges the same price the window shows.
 */
import type { Kit, Mini } from "./shape";
import { GOODS, item, owns, toGet, type Item, type Slot, type Stats } from "./goods";

/** What comes off today's pick. */
export const OFF = 0.2;
/** What looks good in a window: things for Georgie, and things that stand on their own feet. */
const SHOWN: Slot[] = ["hat", "back", "wheel", "aura", "top", "pack", "prop", "furn", "house"];
/** Cheaper than this and the discount's hardly worth the walk. */
const LEAST = 50;
/** Flat on the floor, or hung on a wall. Neither does much for a window. */
const DULL = ["furn:plaidrug", "furn:starrug", "furn:shaggy", "furn:moonrug", "furn:persian", "furn:braided", "furn:ivy", "furn:garland", "furn:bigmap"];
export const WINDOW = GOODS.filter((g) => SHOWN.includes(g.slot) && (g.need.dust ?? 0) >= LEAST && !DULL.includes(g.id));

/** What somebody took home from the window, and when. One a day. */
export type Picked = { day: string; id: string };
export const NO_PICK: Picked = { day: "", id: "" };
export const readPicked = (v: unknown): Picked => { const p = (v && typeof v === "object" ? v : {}) as Partial<Picked>; return typeof p.id === "string" && item(p.id) && /^\d{4}-\d\d-\d\d$/.test(String(p.day)) ? { day: String(p.day), id: p.id } : NO_PICK; };

/** A steady number from words. */
const mix = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); h ^= h >>> 13; return Math.imul(h, 0x5bd1e995) >>> 0; };
const by = (seed: string) => (a: Item, b: Item) => mix(seed + a.id) - mix(seed + b.id);
/** The one everybody sees. It goes through the whole window once, in a mixed-up order, before anything comes round again. */
export function pickOf(day: string): Item {
  const n = Math.floor(Date.parse(`${day}T12:00:00Z`) / 864e5) || 0;
  const round = [...WINDOW].sort(by(`round${Math.floor(n / WINDOW.length)}`));
  return round[((n % round.length) + round.length) % round.length];
}
/** Today's pick for one person. The same as everybody's, unless they've already got that, and then it's something they haven't. */
export function pickFor(day: string, s: Stats, had: Picked): Item {
  if (had.day === day) return item(had.id)!;
  const all = pickOf(day);
  if (s.owner || !owns(all.id, s)) return all;
  return [...WINDOW].sort(by(day)).find((g) => !owns(g.id, s)) ?? all;
}
/** What it costs them right now, in dust. Nothing at all if dust won't buy it. */
export function priceOf(g: Item, day: string, s: Stats, had: Picked): number | undefined {
  const full = g.need.dust;
  if (full === undefined || had.day === day || pickFor(day, s, had).id !== g.id) return full;
  return Math.round(full * (1 - OFF));
}

/** The one they're closest to earning, if they're any way along with it. */
export function nearly(s: Stats): { g: Item; how: string; done: number } | null {
  let best: { g: Item; how: string; done: number } | null = null;
  for (const g of GOODS) if (g.need.dust === undefined && !g.need.free && !owns(g.id, s)) { const w = toGet(g, s); if (w.done >= 0.25 && w.done < 1 && w.done > (best?.done ?? 0)) best = { g, ...w }; }
  return best;
}
/** Everything they've got the dust for this minute. */
export const inReach = (dust: number, day: string, s: Stats, had: Picked): Item[] => GOODS.filter((g) => { const p = priceOf(g, day, s, had); return p !== undefined && p <= dust && !owns(g.id, s); });
/** A few of those for the front page. A different few every day, and never two of the same kind until every kind's had a turn. */
export function handful(list: Item[], day: string, most = 8): Item[] {
  const mixed = [...list].sort(by(`few${day}`));
  const out: Item[] = [];
  for (let left = mixed; out.length < most && left.length;) { const seen = new Set<Slot>(); const rest: Item[] = []; for (const g of left) if (seen.has(g.slot)) rest.push(g); else { seen.add(g.slot); if (out.length < most) out.push(g); } left = rest; }
  return out;
}
/** What they're saving for, as long as it's a real thing and not one everybody starts with. */
export const readGoal = (v: unknown): string => (typeof v === "string" && item(v) && !item(v)!.need.free ? v : "");

/** What's an actual part of him, so trying it on means putting it on him. */
export const WORN: Slot[] = ["finish", "eyes", "top", "hat", "back", "wheel", "aura", "pack"];
/** Him with it on, and everything else the way it was. Wings and a pack go together. */
export function dressedIn(mini: Mini, kit: Kit, id: string): Mini {
  const [slot, k] = id.split(":");
  return !WORN.includes(slot as Slot) ? mini : slot === "pack" ? { ...mini, kit: { ...kit, pack: k } } : { ...mini, [slot]: k };
}
