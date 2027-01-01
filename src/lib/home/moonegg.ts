import { critter, CRITTERS, type Rarity } from "./goods";

/**
 * The Moon Egg. Five ordinary eggs melt down into one, and it's the only thing a legendary ever comes out of.
 *
 * Whoever's in it is somebody they haven't met, for as long as there's anybody left. So the chances belong to the person: four in
 * five it's a rare one and one in five a legendary, until they've met everybody of one kind, and then it's always the other.
 * Like bag.ts, nothing in here has a clock or a dice of its own.
 */
/** How many ordinary eggs go into one. */
export const MELT = 5;
/** One in five. */
export const MOON_LEGEND = 0.2;
export type Met = Record<string, number>;
const kind = (r: Rarity) => CRITTERS.filter((c) => c.rarity === r).map((c) => c.id);
export const MOON_RARE = kind("rare");
export const MOON_BEST = kind("legendary");
/** Everybody a Moon Egg could hold. */
export const MOONFOLK = [...MOON_RARE, ...MOON_BEST];
/** The ones of those they haven't met. */
export const unmet = (met: Met) => MOONFOLK.filter((id) => !met[id]);
/** The real chance of each kind from their next Moon Egg, in percent. */
export function moonOdds(met: Met): { rare: number; legendary: number } {
  const left = (l: string[]) => l.some((id) => !met[id]);
  const legendary = left(MOON_RARE) === left(MOON_BEST) ? MOON_LEGEND : left(MOON_BEST) ? 1 : 0;
  return { rare: Math.round((1 - legendary) * 100), legendary: Math.round(legendary * 100) };
}
/** Who's in there, going by what the screen says: the kind first, then anybody of that kind they haven't met, all as likely as each other. */
export function fromMoon(roll: number, met: Met) {
  const r = Math.min(0.999999, Math.max(0, roll));
  const top = moonOdds(met).legendary / 100;
  const best = r < top;
  const all = best ? MOON_BEST : MOON_RARE;
  const fresh = all.filter((id) => !met[id]);
  const list = fresh.length ? fresh : all;
  // What's left of the roll picks who.
  const k = best ? r / top : (r - top) / (1 - top);
  return critter(list[Math.min(list.length - 1, Math.floor(k * list.length))])!;
}
/** The chance that their next Moon Egg is this one, in percent. */
export function moonChance(id: string, met: Met) {
  const r = critter(id)?.rarity;
  if (r !== "rare" && r !== "legendary") return 0;
  const all = r === "rare" ? MOON_RARE : MOON_BEST;
  const fresh = all.filter((x) => !met[x]);
  if (fresh.length && met[id]) return 0;
  return moonOdds(met)[r] / (fresh.length || all.length);
}
