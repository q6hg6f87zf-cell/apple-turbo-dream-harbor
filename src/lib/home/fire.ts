import type { Backdrop, Badge } from "./backdrop";
import type { Gif } from "./gifs";
import type { Ink, Mini } from "./shape";

/** The campfire's shapes and rules, shared by the page and the server. */
export const MARKS = ["heart", "laugh", "moon", "fire", "wow"] as const;
export type Mark = (typeof MARKS)[number];
export type Someone = { u: string; name: string; mini: Mini; face?: string };
export type Said = {
  id: number;
  at: string;
  body: string;
  gone: boolean;
  thinking: boolean;
  mine: boolean;
  /** Null is Tyrone. */
  from: (Someone & { ink: Ink; owner: boolean; /** The colour they talk in, and the role that counts most. */ bubble?: string; role?: Badge }) | null;
  re: { id: number; name: string; body: string } | null;
  marks: Partial<Record<Mark, [count: number, mine: boolean]>>;
  edited?: boolean;
  pinned?: boolean;
  media?: { id: string; kind: "photo" | "voice" | "file" | "video"; w: number; h: number; seconds: number; name?: string; bytes?: number };
  sticker?: { id: string; media: string; name: string };
  gif?: Gif;
  poll?: Poll;
  /** Where Tyrone looked, when he went and checked. */
  places?: string[];
  /** Something being celebrated: the page words it in the reader's own language. */
  event?: Cheer;
};
export type Poll = { id: string; question: string; options: { text: string; votes: number; mine: boolean }[]; voters: number; many: boolean; secret: boolean; endsAt: string; over: boolean };
export type Cheer = { kind: "club" | "lives" | "streak" | "critters" | "legendary" | "birthday" | "event" | "soon" | "draw" | "poll" | "welcome" | "episode"; u?: string; name?: string; n?: number; what?: string; more?: string; /** The newcomer's Georgie, as he looked walking in. */ mini?: Mini };
export type Sticker = { id: string; media: string; name: string; by: string; mine: boolean };
export type Fire = { /** What Brent's put up behind it, or what the calendar has. Null is just the fire. */ back: Backdrop | null; auto: boolean; pinned: Said | null; said: Said[]; rev: number; here: { n: number; faces: Someone[] } };
export const MOST_SAID = 800;

// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;
const LINK = /\b(?:https?:\/\/)?((?:[\w-]+\.)+(?:com|net|org|gg|io|xyz|ru|link|me|co|be|tv|app|dev|info|biz|shop|top|site|online|ca|uk|us|ly))\b[^\s]*/gi;
const FINE = /(^|\.)(tiktok\.com|youtube\.com|youtu\.be|spotify\.com|thehollowrealm\.com)$/i;
/** What they typed, tidied. Empty if there's nothing left, or it has a link to somewhere strange in it. */
export function readFire(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = [...v.replace(/\r\n?/g, "\n").replace(HIDDEN, "").replace(/\n{3,}/g, "\n\n").trim()].slice(0, MOST_SAID).join("");
  for (const m of s.matchAll(LINK)) if (!FINE.test(m[1])) return "";
  return s;
}
const plain = (v: unknown, n: number) => (typeof v === "string" ? [...v.replace(HIDDEN, " ").replace(/\s+/g, " ").trim()].slice(0, n).join("") : "");
export const POLL_TIMES = [5, 15, 60, 360, 1440, 4320, 10_080];
export function readPoll(v: Record<string, unknown>) {
  const question = plain(v.question, 200);
  const options = [...new Set((Array.isArray(v.options) ? v.options : []).map((o) => plain(o, 80)).filter(Boolean))].slice(0, 6);
  const minutes = POLL_TIMES.find((m) => m === v.minutes);
  return question && options.length > 1 && minutes ? { question, options, minutes, many: v.many === true, secret: v.secret === true } : null;
}
/** From tyrone-bot src/utils/conversationRuntime.js, CLOSE. */
const CLOSE = /^(?:good ?night|bye|later|dismissed|you can go|that'?s all|thanks|thank you|thanks[ ,]+that'?s all)(?:[ ,]+tyrone)?[.!? ]*$/i;
/** Does Tyrone answer? He does when he's named, when they reply to him, or while they're still talking to him. */
export function summons(text: string, { toTyrone = false, talking = false } = {}): boolean {
  if (/(^|[^\p{L}\p{N}])@?tyrone(bot)?(?=$|[^\p{L}\p{N}])/iu.test(text)) return true;
  if (CLOSE.test(text)) return false;
  // Somebody else's name on it means it isn't for him.
  return toTyrone || (talking && !/(^|\s)@\w/.test(text));
}
