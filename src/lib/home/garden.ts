/**
 * The garden. What grows, how long it takes, and what each one does for you while it's out. Nothing in here ever dies: a plant
 * that's dry stops where it is and droops, and the next drop of water starts it off again. Pure rules, no 3D and no database;
 * bag.ts does what these say, and scene/flowers.js draws them.
 */
export const HOUR = 3600_000;
export type Kind = {
  id: string; name: string;
  /** Hours of growing, from a seed to its first flower. */
  hours: number;
  /** What a packet costs in the Store, or which chapter of Georgie's journey it comes home from. */
  dust?: number; leg?: number;
  /** Opens when the sun's down. */
  night?: boolean;
  /** Moon Dust in it each day it's out. */
  gives: number;
  /** What's picked off it every day it's out, for the basket: what one's called, how many hours it keeps Georgie going, how many there are, and what he learns off eating one. */
  fruit?: { name: string; hours: number; n?: number; xp?: number };
  does: string; about: string; tint: string;
};
export const FLOWERS: Kind[] = [
  { id: "fireweed", name: "Fireweed", hours: 20, dust: 10, gives: 1, tint: "#e02a9a", does: "Drops a seed every day. It could be any packet in the Store.", about: "First thing up after a fire, and there's no stopping it." },
  { id: "daisy", name: "Yellow daisy", hours: 16, dust: 8, gives: 1, tint: "#ffc814", does: "Your daily claim pays 2 more Moon Dust.", about: "Up before anybody, and pleased to see you. It follows the sun about." },
  { id: "poppy", name: "Ice poppy", hours: 24, dust: 12, gives: 1, tint: "#ffb52a", does: "Everything else in the garden grows a quarter faster.", about: "Crepe paper, more or less. It turns to follow the sun all day." },
  { id: "rose", name: "Wild rose", hours: 30, dust: 14, gives: 1, tint: "#ff7ab0", does: "Give one to a friend and you both get 3 Moon Dust, once a day.", about: "Five petals and a lot of thorns. It's on the licence plates." },
  { id: "bluebell", name: "Bluebells", hours: 36, dust: 16, gives: 1, tint: "#5a86ff", does: "Water lasts the whole garden two days, not one.", about: "Brush past and they ring. Quietly, but they do." },
  { id: "moonflower", name: "Moonflower", hours: 36, dust: 20, night: true, gives: 3, tint: "#f0f6ff", does: "Three Moon Dust in it, every night.", about: "Furled up like an umbrella till the sun goes down." },
  { id: "lavender", name: "Lavender", hours: 40, dust: 18, gives: 1, tint: "#8a5af0", does: "Every Moon Dust you pour lasts Georgie an hour longer.", about: "Bees think a lot of it. So does Georgie." },
  { id: "iris", name: "Iris", hours: 48, dust: 24, gives: 1, tint: "#a585ff", does: "Your visit to a friend pays 3 more Moon Dust.", about: "Three petals up and three down, with gold fur on their tongues. People used to send them as messages." },
  { id: "bramble", name: "Wild blackberry", hours: 54, dust: 26, gives: 2, fruit: { name: "Blackberry", hours: 8 }, tint: "#b872d6", does: "Critters smell the berries. Playing with one pays 1 more Moon Dust.", about: "Hooks all the way along it, and worth every scratch." },
  { id: "peony", name: "Peony", hours: 60, dust: 28, gives: 2, tint: "#ff9ec2", does: "Georgie learns something every time he smells it.", about: "Too many petals to count, and it can hardly hold its head up." },
  { id: "lily", name: "Stargazer lily", hours: 72, dust: 34, gives: 2, tint: "#f0407e", does: "Two more specks of Moon Dust come down on your Home Screen every day.", about: "It looks straight up, all day and all night." },
  { id: "strawberry", name: "Strawberries", hours: 28, dust: 14, gives: 1, fruit: { name: "Strawberry", hours: 8 }, tint: "#f0344a", does: "A strawberry for the basket every day. One's as good as a Moon Dust to Georgie.", about: "Low down, and they hide under their own leaves. Look underneath." },
  { id: "sunflower", name: "Sunflower", hours: 44, dust: 22, gives: 2, tint: "#ffb400", does: "Any friend who waters your garden leaves a Moon Dust behind for you.", about: "Taller than Georgie, and it'll look right at you." },
  { id: "raspberry", name: "Raspberries", hours: 46, dust: 22, gives: 1, fruit: { name: "Raspberry", hours: 8, n: 2 }, tint: "#e8437a", does: "Two raspberries for the basket every day.", about: "They come off in your hand the minute they're ready, and not a minute before." },
  { id: "blueberry", name: "Blueberries", hours: 50, dust: 24, gives: 1, fruit: { name: "Blueberry", hours: 8, xp: 5 }, tint: "#6f8cff", does: "A blueberry for the basket every day, and Georgie learns something off every one he eats.", about: "There's a little star on the bottom of each one. Nobody put it there." },
  { id: "foxglove", name: "Foxglove", hours: 56, dust: 28, gives: 1, tint: "#d86ae0", does: "A day at the Arcade can pay 5 more Moon Dust.", about: "A bee to every bell. Look up inside one and it's all freckles." },
  { id: "hydrangea", name: "Blue hydrangea", hours: 64, dust: 30, gives: 2, tint: "#6a9aff", does: "You can give away 2 more flowers every day.", about: "It goes by what's in the soil. Yours came up blue." },
  { id: "blackdahlia", name: "Black Dahlia", hours: 78, dust: 38, gives: 2, tint: "#a01c48", does: "Miss a day and your streak doesn't notice, once a week. Even if it's dried out.", about: "Not black. Red, so deep the light goes in and doesn't come back." },
  { id: "tulip", name: "Northern tulip", hours: 72, leg: 1, gives: 2, tint: "#3affa8", does: "Georgie gets home from trips a tenth sooner.", about: "There's a bit of the northern lights in it, and nobody knows how." },
  { id: "dahlia", name: "Brass dahlia", hours: 84, leg: 2, gives: 2, tint: "#f0a83a", does: "One more thing to build with from every trip.", about: "Grown, not made, as far as anybody can tell. The middle ticks." },
  { id: "desert", name: "Queen of the night", hours: 96, leg: 3, night: true, gives: 4, tint: "#fff6d8", does: "Four Moon Dust every night, and it only wants water once a week.", about: "Waits all year for one good night. Yours are all good." },
  { id: "lantern", name: "Sea lantern", hours: 84, leg: 4, gives: 2, tint: "#6af0ff", does: "Whoever rides along on a trip learns half as much again.", about: "Out of the reef, and it seems to like it here. It breathes." },
  { id: "orchid", name: "Cloud orchid", hours: 96, leg: 5, gives: 2, tint: "#e8c4ff", does: "Every seventh time you gather from it, there's an egg.", about: "Left up a mountain, and made friends with the weather." },
  { id: "comet", name: "Comet lily", hours: 120, leg: 6, gives: 5, tint: "#8a7aff", does: "Five Moon Dust a day, and sometimes something else comes down with it.", about: "The night sky, folded up small. Mind the comet." },
];
/** What stands in the orchard. They take the best part of a week or more, they only want water every three days, and they're there for good. */
export const TREES: Kind[] = [
  { id: "cherry", name: "Cherry blossom", hours: 120, dust: 60, gives: 3, tint: "#ffb8d4", does: "Watering a friend's garden pays 3 Moon Dust, not 2.", about: "All out at once, and then it comes down like snow. People travel a long way to sit under one." },
  { id: "apple", name: "Apple tree", hours: 144, dust: 55, gives: 2, fruit: { name: "Apple", hours: 24 }, tint: "#e8323a", does: "An apple for the basket every day. One keeps Georgie going a whole day.", about: "Blossom and apples both at once, which it isn't supposed to do. It's the soil." },
  { id: "lemon", name: "Lemon tree", hours: 156, dust: 60, gives: 2, fruit: { name: "Lemon", hours: 12 }, tint: "#ffe23a", does: "A lemon every day, and being at a LIVE pays 3 more Moon Dust.", about: "Georgie ate one whole. He made the face for an hour, and then he had another." },
  { id: "orange", name: "Orange tree", hours: 168, dust: 65, gives: 2, fruit: { name: "Orange", hours: 16 }, tint: "#ff9a2a", does: "An orange every day, and Georgie comes home from every trip with 3 more Moon Dust.", about: "You can smell the flowers from the other side of the gate." },
  { id: "maple", name: "Japanese maple", hours: 168, dust: 70, gives: 3, tint: "#e02a30", does: "Whatever Georgie's building is done a fifth sooner.", about: "Seven fingers on every leaf, and it looks like it's on fire when the sun's behind it." },
  { id: "magnolia", name: "Magnolia", hours: 192, dust: 75, gives: 3, tint: "#f07ab0", does: "An egg you hatch is likelier to be somebody you haven't met.", about: "They've been doing this since before there were bees." },
  { id: "wisteria", name: "Wisteria", hours: 192, dust: 80, gives: 3, tint: "#a884f4", does: "Water lasts a day longer on everything you've got.", about: "Stand under it and look up. That's what it's for." },
  { id: "moon", name: "Moon tree", hours: 240, night: true, gives: 6, tint: "#c4d6ff", does: "Six Moon Dust every night, and it lights the whole river.", about: "Nobody's ever sold one. When five other trees have flowered, there's a sapling by the water in the morning." },
];
export const GROWS: Kind[] = [...FLOWERS, ...TREES];
export const flower = (id: string) => GROWS.find((f) => f.id === id);
export const isTree = (id: string) => TREES.some((f) => f.id === id);
export const PACKETS = FLOWERS.filter((f) => f.dust !== undefined);

/** What a plot costs, what's in the ground when you get it, and what each spot after that costs. */
export const PLOT = 90;
export const FIRST_SEEDS = ["moonflower", "rose", "fireweed"];
export const SPOTS = 4;
/** The beds this side of the moon gate, and all of them once you count the ones by the river. */
export const NEAR = 9;
export const MOST_SPOTS = 18;
export const spotCost = (have: number) => (have < NEAR ? 30 + (have - SPOTS) * 20 : 120 + (have - NEAR) * 10);
/** Where trees go. They've numbers of their own, from here up, so there's always room for more beds. */
export const GROVE = 100;
export const TREE_SPOTS = 8;
export const isGrove = (i: number) => i >= GROVE && i < GROVE + TREE_SPOTS;
/** Every place there is, bed or tree. */
export const PLACES = [...Array.from({ length: MOST_SPOTS }, (_, i) => i), ...Array.from({ length: TREE_SPOTS }, (_, i) => GROVE + i)];
/** How many kinds of tree have to have flowered before the moon tree turns up. */
export const MOONRISE = 5;
/** How long the ground stays wet, in hours. */
export const WET = 24;
/** The most Moon Dust a garden gives in a day. */
export const DAILY_DUST = 15;
/** And how much more for every tree that's out. */
export const TREE_DUST = 2;
/** How many times longer water lasts a tree, and what the wisteria adds to everything. */
export const ROOTS = 3;
export const SHADE = 24;
/** Cut a flower and the plant's already most of the way to the next one. */
export const AGAIN = 0.55;
export const VASE = 5;
/** Flowers given away in a day, and gardens watered for friends. */
export const GIVES = 3;
export const SPLASHES = 5;
export const SPLASH_DUST = 2;
export const ROSE_DUST = 3;
export const SMELL = 6;
/** More room for specks on a day there's a lily out, and how many more hours a pour lasts with the lavender in flower. */
export const LILY = 2;
export const LAVENDER = 1;
/** What a daisy adds to the daily claim, an iris to the day's visit, and blackberries to playing with a critter. */
export const DAISY = 2;
export const IRIS = 3;
export const BERRY = 1;
export const SUNNY = 1;
export const FOXED = 5;
export const BUNCHES = 2;
export const HANAMI = 1;
export const LEMONADE = 3;
export const ORANGES = 3;
export const WHITTLE = 0.2;
/** How much Georgie'll eat in a day. */
export const MEALS = 3;
const MOST_FRUIT = 99;
/** Flowers from friends that are still remembered. */
const MOST_POST = 12;
const MOST_CUT = 99;

export type Bed = {
  k: string;
  /** So no two look the same. */
  s: number;
  /** Hours it had grown at `t`. */
  g: number; t: number;
  /** When the ground dries out. */
  wet: number;
  /** The last day its dust was gathered, and how many times it has been. */
  got: string; n: number;
  /** The last day a sprig was cut off it. Only trees: they don't miss one, but one's all you get. */
  c?: string;
};
export type Garden = { own: boolean; spots: number; beds: (Bed | null)[]; seeds: Record<string, number>; cut: Record<string, number>; vase: string[]; /** Every kind that's ever flowered here, and the day it first did. */ book: Record<string, string>; took: { day: string; n: number }; gave: { day: string; n: number }; /** Friends' gardens watered today, and friends who watered this one. */ splash: { day: string; who: string[] }; by: { day: string; who: string[] }; /** The last day a rose paid out, and who's sent flowers lately. */ rosed: string; post: Post[]; /** The orchard. There's always the same number of places in it. */ trees: (Bed | null)[]; fruit: Record<string, number>; ate: { day: string; n: number }; /** The moon tree's sapling has turned up. */ moon: boolean; /** The last day a black dahlia covered for you. */ saved: string };
export type Post = { from: string; k: string; day: string };
export const NO_GARDEN: Garden = { own: false, spots: SPOTS, beds: [], seeds: {}, cut: {}, vase: [], book: {}, took: { day: "", n: 0 }, gave: { day: "", n: 0 }, splash: { day: "", who: [] }, by: { day: "", who: [] }, rosed: "", post: [], trees: Array.from({ length: TREE_SPOTS }, () => null), fruit: {}, ate: { day: "", n: 0 }, moon: false, saved: "" };

const num = (v: unknown, max = 1e15) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
const counts = (v: unknown, max: number) => Object.fromEntries(GROWS.flatMap((f) => { const n = Math.trunc(num((v as Record<string, unknown> | null)?.[f.id], max)); return n ? [[f.id, n]] : []; }));
const tally = (v: unknown) => ({ day: String((v as { day?: string } | null)?.day ?? ""), n: Math.trunc(num((v as { n?: number } | null)?.n, 999)) });
const names = (v: unknown, most: number) => { const o = v as { day?: string; who?: unknown } | null; return { day: String(o?.day ?? ""), who: Array.isArray(o?.who) ? o.who.filter((x): x is string => typeof x === "string").slice(0, most) : [] }; };
export function readGarden(v: unknown): Garden {
  const g = (v && typeof v === "object" ? v : {}) as Partial<Garden>;
  const spots = Math.min(MOST_SPOTS, Math.max(SPOTS, Math.trunc(num(g.spots, MOST_SPOTS)) || SPOTS));
  const bed = (list: unknown, i: number, tree: boolean): Bed | null => {
    const b = Array.isArray(list) ? (list[i] as Bed | null) : null;
    return b && typeof b === "object" && flower(b.k) && isTree(b.k) === tree ? { k: b.k, s: Math.trunc(num(b.s, 1e9)) || 1, g: num(b.g, 9999), t: num(b.t), wet: num(b.wet), got: String(b.got ?? ""), n: Math.trunc(num(b.n, 1e6)), ...(b.c ? { c: String(b.c).slice(0, 10) } : {}) } : null;
  };
  const beds = Array.from({ length: spots }, (_, i) => bed(g.beds, i, false));
  return {
    own: g.own === true, spots, beds, seeds: counts(g.seeds, 999), cut: counts(g.cut, MOST_CUT), vase: Array.isArray(g.vase) ? g.vase.filter((k) => typeof k === "string" && flower(k)).slice(0, VASE) : [],
    book: Object.fromEntries(GROWS.flatMap((f) => { const d = g.book?.[f.id]; return typeof d === "string" && d ? [[f.id, d.slice(0, 10)]] : []; })), took: tally(g.took), gave: tally(g.gave), splash: names(g.splash, SPLASHES), by: names(g.by, 24), rosed: String(g.rosed ?? ""),
    post: Array.isArray(g.post) ? g.post.filter((x): x is Post => Boolean(x && typeof x.from === "string" && flower(x.k) && typeof x.day === "string")).slice(-MOST_POST) : [],
    trees: Array.from({ length: TREE_SPOTS }, (_, i) => bed(g.trees, i, true)), fruit: Object.fromEntries(Object.entries(counts(g.fruit, MOST_FRUIT)).filter(([k]) => flower(k)!.fruit)), ate: tally(g.ate), moon: g.moon === true, saved: String(g.saved ?? "").slice(0, 10),
  };
}

/** Whatever's at a number, bed or tree. */
export const bedAt = (g: Pick<Garden, "beds" | "trees">, i: number): Bed | null => (isGrove(i) ? g.trees[i - GROVE] : g.beds[i]) ?? null;
/** Whether there's a place there at all yet. */
export const hasPlace = (g: Pick<Garden, "beds">, i: number) => isGrove(i) || (i >= 0 && i < g.beds.length);
const putAt = (g: Garden, i: number, b: Bed | null): Garden => (isGrove(i) ? { ...g, trees: g.trees.map((x, j) => (j === i - GROVE ? b : x)) } : { ...g, beds: g.beds.map((x, j) => (j === i ? b : x)) });
const everything = (g: Garden) => [...g.beds, ...g.trees];

// ---- growing ----
export const wetAt = (b: Bed, now: number) => b.wet > now;
/** Hours grown by now. Only time spent wet counts. */
export const grownAt = (b: Bed, now: number, fast = false) => Math.min(flower(b.k)!.hours, b.g + (Math.max(0, Math.min(now, b.wet) - b.t) / HOUR) * (fast ? 1.25 : 1));
/** 0 for a seed, 1 for a flower. */
export const ageAt = (b: Bed, now: number, fast = false) => grownAt(b, now, fast) / flower(b.k)!.hours;
/** Whether one of these is out right now, and not too dry to be any use. */
export const out = (g: Garden, id: string, now: number) => { const all = isTree(id) ? g.trees : g.beds, h = flower(id)!.hours; return all.some((b) => b?.k === id && wetAt(b, now) && (b.g >= h || ageAt(b, now) >= 1)); };
/** Whether there's one that's grown up, dry or not. */
const stands = (g: Garden, id: string, now: number) => everything(g).some((b) => b?.k === id && ageAt(b, now) >= 1);
/** How much Moon Dust the whole place can give today: more for every tree that's out. */
export const dailyMost = (g: Garden, now: number) => DAILY_DUST + TREE_DUST * g.trees.filter((b) => b && wetAt(b, now) && ageAt(b, now) >= 1).length;
/** How many flowers can go to friends in a day. */
export const givesFor = (g: Garden, now: number) => GIVES + (out(g, "hydrangea", now) ? BUNCHES : 0);
const fastFor = (g: Garden, now: number) => out(g, "poppy", now);
/** Writes down how far everything's got, so whatever changes next only counts from now. */
export function settle(g: Garden, now: number, day: string): Garden {
  const fast = fastFor(g, now);
  const grow = (b: Bed | null) => (b ? { ...b, g: Math.round(grownAt(b, now, fast && b.k !== "poppy") * 1000) / 1000, t: now } : null);
  const next = { ...g, beds: g.beds.map(grow), trees: g.trees.map(grow), book: { ...g.book } };
  for (const b of everything(next)) if (b && b.g >= flower(b.k)!.hours) next.book[b.k] ??= day;
  // Nobody sells the last one. It's just there, one morning.
  if (!g.moon && TREES.filter((f) => f.id !== "moon" && next.book[f.id]).length >= MOONRISE) return { ...next, moon: true, seeds: add(next.seeds, "moon", 1) };
  return next;
}
/** What a bed looks like to somebody standing over it. */
export type Look = { k: string; age: number; wet: boolean; ready: boolean; /** Hours of growing left. */ left: number; bloom: boolean; s: number; /** When the ground dries out. */ dry: number };
export function lookAt(g: Garden, i: number, now: number, day: string): Look | null {
  const b = bedAt(g, i);
  if (!b) return null;
  const fast = fastFor(g, now) && b.k !== "poppy";
  const age = ageAt(b, now, fast);
  const bloom = age >= 1;
  return { k: b.k, age, bloom, wet: wetAt(b, now), ready: bloom && wetAt(b, now) && b.got !== day, left: Math.max(0, (flower(b.k)!.hours - grownAt(b, now, fast)) / (fast ? 1.25 : 1)), s: b.s, dry: b.wet };
}
export const dryBeds = (g: Garden, now: number) => PLACES.filter((i) => { const b = bedAt(g, i); return b && !wetAt(b, now); });
/** Flowers that would have something for them today if they weren't so dry. */
export const parched = (g: Garden, now: number, day: string) => PLACES.filter((i) => { const l = lookAt(g, i, now, day); return l?.bloom && !l.wet && bedAt(g, i)!.got !== day; });
/** Water on some of it, or all of it. Wet ground just stays wet longer. */
export function water(g: Garden, at: number[] | "all", now: number): Garden {
  const hours = WET * (out(g, "bluebell", now) ? 2 : 1), more = out(g, "wisteria", now) ? SHADE : 0;
  const soak = (from: number) => (b: Bed | null, i: number) => (b && (at === "all" || at.includes(from + i)) ? { ...b, wet: Math.max(b.wet, now + (b.k === "desert" ? 168 : hours * (from ? ROOTS : 1) + more) * HOUR) } : b);
  return { ...g, beds: g.beds.map(soak(0)), trees: g.trees.map(soak(GROVE)) };
}
const add = (r: Record<string, number>, k: string, n: number, max = 999) => { const v = Math.max(0, Math.min(max, (r[k] ?? 0) + n)); const { [k]: _, ...rest } = r; return v ? { ...rest, [k]: v } : rest; };

export type Tend =
  | { do: "plot" }
  | { do: "spot" }
  | { do: "packet"; k: string; n: number }
  | { do: "plant"; i: number; k: string }
  | { do: "water"; at: number[] | "all" }
  | { do: "gather"; i: number }
  /** Everything that's ready, both sides of the gate, in one go. */
  | { do: "harvest" }
  | { do: "cut"; i: number }
  | { do: "dig"; i: number }
  | { do: "vase"; ks: string[] }
  /** Something out of the basket, for Georgie. */
  | { do: "eat"; k: string };
/** What one go at the whole garden came to. */
export type Haul = { plants: number; dust: number; fruit: Record<string, number>; seeds: string[]; eggs: number; xp: number };
export type Tended = { haul?: Haul; garden: Garden; dust: number; eggs?: number; xp?: number; seed?: string; bloom?: string; got?: number; /** What was picked, and how many. */ fruit?: string; picked?: number; /** Hours of going that Georgie got out of it. */ fed?: number } | "already" | "nothing" | "dust" | "locked";
/** Does one thing in the garden. `dust` is how much that's cost (below 0) or given. `all` is somebody who's got one of everything. */
export function tend(was: Garden, a: Tend, dust: number, now: number, day: string, roll: number, all = false): Tended {
  if (a.do === "plot") {
    if (was.own) return "already";
    if (dust < PLOT) return "dust";
    let seeds = was.seeds;
    for (const k of FIRST_SEEDS) seeds = add(seeds, k, 1);
    return { garden: { ...was, own: true, beds: Array.from({ length: was.spots }, () => null), seeds }, dust: -PLOT };
  }
  if (a.do === "packet") {
    const f = flower(a.k);
    if (!f?.dust || !(a.n >= 1 && a.n <= 9)) return "locked";
    if (dust < f.dust * a.n) return "dust";
    return { garden: { ...was, seeds: add(was.seeds, a.k, a.n) }, dust: -f.dust * a.n };
  }
  if (!was.own) return "locked";
  const g = settle(was, now, day);
  switch (a.do) {
    case "spot": {
      if (g.spots >= MOST_SPOTS) return "already";
      const cost = spotCost(g.spots);
      if (dust < cost) return "dust";
      return { garden: { ...g, spots: g.spots + 1, beds: [...g.beds, null] }, dust: -cost };
    }
    case "plant": {
      if (!hasPlace(g, a.i) || !flower(a.k) || isTree(a.k) !== isGrove(a.i)) return "nothing";
      if (bedAt(g, a.i)) return "already";
      if (!g.seeds[a.k] && !all) return "locked";
      return { garden: { ...putAt(g, a.i, { k: a.k, s: Math.floor(roll * 1e6) + 1, g: 0, t: now, wet: 0, got: "", n: 0 }), seeds: g.seeds[a.k] ? add(g.seeds, a.k, -1) : g.seeds }, dust: 0 };
    }
    case "water": {
      if (!(a.at === "all" ? PLACES : a.at).some((i) => bedAt(g, i))) return "nothing";
      return { garden: water(g, a.at, now), dust: 0 };
    }
    case "gather": {
      const l = lookAt(g, a.i, now, day);
      const b = bedAt(g, a.i);
      if (!b || !l?.bloom) return "nothing";
      if (!l.wet) return "locked";
      if (b.got === day) return "already";
      const f = flower(b.k)!;
      const had = g.took.day === day ? g.took.n : 0;
      const got = Math.max(0, Math.min(f.gives, dailyMost(g, now) - had));
      const n = b.n + 1;
      const seed = b.k === "fireweed" || (b.k === "comet" && roll < 0.2) ? PACKETS[Math.min(PACKETS.length - 1, Math.floor(((roll * 997) % 1) * PACKETS.length))].id : undefined;
      const eggs = (b.k === "orchid" && n % 7 === 0) || (b.k === "comet" && roll > 0.9) ? 1 : 0;
      const picked = f.fruit ? f.fruit.n ?? 1 : 0;
      return { garden: { ...putAt(g, a.i, { ...b, got: day, n }), took: { day, n: had + got }, seeds: seed ? add(g.seeds, seed, 1) : g.seeds, fruit: picked ? add(g.fruit, b.k, picked, MOST_FRUIT) : g.fruit }, dust: got, got, ...(picked ? { fruit: b.k, picked } : {}), ...(eggs ? { eggs } : {}), ...(b.k === "peony" ? { xp: SMELL } : {}), ...(seed ? { seed } : {}) };
    }
    case "harvest": {
      // The very same thing as tapping each one, so it can't ever be worth more or less than that.
      let next = g;
      const haul: Haul = { plants: 0, dust: 0, fruit: {}, seeds: [], eggs: 0, xp: 0 };
      for (const i of PLACES) {
        const r = tend(next, { do: "gather", i }, dust, now, day, (roll + i * 0.61803399) % 1, all);
        if (typeof r === "string") continue;
        next = r.garden;
        haul.plants += 1;
        haul.dust += r.dust;
        if (r.fruit) haul.fruit[r.fruit] = (haul.fruit[r.fruit] ?? 0) + (r.picked ?? 1);
        if (r.seed) haul.seeds.push(r.seed);
        haul.eggs += r.eggs ?? 0;
        haul.xp += r.xp ?? 0;
      }
      return haul.plants ? { garden: next, dust: haul.dust, got: haul.dust, haul, ...(haul.eggs ? { eggs: haul.eggs } : {}), ...(haul.xp ? { xp: haul.xp } : {}) } : "nothing";
    }
    case "cut": {
      const b = bedAt(g, a.i);
      if (!b || !lookAt(g, a.i, now, day)?.bloom) return "nothing";
      // A tree's got plenty. It doesn't go back to the start for one twig.
      if (isTree(b.k) && b.c === day) return "already";
      return { garden: { ...putAt(g, a.i, isTree(b.k) ? { ...b, c: day } : { ...b, g: flower(b.k)!.hours * AGAIN }), cut: add(g.cut, b.k, 1, MOST_CUT) }, dust: 0, bloom: b.k };
    }
    case "dig": {
      const b = bedAt(g, a.i);
      if (!b) return "nothing";
      // It comes up whole, so the seed's not lost.
      return { garden: { ...putAt(g, a.i, null), seeds: add(g.seeds, b.k, 1) }, dust: 0 };
    }
    case "vase": {
      const ks = a.ks.filter((k) => flower(k)).slice(0, VASE);
      let cut = g.cut;
      for (const k of g.vase) cut = add(cut, k, 1, MOST_CUT);
      for (const k of ks) { if (!cut[k]) return "locked"; cut = add(cut, k, -1); }
      return { garden: { ...g, cut, vase: ks }, dust: 0 };
    }
    case "eat": {
      const f = flower(a.k)?.fruit;
      if (!f || !g.fruit[a.k]) return "locked";
      const n = g.ate.day === day ? g.ate.n : 0;
      if (n >= MEALS) return "already";
      return { garden: { ...g, fruit: add(g.fruit, a.k, -1, MOST_FRUIT), ate: { day, n: n + 1 } }, dust: 0, fed: f.hours, fruit: a.k, ...(f.xp ? { xp: f.xp } : {}) };
    }
  }
}
/** The seed that comes home from a trip somewhere in chapter `leg`: always with the chapter's last letter, and now and then after that. */
export const seedFrom = (leg: number, done: boolean, roll: number) => { const f = FLOWERS.find((x) => x.leg === leg); return f && (done || roll < 0.22) ? f.id : undefined; };
export const addSeed = (g: Garden, k: string): Garden => ({ ...g, seeds: add(g.seeds, k, 1) });
export const addCut = (g: Garden, k: string, n: number): Garden => ({ ...g, cut: add(g.cut, k, n, MOST_CUT) });
// ---- between friends ----
/** You, watering somebody else's. Once a day each, and only so many. */
export function splash(g: Garden, who: string, day: string): Garden | "already" | "nothing" {
  const done = g.splash.day === day ? g.splash.who : [];
  if (done.includes(who)) return "already";
  if (done.length >= SPLASHES) return "nothing";
  return { ...g, splash: { day, who: [...done, who] } };
}
/** Somebody watering yours. */
export function rained(was: Garden, by: string, now: number, day: string): Garden | "locked" | "nothing" {
  if (!was.own) return "locked";
  if (!everything(was).some(Boolean)) return "nothing";
  const g = settle(was, now, day);
  const seen = g.by.day === day ? g.by.who : [];
  return { ...water(g, "all", now), by: { day, who: seen.includes(by) ? seen : [...seen, by].slice(-24) } };
}
/** What a sunflower gets you when somebody new's been by with the can. */
export const sunny = (g: Garden, by: string, now: number, day: string) => (out(g, "sunflower", now) && !(g.by.day === day && g.by.who.includes(by)) ? SUNNY : 0);
/** A black dahlia covering for a day you missed: once a week, and it doesn't have to be watered. */
export const covers = (g: Garden, now: number, day: string) => stands(g, "blackdahlia", now) && (!g.saved || Date.parse(day) - Date.parse(g.saved) >= 7 * 24 * HOUR);
/** A flower out of your basket, for a friend. `dust` is a rose's thank you. */
export function give(g: Garden, k: string, day: string, now: number): { garden: Garden; dust: number } | "locked" | "already" {
  if (!g.cut[k]) return "locked";
  const n = g.gave.day === day ? g.gave.n : 0;
  if (n >= givesFor(g, now)) return "already";
  const dust = k === "rose" && g.rosed !== day ? ROSE_DUST : 0;
  return { garden: { ...g, cut: add(g.cut, k, -1), gave: { day, n: n + 1 }, ...(dust ? { rosed: day } : {}) }, dust };
}
export function given(g: Garden, k: string, from: string, day: string): { garden: Garden; dust: number } {
  const dust = k === "rose" && g.rosed !== day ? ROSE_DUST : 0;
  return { garden: { ...addCut(g, k, 1), post: [...g.post, { from, k, day }].slice(-MOST_POST), ...(dust ? { rosed: day } : {}) }, dust };
}
/** What can go to a friend in a message. The moon tree's own seed can't: it only ever turns up for somebody who's grown the rest. */
export const mayGive = (what: "seed" | "fruit", k: string) => Boolean(flower(k)) && (what === "seed" ? k !== "moon" : Boolean(flower(k)!.fruit));
export function partWith(g: Garden, what: "seed" | "fruit", k: string): Garden | "locked" {
  if (!mayGive(what, k) || !(what === "seed" ? g.seeds : g.fruit)[k]) return "locked";
  return what === "seed" ? { ...g, seeds: add(g.seeds, k, -1) } : { ...g, fruit: add(g.fruit, k, -1, MOST_FRUIT) };
}
export function handed(g: Garden, what: "seed" | "fruit", k: string): Garden | "locked" | "nothing" {
  if (!mayGive(what, k)) return "locked";
  if (what === "fruit" && (g.fruit[k] ?? 0) >= MOST_FRUIT) return "nothing";
  return what === "seed" ? { ...g, seeds: add(g.seeds, k, 1) } : { ...g, fruit: add(g.fruit, k, 1, MOST_FRUIT) };
}
/** What a visitor sees. No counts, no dust, nothing that's anybody's business. */
export type Shown = { beds: (Look | null)[]; trees: (Look | null)[]; vase: string[]; dry: number };
export function shown(g: Garden, now: number, day: string): Shown | null {
  if (!g.own) return null;
  const see = (i: number) => { const l = lookAt(g, i, now, day); return l && { ...l, ready: false }; };
  return { beds: g.beds.map((_, i) => see(i)), trees: g.trees.map((_, i) => see(GROVE + i)), vase: g.vase, dry: dryBeds(g, now).length };
}
/** Something's ready to gather, or wants water. For the dot on the icon. */
export const calling = (g: Garden, now: number, day: string) => g.own && ((PLACES.some((i) => lookAt(g, i, now, day)?.ready) && !(g.took.day === day && g.took.n >= dailyMost(g, now))) || dryBeds(g, now).length > 0);
