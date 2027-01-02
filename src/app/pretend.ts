import { battles, STRAYS, tiktokCard } from "./pretend-battles";
import type { GradeDesk } from "../lib/home/tiktok.server";
import { letters } from "./pretend-letters";
import { readSettings } from "../lib/home/settings";
import type { Friends, Tie as FriendTie } from "../lib/home/friends";
import type { Beat, Deed, Who } from "../lib/home/dash";
import { runs } from "./pretend-runs";
import { nameFor, readName, type Copies, type Copy, type Inside } from "../lib/home/copies";
import { wornOf } from "../lib/home/journey";
import { practicePictures } from "./pretend-pictures";
import { readGif } from "../lib/home/gifs";
import type { Check } from "../lib/home/check.server";
import type { Score } from "../lib/home/purse.server";
import { solves, starMap } from "../lib/home/starmap";
import type { Episode, Story } from "../lib/home/stories.server";
import { STORIES } from "./content";
import { NO_TALLY, type Tally } from "../lib/home/habits";
import { dayOf, play, readBag, START_BAG, statsOf, type Act, type Facts } from "../lib/home/bag";
import { FAN_PLAN, fanOwed, fanSum, readPlan, type FanMe, type FanPlan, type FanShown } from "../lib/home/fan";
import type { FanDesk } from "../lib/home/fan.server";
import { readHanding, type Bonus, type Handing } from "../lib/home/bonus";
import { DROP_MINUTES, type Drop } from "../lib/home/drops";
import { SKILLS_MD } from "../lib/home/coach";
import { amendAll, type Edit } from "../lib/home/book";
import { BLANK_MEMORY, MOST_MEMORY, withBasics } from "../lib/home/docs";
import { lock, readDraw, readEntries, run, sha256, shown, type Draw, type Entry } from "../lib/home/draws";
import type { OneDraw, Typed } from "../lib/home/draws.server";
import type { Receipt, RoomRow } from "../lib/home/receipts.server";
import { engaged, readSpan, type Fan, type Sent, type Totals } from "../lib/home/totals";
import { LIBRARY_MD } from "../lib/home/library";
import { SOUL_MD } from "../lib/home/soul";
import type { Happening, Now } from "../lib/home/town.server";
import { readBackdrop, seasonOn, type Badge } from "../lib/home/backdrop";
import { homeDay } from "../lib/home/zone";
import { MOST_PACK, readFire, readPoll, summons, type Fire, type Media, type Nod, type Said, type Sticker } from "../lib/home/fire";
import { cardIn, type LinkCard } from "../lib/home/links";
import { inOrder, markAt, type Mark } from "../lib/home/marks";
import { readRing, type Ring, type RingSet } from "../lib/home/rings";
import { readGoal, readJot, tally, type Goal, type Jot, type Pocket } from "../lib/home/pocket";
import { welcome } from "../lib/home/hello";
import type { Mini, Standing } from "../lib/home/shape";
import type { Board, BoardRow, Category, Period } from "../lib/squad/contract";
import { stage, type Case, type Club, type Done, type Page1, type Reply, type Watch } from "./api";
import { readAsk, readWords, type State, type Ticket } from "../lib/home/tickets";
import { SHELVES } from "../lib/home/shelves";
import type { Company, Romp, Romped } from "../lib/home/romp";
import { MADE_UP } from "./made-up";
import { groups, peekOf } from "./pretend-rooms";
import { MOON, pick } from "./voice";
/** What they're carrying. Somebody new to the practice copy turns up with eggs to spare, so there's a Moon Egg to try. */
const held = (b?: unknown) => readBag(b ?? { ...START_BAG, eggs: 30 });

/**
 * The practice copy's half of everything the server does for real: the same rules, played out in this browser with
 * made-up people. Nothing here runs on the real site.
 */
export const STANDING: Standing = { points: 1240, lives: 12, rank: 6, squadRank: 5, week: { points: 86, rank: 4 } };
/** The practice copy's own pictures, the last few of them, so a photo on a board is still there after a refresh. */
const ALBUM = "moon-practice-album";
const album = (): [string, string][] => { try { return JSON.parse(localStorage.getItem(ALBUM) ?? "[]") as [string, string][]; } catch { return []; } };
function remember(id: string, b: Blob) {
  const r = new FileReader();
  r.onload = () => { let all = [...album().filter(([k]) => k !== id), [id, String(r.result)] as [string, string]].slice(-8); while (all.length) { try { localStorage.setItem(ALBUM, JSON.stringify(all)); return; } catch { all = all.slice(1); } } };
  r.readAsDataURL(b);
}
/** So two put away in the same instant never get the same name. */
let shelved = 0;
const state: { sets: RingSet[]; names: Map<string, { name: string; bytes: number }>; drop: Drop | null; live: boolean; said: Said[]; back?: boolean; next: number; rings: { ring: Ring; blob: Blob; url: string }[]; bits: { id: string; ring: unknown; parts: Uint8Array[] } | null; edits: Record<string, Partial<Ring>>; files: Map<string, string>; stickers: Sticker[]; draws: { draw: Draw; typed: Typed[]; live: Entry[]; secret: string; auto?: number }[]; events: Happening[]; soul: string; skills: string; watch: boolean; stories: Story[]; films: Map<string, string>; opened: number; best: Record<string, number>; met?: boolean; romp?: { at: number; who: string; one: Romped } } = { sets: [{ name: "The first two", about: "The ones that started it. Drawn the week the site went up.", openedAt: "2026-01-02T00:00:00Z", retiredAt: "", place: 0 }, { name: "Winter 2025", about: "Drawn in one long weekend with the power out. They were only ever going to be around for the season.", openedAt: "2025-12-01T00:00:00Z", retiredAt: "2026-03-20T00:00:00Z", place: 1 }], names: new Map(), drop: null, live: false, said: [], next: 100, rings: [], bits: null, edits: {}, files: new Map(), stickers: [], draws: [], events: [], soul: SOUL_MD, skills: SKILLS_MD, watch: false, stories: [], films: new Map(), opened: 0, best: {} };
/** A practice goal carries its own ticks. */
export type KeptGoal = Pick<Goal, "id" | "title" | "kind" | "target" | "due" | "finished" | "by"> & { ticks: Record<string, number> };
export type KeptPocket = { goals: KeptGoal[]; jots: Jot[] };
/** Just gone from 40 to 41, and it hasn't been collected. */
const fanMe = (): FanMe => ({ level: 41, best: 41, from: 40, asleep: false, score: 231_400, at: ago(95), paid: stage.read()?.fan?.paid ?? [] });
const fanKept = (): FanPlan => readPlan(stage.read()?.fan?.plan ?? { ...FAN_PLAN, on: true });
/** The levels other people have, going by how much they've been round. */
const FANS: Record<string, FanShown> = { juniper: { level: 32, asleep: false }, tuck: { level: 14, asleep: true }, maple_jo: { level: 24, asleep: false }, wren: { level: 50, asleep: false }, sol: { level: 7, asleep: false } };
export const fanShown = (u: string): FanShown | undefined => (fanKept().on ? (u === stage.read()?.username ? (stage.read()?.owner ? undefined : { level: 41, asleep: false }) : FANS[u]) : undefined);
const facts = (): Facts => ({ ...(fanKept().on && { fan: { per: fanKept().per, past: fanKept().past, me: stage.read()?.owner ? null : fanMe() } }), points: STANDING.points, lives: STANDING.lives, sessions: ["practice-live"], drop: state.drop && state.drop.until > Date.now() ? state.drop.id : null, owner: Boolean(stage.read()?.owner), seed: stage.read()?.username ?? "", worn: wornOf(stage.read()?.look?.mini ?? {}) });
/** On in the practice copy, so there's something to see. On the real site it starts out off. */
const gradesKept = () => { try { return localStorage.getItem("moon-practice-grades") !== "0"; } catch { return true; } };
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Roles and the campfire's background, the way Brent's desk would keep them. */
type Kept = { id: number; name: string; color: string; who: { u: string; name: string }[] };
const roles = (): Kept[] => stage.read()?.roles ?? [{ id: 1, name: "Moderator", color: "#4a9aff", who: [{ u: "juniper", name: "Juniper" }] }, { id: 2, name: "Night Owl", color: "#8a7aff", who: [{ u: "wren", name: "Wren" }] }];
export const rolesOf = (u: string): Badge[] => roles().filter((r) => r.who.some((w) => w.u === u)).map((r) => ({ n: r.name, c: r.color }));
const camp = (): Pick<Fire, "back" | "auto"> => { const own = stage.read()?.camp; if (own) return { back: own.back, auto: false }; const s = seasonOn(homeDay()); return { back: s ? { k: `season:${s}` } : null, auto: true }; };
const someone = (u: string) => { const d = MADE_UP.find((m) => m.dot.u === u)!.dot; return { u: d.u, name: d.name, mini: d.mini, ink: d.ink, owner: d.owner, ...(u === "maple_jo" && { bubble: "#2ac8d8" }), ...(rolesOf(u)[0] && { role: rolesOf(u)[0] }) }; };
const kept: Copy[] = [];
const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const line = (u: string | null, body: string, m: number, more: Partial<Said> = {}): Said => ({ id: (state.next += 1), at: ago(m), body, gone: false, thinking: false, mine: false, from: u ? someone(u) : null, re: null, marks: {}, ...more });
/** The practice campfire can't look anything up, so a card there has the site's name on it and still plays. */
const practiceCard = (body: string): LinkCard | undefined => { const f = cardIn(body); return f ? { kind: f.kind, ref: f.ref, url: f.url, tall: f.tall, title: { youtube: "A YouTube video", tiktok: "A TikTok", spotify: "Something on Spotify" }[f.kind], by: "", plays: f.kind !== "tiktok" } : undefined; };
const mediaOf = (id: string): Media => ({ id, kind: id.startsWith("voice") ? "voice" : id.startsWith("file") ? "file" : id.startsWith("clip") ? "video" : "photo", w: 0, h: 0, seconds: 0, ...state.names.get(id) });
/** Who's put what on each message, in the practice squad. Everybody's counts and faces come from here. */
type Put = { u: string; k: Mark; at: number; big?: number };
const puts = new Map<number, Put[]>();
const CROWD = ["juniper", "tuck", "maple_jo", "wren", "bayou"];
const put = (s: Said, ...l: [u: string, k: Mark][]) => { puts.set(s.id, [...(puts.get(s.id) ?? []), ...l.map(([u, k], i) => ({ u, k, at: Date.parse(s.at) + i }))]); return s; };
function counted(s: Said): Said {
  const l = puts.get(s.id) ?? [];
  const marks: Said["marks"] = {};
  for (const p of l) { const m = (marks[p.k] ??= [0, false, p.at, 0, 0, false]); m[0] += 1; if (p.big) { m[3] = (m[3] ?? 0) + 1; if (p.u !== "me") m[4] = Math.max(m[4] ?? 0, p.big); } if (p.u === "me") { m[1] = true; m[5] = Boolean(p.big); } }
  const kids = state.said.filter((x) => x.re?.id === s.id && !x.gone).length;
  return { ...s, marks: s.gone ? {} : marks, fans: [...new Set(l.filter((p) => p.u !== "me").map((p) => p.u).reverse())].slice(0, 3), ...(kids && { kids }) };
}
const folkOf = (l: Said[]) => Object.fromEntries([...new Set(l.flatMap((s) => s.fans ?? []))].filter((u) => u !== "tyrone").map((u) => [u, someone(u)]));
/** Somebody who's about to answer what you said, so there's some life in the place. */
let next: { by: string; to: number; from: number; at: number } | null = null;
const BACK = ["Ha, love that.", "I was just thinking the same thing.", "You always say it better than me.", "Save me a seat, I'm coming back to this."];
function stir() {
  if (!next || Date.now() < next.at) return;
  const to = state.said.find((s) => s.id === next!.to);
  if (to && !to.gone) { put(to, [next.by, "heart"], ["tuck", "g:laugh"]); state.said.push(line(next.by, BACK[to.id % BACK.length], 0, { re: { id: to.id, name: to.from?.name ?? "", body: to.body } })); }
  next = null;
}
function room(): Said[] {
  if (!state.said.length) {
    const you = stage.read();
    // Something of theirs from last night, so coming back has somebody to come back to.
    if (you) state.said.push(put(line(null, "First night at the campfire. Save me a seat?", 800, { mine: true, from: { u: you.username, name: you.profile.callName, mini: you.look.mini, ink: you.look.ink, owner: Boolean(you.owner), ...(you.look.bubble && { bubble: you.look.bubble }) } }), ["maple_jo", "heart"], ["bayou", "wave"], ["wren", "g:love"], ["juniper", "heart"]));
    state.said.push(line("juniper", "Morning everybody. Who's got the coffee on?", 64), put(line("tuck", "Already on my third cup.", 61), ["wren", "laugh"], ["juniper", "laugh"], ["bayou", "coffee"], ["maple_jo", "laugh"]), line("maple_jo", "Tyrone, is it a two-cup day or a three-cup day?", 58));
    const q = state.said.at(-1)!;
    put(q, ["tyrone", "coffee"]);
    const moth = put(line("wren", "Hatched an Aurora Moth last night. I'm never being humble again.", 22), ["tuck", "wow"], ["maple_jo", "c:aurora-moth"], ["juniper", "wow"], ["bayou", "moon"], ["maple_jo", "moon"], ["tyrone", "trophy"]);
    state.said.push(put(line(null, "Three, partner. I don't drink it and I can tell. Your spoon's been in the same mug since sunrise, Maple Jo.", 57, { re: { id: q.id, name: "Maple Jo", body: q.body } }), ["juniper", "laugh"], ["wren", "laugh"], ["bayou", "laugh"], ["tuck", "g:laugh"], ["maple_jo", "fire"]), moth, line("bayou", "@wren screenshot or it didn't happen", 20, { re: { id: moth.id, name: "Wren", body: moth.body } }), line("tuck", "I've seen it. It glows.", 19, { re: { id: moth.id, name: "Wren", body: moth.body } }), line("juniper", "Very first video on YouTube. Nineteen seconds of a man and some elephants. https://youtu.be/jNQXAC9IVRw", 12, { link: { ...practiceCard("https://youtu.be/jNQXAC9IVRw")!, title: "Me at the zoo", by: "jawed" } }));
    state.said.push(line(null, "Wren has a Little Moon. My sensors are still arguing about it.", 18, { event: { kind: "legendary", u: "wren", name: "Wren", what: "Little Moon" } }));
    state.said.push(line("maple_jo", "", 12, { poll: { id: "p1", question: "What are we playing on Friday?", options: [{ text: "Fortnite", votes: 4, mine: false }, { text: "Minecraft", votes: 6, mine: false }, { text: "Cards, like civilised people", votes: 3, mine: false }], voters: 13, many: false, secret: false, endsAt: new Date(Date.now() + 5 * 36e5).toISOString(), over: false } }));
    const k = stage.read();
    if (k?.hello) { const w = welcome(k.profile, k.look, k.username, k.username.length); state.said.push(line(null, w.body, 0, { event: w.event })); }
  }
  return state.said;
}
/** Tickets, with a few already in so the desk isn't bare. No `from` means it's yours. */
type Tix = Ticket & { fresh2?: boolean };
const pile: Tix[] = [];
function tix(): Tix[] {
  if (!pile.length) {
    const t = (id: string, u: string | null, m: number, more: Partial<Tix>): Tix => ({ id, kind: "broken", app: "", topic: "", about: "", body: "", media: null, device: "", state: "new", fresh: false, fresh2: true, at: ago(m), moved: ago(m), notes: [], from: u ? { u, name: someone(u).name, mini: someone(u).mini } : null, ...more });
    pile.push(
      t("m1", "wren", 14, { app: "arcade", topic: "score", body: "I finished a game and my score wasn't saved. The game was Moon Hop. I had 31 and I'm not letting it go.", device: "iPhone 18.2, Safari, 390 x 844" }),
      t("m2", "tuck", 190, { kind: "idea", topic: "georgie", body: "Georgie should be able to play the banjo.", fresh2: false, state: "looking", notes: [{ desk: true, body: "That's a good one. It's on my list.", at: ago(170) }] }),
      t("m3", null, 420, { kind: "locked", topic: "no-code", body: "I asked for a code and it never came. I've looked in junk too.", contact: "someone@example.com" }),
    );
  }
  return pile;
}
/** Do they mean a picture: one they sent, replied to, or that's just gone by? */
const aboutPicture = (s: Said) => Boolean(s.media?.kind === "photo" || (s.re && room().find((x) => x.id === s.re!.id)?.media) || (/\b(photo|picture|pic|image|foto|imagen|look|see|ves|vois)\b/i.test(s.body) && room().slice(-8).some((x) => x.media?.kind === "photo")));
const answers = (t: string) => (/joke/i.test(t) ? "One wheel walks into a bar. That's the joke, partner. It was a short trip." : /how are|you up|you good/i.test(t) ? "Running warm, partner. One valve's ticking and I've decided it's a personality." : pick("practice", MOON.practice));

type Pals = { friends: Record<string, number>; asks: string[]; sent: Record<string, number>; blocked: string[]; lit: string[] };
let mates: Pals | null = null;
const pals = (): Pals => { if (!mates) { try { mates = JSON.parse(localStorage.getItem("moon-pals") ?? "null") as Pals | null; } catch { /* Start fresh. */ } mates ??= { friends: { luz: 112, juniper: 47, maple_jo: 21, wren: 8, tuck: 2 }, asks: ["heather", "cove"], sent: {}, blocked: [], lit: [] }; } return mates; };
const keepPals = () => { try { localStorage.setItem("moon-pals", JSON.stringify(mates)); } catch { /* It lasts till the page closes. */ } };
export const pretend = {
  /** Georgie between phones, with a few people who are always in. */
  running() {
    const k = stage.read()!;
    const people: Who[] = ["maple_jo", "tuck", "juniper", "wren", "bayou"].map((u) => { const d = someone(u); return { u: d.u, name: d.name, mini: d.mini }; });
    const me = { who: { u: k.username, name: k.profile.callName, mini: k.look.mini }, owner: Boolean(k.owner) };
    return {
      beat: (home: boolean): Beat => runs.beat(home, me, people),
      who: () => people.map((p) => ({ ...p, busy: false })),
      diary: () => runs.diary(k.profile.callName), due: () => runs.due(), read: () => runs.read(),
      act(b: Record<string, unknown>): object {
        if (b.do === "send") { const to = people.find((p) => p.u === b.to); return to ? runs.send(to, b.side === -1 ? -1 : 1, Number(b.high)) : { ok: false, error: "nobody" }; }
        if (b.do === "on") return runs.on(Number(b.id));
        if (b.do === "home") return runs.home(Number(b.id));
        if (b.do === "deed") return runs.deed(Number(b.id), b.kind as Deed);
        if (b.do === "catch") return runs.grab(String(b.race));
        if (b.do === "race") return runs.start(Number(b.secs), me, people);
        if (b.do === "stop") return runs.stop();
        return { ok: false, error: "check" };
      },
    };
  },
  club: (): Club => ({ bag: held(stage.read()?.bag), facts: facts(), said: room().at(-1)?.id ?? 0 }),
  stats: () => statsOf(held(stage.read()?.bag), facts()),
  /** Enough of everything that he's always about to pick something up. */
  tally(): Tally { const b = held(stage.read()?.bag); return { ...NO_TALLY, nightcap: b.habits.days.late + 9, mug: b.habits.days.early + 6, copycat: Math.max(8, ...Object.values(b.bond)), hat: 14, can: b.habits.days.water + 7, cards: 12, map: b.trips + 8, stones: Object.keys(b.critters).length + 8, mallow: 11, seat: 23, stars: b.maps + 7, present: 15 }; },
  async act(a0: Act): Promise<Done> {
    const a: Act = a0.do === "around" ? { ...a0, tally: pretend.tally() } : a0;
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const r = play(held(k.bag), a, facts(), Date.now(), Math.random());
    // Nobody wants to wait eight hours to see how it works.
    if (r.ok && a.do === "trip" && r.bag.trip) r.bag.trip = { ...r.bag.trip, back: Date.now() + 24_000 + a.h * 4000 };
    if (r.ok && a.do === "make" && r.bag.making) r.bag.making = { ...r.bag.making, back: Date.now() + 12_000 };
    if (r.ok) stage.write({ ...k, bag: r.bag, ...(r.gave.fans && { fan: { ...k.fan, paid: [...(k.fan?.paid ?? []), ...r.gave.fans] } }) });
    if (r.ok && a.do === "game") state.best[a.game] = Math.max(state.best[a.game] ?? 0, a.score);
    return r;
  },
  board(period: Period, category: Category): Board {
    const big = { live: 0.02, today: 0.03, week: 0.12, month: 0.4, all: 1.6 }[period];
    const much = { points: 1000, comments: 1400, likes: 90_000, shares: 120, lives: period === "all" ? 30 : period === "month" ? 14 : period === "week" ? 5 : 1 }[category];
    const k = stage.read();
    const all = [...STRAYS.map((x) => ({ u: x.key, name: x.name, mini: undefined as unknown as Mini, face: undefined as string | undefined, me: false, n: x.n, grade: x.grade })), ...MADE_UP.slice(1).map((m, i) => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini, face: undefined as string | undefined, me: false, n: ((i * 37 + period.length * 13 + category.length * 5) % 41) / 41 + 0.25 })), ...(k ? [{ u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, me: true, n: 0.775 }] : [])]
      .map((x) => ({ ...x, value: Math.max(1, category === "lives" ? Math.ceil(x.n * much * 0.8) : period === "all" && category === "points" && x.me ? STANDING.points : Math.round(x.n * much * big)) })).sort((a, b) => b.value - a.value);
    const rows = all.map((x, i): BoardRow => ({ key: x.u, name: x.name, value: x.value, rank: all.findIndex((y) => y.value === x.value) + 1, movement: category === "points" ? [2, 0, -1, 1, 0, -2, 0][i % 7] || null : null, me: x.me, ...(x.u.startsWith("moon_") ? { card: true as const } : { u: x.u, mini: x.mini, face: x.face }), ...("grade" in x && x.grade && gradesKept() ? { grade: Number(x.grade) } : {}) }));
    return { period, category, label: "", people: rows.length, updatedAt: new Date().toISOString(), rows, me: rows.find((r) => r.me) ?? null };
  },
  fire: (open = false): Fire => {
    room();
    stir();
    const said = room().map(counted);
    const mine = said.find((s) => s.mine && !s.gone && s.fans?.length);
    const missed = open && !state.back ? { since: said[0].id, n: said.length - 1, calls: [], loved: mine ? [{ id: mine.id, body: mine.body, n: mine.fans!.length + 1, marks: inOrder(mine.marks), fans: mine.fans!.map(someone) }] : [] } : undefined;
    if (open) state.back = true;
    return { ...camp(), pinned: said.find((s) => s.pinned && !s.gone) ?? null, said, rev: Date.now(), here: { n: 4, faces: ["juniper", "wren", "bayou"].map(someone) }, folk: folkOf(said), writing: next && Date.now() > next.from ? [someone(next.by)] : [], ...(missed && { missed }) };
  },
  peek: () => peekOf(room().filter((s) => !s.gone && !s.thinking).at(-1), ["juniper", "wren", "bayou"].map(someone)),
  groups: null as unknown as ReturnType<typeof groups>,
  fans: (id: number): Nod[] => { const k = stage.read(); return (puts.get(id) ?? []).map((p): Nod => (p.u === "me" ? { u: k?.username ?? "", name: k?.profile.callName ?? "", mini: k?.look.mini, ink: k?.look.ink, mark: p.k, me: true, ...(k?.owner && { owner: true }) } : p.u === "tyrone" ? { u: "tyrone", name: "Tyrone", mark: p.k } : { ...someone(p.u), mark: p.k })).reverse(); },
  thread: (id: number) => {
    const all = room();
    let top = all.find((s) => s.id === id);
    while (top?.re && all.some((s) => s.id === top!.re!.id)) top = all.find((s) => s.id === top!.re!.id);
    const ids = new Set(top ? [top.id] : []);
    for (const s of all) if (s.re && ids.has(s.re.id)) ids.add(s.id);
    const said = all.filter((s) => ids.has(s.id)).map(counted);
    return { said, folk: folkOf(said) };
  },
  async onFire(b: { do: string; id?: number | string; text?: string; to?: number | null; mark?: Mark; on?: boolean; media?: string | string[]; sticker?: string; gif?: unknown; name?: string; pick?: unknown; [k: string]: unknown }): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const all = room();
    const at = all.find((s) => s.id === b.id);
    if (b.do === "say") {
      const body = readFire(b.text);
      const st = state.stickers.find((s) => s.id === b.sticker);
      const gif = readGif(b.gif);
      const pack = (Array.isArray(b.media) ? b.media : b.media ? [b.media] : []).slice(0, MOST_PACK).map(mediaOf);
      if (!body && !pack.length && !st && !gif) return { ok: false, error: "text" };
      const re = all.find((s) => s.id === b.to);
      const last = all.at(-1);
      const me = { u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, ink: k.look.ink, owner: Boolean(k.owner), ...(k.look.bubble && { bubble: k.look.bubble }), ...(rolesOf(k.username)[0] && { role: rolesOf(k.username)[0] }) };
      const s = line(null, body, 0, { mine: true, from: me, re: re ? { id: re.id, name: re.from?.name ?? "Tyrone", body: re.body } : null, ...(pack[0] && { media: pack[0] }), ...(pack.length > 1 && { pack }), ...(st && { sticker: { id: st.id, media: st.media, name: st.name } }), ...(gif && { gif }) });
      s.link = practiceCard(body);
      all.push(s);
      const talking = Boolean(last && !last.from && !last.event && !re);
      const his = Boolean(re && !re.from && !re.event);
      if (!summons(body, { toTyrone: his, talking }) && !next) next = { by: CROWD[s.id % CROWD.length], to: s.id, from: Date.now() + 2600, at: Date.now() + 7600 };
      return { ok: true, id: s.id, woke: Boolean(body) && summons(body, { toTyrone: his, talking }) };
    }
    if (b.do === "back") { stage.write({ ...k, camp: b.back === "calendar" ? undefined : { back: readBackdrop(b.back) } }); return { ok: true }; }
    if (b.do === "poll") {
      const p = readPoll(b);
      if (!p) return { ok: false, error: "poll" };
      all.push(line(null, "", 0, { mine: true, from: { u: k.username, name: k.profile.callName, mini: k.look.mini, ink: k.look.ink, owner: Boolean(k.owner) }, poll: { id: `p${Date.now()}`, question: p.question, options: p.options.map((text) => ({ text, votes: 0, mine: false })), voters: 0, many: p.many, secret: p.secret, endsAt: new Date(Date.now() + p.minutes * 60_000).toISOString(), over: false } }));
      return { ok: true };
    }
    const poll = all.find((s) => s.poll?.id === b.id)?.poll;
    if (poll && b.do === "endpoll") { poll.over = true; return { ok: true }; }
    if (poll && b.do === "vote") {
      const had = poll.options.some((o) => o.mine);
      poll.options.forEach((o, i) => { const want = i === b.pick ? !o.mine : poll.many && o.mine; if (o.mine !== want) { o.votes += want ? 1 : -1; o.mine = want; } });
      poll.voters += Number(poll.options.some((o) => o.mine)) - Number(had);
      return { ok: true };
    }
    if (b.do === "sticker") { state.stickers.unshift({ id: `s${Date.now()}`, media: String(b.id), name: String(b.name), by: k.profile.callName, mine: true }); return { ok: true }; }
    if (b.do === "unsticker") { state.stickers = state.stickers.filter((s) => s.id !== b.id); return { ok: true }; }
    if (!at) return { ok: false, error: "nobody" };
    if (b.do === "edit") Object.assign(at, { body: readFire(b.text), edited: true, link: practiceCard(readFire(b.text)) });
    if (b.do === "pin") all.forEach((s) => { s.pinned = s === at && b.on !== false; });
    if (b.do === "wake") {
      const s = line(null, "", 0, { thinking: true, re: { id: at.id, name: at.from?.name ?? "", body: at.body } });
      all.push(s);
      await wait(1600);
      Object.assign(s, { thinking: false, body: aboutPicture(at) ? "I can see there's a picture there, partner, but my eyes aren't plugged in on the practice porch. On the real site I'll take a proper look and tell you what I think." : answers(at.body) });
    }
    if (b.do === "drop") Object.assign(at, { gone: true, body: "" });
    if (b.do === "mark" && markAt(b.mark)) { const l = (puts.get(at.id) ?? []).filter((p) => !(p.u === "me" && p.k === b.mark)); puts.set(at.id, b.on === false ? l : [...l, { u: "me", k: b.mark!, at: Date.now(), ...(b.big ? { big: Date.now() } : {}) }]); }
    return { ok: true, ...(b.do === "mark" && b.big ? { big: true } : {}) };
  },
  /** Goals and notes live with the practice account, so they're there after a reload. */
  pocket(today: string): Pocket {
    const p = stage.read()?.pocket;
    return { goals: (p?.goals ?? []).map((g) => ({ ...g, ...tally(g, Object.entries(g.ticks).map(([day, n]) => ({ day, n })), today) })).sort((a, b) => Number(Boolean(a.finished)) - Number(Boolean(b.finished))), jots: [...(p?.jots ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at)) };
  },
  async onPocket(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const p = k.pocket ?? { goals: [], jots: [] };
    const day = String(b.day);
    if (b.do === "goal") { const g = readGoal(b); if (!g) return { ok: false, error: "check" }; p.goals.push({ id: `g${Date.now()}`, ...g, due: g.due ?? "", ticks: {}, finished: "", by: "me" }); }
    if (b.do === "tick") { const g = p.goals.find((x) => x.id === b.id); if (g) { const at = b.on === false && !g.ticks[day] ? Object.keys(g.ticks).filter((d) => g.ticks[d]).sort().at(-1) ?? day : day; g.ticks[at] = Math.max(0, (g.ticks[at] ?? 0) + (b.on === false ? -1 : 1)); if (g.kind === "once") g.finished = Object.values(g.ticks).reduce((n, x) => n + x, 0) >= g.target ? ago(0) : ""; } }
    if (b.do === "dropgoal") p.goals = p.goals.filter((g) => g.id !== b.id);
    if (b.do === "note") { const body = readJot(b.body); if (!body) return { ok: false, error: "check" }; const j = p.jots.find((x) => x.id === b.id); if (j) Object.assign(j, { body, at: ago(0) }); else p.jots.push({ id: `n${Date.now()}`, body, pinned: false, at: ago(0), by: "me" }); }
    if (b.do === "pinnote") { const j = p.jots.find((x) => x.id === b.id); if (j) j.pinned = b.on === true; }
    if (b.do === "dropnote") p.jots = p.jots.filter((x) => x.id !== b.id);
    stage.write({ ...k, pocket: p });
    return { ok: true, ...pretend.pocket(day) };
  },
  stickers: () => state.stickers,
  media: (id: string) => state.files.get(id) ?? album().find(([k]) => k === id)?.[1] ?? "",
  keepMedia(b: Blob, name?: string) { const id = `${name ? "file" : b.type.startsWith("audio") ? "voice" : b.type.startsWith("video") ? "clip" : "pic"}${Date.now()}${(shelved += 1)}`; if (name) state.names.set(id, { name, bytes: b.size }); state.files.set(id, URL.createObjectURL(b)); if (!name && b.type.startsWith("image/") && b.size < 600_000) remember(id, b); return id; },
  letters: undefined as unknown as ReturnType<typeof letters>,
  // ---- friends, all of them made up ----
  friends(): Friends {
    const m = pals(), who = (u: string) => { const d = someone(u); return { u, name: d.name, mini: d.mini, ink: d.ink }; };
    // Whoever they asked a little while ago says yes.
    for (const [u, at] of Object.entries(m.sent)) if (Date.now() - at > 9000) { delete m.sent[u]; m.friends[u] = 0; m.lit.push(u); }
    keepPals();
    const on = ["maple_jo", "luz", "juniper"];
    return { friends: Object.entries(m.friends).map(([u, days]) => ({ ...who(u), days, since: ago(1440 * (days + 3)), on: on.includes(u), today: days > 20, over: "" as const })).sort((a, b) => Number(b.on) - Number(a.on) || b.days - a.days), asks: m.asks.map((u) => ({ ...who(u), at: ago(90) })), sent: Object.keys(m.sent).map(who), blocked: m.blocked.map(who), open: readSettings(stage.read()?.settings).asks };
  },
  friendNews() { const f = pretend.friends(), m = pals(); return { asks: f.asks.length, lit: f.friends.filter((x) => m.lit.includes(x.u)).map((x) => ({ u: x.u, name: x.name, mini: x.mini })) }; },
  tie(u: string): FriendTie { const m = pals(); return m.blocked.includes(u) ? "blocked" : u in m.friends ? "friends" : u in m.sent ? "asked" : m.asks.includes(u) ? "asking" : u === "dusty" ? "closed" : "none"; },
  async onFriends(b: { do: string; who?: string }): Promise<Reply & { tie?: FriendTie }> {
    const m = pals(), u = b.who ?? "", drop = (l: string[]) => l.filter((x) => x !== u);
    if (b.do === "told") m.lit = [];
    if (b.do === "ask") { if (u === "dusty") return { ok: false, error: "closed" }; if (m.asks.includes(u)) { m.asks = drop(m.asks); m.friends[u] = 0; keepPals(); return { ok: true, tie: "friends" }; } if (!(u in m.friends)) m.sent[u] = Date.now(); keepPals(); return { ok: true, tie: u in m.friends ? "friends" : "asked" }; }
    if (b.do === "yes") { m.asks = drop(m.asks); m.friends[u] = 0; }
    if (b.do === "no") m.asks = drop(m.asks);
    if (b.do === "pull") delete m.sent[u];
    if (b.do === "end") delete m.friends[u];
    if (b.do === "block") { if (u === "practice_brent") return { ok: false, error: "owner" }; m.blocked = [...drop(m.blocked), u]; m.asks = drop(m.asks); delete m.friends[u]; delete m.sent[u]; }
    if (b.do === "unblock") m.blocked = drop(m.blocked);
    keepPals();
    return { ok: true };
  },
  now: (): Now => ({ v: "", said: room().at(-1)?.id ?? 0, last: { name: room().at(-1)?.from?.name ?? "Tyrone", body: room().at(-1)?.body || "Started a poll" }, rooms: [pretend.rooms().squad[0]], fight: pretend.battles.any(), next: pretend.calendar().slice(0, 6), knocks: [], draw: null, friends: pretend.friendNews(), letters: pretend.letters.unread() + pretend.groups.unread(), gifts: pretend.gifts(false), plans: (pretend.letters.unread(), pretend.groups.bells()), door: state.met ? [] : (stage.page(stage.read()?.username ?? "")?.guests ?? []).slice(0, 1), help: { mine: tix().filter((t) => !t.from && t.fresh).length, desk: stage.read()?.owner ? tix().filter((t) => t.from !== undefined && t.fresh2 && t.state !== "done").length : 0 } }),
  calendar(): Happening[] {
    const day = (n: number, h = 12) => { const d = new Date(Date.now() + n * 864e5); d.setHours(h, 0, 0, 0); return d.toISOString(); };
    const who = (u: string, n: number): Happening => { const d = someone(u); return { id: `b:${u}`, kind: "birthday", title: d.name, about: "", link: "", at: day(n), going: 0, mine: false, u, mini: d.mini }; };
    if (!state.events.length) state.events = [{ id: "e1", kind: "event", title: "New Year's Eve LIVE", about: "Countdown on the porch. Bring a snack.", link: "", at: day(4, 21), going: 12, mine: false }, { id: "e2", kind: "event", title: "Bingo ball draw", about: "Official draw for the hoodie.", link: "", at: day(9, 20), going: 7, mine: true }];
    const me = stage.read();
    const b = me?.profile.birth;
    const own: Happening[] = [];
    if (me && b?.month) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      const at = new Date(d.getFullYear(), b.month - 1, b.day, 12);
      if (at < d) at.setFullYear(at.getFullYear() + 1);
      own.push({ id: `b:${me.username}`, kind: "birthday", title: me.profile.callName, about: "", link: "", at: at.toISOString(), going: 0, mine: true, u: me.username, mini: me.look.mini, face: me.look.show === "photo" ? me.face : undefined });
    }
    return [...own, ...state.events, who("wren", 1), who("bayou", 6), who("luz", 17)].sort((a, b) => a.at.localeCompare(b.at));
  },
  async onCalendar(b: Record<string, unknown>): Promise<Reply> {
    const e = state.events.find((x) => x.id === b.id);
    if (b.do === "going" && e) { e.mine = Boolean(b.on); e.going += b.on ? 1 : -1; }
    if (b.do === "drop") state.events = state.events.filter((x) => x.id !== b.id);
    if (b.do === "event") state.events.push({ id: `e${Date.now()}`, kind: "event", title: String(b.title), about: String(b.about), link: String(b.link), at: String(b.at), going: 0, mine: false });
    return { ok: true };
  },
  battles: battles(() => { const k = stage.read(); return { u: k?.username ?? "you", name: k?.profile.callName ?? "You", mini: k?.look.mini ?? MADE_UP[2].dot.mini, face: k?.look.show === "photo" ? k?.face : undefined, owner: Boolean(k?.owner) }; }, () => gradesKept()),
  tiktok: (key: string) => tiktokCard(key, gradesKept()),
  grades(on?: boolean): GradeDesk { if (on !== undefined) try { localStorage.setItem("moon-practice-grades", on ? "1" : "0"); } catch { /* It's only for show. */ } return { on: gradesKept(), total: STRAYS.length + 8, people: STRAYS.filter((s) => s.grade).map((s) => ({ name: s.name, at: s.at, level: s.grade })), last: { at: ago(95), heard: { grade: 412, "grade.hidden": 9, "grade.bare": 0, "grade.banner": 3 } } }; },
  rooms(): { brent: RoomRow[]; squad: RoomRow[]; watch: Watch } {
    const row = (id: string, u: string, days: number, on: boolean, k: number): RoomRow => { const d = someone(u); return { id, u, host: u, name: u === "practice_brent" ? "Brent" : d.name, mini: d.mini, on, startedAt: new Date(Date.now() - days * 864e5 - 7e6).toISOString(), endedAt: on ? null : new Date(Date.now() - days * 864e5).toISOString(), viewers: on ? 38 * k : 0, peak: 61 * k, likes: 4200 * k, comments: 310 * k, shares: 22 * k, follows: 9 * k, gifts: 47 * k, coins: 1830 * k, people: 74 * k, mine: false }; };
    return { brent: [row("tt_1", "practice_brent", 1, false, 3), row("tt_2", "practice_brent", 3, false, 2)], squad: [row("tt_3", "maple_jo", 0, true, 1), row("tt_4", "tuck", 2, false, 1)], watch: { on: state.watch, proven: false, host: stage.read()?.profile.tiktok ?? "", code: "PR4C71", able: true, state: state.watch ? "listening" : "off" } };
  },
  /** Half a year of made-up LIVEs, the same every time, so every date range adds up. */
  evenings() {
    const roll = (n: number) => { let h = Math.imul(n ^ 0x9e3779b9, 2654435761); h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
    const folk = [...MADE_UP.slice(1, 13).map((m) => ({ name: m.dot.name, at: m.dot.u.replace("_", "."), u: m.dot.u as string | undefined, mini: m.dot.mini as Fan["mini"] })), ...["trucker_dale", "quietkev", "Jess", "northern.lee", "banjo_bill", "moss", "Heather", "roo", "Ozzy", "pip", "La Nuit", "Sam"].map((name) => ({ name, at: name.toLowerCase().replace(/[^a-z_.]/g, ""), u: undefined, mini: undefined }))];
    const SHOP: [string, number][] = [["Rose", 1], ["Heart Me", 1], ["Finger Heart", 5], ["Doughnut", 30], ["Hat and Mustache", 99], ["Corgi", 299], ["Money Gun", 500], ["Galaxy", 1000]];
    const start = Math.floor(Date.now() / 864e5);
    return Array.from({ length: 200 }, (_, ago) => start - ago).filter((d) => roll(d) < [0.2, 0.15, 0.3, 0.4, 0.3, 0.9, 0.8][(d + 4) % 7]).map((d) => {
      const minutes = 60 + Math.floor(roll(d * 3) * 120);
      const at = d * 864e5 - 20 * 36e5;
      const good = (0.6 + roll(d * 5)) * ((d + 4) % 7 > 4 ? 1.5 : 1) * (1 + (d - start + 200) / 300);
      const here = folk.map((p, i) => ({ p, i })).filter(({ i }) => roll(d * 31 + i) < 0.75 - i * 0.022);
      const gifts = here.flatMap(({ p, i }) => (roll(d * 77 + i) < 0.5 ? [0, 1].slice(0, 1 + Math.floor(roll(d * 13 + i) * 2)).map((k): Sent => { const g = SHOP[Math.min(7, Math.floor(roll(d * 19 + i * 7 + k) ** 2 * 8 * Math.min(1, good)))]; const many = g[1] > 100 ? 1 : 1 + Math.floor(roll(d * 23 + i + k) * 30); return { id: `${d}-${i}-${k}`, at: new Date(at + minutes * 6e4 * roll(d + i * 11 + k)).toISOString(), name: p.name, handle: p.at, ...(p.u && { u: p.u }), gift: g[0], pic: "", each: g[1], many, coins: g[1] * many, to: null, live: "tt_1", going: false }; }) : []));
      const each = here.map(({ p, i }) => ({ p, i, comments: Math.floor(roll(d * 41 + i) * 30), likes: Math.floor(roll(d * 43 + i) * 900), shares: Math.floor(roll(d * 47 + i) * 2.3), follows: roll(d * 53 + i) < 0.05 ? 1 : 0 }));
      return { day: new Date(at).toISOString().slice(0, 10), at, minutes, gifts, each, peak: Math.round(here.length * 2.4 * good) };
    });
  },
  totals(q: { from: string; to: string; tz: string }): Totals | null {
    const s = readSpan({ get: (k) => q[k as "from"] ?? null });
    if (!s) return null;
    const every = pretend.evenings();
    const sums = (from: string, to: string) => {
      const L = every.filter((l) => l.day >= from && l.day <= to);
      const all = <T,>(f: (l: (typeof every)[number]) => T[]) => L.flatMap(f);
      const add = (k: "comments" | "likes" | "shares" | "follows") => all((l) => l.each).reduce((n, e) => n + e[k], 0);
      const gone = new Set(every.filter((l) => l.day < from).flatMap((l) => l.each.map((e) => e.i)));
      const here = new Set(all((l) => l.each).map((e) => e.i));
      const G = all((l) => l.gifts);
      return { L, G, sum: { lives: L.length, minutes: L.reduce((n, l) => n + l.minutes, 0), people: here.size, fresh: [...here].filter((i) => !gone.has(i)).length, comments: add("comments"), likes: add("likes"), shares: add("shares"), follows: add("follows"), gifts: G.reduce((n, g) => n + g.many, 0), coins: G.reduce((n, g) => n + g.coins, 0), givers: new Set(G.map((g) => g.name)).size, peak: Math.max(0, ...L.map((l) => l.peak)) }, gone };
    };
    const now = sums(s.from, s.to);
    const was = sums(s.was.from, s.was.to);
    const row = (l: (typeof every)[number]) => ({ comments: l.each.reduce((n, e) => n + e.comments, 0), likes: l.each.reduce((n, e) => n + e.likes, 0), follows: l.each.reduce((n, e) => n + e.follows, 0), shares: l.each.reduce((n, e) => n + e.shares, 0), coins: l.gifts.reduce((n, g) => n + g.coins, 0), gifts: l.gifts.reduce((n, g) => n + g.many, 0), people: l.each.length });
    const fans = new Map<number, Fan>();
    for (const l of [...now.L].reverse()) for (const e of l.each) { const f = fans.get(e.i) ?? { key: `${e.i}`, name: e.p.name, at: e.p.at, ...(e.p.u && { u: e.p.u, mini: e.p.mini }), coins: 0, gifts: 0, comments: 0, likes: 0, shares: 0, follows: 0, lives: 0, best: 0, score: 0, last: "", fresh: !now.gone.has(e.i) }; const g = l.gifts.filter((x) => x.name === e.p.name); f.comments += e.comments; f.likes += e.likes; f.shares += e.shares; f.follows += e.follows; f.lives += 1; f.coins += g.reduce((n, x) => n + x.coins, 0); f.gifts += g.reduce((n, x) => n + x.many, 0); f.best = Math.max(f.best, ...g.map((x) => x.coins)); f.last = new Date(l.at).toISOString(); f.score = engaged(f); fans.set(e.i, f); }
    const gifts = new Map<string, Totals["gifts"][number]>();
    for (const g of now.G) { const x = gifts.get(g.gift) ?? { name: g.gift, pic: "", each: g.each, many: 0, coins: 0 }; x.many += g.many; x.coins += g.coins; gifts.set(g.gift, x); }
    const week = new Map<number, Totals["week"][number]>();
    for (const l of now.L) { const wd = new Date(`${l.day}T12:00:00Z`).getUTCDay(); const w = week.get(wd) ?? { wd, lives: 0, coins: 0, people: 0, peak: 0 }; const r = row(l); w.lives += 1; w.coins += r.coins; w.people += r.people; w.peak = Math.max(w.peak, l.peak); week.set(wd, w); }
    return {
      from: s.from, to: s.to, tz: s.tz, sum: now.sum, was: was.sum.lives ? was.sum : null, since: every.at(-1)!.day,
      days: now.L.map((l) => ({ d: l.day, lives: 1, minutes: l.minutes, peak: l.peak, ...row(l) })).reverse(), fans: [...fans.values()], gifts: [...gifts.values()].sort((a, b) => b.coins - a.coins),
      joined: now.L.flatMap((l) => l.each.filter((e) => e.follows).map((e) => ({ name: e.p.name, at: e.p.at, ...(e.p.u && { u: e.p.u }), when: new Date(l.at).toISOString() }))), lives: now.L.map((l, i) => ({ id: `tt_${1 + (i % 2)}`, startedAt: new Date(l.at).toISOString(), minutes: l.minutes, peak: l.peak, ...row(l) })), week: [...week.values()].sort((a, b) => a.wd - b.wd),
    };
  },
  ledger(q: { from: string; to: string; by: string; find: string; skip: number; all?: boolean }): { sent: Sent[]; more: boolean } {
    const f = q.find.toLowerCase().replace(/^@/, "");
    const g = pretend.evenings().filter((l) => l.day >= q.from && l.day <= q.to).flatMap((l) => l.gifts).filter((x) => `${x.name} ${x.handle} ${x.gift}`.toLowerCase().includes(f)).sort((a, b) => (q.by === "coins" || q.by === "each" || q.by === "many" ? b[q.by] - a[q.by] : 0) || (q.by === "old" ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)));
    const n = q.all ? 20_000 : 60;
    return { sent: g.slice(q.skip, q.skip + n), more: g.length > q.skip + n };
  },
  async onRoom(b: Record<string, unknown>): Promise<Reply> { if (typeof b.watch === "boolean") state.watch = b.watch; return { ok: true }; },
  receipt(id: string, q: { find?: string; kind?: string; by?: string; who?: string; many?: number }): Receipt | null {
    const all = pretend.rooms();
    const r = [...all.brent, ...all.squad].find((x) => x.id === id);
    if (!r) return null;
    const GIFTS: [string, number][] = [["Rose", 1], ["Heart Me", 1], ["Finger Heart", 5], ["Doughnut", 30], ["Hat and Mustache", 99], ["Corgi", 299], ["Money Gun", 500], ["Galaxy", 1000]];
    const TALK = ["Evening all", "The moon looks unreal tonight", "Tyrone's the best part of this", "I just hatched a wolverine", "Coffee number four", "Say hi to Georgie for me", "How long are you on for?", "First time here, love this", "That laugh", "Goodnight squad"];
    const people = MADE_UP.slice(1, 13).map((m) => someone(m.dot.u));
    const at = (i: number) => new Date(Date.parse(r.startedAt) + i * 97_000).toISOString();
    const moments = Array.from({ length: 60 }, (_, i) => { const p = people[(i * 7) % 12]; const g = i % 4 === 2 ? GIFTS[(i * 5) % 8] : null; const f = i % 15 === 7; return { id: `${i}`, kind: (g ? "g" : f ? "f" : i % 17 === 3 ? "s" : "c") as "c" | "g" | "f" | "s", name: p.name, u: p.u, mini: p.mini, host: false, body: g ? g[0] : f || i % 17 === 3 ? "" : TALK[(i * 3) % 10], coins: g ? g[1] * (1 + (i % 3)) : 0, many: g ? 1 + (i % 3) : 1, at: at(i) }; }).reverse();
    const tot = (n: string) => moments.filter((m) => m.kind === "g" && m.body === n).reduce((s, m) => s + m.many, 0);
    return { room: r, crowd: Array.from({ length: 58 }, (_, i) => [i * 2, Math.round(r.peak * (0.35 + 0.6 * Math.sin(i / 19) + 0.08 * Math.sin(i * 1.7)))] as [number, number]).map(([a, b]) => [a, Math.max(3, Math.min(r.peak, b))]), ...(() => {
      // Half of a real room has no page here, so half of this one doesn't either.
      const came = [...people.map((p, i) => ({ key: p.u, name: p.name, at: p.u, u: p.u, mini: p.mini, comments: 41 - i * 3, likes: 900 - i * 62, shares: i % 3, follows: i % 5 === 4 ? 1 : 0, gifts: Math.max(0, 9 - i), coins: Math.max(0, 1400 - i * i * 24), me: false })),
        ...["Kayleigh", "🌻 Rosa", "northern.nate", "Tía Lupe", "bigfootbarb", "Élodie", "Ty", "queen_of_coffee"].map((name, i) => ({ key: name, name, at: name.toLowerCase().replace(/[^a-z._]/g, ""), comments: [52, 3, 0, 18, 1, 0, 27, 6][i], likes: [40, 1200, 15, 0, 330, 2, 71, 0][i], shares: [0, 4, 0, 1, 0, 0, 0, 2][i], follows: i === 5 ? 1 : 0, gifts: i === 1 ? 2 : 0, coins: i === 1 ? 598 : 0, me: false }))];
      const by = (["coins", "comments", "likes", "shares", "follows"] as const).find((x) => x === q.by);
      const w = (q.who ?? "").toLowerCase().replace(/^@/, "");
      const list = came.filter((g) => (!by || g[by] > 0) && (!w || g.name.toLowerCase().includes(w) || g.at.includes(w))).sort((a, b) => (by ? b[by] - a[by] : 0) || b.coins - a.coins || b.comments - a.comments || b.likes - a.likes);
      return { guests: list.slice(0, q.many ?? 60), guestsMore: list.length > (q.many ?? 60) };
    })(), gifts: GIFTS.map(([name, c]) => ({ name, pic: "", each: c, many: tot(name), coins: tot(name) * c })).filter((g) => g.many).sort((a, b) => b.coins - a.coins), moments: moments.filter((m) => (!q.kind || m.kind === q.kind) && (!q.find || `${m.name} ${m.body}`.toLowerCase().includes(q.find.toLowerCase()))), more: false };
  },
  checks: (): Check[] => [
    { id: "db", name: "Database", state: "good", note: "On the real site this says how fast it answers and how full it is." }, { id: "grok", name: "Tyrone's thinking", state: "off", note: "Add XAI_API_KEY in Vercel. Until then he only has his tricks." },
    { id: "live", name: "TikTok LIVE", state: "off", note: "Add TIKTOK_SIGN_API_KEY in Vercel. Without it there are no receipts, points or alerts." }, { id: "mail", name: "Email codes", state: "off", note: "Add RESEND_API_KEY in Vercel to check addresses and reset passwords by email." },
    { id: "video", name: "Story uploads", state: "off", note: "Links to YouTube and TikTok work without it. To upload files, add the four R2 settings in Vercel." }, { id: "discord", name: "Discord login", state: "good", note: "Set up. The button shows at the gate." }, { id: "code", name: "Your owner code", state: "bad", note: "SQUAD_OWNER_CODE isn't set." },
  ],
  stories(): { stories: Story[]; upload: boolean } {
    if (!state.stories.length) {
      const e = (id: string, title: string, about: string, m: number): Episode => ({ id, title, about, kind: "file", src: "", poster: null, seconds: 10, w: 1280, h: 720, live: true, at: ago(m), spot: 0, done: false, loved: false, loves: 7, views: 31 });
      state.stories = STORIES.map((s, i) => ({ id: `s${i}`, title: s.name, about: s.text, shelf: s.shelf ?? "squad", art: s.art, poster: null, episodes: i ? [] : [e("ep1", "Practice reel", "A ten-second stand-in, so you can see how an episode plays.", 900), e("ep2", "Practice reel, part two", "", 60)] }));
      state.films.set("ep1", "/stories/practice.mp4").set("ep2", "/stories/practice.mp4");
    }
    const owner = Boolean(stage.read()?.owner);
    return { upload: owner, stories: state.stories.map((s) => ({ ...s, episodes: s.episodes.filter((e) => e.live || owner).map((e) => ({ ...e })) })) };
  },
  play: (id: string) => state.films.get(id) ?? null,
  keepVideo(f: Blob) { const id = `film${Date.now()}`; state.films.set(id, URL.createObjectURL(f)); return id; },
  async onStory(b: Record<string, unknown>): Promise<Reply> {
    const s = state.stories.find((x) => x.id === (b.do === "episode" ? b.story : b.id));
    const e = state.stories.flatMap((x) => x.episodes).find((x) => x.id === b.id);
    if (b.do === "mark" && e) {
      if (typeof b.spot === "number") e.spot = b.spot;
      if (b.done) e.done = true;
      if (typeof b.loved === "boolean") { e.loves += Number(b.loved) - Number(e.loved); e.loved = b.loved; }
    } else if (b.do === "episode") {
      if (e) Object.assign(e, { title: String(b.title), about: String(b.about), live: Boolean(b.live), ...(b.poster ? { poster: String(b.poster) } : {}) });
      else {
        const link = String(b.link ?? "");
        const yt = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(link)?.[1];
        const tt = /\/video\/(\d+)/.exec(link)?.[1];
        if (!b.src && !yt && !tt) return { ok: false, error: "link" };
        const id = `ep${Date.now()}`;
        state.films.set(id, b.src ? (state.films.get(String(b.src)) ?? "") : (yt ?? tt)!);
        s?.episodes.push({ id, title: String(b.title), about: String(b.about), kind: b.src ? "file" : yt ? "youtube" : "tiktok", src: yt ?? tt ?? "", poster: b.poster ? String(b.poster) : null, seconds: Number(b.seconds ?? 0), w: Number(b.w ?? 0), h: Number(b.h ?? 0), live: Boolean(b.live), at: ago(0), spot: 0, done: false, loved: false, loves: 0, views: 0 });
        if (b.live) room().push(line(null, `New in ${s?.title}: ${String(b.title)}.`, 0, { event: { kind: "episode", what: String(b.title), more: s?.title } }));
      }
    } else if (b.do === "story") {
      if (!String(b.title).trim()) return { ok: false, error: "title" };
      const was = state.stories.find((x) => x.id === b.id);
      if (was) Object.assign(was, { title: String(b.title), about: String(b.about), shelf: SHELVES.find((x) => x === b.shelf) ?? was.shelf, ...(b.poster ? { poster: String(b.poster) } : {}) });
      else state.stories.push({ id: `s${Date.now()}`, title: String(b.title), about: String(b.about), shelf: SHELVES.find((x) => x === b.shelf) ?? "squad", art: "", poster: b.poster ? String(b.poster) : null, episodes: [] });
    } else if (b.do === "drop") state.stories.forEach((x) => { x.episodes = x.episodes.filter((y) => y.id !== b.id); });
    else if (b.do === "dropstory") state.stories = state.stories.filter((x) => x.id !== b.id);
    return { ok: true };
  },
  scores(game: string): { today: Score[]; ever: Score[] } {
    const k = stage.read();
    const bag = held(k?.bag);
    const mine = state.best[game] ?? 0;
    const top = { run: 900, trail: 14, hop: 34, jars: 168, map: 48_000 }[game] ?? 10;
    const others = MADE_UP.slice(1, 9).map((m, i): Score => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini, score: Math.round(game === "map" ? top * (1 + i * 0.31) : top * (1 - i * 0.11)), me: false }));
    const list = (n: number, much: number): Score[] => [...others.map((o) => ({ ...o, score: Math.round(o.score * much) })), ...(k && n ? [{ u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, score: n, me: true }] : [])].sort((a, b) => (game === "map" ? a.score - b.score : b.score - a.score));
    return { today: list(mine, 1), ever: list(game === "map" ? mine : Math.max(mine, bag[game as "run"] ?? 0), game === "map" ? 0.8 : 1.4) };
  },
  openMap() { state.opened ||= Date.now(); const day = dayOf(Date.now()); return { day, since: Date.now() - state.opened, ms: held(stage.read()?.bag).mapDay === day ? (state.best.map ?? 60_000) : null }; },
  async solveMap(day: string, path: number[]): Promise<Done & { ms?: number }> {
    if (!solves(starMap(day), path)) return { ok: false, error: "wrong" };
    const r = await pretend.act({ do: "map", day });
    if (!r.ok) return r;
    state.best.map = Date.now() - state.opened;
    return { ...r, ms: state.best.map };
  },
  memory(): { memory: string; pages: Page1[] } {
    const k = stage.read();
    const d = k?.docs ?? [];
    const first = BLANK_MEMORY.replace("dislikes\n", "dislikes\n- Coffee first, talking second\n").replace("Just between us\n", "Just between us\n- This is the practice copy, so nobody's really writing this down\n");
    return { memory: k ? withBasics(d[0]?.body ?? first, k.profile) : first, pages: d };
  },
  soul: () => ({ soul: state.soul, first: SOUL_MD, skills: state.skills, firstSkills: SKILLS_MD, film: "# film.md\nHow Tyrone makes a film. The whole of it is on the real site.", firstFilm: "# film.md\nHow Tyrone makes a film. The whole of it is on the real site.", library: LIBRARY_MD, firstLibrary: LIBRARY_MD }),
  about: () => stage.read()?.about ?? "",
  async onDoc(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (typeof b.soul === "string") state.soul = b.soul;
    if (typeof b.skills === "string") state.skills = b.skills;
    if (k && typeof b.about === "string") stage.write({ ...k, about: b.about });
    if (k && typeof b.memory === "string") stage.write({ ...k, docs: [{ id: String(Date.now()), body: b.memory, by: "me" as const, at: new Date().toISOString() }, ...(k.docs ?? [])].slice(0, 20) });
    if (k && Array.isArray(b.edits)) {
      const memory = amendAll(pretend.memory().memory, b.edits as Edit[]);
      if (memory.length > MOST_MEMORY) return { ok: false, error: "full" };
      const [top, ...older] = k.docs ?? [];
      // One sitting is one version, the same as on the real site.
      const sitting = top?.by === "me" && Date.now() - Date.parse(top.at) < 15 * 60_000;
      stage.write({ ...k, docs: [{ id: sitting ? top.id : String(Date.now()), body: memory, by: "me" as const, at: new Date().toISOString() }, ...(sitting || !top ? older : [top, ...older])].slice(0, 20) });
      return { ok: true, memory } as Reply;
    }
    if (k && b.forget) stage.write({ ...k, docs: [{ id: String(Date.now()), body: BLANK_MEMORY, by: "me" as const, at: new Date().toISOString() }] });
    return { ok: true };
  },
  draws() {
    if (!state.draws.length) {
      const people: [string, string | null, string, number][] = [["Juniper", "juniper", "juniper.pines", 9], ["Maple Jo", "maple_jo", "maplejo", 7], ["trucker_dale", null, "trucker_dale", 5], ["Tuck", "tuck", "tuck.tt", 4], ["Wren", "wren", "wrenbird", 3], ["Jess", null, "jess.on.the.moon", 2], ["Jess", null, "jesss_88", 2], ["Bayou", "bayou", "bayou.b", 1]];
      const live = people.map(([name, u, at, tickets]): Entry => ({ id: `t:${at}`, name, at, ...(u && { u }), tickets, live: true }));
      const make = (id: string, u: string, host: string, title: string, more: Partial<Draw>, list: Entry[], auto?: number) => { const secret = `practice-${id}-${Math.random()}`; state.draws.push({ secret, auto, typed: [], live: list, draw: { id, u, host, title, about: "", prize: "", style: "balls", knockout: false, winners: 1, official: false, seen: true, rule: null, openedAt: ago(4000), closedAt: null, sentAt: null, seal: sha256(secret), deal: null, result: null, mine: false, ...more } }); };
      const k = stage.read();
      const me: Entry = { id: "me", name: k?.profile.callName ?? "You", u: k?.username, ...(k?.profile.tiktok && { at: k.profile.tiktok }), tickets: 6, live: true };
      make("d1", "practice_brent", "Brent", "Christmas loveaway", { about: "500 coins or more in one LIVE gets you in, or say the word for free.", prize: "A Moon Squad hoodie", official: true, mine: Boolean(k?.owner), rule: { min: 500, gift: "", each: true, word: "moon me" } }, k?.owner ? live : [...live, me]);
      make("d2", "maple_jo", "Maple Jo", "Fresh jam draw", { prize: "Two jars of saskatoon jam", winners: 2 }, [...live.slice(0, 6), me], 14_000);
      const d2 = state.draws[1];
      const deal = lock("balls", d2.live, d2.draw.seal);
      if (typeof deal === "object") d2.draw.deal = deal;
    }
    return { draws: state.draws.map((d) => ({ ...d.draw, ...(d.draw.deal?.entries.some((e) => e.id === "me") && { you: d.draw.result?.winners.includes(d.draw.deal.entries.find((e) => e.id === "me")!.name) ? "won" as const : "in" as const }) })), gifts: ["Rose", "Heart Me", "Money Gun", "Galaxy"] };
  },
  draw(id: string): OneDraw | null {
    const d = (pretend.draws(), state.draws.find((x) => x.draw.id === id));
    if (!d) return null;
    const site = Boolean(d.draw.rule?.site) && !d.draw.deal;
    // Maple Jo's starts by itself a little while after you sit down, so there's one to watch.
    if (d.auto && !d.draw.result) { if (d.auto < 1e6) d.auto += Date.now(); if (Date.now() > d.auto && d.draw.deal) { const r = run(d.draw, d.draw.deal, d.secret); Object.assign(d.draw, { result: r, closedAt: r.at }); } }
    return { ...structuredClone({ draw: d.draw, typed: d.draw.deal ? [] : d.typed, live: d.draw.deal ? [] : site ? d.live.filter((e) => e.u) : d.live }), away: site && d.draw.mine ? d.live.filter((e) => !e.u).map((e) => ({ name: e.name, at: e.at })) : [], close: !d.draw.deal && d.draw.rule ? [{ name: "Heather", at: "heather.w", coins: 430 }, { name: "quietkev", at: "quietkev", coins: 212 }] : [], me: "me", now: Date.now(), pics: {} };
  },
  async onDraw(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (b.do === "new") {
      const r = readDraw(b);
      if (!r || !k) return { ok: false, error: "check" };
      const id = `d${Date.now()}`;
      const secret = `practice-${id}-${Math.random()}`;
      state.draws.unshift({ secret, draw: { id, u: k.username, host: k.profile.callName, ...r, official: r.official && Boolean(k.owner), openedAt: ago(0), closedAt: null, sentAt: null, seal: sha256(secret), deal: null, result: null, mine: true }, typed: [], live: [] });
      return { ok: true, id };
    }
    const d = state.draws.find((x) => x.draw.id === b.id);
    if (!d) return { ok: false, error: "nobody" };
    const open = !d.draw.deal;
    if (b.do === "add" && open) {
      const l = readEntries(b.text);
      if (!l.length) return { ok: false, error: "check" };
      d.typed.push(...l.map((e, i): Typed => { const m = MADE_UP.find((x) => x.dot.u === (e.at ?? e.name.toLowerCase()) || x.dot.name.toLowerCase() === e.name.toLowerCase())?.dot; const known = d.live.find((x) => e.at && x.at === e.at); return { ...e, id: known?.id ?? e.id ?? `n:${e.name.toLowerCase()}`, ...(known?.u && { u: known.u }), n: `${Date.now()}${i}`, ...(m && !known?.u && { maybe: { u: m.u, name: m.name } }) }; }));
    }
    if (b.do === "entry" && open) d.typed = Number(b.tickets) > 0 ? d.typed.map((e) => (e.n === b.entry ? { ...e, tickets: Number(b.tickets) } : e)) : d.typed.filter((e) => e.n !== b.entry);
    if (b.do === "link" && open) d.typed = d.typed.map((e) => (e.n === b.entry ? { ...e, u: String(b.u), id: `u:${String(b.u)}`, maybe: undefined } : e));
    if (b.do === "edit" && open) Object.assign(d.draw, readDraw({ ...d.draw, ...b }));
    if (b.do === "sent") d.draw.sentAt = b.on === false ? null : ago(0);
    if (b.do === "open" && !d.draw.result && d.draw.deal) { d.draw.deal = null; (d as { again?: number }).again = ((d as { again?: number }).again ?? 0) + 1; }
    if (b.do === "drop") state.draws = state.draws.filter((x) => x !== d);
    if (b.do === "lock" || b.do === "run") {
      if (d.draw.result) return { ok: false, error: "closed" };
      if (!d.draw.deal) { const deal = lock(d.draw.style, [...d.typed, ...(d.draw.rule?.site ? d.live.filter((e) => e.u) : d.live)].map(({ id, name, tickets, at, u, live }) => ({ id, name, tickets, ...(at && { at }), ...(u && { u }), ...(live && { live }) })), d.draw.seal, (d as { again?: number }).again ?? 0); if (typeof deal === "string") return { ok: false, error: deal }; d.draw.deal = deal; }
      if (b.do === "run") { const r = run(d.draw, d.draw.deal, d.secret); Object.assign(d.draw, { result: r, closedAt: r.at }); }
      return { ok: true, draw: structuredClone(d.draw), now: Date.now() };
    }
    if (b.do === "tell") {
      const r = d.draw.result;
      if (r && shown(r, Date.now() + 3000) && d.draw.official) room().push(line(null, `${d.draw.title}: the winner is ${r.winners.join(", ")}!`, 0, { event: { kind: "draw", name: r.winners.join(", "), what: d.draw.title, more: d.draw.prize } }));
    }
    return { ok: true };
  },
  // Brent's copies. These ones are made up, and going back to one changes nothing.
  copies: (): Copies => ({ state: "on", night: null, copies: [...kept, ...[0, 1, 2, 3, 4, 5].map((d): Copy => ({ ...readName(nameFor("night", Date.now() - (d * 24 + 9.3) * 3600_000))!, bytes: 3_140_000 - d * 61_000 }))] }),
  async onCopy(b: { do: string; id?: string; code?: string }): Promise<Reply> {
    await new Promise((ok) => setTimeout(ok, 700));
    if (b.do === "make" || b.do === "bring") { const c = { ...readName(nameFor(b.do === "make" ? "hand" : "phone"))!, bytes: 3_160_000 }; kept.unshift(c); return { ok: true, id: c.id }; }
    if (b.do === "save") return { ok: false, error: "gone" };
    if (b.code === "wrong") return { ok: false, error: "code" };
    const at = readName(b.id ?? "")?.at ?? new Date().toISOString();
    return { ok: true, inside: { at, people: 31, said: 1204, tables: 84, joined: ["juniper", "tuck"], joinedMore: 0, since: 57 } satisfies Inside };
  },
  async rings(): Promise<Case> {
    const shipped: Ring[] = [
      { id: "harvest-moon", name: "Harvest Moon", about: "", shelf: "", mime: "image/webp", side: 1254, bytes: 433214, sha: "659bb8d2bf1f82b1495ce58f4bd912d99bfbad70344186590b46bd5f2888e6ce", open: 31, reach: 47, shipped: true, retired: false, at: "2026-01-02T00:00:00Z", worn: true, wearers: 14 },
      { id: "ravens-midnight", name: "Raven's Midnight", about: "", shelf: "", mime: "image/webp", side: 1254, bytes: 440950, sha: "8a6d9d80a80b013d95d82701d3ac00763f6d4d941c7fe5f900ba7c6dc2c84b20", open: 31, reach: 44.5, shipped: true, retired: false, at: "2026-01-01T00:00:00Z", worn: false, wearers: 9 },
    ];
    // Two made-up collections out of the same two pictures, so there's a vault to look in.
    const old = shipped.map((r, i): Ring => ({ ...r, name: ["First Frost", "Long Night"][i], shelf: "Winter 2025", at: "2025-12-01T00:00:00Z", worn: i === 0, wearers: [31, 22][i] }));
    const all: Ring[] = [...state.rings.map((r) => ({ ...r.ring, ...state.edits[r.ring.id] })), ...shipped.map((r) => ({ ...r, shelf: "The first two", ...state.edits[r.id] })), ...old];
    for (const r of all) if (r.shelf && !state.sets.some((s) => s.name === r.shelf)) state.sets.unshift({ name: r.shelf, about: "", openedAt: ago(0), retiredAt: "", place: 0 });
    return { rings: stage.read()?.owner ? all : all.filter((r) => !r.retired), sets: state.sets.map((s) => ({ ...s })) };
  },
  ringUrl: (id: string) => state.rings.find((r) => r.ring.id === id)?.url ?? "",
  ringBlob: (id: string) => state.rings.find((r) => r.ring.id === id)!.blob,
  async onRing(b: Record<string, unknown>): Promise<Reply> {
    const id = String(b.id ?? "");
    if (b.do === "new" && readRing(b.ring)) state.bits = { id: `mine-${Date.now()}`, ring: b.ring, parts: [] };
    else if (b.do === "part" && state.bits) state.bits.parts[Number(b.n)] = Uint8Array.from(atob(String(b.data)), (c) => c.charCodeAt(0));
    else if (b.do === "finish" && state.bits) {
      const r = { ...readRing(state.bits.ring)!, id, shipped: false, retired: false, at: ago(0), worn: false, wearers: 0 };
      const blob = new Blob(state.bits.parts as BlobPart[], { type: r.mime });
      state.rings.unshift({ ring: r, blob, url: URL.createObjectURL(blob) });
    } else if (b.do === "edit") {
      const c = Object.fromEntries(Object.entries(b).filter(([k, v]) => ["name", "about", "shelf", "retired"].includes(k) && v !== undefined));
      state.edits[id] = { ...state.edits[id], ...c };
    } else if (b.do === "wore") state.edits[id] = { ...state.edits[id], worn: true };
    else if (b.do === "set") {
      const s = state.sets.find((x) => x.name === b.name);
      if (!s) return { ok: false, error: "ring" };
      if (typeof b.about === "string") s.about = b.about;
      if (typeof b.retired === "boolean") s.retiredAt = b.retired ? ago(0) : "";
      if (typeof b.to === "string" && b.to && b.to !== s.name) { for (const r of (await pretend.rings()).rings) if (r.shelf === s.name) state.edits[r.id] = { ...state.edits[r.id], shelf: b.to }; s.name = b.to; }
    } else if (b.do === "drop") state.rings = state.rings.filter((r) => r.ring.id !== id);
    else return { ok: false, error: "ring" };
    return { ok: true, id: state.bits?.id ?? id };
  },
  tickets(desk: boolean): Ticket[] | null {
    const k = stage.read();
    if (desk) return k?.owner ? tix().map((t) => ({ ...t, fresh: Boolean(t.fresh2), from: t.from === undefined ? { u: k.username, name: k.profile.callName, mini: k.look.mini } : t.from })) : null;
    return tix().filter((t) => t.from === undefined).map((t) => ({ ...t }));
  },
  async onHelp(b: Record<string, unknown>): Promise<Reply> {
    const all = tix();
    const t = all.find((x) => x.id === b.id);
    const text = readWords(b.text);
    if (b.do === "ask") {
      const a = readAsk({ ...b, media: null });
      if (!a) return { ok: false, error: "text" };
      const id = `t${Date.now()}`;
      all.unshift({ ...a, id, media: typeof b.media === "string" ? b.media : null, state: "new", fresh: false, fresh2: true, at: ago(0), moved: ago(0), notes: [] });
      return { ok: true, id };
    }
    if (!t) return { ok: false, error: "nobody" };
    if ((b.do === "add" || b.do === "answer") && !text) return { ok: false, error: "text" };
    if (b.do === "add") { t.notes = [...t.notes, { desk: false, body: text, at: ago(0) }]; t.fresh2 = true; if (t.state === "done") t.state = "new"; }
    if (b.do === "answer") { t.notes = [...t.notes, { desk: true, body: text, at: ago(0) }]; t.fresh = true; }
    if (b.do === "read") t.fresh = false;
    if (b.do === "seen" || b.do === "answer" || b.do === "state") t.fresh2 = false;
    if (b.do === "answer" || b.do === "state") t.state = b.state as State;
    if (b.do === "drop") all.splice(all.indexOf(t), 1);
    return { ok: true, ...(b.do === "answer" ? { told: t.from === null ? "nobody" : "site" } : {}) };
  },
  drop: () => (state.drop && state.drop.until > Date.now() ? state.drop : null),
  // ---- dust from Brent ----
  dustDesk() {
    const k = stage.read();
    const people = [...(k ? [{ u: k.username, name: k.profile.callName, face: k.look.show === "photo" ? k.face : undefined, mini: k.look.mini, came: false, dust: held(k.bag).dust, me: true }] : []), ...MADE_UP.slice(1).map((m, i) => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini, came: i % 3 === 0, dust: 25 + ((i * 37) % 180), me: false }))];
    const given = (k?.bonus ?? []).map((g) => ({ batch: g.batch, dust: g.dust, eggs: g.eggs ?? 0, why: g.why, at: g.at, people: g.who.slice(0, 12).map((u) => ({ u, name: people.find((p) => p.u === u)?.name ?? u })), n: g.who.length, seen: g.seen ? 1 : 0, thanked: g.thanked ? 1 : 0 })).reverse();
    return { friends: people, given, month: given.reduce((t, g) => t + g.dust * g.n, 0) };
  },
  giveDust(raw: Handing): Reply {
    const k = stage.read();
    const h = readHanding(raw);
    if (!k?.owner) return { ok: false, error: "not yours" };
    if (typeof h === "string") return { ok: false, error: h };
    if (k.bonus?.some((g) => g.batch === h.batch)) return { ok: true, n: 0, ...pretend.dustDesk() };
    const bag = held(k.bag);
    stage.write({ ...k, ...(h.who.includes(k.username) && { bag: { ...bag, dust: bag.dust + h.dust, eggs: bag.eggs + h.eggs } }), bonus: [...(k.bonus ?? []), { ...h, id: (k.bonus?.at(-1)?.id ?? 0) + 1, at: new Date().toISOString(), seen: false, thanked: false }] });
    return { ok: true, n: h.who.length, ...pretend.dustDesk() };
  },
  fanDesk(): FanDesk {
    const plan = fanKept();
    const people = Object.entries(FANS).map(([u, f]) => ({ u, name: someone(u).name, at: u, level: f.level, from: Math.max(1, f.level - 1), asleep: f.asleep })).sort((a, b) => b.level - a.level);
    const waits = (past: FanPlan["past"]) => people.reduce((n, p) => n + fanSum(fanOwed({ per: plan.per, past, me: { ...fanMe(), level: p.level, best: p.level, from: p.from, paid: [] } }), plan.per), 0);
    return { plan, people, others: 38, last: { at: ago(95), heard: { badge: 412, club: 0, "badge.bare": 3, "badge.gray": 409, "people.heard": 43 } }, rules: { known: 0, off: [] }, due: { here: waits("here"), all: waits("all") } };
  },
  saveFans(plan: FanPlan): FanDesk { const k = stage.read(); if (k) stage.write({ ...k, fan: { paid: [], ...k.fan, plan } }); return pretend.fanDesk(); },
  gifts(all: boolean): Bonus[] {
    const k = stage.read();
    return (k?.bonus ?? []).filter((g) => g.who.includes(k!.username) && (all || !g.seen)).map(({ id, dust, eggs, why, at }) => ({ id, dust, eggs: eggs ?? 0, why, at }));
  },
  company(who: string): Company | null {
    const p = stage.page(who || (stage.read()?.username ?? ""));
    if (p?.me) state.met = true;
    return p && { callers: p.guests.map((g, i) => ({ ...g, here: i === 0, days: i ? 0 : 3, paid: false })), host: p.me || p.username.length % 2 === 0, last: state.romp && Date.now() - state.romp.at < 36e5 && state.romp.who === p.username ? { ...state.romp.one, ago: Date.now() - state.romp.at } : null };
  },
  romp(host: string, guest: string, kind: Romp): { ok: true; last: Romped; dust: number } {
    const u = stage.read()?.username ?? "";
    const last: Romped = { id: Date.now() % 1e9, kind, u: guest || u, by: u, ago: 0 };
    state.romp = { at: Date.now(), who: host || u, one: last };
    return { ok: true, last, dust: 0 };
  },
  openGift(id: number, thanks: boolean): Reply {
    const k = stage.read();
    if (k) stage.write({ ...k, bonus: k.bonus?.map((g) => (g.id === id ? { ...g, seen: true, thanked: g.thanked || thanks } : g)) });
    return { ok: true };
  },
  async desk(b?: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (b?.do && k) {
      let all = roles();
      if (b.do === "role") { const name = String(b.name ?? "").trim().slice(0, 20); if (!name) return { ok: false, error: "name" }; if (all.some((r) => r.name.toLowerCase() === name.toLowerCase() && r.id !== b.role)) return { ok: false, error: "taken" }; all = b.role ? all.map((r) => (r.id === b.role ? { ...r, name, color: String(b.color) } : r)) : [...all, { id: Date.now(), name, color: String(b.color), who: [] }]; }
      if (b.do === "unrole") all = all.filter((r) => r.id !== b.role);
      if (b.do === "first") all = [...all.filter((r) => r.id === b.role), ...all.filter((r) => r.id !== b.role)];
      if (b.do === "give") { const u = String(b.who); const name = u === k.username ? k.profile.callName : MADE_UP.find((m) => m.dot.u === u)?.dot.name; if (!name) return { ok: false, error: "nobody" }; all = all.map((r) => (r.id !== b.role ? r : { ...r, who: b.on === false ? r.who.filter((w) => w.u !== u) : [...r.who.filter((w) => w.u !== u), { u, name }] })); }
      stage.write({ ...k, roles: all });
      return { ok: true, roles: all };
    }
    if (b?.eggs) state.drop = { id: `practice:${Date.now()}`, until: Date.now() + DROP_MINUTES * 60_000 };
    if (typeof b?.live === "boolean") state.live = b.live;
    if (typeof b?.pictures === "boolean") practicePictures.pause(!b.pictures);
    return { ok: true, told: 0, live: state.live, ear: { on: false, state: "new", triedAt: null, host: "fancybannock_" }, faces: [], flagged: [], said: [], oops: [], alerts: 0, people: [], roles: roles() };
  },
};
/** Groups, and everybody in them, made up. */
pretend.groups = groups({
  me: () => { const k = stage.read(); return k ? { u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, ink: k.look.ink, owner: Boolean(k.owner), ...(k.look.bubble && { bubble: k.look.bubble }) } : null; },
  in: () => pretend.letters.box().gate === "in", friends: () => pretend.friends().friends, blocked: () => pals().blocked, someone, media: mediaOf, picture: (id, url) => { state.files.set(id, url); }, card: practiceCard, ago,
  sticker: (id) => { const s = state.stickers.find((x) => x.id === id); return s && { id: s.id, media: s.media, name: s.name }; },
});
/** Private messages, all of them made up too. */
pretend.letters = letters({
    me: () => stage.read()?.username ?? "me",
    media: mediaOf, settings: () => stage.read()?.settings, friends: () => pretend.friends().friends, blocked: () => pals().blocked, owner: () => Boolean(stage.read()?.owner), best: (g) => pretend.club().bag[g as "hop"] ?? 0,
    give: (what, id) => { const k = stage.read(); if (!k) return "guest"; const b = pretend.club().bag, g = b.garden; const from = what === "seed" ? g.seeds : what === "fruit" ? g.fruit : g.cut; if (!from[id]) return "locked"; const { [id]: had, ...rest } = from; const next = had > 1 ? { ...rest, [id]: had - 1 } : rest; stage.write({ ...k, bag: { ...b, garden: { ...g, ...(what === "seed" ? { seeds: next } : what === "fruit" ? { fruit: next } : { cut: next }) } } }); return ""; },
    water: async (u) => { const r = await stage.onPage({ do: "splash", who: u }); return r.ok ? "" : r.error ?? "x"; }, visit: async (u) => { const r = await stage.onPage({ do: "visit", who: u }); return r.ok ? "" : r.error ?? "x"; },
});
