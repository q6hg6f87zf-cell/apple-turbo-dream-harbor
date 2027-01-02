import { parts, recordOf, rivalsOf, type Battle, type Beat, type Hand, type Side, type Sort, type Whole, type Won } from "../lib/home/battles";
import type { Arena } from "../lib/home/battles.server";
import type { TikTok } from "../lib/home/tiktok";
import type { Mini } from "../lib/home/shape";
import { MADE_UP } from "./made-up";

/** The practice copy's battles and TikTok cards: people who don't exist, and one battle that's always under way. */
const roll = (n: number) => { let h = Math.imul(n ^ 0x9e3779b9, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
type Me = { u: string; name: string; mini: Mini; face?: string; owner: boolean };
/** Hosts on the other side. None of them have a page here, so each has a TikTok card. */
const RIVALS: [name: string, at: string, bio: string, followers: number, tick?: boolean][] = [
  ["Nova Sky", "novasky.live", "Stars, synths and bad puns\nLIVE most nights", 48_200, true], ["Big Tex", "bigtex_radio", "Old country, older truck", 12_900], ["Mina", "mina.paints", "Painting whatever chat says", 131_000, true],
  ["DJ Otter", "dj.otter", "Two turntables, one fish", 8_410], ["Saltwater Sam", "saltwatersam", "Boats. Mostly broken ones.", 3_275], ["Rue", "rue.after.dark", "Ghost stories at midnight", 27_600],
];
/** People in the Standings with no page here. The last two have nothing to show, one way or the other. */
export const STRAYS: { key: string; name: string; at: string; n: number; bio: string; followers: number; following: number; likes: number; videos: number; tick?: boolean; grade: number; state?: TikTok["state"] }[] = [
  { key: "moon_practice_kayleigh", name: "Kayleigh", at: "kayleigh.moves", n: 1.12, bio: "Dog mom ×3. Moon Squad every night I can.\nNova Scotia", followers: 2_184, following: 611, likes: 40_300, videos: 88, grade: 23 },
  { key: "moon_practice_rosa", name: "🌻 Rosa", at: "rosa.grows", n: 0.7, bio: "Seeds, soil and sunflowers", followers: 18_900, following: 204, likes: 612_000, videos: 341, tick: true, grade: 31 },
  { key: "moon_practice_nate", name: "northern.nate", at: "northern.nate", n: 0.48, bio: "", followers: 96, following: 1_204, likes: 12, videos: 0, grade: 4 },
  { key: "moon_practice_lupe", name: "Tía Lupe", at: "tialupe", n: 0.36, bio: "", followers: 0, following: 0, likes: 0, videos: 0, grade: 12, state: "quiet" },
  { key: "moon_practice_ty", name: "Ty", at: "ty_on_the_road", n: 0.31, bio: "", followers: 0, following: 0, likes: 0, videos: 0, grade: 0, state: "gone" },
];
const LONG = 300;
/** Any battle is a list of pushes: who, when and how much. The same number always makes the same battle. */
function pushes(seed: number, ours: number, theirs: number): Beat[] {
  const out: Beat[] = [];
  let [a, b] = [0, 0];
  const tilt = (s: number, k: number) => Math.max(0.02, 0.5 + 0.5 * Math.sin(s / (21 + k * 9) + seed * (k + 1.3)) + (s > LONG - 40 ? 1.5 : 0));
  const A: number[] = [], B: number[] = [];
  for (let s = 0; s <= LONG; s += 2) { A.push(roll(seed * 991 + s) < 0.52 ? roll(seed * 7 + s) ** 3 * tilt(s, 0) : 0); B.push(roll(seed * 613 + s) < 0.52 ? roll(seed * 11 + s) ** 3 * tilt(s, 1) : 0); }
  const [sa, sb] = [A.reduce((x, y) => x + y, 0), B.reduce((x, y) => x + y, 0)];
  A.forEach((v, i) => { a += v; b += B[i]; out.push([i * 2, Math.round((a / sa) * ours), Math.round((b / sb) * theirs)]); });
  return out;
}
type Kept = { id: string; seed: number; host: string; rival: number; ours: number; theirs: number; won: Won; at: number; sort: Sort; cut?: boolean; unsure?: boolean };
/** When the one that's on began. It starts again a while after it ends, so there's always one to watch. */
let began = Date.now() - 74_000;
const ROUND = (LONG + 75) * 1000;

export function battles(me: () => Me, strays: () => boolean) {
  const host = (u: string): Omit<Side, "team" | "ours" | "host" | "score"> => {
    const m = me();
    if (u === "me") return { key: "me", name: m.owner ? "Brent" : m.name, at: m.u, u: m.u, mini: m.mini, face: m.face };
    const d = (MADE_UP.find((x) => x.dot.u === u) ?? MADE_UP[0]).dot;
    return { key: u, name: u === "practice_brent" ? "Brent" : d.name, at: u.replace("_", "."), u, mini: d.mini };
  };
  const rival = (i: number) => ({ key: `moon_practice_r${i}`, name: RIVALS[i][0], at: RIVALS[i][1] });
  const DAY = 86_400_000;
  const old = (): Kept[] => {
    const w = (id: number, h: string, r: number, ours: number, theirs: number, days: number, more: Partial<Kept> = {}): Kept => ({ id: `tt_${id % 4 + 1}:${9000 + id}`, seed: id * 17 + 3, host: h, rival: r, ours, theirs, won: ours > theirs ? "won" : ours < theirs ? "lost" : "drew", at: Date.now() - days * DAY, sort: "duel", ...more });
    return [
      w(1, "practice_brent", 1, 18_420, 15_960, 0.9), w(2, "practice_brent", 0, 9_310, 12_040, 0.95), w(3, "me", 0, 6_240, 5_180, 1.1), w(4, "practice_brent", 2, 22_700, 21_950, 2.1), w(5, "me", 3, 4_410, 3_020, 2.2), w(6, "tuck", 4, 2_210, 2_210, 2.8),
      w(7, "me", 0, 3_960, 3_110, 3.2), w(8, "maple_jo", 5, 7_450, 9_900, 3.4), w(9, "practice_brent", 1, 14_020, 9_800, 4, { sort: "team" }), w(10, "me", 4, 1_870, 4_300, 5.1), w(11, "maple_jo", 2, 5_220, 4_015, 5.3), w(12, "practice_brent", 5, 11_900, 11_870, 6.2, { won: "", unsure: true }),
      w(13, "me", 2, 8_050, 6_400, 7.4), w(14, "tuck", 3, 3_400, 1_200, 8), w(15, "me", 0, 2_900, 3_350, 9.6), w(16, "practice_brent", 3, 9_400, 600, 10.5, { cut: true, won: "" }), w(17, "me", 1, 5_510, 2_080, 12),
    ].sort((a, b) => b.at - a.at);
  };
  const live = (): Kept => {
    if (Date.now() - began > ROUND) began = Date.now();
    return { id: "tt_3:9999", seed: 5, host: "practice_brent", rival: 0, ours: 16_840, theirs: 15_230, won: "won", at: began, sort: "duel" };
  };
  const secs = (k: Kept) => (Date.now() - k.at) / 1000;
  const sidesOf = (k: Kept, ours: number, theirs: number): Side[] => k.sort === "team"
    ? [{ ...host(k.host), team: "a", ours: true, host: true, score: Math.round(ours * 0.6) }, { ...host("juniper"), team: "a", ours: true, host: false, score: ours - Math.round(ours * 0.6) }, { ...rival(k.rival), team: "b", ours: false, host: false, score: Math.round(theirs * 0.7) }, { ...rival((k.rival + 2) % 6), team: "b", ours: false, host: false, score: theirs - Math.round(theirs * 0.7) }]
    : [{ ...host(k.host), team: "a", ours: true, host: true, score: ours }, { ...rival(k.rival), team: "b", ours: false, host: false, score: theirs }];
  const show = (k: Kept): Battle => {
    const s = secs(k);
    const on = k.id === "tt_3:9999" && s < LONG;
    const all = pushes(k.seed, k.ours, k.theirs);
    const [, ours, theirs] = on ? all[Math.max(0, Math.min(all.length - 1, Math.floor(s / 2)))] : all[all.length - 1];
    return { id: k.id, live: k.id.split(":")[0], sort: k.sort, state: on ? "on" : k.cut ? "cut" : "over", won: on ? "" : k.won, startedAt: new Date(k.at).toISOString(), endsAt: new Date(k.at + LONG * 1000).toISOString(), endedAt: on ? null : new Date(k.at + (k.cut ? 96 : LONG) * 1000).toISOString(), ours, theirs, sides: sidesOf(k, ours, theirs), mine: k.host === "me" || (me().owner && k.host === "practice_brent") };
  };
  const every = () => [live(), ...old()];
  return {
    arena(): Arena {
      const all = every().map(show);
      const mine = all.filter((b) => b.mine && b.state !== "on");
      const hosts = new Map<string, Battle[]>();
      for (const b of all) { const u = b.sides[0].u!; hosts.set(u, [...(hosts.get(u) ?? []), b]); }
      return { now: Date.now(), on: all.filter((b) => b.state === "on"), squad: all.filter((b) => b.state !== "on"), mine, record: recordOf(mine), rivals: rivalsOf(mine), table: [...hosts].map(([u, bs]) => ({ u, name: bs[0].sides[0].name, side: bs[0].sides[0], record: recordOf(bs) })).filter((t) => t.record.fought).sort((a, b) => b.record.won - a.record.won || a.record.lost - b.record.lost) };
    },
    on: (): { now: number; on: Battle[] } => ({ now: Date.now(), on: [show(live())].filter((b) => b.state === "on") }),
    of: (id: string): Battle[] => (() => { const all = every().map(show).filter((b) => b.live === id); return all.filter((b) => b.sides[0].u === all[0].sides[0].u).slice(0, 2); })(),
    any: () => secs(live()) < LONG,
    one(id: string): (Whole & { now: number }) | null {
      const k = every().find((x) => x.id === id);
      if (!k) return null;
      const b = show(k);
      const far = k.cut ? 96 : b.state === "on" ? secs(k) : LONG;
      const beats = pushes(k.seed, k.ours, k.theirs).filter(([s]) => s <= far);
      const grow = Math.min(1, far / LONG);
      const folk = [...MADE_UP.slice(1, 9).map((m) => ({ key: m.dot.u, name: m.dot.name, at: m.dot.u.replace("_", "."), u: m.dot.u, mini: m.dot.mini, grade: [18, 9, 27, 3, 35, 14, 6, 21][MADE_UP.indexOf(m) - 1] })), ...STRAYS.slice(0, 3).map((s) => ({ key: s.key, name: s.name, at: s.at, grade: s.grade }))];
      const m = me();
      const hands = parts([...folk.map((p, i): Omit<Hand, "part"> => { const r = (n: number) => roll(k.seed * 31 + i * 7 + n); const big = r(1) ** 2; return { ...p, ...(!strays() && { grade: undefined }), comments: Math.round(r(2) * 26 * grow), likes: Math.round(r(3) ** 1.5 * 1400 * grow), shares: Math.round(r(4) * 2.4 * grow), gifts: big > 0.25 ? Math.round(big * 14 * grow) : 0, points: big > 0.25 ? Math.round(big * k.ours * 0.3 * grow) : 0, me: false }; }),
        ...(k.host === "me" ? [] : [{ key: "you", name: m.name, at: m.u, u: m.u, mini: m.mini, face: m.face, comments: Math.round(17 * grow), likes: Math.round(820 * grow), shares: 1, gifts: 0, points: 0, me: true }])]).sort((a, c) => c.part - a.part);
      const add = (x: "comments" | "likes" | "shares" | "gifts") => hands.reduce((n, h) => n + h[x], 0);
      return { ...b, now: Date.now(), beats, hands, people: hands.length, sums: { comments: add("comments"), likes: add("likes"), shares: add("shares"), gifts: add("gifts") }, ...(b.mine && { heard: k.unsure ? { "battle.score": 131, "battle.named": 2, "battle.5": 1, "battle.noresult": 1 } : { "battle.score": 142, "battle.named": 2, "battle.4": 1, "battle.5": 1, "battle.result": 1 } }) };
    },
    /** On a test machine: on by so many seconds. */
    skip(s: number) { began -= s * 1000; },
  };
}
export function tiktokCard(key: string, grades: boolean): TikTok | null {
  const s = STRAYS.find((x) => x.key === key);
  const r = /^moon_practice_r(\d)$/.exec(key);
  if (s) return { key, name: s.name, at: s.at, state: s.state ?? "ok", ...(!s.state && { ...(s.bio && { bio: s.bio }), ...(s.tick && { tick: true }), followers: s.followers, following: s.following, likes: s.likes, videos: s.videos, seen: new Date(Date.now() - 3 * 3_600_000).toISOString() }), ...(grades && s.grade && { grade: s.grade }), here: { points: Math.round(s.n * 1600), comments: Math.round(s.n * 2240), likes: Math.round(s.n * 144_000), shares: Math.round(s.n * 190), lives: Math.ceil(s.n * 24), rank: 2 + STRAYS.indexOf(s) * 3 } };
  const v = r && RIVALS[Number(r[1])];
  return v ? { key, name: v[0], at: v[1], state: "ok", bio: v[2], ...(v[4] && { tick: true }), followers: v[3], following: Math.round(v[3] / 41) + 30, likes: v[3] * 19, videos: 40 + Math.round(v[3] / 700), seen: new Date(Date.now() - 40 * 60_000).toISOString() } : null;
}
