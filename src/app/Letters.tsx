import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Bag } from "../lib/home/bag";
import { MOST_SAID, readFire, type Someone } from "../lib/home/fire";
import { flower, GROWS, mayGive } from "../lib/home/garden";
import type { Stats } from "../lib/home/goods";
import { readSix, START_SIX, type Mark, type Tally } from "../lib/home/marks";
import { FIX_MINUTES, GIFTS_A_DAY, isLine, type Extra, type Gift, type Letter, type Sort, type Thread } from "../lib/home/notes";
import { fitting } from "../lib/home/replies";
import type { Gif } from "../lib/home/gifs";
import type { Mini } from "../lib/home/shape";
import { getLetters, onLetters } from "./api";
import { lastSeen } from "./chats";
import { Face, Icon, MiniPic } from "./bits";
import { Writing } from "./Catch";
import type { Art } from "./Doors";
import { Drop, monthName } from "./fields";
import { Bloom } from "./Garden";
import { BlockSheet, freshFriends } from "./Lanterns";
import { BackKey, Hung, type Top } from "./Fire";
import { tr } from "./lang";
import { Lift, LinesSheet, type Deed, type Lifted } from "./Lift";
import { dye } from "./Looks";
import { boom, burst, calm, Drawer, hurrah, knowsBig, MarkPic, MarkSheet, PLENTY, used, useBooms } from "./Marks";
import { DropHere, Going, letPicked, PackTray, pasted, sendPack, Things, useDrop, usePack, type Picked } from "./Pack";
import { PaperSheet, wallOf, type Trying } from "./Paper";
import type { Pin } from "./Pins";
import { dated, PlanCard, PlanSheet, PlanStrip, type PlanAct } from "./Plan";
import { ReportSheet } from "./Report";
import { FILES, GifPic, GifSheet, keep } from "./share";
import type { Spot } from "./skymap";
import { buzz, note } from "./sound";
import { brief, clock, Text, touches } from "./Talk";

/** Private messages between friends. */
type Say = (line: string) => void;
const GAMES = { jars: "Firefly Jars", hop: "Moon Hop", run: "Moon Run", trail: "Star Trail" } as const;
const NOPE: Record<string, string> = { "slow down": "Easy, partner. Give it a few seconds.", text: "Keep it to words, partner. Only TikTok, YouTube and Spotify links work here.", wait: "They haven't turned messages on yet.", shut: "You two aren't friends right now, so nothing can be sent.", barred: "You've blocked them.", off: "You've switched messages off." };
const nope = (e?: string) => NOPE[e ?? ""] ?? "That didn't go through. Try again in a moment.";
/** What a game card says in one line, for the list. */
export function inBrief(x: Extra, mine: boolean): string {
  if (x.k === "moved") return x.off ? (mine ? "You called off a plan" : "Called off a plan") : mine ? "You moved a plan" : "Moved a plan";
  if (x.k === "back") return x.off ? (mine ? "You took the background down" : "Took the background down") : mine ? "You changed the background" : "Changed the background";
  if (x.k === "water") return mine ? "You watered their garden" : "Watered your garden";
  if (x.k === "visit") return mine ? "Your Georgie went over" : "Their Georgie came over";
  if (x.k === "gift") return mine ? "You sent a gift" : "Sent you a gift";
  return x.won ? "The score's been beaten" : mine ? "You sent a dare" : "Dared you to beat a score";
}

export const Shut = ({ title, text, foot, act, run }: { title: string; text: string; foot?: string; act: string; run(): void }) => <div className="lt"><div className="ltgate"><img src="/icons/letters.webp" alt="" className="ltbig dim" /><h2>{title}</h2><p>{text}</p>{foot && <p className="soft">{foot}</p>}<button className="b pri" onClick={run}>{act}</button></div></div>;

/** Asked once. It doesn't say what the right answer is till they've given one. */
export function AgeGate({ done }: { done(): Promise<void> }) {
  const [m, setM] = useState(0);
  const [d, setD] = useState(0);
  const [y, setY] = useState("");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const year = Number(y);
  const days = m ? new Date(year > 1900 ? year : 2000, m, 0).getDate() : 31;
  const whole = m > 0 && d > 0 && d <= days && /^(19|20)\d\d$/.test(y);
  const send = async () => {
    setBusy(true); setBad("");
    const r = await onLetters({ do: "age", y: year, m, d });
    setBusy(false); setSure(false);
    if (r.ok || r.error === "no") { if (r.ok) { buzz(14); note(784, 0.6, 0.06); } await done(); return; }
    setBad(r.error === "differs" ? "That isn't the birthday you gave when you joined. Check it here, or fix the one under You." : r.error === "date" ? "There's no such day, partner. Have another look." : r.error === "slow down" ? "That's enough tries for today. Come back tomorrow." : "That didn't go through. Try again in a moment.");
  };
  return (
    <div className="lt"><div className="ltgate">
      <img src="/icons/letters-open.webp" alt="" className="ltbig" />
      <h2>Before your first message</h2>
      <p>When were you born? It's checked once and thrown away. The site never keeps the date.</p>
      {!sure ? <>
        <div className="ltborn">
          <Drop label="Month" value={String(m || "")} options={Array.from({ length: 12 }, (_, i): [string, string] => [String(i + 1), monthName(i)])} onPick={(v) => setM(Number(v))} />
          <Drop label="Day" value={String(d || "")} options={Array.from({ length: days }, (_, i): [string, string] => [String(i + 1), String(i + 1)])} onPick={(v) => setD(Number(v))} />
          <label><span>Year</span><input inputMode="numeric" autoComplete="off" maxLength={4} value={y} placeholder="1990" onChange={(e: { target: { value: string } }) => setY(e.target.value.replace(/\D/g, ""))} /></label>
        </div>
        <button className="b pri" disabled={!whole} onClick={() => { setBad(""); setSure(true); }}>That's me</button>
      </> : <div className="ltsure"><p>Is this right?</p><b translate="no">{new Date(year, m - 1, d).toLocaleDateString(document.documentElement.lang || [], { year: "numeric", month: "long", day: "numeric" })}</b><div className="row2"><button className="b pri" disabled={busy} onClick={() => void send()}>Yes, that's right</button><button className="b sec" disabled={busy} onClick={() => setSure(false)}>Change it</button></div></div>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      <ul className="ltfacts"><li>Only friends can write to each other, and both of you have to do this first.</li><li>Tyrone never reads your messages, and neither does anybody else in the squad.</li><li>They aren't end-to-end encrypted. They're kept on the site, and if you report one, Brent sees the ones you pick.</li></ul>
    </div></div>
  );
}

// ---- one conversation ----
type Ours = { nonce: string; body: string; at: string; re: Letter | null; stuck: string; id?: number; gif?: Gif; pack: Picked[]; done: Map<string, string>; sent: number };
type Kept = { t: Thread; all: Letter[]; more: boolean };
/** What it answers, in a line. */
const RE: Record<Sort, string> = { photo: "A picture", photos: "Some pictures", file: "A file", gif: "A GIF", play: "Something from the game" };
/** What a message is, when it's got no words on it. */
const sortOf = (l: Letter) => (l.plan ? "A plan" : l.gif ? "A GIF" : !l.pack?.length ? "" : l.pack.every((m) => m.kind === "file") ? (l.pack.length > 1 ? "Some files" : "A file") : l.pack.length > 1 ? "Some pictures" : "A picture");
const dayOf = (iso: string) => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); if (n < 2) { const w = new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }).format(-n, "day"); return w.charAt(0).toUpperCase() + w.slice(1); } return new Date(iso).toLocaleDateString(document.documentElement.lang || [], { weekday: "long", month: "long", day: "numeric" }); };
/** What a message says, or what it was, in as little room as it takes to know which one it is. */
const Quoted = ({ body, what }: { body: string; what: string }) => (body ? <span translate="no">{brief(body)}</span> : <span>{what || "Taken back"}</span>);
const drafts = new Map<string, string>();
export function Talk({ u, top, mini, me, bubble, bag, stats, spot, lang, six, lines, onPrefs, pin, still, art, say, go, refill, blocked, back, moved }: { u: string; top: Top; mini: Mini; me: string; bubble: string; bag: Bag | undefined; stats: Stats; spot: Spot | null; lang: string; six: Mark[]; lines: string[]; onPrefs(p: { six?: Mark[]; lines?: string[] }): Promise<boolean>; /** Whether it's kept at the top of the list, and the way to change that. */ pin: Pin; still: boolean; art: Art; say: Say; go(p: string): void; refill(): void; blocked(): void; back(): void; /** Something about it that the list shows has changed. */ moved(): void }) {
  const [was] = useState(() => lastSeen.get<Kept>(me, `@${u}`));
  const [t, setT] = useState<Thread | null | undefined>(was?.t);
  const [all, setAll] = useState<Letter[]>(was?.all ?? []);
  const [more, setMore] = useState(was?.more ?? false);
  const [ours, setOurs] = useState<Ours[]>([]);
  const [text, setText] = useState(() => drafts.get(u) ?? "");
  const [line, setLine] = useState("");
  const [lost, setLost] = useState(false);
  const [tray, setTray] = useState<"" | "play" | "gift" | "dare" | "gifs" | "plan">("");
  const pk = usePack((l) => setLine(l));
  const { add } = pk;
  const pics = useRef<HTMLInputElement>(null);
  const papers = useRef<HTMLInputElement>(null);
  /** A message that's been lifted, one that's being reacted to, and one that's about to be taken back. */
  const [lift, setLift] = useState<{ l: Letter; el: HTMLElement; down: boolean } | null>(null);
  const [marking, setMarking] = useState<Letter | null>(null);
  const [away, setAway] = useState<Letter | null>(null);
  const [mineOpen, setMineOpen] = useState(false);
  /** What they're answering, and what they're putting right. */
  const [to, setTo] = useState<Letter | null>(null);
  const [change, setChange] = useState<Letter | null>(null);
  const [glow, setGlow] = useState(0);
  const [paper, setPaper] = useState(false);
  const [trying, setTrying] = useState<Trying | null>(null);
  const [menu, setMenu] = useState(false);
  const [block, setBlock] = useState(false);
  const [tell, setTell] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [below, setBelow] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const rev = useRef(-1);
  const typed = useRef(0);
  const stuck = useRef(true);
  const quick = useRef<() => void>(() => undefined);
  const seen = useRef(new Map<number, Letter>());
  useEffect(() => { if (!change) drafts.set(u, text); }, [u, text, change]);
  const merge = useCallback((next: Letter[]) => {
    for (const l of next) {
      const had = seen.current.get(l.id);
      if (had && l.theirs && l.theirs !== had.theirs && !l.boom) { buzz(12); const k = l.theirs; requestAnimationFrame(() => requestAnimationFrame(() => burst(k, document.querySelector(`#l${l.id} .ltmark`), 7))); }
      seen.current.set(l.id, l);
    }
    if (next.length) setAll([...seen.current.values()].sort((a, b) => a.id - b.id));
  }, []);
  useEffect(() => {
    let stop = false, timer: ReturnType<typeof setTimeout> | undefined, lull = 0;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const first = rev.current < 0, writing = Date.now() - typed.current < 4000;
      const r = await getLetters(u, { ...(first ? {} : { after: rev.current }), writing });
      if (stop) return;
      setLost(!r && !first);
      if (r) {
        lull = first || r.letters.length || r.writing || writing ? 0 : lull + 1;
        // What's there now takes over from what was on the page last time, which may have been taken back since.
        if (first) seen.current.clear();
        const fresh = !first && r.letters.some((l) => !l.mine && !isLine(l.extra) && !seen.current.has(l.id));
        rev.current = Math.max(rev.current, r.rev);
        setT(r); if (first) setMore(r.more);
        if (first && !r.letters.length) setAll([]);
        merge(r.letters);
        if (fresh) { buzz(10); if (!stuck.current) setBelow(true); }
      } else if (first) setT((was) => was ?? null);
      timer = setTimeout(load, !r ? 7000 : lull < 14 ? 2200 : lull < 40 ? 5000 : 12_000);
    };
    quick.current = () => { lull = 0; void load(); };
    const wake = () => { if (!document.hidden) quick.current(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [u, merge]);
  useEffect(() => { const ids = new Set(all.map((l) => l.id)); setOurs((o) => { const n = o.filter((x) => !x.id || !ids.has(x.id)); for (const x of o) if (!n.includes(x)) letPicked(x.pack); return n.length === o.length ? o : n; }); }, [all, ours]);
  const keepsake = useRef<Kept | null>(null);
  keepsake.current = t && rev.current >= 0 ? { t, all: all.slice(-40), more: more || all.length > 40 } : null;
  useEffect(() => () => { if (keepsake.current) lastSeen.set(me, `@${u}`, keepsake.current); }, [me, u]);
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [all, ours, t?.writing, tray, line, pk.pack.length, to, paper]);
  useEffect(() => { const b = area.current; if (!b) return; b.style.height = "auto"; if (text) b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text, t]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit); v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);
  /** Theirs, the way the page knows about big ones. */
  const booms = useMemo(() => all.filter((l) => l.boom && l.theirs).map((l) => ({ id: l.id, gone: l.gone, marks: { [l.theirs!]: [1, false, 0, 1, l.boom] } as Tally })), [all]);
  useBooms(`@${u}`, rev.current >= 0 ? booms : null, still);
  const older = async () => {
    const el = list.current, first = all[0]?.id;
    if (!first || !el) return;
    const r = await getLetters(u, { before: first });
    if (!r) return setLine(nope());
    stuck.current = false; setMore(r.more);
    const tall = el.scrollHeight - el.scrollTop;
    merge(r.letters);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - tall; });
    return undefined;
  };
  const queue = useRef<Promise<void>>(Promise.resolve());
  const touch = (n: string, p: Partial<Ours>) => setOurs((o) => o.map((x) => (x.nonce === n ? { ...x, ...p } : x)));
  const post = async (o: Ours) => { const media = await sendPack(o.pack, o.done, true, (sent) => touch(o.nonce, { sent })); if ("bad" in media) return touch(o.nonce, { stuck: media.bad }); const r = await onLetters({ do: "say", who: u, text: o.body, nonce: o.nonce, to: o.re?.id ?? null, ...(media.length && { media }), ...(o.gif && { gif: o.gif }) }); if (!r.ok) return touch(o.nonce, { stuck: nope(r.error) }); touch(o.nonce, { id: Number(r.id), stuck: "" }); quick.current(); return undefined; };
  const line2 = (o: Ours) => { queue.current = queue.current.then(() => post(o), () => post(o)); };
  const put = (body: string, pack: Picked[] = [], gif?: Gif, re: Letter | null = to) => { const o: Ours = { nonce: crypto.randomUUID(), body, at: new Date().toISOString(), re, stuck: "", pack, done: new Map(), sent: 0, gif }; stuck.current = true; typed.current = 0; setLine(""); setTray(""); setTo(null); setOurs((l) => [...l, o]); line2(o); };
  const send = () => {
    const body = text.trim();
    if (pk.busy || (!body && !pk.pack.length)) return;
    if (body && !readFire(body)) return setLine(NOPE.text);
    if (change) { const l = change; void onLetters({ do: "edit", id: l.id, text: body }).then((r) => { if (!r.ok) return setLine(r.error === "late" ? "You can only fix a message in its first hour." : nope(r.error)); setChange(null); setText(drafts.get(u) ?? ""); quick.current(); return undefined; }); return undefined; }
    setText(""); put(readFire(body), pk.take());
    return undefined;
  };
  const bring = useCallback((files: Iterable<File>) => { setTray(""); setChange(null); void add(files).then(() => area.current?.focus({ preventScroll: true })); }, [add]);
  const drop = useDrop(t?.way === "ready" ? bring : null);
  const name = t?.who.name ?? "";
  const play = async (b: Record<string, unknown>) => {
    if (busy) return false;
    setBusy(true); setLine("");
    const r = await onLetters({ do: "play", who: u, ...b });
    setBusy(false);
    if (!r.ok) {
      const what = `${b.k as string}:${r.error}`;
      setLine(({ "water:already": "You've watered this one today. It'll keep till tomorrow.", "water:nothing": "Nothing there needs a drink, or you've done enough watering for one day.", "water:locked": "They haven't started a garden yet.", "visit:already": "Your Georgie's already out for the day.", "gift:enough": "That's all the gifts for today, partner. More tomorrow.", "gift:already": "That's all the flowers for today, partner.", "gift:locked": "You haven't got one of those to give.", "gift:nothing": "They've got as many of those as they can carry.", "dare:unplayed": "Play that one yourself first, so there's a score to beat.", "dare:waiting": "They've still got your last one of those to beat.", "dare:beaten": "They've already done better than that today. Beat them first." } as Record<string, string>)[what] ?? nope(r.error));
      return false;
    }
    buzz([12, 40, 12]); note(880, 0.4, 0.06);
    stuck.current = true; setTray(""); quick.current(); refill(); void freshFriends();
    return true;
  };
  const spotOf = (id: number) => document.querySelector(`#l${id} .ltmark`) ?? document.querySelector(`#l${id} .ltbub`);
  const react = async (l: Letter, k: Mark | null, big = false) => {
    const next: Letter = { ...l, mark: k ?? undefined, big: big || undefined };
    seen.current.set(l.id, next);
    setAll([...seen.current.values()].sort((a, b) => a.id - b.id));
    if (k) { used(k); if (big) { knowsBig(); hurrah(); boom(k, spotOf(l.id), still); } else { buzz(8); requestAnimationFrame(() => requestAnimationFrame(() => burst(k, spotOf(l.id), 7))); } }
    const r = await onLetters({ do: "mark", id: l.id, mark: k, ...(big && { big }) });
    if (!r.ok) setLine(nope(r.error)); else if (big && !r.big) setLine(PLENTY);
    quick.current();
  };
  const fav = readSix(six).length ? six : START_SIX;
  const ready = t?.way === "ready";
  const answer = (l: Letter) => { if (!ready || l.gone || isLine(l.extra)) return; setTo(l); setChange(null); area.current?.focus(); };
  /** To one of them, bringing in as much of what came before as it takes. */
  const jump = async (id: number) => {
    for (let n = 0; n < 12 && !seen.current.has(id); n += 1) {
      const first = Math.min(...seen.current.keys());
      const r = first > id ? await getLetters(u, { before: first }) : null;
      if (!r?.letters.length) return setLine("That one's not here any more.");
      stuck.current = false; setMore(r.more); merge(r.letters);
    }
    stuck.current = false;
    setGlow(id);
    setTimeout(() => document.getElementById(`l${id}`)?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }), 60);
    setTimeout(() => setGlow(0), 2600);
    return undefined;
  };
  // Hold or tap to bring one up, two quick taps to love it, and drag it to the right to answer it: the same as everywhere else.
  const hub = useRef<{ lift(id: number, down?: boolean): void; love(id: number): void; answer(id: number): void }>(null!);
  const byId = (id: number) => seen.current.get(id);
  hub.current = {
    lift: (id, down = false) => { const [l, el] = [byId(id), document.getElementById(`l${id}`)]; if (l && el && !l.gone) { area.current?.blur(); setLift({ l, el, down }); } },
    love: (id) => { const l = byId(id); if (l && !l.gone && ready && l.mark !== fav[0]) void react(l, fav[0]); else if (l?.mark) burst(l.mark, spotOf(id), 1, true); },
    answer: (id) => { const l = byId(id); if (l) answer(l); },
  };
  const there = Boolean(t);
  useEffect(() => (list.current ? touches(list.current, hub) : undefined), [there]);
  const deeds = (l: Letter): Deed[] => [
    ...(ready ? [{ key: "reply", name: "Reply", icon: "M10 7L4 12l6 5M4.500 12H14c3.500 0 6 2 6 6", run: () => answer(l) }] : []),
    ...(l.body ? [{ key: "copy", name: "Copy", icon: "M9 9h11v11H9zM5 15H4V4h11v1", run: () => { void navigator.clipboard?.writeText(l.body); setLine("Copied."); } }] : []),
    ...(l.pack?.length === 1 ? [{ key: "save", name: l.pack[0].kind === "file" ? "Save the file" : "Save the picture", icon: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14", run: () => void keep(l.pack![0]).then((ok) => { if (!ok) setLine("That didn't download. Try again."); }) }] : []),
    ...(ready && l.mine && l.body && !l.extra && !l.plan && Date.now() - Date.parse(l.at) < FIX_MINUTES * 60_000 ? [{ key: "fix", name: "Fix it", icon: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", run: () => { setTo(null); setChange(l); setText(l.body); area.current?.focus(); } }] : []),
    ...(l.mine ? [{ key: "back", name: "Take it back", icon: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13", run: () => setAway(l), bad: true }] : [{ key: "flag", name: "Report", icon: "M6 21V4h12l-2.500 4L18 12H6", run: () => setTell([l.id]), bad: true }]),
  ];
  const doPlan = useCallback((b: PlanAct) => onLetters({ ...b, who: u }), [u]);
  const pair = useMemo<Someone[]>(() => (t ? [{ u: me, name: tr("You"), mini }, t.who] : []), [t?.who, me, mini]); // eslint-disable-line react-hooks/exhaustive-deps
  const both = useMemo(() => Object.fromEntries(pair.map((p) => [p.u, p])), [pair]);
  const wall = wallOf(trying, t?.own, t?.back);
  const days = useMemo(() => { const out: { d: string; list: Letter[] }[] = []; for (const l of all) { const d = dayOf(l.at); if (out.at(-1)?.d === d) out.at(-1)!.list.push(l); else out.push({ d, list: [l] }); } return out; }, [all]);
  const lastRead = t?.read ? all.filter((l) => l.mine && l.id <= t.read && !l.gone).at(-1)?.id : 0;
  const asSaid = (l: Letter): Lifted => ({ id: l.id, mine: l.mine, body: l.body, marks: { ...(l.theirs && { [l.theirs]: [1, false] }), ...(l.mark && { [l.mark]: [l.mark === l.theirs ? 2 : 1, true] }) } as Tally, ...(l.pack && { media: l.pack[0] }), ...(l.gif && { gif: l.gif }), ...(l.plan && { plan: l.plan }) });
  const answers = to && !text && !pk.pack.length && !to.mine ? [...(to.extra ? [] : fitting(asSaid(to))), ...lines] : [];
  const bare = <header className="ltbar"><BackKey top={top} /></header>;
  if (t === undefined) return <div className="lt">{bare}<p className="soft ltwait" role="status">Opening the envelope.</p></div>;
  if (!t) return <div className="lt">{bare}<div className="ltwait"><p>That conversation couldn't be opened.</p><button className="b sec" onClick={back}>Back to messages</button></div></div>;
  return (
    <>
    {wall && <Hung key={wall.k} b={wall} spot={spot} lang={lang} still={still} />}
    <div className={`lt lttalk${wall ? " walled" : ""}`} style={dye(bubble)} {...drop.on}>
      {drop.over && <DropHere />}
      <header className="ltbar">
        <BackKey top={top} />
        <button className="ltwho" onClick={() => setMenu(true)}><span className={`ltface${t.who.on ? " on" : ""}`}><Face u={u} face={t.who.face} mini={t.who.mini} /></span><span><b translate="no">{name}</b><small>{t.who.on ? "Here now" : t.muted ? "Muted" : "Just the two of you"}</small></span></button>
        <button className="round" aria-label="More" onClick={() => setMenu(true)}><Icon d="M5 12h.01M12 12h.01M19 12h.01" /></button>
      </header>
      {t.next && <PlanStrip key={t.next.id} next={t.next} open={() => void jump(t.next!.id)} />}
      <div className="ltsaid" ref={list} role="log" aria-live="polite" aria-label={`Messages with ${name}`} tabIndex={0}
        onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (stuck.current) setBelow(false); }}>
        {more ? <button className="b sec ltmore" onClick={() => void older()}>Earlier</button> : <div className="ltstart"><span aria-hidden="true"><MiniPic mini={t.who.mini} kind="stand" px={220} /><MiniPic mini={mini} kind="stand" px={220} /></span><p>{`This is just you and ${name}.`}</p><small>Never send money, passwords or where you live. Hold a message to react, reply or report it.</small></div>}
        {days.map(({ d, list: l }) => <section key={d}><h3 className="day" translate="no">{d}</h3>{l.map((x, i) => {
          if (x.extra?.k === "back") return <p key={x.id} id={`l${x.id}`} className="ltdid ltpaper">{x.extra.off ? <>{x.mine ? <span>You</span> : <span translate="no">{name}</span>} <span>took the background down</span></> : <>{x.mine ? <span>You</span> : <span translate="no">{name}</span>} <span>changed the background</span></>}{ready && <button type="button" onClick={() => setPaper(true)}>Change it</button>}</p>;
          if (x.extra?.k === "moved") { const { id, at, off: gone } = x.extra; return <p key={x.id} id={`l${x.id}`} className="ltdid">{x.mine ? <span>You</span> : <span translate="no">{name}</span>} {gone ? <span>called off the plan</span> : <><span>moved the plan to</span> <span translate="no">{at && dated(at)}</span></>}<button type="button" onClick={() => void jump(id)}>See it</button></p>; }
          const beside = (a: Letter | undefined, b: Letter | undefined) => Boolean(a && b && a.mine === b.mine && !a.extra && !b.extra && !a.plan && !b.plan && !b.re && Date.parse(b.at) - Date.parse(a.at) < 300_000);
          const run = beside(l[i - 1], x), end = !beside(x, l[i + 1]);
          return (
            <div key={x.id} id={`l${x.id}`} className={`ltrow${x.mine ? " own2" : ""}${run ? " run" : ""}${glow === x.id ? " glow" : ""}${(x.extra || x.plan) && !x.gone ? " card" : ""}${x.plan && !x.gone ? " mp-say" : ""}${(x.pack || x.gif) && !x.gone ? (x.body || x.re ? " pics" : " pics bare") : ""}`}>
              <div className="ltbub" data-say={x.gone ? undefined : x.id}>
                {x.re && !x.gone && <button type="button" className="re" onClick={() => void jump(x.re!.id)}><b translate={x.re.mine ? undefined : "no"}>{x.re.mine ? "You" : name}</b> <Quoted body={x.re.body} what={x.re.what ? RE[x.re.what] : ""} /></button>}
                {x.gone ? <p className="soft">Taken back</p> : x.extra ? <PlayCard x={x.extra} mine={x.mine} name={name} mini={x.mine ? mini : t.who.mini} still={still} go={go} /> : x.plan ? <PlanCard id={x.id} p={x.plan} what={x.body} me={me} mine={x.mine} by={name} people={both} all={() => pair} still={still} act={doPlan} again={() => quick.current()} /> : <>{x.pack && <Things list={x.pack} name={x.mine ? tr("You") : name} seed={x.id} />}{x.gif && <GifPic g={x.gif} still={still} />}{x.body && <Text body={x.body} go={go} art={art} names={new Map([[u, name]])} me={me} />}</>}
                {x.edited && !x.gone && !x.plan && <small className="fixed">Edited</small>}
                {!x.gone && <button type="button" className="lttap" aria-label="React, reply, copy or report" onClick={(e: { detail: number }) => { if (!e.detail) hub.current.lift(x.id); }} />}
                {!x.gone && ready && <span className="cfside"><button type="button" aria-label="React" onClick={() => hub.current.lift(x.id)}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.500 14c.8 1.300 2 2 3.500 2s2.700-.7 3.500-2M9 9.500h.01M15 9.500h.01" /></button><button type="button" aria-label="Reply" onClick={() => answer(x)}><Icon d="M10 7L4 12l6 5M4.500 12H14c3.500 0 6 2 6 6" /></button></span>}
                {(x.mark || x.theirs) && <span className={`ltmark${x.big || x.boom ? " grand" : ""}`} data-k={x.theirs ?? x.mark}>{x.theirs && <MarkPic k={x.theirs} />}{x.mark && x.mark !== x.theirs && <MarkPic k={x.mark} />}{x.mark && x.mark === x.theirs && <em>2</em>}</span>}
              </div>
              {end && <small className="lttime"><span translate="no">{clock(x.at)}</span>{x.id === lastRead && <em>Read</em>}</small>}
            </div>
          );
        })}</section>)}
        {ours.map((o) => <div key={o.nonce} className={`ltrow own2 sending${o.stuck ? " ltfail" : ""}${o.pack.length || o.gif ? (o.body || o.re ? " pics" : " pics bare") : ""}`}><div className="ltbub">{o.re && <span className="re"><b translate={o.re.mine ? undefined : "no"}>{o.re.mine ? "You" : name}</b> <Quoted body={o.re.body} what={o.re.extra ? RE.play : sortOf(o.re)} /></span>}{o.pack.length > 0 && <Going pack={o.pack} n={o.sent} />}{o.gif && <GifPic g={o.gif} still={still} />}{o.body && <p translate="no">{o.body}</p>}</div>{o.stuck ? <small className="lttime bad"><span>{o.stuck}</span><button onClick={() => { touch(o.nonce, { stuck: "" }); line2(o); }}>Try again</button><button onClick={() => setOurs((l) => l.filter((x) => x.nonce !== o.nonce))}>Drop it</button></small> : <small className="lttime">{o.pack.length > 1 && o.sent < o.pack.length ? `Sending ${o.sent + 1} of ${o.pack.length}` : "Sending"}</small>}</div>)}
        {t.writing && <Writing who={[t.who]} />}
      </div>
      {below && <button className="ltnew" onClick={() => { stuck.current = true; setBelow(false); list.current?.scrollTo({ top: list.current.scrollHeight, behavior: calm() ? "auto" : "smooth" }); }}><Icon d="M12 5v14M6 13l6 6 6-6" /><span>New message</span></button>}
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        {(line || lost) && <p className="fine" role="status">{line || "Lost the line for a moment. Trying again."}</p>}
        {!ready ? <div className="ltclosed"><p>{t.way === "wait" ? `${name} hasn't turned messages on yet.` : t.way === "barred" ? `You've blocked ${name}.` : "You two aren't friends right now, so nothing can be sent."}</p>
          {t.way === "wait" && <button type="button" className="b sec" disabled={busy} onClick={async () => { setBusy(true); const r = await onLetters({ do: "nudge", who: u }); setBusy(false); setLine(r.ok ? `${name} will know you'd like to talk.` : r.error === "already" ? "You've let them know today." : nope(r.error)); }}>Let them know</button>}
          {t.way === "shut" && <button type="button" className="b sec" onClick={() => go(`@${u}`)}>Their page</button>}</div> : <>
          {to && <div className="cfto">
            <button type="button" className="cftoo" onClick={() => void jump(to.id)}><Face u={to.mine ? me : u} face={to.mine ? undefined : t.who.face} mini={to.mine ? mini : t.who.mini} /><span><b>{to.mine ? "Adding to your own" : <>Replying to <span translate="no">{name}</span></>}</b><small translate={to.body ? "no" : undefined}>{to.body || (to.extra ? RE.play : sortOf(to))}</small></span></button>
            <button type="button" className="cfx" aria-label="Don't reply" onClick={() => setTo(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
            {answers.length > 0 && <div className="cfquick" role="group" aria-label="Quick answers">{answers.map((q, i) => <button type="button" key={q} translate={i < answers.length - lines.length ? undefined : "no"} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()} onClick={() => put(i < answers.length - lines.length ? tr(q) : q)}>{q}</button>)}</div>}
          </div>}
          {change && <div className="to"><span>Fixing your message</span><button type="button" aria-label="Leave it as it was" onClick={() => { setChange(null); setText(drafts.get(u) ?? ""); }}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
          <PackTray p={pk} more={() => (pk.pack.at(-1)?.kind === "file" ? papers : pics).current?.click()} />
          <input ref={pics} type="file" accept="image/*" multiple hidden onChange={(e: { target: HTMLInputElement }) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
          <input ref={papers} type="file" accept={FILES.join(",")} multiple hidden onChange={(e: { target: HTMLInputElement }) => { bring([...(e.target.files ?? [])]); e.target.value = ""; }} />
          {tray === "play" && <div className="bring ltadd"><button type="button" onClick={() => pics.current?.click()}><Icon d="M4 6h16v13H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.01" /><span>Photos</span></button><button type="button" onClick={() => papers.current?.click()}><Icon d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 16.500h6" /><span>Files</span></button><button type="button" onClick={() => { setTray(""); setPaper(true); }}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.500-2-.7-1.500.3-2.800 2-2.800h2.300c1.600 0 2.700-1.300 2.700-3.200 0-5-3.800-9-8.500-9zM8 10.500h.01M11.500 7.500h.01M15.500 9h.01" /><span>Background</span></button><button type="button" onClick={() => setTray("plan")}><Icon d="M4 6h16v14H4zM4 10h16M8 3.500v4M16 3.500v4M8.500 15l2.500 2.500 4.500-4.500" /><span>Plan</span></button></div>}
          {tray === "play" && <div className="ltplay">
            <button type="button" disabled={busy || t.did.includes("water")} onClick={() => void play({ k: "water" })}><img src="/icons/garden.webp" alt="" /><span>{t.did.includes("water") ? "Watered today" : "Water garden"}</span></button>
            <button type="button" disabled={busy || t.did.includes("visit")} onClick={() => void play({ k: "visit" })}><MiniPic mini={mini} kind="full" px={176} /><span>{t.did.includes("visit") ? "Out for today" : "Send Georgie"}</span></button>
            <button type="button" disabled={busy} onClick={() => setTray("gift")}><img src="/flowers/peony.webp" alt="" /><span>Give something</span></button>
            <button type="button" disabled={busy} onClick={() => setTray("dare")}><img src="/icons/arcade.webp" alt="" /><span>Dare them</span></button>
          </div>}
          <div className="line">
            <button type="button" className="plus2" aria-label="Add something" aria-expanded={Boolean(tray)} onClick={() => setTray(tray ? "" : "play")}><Icon d="M12 5v14M5 12h14" /></button>
            <textarea ref={area} rows={1} value={text} maxLength={MOST_SAID} aria-label={`Write to ${name}`} placeholder={pk.pack.length ? "Add some words" : `Write to ${name}`} enterKeyHint="send" onPaste={(e: { clipboardData: DataTransfer; preventDefault(): void }) => pasted(e, bring)} onChange={(e: { target: { value: string } }) => { setText(e.target.value); typed.current = e.target.value.trim() ? Date.now() : 0; setLine(""); }}
              onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button type="button" className="gifkey" aria-label="GIFs" onClick={() => setTray("gifs")} translate="no">GIF</button>
            <button className="go2" aria-label="Send" disabled={pk.busy || (!text.trim() && !pk.pack.length)} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
          </div></>}
      </form>
      {tray === "plan" && <PlanSheet act={doPlan} done={() => { setTray(""); stuck.current = true; quick.current(); moved(); }} close={() => setTray((w) => (w === "plan" ? "" : w))} />}
      {tray === "gifs" && <GifSheet close={() => setTray("")} send={(g) => put("", [], g)} />}
      {tray === "gift" && <GiftSheet bag={bag} left={t.gifts} name={name} busy={busy} line={line} give={(what, id) => void play({ k: "gift", what, id })} close={() => setTray("")} />}
      {tray === "dare" && <DareSheet bag={bag} name={name} busy={busy} line={line} dare={(game) => void play({ k: "dare", game })} close={() => setTray("")} play={() => go("arcade")} />}
      {lift && <Lift s={asSaid(lift.l)} el={lift.el} down={lift.down} six={fav} lines={lines} deeds={deeds(lift.l)} onMark={(k, big) => { const l = byId(lift.l.id) ?? lift.l; void react(l, l.mark === k && !big ? null : k, big); }} onMore={() => setMarking(lift.l)} onSay={ready && !lift.l.extra ? (q) => put(lines.includes(q) ? q : tr(q), [], undefined, lift.l) : undefined} onLines={() => setMineOpen(true)} close={() => setLift(null)} />}
      {marking && <MarkSheet six={fav} met={bag?.critters ?? {}} owner={stats.owner} on={byId(marking.id)?.mark ? [byId(marking.id)!.mark!] : []} pick={(k, big) => { const l = byId(marking.id) ?? marking; setMarking(null); void react(l, l.mark === k && !big ? null : k, big); }} onSix={(x) => void onPrefs({ six: x })} close={() => setMarking(null)} />}
      {mineOpen && <LinesSheet lines={lines} save={(l) => onPrefs({ lines: l })} close={() => setMineOpen(false)} />}
      {away && <Drawer title="Take it back?" close={() => setAway(null)} className="lmdrawer ltheld"><p className="soft">It goes for both of you. If it's reported in the next 30 days, Brent can still see it.</p><div className="ltdeeds"><button className="bad" onClick={async () => { const l = away; setAway(null); const r = await onLetters({ do: "back", id: l.id }); if (!r.ok) setLine(nope(r.error)); quick.current(); }}>Take it back</button></div></Drawer>}
      {paper && <PaperSheet shared={t.back} own={t.own} everybody={ready ? "Both of us" : ""} plain="Plain night" stats={stats} onTry={setTrying} hang={async (b, both) => { const r = await onLetters({ do: "hang", who: u, back: b, both }); if (!r.ok) return r.error; setT((x) => x && (both ? { ...x, back: b, own: null } : { ...x, own: b })); quick.current(); return ""; }} done={setLine} close={() => setPaper(false)} />}
      {menu && <Drawer title={name} close={() => setMenu(false)} className="lmdrawer ltheld"><div className="ltdeeds">
        <button onClick={() => { setMenu(false); go(`@${u}`); }}>Their page</button>
        <button onClick={() => { setMenu(false); setPaper(true); }}>Background</button>
        <button onClick={() => { setMenu(false); void pin.flip().then(setLine); }}>{pin.on ? "Unpin from the top" : "Pin to the top"}</button>
        <button onClick={async () => { setMenu(false); const on = !t.muted; const r = await onLetters({ do: "mute", who: u, on }); if (r.ok) { setT({ ...t, muted: on }); moved(); setLine(on ? "Muted. Your phone won't ring for this one." : "Your phone will ring for this one again."); } else setLine(nope(r.error)); }}>{t.muted ? "Unmute" : "Mute"}</button>
        <Sure ask="Clear the conversation" sure="Clear your side of it?" run={async () => { setMenu(false); const r = await onLetters({ do: "clear", who: u }); if (!r.ok) return setLine(nope(r.error)); say("Cleared. They still have theirs."); back(); return undefined; }} />
        <button className="bad" onClick={() => { setMenu(false); setTell([]); }}>Report</button>
        {!t.who.owner && t.way !== "barred" && <button className="bad" onClick={() => { setMenu(false); setBlock(true); }}>Block</button>}
      </div></Drawer>}
      {tell && <ReportSheet u={u} name={name} owner={t.who.owner} blocked={t.way === "barred"} send={(b) => onLetters({ ...b, do: "report", who: u })} all={all.slice(-30).map((l) => ({ id: l.id, name: l.mine ? tr("You") : name, gone: l.gone, words: l.body, sort: l.extra ? inBrief(l.extra, l.mine) : sortOf(l) }))} start={tell} close={() => setTell(null)} done={(b) => { setTell(null); say("Got it. Brent will look into it."); if (b) { blocked(); back(); } }} />}
      {block && <BlockSheet u={u} name={name} done={(l) => { say(l); blocked(); back(); }} close={() => setBlock(false)} />}
    </div>
    </>
  );
}
function Sure({ ask, sure, run }: { ask: string; sure: string; run(): unknown }) { const [on, setOn] = useState(false); return <button className={on ? "bad" : ""} onClick={() => (on ? void run() : setOn(true))}>{on ? sure : ask}</button>; }

const things: Record<Gift, (id: string) => { pic: "bloom" | "fruit" | "plant"; name: string }> = { seed: (id) => ({ pic: "plant", name: tr("{0} seed").replace("{0}", () => tr(flower(id)?.name ?? "")) }), fruit: (id) => ({ pic: "fruit", name: tr(flower(id)?.fruit?.name ?? "") }), flower: (id) => ({ pic: "bloom", name: tr(flower(id)?.name ?? "") }) };
/** What one of the game buttons did, as something to look at. */
function PlayCard({ x, mine, name, mini, still, go }: { x: Exclude<Extra, { k: "back" | "moved" }>; mine: boolean; name: string; mini: Mini; still: boolean; go(p: string): void }) {
  if (x.k === "water") return <div className="ltcard water"><span className="ltart" aria-hidden="true">{!still && Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}<img src="/icons/garden.webp" alt="" /></span><div><b>{mine ? `You watered ${name}'s garden` : `${name} watered your garden`}</b><small>Everything's good for another day.</small>{!mine && <button className="b sec" onClick={() => go("garden")}>Open my garden</button>}</div></div>;
  if (x.k === "visit") return <div className="ltcard visit"><span className="ltart" aria-hidden="true"><MiniPic mini={mini} kind="stand" px={240} /></span><div><b>{mine ? `Your Georgie's gone over to ${name}'s` : `${name}'s Georgie has come to see yours`}</b><small>He's there till midnight.</small><button className="b sec" onClick={() => go(mine ? "folks" : "play")}>{mine ? "See your friends" : "Open my playground"}</button></div></div>;
  if (x.k === "gift") {
    const g = things[x.what](x.id);
    return <div className="ltcard gift" style={{ "--tint": flower(x.id)?.tint ?? "#ffc860" } as CSSProperties}><span className="ltart" aria-hidden="true"><Bloom id={x.id} kind={g.pic} /></span><div><b><span translate="no">{g.name}</span></b><small>{x.what === "seed" ? (mine ? "One seed, out of your pocket" : "A seed for your garden") : x.what === "fruit" ? (mine ? "Out of your basket" : "It's in your basket. Georgie would like it.") : mine ? "Cut from your garden" : "It's with your cut flowers"}</small>{!mine && <button className="b sec" onClick={() => go("garden")}>Open my garden</button>}</div></div>;
  }
  const game = GAMES[x.game];
  return <div className={`ltcard dare${x.won ? " ltwon" : ""}`}><span className="ltart" aria-hidden="true"><img src={`/arcade/${x.game}.webp`} alt="" /></span><div><b>{game}</b><strong translate="no">{x.won ? `${x.won} : ${x.score}` : x.score}</strong><small>{x.won ? (mine ? `${name} beat you. Your move.` : `You beat ${name}`) : mine ? `Waiting for ${name} to beat it` : "Beat it within a week"}</small>{((!mine && !x.won) || (mine && x.won)) && <button className="b pri" onClick={() => go("arcade")}>Play</button>}</div></div>;
}
function GiftSheet({ bag, left, name, busy, line, give, close }: { bag: Bag | undefined; left: number; name: string; busy: boolean; line: string; give(what: Gift, id: string): void; close(): void }) {
  const g = bag?.garden;
  const rows: [Gift, string, Record<string, number>][] = g ? [["flower", "Cut flowers", g.cut], ["fruit", "Fruit", g.fruit], ["seed", "Seeds", g.seeds]] : [];
  const has = rows.map(([what, title, r]) => ({ what, title, list: GROWS.filter((f) => r[f.id] && (what === "flower" || mayGive(what, f.id))).map((f) => ({ id: f.id, n: r[f.id], tint: f.tint })) })).filter((r) => r.list.length);
  const [on, setOn] = useState<{ what: Gift; id: string } | null>(null);
  return (
    <Drawer title={`Something for ${name}`} close={close} className="lmdrawer ltgive">
      {!has.length ? <p className="soft">Your pockets are empty, partner. Cut a flower in your garden, or pick up a seed in the Store, and it'll be here.</p> : <div className="ltpick">{has.map((r) => <section key={r.what}><h3>{r.title}</h3><ul>{r.list.map((f) => <li key={f.id}><button aria-pressed={on?.what === r.what && on.id === f.id} disabled={busy || left < 1} style={{ "--tint": f.tint } as CSSProperties} onClick={() => setOn({ what: r.what, id: f.id })}><Bloom id={f.id} kind={things[r.what](f.id).pic} /><small translate="no">{things[r.what](f.id).name}</small><em translate="no">{f.n}</em></button></li>)}</ul></section>)}</div>}
      {line && <p className="lmline" role="status">{line}</p>}
      {has.length > 0 && <><button className="b pri wide-b" disabled={!on || busy || left < 1} onClick={() => on && give(on.what, on.id)}>{on ? `Give the ${things[on.what](on.id).name}` : "Pick something"}</button><p className="fine">{left < 1 ? "That's all the gifts for today, partner. More tomorrow." : left === GIFTS_A_DAY ? `Up to ${GIFTS_A_DAY} gifts a day.` : left === 1 ? "1 more gift today." : `${left} more gifts today.`}</p></>}
    </Drawer>
  );
}
function DareSheet({ bag, name, busy, line, dare, close, play }: { bag: Bag | undefined; name: string; busy: boolean; line: string; dare(g: keyof typeof GAMES): void; close(): void; play(): void }) {
  return (
    <Drawer title={`Dare ${name}`} close={close} className="lmdrawer ltdares">
      <p className="soft">They get a week to beat your best score.</p>
      <ul>{(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((k) => { const best = bag?.[k] ?? 0; return <li key={k}><img src={`/arcade/${k}.webp`} alt="" /><span><b>{GAMES[k]}</b><small>{best ? `Your best is ${best}` : "You haven't played this one"}</small></span>{best ? <button className="b pri" disabled={busy} onClick={() => dare(k)}>Dare them</button> : <button className="b sec" onClick={play}>Play</button>}</li>; })}</ul>
      {line && <p className="lmline" role="status">{line}</p>}
    </Drawer>
  );
}
