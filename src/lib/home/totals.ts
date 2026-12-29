import { homeZone } from "./zone";
/** Dates and sums for the LIVE totals page. No database in here, so the page, the server and the tests share one set of rules. */
export const MOST_DAYS = 180;
export type Span = { from: string; to: string; tz: string; days: number; /** The same number of days, just before. */ was: { from: string; to: string } };
const DAY = 86_400_000;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => day(ms(d) + n * DAY);
export const daysIn = (from: string, to: string) => Math.round((ms(to) - ms(from)) / DAY) + 1;
/** Today, where this person is. */
export const today = (tz: string, now = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
const zone = (v: unknown) => { try { return typeof v === "string" && v.length < 64 ? new Intl.DateTimeFormat("en", { timeZone: v }).resolvedOptions().timeZone : homeZone(); } catch { return homeZone(); } };
/** "from" and "to" are whole days, both included. Any 180 days you like, not only the latest. */
export function readSpan(q: { get(k: string): string | null }): Span | null {
  const [from, to] = [q.get("from") ?? "", q.get("to") ?? ""];
  if (![from, to].every((d) => /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(ms(d)) && day(ms(d)) === d)) return null;
  const days = daysIn(from, to);
  if (days < 1 || days > MOST_DAYS) return null;
  return { from, to, days, tz: zone(q.get("tz")), was: { from: addDays(from, -days), to: addDays(from, -1) } };
}
export type Sum = { lives: number; minutes: number; people: number; fresh: number; comments: number; likes: number; shares: number; follows: number; gifts: number; coins: number; givers: number; peak: number };
export type Fan = { key: string; name: string; at: string; u?: string; mini?: import("./shape").Mini; face?: string; pic?: string; coins: number; gifts: number; comments: number; likes: number; shares: number; follows: number; lives: number; best: number; score: number; last: string; fresh: boolean };
export type Totals = {
  from: string; to: string; tz: string;
  sum: Sum;
  /** The days just before, for "up 12%". Null when there's nothing back then to compare with. */
  was: Sum | null;
  days: ({ d: string } & Pick<Sum, "lives" | "minutes" | "comments" | "likes" | "follows" | "coins" | "people" | "peak">)[];
  fans: Fan[];
  gifts: { name: string; pic: string; each: number; many: number; coins: number }[];
  /** New followers, newest first. */
  joined: { name: string; at: string; u?: string; when: string }[];
  lives: { id: string; startedAt: string; minutes: number; people: number; peak: number; comments: number; likes: number; follows: number; shares: number; gifts: number; coins: number }[];
  /** How each weekday tends to go. 0 is Sunday. */
  week: { wd: number; lives: number; coins: number; people: number; peak: number }[];
  /** The first day there's anything to show, so nobody hunts for LIVEs from before he was listening. */
  since: string | null;
};
export type Sent = { id: string; at: string; name: string; handle: string; u?: string; gift: string; pic: string; each: number; many: number; coins: number; to: string | null; live: string; going: boolean };
/** What "most engaged" means. Coins aren't in it on purpose: this one's about turning up and joining in. */
export const engaged = (f: Pick<Fan, "comments" | "likes" | "shares" | "follows" | "lives">) => f.comments + f.shares * 3 + f.follows * 5 + f.lives * 5 + Math.floor(f.likes / 100);
/**
 * TikTok sells gifts in coins and pays hosts in diamonds. It doesn't publish the rate; creators report about half.
 * So coins are what we counted, and this is only ever shown as a guess.
 */
export const diamonds = (coins: number) => Math.floor(coins / 2);
/** Up or down from before, as a whole percent. Null when "before" was nothing. */
export const change = (now: number, was: number | undefined) => (was ? Math.round(((now - was) / was) * 100) : null);
const cell = (v: string | number) => { const s = String(v); const safe = /^[=+\-@\t\r]/.test(s) && typeof v === "string" ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
/** One line per gift, for a spreadsheet. */
export const csv = (rows: Sent[]) => [["When (UTC)", "Name", "TikTok", "Gift", "Coins each", "How many", "Coins", "Sent to", "LIVE"], ...rows.map((r) => [r.at, r.name, r.handle, r.gift, r.each, r.many, r.coins, r.to ?? "Host", r.live])].map((l) => l.map(cell).join(",")).join("\r\n");
