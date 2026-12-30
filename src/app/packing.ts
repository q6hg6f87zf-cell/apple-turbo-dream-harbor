import { keepsOf, type Bag } from "../lib/home/bag";
import { critter, owns, type Stats } from "../lib/home/goods";
import { nextStop, openTo } from "../lib/home/journey";
import type { Kit } from "../lib/home/shape";
import { LENGTHS, type Hours } from "../lib/home/trips";

/** What's packed for the next trip, kept on this phone, so it's still packed after a look round somewhere else. */
export type Load = { pal: string; pack: string; charm: string; h: Hours; to: string };
type Saved = Partial<Load> & { /** How many trips he'd been on. A place picked before the last one isn't a plan any more. */ trips?: number };
const KEY = "georgie-load";
const read = (): Saved => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as Saved) : {}; } catch { return {}; } };
const write = (s: Saved) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* A private window. It's packed until they leave. */ } };

/** Whoever and whatever went last time is ready to go again, unless they've picked something since. Anything that isn't theirs is left behind. */
export function packedFor(bag: Bag, stats: Stats, kit: Kit, all: boolean): Load {
  const s = read();
  const last = bag.trip?.pal ?? bag.tales.at(-1)?.pal ?? "";
  const keeps = keepsOf(bag);
  const pal = typeof s.pal === "string" ? s.pal : last;
  const pack = s.pack && owns(`pack:${s.pack}`, stats) ? s.pack : owns(`pack:${kit.pack}`, stats) ? kit.pack : "satchel";
  const planned = s.trips === bag.trips && s.to && openTo(s.to, bag.been, all) ? s.to : "";
  return {
    pal: pal && bag.critters[pal] ? pal : "", pack, charm: s.charm === "" || keeps.includes(s.charm ?? "") ? s.charm! : keeps.at(-1) ?? "",
    h: LENGTHS.find((l) => l.h === s.h)?.h ?? 4, to: planned || nextStop(bag.been) || "moon",
  };
}
export const keepLoad = (l: Load, trips: number) => write({ ...l, trips });

// ---- somebody sent over from Moon Club ----
let sent = "";
/** This one's going with him. His page takes it from here. */
export function sendAlong(pal: string) {
  if (!critter(pal)) return;
  sent = pal;
  write({ ...read(), pal });
}
/** Who that was, and only ever once. */
export const whoCame = () => { const p = sent; sent = ""; return p; };
