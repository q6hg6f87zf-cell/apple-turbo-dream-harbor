import { critter } from "./goods";

/**
 * Habits: things Georgie picks up from whoever he lives with. Only rules and words here. No clock, dice, page or 3D, so the server
 * runs it for real, the practice copy runs it in the browser and the tests run it every which way.
 *
 * Anybody can see what he does. Only his own person is ever told where he got it, because some of them say something about how
 * somebody spends their evenings. So `why`, `hint` and `sign` never go to a visitor, and nothing the server sends about somebody
 * else's Georgie has a count in it.
 */
export const HABIT_IDS = ["nightcap", "mug", "copycat", "hat", "can", "cards", "map", "stones", "mallow", "seat", "stars", "present"] as const;
export type HabitId = (typeof HABIT_IDS)[number];
/** How good he's got at one. It takes him a while, and it looks different every step of the way. */
export type Knack = 0 | 1 | 2;
export type Habit = {
  id: HabitId;
  name: string;
  /** What anybody watching would see. */
  does: string;
  /** Before he's got it, for his own person: a nudge and nothing more. */
  hint: string;
  /** What he's been watching, and how many of them it takes. */
  needs: number;
  /** How he got it, in three parts. `n` is how many times they've done it, `pal` is his best friend's name. */
  why(n: number, pal: string): [string, string, string];
  /** Tyrone, looking on: one for each step. */
  lines: [string, string, string];
  /** His colours, for the page. */
  hue: [string, string];
};
export const HABITS: Record<HabitId, Habit> = {
  nightcap: {
    id: "nightcap", name: "Dozes off standing up", needs: 4, hue: ["#5a78ff", "#ffd98a"],
    does: "Nightcap on, eyes shut, still upright. Then he wakes up and acts like he didn't.",
    hint: "He's been up past his bedtime. Somebody's setting an example.",
    why: (n) => [`Past eleven at night, and there you were again. That's ${n} nights now.`, "He wanted to see what you were staying up for. He got as far as the third yawn.", "I put a nightcap on him so he'd be warm. He hasn't given it back."],
    lines: ["He's awake. He'd like that on the record.", "That's twice he's fallen asleep in the middle of looking at something.", "Fast asleep, and he hasn't tipped over yet. That takes practice."],
  },
  mug: {
    id: "mug", name: "Has a morning coffee", needs: 4, hue: ["#ff9a5a", "#ffe2b0"],
    does: "A mug, a stump and a good long sniff. He can't drink it.",
    hint: "He's been watching how you start the day.",
    why: (n) => [`You're here before the sun is. ${n} mornings, by my count.`, "He figured whatever was in the mug must be the reason.", "So he's got his own now. He hasn't got a mouth. Nobody's had the heart to tell him."],
    lines: ["He's steamed his own screen up. He thinks it's fog.", "He takes it black. He doesn't take it anywhere, but he takes it black.", "He made that out of steam. He's pretending he always could."],
  },
  copycat: {
    id: "copycat", name: "Copies his best friend", needs: 7, hue: ["#ff8a4a", "#ffe08a"],
    does: "He's made himself the ears, and he's working on the walk.",
    hint: "He's studying one of his friends. He's taking notes.",
    why: (n, pal) => [`You kept taking him to play with the ${pal}. ${n} days now.`, "He watched how it walked, and he watched how it sat, and then he went off and found some felt.", "He thinks nobody can tell them apart."],
    lines: ["One of the ears is on backwards. I'm not telling him.", "That's pretty fair. From behind, in the dark.", "For a second there I had to count how many of them I'd got."],
  },
  hat: {
    id: "hat", name: "Tips his hat", needs: 6, hue: ["#c8793a", "#7affc0"],
    does: "The hat's four sizes too big. The manners fit him fine.",
    hint: "He listens in when the two of us talk.",
    why: (n) => [`You come and talk to me a fair bit. ${n} days of it so far.`, "He sits there the whole time, watching how it's done.", "I gave him my old hat. He can't see a thing in it, and he's tipped it to everybody since. He tipped it to a fence post."],
    lines: ["He's in there somewhere.", "He caught it on his antenna. He'd like me to say he meant to.", "That's my trick. I never taught him that. I'm not upset."],
  },
  can: {
    id: "can", name: "Waters everything", needs: 6, hue: ["#4ad89a", "#ff8ab8"],
    does: "Grass, rocks, the rug. If it's standing still, it's getting watered.",
    hint: "He's had his eye on that watering can.",
    why: (n) => [`You've been out watering that garden ${n} days.`, "He saw you pour water on plain dirt, and a flower came up out of it.", "So now he waters everything, just to see what's in there."],
    lines: ["Nothing yet. He's giving it a minute.", "Well, I'll be. He got one.", "I don't know how he's doing that, and I've asked."],
  },
  cards: {
    id: "cards", name: "Gives everything a score", needs: 6, hue: ["#9a6aff", "#5ce1ff"],
    does: "He looks you over, has a think, and holds up a number.",
    hint: "He's been counting something. He won't say what.",
    why: (n) => [`${n} days you've been at those games, and he's sat through all of them.`, "He saw the numbers go up, and he saw your face when they did.", "Now everything gets a number. You've never had less than a seven."],
    lines: ["That's out of ten. He's working out which way up it goes.", "Nine. He's keeping one back, so you'll come again.", "Straight tens. Even from the one who's hard to please."],
  },
  map: {
    id: "map", name: "Gets out his map", needs: 6, hue: ["#e8b86a", "#5ac8a8"],
    does: "He won't go anywhere without it. He can't read it.",
    hint: "He knows the way home. He'd like to know the way out.",
    why: (n) => [`You've sent him down the road ${n} times, and he's come home every time.`, "He'd rather you didn't know how long he spends at the gate, working out which way to turn.", "He took up maps. It hasn't helped, but he feels better."],
    lines: ["The map was upside down. That's one way to fix it.", "Right way up this time. Now he's standing on it.", "I've never seen a map do that, partner."],
  },
  stones: {
    id: "stones", name: "Stacks stones", needs: 10, hue: ["#8aa8c8", "#ffe2a0"],
    does: "He finds a flat one, then a smaller flat one, then he holds his breath.",
    hint: "His pockets rattle. He hasn't got pockets.",
    why: (n) => [`You've found ${n} critters, and most of them by looking where nobody else would.`, "So he started looking too. What he mostly finds is stones.", "He stacks them, so whoever comes by next will know somebody was here."],
    lines: ["It was up. You only just missed it.", "Five high. He's not breathing. He never was, but still.", "He put a moon on it, so it'd know which way was up."],
  },
  mallow: {
    id: "mallow", name: "Toasts marshmallows", needs: 6, hue: ["#ff7a3a", "#fff0d8"],
    does: "He does it on the end of his antenna. That's not what it's for.",
    hint: "He smells like campfire. He's been keeping somebody company.",
    why: (n) => [`You've sat down at the campfire ${n} days.`, "Everybody was talking, and nobody was watching the marshmallows.", "So that's his job now. He takes it very seriously."],
    lines: ["He likes them on fire. That's what he's going with.", "Golden on one side. We don't talk about the other side.", "That one's perfect. He can't eat it, so it'd better be for you."],
  },
  seat: {
    id: "seat", name: "Saves you a seat", needs: 6, hue: ["#ff3a6a", "#ffd23f"],
    does: "Two chairs and a bucket of popcorn, and he only ever sits in the one.",
    hint: "He always knows when the lights are about to go up.",
    why: (n) => [`${n} LIVEs you've turned up for.`, "Every time, he watched the door till you came in.", "So he puts a chair out for you now, even when there's nothing on."],
    lines: ["That's most of the popcorn gone. He got excited.", "He's cheering. I couldn't tell you what for.", "He's got the whole crowd going, and there isn't a crowd."],
  },
  stars: {
    id: "stars", name: "Joins up the stars", needs: 5, hue: ["#7ab0ff", "#fff3c8"],
    does: "He draws on the dark with the end of his antenna.",
    hint: "He's started looking up a lot.",
    why: (n) => [`You've solved ${n} Star Maps.`, "He watched you do every one, and then he went outside and tried it on the real ones.", "He draws home, mostly. He's getting better at it."],
    lines: ["It's a horse, or it's a boat. He says it's rude to ask.", "That's the moon. He'd know it anywhere.", "He drew it, and off it went. I've stopped asking how."],
  },
  present: {
    id: "present", name: "Leaves something behind", needs: 8, hue: ["#ff8ad0", "#8affea"],
    does: "He puts it down, turns his back, and pretends it wasn't him.",
    hint: "He's been wrapping something. Don't look.",
    why: (n) => [`You've gone out of your way for somebody ${n} times. High fives, visits, the lot.`, "He saw their faces when you did.", "So he leaves things for people. He's sure nobody knows it's him."],
    lines: ["It's a button. It's his best button.", "He picked that himself. The paper was mine.", "I don't know where he got that, and I'm not going to ask the moon."],
  },
};
export const isHabit = (v: unknown): v is HabitId => typeof v === "string" && (HABIT_IDS as readonly string[]).includes(v);

/** What's kept. `at` is the day he picked it up. `seen` is once they've been told, and `off` is when he's been asked not to. */
export type Had = { at: string; seen?: 1; off?: 1 };
export type Habits = {
  has: Partial<Record<HabitId, Had>>;
  /** Days they've been here late, days they've been here early, and days out watering, and the last of each so a day's only counted once. */
  days: { late: number; early: number; water: number };
  last: { late: string; early: string; water: string };
  /** The day he last picked one up. Never two in a day. */
  got: string;
};
export const NO_HABITS: Habits = { has: {}, days: { late: 0, early: 0, water: 0 }, last: { late: "", early: "", water: "" }, got: "" };
/** Everything he's been watching, as numbers. */
export type Tally = Record<HabitId, number>;
export const NO_TALLY = Object.fromEntries(HABIT_IDS.map((id) => [id, 0])) as Tally;

const DAY = /^\d{4}-\d\d-\d\d$/;
const day = (v: unknown) => (typeof v === "string" && DAY.test(v) ? v : "");
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(99_999, Math.trunc(v))) : 0);
export function readHabits(v: unknown): Habits {
  const h = (v && typeof v === "object" ? v : {}) as Partial<Habits>;
  const has: Habits["has"] = {};
  for (const id of HABIT_IDS) { const x = h.has?.[id]; if (x && day(x.at)) has[id] = { at: x.at, ...(x.seen ? { seen: 1 as const } : {}), ...(x.off ? { off: 1 as const } : {}) }; }
  return { has, days: { late: count(h.days?.late), early: count(h.days?.early), water: count(h.days?.water) }, last: { late: day(h.last?.late), early: day(h.last?.early), water: day(h.last?.water) }, got: day(h.got) };
}
/** Late is eleven till four, and early is five till eight, wherever they are. */
export const partOf = (hour: number): "late" | "early" | null => (hour >= 23 || hour < 4 ? "late" : hour >= 5 && hour < 8 ? "early" : null);
/** Counts today towards something, once. Hands back the same thing if today's already in. */
export const mark = (h: Habits, k: keyof Habits["days"], today: string): Habits => (h.last[k] === today ? h : { ...h, days: { ...h.days, [k]: h.days[k] + 1 }, last: { ...h.last, [k]: today } });
/** What he'd pick up next: whatever they do most, for what it takes. Each one he's got makes the next a little slower to come. */
export function ready(h: Habits, t: Tally): HabitId | null {
  const had = Object.keys(h.has).length;
  const far = (id: HabitId) => t[id] / Math.ceil(HABITS[id].needs * (1 + had * 0.25));
  const list = HABIT_IDS.filter((id) => !h.has[id] && far(id) >= 1).sort((a, b) => far(b) - far(a));
  return list[0] ?? null;
}
/** They've turned up. Counts the hour, and he might come away with something. The same thing back means there's nothing to save. */
export function around(h: Habits, t: Tally, hour: number, today: string): { habits: Habits; fresh: HabitId | null } {
  const part = partOf(hour);
  const next = part ? mark(h, part, today) : h;
  if (next.got === today) return { habits: next, fresh: null };
  const fresh = ready(next, { ...t, nightcap: next.days.late, mug: next.days.early });
  return fresh ? { habits: { ...next, has: { ...next.has, [fresh]: { at: today } }, got: today }, fresh } : { habits: next, fresh: null };
}
const since = (at: string, today: string) => Math.max(0, Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${at}T12:00:00Z`)) / 86_400_000));
/** Three days to stop making a mess of it, and ten to get really good. */
export const BETTER = [3, 10] as const;
export const knackOf = (at: string, today: string): Knack => { const n = since(at, today); return n >= BETTER[1] ? 2 : n >= BETTER[0] ? 1 : 0; };
export const KNACK = ["Still learning", "Getting the hang of it", "Good at it"] as const;
/** What anybody can see: which ones he does, how good he is at each, and who he's copying. No counts, no days, no reasons. */
export type Quirk = { id: HabitId; k: Knack; pal?: string };
/** How many days he's had with each critter, out of a saved purse. */
export const readBond = (v: unknown): Record<string, number> => Object.fromEntries(Object.entries((v && typeof v === "object" ? v : {}) as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number" && Boolean(critter(e[0]))));
/** Whoever he's spent the most days with. */
export const dearest = (bond: Record<string, number>): string => Object.entries(bond).filter(([id]) => critter(id)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
/** Not the ones he's been asked not to do, and nobody hears about a new one before his own person does. */
export function habitsShown(h: Habits, bond: Record<string, number>, today: string): Quirk[] {
  const pal = dearest(bond);
  return HABIT_IDS.flatMap((id): Quirk[] => { const x = h.has[id]; return !x || x.off || !x.seen || (id === "copycat" && !pal) ? [] : [{ id, k: knackOf(x.at, today), ...(id === "copycat" ? { pal } : {}) }]; });
}
/** What's come from a server that might be newer than this page. */
export const readQuirks = (v: unknown): Quirk[] => (Array.isArray(v) ? v : []).flatMap((x: Partial<Quirk>): Quirk[] => (isHabit(x?.id) ? [{ id: x.id, k: x.k === 2 ? 2 : x.k === 1 ? 1 : 0, ...(typeof x.pal === "string" && critter(x.pal) ? { pal: x.pal } : {}) }] : [])).slice(0, HABIT_IDS.length);
/** One he hasn't been told about yet. */
export const news = (h: Habits): HabitId | null => HABIT_IDS.find((id) => h.has[id] && !h.has[id]!.seen) ?? null;
/** Which one he feels like doing. Never the one he's just done. Mornings and nights bring some of them on. */
export function whichHabit(list: Quirk[], hour: number, last: string, dice: () => number): Quirk | null {
  const like = (s: Quirk) => (s.id === last && list.length > 1 ? 0 : s.id === "nightcap" ? (hour >= 21 || hour < 11 ? 2.4 : 0.6) : s.id === "mug" ? (hour >= 5 && hour < 12 ? 2.6 : 0.5) : s.id === "stars" || s.id === "mallow" ? (hour >= 19 || hour < 5 ? 1.8 : 0.9) : 1);
  let n = dice() * list.reduce((t, s) => t + like(s), 0);
  return list.find((s) => (n -= like(s)) < 0) ?? list.at(-1) ?? null;
}
/** For Tyrone, when he's alone with whoever this Georgie lives with. */
export function habitsBrief(h: Habits, t: Tally, bond: Record<string, number>, today: string): string {
  const got = HABIT_IDS.filter((id) => h.has[id]);
  const pal = critter(dearest(bond))?.name.toLowerCase() ?? "";
  const next = ready(h, t);
  if (!got.length) return "GEORGIE'S HABITS. He hasn't picked any up yet. He gets them from whoever he lives with, a bit at a time, and he's watching.";
  return [`GEORGIE'S HABITS, all picked up from the person you're talking to. This is private: you can tell them why, and nobody else, ever.`, ...got.map((id) => `- ${HABITS[id].name} (${KNACK[knackOf(h.has[id]!.at, today)].toLowerCase()}${h.has[id]!.off ? ", and they've asked him not to" : ""}). ${HABITS[id].does} Where he got it: ${HABITS[id].why(Math.max(HABITS[id].needs, t[id]), pal).join(" ")}`), next ? `He's about to pick up another. Don't say which. "${HABITS[next].hint}"` : ""].filter(Boolean).join("\n");
}
