import { critter, CRITTERS, item, owns, type Stats, type Way } from "./goods";
import { fromMoon, MELT, unmet } from "./moonegg";
import { craft, LEARN_CRAFT, MOST_MADE, readMade, readMaking, type Made, type Making } from "./crafts";
import { kinOf, LEARN, KIN, NO_SKILLS, readGiven, readKin, readNamed, readSkills, spare, TOP_KIN, TOP_SKILL, type Skill, type Skills } from "./growth";
import { CHARMS, COST, gearLevel, legDone, legOf, legPrize, legsDone, mayBuild, openTo, partsIn, readFinds, readGear, ROAD, STORY, suited, told, TOP_GEAR, TREAT, TREAT_TAKES, type Find } from "./journey";
import { BRIGHT, glowOf, GRAIN, jarOpen, JAR, NO_FUEL, readFuel, roomFor, SPECK, SPECKS, SPRING, topUp, type Fuel } from "./dust";
import { owed, tally } from "./goals";
import { fanOwed, fanSum, type FanNow } from "./fan";
import { addSeed, BERRY, calling, covers, DAISY, FOXED, give, given, HANAMI, IRIS, LAVENDER, LEMONADE, LILY, NO_GARDEN, ORANGES, out, rained, readGarden, seedFrom, settle as grow, splash, SPLASH_DUST, sunny, tend, WHITTLE, type Bed, type Garden, type Haul, type Tend, handed, partWith } from "./garden";
import { around, isHabit, mark, NO_HABITS, NO_TALLY, readHabits, type HabitId, type Habits, type Tally } from "./habits";
import { NO_PICK, priceOf, readPicked, type Picked } from "./shop";
import { homeDay } from "./zone";
import { away, finish, haul, LETTER_DUST, LENGTHS, MOST_TALES, PACKS, PATCH_AFTER, PLACES, readBeen, readCards, readTales, readTrip, route, settle, stopAt, type Crew, type Hours, type Stop, type Tale2, type Trip } from "./trips";

/**
 * What somebody's carrying, and every way to get more. Pure sums: no clock, dice or database of its own, so the server
 * runs it for real, the practice copy runs it in the browser, and the tests run it every which way.
 *
 * Nothing here can be bought with money, and it should stay that way.
 */
export type Bag = {
  dust: number;
  eggs: number;
  got: string[];
  critters: Record<string, number>;
  day: string;
  streak: number;
  longest: number;
  tracked: string;
  /** LIVEs already claimed for, newest last. */
  lives: string[];
  /** The last egg drop they caught. */
  drop: string;
  /** Moon Points already turned into dust. -1 until the first time. */
  turned: number;
  /** The highest goal on the Moon Standings that's been collected. goals.ts has the rest. */
  goal: number;
  /** Hatches since the last rare one. Only ordinary eggs count, and only they clear it. */
  dry: number;
  /** Moon Eggs in the nest, and how many have ever been melted down and hatched. See moonegg.ts. */
  moons: number;
  melted: number;
  mooned: number;
  run: number;
  trail: number;
  /** Most moons in one Moon Hop. */
  hop: number;
  /** The highest he's been in Firefly Jars, in metres. */
  jars: number;
  /** Star Maps solved, the last day one was, and how many days in a row. */
  maps: number;
  mapDay: string;
  mapRun: number;
  /** Dust from the arcade today. */
  played: { day: string; dust: number };
  /** Where Georgie is, if he's out, and how many times he's been. */
  trip: Trip | null;
  trips: number;
  /** Postcards he's brought back, and who was with him. */
  cards: Record<string, string>;
  /** The last day he dropped in on somebody. */
  visited: string;
  /** Days Georgie's spent with each critter, and who he's played with today. */
  bond: Record<string, number>;
  mates: { day: string; who: string[] };
  /** Everything Georgie's learned, and where he's put it. */
  xp: number;
  skills: Skills;
  /** What each critter's picked up, riding along and playing. */
  kin: Record<string, number>;
  /** What they've called their critters, by which one it is. Anybody who comes by can see it. */
  named: Record<string, string>;
  /** How far he's got with each place's story, a part at a time, and the stories he came home with. */
  been: Record<string, number>;
  /** What he's found for building with, and how built up his packs and keepsakes are. */
  finds: Partial<Record<Find, number>>;
  gear: Record<string, number>;
  tales: Tale2[];
  /** What he's making for the board right now, and everything he's made. */
  making: Making | null;
  made: Made[];
  /** What he's running on, and the specks he's caught today. */
  fuel: Fuel;
  specks: { day: string; n: number };
  /** What's growing. */
  garden: Garden;
  /** What he's picked up from whoever he lives with. */
  habits: Habits;
  /** What they took home from the Store's window, and what day that was. */
  picked: Picked;
};
export const START_BAG: Bag = { dust: 25, eggs: 1, got: [], critters: {}, day: "", streak: 0, longest: 0, tracked: "", lives: [], drop: "", turned: -1, goal: 0, dry: 0, moons: 0, melted: 0, mooned: 0, run: 0, trail: 0, hop: 0, jars: 0, maps: 0, mapDay: "", mapRun: 0, played: { day: "", dust: 0 }, trip: null, trips: 0, cards: {}, visited: "", bond: {}, mates: { day: "", who: [] }, xp: 0, skills: NO_SKILLS, kin: {}, named: {}, been: {}, finds: {}, gear: {}, tales: [], making: null, made: [], fuel: NO_FUEL, specks: { day: "", n: 0 }, garden: NO_GARDEN, habits: NO_HABITS, picked: NO_PICK };
export const EGG_PRICE = 40;
/** Dust a day from the arcade, every game put together. Brent wanted an odd number. */
export const ARCADE_DAILY = 87;
export const LIVE_DUST = 10;
/** No more than this many hatches without something rare. */
export const PITY = 12;
/** Dust for dropping in on somebody, once a day. */
export const VISIT_DUST = 6;
/** A little dust for playing with a critter, for the first few each day. */
export const PLAY_DUST = 2;
export const PLAYS = 5;
/** Days together before they're friends, and before they can't be separated. */
export const FRIENDS = 3;
export const BEST = 7;
export const DAILY = (streak: number) => 10 + 2 * Math.min(streak, 10);

export type Facts = { points: number; lives: number; /** LIVEs they were counted in lately. */ sessions: string[]; drop: string | null; owner: boolean; /** Anything that's fixed for this person. Decides whose tracks are in the yard. */ seed: string; /** What their Georgie's got on, as shop ids. */ worn?: string[]; /** Where they are in Brent's Fan Club. Left out while it's switched off. */ fan?: FanNow };
/** Games with a score. The Star Map is its own thing: one a day, the same for everybody. */
export const ARCADE = ["run", "trail", "hop", "jars"] as const;
export type Arcade = (typeof ARCADE)[number];
export type Act =
  | { do: "daily" }
  | { do: "track"; way: Way }
  | { do: "live" }
  | { do: "drop" }
  | { do: "points" }
  /** Every goal on the standings they've passed since last time. */
  | { do: "goal" }
  /** Every Fan Club level they've reached and haven't been paid for. */
  | { do: "fan" }
  | { do: "egg" }
  | { do: "hatch" }
  /** Five eggs into a Moon Egg, and hatching one. `n` is how many they'd done before this, so the same press sent twice only counts once. */
  | { do: "melt"; n: number }
  | { do: "moon"; n: number }
  | { do: "buy"; item: string }
  | { do: "game"; game: Arcade; score: number }
  | { do: "map"; day: string }
  /** Off he goes, and back he comes. */
  | { do: "trip"; to: string; pal: string; h: Hours; pack: string; /** Whose keepsake goes in his pocket. */ charm?: string }
  /** Building up a pack or a keepsake: "pack:ranger", "keep:peaks". */
  | { do: "build"; id: string }
  /** Something shiny for one of his critters, out of what he's found. */
  | { do: "treat"; critter: string; find: Find }
  /** Telling him which way to go, or leaving it to him. */
  | { do: "way"; i: number; pick: 0 | 1 }
  | { do: "learn"; skill: Skill }
  | { do: "home" }
  | { do: "recall" }
  /** An afternoon in the playground with one of them. */
  | { do: "play"; critter: string }
  /** Giving one of them a name of its own. An empty one goes back to what it is. */
  | { do: "name"; critter: string; name: string }
  /** Something for the board. `of` is who it's of, when it's a portrait. */
  | { do: "make"; k: string; of: string }
  | { do: "made" }
  | { do: "toss"; id: number }
  /** Moon Dust over his antenna: their own, Tyrone's jar, or a speck he caught himself. */
  | { do: "pour"; n: number }
  | { do: "jar" }
  | { do: "speck" }
  /** Anything in the garden. garden.ts has the rules. */
  | { do: "garden"; act: Tend }
  /** A day goes by in the garden. Only ever for Brent, so he can see how everything turns out. */
  | { do: "skip" }
  /** Both halves of something between two friends. Only ever done by the server. */
  | { do: "splash"; who: string }
  | { do: "rained"; by: string }
  | { do: "give"; k: string }
  /** A seed or a piece of fruit out of your pocket, and into a friend's. Only the server ever does these. */
  | { do: "part" | "gift"; what: "seed" | "fruit"; k: string }
  | { do: "given"; k: string; from: string; /** It's the same flower, coming back. */ back?: boolean }
  /** They've turned up, at whatever time it is where they are. `tally` is filled in by the server: what they've been up to. */
  | { do: "around"; hour: number; tally?: Tally }
  /** They've been told about a habit, or they'd rather he didn't (or did). */
  | { do: "habit"; id: HabitId; off?: boolean }
  /** Only ever done by the server, once the visit itself is written down. */
  | { do: "visit" };
export type Gave = { /** Everything at once out of the garden. */ haul?: Haul; /** Which goals on the standings that was for. */ goals?: number[]; /** Which Fan Club levels. The server writes these down in the same breath as the dust. */ fans?: number[]; /** Something he's picked up from them. */ habit?: HabitId; /** What came out of the garden: a seed, a flower for the basket, what was picked and how many, and the moon tree's sapling turning up. */ seed?: string; bloom?: string; fruit?: string; picked?: number; moon?: boolean; /** Hours of going he got from something he ate. */ fed?: number; /** A black dahlia covered for the day that was missed. */ saved?: boolean; /** How much Moon Dust went on him, and whether that woke him up. */ poured?: number; woke?: boolean; dust?: number; eggs?: number; /** A Moon Egg, or who came out of one. */ lunar?: boolean; critter?: string; fresh?: boolean; item?: string; line?: string; best?: boolean; caught?: boolean; card?: string; to?: string; pal?: string; opened?: string; /** What he learned, what his friend did, and what grew. */ xp?: number; kin?: number; grew?: number; patch?: string; stops?: Stop[]; stop?: Stop; /** Which part of the letter's story this trip got to: 1, 2 or 3, and how many parts it told. */ part?: number; parts?: number; /** What he found to build with. */ find?: Find; finds?: number; /** What got built up, and how far. */ built?: string; level?: number; /** A chapter he's just finished, and what came with it. */ chapter?: number; prize?: string; /** What he's just finished making. */ made?: Made };
export type Played = { ok: true; bag: Bag; gave: Gave } | { ok: false; error: "already" | "nothing" | "dust" | "eggs" | "locked" };

/** Days turn over where Brent is. */
export const dayOf = homeDay;
const before = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const int = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.trunc(v))) : 0);
export function readBag(v: unknown): Bag {
  const b = (v && typeof v === "object" ? v : {}) as Partial<Bag>;
  const words = (x: unknown, most: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string").slice(-most) : []);
  return {
    dust: b.dust === undefined ? START_BAG.dust : int(b.dust), eggs: b.eggs === undefined ? START_BAG.eggs : int(b.eggs, 9999), got: words(b.got, 600).filter((i) => item(i)),
    critters: Object.fromEntries(CRITTERS.flatMap((x) => (int(b.critters?.[x.id]) ? [[x.id, int(b.critters?.[x.id])]] : []))),
    day: String(b.day ?? ""), streak: int(b.streak), longest: int(b.longest), tracked: String(b.tracked ?? ""), lives: words(b.lives, 60), drop: String(b.drop ?? ""),
    turned: typeof b.turned === "number" ? Math.max(-1, Math.trunc(b.turned)) : -1, goal: int(b.goal), dry: int(b.dry), moons: int(b.moons, 9999), melted: int(b.melted), mooned: int(b.mooned), run: int(b.run), trail: int(b.trail), hop: int(b.hop), jars: int(b.jars), maps: int(b.maps), mapDay: String(b.mapDay ?? ""), mapRun: int(b.mapRun), played: { day: String(b.played?.day ?? ""), dust: int(b.played?.dust) },
    trip: readTrip(b.trip), trips: int(b.trips), cards: readCards(b.cards), visited: String(b.visited ?? ""), bond: Object.fromEntries(CRITTERS.flatMap((x) => (int(b.bond?.[x.id]) ? [[x.id, int(b.bond?.[x.id])]] : []))), mates: { day: String(b.mates?.day ?? ""), who: words(b.mates?.who, 60) },
    xp: int(b.xp), skills: readSkills(b.skills), kin: readKin(b.kin), named: readNamed(b.named), been: readBeen(b.been), finds: readFinds(b.finds), gear: readGear(b.gear, (id) => id in PACKS), tales: readTales(b.tales), making: readMaking(b.making), made: readMade(b.made), fuel: readFuel(b.fuel), specks: { day: String(b.specks?.day ?? ""), n: int(b.specks?.n, SPECKS + LILY) }, garden: readGarden(b.garden), habits: readHabits(b.habits), picked: readPicked(b.picked),
  };
}
export const statsOf = (b: Bag, f: { points: number; lives: number; owner: boolean }): Stats => ({ points: f.points, lives: f.lives, owner: f.owner, streak: b.longest, critters: Object.keys(b.critters), run: b.run, trail: b.trail, hop: b.hop, jars: b.jars, maps: b.maps, got: b.got, patches: patchesOf(b), letters: ROAD.filter((p) => told(b.been, p)), chapters: legsDone(b.been), gear: b.gear, trips: b.trips, grown: Object.keys(b.garden.book) });
/** The places he's been to often enough to wear their patch. */
export const patchesOf = (b: Pick<Bag, "been">) => PLACES.filter((p) => (b.been[p.id] ?? 0) >= PATCH_AFTER).map((p) => p.id);
/** Whoever's going, as the trip sees them. */
export const crewOf = (b: Bag, pal: string, pack: string, to: string, charm = "", suit = 0): Crew => ({ pal, kin: kinOf(b.kin[pal] ?? 0).level, pack, skills: b.skills, to, packAt: gearLevel(b.gear, `pack:${pack}`), charm, charmAt: gearLevel(b.gear, `keep:${charm}`), suit, been: b.been, ...(b.trips === 0 && { first: true }) });
/** The keepsakes he's been given, which is one for every letter that's been delivered. */
export const keepsOf = (b: Pick<Bag, "been">) => ROAD.filter((p) => (b.been[p] ?? 0) >= STORY);
/** How long he'd be gone if he left this minute. He's a bit quicker with plenty of dust in him, and with a tulip out. */
export const goneFor = (b: Bag, h: Hours, c: Crew, now: number) => Math.round(away(h, c) * (glowOf(b.fuel, now) >= BRIGHT ? 1 - SPRING : 1) * (out(b.garden, "tulip", now) ? 0.9 : 1));
/** The crew of the trip he's on. */
export const crewOut = (b: Bag, t: Trip): Crew => crewOf(b, t.pal, t.pack, t.to, t.charm, t.suit);

/** A steady number from words, the way Tyrone does it (FNV-1a). */
export function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}
/** Whose tracks are in the yard today. Legendary ones only come from Moon Eggs. */
export function tracksFor(seed: string, day: string) {
  const list = CRITTERS.filter((x) => x.rarity !== "legendary");
  let n = hash(`tracks:${seed}:${day}`) % list.reduce((t, x) => t + x.weight, 0);
  return list.find((x) => (n -= x.weight) < 0)!;
}
/** Who's in an ordinary egg. Never a legendary, and the twelfth without a rare one is always rare. */
export function fromEgg(roll: number, dry: number) {
  const list = CRITTERS.filter((x) => x.weight > 0 && (dry < PITY - 1 || x.rarity === "rare"));
  let n = Math.min(0.999999, Math.max(0, roll)) * list.reduce((t, x) => t + x.weight, 0);
  return list.find((x) => (n -= x.weight) < 0)!;
}
/** One of each. Another of the same is worth Moon Dust instead, and it's never counted as a second one: the dust is what became of it. */
const keep = (b: Bag, id: string): { bag: Bag; gave: Gave } => {
  const x = critter(id)!;
  const fresh = !b.critters[id];
  return { bag: { ...b, critters: { ...b.critters, [id]: b.critters[id] || 1 }, dust: b.dust + (fresh ? 0 : x.dust) }, gave: { critter: id, fresh, ...(fresh ? {} : { dust: x.dust }) } };
};
export const GAME_DUST = { run: (score: number) => Math.min(25, Math.floor(score / 16)), trail: (score: number) => Math.min(25, score * 2), hop: (score: number) => Math.min(25, score), jars: (score: number) => Math.min(25, Math.floor(score / 6)) };
/** Solving the day's Star Map: a little more for every day in a row. */
export const MAP_DUST = (run: number) => 15 + Math.min(run, 10) * 2;
/** Moon Run tops out at 26 metres a second. Stars in a row and close calls can more than double that. */
export const RUN_TOP = 62;
/** The quickest Firefly Jars can go up, in metres a second. scene/jars-rules.js holds him to it. */
export const JARS_TOP = 6;
/** The quickest a score can honestly be reached, in milliseconds. */
export const GAME_TIME = { run: (score: number) => (score / RUN_TOP) * 1000, trail: (score: number) => (score * (score + 1) * 260) / 2, hop: (score: number) => score * 260, jars: (score: number) => (score / JARS_TOP) * 1000 };

export function play(b: Bag, a: Act, f: Facts, now: number, roll: number): Played {
  const day = dayOf(now);
  const no = (error: Extract<Played, { ok: false }>["error"]): Played => ({ ok: false, error });
  const yes = (bag: Partial<Bag>, gave: Gave): Played => ({ ok: true, bag: { ...b, ...bag }, gave });
  switch (a.do) {
    case "daily": {
      if (b.day === day) return no("already");
      const saved = holds(b, now);
      const streak = b.day === before(day) || saved ? b.streak + 1 : 1;
      const eggs = streak % 7 === 0 ? 1 : 0;
      const dust = claimFor(b, now);
      return yes({ ...(saved ? { garden: { ...b.garden, saved: day } } : {}), day, streak, longest: Math.max(b.longest, streak), dust: b.dust + dust, eggs: b.eggs + eggs, xp: b.xp + LEARN.daily }, { dust, ...(saved ? { saved: true } : {}), ...(eggs ? { eggs } : {}) });
    }
    case "goal": {
      const list = owed(Math.floor(f.points), b.goal);
      if (!list.length) return no("nothing");
      const { dust, eggs } = tally(list);
      return yes({ goal: list[list.length - 1].at, dust: b.dust + dust, eggs: b.eggs + eggs }, { goals: list.map((g) => g.at), dust, ...(eggs ? { eggs } : {}) });
    }
    case "fan": {
      const levels = fanOwed(f.fan);
      if (!levels.length) return no("nothing");
      // Dust and nothing else. Eggs are luck, and this is the one reward here that follows what somebody's spent.
      const dust = fanSum(levels, f.fan!.per);
      return yes({ dust: b.dust + dust }, { fans: levels, dust });
    }
    case "track": {
      if (b.tracked === day) return no("already");
      const x = tracksFor(f.seed, day);
      if (a.way !== x.way) return yes({ tracked: day, dust: b.dust + 4 }, { caught: false, dust: 4, line: x.miss });
      const k = keep({ ...b, tracked: day }, x.id);
      return { ok: true, bag: k.bag, gave: { ...k.gave, caught: true, line: x.line } };
    }
    case "live": {
      const mine = f.sessions.filter((s) => !b.lives.includes(s));
      if (!mine.length) return no("nothing");
      return yes({ lives: [...b.lives, ...mine].slice(-60), eggs: b.eggs + mine.length, dust: b.dust + liveDust(b, now) * mine.length }, { eggs: mine.length, dust: liveDust(b, now) * mine.length });
    }
    case "drop":
      if (!f.drop || b.drop === f.drop) return no("nothing");
      return yes({ drop: f.drop, eggs: b.eggs + 1 }, { eggs: 1 });
    case "points": {
      const whole = Math.floor(f.points);
      // Old hands arrive with thousands. The first time is a welcome, not a windfall.
      const dust = b.turned < 0 ? Math.min(300, whole) : Math.min(500, whole - b.turned);
      if (dust <= 0) return no("nothing");
      return yes({ turned: b.turned < 0 ? whole : b.turned + dust, dust: b.dust + dust }, { dust });
    }
    case "egg":
      return b.dust < EGG_PRICE ? no("dust") : yes({ dust: b.dust - EGG_PRICE, eggs: b.eggs + 1 }, { eggs: 1 });
    case "hatch": {
      if (b.eggs < 1) return no("eggs");
      let x = fromEgg(roll, b.dry);
      // With a magnolia out, an egg gets a second go at being somebody new.
      if (b.critters[x.id] && out(b.garden, "magnolia", now)) { const y = fromEgg((roll * 7919) % 1, b.dry); if (!b.critters[y.id]) x = y; }
      const k = keep({ ...b, eggs: b.eggs - 1, dry: x.rarity === "rare" ? 0 : b.dry + 1 }, x.id);
      return { ok: true, bag: k.bag, gave: { ...k.gave, line: x.line } };
    }
    case "melt": {
      if (a.n !== b.melted) return no("already");
      if (b.eggs < MELT) return no("eggs");
      // Once there's nobody left for it to be, five eggs are worth more than what would come out.
      if (unmet(b.critters).length <= b.moons) return no("nothing");
      return yes({ eggs: b.eggs - MELT, moons: b.moons + 1, melted: b.melted + 1 }, { lunar: true });
    }
    case "moon": {
      if (a.n !== b.mooned) return no("already");
      if (b.moons < 1) return no("eggs");
      const x = fromMoon(roll, b.critters);
      const k = keep({ ...b, moons: b.moons - 1, mooned: b.mooned + 1 }, x.id);
      return { ok: true, bag: k.bag, gave: { ...k.gave, lunar: true, line: x.line } };
    }
    case "buy": {
      const g = item(a.item);
      if (!g || g.need.dust === undefined) return no("locked");
      const s = statsOf(b, f);
      if (owns(a.item, s)) return no("already");
      const price = priceOf(g, day, s, b.picked)!;
      if (b.dust < price) return no("dust");
      // One from the window a day. The next one's tomorrow, or anybody could buy the whole Store at the day's price.
      return yes({ dust: b.dust - price, got: [...b.got, g.id], ...(price < g.need.dust && { picked: { day, id: g.id } }) }, { item: g.id });
    }
    case "game": {
      const score = int(a.score, a.game === "run" ? 100_000 : a.game === "hop" || a.game === "jars" ? 9999 : 99);
      const spent = b.played.day === day ? b.played.dust : 0;
      const dust = Math.max(0, Math.min(arcadeMost(b, now) - spent, GAME_DUST[a.game](score)));
      return yes({ [a.game]: Math.max(b[a.game], score), dust: b.dust + dust, played: { day, dust: spent + dust } }, { dust, best: score > b[a.game] });
    }
    case "map": {
      if (b.mapDay === a.day) return no("already");
      const run = b.mapDay === before(a.day) ? b.mapRun + 1 : 1;
      const dust = MAP_DUST(run);
      return yes({ xp: b.xp + LEARN.map, mapDay: a.day, mapRun: run, maps: b.maps + 1, dust: b.dust + dust, eggs: b.eggs + (run % 7 === 0 ? 1 : 0) }, { dust, ...(run % 7 === 0 ? { eggs: 1 } : {}) });
    }
    case "trip": {
      if (b.trip) return no("already");
      const charm = a.charm ?? "";
      if (charm && (!(charm in CHARMS) || (!f.owner && !keepsOf(b).includes(charm)))) return no("locked");
      const suit = suited(a.to, f.worn ?? []).length;
      if (!openTo(a.to, b.been, f.owner) || !LENGTHS.some((l) => l.h === a.h) || (a.pal && !b.critters[a.pal]) || !(a.pack in PACKS) || !owns(`pack:${a.pack}`, statsOf(b, f))) return no("locked");
      return yes({ trip: { to: a.to, pal: a.pal, at: now, back: now + goneFor(b, a.h, crewOf(b, a.pal, a.pack, a.to, charm, suit), now), h: a.h, pack: a.pack, charm, suit, stops: route(a.to, a.h, roll) } }, { to: a.to });
    }
    case "way": {
      const t = b.trip;
      const s = t?.stops[a.i];
      if (!t || !s || t.back <= now || stopAt(t, a.i) > now) return no("nothing");
      if (s.pick !== undefined) return no("already");
      const stop = settle(s, a.pick === 1 ? 1 : 0, crewOut(b, t), roll);
      return yes({ trip: { ...t, stops: t.stops.map((x, i) => (i === a.i ? stop : x)) } }, { stop });
    }
    case "learn":
      if (!(a.skill in b.skills) || b.skills[a.skill] >= TOP_SKILL) return no("already");
      return spare(b.xp, b.skills) ? yes({ skills: { ...b.skills, [a.skill]: b.skills[a.skill] + 1 } }, {}) : no("nothing");
    case "home": {
      if (!b.trip || b.trip.back > now) return no("nothing");
      const { to, pal, h } = b.trip;
      const crew = crewOut(b, b.trip);
      const stops = finish(b.trip, crew, roll);
      const got = haul({ ...b.trip, stops }, b.cards, crew, roll);
      // What's out in the garden comes along, in a way.
      if (out(b.garden, "dahlia", now)) got.finds += 1;
      if (out(b.garden, "lantern", now)) got.kin = Math.round(got.kin * 1.5);
      // Three parts tell a place's story, and an overnight trip gets through two of them. Handing the letter over is worth something by itself.
      const was = b.been[to] ?? 0;
      const parts = was >= STORY ? 1 : Math.min(partsIn(h), STORY - was);
      const been = { ...b.been, [to]: was + parts };
      const part = was < STORY ? was + parts : 0;
      const leg = legOf(to);
      const chapter = part === STORY && legDone(leg, been) ? leg.n : 0;
      const won = chapter ? legPrize(chapter) : { eggs: 0, dust: 0, finds: 0 };
      const thanks = (part === STORY ? LETTER_DUST : 0) + won.dust + (out(b.garden, "orange", now) ? ORANGES : 0);
      const eggs = (got.egg ? 1 : 0) + won.eggs;
      const seed = seedFrom(leg.n, chapter > 0, (roll * 733) % 1);
      const next = ROAD[ROAD.indexOf(to) + 1];
      const opened = part === STORY && next && !openTo(next, b.been) ? next : undefined;
      const patched = was < PATCH_AFTER && been[to] >= PATCH_AFTER;
      const finds = { ...b.finds, [got.find]: (b.finds[got.find] ?? 0) + got.finds + won.finds };
      const kin = pal ? { ...b.kin, [pal]: (b.kin[pal] ?? 0) + got.kin } : b.kin;
      const grew = pal && kinOf(kin[pal]).level > crew.kin ? kinOf(kin[pal]).level : 0;
      return yes({ trip: null, trips: b.trips + 1, dust: b.dust + got.dust + thanks, eggs: b.eggs + eggs, finds, cards: got.card ? { ...b.cards, [got.card.id]: pal } : b.cards, xp: b.xp + got.learned, kin, been, tales: [...b.tales, { to, pal, at: b.trip.at, stops }].slice(-MOST_TALES), ...(seed ? { garden: addSeed(b.garden, seed) } : {}) },
        { to, pal, stops, ...(part ? { part, parts } : {}), ...(chapter ? { chapter, prize: leg.prize } : {}), find: got.find, finds: got.finds + won.finds, dust: got.dust + thanks, xp: got.learned, ...(pal ? { kin: got.kin } : {}), ...(grew ? { grew } : {}), ...(patched ? { patch: to } : {}), ...(eggs ? { eggs } : {}), ...(got.card ? { card: got.card.id } : {}), ...(opened ? { opened } : {}), ...(seed ? { seed } : {}) });
    }
    case "build": {
      const [kind, id] = String(a.id).split(":");
      const at = gearLevel(b.gear, a.id);
      const mine = kind === "pack" ? id in PACKS && owns(a.id, statsOf(b, f)) : kind === "keep" && id in CHARMS && (f.owner || keepsOf(b).includes(id));
      if (!mine) return no("locked");
      if (at >= TOP_GEAR) return no("already");
      if (!mayBuild(at, b.dust, b.finds)) return no("dust");
      const c = COST[at + 1];
      const finds = { ...b.finds };
      for (const [k, n] of Object.entries(c.finds)) finds[k as Find] = (finds[k as Find] ?? 0) - n;
      return yes({ dust: b.dust - c.dust, finds, gear: { ...b.gear, [a.id]: at + 1 } }, { built: a.id, level: at + 1 });
    }
    case "treat": {
      const have = b.finds[a.find] ?? 0;
      if (!critter(a.critter) || !b.critters[a.critter] || !(a.find in TREAT)) return no("locked");
      const was = kinOf(b.kin[a.critter] ?? 0);
      if (was.level >= TOP_KIN) return no("already");
      if (have < TREAT_TAKES) return no("dust");
      const kin = (b.kin[a.critter] ?? 0) + TREAT[a.find];
      const level = kinOf(kin).level;
      return yes({ finds: { ...b.finds, [a.find]: have - TREAT_TAKES }, kin: { ...b.kin, [a.critter]: kin } }, { critter: a.critter, kin: TREAT[a.find], ...(level > was.level && { grew: level }) });
    }
    case "recall":
      return b.trip ? yes({ trip: null }, {}) : no("nothing");
    case "make": {
      const c = craft(a.k);
      if (!c || (a.k === "portrait" && !b.critters[a.of] && !f.owner) || (a.k === "map" && !Object.keys(b.been).length)) return no("locked");
      if (b.making) return no("already");
      if (b.dust < c.dust) return no("dust");
      const e = a.k === "portrait" ? (critter(a.of)?.id ?? "") : a.k === "map" ? Object.keys(b.been).join(",") : "";
      return yes({ dust: b.dust - c.dust, making: { k: c.id, at: now, back: now + Math.round(c.mins * 60_000 * (out(b.garden, "maple", now) ? 1 - WHITTLE : 1)), seed: Math.floor(roll * 1e9) + 1, e } }, {});
    }
    case "made": {
      const m = b.making;
      if (!m || m.back > now) return no("nothing");
      const made: Made = { id: Math.max(0, ...b.made.map((x) => x.id)) + 1, k: m.k, seed: m.seed, at: m.back, e: m.e };
      return yes({ making: null, made: [...b.made, made].slice(-MOST_MADE), xp: b.xp + LEARN_CRAFT }, { made, xp: LEARN_CRAFT });
    }
    case "toss":
      return b.made.some((m) => m.id === a.id) ? yes({ made: b.made.filter((m) => m.id !== a.id) }, {}) : no("nothing");
    case "play": {
      if (!b.critters[a.critter] && !f.owner) return no("locked");
      const who = b.mates.day === day ? b.mates.who : [];
      if (!critter(a.critter) || who.includes(a.critter)) return no("already");
      const dust = who.length < PLAYS ? PLAY_DUST + (out(b.garden, "bramble", now) ? BERRY : 0) : 0;
      return yes({ bond: { ...b.bond, [a.critter]: (b.bond[a.critter] ?? 0) + 1 }, mates: { day, who: [...who, a.critter] }, dust: b.dust + dust, ...(who.length < PLAYS && { xp: b.xp + LEARN.play, kin: { ...b.kin, [a.critter]: (b.kin[a.critter] ?? 0) + KIN.play } }) }, { dust, critter: a.critter });
    }
    case "name": {
      if (!critter(a.critter) || (!b.critters[a.critter] && !f.owner)) return no("locked");
      const name = readGiven(a.name);
      if (!name && a.name.trim()) return no("nothing");
      const { [a.critter]: _, ...rest } = b.named;
      return yes({ named: name ? { ...rest, [a.critter]: name } : rest }, { critter: a.critter });
    }
    case "pour": {
      const n = Math.min(int(a.n, 99), roomFor(b.fuel, now), b.dust);
      if (n < 1) return no(b.dust < 1 ? "dust" : "already");
      return yes({ dust: b.dust - n, fuel: topUp(b.fuel, now, n * (GRAIN + (out(b.garden, "lavender", now) ? LAVENDER : 0))) }, { poured: n, woke: glowOf(b.fuel, now) <= 0 });
    }
    case "jar":
      return jarOpen(b.fuel, b.dust, now) ? yes({ fuel: topUp(b.fuel, now, JAR) }, { poured: JAR / GRAIN, woke: true }) : no("locked");
    case "speck": {
      const had = b.specks.day === day ? b.specks.n : 0;
      if (had >= SPECKS + (out(b.garden, "lily", now) ? LILY : 0)) return no("nothing");
      // Full to the brim, he hands it over instead.
      const full = roomFor(b.fuel, now) < 1;
      return yes({ specks: { day, n: had + 1 }, ...(full ? { dust: b.dust + 1 } : { fuel: topUp(b.fuel, now, SPECK) }) }, full ? { dust: 1 } : { woke: glowOf(b.fuel, now) <= 0 });
    }
    case "garden": {
      // He won't eat when he's full.
      if (a.act.do === "eat" && roomFor(b.fuel, now) < 1) return no("nothing");
      const r = tend(b.garden, a.act, f.owner ? Infinity : b.dust, now, day, roll, f.owner);
      if (typeof r === "string") return no(r);
      const { garden, dust, eggs, xp, seed, bloom, got, fruit, picked, fed, haul } = r;
      const moon = garden.moon && !b.garden.moon;
      return yes({ garden, ...(a.act.do === "water" ? { habits: mark(b.habits, "water", day) } : {}), dust: b.dust + (f.owner ? Math.max(0, dust) : dust), ...(eggs ? { eggs: b.eggs + eggs } : {}), ...(xp ? { xp: b.xp + xp } : {}), ...(fed ? { fuel: topUp(b.fuel, now, fed) } : {}) }, { ...(got !== undefined ? { dust: got } : {}), ...(fruit ? { fruit } : {}), ...(picked ? { picked } : {}), ...(fed ? { fed, woke: glowOf(b.fuel, now) <= 0 } : {}), ...(moon ? { moon } : {}), ...(eggs ? { eggs } : {}), ...(xp ? { xp } : {}), ...(seed ? { seed } : {}), ...(bloom ? { bloom } : {}), ...(haul ? { haul } : {}) });
    }
    case "skip": {
      if (!f.owner || !b.garden.own) return no("locked");
      const g = grow(b.garden, now, day);
      const back = 24 * 3600_000;
      const aged = (x: Bed | null) => x && { ...x, t: now - back, wet: Math.max(x.wet, now + 1), got: "", ...(x.c ? { c: "" } : {}) };
      return yes({ garden: grow({ ...g, took: { day: "", n: 0 }, ate: { day: "", n: 0 }, beds: g.beds.map(aged), trees: g.trees.map(aged) }, now, day) }, {});
    }
    case "around": {
      const r = around(b.habits, a.tally ?? NO_TALLY, int(a.hour, 23), day);
      return r.habits === b.habits ? no("already") : yes({ habits: r.habits }, r.fresh ? { habit: r.fresh } : {});
    }
    case "habit": {
      const had = isHabit(a.id) ? b.habits.has[a.id] : undefined;
      if (!had) return no("locked");
      const { off: _, ...rest } = had;
      return yes({ habits: { ...b.habits, has: { ...b.habits.has, [a.id]: { ...rest, seen: 1, ...((a.off ?? Boolean(had.off)) ? { off: 1 as const } : {}) } } } }, {});
    }
    case "splash": {
      const g = splash(b.garden, a.who, day);
      return typeof g === "string" ? no(g) : yes({ garden: g, dust: b.dust + splashDust(b, now) }, { dust: splashDust(b, now) });
    }
    case "rained": {
      const g = rained(b.garden, a.by, now, day);
      const left = sunny(b.garden, a.by, now, day);
      return typeof g === "string" ? no(g) : yes({ garden: g, dust: b.dust + left }, left ? { dust: left } : {});
    }
    case "give": {
      const r = give(b.garden, a.k, day, now);
      return typeof r === "string" ? no(r) : yes({ garden: r.garden, dust: b.dust + r.dust }, { bloom: a.k, ...(r.dust ? { dust: r.dust } : {}) });
    }
    case "part":
    case "gift": {
      const g = a.do === "part" ? partWith(b.garden, a.what, a.k) : handed(b.garden, a.what, a.k);
      return typeof g === "string" ? no(g) : yes({ garden: g }, {});
    }
    case "given": {
      if (a.back) return yes({ garden: { ...b.garden, cut: { ...b.garden.cut, [a.k]: (b.garden.cut[a.k] ?? 0) + 1 } } }, {});
      const r = given(b.garden, a.k, a.from, day);
      return yes({ garden: r.garden, dust: b.dust + r.dust }, { bloom: a.k, ...(r.dust ? { dust: r.dust } : {}) });
    }
    case "visit": {
      if (b.visited === day) return no("already");
      const dust = VISIT_DUST + Math.floor(b.skills.kindness / 2) + (out(b.garden, "iris", now) ? IRIS : 0);
      return yes({ visited: day, dust: b.dust + dust, xp: b.xp + LEARN.visit }, { dust });
    }
  }
}
/** What's waiting to be picked up, for the dots on the app icons. */
export function waiting(b: Bag, f: Pick<Facts, "points" | "sessions" | "drop" | "fan">, now: number) {
  const day = dayOf(now);
  const points = Math.floor(f.points);
  return { fan: fanOwed(f.fan).length, goals: owed(points, b.goal).length, daily: b.day !== day, tracks: b.tracked !== day, live: f.sessions.filter((s) => !b.lives.includes(s)).length, drop: Boolean(f.drop && b.drop !== f.drop), points: b.turned < 0 ? Math.min(300, points) : Math.max(0, Math.min(500, points - b.turned)), eggs: b.eggs, moons: b.moons, home: Boolean(b.trip && b.trip.back <= now), made: Boolean(b.making && b.making.back <= now), garden: calling(b.garden, now, day) };
}
/** What the next daily claim pays: more every day in a row, and more again with a daisy out. */
export const claimFor = (b: Pick<Bag, "day" | "streak" | "garden">, now: number) => DAILY(b.day === before(dayOf(now)) || holds(b, now) ? b.streak + 1 : 1) + (out(b.garden, "daisy", now) ? DAISY : 0);
/** How many specks come down today. */
export const specksFor = (b: Pick<Bag, "garden">, now: number) => SPECKS + (out(b.garden, "lily", now) ? LILY : 0);
/** One day was missed, and there's a black dahlia to cover for it. */
export const holds = (b: Pick<Bag, "day" | "garden">, now: number) => b.day !== "" && b.day === before(before(dayOf(now))) && covers(b.garden, now, dayOf(now));
/** What the trees and the flowers do for what everything else pays. */
export const splashDust = (b: Pick<Bag, "garden">, now: number) => SPLASH_DUST + (out(b.garden, "cherry", now) ? HANAMI : 0);
export const liveDust = (b: Pick<Bag, "garden">, now: number) => LIVE_DUST + (out(b.garden, "lemon", now) ? LEMONADE : 0);
export const arcadeMost = (b: Pick<Bag, "garden">, now: number) => ARCADE_DAILY + (out(b.garden, "foxglove", now) ? FOXED : 0);
