/** Three ways to pick a winner. Pure sums: the caller brings the dice, so the server can use real ones and the tests can load them. */
export type Style = "wheel" | "hat" | "balls";
export type Entry = { name: string; tickets: number };
/** How LIVE gifts become entries. `min` is coins in one LIVE; gifts from different LIVEs are never added together. */
export type Rule = { min: number; gift: string; each: boolean };
export type Result = {
  at: string;
  winners: string[];
  /** The wheel and the hat: every name in the order it came up. On a knockout wheel these are the ones who went out. */
  steps: string[];
  /** The balls: how many are in the drum, how many come out, what fixes who holds which numbers, and each draw. */
  balls?: { n: number; k: number; seed: string; each: number; draws: { nums: number[]; name: string | null }[] };
  entries: Entry[];
};
/** A whole number from 0 up to, not including, `n`. */
export type Dice = (n: number) => number;
export type Draw = { id: string; u: string; host: string; title: string; about: string; prize: string; style: Style; knockout: boolean; winners: number; official: boolean; rule: Rule | null; openedAt: string; closedAt: string | null; result: Result | null; mine: boolean };
export const MOST_TICKETS = 20_000;

/** One line per name, whatever case it was typed in. */
export function tidyEntries(list: Entry[]): Entry[] {
  const m = new Map<string, Entry>();
  for (const e of list) {
    const k = e.name.trim().toLowerCase();
    const was = m.get(k);
    if (was) was.tickets += e.tickets;
    else if (k && e.tickets > 0) m.set(k, { name: e.name.trim(), tickets: e.tickets });
  }
  return [...m.values()];
}
/** Takes one ticket at random. Everybody's chance is exactly their share of what's left. */
function pull(pot: Entry[], dice: Dice): string {
  let n = dice(pot.reduce((t, e) => t + e.tickets, 0));
  return pot.find((e) => (n -= e.tickets) < 0)!.name;
}
const choose = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i += 1) r = (r * (n - i)) / (i + 1); return Math.round(r); };
/** Fourteen balls, four out, 1,001 combinations: the way the NHL does it. Bigger pots get a bigger drum. */
export const drum = (tickets: number): [n: number, k: number] => ([[14, 4], [16, 5], [20, 5]] as [number, number][]).find(([n, k]) => choose(n, k) >= tickets) ?? [24, 6];
/** Who holds which numbers. Worked out from the seed alone, so anybody can check it afterwards. */
export function combos(entries: Entry[], n: number, k: number, seed: string, each: number): Map<string, string> {
  const all: string[] = [];
  const walk = (from: number, got: number[]) => { if (got.length === k) { all.push(got.join("-")); return; } for (let i = from; i <= n; i += 1) walk(i + 1, [...got, i]); };
  walk(1, []);
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  for (let i = all.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const out = new Map<string, string>();
  let at = 0;
  for (const e of entries) for (let i = 0; i < e.tickets * each; i += 1) out.set(all[at++], e.name);
  return out;
}
export function run(d: { style: Style; knockout: boolean; winners: number }, list: Entry[], dice: Dice, seed: string, now = Date.now()): Result | "empty" | "many" {
  const entries = tidyEntries(list);
  const total = entries.reduce((n, e) => n + e.tickets, 0);
  if (!entries.length) return "empty";
  if (total > MOST_TICKETS) return "many";
  const want = Math.min(d.winners, entries.length);
  const base = { at: new Date(now).toISOString(), entries };
  if (d.style === "balls") {
    const [n, k] = drum(total);
    const each = Math.floor(choose(n, k) / total);
    const held = combos(entries, n, k, seed, each);
    const draws: { nums: number[]; name: string | null }[] = [];
    const winners: string[] = [];
    while (winners.length < want && draws.length < 400) {
      const drumful = Array.from({ length: n }, (_, i) => i + 1);
      const nums = Array.from({ length: k }, () => drumful.splice(dice(drumful.length), 1)[0]);
      // Numbers nobody holds, or somebody who's already won: the balls go back in.
      const name = held.get([...nums].sort((a, b) => a - b).join("-")) ?? null;
      const fresh = name !== null && !winners.includes(name);
      draws.push({ nums, name: fresh ? name : null });
      if (fresh) winners.push(name);
    }
    return { ...base, winners, steps: [], balls: { n, k, seed, each, draws } };
  }
  const pot = entries.map((e) => ({ ...e }));
  const steps: string[] = [];
  if (d.style === "wheel" && d.knockout) {
    // Every spin knocks out one ticket. You're gone when your last one is, so more tickets really is a better chance.
    while (pot.length > want) {
      const name = pull(pot, dice);
      const e = pot.find((x) => x.name === name)!;
      e.tickets -= 1;
      steps.push(name);
      if (!e.tickets) pot.splice(pot.indexOf(e), 1);
    }
    return { ...base, winners: pot.map((e) => e.name), steps };
  }
  while (steps.length < want) {
    const name = pull(pot, dice);
    steps.push(name);
    pot.splice(pot.findIndex((e) => e.name === name), 1);
  }
  return { ...base, winners: steps, steps };
}
const word = (v: unknown, n: number) => (typeof v === "string" ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()].slice(0, n).join("") : ""); // eslint-disable-line no-control-regex
export function readRule(v: unknown): Rule | null {
  const r = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  if (!r) return null;
  const min = typeof r.min === "number" && r.min >= 1 && r.min <= 1_000_000 ? Math.trunc(r.min) : 0;
  return min ? { min, gift: word(r.gift, 40), each: r.each === true } : null;
}
export function readDraw(v: Record<string, unknown>) {
  const title = word(v.title, 80);
  const style = (["wheel", "hat", "balls"] as const).find((s) => s === v.style);
  if (!title || !style) return null;
  const n = Number(v.winners);
  return { title, style, about: word(v.about, 400), prize: word(v.prize, 120), knockout: style === "wheel" && v.knockout === true, winners: Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1, official: v.official === true, rule: readRule(v.rule) };
}
/** "Jess 3", "Jess x3", "Jess, 3" or just "Jess", one to a line. */
export function readEntries(v: unknown): Entry[] {
  if (typeof v !== "string") return [];
  return tidyEntries(v.split(/\n/).slice(0, 2000).flatMap((line) => {
    const m = /^(.*?)(?:[\s,:;]+x?\s*(\d{1,5})\s*|\s*[x×]\s*(\d{1,5})\s*)?$/i.exec(word(line, 80));
    const name = word(m?.[1], 60).replace(/[,:;]+$/, "");
    return name ? [{ name, tickets: Math.min(10_000, Math.max(1, Number(m?.[2] ?? m?.[3] ?? 1))) }] : [];
  }));
}
