import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fits, gifName, type Gif } from "../lib/home/gifs";
import { MOST_SAID, readFire, type Fire as Room, type Missed, type Said, type Someone } from "../lib/home/fire";
import { inOrder, readSix, START_SIX, type Mark } from "../lib/home/marks";
import { fitting } from "../lib/home/replies";
import { findFire, fire, getFire, getTalk, mediaUrl, sendMedia } from "./api";
import { Face, Icon } from "./bits";
import type { Engine } from "./engine";
import { tr } from "./lang";
import { draft } from "./now";
import { FILES, GifPic, GifSheet, keep, MOST_FILE, PollSheet, Recorder, Shared, shrink, StickerSheet, WHY } from "./share";
import { atsIn } from "../lib/home/doors";
import { Offers, useOffers, type Art, type Offer } from "./Doors";
import { season, type Backdrop } from "../lib/home/backdrop";
import { homeDay } from "../lib/home/zone";
import { Backdrop as Back } from "./Backdrop";
import { HereSheet, WhileAway, Writing } from "./Catch";
import { askFriend, BlockSheet, LAMP, useFriends } from "./Lanterns";
import { Lift, LinesSheet, type Deed } from "./Lift";
import { dye } from "./Looks";
import { burst, MarkSheet, used, WhoSheet } from "./Marks";
import type { Spot } from "./skymap";
import { buzz } from "./sound";
import { brief, clock, Line, touches, type Hub } from "./Talk";

const day = (iso: string) => { const d = new Date(iso); const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); if (n === 0 || n === 1) { const w = new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }).format(-n, "day"); return w.charAt(0).toUpperCase() + w.slice(1); } return d.toLocaleDateString(document.documentElement.lang || [], { weekday: "long", month: "long", day: "numeric" }); };

type Held = { kind: "file"; url: string; blob: Blob; name: string } | { kind: "photo"; url: string; blob: Blob; w: number; h: number } | { kind: "sticker"; id: string; url: string; name: string } | { kind: "gif"; url: string; gif: Gif };
/** Something of theirs that's on its way. It's on the page from the moment they press Send. */
type Ours = { nonce: string; body: string; at: string; re: Said | null; held: Held | null; /** Where the picture went, so trying again doesn't send it twice. */ media?: string; id?: number; stuck: string };
/** A wallpaper nobody's arrived to late: it fades in over the plain fire once it's there. */
const Hung = ({ b, spot, lang, still }: { b: Backdrop; spot: Spot | null; lang: string; still: boolean }) => <div className="hung"><Back b={b} spot={spot} lang={lang} still={still} /></div>;
/** The same thing as last time, if nothing in it has changed, so what's drawn from it isn't drawn again. */
function useSame<T>(v: T, key: string): T { const kept = useRef({ v, key }); if (kept.current.key !== key) kept.current = { v, key }; return kept.current.v; }
const onPage = (id: number) => document.getElementById(`s${id}`);
/** Everybody round one fire. Say Tyrone's name and he pulls up a chair. */
export function Fire({ owner, me, go, art, live = false, say, onSeen, still = false, back, spot, lang, onCamp, onWallpaper, fresh, bubble, six, lines, met, onPrefs, shut, onShut }: { /** People they've blocked. */ shut: string[]; onShut(): void; /** Their own wallpaper for it, if they've hung one. Only they see it. */ back: Backdrop | null; spot: Spot | null; lang: string; onCamp(c: { back: Backdrop | null; auto: boolean }): void; onWallpaper(): void; /** Goes up when Brent's just changed it. */ fresh: number; still?: boolean; owner: boolean; me: string; go(p: string): void; /** The picture on each app's icon. */ art: Art; live?: boolean; say: Engine["say"]; onSeen(id: number): void; /** The colour they talk in. */ bubble?: string; six: Mark[]; lines: string[]; /** Critters they've got, by id. */ met: Record<string, number>; onPrefs(p: { six?: Mark[]; lines?: string[] }): Promise<boolean> }) {
  const [said, setSaid] = useState<Said[] | null>(null);
  const [here, setHere] = useState<Room["here"] | null>(null);
  const [folk, setFolk] = useState<Record<string, Someone>>({});
  const [writing, setWriting] = useState<Someone[]>([]);
  const [missed, setMissed] = useState<Missed | null>(null);
  /** The card's been read, or put away. */
  const [told, setTold] = useState(false);
  /** Messages for them they haven't got to yet. */
  const [calls, setCalls] = useState<number[]>([]);
  const [ours, setOurs] = useState<Ours[]>([]);
  const [text, setText] = useState(() => draft.get("fire"));
  const [tray, setTray] = useState<"" | "more" | "stickers" | "gifs" | "poll" | "voice">("");
  const [find, setFind] = useState<string | null>(null);
  const [hits, setHits] = useState<Said[] | null>(null);
  const [camp, setCamp] = useState<Backdrop | null>(null);
  const [pinned, setPinned] = useState<Said | null>(null);
  const [change, setChange] = useState<Said | null>(null);
  const [glow, setGlow] = useState(0);
  const [box2, setBox2] = useState(false);
  const [round, setRound] = useState(false);
  const [mineOpen, setMineOpen] = useState(false);
  /** A message that's been lifted, one that's being reacted to, and one whose reactions are being read. */
  const [lift, setLift] = useState<{ s: Said; el: HTMLElement; down: boolean } | null>(null);
  const [marking, setMarking] = useState<Said | null>(null);
  const [who, setWho] = useState<{ id: number; k?: Mark } | null>(null);
  /** One conversation by itself. */
  const [talk, setTalk] = useState<{ root: number; said: Said[] } | null>(null);
  /** Their friends, so nobody's offered one they've got. */
  const mates = useFriends(Boolean(lift));
  const [bar, setBar] = useState<Said["from"] | null>(null);
  /** Folded away because of who said it, but they've asked to see it. */
  const [peek, setPeek] = useState<number[]>([]);
  const papers = useRef<HTMLInputElement>(null);
  /** Looking at an older stretch, with a gap between it and now. */
  const [away, setAway] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [to, setTo] = useState<Said | null>(null);
  /** Picked, but still on their device. It goes when they press Send, with whatever they write. */
  const [held, setHeld] = useState<Held | null>(null);
  const hold = useCallback((h: Held | null) => setHeld((old) => { if (old?.kind === "photo") URL.revokeObjectURL(old.url); return h; }), []);
  useEffect(() => () => hold(null), [hold]);
  const [note, setNote] = useState("");
  useEffect(() => { if (!change) draft.set("fire", text); }, [text, change]);
  useEffect(() => { if (!find?.trim()) return setHits(null); let old = false; const t = setTimeout(() => void findFire(find.trim()).then((h) => !old && setHits(h)), 300); return () => { old = true; clearTimeout(t); }; }, [find]);
  const [lost, setLost] = useState(false);
  const [more, setMore] = useState(true);
  const [below, setBelow] = useState(0);
  /** They've scrolled up from the newest. */
  const [high, setHigh] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const rev = useRef<number | null>(null);
  const stuck = useRef(true);
  const quick = useRef<() => void>(() => undefined);
  /** When a key was last pressed, so everybody else can see them writing. */
  const typed = useRef(0);
  const asked = useRef(0);
  const opened = useRef(false);
  const landed = useRef(false);
  const latest = useRef<Said[]>([]);
  latest.current = said ?? [];
  useEffect(() => { if (fresh) quick.current(); }, [fresh]);

  /** Anything that hasn't changed stays the very same thing, so it isn't drawn again every couple of seconds. */
  const merge = useCallback((next: Said[]) => setSaid((now) => { const m = new Map((now ?? []).map((s) => [s.id, s])); let changed = !now; for (const s of next) { const had = m.get(s.id); if (had && JSON.stringify(had) === JSON.stringify(s)) continue; m.set(s.id, s); changed = true; } return changed ? [...m.values()].sort((a, b) => a.id - b.id) : now; }), []);
  /** Somebody's just reacted to something that's on the screen: it jumps, and if it was theirs they feel it. */
  const cheerOn = useCallback((next: Said[]) => {
    const had = new Map(latest.current.map((s) => [s.id, s]));
    for (const s of next) {
      const b4 = had.get(s.id);
      if (!b4 || s.gone) continue;
      const k = inOrder(s.marks).find((x) => s.marks[x][0] - Number(s.marks[x][1]) > (b4.marks[x]?.[0] ?? 0) - Number(b4.marks[x]?.[1] ?? false));
      if (!k) continue;
      if (s.mine) buzz(12);
      requestAnimationFrame(() => requestAnimationFrame(() => burst(k, onPage(s.id)?.querySelector(`.cfchips [data-k="${k}"]`) ?? null, s.mine ? 7 : 3)));
    }
  }, []);
  // Looks for new words often while people are talking, less when it's quiet, and never in a tab nobody's looking at.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lull = 0;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const first = rev.current === null;
      const open = !opened.current;
      const busy = Date.now() - typed.current < 4000;
      asked.current = Date.now();
      const r = await getFire({ ...(first ? {} : { after: rev.current! }), open, writing: busy });
      if (stop) return;
      if (r) {
        const fresh = first || r.rev > rev.current!;
        lull = fresh || busy || r.writing.length ? 0 : lull + 1;
        rev.current = r.rev;
        opened.current = true;
        setHere(r.here);
        setPinned(r.pinned);
        setWriting(r.writing);
        setFolk((f) => (Object.entries(r.folk).every(([u, x]) => JSON.stringify(f[u]) === JSON.stringify(x)) ? f : { ...f, ...r.folk }));
        setCamp((c) => (JSON.stringify(c) === JSON.stringify(r.back) ? c : r.back));
        onCamp({ back: r.back, auto: r.auto });
        if (first && r.said.length < 50) setMore(false);
        if (r.missed) { setMissed(r.missed); setCalls(r.missed.calls); }
        if (!first) {
          cheerOn(r.said);
          const last = latest.current.at(-1)?.id ?? 0;
          const mine = new Set(latest.current.filter((s) => s.mine).map((s) => s.id));
          const forMe = r.said.filter((s) => s.id > last && !s.mine && !s.gone && !s.thinking && (atsIn(s.body).includes(me) || (s.re && mine.has(s.re.id)))).map((s) => s.id);
          if (forMe.length && !stuck.current) setCalls((c) => [...new Set([...c, ...forMe])]);
        }
        merge(r.said);
      }
      setLost(!r);
      timer = setTimeout(load, !r ? 8000 : lull < 12 ? 2500 : lull < 40 ? 6000 : 15_000);
    };
    quick.current = () => { lull = 0; void load(); };
    const wake = () => { if (!document.hidden) quick.current(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [merge, cheerOn, me]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = said?.at(-1)?.id ?? 0;
  useEffect(() => { if (last) onSeen(last); }, [last, onSeen]);
  // Once it's really there, the one that was on its way goes.
  useEffect(() => { const ids = new Set((said ?? []).map((s) => s.id)); setOurs((l) => { const n = l.filter((o) => !o.id || !ids.has(o.id)); for (const o of l) if (!n.includes(o) && o.held?.kind === "photo") URL.revokeObjectURL(o.held.url); return n.length === l.length ? l : n; }); }, [said, ours]);

  // ---- what's on the page ----
  /** Everything in the one conversation: what was fetched, brought up to date, and anything that's come in since. */
  const chain = useMemo(() => {
    if (!talk) return null;
    const now = new Map((said ?? []).map((s) => [s.id, s]));
    const all = new Map(talk.said.map((s) => [s.id, now.get(s.id) ?? s]));
    for (const s of said ?? []) if (s.re && all.has(s.re.id)) all.set(s.id, s);
    return [...all.values()].sort((a, b) => a.id - b.id);
  }, [talk, said]);
  const shown = useMemo(() => (chain ?? said ?? []).filter((s) => !s.gone || (s.from && (s.re || s.mine))), [chain, said]);
  /** The first one they haven't seen. */
  const firstNew = useMemo(() => (missed?.n && !chain ? shown.find((s) => s.id > missed.since && !s.mine)?.id ?? 0 : 0), [missed, shown, chain]);
  const far = Boolean(missed && said?.length && missed.n > 0 && said[0].id > missed.since + 1 && more);
  const days = useMemo(() => { const out: { d: string; list: Said[] }[] = []; for (const s of shown) { const d = day(s.at); if (out.at(-1)?.d === d) out.at(-1)!.list.push(s); else out.push({ d, list: [s] }); } return out; }, [shown]);
  const count = shown.length + ours.length;
  const lastShown = shown.at(-1)?.id ?? 0;
  const seenLast = useRef(0);
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !count) return;
    // The first time, they start where they left off, if there's more than a screen of it.
    if (!landed.current && !talk) {
      landed.current = true;
      seenLast.current = lastShown;
      el.scrollTop = el.scrollHeight;
      const line = el.querySelector<HTMLElement>(".cfnew");
      if (line && el.scrollHeight - line.offsetTop > el.clientHeight - 20) { stuck.current = false; setHigh(true); setBelow(missed?.n ?? 0); el.scrollTop = line.offsetTop - 40; }
      return;
    }
    const added = shown.filter((s) => s.id > seenLast.current && !s.mine).length;
    seenLast.current = Math.max(seenLast.current, lastShown);
    if (stuck.current) { el.scrollTop = el.scrollHeight; setBelow(0); }
    else if (added) setBelow((n) => n + added);
  }, [count, lastShown]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [said, writing.length, told, to]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "auto"; if (text) b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);

  const digging = useRef(false);
  const older = async () => {
    const el = list.current;
    const first = said?.[0]?.id;
    if (!first || !el || digging.current) return;
    digging.current = true;
    const r = await getFire({ before: first });
    digging.current = false;
    if (!r) return;
    stuck.current = false;
    if (r.said.length < 50) setMore(false);
    const tall = el.scrollHeight - el.scrollTop;
    setFolk((f) => ({ ...r.folk, ...f }));
    merge(r.said);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - tall; });
  };
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scrolled = (el: HTMLElement) => {
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setHigh(!stuck.current && el.scrollHeight - el.scrollTop - el.clientHeight > 220);
    if (stuck.current) { setBelow(0); if (landed.current && el.scrollHeight > el.clientHeight + 200) setTold(true); }
    el.classList.remove("cfatrest");
    clearTimeout(rest.current);
    rest.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      // One that's been on the screen has been seen.
      setCalls((c) => { const n = c.filter((id) => { const b = onPage(id)?.getBoundingClientRect(); return !b || b.top > r.bottom - 20 || b.bottom < r.top + 20; }); return n.length === c.length ? c : n; });
      if (el.scrollTop < 60 && more && !talk && said?.length) void older();
      // The date that's floating over somebody's words steps back once they've stopped to read.
      rest.current = setTimeout(() => { for (const d of el.querySelectorAll(".day")) d.classList.toggle("cfover", d.getBoundingClientRect().top - r.top < 20 && (d.nextElementSibling?.getBoundingClientRect().top ?? 0) < d.getBoundingClientRect().bottom); el.classList.add("cfatrest"); }, 900);
    }, 160);
  };
  /** Back to the newest words, dropping the older stretch. */
  const newest = async () => {
    setCalls([]);
    if (away) { rev.current = null; stuck.current = true; setSaid([]); setMore(true); setAway(false); quick.current(); return; }
    stuck.current = true;
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: still || el.scrollHeight - el.scrollTop > el.clientHeight * 5 ? "auto" : "smooth" });
    setBelow(0);
  };
  /** To one message, however long ago it was. */
  const jump = async (id: number) => {
    setFind(null);
    stuck.current = false;
    setHigh(true);
    if (talk && !shown.some((s) => s.id === id)) leave();
    if (!latest.current.some((s) => s.id === id) && !chain?.some((s) => s.id === id)) {
      const r = await getFire({ around: id });
      if (!r?.said.length) return setNote("That one's been taken down.");
      setFolk((f) => ({ ...r.folk, ...f }));
      setSaid(r.said);
      setMore(true);
      setAway(true);
    }
    setGlow(id);
    setTimeout(() => onPage(id)?.scrollIntoView({ block: "center" }), 60);
    setTimeout(() => setGlow(0), 2600);
  };
  const kept = useRef(0);
  const enter = async (id: number) => {
    setNote("");
    const r = await getTalk(id);
    if (!r?.said.length) return setNote("Couldn't open that one. Try again in a minute.");
    kept.current = list.current?.scrollTop ?? 0;
    setFolk((f) => ({ ...r.folk, ...f }));
    stuck.current = true;
    setTo(null);
    setTalk({ root: r.said[0].id, said: r.said });
  };
  const leave = () => { setTalk(null); setTo(null); stuck.current = false; requestAnimationFrame(() => { const el = list.current; if (el) { el.scrollTop = kept.current; scrolled(el); } }); };

  // ---- saying things ----
  const line = useRef<Promise<void>>(Promise.resolve());
  const touch = (o: Ours, p: Partial<Ours>) => setOurs((l) => l.map((x) => (x.nonce === o.nonce ? { ...x, ...p } : x)));
  /** Sends one. If it doesn't go, it stays on the page saying so, and nothing they picked or wrote is lost. */
  const post = async (o: Ours): Promise<void> => {
    let media = o.media;
    if (!media && (o.held?.kind === "photo" || o.held?.kind === "file")) {
      const up = await sendMedia(o.held.blob, o.held.kind === "photo" ? { w: o.held.w, h: o.held.h } : { name: o.held.name });
      if (!up.ok) return touch(o, { stuck: up.error === "file" && o.held.kind === "file" ? "That file isn't what its name says it is, so it can't go up." : WHY[up.error] ?? WHY.unavailable });
      media = up.id;
      touch(o, { media });
    }
    const r = await fire({ do: "say", text: o.body, to: o.re?.id ?? null, nonce: o.nonce, ...(media && { media }), ...(o.held?.kind === "sticker" && { sticker: o.held.id }), ...(o.held?.kind === "gif" && { gif: o.held.gif }) });
    if (!r.ok) return touch(o, { stuck: r.error === "slow down" ? "Easy, partner. Give it a few seconds." : "That didn't send." });
    touch(o, { id: Number(r.id), stuck: "" });
    if (r.woke) { void fire({ do: "wake", id: Number(r.id) }).then(() => quick.current()); setTimeout(() => quick.current(), 350); }
    quick.current();
  };
  /** On the page straight away, and off to the server in the order they were said. */
  const put = (body: string, held: Held | null = null, re: Said | null = to) => {
    if (body && !readFire(body)) { setNote("Keep it to words, partner. Only TikTok, YouTube and Spotify links work here."); return false; }
    const o: Ours = { nonce: crypto.randomUUID(), body: readFire(body), at: new Date().toISOString(), re: re ?? (talk ? chain?.filter((s) => !s.gone).at(-1) ?? null : null), held, stuck: "" };
    if (away) void newest();
    stuck.current = true;
    typed.current = 0;
    setOurs((l) => [...l, o]);
    setTo(null);
    setNote("");
    line.current = line.current.then(() => post(o), () => post(o));
    return true;
  };
  const again = (o: Ours) => { touch(o, { stuck: "" }); line.current = line.current.then(() => post(o), () => post(o)); };
  /** Something that's already up there on its own, like a voice message. */
  const direct = async (media: string) => {
    stuck.current = true;
    const r = await fire({ do: "say", text: "", to: to?.id ?? null, media, nonce: crypto.randomUUID() });
    if (!r.ok) { setNote("That didn't send. Try again."); return false; }
    setTo(null);
    setNote("");
    quick.current();
    return true;
  };
  const photo = async (f?: File) => {
    if (!f) return;
    setTray("");
    setNote("Opening your photo.");
    const p = await shrink(f);
    if (typeof p === "string") return setNote(WHY[p]);
    setNote("");
    hold({ kind: "photo", url: URL.createObjectURL(p.blob), blob: p.blob, w: p.w, h: p.h });
    box.current?.focus();
  };
  const paper = (f?: File) => {
    if (!f) return;
    setTray("");
    if (f.type.startsWith("image/")) return void photo(f);
    if (!FILES.some((x) => f.name.toLowerCase().endsWith(x))) return setNote("That kind of file can't go up here. PDFs, Word, Excel, PowerPoint, text files and MP3s can.");
    if (f.size > MOST_FILE) return setNote("That one's over 2.9 MB, which is as much as fits. Try a smaller copy.");
    setNote("");
    hold({ kind: "file", url: "", blob: f, name: f.name });
    box.current?.focus();
  };
  const send = async () => {
    const body = text.trim();
    if (!body && !held) return;
    if (change) {
      const r = await fire({ do: "edit", id: change.id, text: body });
      if (!r.ok) return setNote("You can only fix a message in its first hour.");
      setChange(null);
      setText("");
      return quick.current();
    }
    if (!put(body, held)) return;
    setText("");
    setHeld(null);
  };
  const act = async (s: Said, body: { do: "drop" | "flag" } | { do: "pin"; on: boolean }, line: string) => { const r = await fire({ ...body, id: s.id }); if (r.ok) say(line, "nod"); quick.current(); };
  const mark = (s: Said, k: Mark, only = false) => {
    const [n, mine] = s.marks[k] ?? [0, false];
    // Two quick taps only ever love it. They never take it back by accident.
    if (mine && only) return burst(k, onPage(s.id)?.querySelector(".bub,.cheer") ?? null, 1, true);
    const next: Said["marks"] = { ...s.marks, [k]: [n + (mine ? -1 : 1), !mine, s.marks[k]?.[2] ?? Date.now() * 1000] };
    if (next[k][0] <= 0) delete next[k];
    merge([{ ...s, marks: next }]);
    if (talk) setTalk((t) => t && { ...t, said: t.said.map((x) => (x.id === s.id ? { ...x, marks: next } : x)) });
    if (!mine) {
      used(k);
      buzz(10);
      if (only) burst(k, onPage(s.id)?.querySelector(".bub,.cheer") ?? null, 1, true);
      setTimeout(() => burst(k, onPage(s.id)?.querySelector(`.cfchips [data-k="${k}"]`) ?? null, 6), only ? 480 : 40);
    }
    void fire({ do: "mark", id: s.id, mark: k, on: !mine }).then((r) => {
      if (!r.ok) { merge([s]); setNote(r.error === "full" ? "There's no more room on that one." : r.error === "slow down" ? "Easy, partner. Give it a few seconds." : "That didn't stick. Try again."); }
      quick.current();
    });
  };
  /** A message in the reader's own language, under the one that was written. Only they see it. */
  const [tongues, setTongues] = useState<Record<number, { text: string; note: string }>>({});
  const translate = async (s: Said) => {
    const put = (text: string, note: string) => setTongues((t) => ({ ...t, [s.id]: { text, note } }));
    put("", "Translating.");
    const r = await fire({ do: "tongue", id: s.id });
    put(r.ok ? String(r.text ?? "") : "", r.ok ? "That's already in your language." : r.error === "slow down" ? "That's a lot of translating for one day. More tomorrow." : "Couldn't translate that just now. Try again in a minute.");
  };
  const reply = (s: Said) => { setTo(s); setChange(null); box.current?.focus(); };
  const mySix = readSix(six).length ? six : START_SIX;
  const byId = (id: number) => latest.current.find((s) => s.id === id) ?? chain?.find((s) => s.id === id);
  const hub = useRef<Hub & { love(id: number): void; answer(id: number): void }>(null!);
  hub.current = {
    go, jump: (id) => void jump(id), mark: (s, k) => mark(byId(s.id) ?? s, k), who: (id, k) => setWho({ id, k }), reply, talk: (id) => void enter(id), again: () => quick.current(),
    lift: (id, down = false) => { const [s, el] = [byId(id), onPage(id)?.querySelector<HTMLElement>(".msg")]; if (s && el && !s.gone) { box.current?.blur(); setLift({ s, el, down }); } },
    wave: (s) => { setTo(s); setText((t) => t || `@${s.event!.u} `); box.current?.focus(); },
    hide: (id) => setTongues(({ [id]: _, ...rest }) => rest),
    love: (id) => { const s = byId(id); if (s && !s.gone) mark(s, mySix[0], true); }, answer: (id) => { const s = byId(id); if (s) reply(s); },
  };
  /** The same one for as long as the page is open, passing everything on to whatever's true now. */
  const steady = useMemo<Hub>(() => ({ go: (p) => hub.current.go(p), jump: (id) => hub.current.jump(id), mark: (s, k) => hub.current.mark(s, k), who: (id, k) => hub.current.who(id, k), lift: (id, down) => hub.current.lift(id, down), reply: (s) => hub.current.reply(s), talk: (id) => hub.current.talk(id), again: () => hub.current.again(), wave: (s) => hub.current.wave(s), hide: (id) => hub.current.hide(id) }), []);
  useEffect(() => (list.current ? touches(list.current, hub) : undefined), [talk?.root]);
  const deeds = (s: Said): Deed[] => [
    { key: "reply", name: "Reply", icon: "M10 7L4 12l6 5M4.500 12H14c3.500 0 6 2 6 6", run: () => reply(s) },
    ...(inOrder(s.marks).length ? [{ key: "who", name: "Who reacted", icon: "M9 11a3.200 3.200 0 1 0 0-6.400A3.200 3.200 0 0 0 9 11zM3 19c.4-3.400 2.800-5.200 6-5.200s5.600 1.800 6 5.200M16 4.900a3 3 0 0 1 0 5.800M18 14.200c1.700.7 2.700 2.300 3 4.800", run: () => setWho({ id: s.id }) }] : []),
    ...(!talk && (s.kids || s.re) ? [{ key: "talk", name: "Conversation", icon: "M4 5h12v8H9l-3 3v-3H4zM9 16v1.500h6l3 2.500v-2.500h2V9h-1.500", run: () => void enter(s.id) }] : []),
    ...(s.body && !s.event ? [{ key: "copy", name: "Copy", icon: "M9 9h11v11H9zM5 15H4V4h11v1", run: () => void navigator.clipboard?.writeText(s.body) }] : []),
    ...(s.body && !s.mine && !s.event ? [{ key: "tongue", name: "Translate", icon: "M3 6h9M7.500 4v2c0 4-2 7-4.500 8.500M5 9.500c1 2.500 3 4.300 6 5M12.500 20l4-10 4 10M14 16.500h5", run: () => void translate(s) }] : []),
    ...(s.media && s.media.kind !== "voice" ? [{ key: "save", name: s.media.kind === "file" ? "Save the file" : s.media.kind === "video" ? "Save the video" : "Save the picture", icon: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14", run: () => void keep(s.media!).then((ok) => { if (!ok) setNote("That didn't download. Try again."); }) }] : []),
    ...(s.mine && s.body && !s.event && Date.now() - Date.parse(s.at) < 3_600_000 ? [{ key: "fix", name: "Fix it", icon: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", run: () => { hold(null); setChange(s); setTo(null); setText(s.body); box.current?.focus(); } }] : []),
    ...(owner ? [{ key: "pin", name: s.pinned ? "Unpin" : "Pin it", icon: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7", run: () => void act(s, { do: "pin", on: !s.pinned }, s.pinned ? "Unpinned, boss." : "Pinned it up, boss.") }] : []),
    ...(!s.mine && s.from && !shut.includes(s.from.u) ? [...(mates?.friends.some((f) => f.u === s.from!.u) ? [] : [{ key: "friend", name: "Add friend", icon: LAMP, run: () => { const f = s.from!; void askFriend(f.u, f.name).then((r) => (r.tie ? say(r.line) : setNote(r.line))); } }]), ...(s.from.owner ? [] : [{ key: "shut", name: "Block", icon: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM6 6l12 12", run: () => setBar(s.from!), bad: true }])] : []),
    ...(!s.mine && s.from ? [{ key: "flag", name: "Report", icon: "M6 21V4h12l-2.500 4L18 12H6", run: () => void act(s, { do: "flag" }, "Brent will have a look, partner."), bad: true }] : []),
    ...(s.mine || owner ? [{ key: "drop", name: "Take down", icon: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13", run: () => void act(s, { do: "drop" }, "Off the record, partner."), bad: true }] : []),
  ];
  // An @ to finish for them: somebody who's about, an app, or anybody in the squad.
  // What they're answering stays where they can see it, with the bar and the keyboard up.
  useEffect(() => {
    if (!to) return;
    const see = () => { const [el, m] = [list.current, onPage(to.id)]; if (!el || !m || stuck.current) return; const over = m.getBoundingClientRect().bottom + 10 - el.getBoundingClientRect().bottom; if (over > 0) el.scrollBy({ top: Math.min(over, m.getBoundingClientRect().top - el.getBoundingClientRect().top - 8) }); };
    const t = [setTimeout(see, 40), setTimeout(see, 420)];
    return () => t.forEach(clearTimeout);
  }, [to]);
  const half = /(?:^|[\s(])@([a-z0-9_]{0,20})$/i.exec(text)?.[1]?.toLowerCase();
  const about = useMemo(() => [...(here?.faces ?? []), ...[...(said ?? [])].reverse().flatMap((s) => (s.from ? [s.from] : []))], [here, said]);
  const offered = useOffers(change ? undefined : half, about, me, owner);
  const [on, setOn] = useState(0);
  useEffect(() => setOn(0), [half]);
  const finish = (o: Offer) => { setText(text.replace(/@[a-z0-9_]*$/i, `@${o.at} `)); box.current?.focus(); };
  const nameKey = useMemo(() => [...new Set(about.map((p) => `${p.u}\n${p.name}`))].sort().join("\t"), [about]);
  const called = useSame(new Map(about.map((p) => [p.u, p.name])), nameKey);
  /** Georgies we've already got to hand, by whose they are. */
  const known = useMemo(() => { const m: Record<string, Someone> = {}; for (const p of about) if (!m[p.u]) m[p.u] = { u: p.u, name: p.name, mini: p.mini, face: p.face }; return { ...folk, ...m }; }, [about, folk]);
  const faces = useSame(known, JSON.stringify(known));
  const quickly = useMemo(() => fits(text), [text]);
  const wall = back ?? camp;
  /** Nothing but the view, for as long as they like. */
  const [view, setView] = useState(false);
  const [first, setFirst] = useState(false);
  // The first time each day that there's something new up, everybody gets a look at it before the talking starts.
  const worth = wall && (season(wall.k) || wall.k.startsWith("place:")) ? wall.k : "";
  useEffect(() => { if (!worth) return; try { const tag = `${worth} ${homeDay()}`; if (localStorage.getItem("camp-seen") === tag) return; localStorage.setItem("camp-seen", tag); setFirst(true); } catch { /* They'll see it behind the words. */ } }, [worth]);
  const answers = to && !text && !held && !change && !to.mine ? [...fitting(to), ...lines] : [];
  return (
    <>
    {wall && <Hung key={wall.k} b={wall} spot={spot} lang={lang} still={still} />}
    <div className={`fire${wall ? " walled" : ""}${view ? " gazing" : first ? " firstlook" : ""}`}>
      {view && <button className="lookaway" aria-label="Back to the campfire" onClick={() => setView(false)} />}
      <div className="firebar">
        {talk ? (
          <button type="button" className="cfback" onClick={leave}><Icon d="M14 6l-6 6 6 6" /><span><b>One conversation</b><small>Back to everybody</small></span></button>
        ) : find === null ? (
          <>
            <button type="button" className="cfhere" aria-label="Who's round the fire" onClick={() => setRound(true)}><span className="cfstack">{here?.faces.slice(0, 3).map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />)}</span><b>{here ? (here.n === 1 ? "Just you" : `${here.n} here`) : "\u2026"}</b></button>
            {wall && <button className="round" aria-label="Just the view" aria-pressed={view} onClick={() => { setFirst(false); setView(true); }}><Icon d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z" /></button>}
            <button className="round" aria-label="Pictures and files" onClick={() => setBox2(true)}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" /></button>
            <button className="round" aria-label="Search the campfire" onClick={() => setFind("")}><Icon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.2 16.2L21 21" /></button>
          </>
        ) : (
          <>
            <input type="search" autoFocus value={find} aria-label="Search the campfire" placeholder="Find a word" onChange={(e: { target: { value: string } }) => setFind(e.target.value)} />
            <button className="round" aria-label="Close the search" onClick={() => setFind(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </>
        )}
      </div>
      {pinned && !talk && find === null && <button className="pinned2" onClick={() => void jump(pinned.id)}><Icon d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" /><span><b translate="no">{pinned.from?.name ?? "Tyrone"}</b> <span translate="no">{pinned.body || pinned.poll?.question || "\u2026"}</span></span></button>}
      {missed && !told && !talk && find === null && (missed.calls.length > 0 || missed.loved.length > 0 || far) && <WhileAway m={missed} far={far} close={() => setTold(true)} onCalls={() => { setTold(true); void jump(missed.calls[0]); setCalls((c) => c.slice(1)); }} onStart={() => { setTold(true); void jump(missed.since); }} onOne={(id) => { setTold(true); void jump(id); }} />}
      {hits && <ul className="hits">{hits.map((h) => <li key={h.id}><button onClick={() => void jump(h.id)}><Face u={h.from?.u ?? "tyrone"} face={h.from?.face} mini={h.from?.mini} /><span><b translate="no">{h.from?.name ?? "Tyrone"}</b> <small translate="no">{day(h.at)}, {clock(h.at)}</small><span translate="no">{h.body}</span></span></button></li>)}{!hits.length && <li className="soft">Nobody's said that yet.</li>}</ul>}
      <div className="cfroom">
      <div className="said2" key={talk?.root ?? 0} ref={list} role="log" aria-live="polite" aria-label="Campfire messages" tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => scrolled(e.currentTarget)}>
        {!talk && <div className="hearth">
          {!more && <p>Say Tyrone's name and he'll answer. Hold a message to react or reply.</p>}
          {more && count > 0 && <button className="b sec" onClick={() => void older()}>Earlier</button>}
        </div>}
        {days.map(({ d, list: l }) => (
          <section key={d} className="cfday">
            <h3 className="day" translate="no">{d}</h3>
            {l.map((s, i) => {
              const [b4, next] = [l[i - 1], l[i + 1]];
              const after = (a: Said | undefined, b: Said | undefined) => Boolean(a && b && !a.gone && !a.event && !b.event && !b.re && (a.from?.u ?? "") === (b.from?.u ?? "") && Date.parse(b.at) - Date.parse(a.at) < 300_000);
              return (
                <div key={s.id} className="cfrow">
                  {s.id === firstNew && <div className="cfnew" role="separator"><span>{missed!.n === 1 ? "1 new message" : `${missed!.n} new messages`}</span></div>}
                  {s.from && !s.mine && shut.includes(s.from.u) && !peek.includes(s.id) ? <div id={`s${s.id}`} className="cfshut"><button type="button" onClick={() => setPeek((p) => [...p, s.id])}><span>Somebody you've blocked said something</span><b>Show it</b></button></div> : <Line s={s} hub={steady} run={s.id !== firstNew && after(b4, s)} last={!after(s, next) && !(ours.length && i === l.length - 1 && d === days.at(-1)!.d)} glow={glow === s.id} me={me} owner={owner} art={art} live={live} still={still} names={called} folk={faces} tongue={tongues[s.id]} bare={Boolean(talk && s.re && (s.re.id === talk.root || s.re.id === shown[shown.indexOf(s) - 1]?.id))} alone={Boolean(talk)} />}
                </div>
              );
            })}
          </section>
        ))}
        {ours.map((o) => (
          <div key={o.nonce} className="wrap cfours">
            <article className={`msg own${bubble ? " dyed" : ""}${o.held && !o.body && o.held.kind !== "file" ? " stick" : ""}`} style={dye(bubble)}>
              <div className={`bub${o.stuck ? " cfstuck" : ""}`}>
                {o.re && !talk && <span className="re"><b translate="no">{o.re.from?.name ?? "Tyrone"}</b> <span translate="no">{brief(o.re.body)}</span></span>}
                {o.held?.kind === "gif" ? <GifPic g={o.held.gif} still={still} /> : o.held?.kind === "file" ? <p translate="no">{o.held.name}</p> : o.held?.kind === "sticker" ? <img className="stk" src={o.held.url} alt="" /> : o.held ? <img className="cfpic" src={o.held.url} alt="" /> : null}
                {o.body && <p translate="no">{o.body}</p>}
              </div>
              {o.stuck ? <div className="cfstuckbar" role="alert"><span>{o.stuck}</span><button type="button" onClick={() => again(o)}>Try again</button><button type="button" onClick={() => { setOurs((l) => l.filter((x) => x.nonce !== o.nonce)); if (o.body && !text) setText(o.body); }}>Take it off</button></div> : <small className="cfwhen">Sending</small>}
            </article>
          </div>
        ))}
        {!talk && <Writing who={writing} />}
        {said && !shown.length && !ours.length && <p className="soft mid">Nobody's said a word yet. You go first.</p>}
      </div>
      {!talk && calls.length > 0 && (high || away) && <button type="button" className="cfjump cfcall" aria-label={calls.length === 1 ? "A message for you" : `${calls.length} messages for you`} onClick={() => { const [n, ...rest] = calls; setCalls(rest); setTold(true); void jump(n); }}><span translate="no">@</span><b translate="no">{calls.length}</b></button>}
      {(high || away) && <button type="button" className="cfjump" aria-label={below ? `${below} new messages` : "Down to the newest"} onClick={() => void newest()}><Icon d="M12 5v14M6 13l6 6 6-6" />{below > 0 && <b translate="no">{below > 99 ? "99+" : below}</b>}</button>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {(note || lost) && <p className="fine" role="status">{note || "Lost the campfire for a moment. Trying again."}</p>}
        {to && (
          <div className="cfto">
            <button type="button" className="cftoo" onClick={() => void jump(to.id)}><Face u={to.from?.u ?? "tyrone"} face={to.from?.face} mini={to.from?.mini} /><span><b>{to.mine ? "Adding to your own" : <>Replying to <span translate="no">{to.from?.name ?? "Tyrone"}</span></>}</b><small translate={to.body ? "no" : undefined}>{to.body || (to.poll ? to.poll.question : to.event ? "The announcement" : to.media?.kind === "voice" ? "A voice message" : "A picture")}</small></span></button>
            <button type="button" className="cfx" aria-label="Don't reply" onClick={() => setTo(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
            {answers.length > 0 && <div className="cfquick" role="group" aria-label="Quick answers">{answers.map((q, i) => <button type="button" key={q} translate={i < answers.length - lines.length ? undefined : "no"} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()} onClick={() => put(i < answers.length - lines.length ? tr(q) : q)}>{q}</button>)}</div>}
          </div>
        )}
        {held && (
          <div className="holding">
            {held.kind === "file" ? <i className="filedot"><Icon d="M6 3h8l4 4v14H6zM14 3v4h4" /></i> : <img src={held.url} alt={held.kind === "photo" ? "Photo ready to send" : held.kind === "gif" ? "" : held.name} className={held.kind} />}
            <span>{held.kind === "file" ? <b translate="no">{held.name}</b> : <b>{held.kind === "sticker" ? "Sticker ready" : "Ready when you are"}</b>}<small>Add some words, or just press Send.</small></span>
            <button type="button" aria-label="Take it off" onClick={() => { hold(null); setNote(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button>
          </div>
        )}
        {change && <div className="to"><span>Fixing your message</span><button type="button" aria-label="Leave it as it was" onClick={() => { setChange(null); setText(""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
        {offered.length > 0 && <Offers list={offered} at={on} pick={finish} art={art} />}
        {!held && !change && quickly.length > 0 && <div className="quickgifs">{quickly.map((id) => <button type="button" key={id} aria-label={tr(gifName(id))} onClick={() => { setText(""); hold({ kind: "gif", gif: { own: id }, url: `/gifs/${id}.webp` }); }}><img src={`/gifs/${id}${still ? "-0" : ""}.webp`} alt="" /></button>)}</div>}
        {tray === "more" && (
          <div className="bring">
            <button type="button" onClick={() => file.current?.click()}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01" />Photo</button>
            <button type="button" onClick={() => papers.current?.click()}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 16.5h6" />File</button>
            <button type="button" onClick={() => setTray("stickers")}><Icon d="M20 13V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h6zM20 13h-4a3 3 0 0 0-3 3v4M9 9.5h.01M14.5 9.5h.01" />Sticker</button>
            <button type="button" onClick={() => setTray("voice")}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" />Voice</button>
            <button type="button" onClick={() => setTray("poll")}><Icon d="M5 20V11M12 20V4M19 20v-6" />Poll</button>
            <button type="button" onClick={() => { setTray(""); onWallpaper(); }}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2-.7-1.500.3-2.800 2-2.800h2.300c1.600 0 2.700-1.300 2.700-3.200 0-5-3.800-9-8.500-9zM8 10.500h.01M11.500 7.500h.01M15.500 9h.01" />Colours</button>
          </div>
        )}
        <input ref={papers} type="file" accept={FILES.join(",")} hidden onChange={(e: { target: HTMLInputElement }) => { paper(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void photo(e.target.files?.[0]); e.target.value = ""; }} />
        {tray === "voice" ? <Recorder close={() => setTray("")} send={async (b, seconds) => { const up = await sendMedia(b, { seconds }); if (!up.ok) return setNote(WHY[up.error] ?? WHY.unavailable); if (await direct(up.id)) setTray(""); }} /> :
        <div className="line">
          <button type="button" className="plus2" aria-label="Add something" aria-expanded={tray === "more"} onClick={() => setTray(tray ? "" : "more")}><Icon d="M12 5v14M5 12h14" /></button>
          <button type="button" className="call" aria-label="Call Tyrone over" onClick={() => { setText((t) => (/tyrone/i.test(t) ? t : `Tyrone, ${t}`)); box.current?.focus(); }}><img src="/icons/tyrone.webp" alt="" /></button>
          <textarea ref={box} rows={1} value={text} maxLength={MOST_SAID} aria-label="Say something to everybody" placeholder={held ? "Add some words" : talk ? "Join in" : "Say something"} enterKeyHint="send" onPaste={(e: { clipboardData: DataTransfer; preventDefault(): void }) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); void photo(f); } }} onChange={(e: { target: { value: string } }) => { setText(e.target.value); setNote(""); if (e.target.value && !change) { typed.current = Date.now(); if (Date.now() - asked.current > 2600) quick.current(); } }}
            onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => {
              if (offered.length && !e.nativeEvent.isComposing) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); return setOn((n) => (n + (e.key === "ArrowDown" ? 1 : -1) + offered.length) % offered.length); }
                // Enter finishes a name they've started. With a bare @, or one that's already whole, it sends.
                if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && half && offered[on]?.at !== half)) { e.preventDefault(); return finish(offered[on] ?? offered[0]); }
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          <button type="button" className="gifkey" aria-label="GIFs" onClick={() => setTray("gifs")} translate="no">GIF</button>
          <button className="go2" aria-label="Send" disabled={!text.trim() && !held}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
        </div>}
      </form>
      {box2 && <Shared close={() => setBox2(false)} jump={(n) => void jump(n)} />}
      {tray === "stickers" && <StickerSheet owner={owner} close={() => setTray("")} send={(s) => { hold({ kind: "sticker", id: s.id, url: mediaUrl(s.media), name: s.name }); setTray(""); setNote(""); }} />}
      {tray === "gifs" && <GifSheet close={() => setTray("")} send={(g) => { hold({ kind: "gif", gif: g, url: "own" in g ? `/gifs/${g.own}.webp` : g.src }); setTray(""); setNote(""); }} />}
      {tray === "poll" && <PollSheet close={() => setTray("")} done={() => { setTray(""); stuck.current = true; quick.current(); }} />}
      {round && <HereSheet close={() => setRound(false)} go={go} />}
      {lift && <Lift s={lift.s} el={lift.el} down={lift.down} six={mySix} lines={lines} deeds={deeds(lift.s)} onMark={(k) => mark(byId(lift.s.id) ?? lift.s, k)} onMore={() => setMarking(lift.s)} onSay={(q) => put(lines.includes(q) ? q : tr(q), null, lift.s)} onLines={() => setMineOpen(true)} close={() => setLift(null)} />}
      {marking && <MarkSheet six={mySix} met={met} owner={owner} on={inOrder((byId(marking.id) ?? marking).marks).filter((k) => (byId(marking.id) ?? marking).marks[k][1])} pick={(k) => { const s = byId(marking.id) ?? marking; setMarking(null); mark(s, k); }} onSix={(s) => void onPrefs({ six: s })} close={() => setMarking(null)} />}
      {who && <WhoSheet id={who.id} start={who.k} close={() => setWho(null)} go={go} onTake={(k) => { const s = byId(who.id); if (s?.marks[k]?.[1]) mark(s, k); }} />}
      {bar && <BlockSheet u={bar.u} name={bar.name} done={(l) => { say(l); onShut(); }} close={() => setBar(null)} />}
      {mineOpen && <LinesSheet lines={lines} save={(l) => onPrefs({ lines: l })} close={() => setMineOpen(false)} />}
    </div>
    </>
  );
}
