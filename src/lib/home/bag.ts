import { critter, CRITTERS, item, owns, type Rarity, type Stats, type Way } from "./goods";
import { away, FIRST, haul, LENGTHS, openTo, PLACES, readCards, readTrip, type Hours, type Trip } from "./trips";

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
  /** Hatches since the last rare one. */
  dry: number;
  run: number;
  trail: number;
  /** Most moons in one Moon Hop. */
  hop: number;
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
};
export const START_BAG: Bag = { dust: 25, eggs: 1, got: [], critters: {}, day: "", streak: 0, longest: 0, tracked: "", lives: [], drop: "", turned: -1, dry: 0, run: 0, trail: 0, hop: 0, maps: 0, mapDay: "", mapRun: 0, played: { day: "", dust: 0 }, trip: null, trips: 0, cards: {}, visited: "", bond: {}, mates: { day: "", who: [] } };
export const EGG_PRICE = 40;
export const ARCADE_DAILY = 60;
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

export type Facts = { points: number; lives: number; /** LIVEs they were counted in lately. */ sessions: string[]; drop: string | null; owner: boolean; /** Anything that's fixed for this person. Decides whose tracks are in the yard. */ seed: string };
/** Games with a score. The Star Map is its own thing: one a day, the same for everybody. */
export const ARCADE = ["run", "trail", "hop"] as const;
export type Arcade = (typeof ARCADE)[number];
export type Act =
  | { do: "daily" }
  | { do: "track"; way: Way }
  | { do: "live" }
  | { do: "drop" }
  | { do: "points" }
  | { do: "egg" }
  | { do: "hatch" }
  | { do: "buy"; item: string }
  | { do: "game"; game: Arcade; score: number }
  | { do: "map"; day: string }
  /** Off he goes, and back he comes. */
  | { do: "trip"; to: string; pal: string; h: Hours }
  | { do: "home" }
  | { do: "recall" }
  /** An afternoon in the playground with one of them. */
  | { do: "play"; critter: string }
  /** Only ever done by the server, once the visit itself is written down. */
  | { do: "visit" };
export type Gave = { dust?: number; eggs?: number; critter?: string; fresh?: boolean; item?: string; line?: string; best?: boolean; caught?: boolean; card?: string; to?: string; pal?: string; opened?: string };
export type Played = { ok: true; bag: Bag; gave: Gave } | { ok: false; error: "already" | "nothing" | "dust" | "eggs" | "locked" };

/** Days turn over where Brent is. */
export const dayOf = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const before = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const int = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.trunc(v))) : 0);
export function readBag(v: unknown): Bag {
  const b = (v && typeof v === "object" ? v : {}) as Partial<Bag>;
  const words = (x: unknown, most: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string").slice(-most) : []);
  return {
    dust: b.dust === undefined ? START_BAG.dust : int(b.dust), eggs: b.eggs === undefined ? START_BAG.eggs : int(b.eggs, 9999), got: words(b.got, 200).filter((i) => item(i)),
    critters: Object.fromEntries(CRITTERS.flatMap((x) => (int(b.critters?.[x.id]) ? [[x.id, int(b.critters?.[x.id])]] : []))),
    day: String(b.day ?? ""), streak: int(b.streak), longest: int(b.longest), tracked: String(b.tracked ?? ""), lives: words(b.lives, 60), drop: String(b.drop ?? ""),
    turned: typeof b.turned === "number" ? Math.max(-1, Math.trunc(b.turned)) : -1, dry: int(b.dry), run: int(b.run), trail: int(b.trail), hop: int(b.hop), maps: int(b.maps), mapDay: String(b.mapDay ?? ""), mapRun: int(b.mapRun), played: { day: String(b.played?.day ?? ""), dust: int(b.played?.dust) },
    trip: readTrip(b.trip), trips: int(b.trips), cards: readCards(b.cards), visited: String(b.visited ?? ""), bond: Object.fromEntries(CRITTERS.flatMap((x) => (int(b.bond?.[x.id]) ? [[x.id, int(b.bond?.[x.id])]] : []))), mates: { day: String(b.mates?.day ?? ""), who: words(b.mates?.who, 60) },
  };
}
export const statsOf = (b: Bag, f: { points: number; lives: number; owner: boolean }): Stats => ({ points: f.points, lives: f.lives, owner: f.owner, streak: b.longest, critters: Object.keys(b.critters), run: b.run, trail: b.trail, hop: b.hop, maps: b.maps, got: b.got });

/** A steady number from words, the way Tyrone does it (FNV-1a). */
export function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}
/** Whose tracks are in the yard today. Legendary ones only come from eggs. */
export function tracksFor(seed: string, day: string) {
  const list = CRITTERS.filter((x) => x.rarity !== "legendary");
  let n = hash(`tracks:${seed}:${day}`) % list.reduce((t, x) => t + x.weight, 0);
  return list.find((x) => (n -= x.weight) < 0)!;
}
export function fromEgg(roll: number, dry: number) {
  const list = dry >= PITY - 1 ? CRITTERS.filter((x) => x.rarity === "rare" || x.rarity === "legendary") : CRITTERS;
  let n = Math.min(0.999999, Math.max(0, roll)) * list.reduce((t, x) => t + x.weight, 0);
  return list.find((x) => (n -= x.weight) < 0)!;
}
const keep = (b: Bag, id: string): { bag: Bag; gave: Gave } => {
  const x = critter(id)!;
  const fresh = !b.critters[id];
  return { bag: { ...b, critters: { ...b.critters, [id]: (b.critters[id] ?? 0) + 1 }, dust: b.dust + (fresh ? 0 : x.dust) }, gave: { critter: id, fresh, ...(fresh ? {} : { dust: x.dust }) } };
};
export const GAME_DUST = { run: (score: number) => Math.min(25, Math.floor(score / 16)), trail: (score: number) => Math.min(25, score * 2), hop: (score: number) => Math.min(25, score) };
/** Solving the day's Star Map: a little more for every day in a row. */
export const MAP_DUST = (run: number) => 15 + Math.min(run, 10) * 2;
/** Moon Run tops out at 26 metres a second. Stars in a row and close calls can more than double that. */
export const RUN_TOP = 62;
/** The quickest a score can honestly be reached, in milliseconds. */
export const GAME_TIME = { run: (score: number) => (score / RUN_TOP) * 1000, trail: (score: number) => (score * (score + 1) * 260) / 2, hop: (score: number) => score * 260 };

export function play(b: Bag, a: Act, f: Facts, now: number, roll: number): Played {
  const day = dayOf(now);
  const no = (error: Extract<Played, { ok: false }>["error"]): Played => ({ ok: false, error });
  const yes = (bag: Partial<Bag>, gave: Gave): Played => ({ ok: true, bag: { ...b, ...bag }, gave });
  switch (a.do) {
    case "daily": {
      if (b.day === day) return no("already");
      const streak = b.day === before(day) ? b.streak + 1 : 1;
      const eggs = streak % 7 === 0 ? 1 : 0;
      const dust = DAILY(streak);
      return yes({ day, streak, longest: Math.max(b.longest, streak), dust: b.dust + dust, eggs: b.eggs + eggs }, { dust, ...(eggs ? { eggs } : {}) });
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
      return yes({ lives: [...b.lives, ...mine].slice(-60), eggs: b.eggs + mine.length, dust: b.dust + 10 * mine.length }, { eggs: mine.length, dust: 10 * mine.length });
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
      const x = fromEgg(roll, b.dry);
      const big: Rarity[] = ["rare", "legendary"];
      const k = keep({ ...b, eggs: b.eggs - 1, dry: big.includes(x.rarity) ? 0 : b.dry + 1 }, x.id);
      return { ok: true, bag: k.bag, gave: { ...k.gave, line: x.line } };
    }
    case "buy": {
      const g = item(a.item);
      if (!g || g.need.dust === undefined) return no("locked");
      if (owns(a.item, statsOf(b, f))) return no("already");
      if (b.dust < g.need.dust) return no("dust");
      return yes({ dust: b.dust - g.need.dust, got: [...b.got, g.id] }, { item: g.id });
    }
    case "game": {
      const score = int(a.score, a.game === "run" ? 100_000 : a.game === "hop" ? 9999 : 99);
      const spent = b.played.day === day ? b.played.dust : 0;
      const dust = Math.max(0, Math.min(ARCADE_DAILY - spent, GAME_DUST[a.game](score)));
      return yes({ [a.game]: Math.max(b[a.game], score), dust: b.dust + dust, played: { day, dust: spent + dust } }, { dust, best: score > b[a.game] });
    }
    case "map": {
      if (b.mapDay === a.day) return no("already");
      const run = b.mapDay === before(a.day) ? b.mapRun + 1 : 1;
      const dust = MAP_DUST(run);
      return yes({ mapDay: a.day, mapRun: run, maps: b.maps + 1, dust: b.dust + dust, eggs: b.eggs + (run % 7 === 0 ? 1 : 0) }, { dust, ...(run % 7 === 0 ? { eggs: 1 } : {}) });
    }
    case "trip": {
      if (b.trip) return no("already");
      if (!openTo(a.to, b.trips, f.owner) || !LENGTHS.some((l) => l.h === a.h) || (a.pal && !b.critters[a.pal])) return no("locked");
      return yes({ trip: { to: a.to, pal: a.pal, at: now, back: now + away(a.h, a.pal), h: a.h } }, { to: a.to });
    }
    case "home": {
      if (!b.trip || b.trip.back > now) return no("nothing");
      const { to, pal } = b.trip;
      const got = haul(b.trip, b.cards, roll);
      const opened = f.owner ? undefined : PLACES[FIRST + b.trips]?.id;
      return yes({ trip: null, trips: b.trips + 1, dust: b.dust + got.dust, eggs: b.eggs + (got.egg ? 1 : 0), cards: got.card ? { ...b.cards, [got.card.id]: pal } : b.cards },
        { to, pal, dust: got.dust, ...(got.egg ? { eggs: 1 } : {}), ...(got.card ? { card: got.card.id } : {}), ...(opened ? { opened } : {}) });
    }
    case "recall":
      return b.trip ? yes({ trip: null }, {}) : no("nothing");
    case "play": {
      if (!b.critters[a.critter] && !f.owner) return no("locked");
      const who = b.mates.day === day ? b.mates.who : [];
      if (!critter(a.critter) || who.includes(a.critter)) return no("already");
      const dust = who.length < PLAYS ? PLAY_DUST : 0;
      return yes({ bond: { ...b.bond, [a.critter]: (b.bond[a.critter] ?? 0) + 1 }, mates: { day, who: [...who, a.critter] }, dust: b.dust + dust }, { dust, critter: a.critter });
    }
    case "visit":
      return b.visited === day ? no("already") : yes({ visited: day, dust: b.dust + VISIT_DUST }, { dust: VISIT_DUST });
  }
}
/** What's waiting to be picked up, for the dots on the app icons. */
export function waiting(b: Bag, f: Pick<Facts, "points" | "sessions" | "drop">, now: number) {
  const day = dayOf(now);
  const points = Math.floor(f.points);
  return { daily: b.day !== day, tracks: b.tracked !== day, live: f.sessions.filter((s) => !b.lives.includes(s)).length, drop: Boolean(f.drop && b.drop !== f.drop), points: b.turned < 0 ? Math.min(300, points) : Math.max(0, Math.min(500, points - b.turned)), eggs: b.eggs, home: Boolean(b.trip && b.trip.back <= now) };
}
