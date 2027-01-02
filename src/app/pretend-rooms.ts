import { readBackdrop } from "../lib/home/backdrop";
import { readFire, readPoll, type Did, type Media, type Nod, type Peek, type Said, type Someone } from "../lib/home/fire";
import { readGif } from "../lib/home/gifs";
import { readPlan } from "../lib/home/plans";
import { decided, nextIn, onPlan, planned, ringing } from "./pretend-plans";
import { markAt, type Mark } from "../lib/home/marks";
import type { Mate } from "../lib/home/friends";
import { forBoth, type Backdrop } from "../lib/home/backdrop";
import { MOST_NEWS, NEWS, type NewsCard, type RoomCard, type RoomFire, type RoomMate } from "../lib/home/rooms";
import type { Ink } from "../lib/home/shape";
import type { Reply } from "./api";

/** Group chats for the practice copy. The same rules as the real ones, with made-up people who answer now and then. */
type Me = Someone & { ink: Ink; owner: boolean; bubble?: string };
type Hooks = { me(): Me | null; in(): boolean; friends(): (Mate & { on: boolean })[]; blocked(): string[]; someone(u: string): Someone & { ink: Ink; owner: boolean }; media(id: string): Media; picture(id: string, url: string): void; sticker(id: string): Said["sticker"]; card(body: string): Said["link"]; ago(m: number): string };
type Put = { u: string; k: Mark; at: number; big?: number };
type Room = { id: string; name: string; back: Backdrop | null; own?: Backdrop | null; open?: boolean; people: string[]; keeper: string; muted: boolean; seen: number; said: Said[]; puts: Map<number, Put[]>; next: { by: string; to: number; from: number; at: number } | null };
const all: Room[] = [];
let news: Room | null = null;
let n = 5000;
const BACK = ["That's the one.", "Count me in.", "Ha. Every single time.", "I'll bring the good snacks.", "Somebody save this one for the wall."];
const LIKES: Mark[] = ["heart", "laugh", "fire", "moon"];

export function groups(h: Hooks) {
  const line = (u: string, body: string, m: number, more: Partial<Said> = {}): Said => { const me = u === "me" ? h.me() : null; return { id: (n += 1), at: h.ago(m), body, gone: false, thinking: false, mine: u === "me", from: me ?? h.someone(u), re: null, marks: {}, ...(h.card(body) && { link: h.card(body) }), ...more }; };
  const did = (u: string, m: number, d: Did) => line(u, "", m, { did: d });
  const start = () => {
    if (all.length || !h.me() || !h.in()) return;
    const pics = ["clouds", "falls", "beach", "comet"].map((p, i): Media => { h.picture(`pic-${p}`, `/places/${p}.webp`); return { id: `pic-${p}`, kind: "photo", w: 1200, h: [800, 800, 900, 800][i], seconds: 0 }; });
    const ride = { id: "ride", name: "Sunday ride", back: { k: "ridge", c: "#1d4a5a", c2: "#0c1f33" }, people: ["juniper", "maple_jo", "bayou", "heather"], keeper: "juniper", muted: false, seen: 0, puts: new Map<number, Put[]>(), next: null } as unknown as Room;
    const first = [did("juniper", 2900, { k: "made" }), line("juniper", "Right, who's coming on Sunday?", 60), line("bayou", "Me, if somebody else is driving", 57)];
    const q = line("maple_jo", "Same place as last time, or somewhere new?", 52);
    ride.said = [...first, q, line("me", "Somewhere new. I've got some ideas", 50, { re: { id: q.id, name: "Maple Jo", body: q.body } }), line("juniper", "These were all within an hour of here", 31, { media: pics[0], pack: pics }), did("juniper", 30, { k: "in", who: ["Heather"] }), line("heather", "Hello all, thanks for having me", 24), line("maple_jo", "", 14, { poll: { id: "", question: "What time do we leave?", options: [{ text: "8 AM", votes: 1, mine: false }, { text: "10 AM", votes: 3, mine: false }], voters: 4, many: false, secret: false, endsAt: new Date(Date.now() + 5 * 36e5).toISOString(), over: false } }), line("bayou", "10 is the only civilised answer", 6)];
    ride.said.at(-2)!.poll!.id = String(ride.said.at(-2)!.id);
    ride.puts.set(ride.said[5].id, [{ u: "maple_jo", k: "heart", at: 1 }, { u: "bayou", k: "wow", at: 2 }, { u: "heather", k: "heart", at: 3 }]);
    // Somebody's already put the ride in the diary: the next Sunday there is, at ten.
    const sunday = new Date(); sunday.setDate(sunday.getDate() + (7 - sunday.getDay())); sunday.setHours(10, 0, 0, 0);
    const trip = line("juniper", "Sunday ride to the falls", 4);
    trip.plan = planned({ id: trip.id, chat: "g:ride", what: () => trip.body, gone: () => trip.gone, at: sunday.getTime(), ahead: 60, me: h.me()!.u, who: [["juniper", "in"], ["maple_jo", "in"], ["heather", "in"], ["bayou", "maybe"]] });
    ride.said.push(trip);
    ride.seen = ride.said.at(-4)!.id;
    const birthday = { id: "bday", name: "", back: null, people: ["luz", "wren"], keeper: "me", muted: true, said: [did("me", 6000, { k: "made" }), line("wren", "Nobody tell him about the cake", 5900), line("luz", "What cake", 5890)], puts: new Map<number, Put[]>(), next: null, seen: 99_999 } as unknown as Room;
    all.push(ride, birthday);
  };
  /** The updates. In the practice copy they're Brent's if it's Brent who's looking. */
  const updates = (): Room => {
    if (news) return news;
    const by = h.me()?.owner ? "me" : "practice_brent";
    h.picture("pic-news", "/places/aurora.webp");
    const said = [
      line(by, "Messages has a new home\nCampfire, your groups and your private chats are all in one place now. Tap Messages at the bottom of the screen and everything's there.", 4300),
      line(by, "Send up to ten things at once\nPictures and files, all in the one message. Hold one to change the order before it goes.", 2900, { media: { id: "pic-news", kind: "photo", w: 1200, h: 800, seconds: 0 } }),
      line(by, "Fixed: the garden not saving on some phones. Thanks to everybody who wrote in about it.", 1500),
      line(by, "Name your critters\nOpen Moon Club, tap one you've hatched, and call it whatever you like. Your playground knows their names too, so try asking for one.", 40),
    ];
    news = { id: NEWS, name: "", back: null, own: null, open: false, people: [], keeper: by, muted: false, seen: by === "me" ? 99_999 : said[1].id, said, puts: new Map(), next: null };
    news.puts.set(said[0].id, [{ u: "maple_jo", k: "tada", at: 1 }, { u: "wren", k: "heart", at: 2 }, { u: "bayou", k: "heart", at: 3 }]);
    news.puts.set(said[1].id, [{ u: "juniper", k: "g:wow", at: 1 }, { u: "luz", k: "hooray", at: 2 }]);
    news.puts.set(said[3].id, [{ u: "juniper", k: "g:love", at: 1 }, { u: "maple_jo", k: "g:love", at: 2 }, { u: "wren", k: "rocket", at: 3 }]);
    return news;
  };
  const find = (id: unknown) => { if (id === NEWS) return h.me() ? updates() : undefined; start(); return all.find((r) => r.id === id); };
  const may = (r: Room) => r.id !== NEWS || Boolean(r.open || h.me()?.owner);
  const counted = (r: Room, s: Said): Said => {
    const l = r.puts.get(s.id) ?? [], marks: Said["marks"] = {};
    for (const p of l) { const m = (marks[p.k] ??= [0, false, p.at, 0, 0, false]); m[0] += 1; if (p.big) { m[3] = (m[3] ?? 0) + 1; if (p.u !== "me") m[4] = Math.max(m[4] ?? 0, p.big); } if (p.u === "me") { m[1] = true; m[5] = Boolean(p.big); } }
    const kids = r.said.filter((x) => x.re?.id === s.id && !x.gone).length;
    return { ...s, marks: s.gone ? {} : marks, ...(s.plan && { plan: s.gone ? undefined : { ...s.plan, who: [...s.plan.who] } }), fans: [...new Set(l.filter((p) => p.u !== "me").map((p) => p.u).reverse())].slice(0, 3), ...(kids && { kids }) };
  };
  const face = (u: string): Someone => (u === h.me()?.u ? h.me()! : h.someone(u));
  const folk = (l: Said[]) => Object.fromEntries([...new Set(l.flatMap((s) => [...(s.fans ?? []), ...(s.plan?.who.map((w) => w[0]) ?? [])]))].map((u) => [u, face(u)]));
  const stir = (r: Room) => { const x = r.next; if (!x || Date.now() < x.at) return; r.next = null; const to = r.said.find((s) => s.id === x.to); if (to && !to.gone) { r.puts.set(to.id, [...(r.puts.get(to.id) ?? []), { u: x.by, k: LIKES[to.id % LIKES.length], at: Date.now(), ...(to.id % 2 && { big: Date.now() }) }]); r.said.push(line(x.by, BACK[to.id % BACK.length], 0)); } };
  const people = (r: Room): RoomMate[] => { const me = h.me()!; const on = new Set(h.friends().filter((f) => f.on).map((f) => f.u)); return [{ ...me, on: true, keeper: r.keeper === "me", you: true }, ...r.people.map((u) => ({ ...h.someone(u), on: on.has(u), keeper: r.keeper === u, you: false }))]; };
  const fresh = (r: Room) => r.said.filter((s) => !s.mine && !s.gone && !s.did && s.id > r.seen && !h.blocked().includes(s.from!.u)).length;
  return {
    unread: () => { start(); return (h.in() ? all.filter((r) => !r.muted).reduce((c, r) => c + fresh(r), 0) : 0) + (h.me() && !updates().muted ? fresh(updates()) : 0); },
    news(): NewsCard { const r = updates(), l = r.said.filter((s) => !s.gone).at(-1); return { fresh: fresh(r), muted: r.muted, last: l ? { at: l.at, mine: l.mine, name: l.from!.name, body: l.body, ...(l.poll ? { what: "poll" } : l.media ? { what: "photo" } : {}) } : null }; },
    list(): RoomCard[] {
      start();
      if (!h.in()) return [];
      return all.map((r): RoomCard => { const l = r.said.at(-1)!; return { id: r.id, name: r.name, back: r.back, n: r.people.length + 1, faces: r.people.slice(0, 3).map(h.someone), fresh: fresh(r), muted: r.muted, at: l.at, last: { at: l.at, mine: l.mine, name: l.from!.name, body: l.body, gone: l.gone, ...(l.did && { did: l.did }), ...(l.poll ? { what: "poll" as const } : l.gif ? { what: "gif" as const } : l.sticker ? { what: "sticker" as const } : l.media ? { what: l.media.kind === "file" ? "file" as const : l.media.kind === "voice" ? "voice" as const : l.pack ? "photos" as const : "photo" as const } : {}) } }; });
    },
    open(id: string, q: { open?: boolean }): RoomFire | null {
      const r = find(id);
      if (!r || (!h.in() && id !== NEWS)) return null;
      stir(r);
      for (const s of r.said) if (s.plan && decided(s.id, h.me()!.u)) continue;
      const missed = q.open && r.said.some((s) => s.id > r.seen) ? { since: Math.max(r.seen, r.said[0].id - 1), n: fresh(r), calls: [], loved: [] } : undefined;
      r.seen = Math.max(r.seen, r.said.at(-1)!.id);
      const said = r.said.map((s) => counted(r, s)), all2 = r.id === NEWS ? [] : people(r);
      return { back: r.own ?? r.back, auto: false, pinned: null, said, rev: Date.now(), here: { n: all2.length, faces: all2.slice(1) }, folk: folk(said), writing: r.next && Date.now() > r.next.from ? [h.someone(r.next.by)] : [], ...(missed && { missed }), room: { id: r.id, name: r.name, back: r.back, mine: r.own ?? null, may: may(r), ...(r.id === NEWS && { kind: "news" as const, open: Boolean(r.open) }), muted: r.muted, keeper: r.keeper === "me", people: all2, next: nextIn(`g:${r.id}`) } };
    },
    /** Anything they're in on that's about to start, in any chat. */
    bells: () => { start(); return h.me() && h.in() ? ringing(face) : []; },
    fans(id: string, s: number): Nod[] { const r = find(id), me = h.me(); return (r?.puts.get(s) ?? []).map((p): Nod => (p.u === "me" ? { ...me!, mark: p.k, me: true } : { ...h.someone(p.u), mark: p.k })).reverse(); },
    thread(id: string, s: number) {
      const r = find(id);
      if (!r) return { said: [], folk: {} };
      let top = r.said.find((x) => x.id === s);
      while (top?.re && r.said.some((x) => x.id === top!.re!.id)) top = r.said.find((x) => x.id === top!.re!.id);
      const ids = new Set(top ? [top.id] : []);
      for (const x of r.said) if (x.re && ids.has(x.re.id)) ids.add(x.id);
      const said = r.said.filter((x) => ids.has(x.id)).map((x) => counted(r, x));
      return { said, folk: folk(said) };
    },
    shared: (id: string, before?: number): Said[] => (find(id)?.said ?? []).filter((s) => s.media && s.media.kind !== "voice" && !s.gone && (!before || s.id < before)).reverse(),
    find: (id: string, words: string): Said[] => (find(id)?.said ?? []).filter((s) => !s.gone && s.body.toLowerCase().includes(words.toLowerCase())).reverse(),
    async on(b: Record<string, unknown>): Promise<Reply> {
      start();
      const who = (Array.isArray(b.who) ? b.who : []).map(String), pals = h.friends().map((f) => f.u);
      const yes = who.filter((u) => pals.includes(u) && u !== "tuck"), no = who.filter((u) => !yes.includes(u));
      if (b.do === "make") {
        if (yes.length < 2) return { ok: false, error: "few" };
        const r: Room = { id: `g${Date.now()}`, name: String(b.name ?? "").trim().slice(0, 40), back: null, people: yes, keeper: "me", muted: false, seen: 0, said: [did("me", 0, { k: "made" })], puts: new Map(), next: null };
        all.unshift(r);
        return { ok: true, id: r.id, no };
      }
      const r = find(b.room);
      if (!r) return { ok: false, error: "nobody" };
      const note = (d: Did) => { r.said.push(did("me", 0, d)); return { ok: true as const }; };
      if (b.do === "add") { const came = yes.filter((u) => !r.people.includes(u)); if (!came.length) return { ok: false, error: "none" }; r.people.push(...came); note({ k: "in", who: came.map((u) => h.someone(u).name) }); return { ok: true, no }; }
      if (b.do === "leave") { all.splice(all.indexOf(r), 1); return { ok: true }; }
      if (b.do === "out") { r.people = r.people.filter((u) => u !== b.who); return note({ k: "out", who: [h.someone(String(b.who)).name] }); }
      if (b.do === "name") { r.name = String(b.name ?? "").trim().slice(0, 40); return note({ k: "name", what: r.name }); }
      if (b.do === "back") {
        const back = b.back === null ? null : readBackdrop(b.back);
        if (b.alone === true) { r.own = back; return { ok: true }; }
        if (!forBoth(back) || (r.id === NEWS && !h.me()?.owner)) return { ok: false, error: "check" };
        r.back = back; r.own = null;
        return r.id === NEWS || r.said.at(-1)?.did?.k === "back" ? { ok: true } : note({ k: "back" });
      }
      if (b.do === "open" && r.id === NEWS) { r.open = b.on === true; return { ok: true }; }
      if ((b.do === "say" || b.do === "poll") && !may(r)) return { ok: false, error: "quiet" };
      if (b.do === "mute") { r.muted = b.on === true; return { ok: true }; }
      if (b.do === "report") return { ok: true };
      if (b.do === "say") {
        const body = readFire(b.text, r.id === NEWS ? MOST_NEWS : undefined), pack = (Array.isArray(b.media) ? b.media : b.media ? [b.media] : []).slice(0, 10).map((m) => h.media(String(m))), gif = readGif(b.gif), sticker = b.sticker ? h.sticker(String(b.sticker)) : undefined;
        if (!body && !pack.length && !gif && !sticker) return { ok: false, error: "text" };
        const re = r.said.find((s) => s.id === b.to);
        const s = line("me", body, 0, { re: re ? { id: re.id, name: re.from!.name, body: re.body } : null, ...(pack[0] && { media: pack[0] }), ...(pack.length > 1 && { pack }), ...(gif && { gif }), ...(sticker && { sticker }) });
        r.said.push(s);
        if (!r.next && r.people.length) r.next = { by: r.people[s.id % r.people.length], to: s.id, from: Date.now() + 2200, at: Date.now() + 6500 };
        return { ok: true, id: s.id };
      }
      if (b.do === "plan") {
        const p = readPlan(b), me = h.me()!.u;
        if (!p || r.id === NEWS) return { ok: false, error: "plan" };
        const s = line("me", p.what, 0);
        s.plan = planned({ id: s.id, chat: `g:${r.id}`, what: () => s.body, gone: () => s.gone, at: p.at, ahead: p.ahead, me, who: [[me, "in"]], later: r.people });
        r.said.push(s);
        return { ok: true, id: s.id };
      }
      if (b.do === "poll") { const p = readPoll(b); if (!p) return { ok: false, error: "poll" }; const s = line("me", "", 0); s.poll = { id: String(s.id), question: p.question, options: p.options.map((text) => ({ text, votes: 0, mine: false })), voters: 0, many: p.many, secret: p.secret, endsAt: new Date(Date.now() + p.minutes * 60_000).toISOString(), over: false }; r.said.push(s); return { ok: true, id: s.id }; }
      const at = r.said.find((s) => s.id === Number(b.id));
      if (!at) return { ok: false, error: "nobody" };
      if (b.do === "answer" || b.do === "replan" || b.do === "unplan") return onPlan(b, h.me()!.u, (d) => { note(d.off ? { k: "off", say: d.id } : { k: "moved", at: d.at, say: d.id }); }, (what) => { at.body = what; });
      if (b.do === "endpoll" && at.poll) at.poll.over = true;
      if (b.do === "vote" && at.poll) { const p = at.poll, had = p.options.some((o) => o.mine); p.options.forEach((o, i) => { const want = i === b.pick ? !o.mine : p.many && o.mine; if (o.mine !== want) { o.votes += want ? 1 : -1; o.mine = want; } }); p.voters += Number(p.options.some((o) => o.mine)) - Number(had); }
      if (b.do === "edit") Object.assign(at, { body: readFire(b.text, r.id === NEWS ? MOST_NEWS : undefined), edited: true });
      if (b.do === "drop") Object.assign(at, { gone: true, body: "", media: undefined, pack: undefined });
      if (b.do === "mark" && markAt(b.mark)) { const l = (r.puts.get(at.id) ?? []).filter((p) => !(p.u === "me" && p.k === b.mark)); r.puts.set(at.id, b.on === false ? l : [...l, { u: "me", k: String(b.mark), at: Date.now(), ...(b.big === true && { big: Date.now() }) }]); }
      return { ok: true, ...(b.big === true && { big: true }) };
    },
  };
}
export const peekOf = (last: Said | undefined, faces: Someone[]): Peek => ({ said: last?.id ?? 0, last: last ? { name: last.from?.name ?? "Tyrone", body: last.body, what: last.poll ? "poll" : last.gif ? "gif" : last.sticker ? "sticker" : last.pack ? "photos" : last.media ? "photo" : "", at: last.at } : null, here: { n: faces.length, faces } });
