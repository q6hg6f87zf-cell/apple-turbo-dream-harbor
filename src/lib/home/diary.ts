import type { Act, Bag, Gave } from "./bag";
import { critter } from "./goods";
import { flower, GROVE } from "./garden";
import { placeName } from "./trips";

/**
 * Georgie's diary: one page a night, about something that really happened. This decides what counts, which bit of the day he'd
 * most want to draw, and what it says underneath. It's all plain sums, so it can be tested. The drawing is app/doodles.ts, and
 * the only place the facts come from is what the server saw happen (diary.server.ts). He never makes anything up.
 */
export const KINDS = [
  "new", "birthday", "chapter", "letter", "trip", "hatch", "bff", "friend", "ran", "drop", "race", "came", "went", "romp", "note", "five", "gift", "live", "habit",
  "bloom", "fruit", "splash", "moontree", "best", "map", "made", "play", "pour", "woke", "streak", "goal", "grew", "quiet",
] as const;
export type Kind = (typeof KINDS)[number];
/** One thing that happened. `d` is only ever ids, names and small numbers. */
export type Did = { k: Kind; d: Record<string, unknown> };
export type DiaryPage = { v: 1; /** The number of the page, from 1. It's also which picture goes in the corner. */ n: number; seed: number; main: Did; /** Smaller things from the same day, squeezed in round the edges. */ bits: Did[]; /** What he looked like that day, and what everybody else in it did. It's kept, so an old page never changes its clothes. */ him?: Likeness; who?: Record<string, Likeness> };
/** Everybody on a page by name, so he can get their hats right. */
export function everybody(p: DiaryPage): { u: string; name: string }[] {
  const out: { u: string; name: string }[] = [];
  const one = (d: Record<string, unknown>) => { if (typeof d.u === "string" && d.u && typeof d.name === "string" && d.name) out.push({ u: d.u, name: d.name }); };
  for (const x of [p.main, ...p.bits]) { one(x.d); if (Array.isArray(x.d.to)) x.d.to.forEach((y) => y && typeof y === "object" && one(y as Record<string, unknown>)); }
  return out;
}
/** Paint, glow, trim and hat: all he needs to draw somebody. */
export type Likeness = [paint: string, glow: string, trim: string, hat: string];
export type Entry = { day: string; page: DiaryPage; read: boolean };
export type Diary = { pages: Entry[]; /** How many there are altogether. */ n: number };
/** From this hour he's thinking about the day. */
export const EVENING = 20;
/** A page in the morning is about the night before, up to this hour. */
export const SMALL_HOURS = 3;
export const isKind = (v: unknown): v is Kind => KINDS.includes(v as Kind);
const str = (v: unknown, most = 40) => (typeof v === "string" ? v.slice(0, most) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

// ---- what counts ----
/** What a thing done with the purse means to him, if it means anything. Most don't: he isn't an accountant. */
export function didOf(a: Act, g: Gave, was: Bag, b: Bag): Did[] {
  const one = (k: Kind, d: Record<string, unknown> = {}): Did[] => [{ k, d }];
  switch (a.do) {
    case "moon": case "hatch": return g.critter ? one("hatch", { c: g.critter, first: Boolean(g.fresh), rare: critter(g.critter)?.rarity ?? "common" }) : [];
    case "home": {
      if (!g.to) return [];
      const d = { to: g.to, ...(g.pal ? { pal: g.pal } : {}) };
      return g.chapter ? one("chapter", { ...d, n: g.chapter }) : g.part === 3 ? one("letter", d) : one("trip", d);
    }
    case "play": { const n = b.bond[a.critter] ?? 0; return n === 7 ? one("bff", { c: a.critter }) : n === 3 ? one("friend", { c: a.critter }) : one("play", { c: a.critter }); }
    case "treat": return g.grew ? one("grew", { c: a.critter, n: g.grew }) : [];
    case "pour": case "jar": return g.woke ? one("woke") : num(g.poured) >= 6 ? one("pour") : [];
    case "game": return g.best && a.score > 0 ? one("best", { game: a.game, n: a.score }) : [];
    case "map": return one("map", { n: b.mapRun });
    case "live": return one("live");
    case "goal": return g.goals?.length ? one("goal", { n: Math.max(...g.goals) }) : [];
    case "daily": return [7, 14, 30, 50, 100, 200, 365].includes(b.streak) ? one("streak", { n: b.streak }) : [];
    case "around": return g.habit ? one("habit", { id: g.habit }) : [];
    case "made": return g.made ? one("made", { k: g.made.k }) : [];
    case "splash": return one("splash", { u: a.who });
    case "garden": {
      if (g.moon) return one("moontree");
      // Everything at once: he draws the fruit there was most of, or else one of what was out.
      if (a.act.do === "harvest") {
        const [k, n] = Object.entries(g.haul?.fruit ?? {}).sort((x, y) => y[1] - x[1])[0] ?? [];
        if (k) return one("fruit", { k, n: num(n) || 1 });
        const i = was.garden.beds.findIndex((b) => b && b.g >= (flower(b.k)?.hours ?? Infinity));
        return i < 0 ? [] : one("bloom", { k: was.garden.beds[i]!.k, tree: false });
      }
      if (a.act.do !== "gather" && a.act.do !== "cut") return [];
      const i = a.act.i;
      const k = (i >= GROVE ? was.garden.trees[i - GROVE] : was.garden.beds[i])?.k;
      if (!k) return [];
      return g.fruit ? one("fruit", { k, n: num(g.picked) || 1 }) : one("bloom", { k, tree: i >= GROVE });
    }
    default: return [];
  }
}

// ---- which one he draws ----
/** How badly he wants to draw it. */
const WANT: Record<Kind, number> = {
  new: 200, birthday: 180, moontree: 118, chapter: 112, race: 98, letter: 90, bff: 88, ran: 86, drop: 80, habit: 78, romp: 76, hatch: 70, gift: 68, friend: 64, streak: 62, goal: 60, live: 58, came: 56,
  trip: 54, went: 50, note: 48, fruit: 46, best: 46, woke: 45, grew: 44, bloom: 42, splash: 40, made: 40, five: 34, map: 32, play: 28, pour: 24, quiet: 1,
};
const RARE: Record<string, number> = { legendary: 46, rare: 22, uncommon: 6, common: 0 };
/** How much bigger this one was than most of its sort. */
const extra = (x: Did) => (x.k === "hatch" ? (RARE[str(x.d.rare)] ?? 0) + (x.d.first ? 0 : -34) : x.k === "race" ? (x.d.all ? 24 : 0) + (x.d.caught || x.d.mine ? 0 : -30) : x.k === "ran" ? 4 * Math.min(4, Array.isArray(x.d.to) ? x.d.to.length : 0) : x.k === "bloom" && x.d.tree ? 12 : 0);
/** The same roll every time for the same seed. */
export const dice = (seed: number) => { let s = (seed >>> 0) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
/** Two of the same are one thing to him: he had three visitors, not three separate evenings. */
export function gathered(all: Did[]): Did[] {
  const out: Did[] = [];
  for (const x of all) {
    const same = out.find((y) => y.k === x.k && (["play", "note", "five", "came", "drop", "splash"].includes(x.k) ? true : JSON.stringify(y.d) === JSON.stringify(x.d)));
    if (!same) { out.push({ k: x.k, d: { ...x.d } }); continue; }
    const list = Array.isArray(same.d.more) ? (same.d.more as unknown[]) : [];
    const id = x.d.name ?? x.d.c;
    if (id && id !== same.d.name && id !== same.d.c && !list.includes(id) && list.length < 4) same.d.more = [...list, id];
  }
  return out;
}
/** Chooses the page. `lately` is what the last few were about, newest first, so he doesn't get stuck on one thing. */
export function choose(all: Did[], lately: Kind[], seed: number, n: number): DiaryPage {
  const roll = dice(seed);
  if (n === 1) all = [{ k: "new", d: {} }, ...all];
  const list = gathered(all).map((x) => ({ x, w: WANT[x.k] + extra(x) + roll() * 12 - (x.k === "new" || x.k === "birthday" ? 0 : [26, 14, 7].reduce((t, p, i) => t + (lately[i] === x.k ? p : 0), 0)) })).sort((a, b) => b.w - a.w);
  const main = list[0]?.x ?? { k: "quiet" as const, d: { way: Math.floor(roll() * 5) } };
  const bits: Did[] = [];
  for (const { x } of list.slice(1)) if (bits.length < 2 && x.k !== main.k && !bits.some((b) => b.k === x.k) && x.k !== "quiet") bits.push(x);
  return { v: 1, n, seed, main, bits };
}
/** Whatever's in the database, made safe to draw. */
export function readDiaryPage(v: unknown): DiaryPage | null {
  const p = (v && typeof v === "object" ? v : {}) as Partial<DiaryPage>;
  const one = (x: unknown): Did | null => { const y = (x && typeof x === "object" ? x : {}) as Partial<Did>; return isKind(y.k) ? { k: y.k, d: y.d && typeof y.d === "object" ? y.d : {} } : null; };
  const main = one(p.main);
  const like = (x: unknown): Likeness | null => (Array.isArray(x) && x.length === 4 && x.slice(0, 3).every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) && typeof x[3] === "string" && /^[a-z]{1,16}$/.test(x[3]) ? (x as Likeness) : null);
  const him = like(p.him);
  const who = Object.fromEntries(Object.entries(p.who && typeof p.who === "object" ? p.who : {}).slice(0, 12).flatMap(([n, l]): [string, Likeness][] => { const g = like(l); return g ? [[n, g]] : []; }));
  return main ? { ...(him && { him }), ...(Object.keys(who).length && { who }), v: 1, n: Math.max(1, Math.round(num(p.n))), seed: Math.round(num(p.seed)) || 1, main, bits: (Array.isArray(p.bits) ? p.bits : []).map(one).filter((x): x is Did => Boolean(x)).slice(0, 2) } : null;
}

// ---- in words, for underneath ----
export const GAME: Record<string, string> = { run: "Moon Run", trail: "Star Trail", hop: "Moon Hop", jars: "Firefly Jars" };
const names = (d: Record<string, unknown>): string[] => [str(d.name), ...(Array.isArray(d.more) ? d.more.map((x) => str(x)) : [])].filter(Boolean);
/** What it's a picture of. One plain line. */
export function caption({ k, d }: Did): string {
  const who = names(d);
  const [a = "a friend", b] = who;
  const c = critter(str(d.c))?.name ?? "a critter";
  const at = placeName(str(d.to));
  const plant = flower(str(d.k))?.name ?? "flower";
  switch (k) {
    case "new": return "The night he fell out of the moon and landed here.";
    case "birthday": return "It was your birthday. He counted.";
    case "chapter": return `He finished chapter ${num(d.n)} of his journey.`;
    case "letter": return `He delivered the last letter to ${at}.`;
    case "trip": return d.pal ? `He got back from ${at} with the ${critter(str(d.pal))?.name ?? "critter"}.` : `He got back from ${at}.`;
    case "hatch": return d.first ? `The ${c} hatched.` : `Another ${c} hatched.`;
    case "bff": return `He and the ${c} are best friends now.`;
    case "friend": return `He and the ${c} made friends.`;
    case "ran": { const to = Array.isArray(d.to) ? d.to.map((x) => str((x as { name?: unknown })?.name)).filter(Boolean) : []; return to.length > 2 ? `He ran through ${to.length} phones: ${to.slice(0, 4).join(", ")}.` : to.length === 2 ? `He ran to ${to[0]}'s phone, and then ${to[1]}'s.` : `He ran over to ${to[0] ?? "a friend"}'s phone.`; }
    case "drop": return who.length > 1 ? `${a}'s Georgie turned up on your phone. So did ${b}'s.` : `${a}'s Georgie turned up on your phone.`;
    case "race": return d.mine ? `He ran through ${num(d.n)} phones for Brent and made it home.` : d.all ? "Brent's Georgie ran through everybody's phone, and everybody caught him." : d.caught ? "You caught Brent's Georgie as he ran through your phone." : "Brent's Georgie ran right through your phone.";
    case "came": return who.length > 1 ? `${a}'s Georgie came over to play, and so did ${b}'s.` : `${a}'s Georgie came over to play.`;
    case "went": return `He spent the day in ${a}'s playground.`;
    case "romp": return { five: `He and ${a}'s Georgie did a high five.`, catch: `He played catch with ${a}'s Georgie.`, dance: `He danced with ${a}'s Georgie.`, race: `He raced ${a}'s Georgie round the island.`, fire: `He sat by the fire with ${a}'s Georgie.` }[str(d.kind)] ?? `He played with ${a}'s Georgie.`;
    case "note": return who.length > 1 ? `${a} and ${b} left notes on your page.` : `${a} left a note on your page.`;
    case "five": return who.length > 1 ? `${a} and ${b} gave you a high five.` : `${a} gave you a high five.`;
    case "gift": return num(d.eggs) ? "A present came from Brent, with an egg in it." : "A present came from Brent.";
    case "live": return "You were both at a LIVE.";
    case "habit": return "He picked up a new habit. From you.";
    case "bloom": return `The ${plant.toLowerCase()} came into flower.`;
    case "fruit": return `You picked ${plant.toLowerCase()} together.`;
    case "splash": return "You watered a friend's garden.";
    case "moontree": return "A moon tree's sapling turned up in the garden.";
    case "best": return `Your best ever at ${GAME[str(d.game)] ?? "the arcade"}: ${num(d.n).toLocaleString("en")}.`;
    case "map": return num(d.n) > 1 ? `You solved the Star Map, ${num(d.n)} days in a row.` : "You solved the Star Map.";
    case "made": return "He finished making something for the board.";
    case "play": return Array.isArray(d.more) && d.more.length ? `He played with the ${c}, and he wasn't the only one.` : `He spent the afternoon with the ${c}.`;
    case "pour": return "You filled him up with Moon Dust.";
    case "woke": return "You woke him up.";
    case "streak": return `You've come by ${num(d.n)} days in a row.`;
    case "goal": return `You passed ${num(d.n).toLocaleString("en")} Moon Points.`;
    case "grew": return `The ${c} grew up a bit. Level ${num(d.n)}.`;
    default: return ["Not much happened. He liked it.", "A quiet one. You came by.", "He sat on the dock and watched the moon.", "He counted your apps. All there.", "You were here. That's what he drew."][num(d.way) % 5];
  }
}
/** What Tyrone makes of it. He's known him longest. */
const TAKES: Partial<Record<Kind, string[]>> = {
  new: ["That's the night, all right. He's left out how loud he was.", "He's drawn the moon bigger than it was. I didn't correct him."],
  birthday: ["He's been practising that cake. The first three were on fire.", "That's you in the middle. He always puts you in the middle."],
  chapter: ["He's drawn the whole road. That's four letters he carried, and he remembers every door."],
  letter: ["He had hold of that letter a long time, partner. Look how big he's drawn it.", "That's somebody who got an answer. He's proud of that one."],
  trip: ["He's drawn it the way he saw it, which is from about eleven inches up.", "I've been there. It's a fair likeness, if you squint."],
  hatch: ["He was up all night waiting for that egg. Don't tell him I said.", "He's drawn himself waving. The little one wasn't looking, but he's put that in too."],
  bff: ["Seven days. That's how long it takes him to be sure about somebody.", "He's used the good crayon. He saves that one."],
  friend: ["He's put them the same size. That's how you know."],
  ran: ["That's a lot of phones for one wheel.", "He came back with his antenna smoking and he won't say why.", "He's drawn himself fast. Those lines at the back mean fast."],
  drop: ["He kept looking at the edge of the screen for an hour after.", "Never know who's coming through the side of a phone these days."],
  race: ["My sensors couldn't keep up. He says his could.", "He's drawn everybody. I counted."],
  came: ["He tidied up first. You didn't see it, but he did.", "Two of 'em in one yard. I took my hat off and put it somewhere safe."],
  went: ["He took a while to settle down after. Good day, that."],
  romp: ["There's a rematch coming. There's always a rematch.", "He says he won. I wasn't asked."],
  note: ["He can't read it, partner. He's kept it all the same.", "He's drawn the note with a face. He thinks they come that way."],
  five: ["He hasn't got hands. He's thought about it a lot."],
  gift: ["He shook it first. I told him not to.", "That ribbon took him four goes."],
  live: ["He sat through the whole thing with his antenna up.", "That's you two, watching. He's drawn the back of your heads."],
  habit: ["You know where he got that. He's drawn an arrow, in case you don't."],
  bloom: ["He sat with it till it opened. Didn't blink. Hasn't got eyelids.", "He's gone over the lines. He was excited."],
  fruit: ["One for the basket, one for him. That's his system."],
  splash: ["He held the can. You did the watering. He's drawn it the other way round."],
  moontree: ["Well, I'll be damned. He knew what it was before I did."],
  best: ["He's drawn the number three times. He wants it remembered.", "He was holding his breath. He doesn't breathe, but he was holding it."],
  map: ["He's joined the dots wrong. I haven't told him. It's better his way."],
  made: ["There was glue on the ceiling. We don't talk about it."],
  play: ["They mostly sat there. That's the good kind of afternoon."],
  pour: ["That's what it feels like, apparently. All that yellow."],
  woke: ["First thing he saw was you. That's what that is."],
  streak: ["He's got them all marked down. Every one.", "One line for each. He ran out of paper and went round the edge."],
  goal: ["He doesn't know what a point is. He knows you got a lot of them."],
  grew: ["He measured it against his own wheel. That's the official way now."],
  quiet: ["Some days there's nothing to draw, and he draws it anyhow.", "He put you in. You don't have to do anything for that.", "That's his favourite sort, partner, and he'd never say."],
};
export const take = (p: DiaryPage): string => { const l = TAKES[p.main.k] ?? TAKES.quiet!; return l[p.seed % l.length]; };
/** Everything he might say, for the lists of words. */
export const EVERY_TAKE = Object.values(TAKES).flat();
/** The day's things that only this phone knows about. They're drawn in the margin, on this phone, and go nowhere. */
export const HERE_KINDS = ["ceiling", "wall", "hung", "shook", "knocked", "tune"] as const;
export type HereKind = (typeof HERE_KINDS)[number];
export type HereDay = Partial<Record<HereKind, number>>;
/** The one worth drawing. */
export const topHere = (h: HereDay): HereKind | null => (["tune", "ceiling", "shook", "hung", "knocked", "wall"] as const).find((k) => (h[k] ?? 0) > 0) ?? null;
export const HERE_LINE: Record<HereKind, string> = { ceiling: "And you put him on the ceiling.", wall: "And you put him on the wall.", hung: "And he hung off an app by his antenna.", shook: "And you shook him up.", knocked: "And you knocked.", tune: "And you two finished the tune." };
