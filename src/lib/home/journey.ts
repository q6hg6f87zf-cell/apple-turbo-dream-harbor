/**
 * Georgie's journey: six chapters, four places in each, from the porch all the way back up to the moon. Places open one at a
 * time. When a letter's in the right hands the road goes on, and when all four in a chapter are, the next chapter opens.
 * How far along somebody is comes from `been` and nothing else, so there's nothing extra to keep and nothing to get out of step.
 */
export type Find = "amber" | "brass" | "sunglass" | "pearl" | "silk" | "iron";
/** What he finds lying about, one kind to a chapter. It's what his things get built up with. */
export const FINDS: Record<Find, { name: string; about: string; colour: string }> = {
  amber: { name: "Amber", about: "Old sunlight, out of the pines", colour: "#ffb03a" },
  brass: { name: "Brass gears", about: "Off trains, tractors and one carousel", colour: "#e8b64c" },
  sunglass: { name: "Sun glass", about: "Sand the lightning got to first", colour: "#ff7a4a" },
  pearl: { name: "Pearls", about: "The clams don't mind. He asked.", colour: "#ffd9ee" },
  silk: { name: "Cloud silk", about: "You have to wind it up before it rains", colour: "#9fdcff" },
  iron: { name: "Star iron", about: "It fell a long way, and it's still a bit warm", colour: "#b79bff" },
};
export const FIND_IDS = Object.keys(FINDS) as Find[];
export type Leg = { n: number; name: string; places: [string, string, string, string]; find: Find; /** The colour of its sky. */ tint: string; /** When it opens, and when its last letter's delivered. */ why: string; end: string; /** The thing only this chapter gives. */ prize: string };
export const LEGS: Leg[] = [
  { n: 1, name: "The North Road", places: ["pines", "lake", "village", "peaks"], find: "amber", tint: "#4b8fe0", prize: "hat:ushanka",
    why: "Georgie dropped the mailbag on his way down, and the letters went everywhere. Four of them landed close to home, along the north road. He's starting there.",
    end: "From Marit's hut you can see a long way. Down in the low country there's a light going along where there isn't a road. He's pointed at it twice." },
  { n: 2, name: "The Low Country", places: ["farm", "rail", "fair", "falls"], find: "brass", tint: "#e0a13c", prize: "wheel:loco",
    why: "Fields, rails, a fair and a river. The wind brought these four further than it had any business to.",
    end: "Ines showed him the river on a map, right down to where the paper goes brown. Some of the post blew over into the dry country. He's packed a bigger water bottle. He doesn't drink." },
  { n: 3, name: "The Long Dry", places: ["desert", "ghost", "drivein", "salt"], find: "sunglass", tint: "#ff6b3d", prize: "top:neon",
    why: "Two hundred miles of nothing, and the four people who stayed. It's hot and it's far, and he'll want better gear than he's got.",
    end: "Past the end of Ada's black line the salt turns to mud, and the mud turns to water, and the water smells of the sea. There's a gull sitting there with an envelope in its beak." },
  { n: 4, name: "Down to the Water", places: ["bayou", "beach", "harbour", "reef"], find: "pearl", tint: "#1fb5b0", prize: "pack:shell",
    why: "Whatever lands in a river ends up here sooner or later. Some of it floats. One of them didn't.",
    end: "The whale showed them something shining, way up on top of the tallest building on the coast. Then something higher than that. Then something higher than that. He's run out of down." },
  { n: 5, name: "As High as It Goes", places: ["city", "volcano", "clouds", "dish"], find: "silk", tint: "#c86bff", prize: "aura:cloud",
    why: "These ones never came down at all. They're stuck on a rooftop, a mountain, a cloud and an aerial, and he's got one wheel.",
    end: "Hiro ran the tape back, and under the static there was somebody reading out addresses. There's only four left on the list. Georgie looked at them, and he looked up, and he went and packed the big bag." },
  { n: 6, name: "The Far End of the Sky", places: ["station", "comet", "farside", "moon"], find: "iron", tint: "#7f7bff", prize: "pack:mailbag",
    why: "The last four. He's going back up the way he fell.",
    end: "Twenty-four letters, and every one of them in the right hands. The bag's empty now, or it ought to be. It still weighs something." },
];
export const ROAD: string[] = LEGS.flatMap((l) => l.places);
export const legOf = (place: string): Leg => LEGS.find((l) => (l.places as string[]).includes(place)) ?? LEGS[0];
/** Three parts to each place's story. */
export const STORY = 3;
type Been = Record<string, number>;
export const told = (been: Been, place: string) => (been[place] ?? 0) >= STORY;
/** The first place is always open. After that it takes the letter before, in the right hands. Anywhere he's already been stays open. */
export function openTo(place: string, been: Been, owner = false): boolean {
  const i = ROAD.indexOf(place);
  return i === 0 || (i > 0 && (owner || Boolean(been[place]) || told(been, ROAD[i - 1])));
}
/** Where the story's got to: the first place with a letter still to deliver. Null when they've all gone. */
export const nextStop = (been: Been): string | null => ROAD.find((p) => !told(been, p)) ?? null;
export const legDone = (l: Leg, been: Been) => l.places.every((p) => told(been, p));
export const legsDone = (been: Been): number[] => LEGS.filter((l) => legDone(l, been)).map((l) => l.n);

// ---- the further out, the harder and the better ----
/** Dust, learning and eggs all go up as he gets further from the porch. */
export const rich = (place: string) => 1 + (legOf(place).n - 1) * 0.15;
/** What a way starts at before anything helps: a bit better than even near home, a bit worse at the far end. */
export const nerve = (place: string) => 0.55 - (legOf(place).n - 1) * 0.03;
/** The first chapters aren't far, so while there's still a letter to deliver there, he's back sooner. */
export const near = (place: string, been: Been) => (told(been, place) ? 1 : legOf(place).n === 1 ? 0.5 : legOf(place).n === 2 ? 0.75 : 1);
/** The very first time out he's only gone ten minutes. He's never been anywhere. */
export const FIRST_TRIP = 10 * 60_000;
/** An overnight trip gets through two parts of the story. */
export const partsIn = (h: number) => (h >= 8 ? 2 : 1);
/** How much he picks up on the way, before anything helps. */
export const FOUND: Record<number, number> = { 1: 1, 4: 3, 8: 5 };
/** What finishing a chapter's worth, over and above the prize. */
export const legPrize = (n: number) => ({ eggs: n >= 4 ? 2 : 1, dust: 60 + n * 30, finds: 6 });

/** Dressed for it: what suits a place, out of everything he can wear. Each one he's got on when he leaves helps a little. */
export const SUITS: Record<string, string[]> = {
  pines: ["hat:toque", "hat:ushanka", "wheel:snowtire", "top:lantern", "finish:plaid"], lake: ["hat:toque", "hat:ushanka", "wheel:snowtire", "top:snowflake", "aura:snow"],
  village: ["hat:chef", "hat:santa", "hat:ushanka", "top:snowflake", "wheel:snowtire"], peaks: ["hat:ushanka", "hat:miner", "wheel:snowtire", "top:lantern", "finish:ice"],
  farm: ["hat:cowboy", "hat:beanie", "wheel:wood", "finish:denim", "aura:leaves"], rail: ["hat:beanie", "wheel:loco", "top:lantern", "finish:denim", "finish:steel"],
  fair: ["hat:party", "hat:propeller", "wheel:candy", "eyes:stars", "finish:stripes"], falls: ["hat:flowers", "hat:frog", "finish:bark", "aura:bubbles", "aura:leaves"],
  desert: ["hat:cowboy", "eyes:shades", "wheel:wood", "finish:lava", "top:flame"], ghost: ["hat:miner", "hat:cowboy", "top:lantern", "eyes:glitch", "wheel:wood"],
  drivein: ["eyes:shades", "top:neon", "wheel:whitewall", "wheel:neon", "finish:stripes"], salt: ["eyes:shades", "wheel:whitewall", "finish:pearl", "finish:carbon", "aura:dust"],
  bayou: ["hat:frog", "top:lantern", "aura:fireflies", "top:note", "finish:camo"], beach: ["eyes:shades", "hat:pirate", "hat:flowers", "aura:bubbles", "wheel:whitewall"],
  harbour: ["hat:pirate", "hat:beanie", "top:lantern", "eyes:wide", "aura:bubbles"], reef: ["hat:astro", "hat:pirate", "aura:bubbles", "finish:pearl", "top:lantern"],
  city: ["hat:tophat", "hat:phones", "wheel:neon", "eyes:shades", "top:neon"], volcano: ["finish:lava", "finish:obsidian", "aura:embers", "top:flame", "hat:miner"],
  clouds: ["hat:propeller", "hat:halo", "aura:cloud", "top:planet", "eyes:wide"], dish: ["top:satellite", "hat:phones", "hat:wizard", "aura:storm", "eyes:wide"],
  station: ["hat:astro", "top:satellite", "finish:carbon", "finish:steel", "top:planet"], comet: ["hat:astro", "finish:ice", "finish:galaxy", "top:star", "aura:dust"],
  farside: ["hat:astro", "hat:miner", "finish:obsidian", "finish:stars", "top:moon"], moon: ["hat:astro", "wheel:moon", "eyes:moons", "top:moon", "aura:orbit"],
};
export const MOST_SUITS = 3;
/** What he's got on that suits where he's going. */
export const suited = (place: string, worn: string[]): string[] => (SUITS[place] ?? []).filter((x) => worn.includes(x)).slice(0, MOST_SUITS);
const WORN = ["finish", "eyes", "top", "hat", "wheel", "aura"] as const;
/** What he's wearing, as shop ids. */
export const wornOf = (m: Partial<Record<(typeof WORN)[number], string>>): string[] => WORN.flatMap((k) => (m[k] ? [`${k}:${m[k]}`] : []));

// ---- building things up ----
export const TOP_GEAR = 5;
/** What the next level takes. Every level needs what a later chapter has, so the best of anything means going the whole way. */
export const COST: Record<number, { dust: number; finds: Partial<Record<Find, number>> }> = {
  2: { dust: 40, finds: { amber: 8 } },
  3: { dust: 90, finds: { amber: 8, brass: 8 } },
  4: { dust: 160, finds: { sunglass: 10, pearl: 10 } },
  5: { dust: 260, finds: { silk: 12, iron: 12 } },
};
/** How much more a thing does at each level. */
export const MORE = [0, 1, 1.25, 1.5, 1.8, 2.2];
/** From level 3 a thing finds him one more to bring home, and from level 5 another. */
export const extra = (level: number) => (level >= 5 ? 2 : level >= 3 ? 1 : 0);
/** What a thing's good for. The last five are the ways he can handle something on the road. */
export type Perk2 = "dust" | "pace" | "cards" | "luck" | "kin" | "finds" | "all" | "speed" | "curiosity" | "knowledge" | "courage" | "kindness";
export type Good = { perk: Perk2; by: number };
/** The number at a level. Half-points round, so what's on the button is what he gets. */
export const worth = (g: Good, level: number) => (g.perk === "finds" ? g.by + (level >= 5 ? 2 : level >= 3 ? 1 : 0) : Math.round(g.by * MORE[Math.min(TOP_GEAR, Math.max(1, level))]));
export const saidOf = ({ perk }: Good, n: number): string => ({
  dust: `Finds ${n}% more dust`, pace: `Gets him home ${n}% sooner`, cards: `${n}% better odds of a postcard`, luck: `${n}% better odds of an egg`, kin: `Whoever's riding grows ${n}% quicker`,
  finds: `Brings home ${n} more to build with`, all: `${n}% better at a bit of everything`, speed: `${n}% better when he's quick`, curiosity: `${n}% better when he's curious`, knowledge: `${n}% better when he uses his head`, courage: `${n}% better when he's brave`, kindness: `${n}% better when he's kind`,
})[perk];
/** The same thing in as few words as it takes, for where there's hardly any room. */
export const brief = ({ perk }: Good, n: number): string => ({
  dust: `+${n}% dust`, pace: `${n}% sooner`, cards: `+${n}% postcards`, luck: `+${n}% eggs`, kin: `+${n}% growing`, finds: `+${n} to build with`, all: `+${n}% all round`,
  speed: `+${n}% speed`, curiosity: `+${n}% curiosity`, knowledge: `+${n}% knowledge`, courage: `+${n}% courage`, kindness: `+${n}% kindness`,
})[perk];
/** The keepsakes people gave him aren't only for the shelf. One can go in his pocket on every trip. */
export const CHARMS: Record<string, Good> = {
  pines: { perk: "knowledge", by: 8 }, lake: { perk: "curiosity", by: 8 }, village: { perk: "kindness", by: 8 }, peaks: { perk: "courage", by: 8 },
  farm: { perk: "kin", by: 20 }, rail: { perk: "pace", by: 6 }, fair: { perk: "luck", by: 20 }, falls: { perk: "cards", by: 15 },
  desert: { perk: "dust", by: 15 }, ghost: { perk: "finds", by: 1 }, drivein: { perk: "curiosity", by: 11 }, salt: { perk: "speed", by: 11 },
  bayou: { perk: "kindness", by: 11 }, beach: { perk: "courage", by: 11 }, harbour: { perk: "pace", by: 8 }, reef: { perk: "luck", by: 30 },
  city: { perk: "knowledge", by: 11 }, volcano: { perk: "courage", by: 14 }, clouds: { perk: "pace", by: 10 }, dish: { perk: "cards", by: 25 },
  station: { perk: "kin", by: 40 }, comet: { perk: "speed", by: 14 }, farside: { perk: "finds", by: 2 }, moon: { perk: "all", by: 12 },
};
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(9999, Math.trunc(v))) : 0);
export const readFinds = (v: unknown): Partial<Record<Find, number>> => Object.fromEntries(FIND_IDS.flatMap((k) => { const n = int((v as Record<string, unknown> | undefined)?.[k]); return n ? [[k, n]] : []; }));
/** Levels for packs ("pack:ranger") and keepsakes ("keep:peaks"). Anything that isn't on the list is level 1. */
export const readGear = (v: unknown, isPack: (id: string) => boolean): Record<string, number> => Object.fromEntries(Object.entries((v && typeof v === "object" ? v : {}) as Record<string, unknown>).flatMap(([k, n]) => { const [kind, id] = k.split(":"); const lv = Math.min(TOP_GEAR, int(n)); return lv > 1 && (kind === "pack" ? isPack(id) : kind === "keep" && id in CHARMS) ? [[k, lv]] : []; }));
export const gearLevel = (gear: Record<string, number>, id: string) => gear[id] ?? 1;
/** Critters like shiny things as much as he does. Three of anything helps one grow up, and the further it's come the more it helps. */
export const TREAT_TAKES = 3;
export const TREAT: Record<Find, number> = { amber: 15, brass: 18, sunglass: 22, pearl: 26, silk: 30, iron: 36 };
/** Can they pay for the next level? */
export function mayBuild(level: number, dust: number, finds: Partial<Record<Find, number>>): boolean {
  const c = COST[level + 1];
  return Boolean(c) && dust >= c.dust && Object.entries(c.finds).every(([k, n]) => (finds[k as Find] ?? 0) >= n);
}
