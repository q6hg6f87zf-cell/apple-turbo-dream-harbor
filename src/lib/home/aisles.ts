/**
 * The way the Store's laid out: four doors, and what's through each. Between them they hold everything in goods.ts, and a test makes
 * sure. It's by itself so anything on the site can work out which door something's behind without loading the Store.
 */
import { inSlot, item, type Item, type Slot } from "./goods";
import { GROUPS } from "./house";

export type DoorId = "georgie" | "house" | "yard" | "you";
/** One round picture on a page: the kinds of thing it covers, and, for furniture, which pieces. */
export type Part = { id: string; name: string; slots: Slot[]; ks?: string[]; /** The inside of the house, not the outside. */ inn?: true };
export type Door = { id: DoorId; name: string; parts: Part[] };
const one = (slot: Slot, name: string, inn?: true): Part => ({ id: slot, name, slots: [slot], ...(inn && { inn }) });
/** Furniture comes in groups, the same ones as when they're putting it in. The seats are what people come for. */
const SHORT: Record<string, string> = { "For showing off": "Shelves", "Lamps and fires": "Lights", "On the walls": "On walls", "Something to do": "To do" };
const ORDER = ["Seats", "Beds", "Tables", "For showing off", "Rugs", "Lamps and fires", "On the walls", "Plants", "Something to do"];
const PIECES: Part[] = ORDER.map((n) => GROUPS.find((g) => g.name === n)!).map((g) => ({ id: `furn-${g.ks[0]}`, name: SHORT[g.name] ?? g.name, slots: ["furn"], ks: g.ks, inn: true }));

export const DOORS: Door[] = [
  { id: "georgie", name: "Georgie", parts: [one("finish", "Paint"), one("eyes", "Eyes"), one("top", "Antenna"), one("hat", "Hat"), { id: "back", name: "His back", slots: ["back", "pack"] }, one("wheel", "Wheel"), one("aura", "Aura")] },
  { id: "house", name: "House", parts: [
    one("house", "House"), one("siding", "Walls"), one("roof", "Roof"), one("door", "Door"), one("window", "Windows"), one("sill", "Sills"), one("stoop", "Porch"), one("topper", "On top"), one("glow", "Lights"),
    ...PIECES, one("wallpaper", "Wallpaper", true), one("dado", "Panels", true), one("floor", "Floor", true), one("ceiling", "Ceiling", true), one("drape", "Curtains", true),
  ] },
  { id: "yard", name: "Yard", parts: [one("prop", "Things"), one("line", "Paths"), one("place", "Places"), one("border", "Borders"), one("air", "Weather"), one("base", "Boards"), one("edge", "Frames"), one("lights", "Bulbs"), one("hold", "Pins"), one("paper", "Paper"), one("ink", "Pens")] },
  { id: "you", name: "You", parts: [one("panel", "Page"), one("fx", "In the air"), one("plate", "Name"), one("perch", "Picture"), one("frame", "Card"), one("scene", "Scene"), one("foil", "Foil"), one("title", "Title"), one("backdrop", "Wallpaper")] },
];
const keyOf = (g: Item) => g.id.slice(g.slot.length + 1);
const holds = (p: Part, g: Item) => p.slots.includes(g.slot) && (!p.ks || p.ks.includes(keyOf(g)));
/** The ones everybody starts with aren't on a shelf. There's nothing to get. */
export const stock = (p: Part): Item[] => p.slots.flatMap(inSlot).filter((g) => !g.need.free && holds(p, g));
export const doorOf = (slot: Slot): Door => DOORS.find((d) => d.parts.some((p) => p.slots.includes(slot)))!;
/** The chest isn't in with any of the furniture, because it's always been there. It still has to be somewhere. */
export const partOf = (g: Item): Part => { const { parts } = doorOf(g.slot); return parts.find((p) => holds(p, g)) ?? parts.find((p) => p.slots.includes(g.slot))!; };
/** Which door and which picture something's behind. Takes an id, or just the kind of thing it is. */
export function wayTo(at: string): { door: Door; part: Part; id: string } | null {
  const g = item(at);
  if (g) return { door: doorOf(g.slot), part: partOf(g), id: g.need.free ? "" : g.id };
  const door = DOORS.find((d) => d.parts.some((p) => p.slots.includes(at as Slot)));
  return door ? { door, part: door.parts.find((p) => p.slots.includes(at as Slot))!, id: "" } : null;
}
/** What sits well next to what, a kind at a time. */
const WITH: Record<string, string[]> = { Seats: ["Lamps and fires", "Rugs", "Tables", "For showing off"], Beds: ["Rugs", "Lamps and fires", "On the walls", "Plants"], Tables: ["Seats", "Rugs", "Lamps and fires", "Plants"], "For showing off": ["Seats", "Plants", "Lamps and fires", "On the walls"], Rugs: ["Tables", "Seats", "Lamps and fires", "Plants"], "Lamps and fires": ["Seats", "Rugs", "Tables", "For showing off"], "On the walls": ["For showing off", "Seats", "Plants", "Tables"], Plants: ["Seats", "On the walls", "Tables", "Rugs"], "Something to do": ["Seats", "Rugs", "Lamps and fires", "On the walls"] };
/** Four things that'd go with a piece of furniture: one of each kind, as near to its price as there is, and none they've already got. */
export function goesWith(g: Item, yours: (id: string) => boolean): Item[] {
  const group = g.slot === "furn" && GROUPS.find((x) => x.ks.includes(keyOf(g)));
  if (!group) return [];
  const like = g.need.dust ?? 100;
  return (WITH[group.name] ?? []).flatMap((n) => GROUPS.find((x) => x.name === n)!.ks.map((k) => item(`furn:${k}`)!).filter((x) => x.need.dust !== undefined && !yours(x.id)).sort((a, b) => Math.abs(a.need.dust! - like) - Math.abs(b.need.dust! - like)).slice(0, 1));
}
