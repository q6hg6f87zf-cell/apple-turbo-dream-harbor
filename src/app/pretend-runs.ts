import type { Quirk } from "../lib/home/habits";
import type { Beat, Deed, Guest, Out, Race, Sent2, Who } from "../lib/home/dash";
import { DASH_DUST, homeBy, LINGERS, MOST_STAY, pace, reaches, share, STAY } from "../lib/home/dash";
import { choose, type Did, type Diary, type Entry, type Kind } from "../lib/home/diary";

/**
 * The practice copy's version of Georgie running about: made-up people who are always in, and a visitor who turns up after a bit.
 * Nothing leaves the browser. The rules it plays by are the real ones, out of dash.ts and diary.ts.
 */
type Me = { who: Who; owner: boolean };
const st: { born: number; due: number; out: Out | null; guest: Guest | null; next: number; race: (Omit<Race, "line" | "me" | "how" | "caught"> & { lanes: number; off: boolean; people: (Who & { spot: number; at: number })[]; mine: number; got: boolean }) | null; diary: Entry[] | null; dust: number } = { born: 0, due: 0, out: null, guest: null, next: 1, race: null, diary: null, dust: 0 };
const GOING = 2600;
export const runs = {
  beat(home: boolean, me: Me, people: Who[]): Beat {
    const t = Date.now();
    st.born ||= t;
    st.due ||= t + 25_000;
    const o = st.out;
    if (o?.how === "going" && t > o.sent + GOING) { o.how = "there"; o.came = o.sent + GOING; o.leaves = o.came + 15_000; o.been = [...o.been, o.at.name]; }
    if (o?.how === "there" && t > o.came + 4000 && !o.did.length) { o.did = ["five"]; o.dust = DASH_DUST; }
    if (o?.how === "there" && t > o.leaves) { o.how = "done"; }
    if (o?.how === "done" && t > o.leaves + 45_000) st.out = null;
    // Somebody's comes to see you once you've had a look round, and then another one every so often.
    if (home && !st.guest && t > st.due && !st.race) { st.due = t + 150_000; runs.visitor(people[st.next % people.length]); }
    if (st.guest && t > st.guest.leaves + 2000) st.guest = null;
    return { t, about: people.length, guest: st.guest, out: st.out && { ...st.out }, race: runs.race(t, me) };
  },
  visitor(who: Who) { const t = Date.now(); st.next += 1; st.guest = { id: st.next, who, habits: [["mug", "stones"], ["mallow"], ["nightcap"], ["stars"]][st.next % 4].map((id) => ({ id, k: st.next % 3 }) as Quirk), by: "", side: -1, high: 0.5, came: t, leaves: t + STAY, hop: 1, did: [] }; },
  send(to: Who, side: -1 | 1, high: number): Sent2 { if (st.out && (st.out.how === "going" || st.out.how === "there")) return { ok: false, error: "out" }; st.next += 1; st.out = { trip: `t${st.next}`, id: st.next, how: "going", at: to, side, high, sent: Date.now(), came: 0, leaves: 0, did: [], dust: 0, been: [] }; return { ok: true, out: st.out }; },
  on(id: number): Sent2 { if (st.guest?.id !== id) return { ok: false, error: "nobody" }; st.guest = null; return { ok: true }; },
  home(id: number) { const t = Date.now(); if (st.guest?.id === id) { st.guest.leaves = t; return { ok: true }; } if (st.out?.id === id) { if (st.out.how === "going") { st.out.how = "missed"; } else st.out.how = "done"; st.out.leaves = t; return { ok: true }; } return { ok: false }; },
  deed(id: number, kind: Deed) { if (st.guest?.id !== id) return { ok: false }; st.guest.did = [...st.guest.did, kind]; st.guest.leaves = Math.max(st.guest.leaves, Math.min(st.guest.came + MOST_STAY, Date.now() + LINGERS)); return { ok: true, dust: st.guest.did.length === 1 ? DASH_DUST : 0 }; },
  /** The boss starts one. You're in the line as well, so there's something to see. */
  start(secs: number, me: Me, people: Who[]) {
    if (st.race && !st.race.off && Date.now() < st.race.ends) return { ok: false, error: "already" };
    const starts = Date.now() + Math.min(secs, 12) * 1000;
    const all = [...people].slice(0, 7);
    const mine = 3;
    const n = all.length + 1;
    const { step, lanes } = pace(n);
    const line: Who[] = [...all.slice(0, mine - 1), me.who, ...all.slice(mine - 1)];
    st.race = { id: `r${Date.now()}`, by: { ...people[0], name: "Brent" }, habits: [], starts, ends: homeBy(starts, n, step, lanes), step, n, dust: 0, egg: false, lanes, off: false, mine, got: false, people: line.map((w, i) => ({ ...w, spot: i + 1, at: reaches(starts, i + 1, step, lanes) })) };
    return { ok: true };
  },
  stop() { if (st.race) st.race.off = true; return { ok: true }; },
  grab(id: string) { if (st.race?.id !== id || st.race.got) return { ok: false }; st.race.got = true; return { ok: true }; },
  race(t: number, me: Me): Race | null {
    const r = st.race;
    if (!r || r.off || t > r.ends + 30_000) return null;
    const how = t < r.starts ? "gather" : t < r.ends ? "on" : "done";
    const done = r.people.filter((p) => p.at + r.step < t);
    const caught = done.filter((p) => p.u !== me.who.u).length + (r.got ? 1 : 0);
    const s = share(r.n, caught);
    const mine = r.people.find((p) => p.spot === r.mine)!;
    return { id: r.id, how, by: r.by, habits: [], starts: r.starts, ends: r.ends, step: r.step, n: r.n, caught, me: { spot: r.mine, at: how === "gather" ? 0 : mine.at, caught: r.got, dust: how === "done" ? s.each + (r.got ? s.extra : 0) : 0 }, line: r.people.filter((p) => how === "gather" || p.at > t - 9000).map((p) => ({ u: p.u, name: p.name, mini: p.mini, at: how === "gather" ? 0 : p.at, caught: p.u === me.who.u ? r.got : p.at + r.step < t })), dust: how === "done" ? s.each : 0, egg: how === "done" && s.egg };
  },
  // ---- the diary ----
  diary(name: string): Diary {
    if (!st.diary) {
      const days: Did[][] = [
        [], [{ k: "hatch", d: { c: "alley-fox", first: true, rare: "uncommon" } }, { k: "play", d: { c: "porch-cat" } }], [{ k: "came", d: { u: "maple_jo", name: "Maple Jo" } }, { k: "note", d: { name: "Tuck" } }],
        [{ k: "bloom", d: { k: "sunflower" } }, { k: "splash", d: {} }], [{ k: "letter", d: { to: "lake", pal: "creek-otter" } }, { k: "best", d: { game: "run", n: 412 } }], [{ k: "romp", d: { u: "tuck", name: "Tuck", kind: "race" } }, { k: "five", d: { name: "Wren" } }],
        [{ k: "live", d: {} }, { k: "gift", d: { dust: 50 } }], [], [{ k: "hatch", d: { c: "northern-lights-fox", first: true, rare: "rare" } }, { k: "pour", d: {} }], [{ k: "fruit", d: { k: "apple", n: 3 } }, { k: "play", d: { c: "alley-fox" } }],
        [{ k: "race", d: { n: 14, caught: true, all: true } }, { k: "bloom", d: { k: "cherry", tree: true } }], [{ k: "ran", d: { to: [{ u: "wren", name: "Wren" }, { u: "tuck", name: "Tuck" }, { u: "bayou", name: "Bayou" }], did: ["five"] } }, { k: "map", d: { n: 5 } }],
      ];
      const lately: Kind[] = [];
      st.diary = days.map((d, i) => { const page = choose(d, lately, 7919 * (i + 3), i + 1); lately.unshift(page.main.k); page.who = { "Maple Jo": ["#e03a2a", "#ffffff", "#ffffff", "toque"], Tuck: ["#c98a4a", "#ffb03a", "#2a6a8a", "cowboy"], Wren: ["#2ad0a0", "#7dffd0", "#ffe08a", "none"], Bayou: ["#3a86ff", "#7fdcff", "#ffd23f", "propeller"], Brent: ["#3a2a20", "#5cff9a", "#ffb52e", "cowboy"] }; return { day: new Date(Date.now() - (days.length - i) * 864e5).toISOString().slice(0, 10), page, read: i < days.length - 1 }; }).reverse();
    }
    void name;
    return { pages: st.diary.map((e) => ({ ...e })), n: st.diary.length };
  },
  due(): { fresh: boolean; n: number } { const n = runs.diary("").pages.filter((p) => !p.read).length; return { fresh: n > 0, n }; },
  read() { runs.diary(""); st.diary = st.diary!.map((e) => ({ ...e, read: true })); return { ok: true }; },
};
