/** Three ways to pick a winner. Pure sums: the caller brings the dice, so the server can use real ones and the tests can load them. */
export type Style = "wheel" | "hat" | "balls";
/** `id` is the person, whatever they're called today. `at` is their TikTok name, `u` their page here if they have one, `live` came in by itself. */
export type Entry = { id?: string; name: string; tickets: number; at?: string; u?: string; live?: boolean };
/** How a LIVE fills the list. `min` is coins in one LIVE, 0 for no gift rule; different LIVEs are never added together. `word` gets anybody who says it one entry, for free. `site` leaves out anybody with no account here, for prizes only somebody here could use. */
export type Rule = { min: number; gift: string; each: boolean; word: string; site?: boolean };
/** The list, frozen, and for the balls who holds what: `each` combinations an entry, of `k` balls out of `n`. */
export type Deal = { at: string; entries: Entry[]; seed: string; n: number; k: number; each: number; /** How many times it was opened up again before this. */ again: number; /** 2 since the balls only ever land on numbers somebody holds. Without it, the way it was before, so an old draw still checks out. */ v?: 2 };
export type Result = {
  at: string;
  /** When the show starts, for everybody at once, and how long it runs, in seconds. */
  starts: string;
  long: number;
  winners: string[];
  /** The wheel and the hat: every name in the order it came up. On a knockout wheel these are the ones who went out. */
  steps: string[];
  balls?: { draws: { nums: number[]; name: string | null }[] };
  /** What picked it. Secret until now; its fingerprint has been on show since the draw was made. */
  secret: string;
};
/** A whole number from 0 up to, not including, `n`. */
export type Dice = (n: number) => number;
export type Draw = { id: string; u: string; host: string; title: string; about: string; prize: string; style: Style; knockout: boolean; winners: number; official: boolean; seen: boolean; rule: Rule | null; openedAt: string; closedAt: string | null; sentAt: string | null; seal: string; deal: Deal | null; result: Result | null; mine: boolean; /** On the list of draws: whether you were in it, and whether you won. */ you?: "in" | "won" };
export const MOST_TICKETS = 20_000;

/** SHA-256, small and plain, so the server and any browser work out the very same thing. */
export function sha256(text: string): string {
  const b = [...new TextEncoder().encode(text)];
  const bits = b.length * 8;
  b.push(0x80);
  while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i -= 1) b.push(Math.floor(bits / 2 ** (i * 8)) & 255);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Array<number>(64);
  const r = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let at = 0; at < b.length; at += 64) {
    for (let i = 0; i < 64; i += 1) {
      if (i < 16) w[i] = (b[at + i * 4] << 24) | (b[at + i * 4 + 1] << 16) | (b[at + i * 4 + 2] << 8) | b[at + i * 4 + 3];
      else { const [p, q] = [w[i - 15], w[i - 2]]; w[i] = (w[i - 16] + (r(p, 7) ^ r(p, 18) ^ (p >>> 3)) + w[i - 7] + (r(q, 17) ^ r(q, 19) ^ (q >>> 10))) | 0; }
    }
    let [A, B, C, D, E, F, G, H] = h;
    for (let i = 0; i < 64; i += 1) {
      const x = (H + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0;
      const y = ((r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0;
      [H, G, F, E, D, C, B, A] = [G, F, E, (D + x) | 0, C, B, A, (x + y) | 0];
    }
    [A, B, C, D, E, F, G, H].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
}
const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
/** Dice made from the secret and the locked list. Fair to the last ticket: a roll that would favour the low numbers is thrown again. */
export function loaded(secret: string, seed: string): Dice {
  let i = 0;
  let pool: number[] = [];
  return (n) => {
    const top = Math.floor(4294967296 / n) * n;
    for (;;) {
      if (!pool.length) { const h = sha256(`${secret}:${seed}:${i++}`); pool = Array.from({ length: 8 }, (_, j) => parseInt(h.slice(j * 8, j * 8 + 8), 16)); }
      const v = pool.shift()!;
      if (v < top) return v % n;
    }
  };
}

/** One line per person. Two people called Jess stay two people, and get told apart; one Jess whose gifts and typed entries both count is still one. */
export function tidyEntries(list: Entry[]): Entry[] {
  const m = new Map<string, Entry>();
  for (const e of list) {
    const name = e.name.trim();
    const k = e.id ?? `n:${name.toLowerCase()}`;
    const was = m.get(k);
    if (was) { was.tickets += e.tickets; if (e.at) was.at ??= e.at; if (e.u) was.u ??= e.u; if (e.live) was.live = true; }
    else if (name && e.tickets > 0) m.set(k, { ...e, name });
  }
  const used = new Set<string>();
  const twice = new Map<string, number>();
  for (const e of m.values()) twice.set(e.name.toLowerCase(), (twice.get(e.name.toLowerCase()) ?? 0) + 1);
  for (const e of m.values()) {
    let as = twice.get(e.name.toLowerCase())! > 1 && e.at ? `${e.name} (@${e.at})` : e.name;
    for (let i = 2; used.has(as.toLowerCase()); i += 1) as = `${e.name} (${i})`;
    used.add(as.toLowerCase());
    e.name = as;
  }
  return [...m.values()];
}
/** Takes one ticket at random. Everybody's chance is exactly their share of what's left. */
function pull(pot: Entry[], dice: Dice): string {
  let n = dice(pot.reduce((t, e) => t + e.tickets, 0));
  return pot.find((e) => (n -= e.tickets) < 0)!.name;
}
const choose = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i += 1) r = (r * (n - i)) / (i + 1); return Math.round(r); };
/** Five balls out of sixteen: 4,368 ways it can go. A really big draw gets twenty-four balls, so there's still a set for every entry. */
export const drum = (tickets: number): [n: number, k: number] => [tickets <= choose(16, 5) ? 16 : 24, 5];
/** Who holds which numbers. Worked out from the locked list alone, so anybody can check it. */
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
/** Everybody's own numbers, by name, each written "3-7-12". */
export function hands(d: Deal): Map<string, string[]> {
  const out = new Map<string, string[]>(d.entries.map((e) => [e.name, []]));
  if (d.n) for (const [nums, name] of combos(d.entries, d.n, d.k, d.seed, d.each)) out.get(name)!.push(nums);
  return out;
}
/** How many of a combination's numbers are among the balls. */
export const hits = (combo: string, balls: number[]) => combo.split("-").filter((x) => balls.includes(Number(x))).length;
const listed = (entries: Entry[]) => entries.map((e) => `${e.name}\t${e.tickets}`).join("\n");
/** Closes the list and deals the numbers. Everything in here can be shown to everybody before a single ball drops. */
export function lock(style: Style, list: Entry[], seal: string, again = 0, now = Date.now()): Deal | "empty" | "many" {
  const entries = tidyEntries(list);
  const total = entries.reduce((n, e) => n + e.tickets, 0);
  if (!entries.length) return "empty";
  if (total > MOST_TICKETS) return "many";
  const [n, k] = style === "balls" ? drum(total) : [0, 0];
  return { at: new Date(now).toISOString(), entries, seed: sha256(`${seal}\n${listed(entries)}`), n, k, each: n ? Math.floor(choose(n, k) / total) : 0, again, ...(n && { v: 2 as const }) };
}
type How = { style: Style; knockout: boolean; winners: number };
/** The draw itself. Everything follows from the locked list and the secret, so it comes out the same for anybody who works it out again. */
export function play(d: How, deal: Deal, secret: string): Pick<Result, "winners" | "steps" | "balls"> {
  const dice = loaded(secret, deal.seed);
  const { entries } = deal;
  const want = Math.min(d.winners, entries.length);
  if (d.style === "balls") {
    const held = combos(entries, deal.n, deal.k, deal.seed, deal.each);
    const draws: { nums: number[]; name: string | null }[] = [];
    const winners: string[] = [];
    if (deal.v === 2) {
      // Every set anybody holds is as likely as every other, and a set nobody holds can't come up, so no go is ever wasted.
      let left = [...held];
      while (winners.length < want) {
        const [set, name] = left[dice(left.length)];
        const nums = set.split("-").map(Number);
        for (let i = nums.length - 1; i > 0; i -= 1) { const j = dice(i + 1); [nums[i], nums[j]] = [nums[j], nums[i]]; }
        draws.push({ nums, name });
        winners.push(name);
        left = left.filter(([, who]) => who !== name);
      }
      return { winners, steps: [], balls: { draws } };
    }
    while (winners.length < want && draws.length < 400) {
      const drumful = Array.from({ length: deal.n }, (_, i) => i + 1);
      const nums = Array.from({ length: deal.k }, () => drumful.splice(dice(drumful.length), 1)[0]);
      // Numbers nobody holds, or somebody who's already won: the balls go back in.
      const name = held.get([...nums].sort((a, b) => a - b).join("-")) ?? null;
      const fresh = name !== null && !winners.includes(name);
      draws.push({ nums, name: fresh ? name : null });
      if (fresh) winners.push(name);
    }
    return { winners, steps: [], balls: { draws } };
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
    return { winners: pot.map((e) => e.name), steps };
  }
  while (steps.length < want) {
    const name = pull(pot, dice);
    steps.push(name);
    pot.splice(pot.findIndex((e) => e.name === name), 1);
  }
  return { winners: steps, steps };
}
/** Seconds of countdown before the show, so everybody watching has time to look up. */
export const COUNTDOWN = 8;
/** One go at the balls, in seconds from when the show starts: when each ball's picked, how long its ride down is, when the winner's named, and when it's over. */
export type Go = { start: number; picks: number[]; ride: number; named: number; end: number };
/** The last ball takes its time. When there's a string of winners the later goes move along, and a go nobody won moves quicker still. */
export function ballBeats(draws: { name: string | null }[], k: number): Go[] {
  let at = 0;
  return draws.map(({ name }, g) => {
    const s = (g === 0 ? (draws.length > 3 ? 0.85 : 1) : draws.length > 7 ? 0.42 : draws.length > 4 ? 0.55 : 0.74) * (name ? 1 : 0.45);
    const start = at;
    const lead = start + (g ? 2.2 : 1.6) * s;
    const picks = Array.from({ length: k }, (_, j) => lead + j * 3.1 * s + (j === k - 1 && k > 1 ? 3.7 * s : 0));
    const ride = 2.7 * s;
    const named = picks[k - 1] + ride + 0.3;
    at = named + (g === draws.length - 1 ? 4.6 : 3.4 * Math.max(0.6, s));
    return { start, picks, ride, named, end: at };
  });
}
const LAST = [[6.4, 2], [4.8, 1.6], [3.9, 1.4], [3.3, 1.3], [2.8, 1.2], [2.4, 1.1], [2.1, 1]];
/** The wheel, spin by spin: how long it turns and how long it rests on the name. A knockout ends with whoever's left having it to themselves. */
export function wheelBeats(steps: number, knockout: boolean): { spins: { spin: number; hold: number }[]; last: number } {
  if (!knockout) return { spins: Array.from({ length: steps }, (_, i) => ({ spin: i ? 4.6 : 6.2, hold: 2.2 })), last: 0.4 };
  const rest = steps - LAST.length;
  const q = rest > 0 ? Math.min(2.8, 20 / rest) : 0;
  return { spins: Array.from({ length: steps }, (_, i) => { const [spin, hold] = LAST[steps - 1 - i] ?? [q * 0.64, q * 0.36]; return { spin, hold }; }), last: 3.6 };
}
export function howLong(d: How, r: Pick<Result, "steps" | "balls">, k: number): number {
  if (r.balls) return ballBeats(r.balls.draws, k).at(-1)?.end ?? 0;
  if (d.style === "hat") return 1.7 + r.steps.length * 3;
  const b = wheelBeats(r.steps.length, d.knockout);
  return b.spins.reduce((t, x) => t + x.spin + x.hold, b.last);
}
export function run(d: How, deal: Deal, secret: string, now = Date.now()): Result {
  const got = play(d, deal, secret);
  return { at: new Date(now).toISOString(), starts: new Date(now + COUNTDOWN * 1000).toISOString(), long: Math.ceil(howLong(d, got, deal.k)), ...got, secret };
}
/** The show's over: safe to say who won. */
export const shown = (r: Result, now = Date.now()) => now >= Date.parse(r.starts) + r.long * 1000;
/** Does the whole thing over again from what's public, and says which parts hold up. */
export function check(d: How & { seal: string; deal: Deal | null; result: Result | null }): { seal: boolean; list: boolean; result: boolean } {
  if (!d.deal || !d.result) return { seal: false, list: false, result: false };
  const again = play(d, d.deal, d.result.secret);
  const flat = (r: Pick<Result, "winners" | "steps" | "balls">) => JSON.stringify([r.winners, r.steps, r.balls?.draws.map((x) => [x.nums, x.name]) ?? null]);
  return { seal: sha256(d.result.secret) === d.seal, list: sha256(`${d.seal}\n${listed(d.deal.entries)}`) === d.deal.seed, result: flat(again) === flat(d.result) };
}
const word = (v: unknown, n: number) => (typeof v === "string" ? [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim()].slice(0, n).join("") : ""); // eslint-disable-line no-control-regex
export function readRule(v: unknown): Rule | null {
  const r = (v && typeof v === "object" ? v : null) as Record<string, unknown> | null;
  if (!r) return null;
  const min = typeof r.min === "number" && r.min >= 1 && r.min <= 1_000_000 ? Math.trunc(r.min) : 0;
  const say = word(r.word, 24).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim();
  return min || say ? { min, gift: min ? word(r.gift, 40) : "", each: min > 0 && r.each === true, word: say, ...(r.site === true && { site: true }) } : null;
}
export function readDraw(v: Record<string, unknown>) {
  const title = word(v.title, 80);
  const style = (["wheel", "hat", "balls"] as const).find((s) => s === v.style);
  if (!title || !style) return null;
  const n = Number(v.winners);
  return { title, style, about: word(v.about, 400), prize: word(v.prize, 120), knockout: style === "wheel" && v.knockout === true, winners: Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1, official: v.official === true, seen: v.seen !== false, rule: readRule(v.rule) };
}
/** "Jess 3", "@jess x3", "Jess, 3" or just "Jess", one to a line. */
export function readEntries(v: unknown): Entry[] {
  if (typeof v !== "string") return [];
  return tidyEntries(v.split(/\n/).slice(0, 2000).flatMap((line) => {
    const m = /^(.*?)(?:[\s,:;]+x?\s*(\d{1,5})\s*|\s*[x×]\s*(\d{1,5})\s*)?$/i.exec(word(line, 80));
    const name = word(m?.[1], 60).replace(/[,:;]+$/, "");
    const at = /^@([\w.]{2,24})$/.exec(name)?.[1].toLowerCase();
    return name ? [{ ...(at && { id: `h:${at}`, at }), name, tickets: Math.min(10_000, Math.max(1, Number(m?.[2] ?? m?.[3] ?? 1))) }] : [];
  }));
}
