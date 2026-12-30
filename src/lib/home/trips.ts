import { CRITTERS, inSlot } from "./goods";
import { brief, CHARMS, extra, FIRST_TRIP, FOUND, legOf, near, nerve, rich, ROAD, saidOf, worth, type Find, type Good } from "./journey";
import { grown, KIN, LEARN, SKILL_OF, type Skill, type Skills } from "./growth";
import { MOMENTS, momentOf } from "./moments";
import { helpOf, TALES, type Perk } from "./tales";

/** Georgie's trips. He goes somewhere far off, he's gone a while, and he comes home with something. Nothing's lost by leaving him out there. */
export const LENGTHS = [{ h: 1, name: "A quick look", dust: 4, egg: 0.03 }, { h: 4, name: "Half a day", dust: 14, egg: 0.1 }, { h: 8, name: "Overnight", dust: 26, egg: 0.18 }] as const;
export type Hours = (typeof LENGTHS)[number]["h"];
export type Trip = { to: string; pal: string; at: number; back: number; h: Hours; /** What's on his back, and what he runs into on the way. */ pack: string; stops: Stop[]; /** Whose keepsake is in his pocket, and how many things he's wearing that suit the place. */ charm: string; suit: number };
const NEW: Record<string, string> = { rail: "Whistle stop", fair: "The travelling fair", ghost: "Ghost town", drivein: "Starlite drive-in", salt: "The salt flats", bayou: "Lantern bayou", reef: "Under the sea", volcano: "The warm mountain", clouds: "Balloon country", dish: "The big dish", comet: "Tail of a comet", farside: "The far side" };
/** Everywhere there is to go, in the order the story goes there: see journey.ts. */
export const PLACES = ROAD.map((id) => ({ id, name: NEW[id] ?? inSlot("place").find((g) => g.id === `place:${id}`)!.name }));
export const placeName = (id: string) => PLACES.find((p) => p.id === id)?.name ?? "";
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
  ["rail", "He bought a ticket to the end of the line to see what's there. It's a man with a broom. They got on."],
  ["rail", "He's learned to say \"all aboard\" in squeak. Nobody's dared to be late for anything since."],
  ["fair", "Won a goldfish, let it go in the duck pond, and won it again by accident. It follows him about now."],
  ["fair", "He guessed the weight of the cake, the pig and the strongman. He was right about the cake."],
  ["ghost", "The piano in the saloon plays by itself. He put a nickel on it and asked for something slower."],
  ["ghost", "A tumbleweed followed him all the way down Main Street. When he stopped, it stopped. He's named it. I've said no."],
  ["drivein", "The picture had a robot in it. He didn't care for the robot. Not realistic, he says."],
  ["drivein", "He hung the speaker on his own ear and sat right up at the front. If you ask him, he was in it."],
  ["salt", "It rained a quarter of an inch and the whole place turned into sky. He went very carefully, so as not to fall up."],
  ["salt", "There's nothing out here to bump into. He managed it. Only the mountains saw, and they're not talking."],
  ["bayou", "Something with a lot of teeth smiled at him, so he smiled back. They kept it up for an hour. He thinks it was a log. It wasn't a log."],
  ["bayou", "The fireflies spelled out his name. They got one letter wrong, and he's thinking of changing it."],
  ["reef", "An octopus shook his hand, and then the other one, and then it kept going. He ran out first."],
  ["reef", "He told a clam a secret. If anybody can keep one, he says."],
  ["volcano", "He toasted one hundred and six marshmallows, all of them for other people. He'd like that written down somewhere."],
  ["volcano", "Slept on the warm side. Woke up with the mountain's cat on him, and the mountain's goat, and a fair bit of the mountain."],
  ["clouds", "They had tea up there, over the weather. He dropped a spoon. If that was you, he's sorry."],
  ["clouds", "He found a cloud shaped like me. I've seen the drawing. I haven't got knees."],
  ["dish", "He whispered into the big dish, and a fellow in the next valley said bless you."],
  ["dish", "There's forty-one stars with a number and no name. He's done eleven of them so far. One's Kevin."],
  ["comet", "He waved to Saturn as they went by. He says it tipped its hat."],
  ["comet", "You can't put anything down out there, so he held his sandwich for eleven days. He can't eat it. It was very tense."],
  ["farside", "The crystals ring if you roll past, every one a different note. He went up and down till he'd got a tune, and then till he'd got rid of it."],
  ["farside", "Fen showed him how to sit still. He lasted nine seconds. They're both very proud."],
] as [string, string][]).map(([place, text], i, all) => ({ id: `${place}-${all.slice(0, i).filter((c) => c[0] === place).length + 1}`, place, text }));
export const CARD_ODDS = 0.55;

// ---- packs ----
/** What each pack's for. How much it does goes up with its level: see `worth`. */
export const PACKS: Record<string, Good> = {
  satchel: { perk: "all", by: 4 },
  ranger: { perk: "dust", by: 15 },
  basket: { perk: "kin", by: 25 },
  booster: { perk: "pace", by: 10 },
  birdhouse: { perk: "kin", by: 50 },
  lamp: { perk: "cards", by: 15 },
  chest: { perk: "dust", by: 20 },
  radio: { perk: "cards", by: 25 },
  crater: { perk: "luck", by: 30 },
  shell: { perk: "finds", by: 2 },
  mailbag: { perk: "all", by: 14 },
};
export const packLine = (id: string, level = 1) => saidOf(PACKS[id] ?? PACKS.satchel, worth(PACKS[id] ?? PACKS.satchel, level));
export const charmLine = (place: string, level = 1) => (CHARMS[place] ? saidOf(CHARMS[place], worth(CHARMS[place], level)) : "");
const short = (g: Good, level: number) => brief(g, worth(g, level));
export const packBrief = (id: string, level = 1) => short(PACKS[id] ?? PACKS.satchel, level);
export const charmBrief = (place: string, level = 1) => (CHARMS[place] ? short(CHARMS[place], level) : "");
/** Everything that decides how a trip goes: where it is, who's along and how grown they are, what's on his back and in his pocket and how built up those are, what he's wearing, and what he's good at. */
export type Crew = { pal: string; kin: number; pack: string; skills: Skills; to: string; packAt: number; charm: string; charmAt: number; suit: number; been: Record<string, number>; /** He's never been anywhere before. */ first?: boolean };
/** What his pack and his pocket add up to for one kind of thing, in percent. "All" helps with everything, and by half with getting home. */
const gear = (c: Crew, perk: Good["perk"]) => {
  const one = (g: Good | undefined, at: number) => (!g ? 0 : g.perk === perk ? worth(g, at) : g.perk === "all" && perk !== "finds" ? worth(g, at) * (perk === "pace" ? 0.5 : 1) : 0);
  return one(PACKS[c.pack], c.packAt) + one(CHARMS[c.charm], c.charmAt);
};
const packed = (c: Crew, perk: Good["perk"]) => gear(c, perk) / 100;
const help = (c: Crew, perk: Perk) => (TALES[c.pal]?.perk === perk ? (helpOf(c.pal) / 100) * grown(c.kin) : 0);
/** How long he'll be, in milliseconds. Whatever's helping, a trip's never less than two fifths of what it says. */
export const away = (h: Hours, c: Crew) => { const ms = Math.round(h * 3600_000 * near(c.to, c.been) * Math.max(0.4, 1 - Math.min(0.5, help(c, "pace")) - packed(c, "pace") - c.skills.speed * 0.03)); return c.first ? Math.min(FIRST_TRIP, ms) : ms; };
export const oddsOf = (h: Hours, c: Crew) => {
  const l = LENGTHS.find((x) => x.h === h)!;
  const far = rich(c.to);
  return {
    dust: Math.round(l.dust * far * (1 + help(c, "dust") + packed(c, "dust") + c.skills.knowledge * 0.03)),
    egg: Math.min(0.9, l.egg * far * (1 + help(c, "luck") + packed(c, "luck") + c.skills.courage * 0.06)),
    card: Math.min(0.95, CARD_ODDS * (1 + help(c, "cards") + packed(c, "cards") + c.skills.curiosity * 0.05)),
    /** What he'll have found to build with, before anything goes well. */
    finds: FOUND[h] + gear(c, "finds") + extra(c.packAt) + (c.charm ? extra(c.charmAt) : 0),
  };
};
/** How much whoever's riding picks up along the way. */
export const kinFor = (h: Hours, c: Crew, good: number) => Math.round((KIN.trip[h] + good * KIN.good) * (1 + packed(c, "kin") + c.skills.kindness * 0.1));

// ---- what happens on the way ----
export type Stop = { m: string; /** Which way they told him to go, or he picked. */ pick?: 0 | 1; ok?: boolean; /** Nobody answered, so he used his own head. */ alone?: boolean };
export const STOPS: Record<Hours, number> = { 1: 1, 4: 2, 8: 3 };
/** Several fair dice out of one. */
const die = (roll: number, n: number) => (roll * 9973.137 * (n + 1) + n * 0.6180339) % 1;
/** What he'll run into, decided when he leaves: something on the road first when it's a long way, then things only that place has. */
export function route(to: string, h: Hours, roll: number): Stop[] {
  const shuffle = (list: string[], n: number) => list.map((id, i) => [die(roll, n + i), id] as const).sort((x, y) => x[0] - y[0]).map(([, id]) => id);
  const there = shuffle(MOMENTS.filter((m) => m.place === to).map((m) => m.id), 11);
  const road = shuffle(MOMENTS.filter((m) => m.place === "road").map((m) => m.id), 29);
  return (h === 1 ? [there[0]] : h === 4 ? [road[0], there[0]] : [road[0], there[0], there[1] ?? road[1]]).map((m) => ({ m }));
}
/** When he gets to each of them, evenly spread along the way. */
export const stopAt = (t: Trip, i: number) => t.at + ((t.back - t.at) * (i + 1)) / (t.stops.length + 1);
/** What each thing he's wearing that suits the place is worth to him, when something comes up. */
export const SUIT = 0.05;
/** The chance a way works out. Never hopeless, never certain. */
export const chance = (skill: Skill, c: Crew) => Math.min(0.95, nerve(c.to) + c.skills[skill] * 0.045 + packed(c, skill) + c.suit * SUIT + (TALES[c.pal] && SKILL_OF[TALES[c.pal].perk] === skill ? 0.08 + c.kin * 0.007 : 0));
/** What a way brings home when it works. */
export const PRIZE: Record<Skill, string> = { speed: "Dust", curiosity: "A better chance of a postcard", knowledge: "More dust", courage: "A better chance of an egg", kindness: "Learns more, and so does his friend" };
export function settle(s: Stop, pick: 0 | 1, c: Crew, roll: number, alone = false): Stop {
  const m = momentOf(s.m);
  return m ? { m: s.m, pick, ok: roll < chance(m.ways[pick].skill, c), ...(alone && { alone }) } : s;
}
/** Anything nobody answered, he handles himself, with whatever he's best at. */
export const finish = (t: Trip, c: Crew, roll: number): Stop[] => t.stops.map((s, i) => { const m = momentOf(s.m); return s.pick !== undefined || !m ? s : settle(s, chance(m.ways[1].skill, c) > chance(m.ways[0].skill, c) ? 1 : 0, c, die(roll, 41 + i), true); });
export type Haul = { dust: number; egg: boolean; card: Card | null; learned: number; kin: number; /** What he picked up for building with. */ find: Find; finds: number };
export function haul(t: Trip, have: Record<string, string>, c: Crew, roll: number): Haul {
  const o = oddsOf(t.h, c);
  const won = t.stops.flatMap((s) => (s.ok && s.pick !== undefined ? [momentOf(s.m)!.ways[s.pick].skill] : []));
  const n = (k: Skill) => won.filter((x) => x === k).length;
  const left = CARDS.filter((x) => x.place === t.to && !(x.id in have));
  const card = left.length && die(roll, 1) < Math.min(0.97, o.card + n("curiosity") * 0.25) ? left[Math.floor(die(roll, 2) * left.length)] : null;
  const kind = n("kindness");
  const far = rich(t.to);
  return {
    dust: o.dust + n("speed") * Math.round(2 + t.h / 2) + n("knowledge") * Math.round(3 + t.h / 2), egg: die(roll, 3) < Math.min(0.95, o.egg + n("courage") * 0.1), card,
    learned: Math.round((LEARN.trip[t.h] + won.length * LEARN.good + (t.stops.length - won.length) * LEARN.miss + kind * 8) * far),
    kin: t.pal ? kinFor(t.h, c, won.length + kind) : 0,
    find: legOf(t.to).find, finds: o.finds + won.length,
  };
}
/** What a letter's worth to him, over and above, once it's in the right hands. */
export const LETTER_DUST = 30;
/** How far into a place's story before he's earned its patch. */
export const PATCH_AFTER = 2;
/** The last few trips, so the stories can be read again. */
export type Tale2 = { to: string; pal: string; at: number; stops: Stop[] };
export const MOST_TALES = 12;
const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
export const readStops = (v: unknown): Stop[] => (Array.isArray(v) ? v : []).slice(0, 4).flatMap((x): Stop[] => { const s = (x ?? {}) as Partial<Stop>; return momentOf(String(s.m)) ? [{ m: String(s.m), ...((s.pick === 0 || s.pick === 1) && { pick: s.pick, ok: s.ok === true, ...(s.alone === true && { alone: true }) }) }] : []; });
const palOf = (v: unknown) => (CRITTERS.some((c) => c.id === v) ? String(v) : "");
export function readTrip(v: unknown): Trip | null {
  const t = (v && typeof v === "object" ? v : {}) as Partial<Trip>;
  const h = LENGTHS.find((l) => l.h === t.h)?.h;
  return h && placeName(String(t.to)) && int(t.back) ? { to: String(t.to), pal: palOf(t.pal), at: int(t.at), back: int(t.back), h, pack: String(t.pack) in PACKS ? String(t.pack) : "satchel", stops: readStops(t.stops), charm: String(t.charm) in CHARMS ? String(t.charm) : "", suit: Math.min(3, int(t.suit)) } : null;
}
export const readTales = (v: unknown): Tale2[] => (Array.isArray(v) ? v : []).slice(-MOST_TALES).flatMap((x): Tale2[] => { const t = (x ?? {}) as Partial<Tale2>; return placeName(String(t.to)) ? [{ to: String(t.to), pal: palOf(t.pal), at: int(t.at), stops: readStops(t.stops) }] : []; });
export const readBeen = (v: unknown): Record<string, number> => Object.fromEntries(PLACES.flatMap((p) => { const n = int((v as Record<string, unknown> | undefined)?.[p.id]); return n ? [[p.id, n]] : []; }));
export const readCards = (v: unknown): Record<string, string> => Object.fromEntries(CARDS.flatMap((c) => { const got = (v as Record<string, unknown> | undefined)?.[c.id]; return typeof got === "string" ? [[c.id, palOf(got)]] : []; }));
