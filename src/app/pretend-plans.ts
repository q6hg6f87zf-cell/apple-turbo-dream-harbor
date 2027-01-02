import type { Someone } from "../lib/home/fire";
import { isAnswer, LASTS, readPlan, ringAt, stageOf, type Answer, type Bell, type NextPlan, type Plan } from "../lib/home/plans";

/** Plans in the practice copy. Made-up people make their minds up a few seconds after one goes up. */
type Kept = { id: number; chat: string; what(): string; gone(): boolean; p: Plan; rung: number; later: { u: string; a: Answer; t: number }[] };
const all = new Map<number, Kept>();
const put = (p: Plan, u: string, a: Answer, me: string) => { const was = p.who.find((w) => w[0] === u); if (was?.[1] === a) return; p.who = [...p.who.filter((w) => w[0] !== u), [u, a]]; if (u === me) p.my = a; };
/** Puts one in the book. `who` is everybody who's answered already, and `later` whoever's about to. */
export function planned(x: { id: number; chat: string; what(): string; gone(): boolean; at: number; ahead: Plan["ahead"]; who: Plan["who"]; me: string; later?: string[] }): Plan {
  const p: Plan = { at: new Date(x.at).toISOString(), ahead: x.ahead, my: x.who.find((w) => w[0] === x.me)?.[1] ?? null, who: x.who };
  all.set(x.id, { id: x.id, chat: x.chat, what: x.what, gone: x.gone, p, rung: ringAt(x.at, x.ahead), later: (x.later ?? []).map((u, i) => ({ u, a: (["in", "in", "maybe", "in", "no"] as const)[i % 5], t: Date.now() + 2600 + i * 1700 })) });
  return p;
}
/** Anybody who's decided by now. Says whether anybody has. */
export function decided(id: number, me: string): boolean {
  const k = all.get(id), due = k?.later.filter((l) => l.t <= Date.now()) ?? [];
  if (!k || !due.length || k.p.off) return false;
  k.later = k.later.filter((l) => l.t > Date.now());
  for (const d of due) put(k.p, d.u, d.a, me);
  return true;
}
/** What the page asked for. `line` leaves one in the chat about it. */
export function onPlan(b: Record<string, unknown>, me: string, line: (d: { at?: string; off?: true; id: number }) => void, rename: (what: string) => void): { ok: true } | { ok: false; error: string } {
  const k = all.get(Number(b.id));
  if (!k || k.p.off || Date.parse(k.p.at) < Date.now() - LASTS) return { ok: false, error: "closed" };
  if (b.do === "answer") { if (!isAnswer(b.pick)) return { ok: false, error: "closed" }; put(k.p, me, b.pick, me); return { ok: true }; }
  if (b.do === "unplan") { k.p.off = true; line({ off: true, id: k.id }); return { ok: true }; }
  const p = readPlan(b);
  if (!p) return { ok: false, error: "plan" };
  const moved = p.at !== Date.parse(k.p.at);
  Object.assign(k.p, { at: new Date(p.at).toISOString(), ahead: p.ahead, ...(moved && { moved: true }) });
  k.rung = ringAt(p.at, p.ahead);
  rename(p.what);
  if (moved) line({ at: k.p.at, id: k.id });
  return { ok: true };
}
const here = (chat?: string) => [...all.values()].filter((k) => !k.gone() && !k.p.off && (!chat || k.chat === chat)).sort((a, b) => a.p.at.localeCompare(b.p.at));
export const nextIn = (chat: string): NextPlan | null => { const k = here(chat).find((x) => stageOf(x.p, Date.now()) !== "over"); return k ? { id: k.id, what: k.what(), at: k.p.at, my: k.p.my, n: k.p.who.filter((w) => w[1] === "in").length } : null; };
export const ringing = (someone: (u: string) => Someone): Bell[] => here().filter((k) => k.p.my === "in" && k.rung < Date.now() + 120_000 && Date.parse(k.p.at) > Date.now() - 600_000).map((k) => ({ key: `${k.id}@${k.rung}`, chat: k.chat, what: k.what(), at: k.p.at, ring: new Date(k.rung).toISOString(), faces: k.p.who.filter((w) => w[1] === "in").slice(0, 4).map((w) => someone(w[0])) }));
