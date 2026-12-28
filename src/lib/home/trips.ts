import { CRITTERS, inSlot } from "./goods";
import { helpOf, TALES, type Perk } from "./tales";

/** Georgie's trips. He goes somewhere off a porch wall, he's gone a while, and he comes home with something. Nothing's lost by leaving him out there. */
export const LENGTHS = [{ h: 1, name: "A quick look", dust: 4, egg: 0.03 }, { h: 4, name: "Half a day", dust: 14, egg: 0.1 }, { h: 8, name: "Overnight", dust: 26, egg: 0.18 }] as const;
export type Hours = (typeof LENGTHS)[number]["h"];
export type Trip = { to: string; pal: string; at: number; back: number; h: Hours };
export const PLACES = inSlot("place").map((g) => ({ id: g.id.split(":")[1], name: g.name }));
export const placeName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? "";
/** Four to start with. Every trip he's back from opens one more. */
export const FIRST = 4;
export const openTo = (id: string, trips: number, owner = false) => { const i = PLACES.findIndex((p) => p.id === id); return i >= 0 && (owner || i < FIRST + trips); };
/** Georgie only squeaks, so what's on the back is Tyrone's translation. */
export type Card = { id: string; place: string; text: string };
export const CARDS: Card[] = ([
  ["peaks", "He climbed until the clouds were under him, then sat down and waved at the porch for an hour. I waved back. I don't know if he saw."],
  ["peaks", "Found an echo. Squeaked at it. It squeaked back. They went on like that until dark, and he's certain he won."],
  ["pines", "He got lost on purpose to see what it was like. Didn't care for it. A tree helped him out, he says, and he won't be taking questions about the tree."],
  ["pines", "There's a stump out there with a little door in it. He knocked, waited politely, and left an acorn on the step."],
  ["lake", "The ice sang all night. He rolled out to the middle and hummed along, half a note flat. The lake was decent about it."],
  ["lake", "He spent the afternoon fishing with no hook, because the fish looked busy."],
  ["village", "Every window had a candle in it but one. He went and stood outside that one until it did too."],
  ["village", "Won third place in a snowman contest. He hadn't entered. He'd just been standing still too long."],
  ["desert", "So quiet out there he could hear his own wheel think. He wrote his name in the sand, and the wind read it and put it away."],
  ["desert", "Met a cactus with its arms up and figured it was being robbed. He put his up too. They stood like that for a while."],
  ["beach", "Nobody told him about tides. He's fine. His towel's at sea, and he'd like it known that it went bravely."],
  ["beach", "He built a porch out of sand with a tiny chair on it, for anybody who needed a sit-down."],
  ["farm", "The cows followed him all day. He never asked them to. By supper there was a committee, and he was the treasurer."],
  ["farm", "Slept in the hay and woke up with a chicken on his head. He held still until noon so she wouldn't be embarrassed."],
  ["city", "From the rooftops, every window's a little square of somebody's evening. He picked one and wished it a good night. Then he did the rest."],
  ["city", "A pigeon tried to sell him a bridge. He's brought home the receipt."],
  ["harbour", "The keeper let him turn the big lamp. Somewhere out there a boat saw it and came home. He hasn't stopped talking about it, in his way."],
  ["harbour", "The fog came in, so he tooted until something bigger tooted back. He thinks they're friends now. I think it was a ship."],
  ["falls", "He tried to tell the waterfall a secret and it was too loud to hear. So he said it louder. The whole canyon knows now. It's about you, and it's nice."],
  ["falls", "Rode a log down the quiet part. Rode a smaller log down the loud part. There is no more log."],
  ["moon", "He found the very first footprints up there and went the long way round so he wouldn't roll over them."],
  ["moon", "He turned over a rock and put it back, very gently, because something small was asleep under it."],
  ["station", "They let him press one button. He chose the one for the reading lights, and every window went gold at once."],
  ["station", "There's no up in space. He's tried to explain it to me twice, from the ceiling."],
] as [string, string][]).map(([place, text], i, all) => ({ id: `${place}-${all.slice(0, i).filter((c) => c[0] === place).length + 1}`, place, text }));
export const CARD_ODDS = 0.55;
const more = (pal: string, perk: Perk) => (TALES[pal]?.perk === perk ? 1 + helpOf(pal) / 100 : 1);
/** How long he'll be, in milliseconds. */
export const away = (h: Hours, pal: string) => Math.round(h * 3600_000 * (TALES[pal]?.perk === "pace" ? 1 - helpOf(pal) / 100 : 1));
export const oddsOf = (h: Hours, pal: string) => { const l = LENGTHS.find((x) => x.h === h)!; return { dust: Math.round(l.dust * more(pal, "dust")), egg: Math.min(1, l.egg * more(pal, "luck")), card: Math.min(1, CARD_ODDS * more(pal, "cards")) }; };
/** Several fair dice out of one. */
const die = (roll: number, n: number) => (roll * 9973.137 * (n + 1) + n * 0.6180339) % 1;
export function haul(t: Trip, have: Record<string, string>, roll: number): { dust: number; egg: boolean; card: Card | null } {
  const o = oddsOf(t.h, t.pal);
  const left = CARDS.filter((c) => c.place === t.to && !(c.id in have));
  const card = left.length && die(roll, 1) < o.card ? left[Math.floor(die(roll, 2) * left.length)] : null;
  return { dust: o.dust, egg: die(roll, 3) < o.egg, card };
}
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
export function readTrip(v: unknown): Trip | null {
  const t = (v && typeof v === "object" ? v : {}) as Partial<Trip>;
  const h = LENGTHS.find((l) => l.h === t.h)?.h;
  return h && placeName(String(t.to)) && int(t.back) ? { to: String(t.to), pal: CRITTERS.some((c) => c.id === t.pal) ? String(t.pal) : "", at: int(t.at), back: int(t.back), h } : null;
}
export const readCards = (v: unknown): Record<string, string> => Object.fromEntries(CARDS.flatMap((c) => { const got = (v as Record<string, unknown> | undefined)?.[c.id]; return typeof got === "string" ? [[c.id, CRITTERS.some((x) => x.id === got) ? got : ""]] : []; }));
