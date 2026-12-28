/**
 * Things Georgie makes for the board. He's given what he needs, he goes off and makes it, and no two ever come out the same.
 * They're all drawn from a number, so a hundred of them take up less room than one photo.
 */
export type Craft = { id: string; name: string; /** What the makings cost. */ dust: number; mins: number; /** What Tyrone says about it. */ about: string };
const c = (id: string, name: string, dust: number, mins: number, about: string): Craft => ({ id, name, dust, mins, about });
export const CRAFTS: Craft[] = [
  c("crayon", "A drawing of you two", 0, 15, "He ran out of blue, so the sky's whatever was left."),
  c("flake", "A paper snowflake", 0, 10, "There's bits of it all over my floor."),
  c("ransom", "A cut-out letter", 2, 20, "He's been at my magazines. I hadn't finished them."),
  c("crane", "Paper cranes", 5, 30, "It took him forty tries. You're looking at the last three."),
  c("rock", "A painted rock", 5, 25, "He went through a whole creek to find the right one."),
  c("pressed", "Pressed flowers", 6, 45, "He sat on the book himself."),
  c("medal", "A medal", 8, 30, "It's a bottle cap and some foil, and he means every bit of it."),
  c("wanted", "A wanted poster", 4, 30, "He's turned himself in twice for the reward."),
  c("portrait", "A portrait of a critter", 10, 60, "The critter sat still for nearly all of it."),
  c("map", "A map of everywhere he's been", 6, 45, "It isn't to scale. He says it felt like that."),
  c("quilt", "A quilt square", 12, 75, "Every bit of that cloth used to be a scarf of mine."),
  c("strings", "A moon made of string", 14, 90, "A hundred and some nails, and he only hit himself the once."),
];
export const craft = (id: string) => CRAFTS.find((x) => x.id === id);
export type Making = { k: string; at: number; back: number; seed: number; /** Who it's of, or where he's been. */ e: string };
export type Made = { id: number; k: string; seed: number; at: number; e: string };
/** The most he keeps. After that the oldest goes, so toss the ones that aren't wanted first. */
export const MOST_MADE = 60;
export const LEARN_CRAFT = 6;
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
const word = (v: unknown) => (typeof v === "string" && /^[a-z, -]{0,160}$/.test(v) ? v : "");
export function readMaking(v: unknown): Making | null {
  const m = (v && typeof v === "object" ? v : {}) as Partial<Making>;
  return craft(String(m.k)) && int(m.back) ? { k: String(m.k), at: int(m.at), back: int(m.back), seed: int(m.seed), e: word(m.e) } : null;
}
export const readMade = (v: unknown): Made[] => (Array.isArray(v) ? v : []).slice(-MOST_MADE).flatMap((x): Made[] => { const m = (x ?? {}) as Partial<Made>; return craft(String(m.k)) && int(m.id) ? [{ id: int(m.id), k: String(m.k), seed: int(m.seed), at: int(m.at), e: word(m.e) }] : []; });
