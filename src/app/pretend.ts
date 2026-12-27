import { play, readBag, statsOf, type Act, type Facts } from "../lib/home/bag";
import { DROP_MINUTES, type Drop } from "../lib/home/drops";
import { MARKS, readFire, summons, type Fire, type Mark, type Said } from "../lib/home/fire";
import { readRing, type Ring } from "../lib/home/rings";
import type { Standing } from "../lib/home/shape";
import type { Board, BoardRow, Category, Period } from "../lib/squad/contract";
import { stage, type Club, type Done, type Reply } from "./api";
import { MADE_UP } from "./made-up";
import { MOON, pick } from "./voice";

/**
 * The practice copy's half of everything the server does for real: the same rules, played out in this browser with
 * made-up people. Nothing here runs on the real site.
 */
export const STANDING: Standing = { points: 1240, lives: 12, rank: 6, squadRank: 5, week: { points: 86, rank: 4 } };
const state: { drop: Drop | null; live: boolean; said: Said[]; next: number; rings: { ring: Ring; blob: Blob; url: string }[]; bits: { id: string; ring: unknown; parts: Uint8Array[] } | null; edits: Record<string, Partial<Ring>> } = { drop: null, live: false, said: [], next: 100, rings: [], bits: null, edits: {} };
const facts = (): Facts => ({ points: STANDING.points, lives: STANDING.lives, sessions: ["practice-live"], drop: state.drop && state.drop.until > Date.now() ? state.drop.id : null, owner: Boolean(stage.read()?.owner), seed: stage.read()?.username ?? "" });
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const someone = (u: string) => { const d = MADE_UP.find((m) => m.dot.u === u)!.dot; return { u: d.u, name: d.name, mini: d.mini, ink: d.ink, owner: d.owner }; };
const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const line = (u: string | null, body: string, m: number, more: Partial<Said> = {}): Said => ({ id: (state.next += 1), at: ago(m), body, gone: false, thinking: false, mine: false, from: u ? someone(u) : null, re: null, marks: {}, ...more });
function room(): Said[] {
  if (!state.said.length) {
    state.said.push(line("juniper", "Morning everybody. Who's got the coffee on?", 64), line("tuck", "Already on my third cup.", 61, { marks: { laugh: [3, false] } }), line("maple_jo", "Tyrone, is it a two-cup day or a three-cup day?", 58));
    const q = state.said[2];
    state.said.push(line(null, "Three, partner. I don't drink it and I can tell. Your spoon's been in the same mug since sunrise, Maple Jo.", 57, { re: { id: q.id, name: "Maple Jo", body: q.body }, marks: { laugh: [4, false], fire: [1, false] } }), line("wren", "Hatched an Aurora Moth last night. I'm never being humble again.", 22, { marks: { wow: [2, false], moon: [2, false] } }), line("bayou", "@wren screenshot or it didn't happen", 20));
  }
  return state.said;
}
const answers = (t: string) => (/joke/i.test(t) ? "One wheel walks into a bar. That's the joke, partner. It was a short trip." : /how are|you up|you good/i.test(t) ? "Running warm, partner. One valve's ticking and I've decided it's a personality." : pick("practice", MOON.practice));

export const pretend = {
  club: (): Club => ({ bag: readBag(stage.read()?.bag), facts: facts(), said: room().at(-1)?.id ?? 0 }),
  stats: () => statsOf(readBag(stage.read()?.bag), facts()),
  async act(a: Act): Promise<Done> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const r = play(readBag(k.bag), a, facts(), Date.now(), Math.random());
    if (r.ok) stage.write({ ...k, bag: r.bag });
    return r;
  },
  board(period: Period, category: Category): Board {
    const big = { live: 0.02, today: 0.03, week: 0.12, month: 0.4, all: 1.6 }[period];
    const much = { points: 1000, comments: 1400, likes: 90_000, shares: 120, lives: period === "all" ? 30 : period === "month" ? 14 : period === "week" ? 5 : 1 }[category];
    const k = stage.read();
    const all = [...MADE_UP.slice(1).map((m, i) => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini, face: undefined as string | undefined, me: false, n: ((i * 37 + period.length * 13 + category.length * 5) % 41) / 41 + 0.25 })), ...(k ? [{ u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, me: true, n: 0.775 }] : [])]
      .map((x) => ({ ...x, value: Math.max(1, category === "lives" ? Math.ceil(x.n * much * 0.8) : period === "all" && category === "points" && x.me ? STANDING.points : Math.round(x.n * much * big)) })).sort((a, b) => b.value - a.value);
    const rows = all.map((x, i): BoardRow => ({ key: x.u, name: x.name, value: x.value, rank: all.findIndex((y) => y.value === x.value) + 1, movement: category === "points" ? [2, 0, -1, 1, 0, -2, 0][i % 7] || null : null, me: x.me, u: x.u, mini: x.mini, face: x.face }));
    return { period, category, label: "", people: rows.length, updatedAt: new Date().toISOString(), rows, me: rows.find((r) => r.me) ?? null };
  },
  fire: (): Fire => ({ said: room().map((s) => ({ ...s })), rev: Date.now(), here: { n: 4, faces: ["juniper", "wren", "bayou"].map(someone) } }),
  async onFire(b: { do: string; id?: number; text?: string; to?: number | null; mark?: Mark; on?: boolean }): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const all = room();
    const at = all.find((s) => s.id === b.id);
    if (b.do === "say") {
      const body = readFire(b.text);
      if (!body) return { ok: false, error: "text" };
      const re = all.find((s) => s.id === b.to);
      const last = all.at(-1);
      const me = { u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, ink: k.look.ink, owner: Boolean(k.owner) };
      const s = line(null, body, 0, { mine: true, from: me, re: re ? { id: re.id, name: re.from?.name ?? "Tyrone", body: re.body } : null });
      all.push(s);
      return { ok: true, id: s.id, woke: summons(body, { toTyrone: Boolean(re && !re.from), talking: Boolean(last && !last.from) }) };
    }
    if (!at) return { ok: false, error: "nobody" };
    if (b.do === "wake") {
      const s = line(null, "", 0, { thinking: true, re: { id: at.id, name: at.from?.name ?? "", body: at.body } });
      all.push(s);
      await wait(1600);
      Object.assign(s, { thinking: false, body: answers(at.body) });
    }
    if (b.do === "drop") Object.assign(at, { gone: true, body: "", marks: {} });
    if (b.do === "mark" && MARKS.includes(b.mark!)) {
      const [n, mine] = at.marks[b.mark!] ?? [0, false];
      const next = n + (b.on === mine ? 0 : b.on ? 1 : -1);
      if (next > 0) at.marks[b.mark!] = [next, Boolean(b.on)];
      else delete at.marks[b.mark!];
    }
    return { ok: true };
  },
  async rings(): Promise<Ring[]> {
    const shipped: Ring[] = [
      { id: "harvest-moon", name: "Harvest Moon", about: "", shelf: "", mime: "image/webp", side: 1254, bytes: 433214, sha: "659bb8d2bf1f82b1495ce58f4bd912d99bfbad70344186590b46bd5f2888e6ce", open: 31, reach: 47, shipped: true, retired: false },
      { id: "ravens-midnight", name: "Raven's Midnight", about: "", shelf: "", mime: "image/webp", side: 1254, bytes: 440950, sha: "8a6d9d80a80b013d95d82701d3ac00763f6d4d941c7fe5f900ba7c6dc2c84b20", open: 31, reach: 44.5, shipped: true, retired: false },
    ];
    const all = [...state.rings.map((r) => r.ring), ...shipped].map((r) => ({ ...r, ...state.edits[r.id] }));
    return stage.read()?.owner ? all : all.filter((r) => !r.retired);
  },
  ringUrl: (id: string) => state.rings.find((r) => r.ring.id === id)?.url ?? "",
  ringBlob: (id: string) => state.rings.find((r) => r.ring.id === id)!.blob,
  async onRing(b: Record<string, unknown>): Promise<Reply> {
    const id = String(b.id ?? "");
    if (b.do === "new" && readRing(b.ring)) state.bits = { id: `mine-${Date.now()}`, ring: b.ring, parts: [] };
    else if (b.do === "part" && state.bits) state.bits.parts[Number(b.n)] = Uint8Array.from(atob(String(b.data)), (c) => c.charCodeAt(0));
    else if (b.do === "finish" && state.bits) {
      const r = { ...readRing(state.bits.ring)!, id, shipped: false, retired: false };
      const blob = new Blob(state.bits.parts as BlobPart[], { type: r.mime });
      state.rings.unshift({ ring: r, blob, url: URL.createObjectURL(blob) });
    } else if (b.do === "edit") {
      const c = Object.fromEntries(Object.entries(b).filter(([k, v]) => ["name", "about", "shelf", "retired"].includes(k) && v !== undefined));
      state.edits[id] = { ...state.edits[id], ...c };
    } else if (b.do === "drop") state.rings = state.rings.filter((r) => r.ring.id !== id);
    else return { ok: false, error: "ring" };
    return { ok: true, id: state.bits?.id ?? id };
  },
  drop: () => (state.drop && state.drop.until > Date.now() ? state.drop : null),
  async desk(b?: Record<string, unknown>): Promise<Reply> {
    if (b?.eggs) state.drop = { id: `practice:${Date.now()}`, until: Date.now() + DROP_MINUTES * 60_000 };
    if (typeof b?.live === "boolean") state.live = b.live;
    return { ok: true, told: 0, live: state.live, ear: { on: false, state: "new", triedAt: null, host: "fancybannock_" }, faces: [], flagged: [], said: [], alerts: 0, people: [] };
  },
};
