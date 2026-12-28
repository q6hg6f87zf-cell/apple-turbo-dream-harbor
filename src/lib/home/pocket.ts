/** Goals and notes: the pockets of the chat with Tyrone. The page, the server and the tests share these rules. */
export type Kind = "once" | "daily" | "weekly";
export type Goal = { id: string; title: string; kind: Kind; /** How many times: in all, a day or a week. */ target: number; due: string; done: number; /** Days or weeks in a row, counting now. */ run: number; /** Every time it's ever been ticked. */ all: number; /** The last seven days, oldest first. */ week: boolean[]; finished: string; by: "me" | "tyrone" };
export type Jot = { id: string; body: string; pinned: boolean; at: string; by: "me" | "tyrone" };
export type Pocket = { goals: Goal[]; jots: Jot[] };
export const MOST_GOALS = 30;
export const MOST_JOTS = 300;
export const MOST_JOT = 4000;
const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const shift = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
/** Monday of that week. */
export const monday = (d: string) => shift(d, -((new Date(ms(d)).getUTCDay() + 6) % 7));
export const isDay = (v: unknown): v is string => typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(ms(v)) && shift(v, 0) === v;
/** Their today, which can be a day either side of ours, and no further. */
export const readToday = (v: unknown, now = Date.now()) => { const here = new Date(now).toISOString().slice(0, 10); return isDay(v) && Math.abs(ms(v) - ms(here)) <= DAY ? v : here; };
// eslint-disable-next-line no-control-regex
const word = (v: unknown, n: number) => (typeof v === "string" ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()].slice(0, n).join("") : "");
export function readGoal(v: Record<string, unknown>): { title: string; kind: Kind; target: number; due: string | null } | null {
  const title = word(v.title, 80);
  const kind = (["once", "daily", "weekly"] as const).find((k) => k === v.kind) ?? "once";
  const n = Number(v.target);
  return title ? { title, kind, target: Number.isInteger(n) && n >= 1 && n <= (kind === "once" ? 1000 : kind === "daily" ? 20 : 50) ? n : 1, due: isDay(v.due) ? v.due : null } : null;
}
/** How a goal's going, from the days it was ticked. Missing a day only ever means the count starts again: nothing's taken away. */
export function tally(g: { kind: Kind; target: number }, ticks: { day: string; n: number }[], today: string) {
  const on = new Map(ticks.map((t) => [t.day, t.n]));
  const all = ticks.reduce((s, t) => s + t.n, 0);
  const week = Array.from({ length: 7 }, (_, i) => (on.get(shift(today, i - 6)) ?? 0) >= (g.kind === "daily" ? g.target : 1));
  if (g.kind === "once") return { done: Math.min(g.target, all), run: 0, all, week };
  const size = g.kind === "daily" ? 1 : 7;
  const start = g.kind === "daily" ? today : monday(today);
  const got = (from: string) => { let s = 0; for (let i = 0; i < size; i += 1) s += on.get(shift(from, i)) ?? 0; return s; };
  const done = got(start);
  let run = done >= g.target ? 1 : 0;
  // Today isn't over yet, so not having done it still leaves yesterday's run standing.
  for (let at = shift(start, -size), i = 0; i < 400 && got(at) >= g.target; at = shift(at, -size), i += 1) run += 1;
  return { done, run, all, week };
}
// eslint-disable-next-line no-control-regex
export const readJot = (v: unknown) => (typeof v === "string" ? [...v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\n{4,}/g, "\n\n\n").trim()].slice(0, MOST_JOT).join("") : "");
/** What Tyrone may do for them, if they ask: "daily x2 | Walk the dog". */
export function readAct(kind: string, text: string): { do: "goal"; goal: Record<string, unknown> } | { do: "note"; body: string } | { do: "tick"; title: string } | null {
  if (kind === "note") return { do: "note", body: text };
  if (kind === "done") return { do: "tick", title: text };
  const m = /^\s*(once|daily|weekly)\s*(?:x\s*(\d{1,3}))?\s*(?:by\s+(20\d\d-\d\d-\d\d))?\s*\|\s*(.+)$/i.exec(text);
  return { do: "goal", goal: m ? { kind: m[1].toLowerCase(), target: Number(m[2] ?? 1), due: m[3], title: m[4] } : { kind: "once", target: 1, title: text } };
}
