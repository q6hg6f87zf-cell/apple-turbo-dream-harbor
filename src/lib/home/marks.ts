import { CRITTERS } from "./goods";

/**
 * Everything somebody can put on a campfire message. The plain ones are emoji, so they look the way they do on that person's own
 * phone. Georgie's are pictures (scripts/mark-pics.js), and critters are the ones in their own collection.
 */
export type Mark = string;
export type Sort = "georgie" | "faces" | "hands" | "things" | "critters";
export type Marked = { k: Mark; sort: Sort; /** What it's called, and what the search looks through. */ name: string; e?: string; pic?: string };
const row = (sort: Sort, list: string): Marked[] => list.split("|").map((x) => { const [k, e, name] = x.trim().split(/\s+(.*?)\s+(.*)/s); return { k, sort, e, name }; });
const georgie = (list: string): Marked[] => list.split("|").map((x) => { const [k, name] = x.trim().split(/\s+(.*)/s); return { k: `g:${k}`, sort: "georgie" as const, name, pic: `/marks/${k}.webp` }; });
export const MARKS: Marked[] = [
  ...georgie("love Georgie in love|laugh Georgie laughing|wow Georgie amazed|cry Georgie crying|party Georgie partying|cool Georgie being cool|wink Georgie winking|stars Georgie starstruck|moon Georgie moonstruck|sleepy Georgie asleep|dizzy Georgie dizzy|cross Georgie cross"),
  { k: "t:tyrone", sort: "georgie", name: "Tyrone", pic: "/icons/tyrone.webp" },
  ...row("faces", "heart ❤️ Love|laugh 😂 Ha|wow 😮 Wow|smile 😊 Smile|rofl 🤣 Rolling about|hearteyes 😍 Smitten|grin 😁 Grin|shades 😎 Cool|winks 😉 Wink|cowboy 🤠 Howdy|partying 🥳 Party time|starry 🤩 Amazing|think 🤔 Thinking|sweat 😅 Phew|cry 😢 Sad|sob 😭 Sobbing|please 🥺 Pretty please|hug 🤗 Hug|mind 🤯 Mind blown|shush 🤫 Our secret|roll 🙄 Eye roll|huff 😤 Hmph|asleep 😴 Sleepy|skull 💀 I'm dead|robot 🤖 Robot"),
  ...row("hands", "yes 👍 Yes|clap 👏 Bravo|hooray 🙌 Hooray|thanks 🙏 Thank you|okay 👌 Perfect|wave 👋 Hello|bump 👊 Fist bump|strong 💪 Strong|luck 🤞 Good luck|deal 🤝 Deal|eyes 👀 Watching|tick ✅ Done"),
  ...row("things", "moon 🌙 Moon|fire 🔥 Fire|star ⭐ Star|sparkle ✨ Sparkles|hundred 💯 Spot on|rocket 🚀 Rocket|tada 🎉 Hooray for you|gift 🎁 Gift|trophy 🏆 Champion|crown 👑 Royalty|rose 🌹 Rose|sun ☀️ Sunshine|snow ❄️ Snow|rainbow 🌈 Rainbow|maple 🍁 Maple leaf|coffee ☕ Coffee|popcorn 🍿 Popcorn|pizza 🍕 Pizza|cake 🎂 Cake|music 🎵 Music|game 🎮 Game on|green 💚 Green heart|blue 💙 Blue heart|purple 💜 Purple heart|gold 💛 Yellow heart|broken 💔 Broken heart"),
  ...CRITTERS.map((c): Marked => ({ k: `c:${c.id}`, sort: "critters", name: c.name, pic: `/critters/face/${c.id}.webp` })),
];
const BY = new Map(MARKS.map((m) => [m.k, m]));
export const markAt = (k: unknown): Marked | null => (typeof k === "string" ? BY.get(k) ?? null : null);
/** The row that comes up first, until they pick their own. */
export const START_SIX: Mark[] = ["heart", "laugh", "fire", "moon", "g:wow", "clap"];
export const SIX = 6;
export function readSix(v: unknown): Mark[] {
  const l = Array.isArray(v) ? [...new Set(v.filter((k): k is Mark => Boolean(markAt(k))))].slice(0, SIX) : [];
  return l.length === SIX ? l : [];
}
/** How many different ones a message can hold, and how many of those can be one person's. */
export const MOST_KINDS = 20;
export const MOST_EACH = 6;
/** A critter's yours to use once you've met it. */
export const mayUse = (k: Mark, met: Record<string, number>, owner: boolean) => !k.startsWith("c:") || owner || Boolean(met[k.slice(2)]);
/** What Tyrone can put on somebody's message himself. */
export const HIS: Mark[] = ["heart", "laugh", "moon", "fire", "wow", "cowboy", "clap", "yes", "hug", "luck", "hundred", "star", "tada", "coffee", "maple", "strong", "eyes", "trophy", "rose", "hooray"];
export const hisMark = (v: unknown): Mark | null => { const k = String(v ?? "").trim().toLowerCase(); return HIS.includes(k) ? k : null; };
/** The ones on a message, in the order they first turned up, so nothing moves under anybody's thumb. */
export type Tally = Record<Mark, [count: number, mine: boolean, order?: number, /** How many were held down for a big one, when somebody else last did, and whether yours was. */ big?: number, last?: number, mineBig?: boolean]>;
/** Holding a reaction down sends a big one, over everybody's screen. A few at a time, so it stays a treat. */
export const BIG = { few: 6, minutes: 10, day: 60 };
/** The newest big one on a page that hasn't been shown yet, and when it was. `at` is in thousandths of a second. */
export function freshBig(all: { id: number; gone?: boolean; marks: Tally }[], since: number): { id: number; k: Mark; at: number } | null {
  let top: { id: number; k: Mark; at: number } | null = null;
  for (const s of all) if (!s.gone) for (const [k, m] of Object.entries(s.marks)) if (markAt(k) && m[4] && m[4] > since && m[4] > (top?.at ?? 0)) top = { id: s.id, k, at: m[4] };
  return top;
}
export const inOrder = (t: Tally): Mark[] => Object.keys(t).filter((k) => markAt(k)).sort((a, b) => (t[a][2] ?? 0) - (t[b][2] ?? 0) || (a < b ? -1 : 1));
