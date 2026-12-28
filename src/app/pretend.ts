import type { Check } from "../lib/home/check.server";
import type { Score } from "../lib/home/purse.server";
import { solves, starMap } from "../lib/home/starmap";
import type { Episode, Story } from "../lib/home/stories.server";
import { STORIES } from "./content";
import { dayOf, play, readBag, statsOf, type Act, type Facts } from "../lib/home/bag";
import { DROP_MINUTES, type Drop } from "../lib/home/drops";
import { BLANK_MEMORY } from "../lib/home/docs";
import { readDraw, readEntries, run, tidyEntries, type Draw, type Entry } from "../lib/home/draws";
import type { Receipt, RoomRow } from "../lib/home/receipts.server";
import { SOUL_MD } from "../lib/home/soul";
import type { Happening, Now } from "../lib/home/town.server";
import { MARKS, readFire, readPoll, summons, type Fire, type Mark, type Said, type Sticker } from "../lib/home/fire";
import { readRing, type Ring } from "../lib/home/rings";
import type { Standing } from "../lib/home/shape";
import type { Board, BoardRow, Category, Period } from "../lib/squad/contract";
import { stage, type Club, type Done, type Page1, type Reply, type Typed, type Watch } from "./api";
import { readAsk, readWords, type State, type Ticket } from "../lib/home/tickets";
import { SHELVES } from "../lib/home/shelves";
import { MADE_UP } from "./made-up";
import { MOON, pick } from "./voice";

/**
 * The practice copy's half of everything the server does for real: the same rules, played out in this browser with
 * made-up people. Nothing here runs on the real site.
 */
export const STANDING: Standing = { points: 1240, lives: 12, rank: 6, squadRank: 5, week: { points: 86, rank: 4 } };
const state: { drop: Drop | null; live: boolean; said: Said[]; next: number; rings: { ring: Ring; blob: Blob; url: string }[]; bits: { id: string; ring: unknown; parts: Uint8Array[] } | null; edits: Record<string, Partial<Ring>>; files: Map<string, string>; stickers: Sticker[]; draws: { draw: Draw; typed: Typed[]; live: Entry[] }[]; events: Happening[]; soul: string; watch: boolean; stories: Story[]; films: Map<string, string>; opened: number; best: Record<string, number> } = { drop: null, live: false, said: [], next: 100, rings: [], bits: null, edits: {}, files: new Map(), stickers: [], draws: [], events: [], soul: SOUL_MD, watch: false, stories: [], films: new Map(), opened: 0, best: {} };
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
    state.said.push(line(null, "Wren has a Little Moon. My sensors are still arguing about it.", 18, { event: { kind: "legendary", u: "wren", name: "Wren", what: "Little Moon" } }));
    state.said.push(line("maple_jo", "", 12, { poll: { id: "p1", question: "What are we playing on Friday?", options: [{ text: "Fortnite", votes: 4, mine: false }, { text: "Minecraft", votes: 6, mine: false }, { text: "Cards, like civilised people", votes: 3, mine: false }], voters: 13, many: false, secret: false, endsAt: new Date(Date.now() + 5 * 36e5).toISOString(), over: false } }));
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

export const pretend = {
  club: (): Club => ({ bag: readBag(stage.read()?.bag), facts: facts(), said: room().at(-1)?.id ?? 0 }),
  stats: () => statsOf(readBag(stage.read()?.bag), facts()),
  async act(a: Act): Promise<Done> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const r = play(readBag(k.bag), a, facts(), Date.now(), Math.random());
    // Nobody wants to wait eight hours to see how it works.
    if (r.ok && a.do === "trip" && r.bag.trip) r.bag.trip = { ...r.bag.trip, back: Date.now() + 8000 + a.h * 1500 };
    if (r.ok) stage.write({ ...k, bag: r.bag });
    if (r.ok && a.do === "game") state.best[a.game] = Math.max(state.best[a.game] ?? 0, a.score);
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
  fire: (): Fire => ({ pinned: room().find((s) => s.pinned && !s.gone) ?? null, said: room().map((s) => ({ ...s })), rev: Date.now(), here: { n: 4, faces: ["juniper", "wren", "bayou"].map(someone) } }),
  async onFire(b: { do: string; id?: number | string; text?: string; to?: number | null; mark?: Mark; on?: boolean; media?: string; sticker?: string; name?: string; pick?: number; [k: string]: unknown }): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const all = room();
    const at = all.find((s) => s.id === b.id);
    if (b.do === "say") {
      const body = readFire(b.text);
      const st = state.stickers.find((s) => s.id === b.sticker);
      if (!body && !b.media && !st) return { ok: false, error: "text" };
      const re = all.find((s) => s.id === b.to);
      const last = all.at(-1);
      const me = { u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, ink: k.look.ink, owner: Boolean(k.owner) };
      const s = line(null, body, 0, { mine: true, from: me, re: re ? { id: re.id, name: re.from?.name ?? "Tyrone", body: re.body } : null, ...(b.media && { media: { id: b.media, kind: b.media.startsWith("voice") ? "voice" as const : "photo" as const, w: 0, h: 0, seconds: 0 } }), ...(st && { sticker: { id: st.id, media: st.media, name: st.name } }) });
      all.push(s);
      return { ok: true, id: s.id, woke: Boolean(body) && summons(body, { toTyrone: Boolean(re && !re.from), talking: Boolean(last && !last.from) }) };
    }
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
    if (b.do === "edit") Object.assign(at, { body: readFire(b.text), edited: true });
    if (b.do === "pin") all.forEach((s) => { s.pinned = s === at && b.on !== false; });
    if (b.do === "wake") {
      const s = line(null, "", 0, { thinking: true, re: { id: at.id, name: at.from?.name ?? "", body: at.body } });
      all.push(s);
      await wait(1600);
      Object.assign(s, { thinking: false, body: aboutPicture(at) ? "I can see there's a picture there, partner, but my eyes aren't plugged in on the practice porch. On the real site I'll take a proper look and tell you what I think." : answers(at.body) });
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
  stickers: () => state.stickers,
  media: (id: string) => state.files.get(id) ?? "",
  keepMedia(b: Blob) { const id = `${b.type.startsWith("audio") ? "voice" : "pic"}${Date.now()}`; state.files.set(id, URL.createObjectURL(b)); return id; },
  now: (): Now => ({ v: "", said: room().at(-1)?.id ?? 0, last: { name: room().at(-1)?.from?.name ?? "Tyrone", body: room().at(-1)?.body || "Started a poll" }, rooms: [pretend.rooms().squad[0]], next: pretend.calendar().slice(0, 6), knocks: [], help: { mine: tix().filter((t) => !t.from && t.fresh).length, desk: stage.read()?.owner ? tix().filter((t) => t.from !== undefined && t.fresh2 && t.state !== "done").length : 0 } }),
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
  rooms(): { brent: RoomRow[]; squad: RoomRow[]; watch: Watch } {
    const row = (id: string, u: string, days: number, on: boolean, k: number): RoomRow => { const d = someone(u); return { id, u, host: u, name: u === "practice_brent" ? "Brent" : d.name, mini: d.mini, on, startedAt: new Date(Date.now() - days * 864e5 - 7e6).toISOString(), endedAt: on ? null : new Date(Date.now() - days * 864e5).toISOString(), viewers: on ? 38 * k : 0, peak: 61 * k, likes: 4200 * k, comments: 310 * k, shares: 22 * k, follows: 9 * k, gifts: 47 * k, coins: 1830 * k, people: 74 * k, mine: false }; };
    return { brent: [row("tt_1", "practice_brent", 1, false, 3), row("tt_2", "practice_brent", 3, false, 2)], squad: [row("tt_3", "maple_jo", 0, true, 1), row("tt_4", "tuck", 2, false, 1)], watch: { on: state.watch, proven: false, host: stage.read()?.profile.tiktok ?? "", code: "PR4C71", able: true, state: state.watch ? "listening" : "off" } };
  },
  async onRoom(b: Record<string, unknown>): Promise<Reply> { if (typeof b.watch === "boolean") state.watch = b.watch; return { ok: true }; },
  receipt(id: string, q: { find?: string; kind?: string }): Receipt | null {
    const all = pretend.rooms();
    const r = [...all.brent, ...all.squad].find((x) => x.id === id);
    if (!r) return null;
    const GIFTS: [string, number][] = [["Rose", 1], ["Heart Me", 1], ["Finger Heart", 5], ["Doughnut", 30], ["Hat and Mustache", 99], ["Corgi", 299], ["Money Gun", 500], ["Galaxy", 1000]];
    const TALK = ["Evening all", "The moon looks unreal tonight", "Tyrone's the best part of this", "I just hatched a wolverine", "Coffee number four", "Say hi to Georgie for me", "How long are you on for?", "First time here, love this", "That laugh", "Goodnight squad"];
    const people = MADE_UP.slice(1, 13).map((m) => someone(m.dot.u));
    const at = (i: number) => new Date(Date.parse(r.startedAt) + i * 97_000).toISOString();
    const moments = Array.from({ length: 60 }, (_, i) => { const p = people[(i * 7) % 12]; const g = i % 4 === 2 ? GIFTS[(i * 5) % 8] : null; const f = i % 15 === 7; return { id: `${i}`, kind: (g ? "g" : f ? "f" : i % 17 === 3 ? "s" : "c") as "c" | "g" | "f" | "s", name: p.name, u: p.u, mini: p.mini, host: false, body: g ? g[0] : f || i % 17 === 3 ? "" : TALK[(i * 3) % 10], coins: g ? g[1] * (1 + (i % 3)) : 0, many: g ? 1 + (i % 3) : 1, at: at(i) }; }).reverse();
    const tot = (n: string) => moments.filter((m) => m.kind === "g" && m.body === n).reduce((s, m) => s + m.many, 0);
    return { room: r, crowd: Array.from({ length: 58 }, (_, i) => [i * 2, Math.round(r.peak * (0.35 + 0.6 * Math.sin(i / 19) + 0.08 * Math.sin(i * 1.7)))] as [number, number]).map(([a, b]) => [a, Math.max(3, Math.min(r.peak, b))]), guests: people.map((p, i) => ({ key: p.u, name: p.name, u: p.u, mini: p.mini, comments: 41 - i * 3, likes: 900 - i * 62, shares: i % 3, follows: i % 5 === 4 ? 1 : 0, gifts: Math.max(0, 9 - i), coins: Math.max(0, 1400 - i * i * 24), me: false })), gifts: GIFTS.map(([name, c]) => ({ name, many: tot(name), coins: tot(name) * c })).filter((g) => g.many).sort((a, b) => b.coins - a.coins), moments: moments.filter((m) => (!q.kind || m.kind === q.kind) && (!q.find || `${m.name} ${m.body}`.toLowerCase().includes(q.find.toLowerCase()))), more: false };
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
    const bag = readBag(k?.bag);
    const mine = state.best[game] ?? 0;
    const top = { run: 900, trail: 14, hop: 34, map: 48_000 }[game] ?? 10;
    const others = MADE_UP.slice(1, 9).map((m, i): Score => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini, score: Math.round(game === "map" ? top * (1 + i * 0.31) : top * (1 - i * 0.11)), me: false }));
    const list = (n: number, much: number): Score[] => [...others.map((o) => ({ ...o, score: Math.round(o.score * much) })), ...(k && n ? [{ u: k.username, name: k.profile.callName, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, score: n, me: true }] : [])].sort((a, b) => (game === "map" ? a.score - b.score : b.score - a.score));
    return { today: list(mine, 1), ever: list(game === "map" ? mine : Math.max(mine, bag[game as "run"] ?? 0), game === "map" ? 0.8 : 1.4) };
  },
  openMap() { state.opened ||= Date.now(); const day = dayOf(Date.now()); return { day, since: Date.now() - state.opened, ms: readBag(stage.read()?.bag).mapDay === day ? (state.best.map ?? 60_000) : null }; },
  async solveMap(day: string, path: number[]): Promise<Done & { ms?: number }> {
    if (!solves(starMap(day), path)) return { ok: false, error: "wrong" };
    const r = await pretend.act({ do: "map", day });
    if (!r.ok) return r;
    state.best.map = Date.now() - state.opened;
    return { ...r, ms: state.best.map };
  },
  memory(): { memory: string; pages: Page1[] } { const d = stage.read()?.docs ?? []; return { memory: d[0]?.body ?? BLANK_MEMORY.replace("campfire\n", "campfire\n- Always has the coffee on\n").replace("us\n", "us\n- This is the practice copy, so nobody's really writing this down\n"), pages: d }; },
  soul: () => ({ soul: state.soul, first: SOUL_MD }),
  async onDoc(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (typeof b.soul === "string") state.soul = b.soul;
    if (k && typeof b.memory === "string") stage.write({ ...k, docs: [{ id: String(Date.now()), body: b.memory, by: "me" as const, at: new Date().toISOString() }, ...(k.docs ?? [])].slice(0, 20) });
    if (k && b.forget) stage.write({ ...k, docs: [] });
    return { ok: true };
  },
  draws() {
    if (!state.draws.length) state.draws.push({ draw: { id: "d1", u: "practice_brent", host: "Brent", title: "Christmas loveaway", about: "500 coins or more in one LIVE gets you in.", prize: "A Moon Squad hoodie", style: "balls", knockout: false, winners: 1, official: true, rule: { min: 500, gift: "", each: true }, openedAt: ago(4000), closedAt: null, result: null, mine: true }, typed: [], live: [["Juniper", 9], ["Tuck", 4], ["Maple Jo", 7], ["Wren", 3], ["Bayou", 1], ["Heather", 2]].map(([name, tickets]) => ({ name: String(name), tickets: Number(tickets) })) });
    return { draws: state.draws.map((d) => d.draw), gifts: ["Rose", "Heart Me", "Money Gun", "Galaxy"] };
  },
  draw: (id: string) => { const d = state.draws.find((x) => x.draw.id === id); return d ? structuredClone(d) : null; },
  async onDraw(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (b.do === "new") {
      const r = readDraw(b);
      if (!r || !k) return { ok: false, error: "check" };
      const id = `d${Date.now()}`;
      state.draws.unshift({ draw: { id, u: k.username, host: k.profile.callName, ...r, official: r.official && Boolean(k.owner), openedAt: ago(0), closedAt: null, result: null, mine: true }, typed: [], live: [] });
      return { ok: true, id };
    }
    const d = state.draws.find((x) => x.draw.id === b.id);
    if (!d) return { ok: false, error: "nobody" };
    if (b.do === "add") { const l = readEntries(b.text); if (!l.length) return { ok: false, error: "check" }; d.typed.push(...l.map((e, i) => ({ ...e, id: `${Date.now()}${i}` }))); }
    if (b.do === "entry") d.typed = Number(b.tickets) > 0 ? d.typed.map((e) => (e.id === b.entry ? { ...e, tickets: Number(b.tickets) } : e)) : d.typed.filter((e) => e.id !== b.entry);
    if (b.do === "edit") Object.assign(d.draw, readDraw({ ...d.draw, ...b }));
    if (b.do === "drop") state.draws = state.draws.filter((x) => x !== d);
    if (b.do === "run") {
      const r = run(d.draw, tidyEntries([...d.typed, ...d.live]), (n) => Math.floor(Math.random() * n), String(Math.random()));
      if (typeof r === "string") return { ok: false, error: r };
      Object.assign(d.draw, { result: r, closedAt: r.at });
      return { ok: true, draw: d.draw };
    }
    if (b.do === "tell") {
      const r = d.draw.result;
      if (r && d.draw.official) room().push(line(null, `${d.draw.title}: the winner is ${r.winners.join(", ")}!`, 0, { event: { kind: "draw", name: r.winners.join(", "), what: d.draw.title, more: d.draw.prize } }));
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
  async desk(b?: Record<string, unknown>): Promise<Reply> {
    if (b?.eggs) state.drop = { id: `practice:${Date.now()}`, until: Date.now() + DROP_MINUTES * 60_000 };
    if (typeof b?.live === "boolean") state.live = b.live;
    return { ok: true, told: 0, live: state.live, ear: { on: false, state: "new", triedAt: null, host: "fancybannock_" }, faces: [], flagged: [], said: [], oops: [], alerts: 0, people: [] };
  },
};
