import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Bag } from "../lib/home/bag";
import { MOST_SAID, readFire } from "../lib/home/fire";
import { flower, GROWS, mayGive } from "../lib/home/garden";
import { markAt, readSix, START_SIX, type Mark } from "../lib/home/marks";
import { GIFTS_A_DAY, WHYS, type Box as Letterbox, type Chat, type Extra, type Gift, type Letter, type Thread, type Why } from "../lib/home/notes";
import type { Mini } from "../lib/home/shape";
import { getBox, getLetters, onFriends, onLetters } from "./api";
import { ago, Face, Icon, MiniPic, plate } from "./bits";
import { Writing } from "./Catch";
import type { Art } from "./Doors";
import { Drop, monthName } from "./fields";
import { Bloom } from "./Garden";
import { BlockSheet, freshFriends } from "./Lanterns";
import { tr } from "./lang";
import { dye } from "./Looks";
import { burst, calm, Drawer, MarkPic } from "./Marks";
import { buzz, note } from "./sound";
import { clock, Text } from "./Talk";
import { takeTo } from "./writeto";

/** Private messages between friends. */
type Say = (line: string) => void;
const GAMES = { hop: "Moon Hop", run: "Moon Run", trail: "Star Trail" } as const;
const NOPE: Record<string, string> = { "slow down": "Easy, partner. Give it a few seconds.", text: "Keep it to words, partner. Only TikTok, YouTube and Spotify links work here.", wait: "They haven't turned messages on yet.", shut: "You two aren't friends right now, so nothing can be sent.", barred: "You've blocked them.", off: "You've switched messages off." };
const nope = (e?: string) => NOPE[e ?? ""] ?? "That didn't go through. Try again in a moment.";
/** What a game card says in one line, for the list. */
function inBrief(x: Extra, mine: boolean): string {
  if (x.k === "water") return mine ? "You watered their garden" : "Watered your garden";
  if (x.k === "visit") return mine ? "Your Georgie went over" : "Their Georgie came over";
  if (x.k === "gift") return mine ? "You sent a gift" : "Sent you a gift";
  return x.won ? "The score's been beaten" : mine ? "You sent a dare" : "Dared you to beat a score";
}

export function Letters({ mini, me, bubble, bag, six, still, art, off, say, go, refill, turnOn, blocked }: { mini: Mini; me: string; bubble: string; bag: Bag | undefined; six: Mark[]; still: boolean; art: Art; /** They've switched it off in Settings. */ off: boolean; say: Say; go(p: string): void; /** Something's left their pockets. */ refill(): void; turnOn(): void; blocked(): void }) {
  const [box, setBox] = useState<Letterbox | null | undefined>(undefined);
  const [who, setWho] = useState(() => { return takeTo(); });
  const load = useCallback(async () => { const b = await getBox(); setBox((was) => b ?? was ?? null); }, []);
  useEffect(() => {
    if (who) return;
    let t: ReturnType<typeof setTimeout> | undefined, stop = false;
    const go2 = async () => { clearTimeout(t); if (!document.hidden) await load(); if (!stop) t = setTimeout(go2, 9000); };
    void go2();
    const wake = () => { if (!document.hidden) void go2(); };
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", wake); };
  }, [load, who, off]);
  // Knowing whether they're let in comes before anything else, even straight to one conversation.
  useEffect(() => { if (box === undefined) void load(); }, [box, load]);
  if (box === undefined) return <div className="lt"><p className="soft ltwait" role="status">Fetching the mail.</p></div>;
  if (!box) return <div className="lt"><div className="ltwait"><p>Couldn't fetch your messages. Try again in a moment.</p><button className="b sec" onClick={() => void load()}>Try again</button></div></div>;
  if (box.gate === "new") return <AgeGate done={load} />;
  if (box.gate === "no") return <Shut title="Messages are for 18 and up" text="So they're not open to you. Everything else on the site is still yours." foot="Think that's a mistake? Tell Brent in Help and he can sort it out." act="Open Help" run={() => go("help")} />;
  if (off) return <Shut title="Messages are off" text="You switched them off. Nobody can write to you, and you can't write to them, till they're back on." act="Turn messages on" run={turnOn} />;
  if (who) return <Talk key={who} u={who} mini={mini} me={me} bubble={bubble} bag={bag} six={six} still={still} art={art} say={say} go={go} refill={refill} blocked={blocked} back={() => { setWho(""); void load(); }} />;
  return <Chats all={box.chats} open={setWho} go={go} />;
}
const Shut = ({ title, text, foot, act, run }: { title: string; text: string; foot?: string; act: string; run(): void }) => <div className="lt"><div className="ltgate"><img src="/icons/letters.webp" alt="" className="ltbig dim" /><h2>{title}</h2><p>{text}</p>{foot && <p className="soft">{foot}</p>}<button className="b pri" onClick={run}>{act}</button></div></div>;

/** Asked once. It doesn't say what the right answer is till they've given one. */
function AgeGate({ done }: { done(): Promise<void> }) {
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

const when = (iso: string) => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? clock(iso) : ago(iso); };
function Chats({ all, open, go }: { all: Chat[]; open(u: string): void; go(p: string): void }) {
  const said = all.filter((c) => c.last);
  const quiet = all.filter((c) => !c.last && c.way === "ready");
  const waits = all.filter((c) => !c.last && c.way === "wait");
  if (!all.length) return <Shut title="No friends to write to yet" text="Messages are between friends. Add somebody from Folks, and once they've said yes you can write to each other here." act="Open Folks" run={() => go("folks")} />;
  return (
    <div className="lt"><div className="ltlist">
      {quiet.length > 0 && <section><h3>{said.length ? "Say hello" : "Who's first?"}</h3><ul className="ltrail">{quiet.map((c) => <li key={c.u}><button onClick={() => open(c.u)}><span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /></span><small translate="no">{c.name}</small></button></li>)}</ul></section>}
      {said.length > 0 && <ul className="ltchats">{said.map((c) => (
        <li key={c.u}><button className={c.fresh ? "new" : ""} onClick={() => open(c.u)}>
          <span className={`ltface${c.on ? " on" : ""}`}><Face u={c.u} face={c.face} mini={c.mini} /></span>
          <span className="ltmid"><b className={plate(c.ink, c.mini)} translate="no">{c.name}</b><small>{c.way === "barred" ? "You've blocked them" : c.last!.gone ? "Taken back" : c.last!.extra ? inBrief(c.last!.extra, c.last!.mine) : <>{c.last!.mine && <em>You: </em>}<span translate="no">{c.last!.body}</span></>}</small></span>
          <span className="ltend"><time>{when(c.last!.at)}</time>{c.fresh > 0 ? <i>{c.fresh > 99 ? "99+" : c.fresh}</i> : c.muted ? <Icon d="M5 9.500v5h3l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5" /> : null}</span>
        </button></li>))}</ul>}
      {waits.length > 0 && <section><h3>Haven't turned messages on yet</h3><ul className="ltchats faint">{waits.map((c) => <li key={c.u}><button onClick={() => open(c.u)}><span className="ltface"><Face u={c.u} face={c.face} mini={c.mini} /></span><span className="ltmid"><b translate="no">{c.name}</b><small>Tap to let them know you'd like to talk</small></span></button></li>)}</ul></section>}
    </div></div>
  );
}

// ---- one conversation ----
type Ours = { nonce: string; body: string; at: string; stuck: string; id?: number };
const dayOf = (iso: string) => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); if (n < 2) { const w = new Intl.RelativeTimeFormat(document.documentElement.lang || "en", { numeric: "auto" }).format(-n, "day"); return w.charAt(0).toUpperCase() + w.slice(1); } return new Date(iso).toLocaleDateString(document.documentElement.lang || [], { weekday: "long", month: "long", day: "numeric" }); };
const drafts = new Map<string, string>();
function Talk({ u, mini, me, bubble, bag, six, still, art, say, go, refill, blocked, back }: { u: string; mini: Mini; me: string; bubble: string; bag: Bag | undefined; six: Mark[]; still: boolean; art: Art; say: Say; go(p: string): void; refill(): void; blocked(): void; back(): void }) {
  const [t, setT] = useState<Thread | null | undefined>(undefined);
  const [all, setAll] = useState<Letter[]>([]);
  const [more, setMore] = useState(false);
  const [ours, setOurs] = useState<Ours[]>([]);
  const [text, setText] = useState(() => drafts.get(u) ?? "");
  const [line, setLine] = useState("");
  const [lost, setLost] = useState(false);
  const [tray, setTray] = useState<"" | "play" | "gift" | "dare">("");
  const [held, setHeld] = useState<Letter | null>(null);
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
  useEffect(() => { drafts.set(u, text); }, [u, text]);
  const merge = useCallback((next: Letter[]) => {
    for (const l of next) {
      const had = seen.current.get(l.id);
      if (had && l.theirs && l.theirs !== had.theirs) { buzz(12); const k = l.theirs; requestAnimationFrame(() => requestAnimationFrame(() => burst(k, document.querySelector(`#l${l.id} .ltmark`), 7))); }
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
        const fresh = !first && r.letters.some((l) => !l.mine && !seen.current.has(l.id));
        rev.current = Math.max(rev.current, r.rev);
        setT(r); if (first) setMore(r.more);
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
  useEffect(() => { const ids = new Set(all.map((l) => l.id)); setOurs((o) => { const n = o.filter((x) => !x.id || !ids.has(x.id)); return n.length === o.length ? o : n; }); }, [all, ours]);
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [all, ours, t?.writing, tray, line]);
  useEffect(() => { const b = area.current; if (!b) return; b.style.height = "auto"; if (text) b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text, t]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit); v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);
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
  const post = async (o: Ours) => { const r = await onLetters({ do: "say", who: u, text: o.body, nonce: o.nonce }); if (!r.ok) return touch(o.nonce, { stuck: nope(r.error) }); touch(o.nonce, { id: Number(r.id), stuck: "" }); quick.current(); return undefined; };
  const line2 = (o: Ours) => { queue.current = queue.current.then(() => post(o), () => post(o)); };
  const send = () => {
    const body = text.trim();
    if (!body) return;
    if (!readFire(body)) return setLine(NOPE.text);
    const o: Ours = { nonce: crypto.randomUUID(), body: readFire(body), at: new Date().toISOString(), stuck: "" };
    stuck.current = true; typed.current = 0; setText(""); setLine(""); setOurs((l) => [...l, o]); line2(o);
    return undefined;
  };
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
  const react = async (l: Letter, k: Mark | null) => { const next = { ...l, mark: k ?? undefined }; seen.current.set(l.id, next); setAll([...seen.current.values()].sort((a, b) => a.id - b.id)); if (k) { buzz(8); requestAnimationFrame(() => requestAnimationFrame(() => burst(k, document.querySelector(`#l${l.id} .ltmark`), 7))); } const r = await onLetters({ do: "mark", id: l.id, mark: k }); if (!r.ok) setLine(nope(r.error)); quick.current(); };

  // Hold for everything that can be done with one; two taps for the first reaction.
  const press = useRef<{ id: number; x: number; y: number; t: number; far: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);
  const tap = useRef({ id: 0, t: 0 });
  const fav = (six.length ? readSix(six) : START_SIX);
  const six6 = (fav.length ? fav : START_SIX).filter((k) => markAt(k) && !k.startsWith("c:")).slice(0, 6);
  const at = (e: { target: EventTarget }) => { const x = (e.target as Element).closest<HTMLElement>("[data-l]"); return x ? seen.current.get(Number(x.dataset.l)) : undefined; };
  const days = useMemo(() => { const out: { d: string; list: Letter[] }[] = []; for (const l of all) { const d = dayOf(l.at); if (out.at(-1)?.d === d) out.at(-1)!.list.push(l); else out.push({ d, list: [l] }); } return out; }, [all]);
  const lastRead = t?.read ? all.filter((l) => l.mine && l.id <= t.read && !l.gone).at(-1)?.id : 0;
  if (t === undefined) return <div className="lt"><p className="soft ltwait" role="status">Opening the envelope.</p></div>;
  if (!t) return <div className="lt"><div className="ltwait"><p>That conversation couldn't be opened.</p><button className="b sec" onClick={back}>Back to messages</button></div></div>;
  const ready = t.way === "ready";
  return (
    <div className="lt lttalk" style={dye(bubble)}>
      <header className="ltbar">
        <button className="ltback" aria-label="Back to messages" onClick={back}><Icon d="M14 6l-6 6 6 6" /></button>
        <button className="ltwho" onClick={() => setMenu(true)}><span className={`ltface${t.who.on ? " on" : ""}`}><Face u={u} face={t.who.face} mini={t.who.mini} /></span><span><b translate="no">{name}</b><small>{t.who.on ? "Here now" : t.muted ? "Muted" : "Just the two of you"}</small></span></button>
        <button className="round" aria-label="More" onClick={() => setMenu(true)}><Icon d="M5 12h.01M12 12h.01M19 12h.01" /></button>
      </header>
      <div className="ltsaid" ref={list} role="log" aria-live="polite" aria-label={`Messages with ${name}`} tabIndex={0}
        onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (stuck.current) setBelow(false); }}
        onPointerDown={(e: { target: EventTarget; clientX: number; clientY: number }) => { const l = at(e); if (!l || l.gone || (e.target as Element).closest("a,button:not(.lttap)")) return; clearTimeout(press.current?.timer); const p = { id: l.id, x: e.clientX, y: e.clientY, t: performance.now(), far: false, timer: setTimeout(() => { if (!p.far) buzz(14); }, 380) }; press.current = p; }}
        onPointerMove={(e: { clientX: number; clientY: number }) => { const p = press.current; if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) { p.far = true; clearTimeout(p.timer); } }}
        onPointerCancel={() => { clearTimeout(press.current?.timer); press.current = null; }}
        onPointerUp={() => {
          const p = press.current; press.current = null;
          if (!p) return;
          clearTimeout(p.timer);
          const l = seen.current.get(p.id);
          if (p.far || !l) return;
          // It opens once the finger's off, so nothing that turns up under it gets pressed.
          if (performance.now() - p.t > 380) { setTimeout(() => setHeld(l), 40); return; }
          if (ready && tap.current.id === l.id && performance.now() - tap.current.t < 300) { tap.current = { id: 0, t: 0 }; void react(l, l.mark === six6[0] ? null : six6[0]); } else tap.current = { id: l.id, t: performance.now() };
        }}
        onContextMenu={(e: { target: EventTarget; preventDefault(): void }) => { const l = at(e); if (!l || (e.target as Element).closest("a")) return; e.preventDefault(); if (!l.gone && matchMedia("(pointer:fine)").matches) setHeld(l); }}>
        {more ? <button className="b sec ltmore" onClick={() => void older()}>Earlier</button> : <div className="ltstart"><span aria-hidden="true"><MiniPic mini={t.who.mini} kind="stand" px={220} /><MiniPic mini={mini} kind="stand" px={220} /></span><p>{`This is just you and ${name}.`}</p><small>Never send money, passwords or where you live. Hold a message to react to it or report it.</small></div>}
        {days.map(({ d, list: l }) => <section key={d}><h3 className="day" translate="no">{d}</h3>{l.map((x, i) => {
          const run = i > 0 && l[i - 1].mine === x.mine && !l[i - 1].extra && !x.extra && Date.parse(x.at) - Date.parse(l[i - 1].at) < 300_000;
          const end = !(l[i + 1] && l[i + 1].mine === x.mine && !l[i + 1].extra && Date.parse(l[i + 1].at) - Date.parse(x.at) < 300_000);
          return (
            <div key={x.id} id={`l${x.id}`} data-l={x.gone ? undefined : x.id} className={`ltrow${x.mine ? " own2" : ""}${run ? " run" : ""}${x.extra && !x.gone ? " card" : ""}`}>
              <div className="ltbub">
                {x.gone ? <p className="soft">Taken back</p> : x.extra ? <PlayCard x={x.extra} mine={x.mine} name={name} mini={x.mine ? mini : t.who.mini} still={still} go={go} /> : <Text body={x.body} go={go} art={art} names={new Map([[u, name]])} me={me} />}
                {!x.gone && <button type="button" className="lttap" aria-label="React, copy or report" onClick={(e: { detail: number }) => { if (!e.detail) setHeld(x); }} />}
                {(x.mark || x.theirs) && <span className="ltmark">{x.theirs && <MarkPic k={x.theirs} />}{x.mark && x.mark !== x.theirs && <MarkPic k={x.mark} />}{x.mark && x.mark === x.theirs && <em>2</em>}</span>}
              </div>
              {end && <small className="lttime"><span translate="no">{clock(x.at)}</span>{x.id === lastRead && <em>Read</em>}</small>}
            </div>
          );
        })}</section>)}
        {ours.map((o) => <div key={o.nonce} className={`ltrow own2 sending${o.stuck ? " ltfail" : ""}`}><div className="ltbub"><p translate="no">{o.body}</p></div>{o.stuck ? <small className="lttime bad"><span>{o.stuck}</span><button onClick={() => { touch(o.nonce, { stuck: "" }); line2(o); }}>Try again</button><button onClick={() => setOurs((l) => l.filter((x) => x.nonce !== o.nonce))}>Drop it</button></small> : <small className="lttime">Sending</small>}</div>)}
        {t.writing && <Writing who={[t.who]} />}
      </div>
      {below && <button className="ltnew" onClick={() => { stuck.current = true; setBelow(false); list.current?.scrollTo({ top: list.current.scrollHeight, behavior: calm() ? "auto" : "smooth" }); }}><Icon d="M12 5v14M6 13l6 6 6-6" /><span>New message</span></button>}
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        {(line || lost) && <p className="fine" role="status">{line || "Lost the line for a moment. Trying again."}</p>}
        {!ready ? <div className="ltclosed"><p>{t.way === "wait" ? `${name} hasn't turned messages on yet.` : t.way === "barred" ? `You've blocked ${name}.` : "You two aren't friends right now, so nothing can be sent."}</p>
          {t.way === "wait" && <button type="button" className="b sec" disabled={busy} onClick={async () => { setBusy(true); const r = await onLetters({ do: "nudge", who: u }); setBusy(false); setLine(r.ok ? `${name} will know you'd like to talk.` : r.error === "already" ? "You've let them know today." : nope(r.error)); }}>Let them know</button>}
          {t.way === "shut" && <button type="button" className="b sec" onClick={() => go(`@${u}`)}>Their page</button>}</div> : <>
          {tray === "play" && <div className="ltplay">
            <button type="button" disabled={busy || t.did.includes("water")} onClick={() => void play({ k: "water" })}><img src="/icons/garden.webp" alt="" /><span>{t.did.includes("water") ? "Watered today" : "Water garden"}</span></button>
            <button type="button" disabled={busy || t.did.includes("visit")} onClick={() => void play({ k: "visit" })}><MiniPic mini={mini} kind="full" px={176} /><span>{t.did.includes("visit") ? "Out for today" : "Send Georgie"}</span></button>
            <button type="button" disabled={busy} onClick={() => setTray("gift")}><img src="/flowers/peony.webp" alt="" /><span>Give something</span></button>
            <button type="button" disabled={busy} onClick={() => setTray("dare")}><img src="/icons/arcade.webp" alt="" /><span>Dare them</span></button>
          </div>}
          <div className="line">
            <button type="button" className="plus2" aria-label="Game buttons" aria-expanded={Boolean(tray)} onClick={() => setTray(tray ? "" : "play")}><Icon d="M12 5v14M5 12h14" /></button>
            <textarea ref={area} rows={1} value={text} maxLength={MOST_SAID} aria-label={`Write to ${name}`} placeholder={`Write to ${name}`} enterKeyHint="send" onChange={(e: { target: { value: string } }) => { setText(e.target.value); typed.current = e.target.value.trim() ? Date.now() : 0; setLine(""); }}
              onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button className="go2" aria-label="Send" disabled={!text.trim()} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
          </div></>}
      </form>
      {tray === "gift" && <GiftSheet bag={bag} left={t.gifts} name={name} busy={busy} line={line} give={(what, id) => void play({ k: "gift", what, id })} close={() => setTray("")} />}
      {tray === "dare" && <DareSheet bag={bag} name={name} busy={busy} line={line} dare={(game) => void play({ k: "dare", game })} close={() => setTray("")} play={() => go("arcade")} />}
      {held && <Drawer title={held.extra ? "This one" : "This message"} close={() => setHeld(null)} className="lmdrawer ltheld">
        {held.body && <p className="ltquote" translate="no">{held.body}</p>}
        {ready && <div className="ltsix" role="group" aria-label="React">{six6.map((k) => <button key={k} aria-label={markAt(k)!.name} aria-pressed={held.mark === k} onClick={() => { const l = held; setHeld(null); void react(l, l.mark === k ? null : k); }}><MarkPic k={k} /></button>)}</div>}
        <div className="ltdeeds">
          {held.body && <button onClick={() => { void navigator.clipboard?.writeText(held.body); setHeld(null); setLine("Copied."); }}>Copy</button>}
          {held.mine ? <button className="bad" onClick={async () => { const l = held; setHeld(null); const r = await onLetters({ do: "back", id: l.id }); if (!r.ok) setLine(nope(r.error)); quick.current(); }}>Take it back</button> : <button className="bad" onClick={() => { setTell([held.id]); setHeld(null); }}>Report</button>}
        </div>
        {held.mine && <p className="fine">It goes for both of you. If it's reported in the next 30 days, Brent can still see it.</p>}
      </Drawer>}
      {menu && <Drawer title={name} close={() => setMenu(false)} className="lmdrawer ltheld"><div className="ltdeeds">
        <button onClick={() => { setMenu(false); go(`@${u}`); }}>Their page</button>
        <button onClick={async () => { setMenu(false); const on = !t.muted; const r = await onLetters({ do: "mute", who: u, on }); if (r.ok) { setT({ ...t, muted: on }); setLine(on ? "Muted. Your phone won't ring for this one." : "Your phone will ring for this one again."); } else setLine(nope(r.error)); }}>{t.muted ? "Unmute" : "Mute"}</button>
        <Sure ask="Clear the conversation" sure="Clear your side of it?" run={async () => { setMenu(false); const r = await onLetters({ do: "clear", who: u }); if (!r.ok) return setLine(nope(r.error)); say("Cleared. They still have theirs."); back(); return undefined; }} />
        <button className="bad" onClick={() => { setMenu(false); setTell([]); }}>Report</button>
        {!t.who.owner && t.way !== "barred" && <button className="bad" onClick={() => { setMenu(false); setBlock(true); }}>Block</button>}
      </div></Drawer>}
      {tell && <ReportSheet u={u} name={name} owner={t.who.owner} blocked={t.way === "barred"} all={all} start={tell} close={() => setTell(null)} done={(b) => { setTell(null); say("Got it. Brent will look into it."); if (b) { blocked(); back(); } }} />}
      {block && <BlockSheet u={u} name={name} done={(l) => { say(l); blocked(); back(); }} close={() => setBlock(false)} />}
    </div>
  );
}
function Sure({ ask, sure, run }: { ask: string; sure: string; run(): unknown }) { const [on, setOn] = useState(false); return <button className={on ? "bad" : ""} onClick={() => (on ? void run() : setOn(true))}>{on ? sure : ask}</button>; }

const things: Record<Gift, (id: string) => { pic: "bloom" | "fruit" | "plant"; name: string }> = { seed: (id) => ({ pic: "plant", name: tr("{0} seed").replace("{0}", () => tr(flower(id)?.name ?? "")) }), fruit: (id) => ({ pic: "fruit", name: tr(flower(id)?.fruit?.name ?? "") }), flower: (id) => ({ pic: "bloom", name: tr(flower(id)?.name ?? "") }) };
/** What one of the game buttons did, as something to look at. */
function PlayCard({ x, mine, name, mini, still, go }: { x: Extra; mine: boolean; name: string; mini: Mini; still: boolean; go(p: string): void }) {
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
/** Telling Brent. They pick what he sees. */
function ReportSheet({ u, name, owner, blocked, all, start, close, done }: { u: string; name: string; owner: boolean; blocked: boolean; all: Letter[]; start: number[]; close(): void; done(blocked: boolean): void }) {
  const [why, setWhy] = useState<Why | "">("");
  const [ids, setIds] = useState<number[]>(start);
  const [words, setWords] = useState("");
  const [bar, setBar] = useState(true);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const shown = all.slice(-30);
  return (
    <Drawer title={`Report ${name}`} close={close} className="lmdrawer lttell">
      <div className="ltwhys" role="radiogroup" aria-label="What's wrong?">{(Object.keys(WHYS) as Why[]).map((k) => <button key={k} role="radio" aria-checked={why === k} onClick={() => setWhy(k)}>{WHYS[k]}</button>)}</div>
      <h3>Which messages should Brent see?</h3>
      <p className="fine">He only sees the ones you tick, and nobody tells them you reported it. If somebody's in danger, call your local emergency number first.</p>
      <ul className="lttick">{shown.map((l) => <li key={l.id}><label><input type="checkbox" checked={ids.includes(l.id)} onChange={(e: { target: { checked: boolean } }) => setIds((x) => (e.target.checked ? [...x, l.id] : x.filter((i) => i !== l.id)))} /><span><b translate="no">{l.mine ? tr("You") : name}</b> {l.gone ? "Taken back" : l.extra ? inBrief(l.extra, l.mine) : <span translate="no">{l.body}</span>}</span></label></li>)}</ul>
      <label className="ltwords"><span>Anything else he should know</span><textarea rows={2} maxLength={500} value={words} onChange={(e: { target: { value: string } }) => setWords(e.target.value)} /></label>
      {!owner && !blocked && <label className="ltalso"><input type="checkbox" checked={bar} onChange={(e: { target: { checked: boolean } }) => setBar(e.target.checked)} /><span>Block them too</span></label>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      <button className="b pri wide-b" disabled={!why || busy} onClick={async () => { setBusy(true); const r = await onLetters({ do: "report", who: u, why, note: words, ids }); if (!r.ok) { setBusy(false); return setBad(r.error === "slow down" ? "That's a lot of reports for one day. Tell Brent in Help instead." : nope(r.error)); } const b = !owner && !blocked && bar; if (b) { await onFriends({ do: "block", who: u }); void freshFriends(); } setBusy(false); done(b); return undefined; }}>Send it to Brent</button>
    </Drawer>
  );
}
