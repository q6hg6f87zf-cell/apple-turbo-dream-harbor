import { forBoth, readBackdrop, type Backdrop } from "../lib/home/backdrop";
import { readSettings } from "../lib/home/settings";
import { ageOn, GIFTS_A_DAY, GROWN, readLetter, type Box, type Extra, type Letter, type Thread } from "../lib/home/notes";
import type { Mate } from "../lib/home/friends";
import { MOST_PACK, type Media } from "../lib/home/fire";
import { readGif } from "../lib/home/gifs";
import { readPlan } from "../lib/home/plans";
import { decided, nextIn, onPlan, planned } from "./pretend-plans";
import type { Told } from "../lib/home/notes.server";
import type { Reply } from "./api";

/** Private messages for the practice copy, with made-up friends who answer after a few seconds. Nothing leaves the browser. */
type One = { back?: Backdrop | null; own?: Backdrop | null; letters: Letter[]; muted: boolean; seen: number; writing: number; read: number };
type Hooks = { /** Who's looking. */ me(): string; media(id: string): Media; settings(): unknown; friends(): (Mate & { on: boolean })[]; blocked(): string[]; best(game: string): number; give(what: string, id: string): string; owner(): boolean; water(u: string): Promise<string>; visit(u: string): Promise<string> };
const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
let n = 100;
const l = (mine: boolean, body: string, min: number, more: Partial<Letter> = {}): Letter => ({ id: (n += 1), mine, body, at: at(min), gone: false, ...more });
const all: Record<string, One> = {};
let rev = 1;
const changed = new Map<number, number>();
function start(me: string) {
  if (Object.keys(all).length) return;
  const one = (letters: Letter[], seen = 9999): One => ({ letters, muted: false, seen, writing: 0, read: 9999 });
  all.juniper = one([l(false, "Did you see the new store window today?", 1500), l(true, "I did. I want the castle and I can't afford the castle", 1496, { theirs: "laugh" }), l(false, "Nobody can afford the castle", 1495), l(false, "", 190, { extra: { k: "gift", what: "flower", id: "peony" } }), l(false, "For the vase. It was the best one this week", 189), l(true, "That's so nice, thank you", 170, { theirs: "heart" }), l(true, "", 168, { extra: { k: "water" } }), l(false, "", 12, { extra: { k: "dare", game: "hop", score: 41 } }), l(false, "Your turn", 11)], 107);
  all.juniper.back = { k: "snowfall", c: "#1a1440", c2: "#7a5ad8" };
  const asked = l(true, "You coming to the New Year's one?", 320);
  all.maple_jo = one([asked, l(false, "Wouldn't miss it", 300, { mark: "maple", re: { id: asked.id, mine: true, body: asked.body } }), l(false, "", 298, { extra: { k: "visit" } })]);
  // Something tonight, a few hours off, so there's one that's counting down.
  const film = l(false, "Movie night", 290), soon = new Date(Date.now() + 3.4 * 36e5);
  soon.setMinutes(soon.getMinutes() < 30 ? 30 : 60, 0, 0);
  film.plan = planned({ id: film.id, chat: "@maple_jo", what: () => film.body, gone: () => film.gone, at: soon.getTime(), ahead: 15, me, who: [["maple_jo", "in"]] });
  all.maple_jo.letters.push(film);
  all.luz = one([l(false, "Boa noite", 2900), l(true, "", 2880, { extra: { k: "dare", game: "run", score: 640, won: 702 } }), l(false, "Finally got you", 2870)]);
}
const BACK = ["Ha, good one", "I was just thinking that", "Tell me more, I've got coffee", "On my way to the campfire in a minute", "That made my evening"];
let gate: Box["gate"] | "" = "";
const gateNow = (): Box["gate"] => { if (!gate) { try { gate = (localStorage.getItem("moon-grown") as Box["gate"]) || "new"; } catch { gate = "new"; } } return gate; };
const did = new Map<string, Set<string>>();
let gifts = 0;
const add = (u: string, x: Letter) => { (all[u] ??= { letters: [], muted: false, seen: 0, writing: 0, read: 0 }).letters.push(x); rev += 1; changed.set(x.id, rev); };
function answer(u: string) {
  const o = all[u];
  setTimeout(() => { o.read = n; }, 1500);
  setTimeout(() => { o.writing = Date.now() + 4000; }, 2600);
  const last = o.letters.at(-1)!;
  // Every other one gets a big reaction.
  setTimeout(() => { if (!last.gone && last.id % 2 === 0) { Object.assign(last, { theirs: ["g:love", "tada", "laugh", "snow"][(last.id / 2) % 4], boom: Date.now() }); rev += 1; changed.set(last.id, rev); } }, 4200);
  setTimeout(() => { o.writing = 0; add(u, l(false, BACK[n % BACK.length], 0, last.id % 3 || last.gone ? {} : { re: { id: last.id, mine: true, body: last.body, ...(!last.body && { what: last.gif ? "gif" as const : last.extra ? "play" as const : "photo" as const }) } })); }, 6200);
}
export const letters = (h: Hooks) => ({
  unread(): number { if (gateNow() !== "in") return 0; start(h.me()); const bar = h.blocked(); return Object.entries(all).filter(([u, o]) => !o.muted && !bar.includes(u)).reduce((s, [, o]) => s + o.letters.filter((x) => !x.mine && x.id > o.seen).length, 0); },
  box(): Box {
    const off = !readSettings(h.settings()).pms;
    if (gateNow() !== "in") return { gate: gateNow(), off, chats: [] };
    start(h.me());
    return { gate: "in", off, chats: h.friends().map((f): Box["chats"][number] => { const o = all[f.u], x = o?.letters.at(-1); return { u: f.u, name: f.name, mini: f.mini, ink: f.ink, on: f.on, way: f.u === "tuck" ? "wait" : "ready", fresh: o ? o.letters.filter((y) => !y.mine && y.id > o.seen).length : 0, muted: Boolean(o?.muted), last: x ? { at: x.at, mine: x.mine, body: x.body, extra: x.extra, gone: x.gone, ...(x.gif ? { what: "gif" as const } : x.pack ? { what: x.pack[0].kind === "file" ? "file" as const : x.pack.length > 1 ? "photos" as const : "photo" as const } : {}) } : null }; }).sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? "")) };
  },
  thread(u: string, o: { after?: number }): Thread | null {
    start(h.me());
    const f = h.friends().find((x) => x.u === u);
    if (!f || gateNow() !== "in") return null;
    const c = (all[u] ??= { letters: [], muted: false, seen: 0, writing: 0, read: 0 });
    c.seen = Math.max(c.seen === 9999 ? 0 : c.seen, ...c.letters.map((x) => x.id), 0);
    for (const x of c.letters) if (x.plan && decided(x.id, h.me())) { rev += 1; changed.set(x.id, rev); }
    const days = did.get(u) ?? new Set();
    return { who: { u, name: f.name, mini: f.mini, ink: f.ink, on: f.on, owner: false }, way: u === "tuck" ? "wait" : "ready", muted: c.muted, back: c.back ?? null, own: c.own ?? null, letters: (o.after === undefined ? c.letters : c.letters.filter((x) => (changed.get(x.id) ?? 0) > o.after!)).map((x) => ({ ...x, ...(x.plan && { plan: x.gone ? undefined : { ...x.plan, who: [...x.plan.who] } }) })), rev, more: false, read: c.read, writing: c.writing > Date.now(), did: [...days] as Thread["did"], gifts: GIFTS_A_DAY - gifts, next: nextIn(`@${u}`) };
  },
  async on(b: Record<string, unknown>): Promise<Reply> {
    start(h.me());
    const u = String(b.who ?? ""), c = all[u];
    if (b.do === "age") {
      const a = ageOn(b.y, b.m, b.d);
      if (a === null) return { ok: false, error: "date" };
      gate = a < GROWN ? "no" : "in";
      try { localStorage.setItem("moon-grown", gate); } catch { /* Till the page closes. */ }
      return gate === "in" ? { ok: true } : { ok: false, error: "no" };
    }
    if (b.do === "say") { const body = readLetter(b.text), pack = (Array.isArray(b.media) ? b.media : []).slice(0, MOST_PACK).map((m) => h.media(String(m))), gif = readGif(b.gif); if (!body && !pack.length && !gif) return { ok: false, error: "text" }; const to = c?.letters.find((y) => y.id === b.to && !y.gone && y.extra?.k !== "back" && y.extra?.k !== "moved"); const x = l(true, body, 0, { ...(to && { re: { id: to.id, mine: to.mine, body: to.body, ...(!to.body && { what: to.gif ? "gif" as const : to.extra ? "play" as const : "photo" as const }) } }), ...(pack.length && { pack }), ...(gif && { gif }) }); add(u, x); answer(u); return { ok: true, id: x.id }; }
    if (b.do === "back" || b.do === "mark") {
      for (const o of Object.values(all)) { const x = o.letters.find((y) => y.id === b.id); if (!x) continue; if (b.do === "back") { x.gone = true; x.body = ""; delete x.extra; delete x.pack; delete x.gif; delete x.mark; delete x.theirs; delete x.re; delete x.edited; } else if (b.mark) { x.mark = String(b.mark); if (b.big === true) x.big = true; else delete x.big; } else { delete x.mark; delete x.big; } rev += 1; changed.set(x.id, rev); }
      return { ok: true, ...(b.big === true && { big: true }) };
    }
    if (b.do === "plan") { const p = readPlan(b); if (!p) return { ok: false, error: "plan" }; const x = l(true, p.what, 0); x.plan = planned({ id: x.id, chat: `@${u}`, what: () => x.body, gone: () => x.gone, at: p.at, ahead: p.ahead, me: h.me(), who: [[h.me(), "in"]], later: [u] }); add(u, x); return { ok: true, id: x.id }; }
    if (b.do === "answer" || b.do === "replan" || b.do === "unplan") { const x = c?.letters.find((y) => y.id === b.id); const r = onPlan(b, h.me(), (d) => add(u, l(true, "", 0, { extra: { k: "moved", ...d } })), (what) => { if (x) x.body = what; }); if (x) { rev += 1; changed.set(x.id, rev); } return r; }
    if (b.do === "edit") { const x = Object.values(all).flatMap((o) => o.letters).find((y) => y.id === b.id && y.mine), body = readLetter(b.text); if (!x || !body) return { ok: false, error: "late" }; Object.assign(x, { body, edited: true }); rev += 1; changed.set(x.id, rev); return { ok: true }; }
    if (b.do === "hang") {
      const o = (all[u] ??= { letters: [], muted: false, seen: 0, writing: 0, read: 0 }), back = b.back === null ? null : readBackdrop(b.back);
      if (b.both !== true) { o.own = back; return { ok: true }; }
      if (!forBoth(back)) return { ok: false, error: "check" };
      Object.assign(o, { back, own: null });
      const last = o.letters.at(-1), extra: Extra = { k: "back", ...(!back && { off: true }) };
      if (last?.mine && last.extra?.k === "back") { last.extra = extra; rev += 1; changed.set(last.id, rev); } else add(u, l(true, "", 0, { extra }));
      return { ok: true };
    }
    if (b.do === "mute" && c) c.muted = b.on === true;
    if (b.do === "clear" && c) c.letters = [];
    if (b.do === "play") {
      let extra: Extra;
      if (b.k === "water" || b.k === "visit") { const e = await (b.k === "water" ? h.water(u) : h.visit(u)); if (e) return { ok: false, error: e }; did.set(u, (did.get(u) ?? new Set()).add(b.k)); extra = { k: b.k }; }
      else if (b.k === "gift") { if (gifts >= GIFTS_A_DAY) return { ok: false, error: "enough" }; const e = h.give(String(b.what), String(b.id)); if (e) return { ok: false, error: e }; gifts += 1; extra = { k: "gift", what: b.what as "seed", id: String(b.id) }; }
      else { const score = h.best(String(b.game)); if (!score) return { ok: false, error: "unplayed" }; if (c?.letters.some((x) => x.mine && x.extra?.k === "dare" && x.extra.game === b.game && !x.extra.won)) return { ok: false, error: "waiting" }; extra = { k: "dare", game: b.game as "hop", score }; }
      add(u, l(true, "", 0, { extra })); answer(u);
      return { ok: true };
    }
    return { ok: true };
  },
  desk(): { told: Told[]; young: { u: string; name: string; at: string }[] } {
    return h.owner() ? { told: [{ id: 1, by: "wren", about: "bayou", name: "Bayou", why: "scam", note: "Kept on about it after I said no.", at: at(140), done: false, off: false, picked: [{ by: "bayou", body: "Can you send me 50 dollars, I'll pay you back Friday", extra: null, at: at(150), gone: false }, { by: "wren", body: "No, sorry", extra: null, at: at(149), gone: false }, { by: "bayou", body: "Come on, it's only 50", extra: null, at: at(148), gone: true }] }], young: [] } : { told: [], young: [] };
  },
});
