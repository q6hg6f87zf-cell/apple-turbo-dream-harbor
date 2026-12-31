import { CRITTERS } from "./goods";
import type { Perk } from "./tales";

/**
 * How Georgie and his critters get better at things. All of it comes from doing things together: trips, games, visits and
 * afternoons in the playground. None of it can be bought, none of it wears off, and none of it touches a score in the arcade.
 */
export const SKILLS = ["speed", "curiosity", "knowledge", "courage", "kindness"] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Record<Skill, number>;
export const NO_SKILLS: Skills = { speed: 0, curiosity: 0, knowledge: 0, courage: 0, kindness: 0 };
export const TOP_SKILL = 10;
export const TOP_KIN = 10;
/** What each one's for, and the picture that goes with it. */
export const SKILL: Record<Skill, { name: string; about: string; colour: string; icon: string }> = {
  speed: { name: "Speed", about: "Home sooner", colour: "#ff9a5a", icon: "M13 3L5 14h6l-1 7 8-11h-6z" },
  curiosity: { name: "Curiosity", about: "Better odds of a postcard", colour: "#7ad8ff", icon: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L21 21M11 8v6M8 11h6" },
  knowledge: { name: "Knowledge", about: "Finds more dust", colour: "#ffd66e", icon: "M12 6c-2-1.600-5-2-8-1.500v13c3-.5 6-.1 8 1.500 2-1.600 5-2 8-1.500v-13c-3-.5-6-.1-8 1.500zM12 6v13" },
  courage: { name: "Courage", about: "Better odds of an egg", colour: "#ff7a8a", icon: "M12 3l7 3v5c0 5-3 8.200-7 10-4-1.800-7-5-7-10V6zM9 12l2.200 2.200L15.500 10" },
  kindness: { name: "Kindness", about: "His critters grow quicker", colour: "#8fe6a4", icon: "M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.500C20 15 12 20 12 20z" },
};
/** A critter's own job, and the thing Georgie's good at that goes with it. */
export const SKILL_OF: Record<Perk, Skill> = { pace: "speed", cards: "curiosity", dust: "knowledge", luck: "courage" };

/** What the next level costs. Gentle to begin with, and never a wall. */
const step = (level: number) => 30 + 10 * level;
/** Georgie's level from everything he's ever learned, how far into it he is, and what the next one takes. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let left = Math.max(0, xp);
  let level = 0;
  while (left >= step(level) && level < SKILLS.length * TOP_SKILL) { left -= step(level); level += 1; }
  return { level, into: left, need: step(level) };
}
/** A point for every level, less what's been spent. */
export const spare = (xp: number, s: Skills) => Math.max(0, levelOf(xp).level - SKILLS.reduce((n, k) => n + s[k], 0));
/** A critter's level, 1 to 10. */
export function kinOf(xp: number): { level: number; into: number; need: number } {
  let left = Math.max(0, xp);
  let level = 1;
  while (level < TOP_KIN && left >= 20 * level) { left -= 20 * level; level += 1; }
  return { level, into: level === TOP_KIN ? 0 : left, need: level === TOP_KIN ? 0 : 20 * level };
}
/** Levels for a few of them at once, for a playground or a page. */
export const kinLevels = (kin: Record<string, number>, ids: string[]): Record<string, number> => Object.fromEntries(ids.filter((k) => k !== "none").map((k) => [k, kinOf(kin[k] ?? 0).level]));
/** What every level does to how one looks. See grow3d.js, which does the doing. */
export const LOOKS = ["New here, and all eyes", "A bit bigger", "A thicker coat, or a brighter shell", "A collar with a moon on it", "A mane, a crest or a ridge down its back", "A constellation of its own, lit up on its side", "Light in its coat, from the feet up", "Motes that follow it about", "A silver circlet set with moonstones", "A gold crown, and an eclipse behind it with its own northern lights"] as const;
/** How much more a grown critter helps than a new one: from nothing extra to half as much again. */
export const grown = (level: number) => 1 + (Math.min(TOP_KIN, Math.max(1, level)) - 1) / 18;

/** What he learns from things, before anything makes it more. */
export const LEARN = { trip: { 1: 12, 4: 28, 8: 45 } as Record<number, number>, good: 10, miss: 6, play: 5, visit: 8, map: 10, daily: 4 };
export const KIN = { trip: { 1: 12, 4: 24, 8: 36 } as Record<number, number>, good: 8, play: 5 };
export const readSkills = (v: unknown): Skills => Object.fromEntries(SKILLS.map((k) => { const n = (v as Partial<Skills> | undefined)?.[k]; return [k, typeof n === "number" && n > 0 ? Math.min(TOP_SKILL, Math.trunc(n)) : 0]; })) as Skills;
/** How long a critter's name can be. It has to fit on a sign over its head. */
export const MOST_GIVEN = 16;
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;
/** A name somebody's given a critter. Other people see it, so it's held to the same rules as a note: one tidy line, with something to say in it, and no links. */
export function readGiven(v: unknown): string {
  const s = typeof v === "string" ? [...v.replace(HIDDEN, " ").replace(/\s+/g, " ").trim()].slice(0, MOST_GIVEN).join("").trim() : "";
  return /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(s) && !/https?:|www\.|@|\b[\w-]+\.(com|net|org|gg|io|xyz|ru|link|me|co|be|tv|app|ly)\b/i.test(s) ? s : "";
}
export const readNamed = (v: unknown): Record<string, string> => Object.fromEntries(CRITTERS.flatMap((c) => { const s = readGiven((v as Record<string, unknown> | undefined)?.[c.id]); return s ? [[c.id, s]] : []; }));
/** The names of whoever's out there, and nobody else's. */
export const namesOf = (named: Record<string, string>, ids: string[]): Record<string, string> => Object.fromEntries(ids.flatMap((k) => (named[k] ? [[k, named[k]]] : [])));
export const readKin = (v: unknown): Record<string, number> => Object.fromEntries(CRITTERS.flatMap((c) => { const n = (v as Record<string, unknown> | undefined)?.[c.id]; return typeof n === "number" && n > 0 ? [[c.id, Math.trunc(n)]] : []; }));
