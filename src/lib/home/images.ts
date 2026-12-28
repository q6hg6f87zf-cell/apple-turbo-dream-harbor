/**
 * The picture maker's rules, in one place. The page and the server both read this file, but only the server's copy decides anything.
 * The numbers can also be changed in Vercel without touching the code: see `limits()` in images.server.ts.
 */
export const SIZES = ["1k", "2k"] as const;
export type Size = (typeof SIZES)[number];
/** Pictures per person per day. Each size is counted by itself. */
export const A_DAY: Record<Size, number> = { "1k": 2, "2k": 1 };
/** When a day starts and ends: midnight here, summer and winter. */
export const RESET_ZONE = "America/Edmonton";
/** For the whole site, so a bad day can only cost so much. */
export const EVERYONE_A_DAY = 150;
/** Requests to xAI per person in 24 hours, the failed ones included, so a prompt that keeps getting refused can't be sent all night. */
export const TRIES_A_DAY = 12;
export const FIXES_AN_HOUR = 15;
export const FIXES_A_DAY = 40;
export const MOST_PROMPT = 2000;
export const MOST_ROUGH = 1000;
/** Shapes xAI takes, as [its word, our name]. "auto" is left out: the card has to know its shape before the picture comes. */
export const RATIOS = [["1:1", "Square"], ["3:4", "Portrait"], ["2:3", "Tall"], ["9:16", "Phone"], ["4:3", "Classic"], ["3:2", "Photo"], ["16:9", "Wide"]] as const;
export type Ratio = (typeof RATIOS)[number][0];

export type Quota = { remaining: Record<Size, number>; limits: Record<Size, number>; /** When the next day starts. */ resetAt: string; /** On the team, so nothing's counted. */ free: boolean };
/** Why one didn't come. The page has the words. */
export type Why = "moderated" | "prompt" | "crowded" | "asleep" | "lost" | "storage";
export type Made = { key: string; prompt: string; size: Size; ratio: Ratio; photo: string; at: string };
export type Making = { key: string; prompt: string; size: Size; ratio: Ratio; thread: string | null; at: string };

export const readSize = (v: unknown): Size | null => SIZES.find((s) => typeof v === "string" && s === v.toLowerCase()) ?? null;
export const readRatio = (v: unknown): Ratio | null => RATIOS.find((r) => r[0] === v)?.[0] ?? null;
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g;
/** What they typed, tidied. Empty if it's nothing, or longer than it may be. */
export function readPrompt(v: unknown, most = MOST_PROMPT): string {
  if (typeof v !== "string") return "";
  const s = v.replace(/\r\n?/g, "\n").replace(HIDDEN, " ").replace(/::/g, ":").replace(/\n{3,}/g, "\n\n").trim();
  return s.length > most ? "" : s;
}
export const wide = (r: string) => { const [w, h] = r.split(":").map(Number); return w > 0 && h > 0 ? w / h : 1; };

const inZone = (zone: string, now: number) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now).map((p) => [p.type, p.value])) as Record<string, string>;
/** Which day it is on the site's clock. */
export const dayIn = (zone: string, now: number) => { const p = inZone(zone, now); return `${p.year}-${p.month}-${p.day}`; };
/** The moment the next one starts. Right on the nights the clocks change, too. */
export function resetAfter(zone: string, now: number): number {
  const p = inZone(zone, now);
  const next = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day) + 1);
  // How far this place's clock is from UTC, around then. Asked twice, because the answer can change overnight.
  const off = (t: number) => { const q = inZone(zone, t); return Date.UTC(Number(q.year), Number(q.month) - 1, Number(q.day), Number(q.hour), Number(q.minute), Number(q.second)) - Math.floor(t / 1000) * 1000; };
  const guess = next - off(next);
  return next - off(guess);
}

/** How a request for a picture sits in a conversation: a line about the shape and size, then their words. */
export const pictureLine = (size: Size, ratio: Ratio, prompt: string) => `::picture ${size} ${ratio}::\n${prompt}`;
const LINE = /^::picture (1k|2k) (\d+:\d+)::\n?/;
export function pullPicture(text: string): { size: Size; ratio: Ratio; prompt: string } | null {
  const m = LINE.exec(text);
  const ratio = m && readRatio(m[2]);
  return m && ratio ? { size: m[1] as Size, ratio, prompt: text.slice(m[0].length) } : null;
}
/** For his ears. */
export const PICTURE_NOTE = `PICTURES. The site has a picture maker, under the plus in this chat, and it isn't you: you can't make or change a picture yourself, so never say you have. A line like "::picture 2k 3:4::" means they used it, and the words after it are what they asked for. "Here's your picture." after that is the picture turning up. If somebody asks you to make a picture, point them to the plus, then Picture, and offer to help with the wording. Never write a "::picture" line yourself.`;
