import { readFire, type Someone } from "./fire";

/** Making a plan in a chat: what, when, and who's coming. The shapes and the rules, shared by the page and the server. */
export type Answer = "in" | "maybe" | "no";
export const ANSWERS: readonly Answer[] = ["in", "maybe", "no"];
export const isAnswer = (v: unknown): v is Answer => ANSWERS.includes(v as Answer);
/** How long before it starts everybody who's in is reminded, in minutes. */
export const AHEAD = [0, 15, 60, 1440] as const;
export type Ahead = (typeof AHEAD)[number];
/** What's on a message that's a plan. What it's called is what the message says. */
export type Plan = { /** When it starts. Every phone shows it in its own time. */ at: string; ahead: Ahead; off?: true; /** It's been at another time. */ moved?: true; my: Answer | null; /** Everybody who's answered, in the order they did. */ who: [u: string, a: Answer][] };
/** The next one coming up in a chat, for the top of the page. `id` is the message it's on. */
export type NextPlan = { id: number; what: string; at: string; my: Answer | null; n: number };
/** A plan somebody's in on that's about to start, so the page can tell them itself. */
export type Bell = { /** The plan and when it rings. If it's moved it rings again. */ key: string; /** Which chat it's in. */ chat: string; what: string; at: string; ring: string; faces: Someone[] };

export const MOST_WHAT = 80;
/** Coming up in one chat at once. */
export const MOST_PLANS = 10;
/** It's still going on for this long after it starts, and people can still say they're in. */
export const LASTS = 2 * 3600_000;
/** A reminder that couldn't go out when it should have still goes, up to this long after the start. Later than that it's only noise. */
export const LATE_MINUTES = 20;
const MIN = 60_000, YEAR = 366 * 86_400_000;
export type Stage = "off" | "ahead" | "day" | "soon" | "now" | "over";
/** Where it's got to. "day" is the same day or the last twelve hours, when it starts counting down, and "soon" is the last hour. */
export function stageOf(p: Pick<Plan, "at" | "off">, now: number): Stage {
  const t = Date.parse(p.at), left = t - now;
  if (p.off) return "off";
  if (left <= 0) return left > -LASTS ? "now" : "over";
  if (left <= 60 * MIN) return "soon";
  return left <= 12 * 60 * MIN || new Date(t).toDateString() === new Date(now).toDateString() ? "day" : "ahead";
}
/** What they asked for, tidied. Null if there's no name to it, or the time's gone by or is further off than a year. */
export function readPlan(v: Record<string, unknown>, now = Date.now()): { what: string; at: number; ahead: Ahead } | null {
  const what = readFire(v.what, MOST_WHAT).replace(/\s+/g, " ").trim();
  const at = typeof v.at === "string" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v.at) ? Date.parse(v.at) : NaN;
  const ahead = AHEAD.find((a) => a === v.ahead);
  return what && ahead !== undefined && at > now && at < now + YEAR ? { what, at: Math.floor(at / MIN) * MIN, ahead } : null;
}
/** When to remind them. If that's already gone by, it's when it starts. */
export const ringAt = (at: number, ahead: Ahead, now = Date.now()) => (at - ahead * MIN > now + MIN ? at - ahead * MIN : at);
/** What the server hands over, tidied. */
export function readKept(v: unknown): Plan | undefined {
  const p = v as { at?: unknown; ahead?: unknown; off?: unknown; moved?: unknown; my?: unknown; who?: unknown } | null;
  if (!p || typeof p.at !== "string") return undefined;
  return { at: new Date(p.at).toISOString(), ahead: AHEAD.find((a) => a === Number(p.ahead)) ?? 15, ...(p.off ? { off: true as const } : {}), ...(p.moved ? { moved: true as const } : {}), my: isAnswer(p.my) ? p.my : null, who: Array.isArray(p.who) ? (p.who as Plan["who"]) : [] };
}
export const said = (p: Plan, a: Answer) => p.who.filter((w) => w[1] === a).map((w) => w[0]);

const LINES = {
  en: { now: "{0}'s plan is starting now", ahead: "{0}'s plan starts {1}", mine: "Your plan is starting now", mineAhead: "Your plan starts {1}" },
  es: { now: "El plan de {0} empieza ahora", ahead: "El plan de {0} empieza {1}", mine: "Tu plan empieza ahora", mineAhead: "Tu plan empieza {1}" },
  fr: { now: "Le plan de {0} commence maintenant", ahead: "Le plan de {0} commence {1}", mine: "Ton plan commence maintenant", mineAhead: "Ton plan commence {1}" },
};
/** "in 15 minutes", in somebody's own language, to the nearest thing worth saying. */
export function inAWhile(ms: number, lang: string): string {
  const m = Math.max(1, Math.round(ms / MIN));
  const f = new Intl.RelativeTimeFormat(lang, { numeric: "always" });
  return m < 90 ? f.format(m, "minute") : m < 36 * 60 ? f.format(Math.round(m / 60), "hour") : f.format(Math.round(m / 1440), "day");
}
/** What a phone says when it's nearly time. Never what the plan is: a lock screen's not private. */
export function bellWords(name: string, mine: boolean, left: number, lang: string): string {
  const l = Object.hasOwn(LINES, lang) ? (lang as keyof typeof LINES) : "en";
  const say = LINES[l][left < MIN ? (mine ? "mine" : "now") : mine ? "mineAhead" : "ahead"];
  return say.replace("{0}", () => name).replace("{1}", () => inAWhile(left, l));
}
