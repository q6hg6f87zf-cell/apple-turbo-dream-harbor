import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Someone } from "../lib/home/fire";
import { AHEAD, LASTS, MOST_WHAT, said, stageOf, type Ahead, type Answer, type Bell, type NextPlan, type Plan } from "../lib/home/plans";
import { useAlerts } from "./Alerts";
import type { Reply } from "./api";
import { BLANK, Face, Icon, MiniPic } from "./bits";
import { toCalendar } from "./ics";
import { tr } from "./lang";
import { burst, calm, Drawer, hurrah } from "./Marks";
import { phaseOn, shadowOf, skyAt } from "./plansky";
import { buzz, note } from "./sound";

/**
 * Making a plan in a group or a private chat. The card's a small place: the sky's the one there'll be when it starts, with the moon as it'll
 * be that night, and everybody who's coming has their Georgie stood on the hill. Times are always the reader's own.
 */
const lang = () => document.documentElement.lang || "en";
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** How many midnights there are between now and then. */
const nights = (ms: number, now: number) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
const time = (ms: number) => new Date(ms).toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" });
const inDays = (n: number) => up(new Intl.RelativeTimeFormat(lang(), { numeric: "auto" }).format(n, "day"));
/** "Today, 8:00 PM", or "Sat, Jan 3, 8:00 PM". */
export function dated(at: string, now = Date.now()) {
  const ms = Date.parse(at), n = nights(ms, now);
  return `${Math.abs(n) < 2 ? inDays(n) : new Date(ms).toLocaleDateString(lang(), { weekday: "short", month: "short", day: "numeric", ...(new Date(ms).getFullYear() !== new Date(now).getFullYear() && Math.abs(n) > 200 && { year: "numeric" }) })}, ${time(ms)}`;
}
const unit = (n: number, u: string) => new Intl.NumberFormat(lang(), { style: "unit", unit: u, unitDisplay: "narrow" }).format(n);
/** What's left: in days, then in hours and minutes, and then every second of the last hour. */
function left(at: string, now: number) {
  const ms = Math.max(0, Date.parse(at) - now);
  if (ms <= HOUR) { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
  const m = Math.ceil(ms / MIN);
  return `${unit(Math.floor(m / 60), "hour")} ${unit(m % 60, "minute")}`;
}
/** The time now, looked at as often as this plan needs: every second once it's close, and hardly at all when it isn't. */
function useTime(p: Pick<Plan, "at" | "off">) {
  const [now, setNow] = useState(() => Date.now());
  const { at, off } = p;
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const beat = () => {
      clearTimeout(t);
      const n = Date.now(), to = Date.parse(at) - n;
      setNow(n);
      if (off || to < -LASTS || document.hidden) return;
      t = setTimeout(beat, to > HOUR ? Math.min(20_000, to - HOUR + 30) : to > 0 ? (to % 1000 || 1000) + 15 : 30_000);
    };
    beat();
    document.addEventListener("visibilitychange", beat);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", beat); };
  }, [at, off]);
  return now;
}

/** It never stops right in the middle, because that's where the words end. */
const aside = (x: number) => (x < 0.5 ? x * 0.8 : 0.2 + x * 0.8);
/** The moon with a bit of it in the dark, or the sun. */
function Light({ at }: { at: number }) {
  const sky = skyAt(new Date(at).getHours() + new Date(at).getMinutes() / 60);
  // It doesn't change enough to see in an hour, and the day's what matters.
  const dark = useMemo(() => shadowOf(phaseOn(Math.round(at / HOUR) * HOUR)), [at]);
  return <i className={`mp-light${sky.sun ? " mp-sun" : ""}`} style={{ left: `${10 + aside(sky.x) * 80}%`, top: `${60 - sky.y * 42}%` }}>{!sky.sun && <><img src="/icons/moon2.webp" alt="" draggable={false} /><svg viewBox="0 0 100 100" aria-hidden="true"><path d={dark} /></svg></>}</i>;
}
/** A pine, its foot at x, y and h tall. */
const pine = (x: number, y: number, h: number) => { const w = h * 0.25, t = (k: number, a: number, b: number) => `M${x - w * k} ${y - h * a}Q${x - w * k * 0.3} ${y - h * (a + 0.02)} ${x} ${y - h * b}Q${x + w * k * 0.3} ${y - h * (a + 0.02)} ${x + w * k} ${y - h * a}Q${x} ${y - h * (a - 0.06)} ${x - w * k} ${y - h * a}Z`; return `M${x - h * 0.02} ${y}v${-h * 0.14}h${h * 0.04}v${h * 0.14}Z${t(1, 0.1, 0.56)}${t(0.76, 0.34, 0.78)}${t(0.5, 0.58, 1)}`; };
const FAR_PINES = [[92, 139, 22], [104, 138, 28], [115, 138, 20], [133, 141, 25], [246, 143, 24], [258, 141, 31], [270, 138, 22], [289, 132, 27], [301, 130, 20], [158, 145, 17], [226, 146, 18]].map(([x, y, h]) => pine(x, y, h)).join("");
const NEAR_PINES = [[14, 176, 92], [40, 180, 66], [-8, 182, 74], [64, 178, 38], [366, 176, 98], [341, 179, 62], [389, 182, 78], [317, 177, 36]].map(([x, y, h]) => pine(x, y, h)).join("");
/** Where each lantern hangs, along the string between the two biggest trees. */
const HUNG = Array.from({ length: 9 }, (_, i): [number, number] => { const t = (i + 0.5) / 9; return [22 + t * 338, 92 + 4 * t * (1 - t) * 26]; });
/** The sky there'll be when it starts, and the clearing they're all going to stand in. There's a lantern lit for everybody who's in. */
function Place({ at, lit = 0, children, className = "" }: { at: number; lit?: number; children?: ReactNode; className?: string }) {
  const d = new Date(at), s = skyAt(d.getHours() + d.getMinutes() / 60);
  return (
    <div className={`mp-place ${className}`} data-side={s.x < 0.5 ? "left" : "right"} style={{ "--a": s.top, "--b": s.mid, "--c": s.low, "--far": s.far, "--near": s.near, "--stars": s.stars } as CSSProperties}>
      <i className="mp-stars" aria-hidden="true" />
      <Light at={at} />
      <svg className="mp-hill" viewBox="0 0 380 196" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g className="mp-cloud"><path d="M206 62c2-9 14-12 20-5 5-9 20-8 22 2 9-2 14 5 11 11h-58c-6-2-3-9 5-8Z" /><path d="M92 92c1-7 10-9 15-4 4-7 15-6 17 2 7-1 10 4 8 8H87c-4-1-2-7 5-6Z" /></g>
        <path className="mp-ridge" d="M-60 150C-20 118 26 112 74 130S150 120 196 128s70-28 122-14 70 20 122 30v60H-60Z" />
        <path className="mp-far" d={`M-60 152C-10 130 60 130 118 138s112 14 158 2 70-18 164 6v60H-60Z${FAR_PINES}`} />
        <path className="mp-near" d={`M-60 178C20 158 100 152 190 152S360 158 440 178v40H-60Z${NEAR_PINES}`} />
        <ellipse className="mp-pool" cx="190" cy="166" rx="150" ry="22" />
        <path className="mp-string" d="M22 92Q191 144 360 92" />
        {HUNG.map(([x, y], i) => <g key={i} className={(i * 4) % 9 < lit ? "mp-lit" : undefined} style={{ "--l": ["#ffd76a", "#ffab6e", "#9fe6ff", "#ffb7dc"][i % 4] } as CSSProperties}><circle cx={x} cy={y + 5} r="15" /><ellipse cx={x} cy={y + 5} rx="4" ry="5" /></g>)}
      </svg>
      {children}
    </div>
  );
}
const MOST_STOOD = 6;
/** Everybody who's in, along the top of the hill, and the maybes a step behind them. Somebody who's just said yes hops up. */
function Crew({ p, people, still, going }: { p: Plan; people: Record<string, Someone>; still: boolean; /** It's happening: nobody can keep still. */ going: boolean }) {
  const all = [...said(p, "in").map((u) => ({ u, sure: true })), ...said(p, "maybe").map((u) => ({ u, sure: false }))];
  const shown = all.length > MOST_STOOD ? all.slice(0, MOST_STOOD - 1) : all;
  const first = useRef(new Set(all.map((w) => w.u)));
  return (
    <div className={`mp-crew${going && !still ? " mp-dance" : ""}`} aria-hidden="true" style={{ "--n": shown.length } as CSSProperties}>
      {shown.map(({ u, sure }, i) => <span key={`${u}${sure}`} className={`${sure ? "" : "mp-maybe"}${first.current.has(u) || still ? "" : " mp-hop"}`} style={{ "--i": i } as CSSProperties}>{people[u]?.mini ? <MiniPic mini={people[u].mini} kind="stand" px={240} /> : <img src={BLANK} alt="" />}{!sure && <b translate="no">?</b>}</span>)}
      {all.length > shown.length && <em translate="no">+{all.length - shown.length}</em>}
    </div>
  );
}
/** "4 coming, 1 maybe". */
const Count = ({ p }: { p: Plan }) => { const [a, b, c] = [said(p, "in").length, said(p, "maybe").length, said(p, "no").length]; const bits = [a ? `${a} coming` : "", b ? `${b} maybe` : "", c ? `${c} can't` : ""].filter(Boolean); return <span>{bits.length ? bits.map((x, i) => <span key={i}>{x}</span>) : <span>Nobody's answered yet</span>}</span>; };
const KEYS: [Answer, string, string][] = [["in", "I'm in", "M5 12.5l4.500 4.500L19 7.500"], ["maybe", "Maybe", ""], ["no", "Can't", "M6 6l12 12M18 6L6 18"]];
const WENT: Record<string, string> = { "slow down": "Easy, partner. Give it a few seconds.", closed: "That one's closed now.", enough: "There are ten plans coming up in here already. Call one off first.", plan: "It needs a name, and a time that hasn't gone by. Only TikTok, YouTube and Spotify links work here.", off: "You've switched messages off." };
const went = (e?: string) => WENT[e ?? ""] ?? "That didn't go through. Try again in a moment.";
export type PlanAct = { do: "plan"; what: string; at: string; ahead: Ahead } | { do: "answer"; id: number; pick: Answer } | { do: "replan"; id: number; what: string; at: string; ahead: Ahead } | { do: "unplan"; id: number };
type CardProps = { id: number; p: Plan; what: string; me: string; /** Whoever's looking made it. */ mine: boolean; /** What whoever made it's called. */ by: string; people: Record<string, Someone>; /** Everybody in the chat, so it can say who hasn't answered. */ all?(): Someone[]; still: boolean; act(b: PlanAct): Promise<Reply>; again(): void };
export function PlanCard({ id, p: kept, what, me, mine, by, people, all, still, act, again }: CardProps) {
  /** What they've just pressed, till the server says the same. */
  const [mind, setMind] = useState<Answer | null>(null);
  const [line, setLine] = useState("");
  const [open, setOpen] = useState(false);
  const [change, setChange] = useState(false);
  const p = useMemo<Plan>(() => (mind && mind !== kept.my ? { ...kept, my: mind, who: [...kept.who.filter((w) => w[0] !== me), [me, mind]] } : kept), [kept, mind, me]);
  useEffect(() => { setMind((m) => (m === kept.my ? null : m)); }, [kept]);
  const now = useTime(p), stage = stageOf(p, now), at = Date.parse(p.at);
  const scene = useRef<HTMLButtonElement>(null);
  // It starts while they're watching.
  const was = useRef(stage);
  useEffect(() => { const b4 = was.current; was.current = stage; if (b4 === "soon" && stage === "now" && p.my === "in") { hurrah(); if (!still) burst("tada", scene.current, 9); } }, [stage, p.my, still]);
  const say = async (a: Answer) => {
    if (a === p.my) return;
    setLine(""); setMind(a);
    buzz(a === "in" ? [12, 40, 12] : 8);
    if (a === "in") { note(660, 0.35, 0.05); setTimeout(() => note(990, 0.5, 0.05), 90); }
    const r = await act({ do: "answer", id, pick: a });
    if (!r.ok) { setMind(null); setLine(went(r.error)); }
    again();
  };
  const shut = stage === "off" || stage === "over";
  return (
    <div className={`mp-card mp-${stage}`}>
      <button type="button" ref={scene} className="mp-scene" aria-label="Who's coming, and more" onClick={() => setOpen(true)}>
        <Place at={at} lit={stage === "off" ? 0 : said(p, "in").length}>
          <span className="mp-big">{stage === "off" ? <b>Called off</b> : stage === "over" ? <b>All done</b> : stage === "now" ? <b>It's time</b> : stage === "ahead" ? <b translate="no">{inDays(nights(at, now))}</b> : <><small>Starts in</small><b translate="no" className="mp-tick">{left(p.at, now)}</b></>}</span>
          <Crew p={p} people={people} still={still} going={stage === "now"} />
        </Place>
      </button>
      <div className="mp-told">
        <h4 translate="no">{what}</h4>
        <p className="mp-when"><time translate="no" dateTime={p.at}>{dated(p.at, now)}</time>{p.moved && !shut && <em>New time</em>}</p>
        {!shut && <div className="mp-keys" role="group" aria-label="Are you coming?">{KEYS.map(([a, name, d]) => <button key={a} type="button" aria-pressed={p.my === a} data-a={a} onClick={() => void say(a)}>{p.my === a && d && <Icon d={d} />}<span>{name}</span></button>)}</div>}
        <button type="button" className="mp-who" onClick={() => setOpen(true)}>{stage === "off" ? <span>Who was coming</span> : <Count p={p} />}<Icon d="M9 5l7 7-7 7" /></button>
        {line && <p className="fine" role="status">{line}</p>}
      </div>
      {open && <PlanPage id={id} p={p} what={what} stage={stage} mine={mine} by={by} people={people} all={all} now={now} act={act} again={again} change={() => { setOpen(false); setChange(true); }} close={() => setOpen(false)} />}
      {change && <PlanSheet was={{ id, what, at: p.at, ahead: p.ahead }} act={act} done={() => { setChange(false); again(); }} close={() => setChange(false)} />}
    </div>
  );
}
const SOON: Record<Ahead, string> = { 0: "You'll be reminded when it starts", 15: "You'll be reminded 15 minutes before", 60: "You'll be reminded an hour before", 1440: "You'll be reminded the day before" };
/** Who's said what, a way to make sure they don't miss it, and what whoever made it can do about it. */
function PlanPage({ id, p, what, stage, mine, by, people, all, now, act, again, change, close }: Omit<CardProps, "me" | "still"> & { stage: ReturnType<typeof stageOf>; now: number; change(): void; close(): void }) {
  const [sure, setSure] = useState(false);
  const [line, setLine] = useState("");
  const { on, note: first, flip } = useAlerts();
  const answered = new Set(p.who.map((w) => w[0]));
  const [here] = useState(() => all?.() ?? []);
  const rows: [string, string[]][] = [["They're in", said(p, "in")], ["Maybe", said(p, "maybe")], ["Can't make it", said(p, "no")], ["Haven't said yet", here.map((a) => a.u).filter((u) => !answered.has(u))]];
  const names = new Map(here.map((a) => [a.u, a]));
  const live = stage === "ahead" || stage === "day" || stage === "soon";
  return (
    <Drawer title={what} close={close} className="lmdrawer mp-page">
      <p className="mp-sub"><time translate="no" dateTime={p.at}>{dated(p.at, now)}</time><small>{mine ? "Your plan. Everybody sees it in their own time." : <><span>{`${by}'s plan.`}</span> <span>That's in your own time.</span></>}</small></p>
      <div className="mp-lists">{rows.filter(([, l]) => l.length).map(([title, l]) => <section key={title}><h3>{title}</h3><ul>{l.map((u) => { const f = names.get(u) ?? people[u]; return <li key={u}><Face u={u} face={f?.face} mini={f?.mini} /><small translate="no">{f?.name ?? u}</small></li>; })}</ul></section>)}</div>
      {live && p.my === "in" && <div className="mp-remind"><b>{SOON[p.ahead]}</b>
        <small>{on ? "This phone rings for it, as long as somebody has the site open around then. For one that never misses, put it in your calendar as well." : "It shows up here if you've got the site open. For one that never misses, put it in your calendar. Alerts reach a phone with the site shut too, as long as somebody has it open around then."}</small>
        {first && <p className="fine" role="status">{first}</p>}
        <div><button type="button" className="b pri" onClick={() => toCalendar({ id: `plan-${id}-${Date.parse(p.at)}`, title: what, about: tr("From Messages on the Moon Squad site."), at: p.at, ring: p.ahead })}>Add to my calendar</button>{on === false && <button type="button" className="b sec" onClick={() => void flip(true)}>Switch alerts on</button>}</div>
        {on === false && <small>Alerts are the same switch as the one for Brent's LIVEs, so you'll hear about those too.</small>}
      </div>}
      {live && p.my !== "in" && <p className="soft mp-nudge">Say you're in, and you'll be reminded before it starts.</p>}
      {mine && (live || stage === "now") && <div className="ltdeeds"><button type="button" onClick={change}>Change it</button><button type="button" className="bad" onClick={async () => { if (!sure) return setSure(true); const r = await act({ do: "unplan", id }); again(); return r.ok ? close() : setLine(went(r.error)); }}>{sure ? "Call it off for everybody?" : "Call it off"}</button></div>}
      {line && <p className="lmline" role="status">{line}</p>}
    </Drawer>
  );
}

// ---- making one ----
const ROW = 44;
/** A small drum: whatever stops in the window is the answer. */
function Drum({ label, options, value, onPick }: { label: string; options: [number, string][]; value: number; onPick(v: number): void }) {
  const el = useRef<HTMLUListElement>(null);
  const at = Math.max(0, options.findIndex(([v]) => v === value));
  const mine = useRef(at);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const turn = () => { const u = el.current; if (!u) return; const mid = u.scrollTop / ROW; for (let i = Math.max(0, Math.floor(mid) - 3); i < Math.min(options.length, mid + 4); i += 1) (u.children[i] as HTMLElement).style.setProperty("--o", (i - mid).toFixed(2)); };
  const to = (i: number, soft = true) => el.current?.scrollTo({ top: Math.max(0, Math.min(options.length - 1, i)) * ROW, behavior: soft && !calm() ? "smooth" : "auto" });
  // Not before paint: the sheet it's in only opens then, and nothing shut can be turned.
  useEffect(() => { to(at, false); turn(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Changed from somewhere else, so it rolls round to match. Never while it's their finger that's moving it.
  useEffect(() => { if (at !== mine.current) { mine.current = at; to(at); } }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const moved = () => {
    turn();
    const i = Math.max(0, Math.min(options.length - 1, Math.round((el.current?.scrollTop ?? 0) / ROW)));
    clearTimeout(rest.current);
    rest.current = setTimeout(() => { if (i !== mine.current) { mine.current = i; buzz(4); onPick(options[i][0]); } }, 70);
  };
  useEffect(() => () => clearTimeout(rest.current), []);
  const keys = (e: KeyboardEvent) => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 4, PageUp: -4, Home: -99, End: 99 }[e.key]; if (!d) return; e.preventDefault(); to(Math.round((el.current?.scrollTop ?? 0) / ROW) + d); };
  return <div className="mp-drum"><ul ref={el} tabIndex={0} role="listbox" aria-label={label} aria-activedescendant={`mp-${label}-${value}`} onScroll={moved} onKeyDown={keys}>{options.map(([v, n], i) => <li key={v} id={`mp-${label}-${v}`} role="option" aria-selected={v === value} translate="no" onClick={() => to(i)}>{n}</li>)}</ul></div>;
}
const IDEAS = ["Watch the LIVE", "Game night", "Movie night", "Just hang out"];
/** As many days as fit in a flick of a thumb. Anything further off comes out of a calendar. */
const AWAY = 14;
const dayOn = (n: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Tonight at eight, or tomorrow if it's nearly that already. */
const usual = () => { const d = dayOn(0); d.setHours(20); if (d.getTime() < Date.now() + 20 * MIN) d.setDate(d.getDate() + 1); return d; };
/** What they're doing and when. What's behind it is the card they're making, so turning the drum moves the sun across the sky. */
export function PlanSheet({ was, act, done, close }: { was?: { id: number; what: string; at: string; ahead: Ahead }; act(b: PlanAct): Promise<Reply>; done(): void; close(): void }) {
  const [what, setWhat] = useState(was?.what ?? "");
  const [at, setAt] = useState(() => (was ? new Date(was.at) : usual()));
  const [ahead, setAhead] = useState<Ahead>(was?.ahead ?? 15);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState("");
  const far = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const half = useMemo(() => /^h1[12]$/.test(new Intl.DateTimeFormat(lang(), { hour: "numeric" }).resolvedOptions().hourCycle ?? ""), []);
  const [h, m] = [at.getHours(), at.getMinutes()];
  const set = (f: (d: Date) => void) => { setBad(""); setAt((a) => { const d = new Date(a); f(d); return d; }); };
  const n = nights(at.getTime(), Date.now());
  const gone = at.getTime() <= Date.now();
  const onDay = (d: Date) => { buzz(6); set((x) => x.setFullYear(d.getFullYear(), d.getMonth(), d.getDate())); };
  useEffect(() => { strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, []);
  const minutes = useMemo(() => { const l = Array.from({ length: 12 }, (_, i) => i * 5); return (l.includes(m) ? l : [...l, m].sort((a, b) => a - b)).map((v): [number, string] => [v, `:${String(v).padStart(2, "0")}`]); }, [m]);
  const send = async () => {
    if (busy) return;
    if (!what.trim()) return setBad("Give it a name first.");
    if (gone) return setBad("That time's already gone by.");
    setBusy(true);
    const body = { what: what.trim(), at: at.toISOString(), ahead };
    const r = await act(was ? { do: "replan", id: was.id, ...body } : { do: "plan", ...body });
    setBusy(false);
    if (!r.ok) return setBad(went(r.error));
    buzz([12, 40, 12]); note(784, 0.4, 0.05); setTimeout(() => note(1175, 0.6, 0.05), 110);
    done();
  };
  return (
    <Drawer title={was ? "Change the plan" : "Make a plan"} close={close} className="lmdrawer mp-sheet">
      <Place at={at.getTime()} lit={9} className="mp-try"><span className="mp-big"><small translate="no">{dated(at.toISOString())}</small><b translate={what.trim() ? "no" : undefined}>{what.trim() || "What's the plan?"}</b></span></Place>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <input value={what} maxLength={MOST_WHAT} autoComplete="off" enterKeyHint="done" aria-label="What's the plan?" placeholder="Name it" onChange={(e: { target: { value: string } }) => { setWhat(e.target.value); setBad(""); }} onKeyDown={(e: { key: string; preventDefault(): void; currentTarget: HTMLInputElement }) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
        {!what.trim() && <div className="mp-ideas">{IDEAS.map((i) => <button type="button" key={i} onClick={() => { buzz(6); setWhat(tr(i)); setBad(""); }}>{i}</button>)}</div>}
        <div className="mp-days" ref={strip} role="group" aria-label="Which day?">
          {Array.from({ length: AWAY }, (_, i) => dayOn(i)).map((d, i) => <button type="button" key={i} aria-pressed={n === i} aria-label={d.toLocaleDateString(lang(), { weekday: "long", month: "long", day: "numeric" })} onClick={() => onDay(d)}>{i === 0 ? <small>Today</small> : <small translate="no">{d.toLocaleDateString(lang(), { weekday: "short" })}</small>}<b translate="no">{d.getDate()}</b></button>)}
          <label className="mp-later" data-on={n >= AWAY || undefined}>{n >= AWAY ? <><small translate="no">{at.toLocaleDateString(lang(), { month: "short" })}</small><b translate="no">{at.getDate()}</b></> : <><small>Later</small><Icon d="M4 6h16v14H4zM4 10h16M8 3.500v4M16 3.500v4" /></>}<input ref={far} type="date" aria-label="A later day" min={iso(dayOn(0))} max={iso(dayOn(365))} value={iso(at)} onClick={() => { try { far.current?.showPicker(); } catch { /* It opens by itself. */ } }} onChange={(e: { target: { value: string } }) => { const [y, mo, d] = e.target.value.split("-").map(Number); if (y && mo && d) onDay(new Date(y, mo - 1, d)); }} /></label>
        </div>
        <div className="mp-drums" data-half={half || undefined}>
          <Drum label="Hour" value={half ? h % 12 : h} options={Array.from({ length: half ? 12 : 24 }, (_, i): [number, string] => [i, half ? String(i || 12) : String(i).padStart(2, "0")])} onPick={(v) => set((d) => d.setHours(half ? (d.getHours() >= 12 ? 12 : 0) + v : v))} />
          <Drum label="Minute" value={m} options={minutes} onPick={(v) => set((d) => d.setMinutes(v, 0, 0))} />
          {half && <Drum label="Morning or evening" value={h >= 12 ? 1 : 0} options={[[0, "AM"], [1, "PM"]]} onPick={(v) => set((d) => d.setHours((d.getHours() % 12) + v * 12))} />}
          <i aria-hidden="true" />
        </div>
        <h3>Remind everybody who's in</h3>
        <div className="mp-rings" role="group">{AHEAD.map((a) => <button type="button" key={a} aria-pressed={ahead === a} onClick={() => { buzz(6); setAhead(a); }}>{a === 0 ? "At the start" : a === 15 ? "15 min before" : a === 60 ? "1 hour before" : "1 day before"}</button>)}</div>
        {(bad || gone) && <p className="trouble" role="alert">{bad || "That time's already gone by."}</p>}
        <div className="mp-go"><button className="b pri wide-b" disabled={busy || gone || !what.trim()}>{was ? "Save the change" : "Put it in the chat"}</button></div>
      </form>
    </Drawer>
  );
}

// ---- where else it turns up ----
/** The next one, at the top of the chat it's in, so nobody has to go back and look for it. */
export function PlanStrip({ next, open }: { next: NextPlan; open(): void }) {
  const now = useTime(next), stage = stageOf(next, now), at = Date.parse(next.at);
  if (stage === "over" || stage === "off") return null;
  const s = skyAt(new Date(at).getHours());
  return (
    <button type="button" className={`mp-strip mp-${stage}`} onClick={open} style={{ "--a": s.top, "--b": s.mid, "--c": s.low } as CSSProperties}>
      <i className={s.sun ? "mp-dot mp-sun" : "mp-dot"} aria-hidden="true" />
      <span><b translate="no">{next.what}</b><small>{stage === "now" ? <span>It's time</span> : stage === "ahead" ? <span translate="no">{dated(next.at, now)}</span> : <><span>Starts in</span> <span translate="no" className="mp-tick">{left(next.at, now)}</span></>}</small></span>
      <em data-ask={next.my === null || undefined}>{next.my === null ? "Are you in?" : `${next.n} coming`}</em>
    </button>
  );
}
const heard = { has(k: string) { try { return localStorage.getItem("plans-rung")?.split(" ").includes(k) ?? false; } catch { return false; } }, add(k: string) { try { localStorage.setItem("plans-rung", [...(localStorage.getItem("plans-rung") ?? "").split(" ").filter(Boolean).slice(-30), k].join(" ")); } catch { /* It might say it twice. */ } } };
/** Nearly time, wherever they are on the site. It comes down from the top once for each plan, and a tap goes straight to the chat. */
export function PlanBell({ bells, go }: { bells: Bell[] | undefined; go(p: string): void }) {
  const [on, setOn] = useState<Bell | null>(null);
  const [away, setAway] = useState(false);
  const pull = useRef<{ y: number; el: HTMLElement } | null>(null);
  useEffect(() => {
    if (on) return;
    const due = (bells ?? []).filter((b) => !heard.has(b.key)).sort((a, b) => Date.parse(a.ring) - Date.parse(b.ring))[0];
    if (!due) return;
    // The page hears about it a little early, so it goes off on the second and not half a minute later.
    const t = setTimeout(() => { if (document.hidden) return; heard.add(due.key); setAway(false); setOn(due); buzz([20, 60, 20]); [784, 988, 1319].forEach((f, i) => setTimeout(() => note(f, 0.7, 0.06), i * 130)); }, Math.max(0, Date.parse(due.ring) - Date.now()));
    return () => clearTimeout(t);
  }, [bells, on]);
  useEffect(() => { if (!on || away) return; const t = setTimeout(() => setAway(true), 14_000); return () => clearTimeout(t); }, [on, away]);
  useEffect(() => { if (!away) return; const t = setTimeout(() => setOn(null), 320); return () => clearTimeout(t); }, [away]);
  return on ? <Rung key={on.key} b={on} away={away} tap={() => { setAway(true); go(`chat:${on.chat}`); }} shut={() => setAway(true)} pull={pull} /> : null;
}
function Rung({ b, away, tap, shut, pull }: { b: Bell; away: boolean; tap(): void; shut(): void; pull: { current: { y: number; el: HTMLElement } | null } }) {
  const now = useTime(b), stage = stageOf(b, now);
  const s = skyAt(new Date(b.at).getHours());
  return (
    <div className={`mp-bell${away ? " mp-gone" : ""}`} role="alert" style={{ "--a": s.top, "--b": s.mid, "--c": s.low } as CSSProperties}
      onPointerDown={(e: { clientY: number; currentTarget: HTMLElement }) => { pull.current = { y: e.clientY, el: e.currentTarget }; }} onPointerMove={(e: { clientY: number }) => { const g = pull.current; if (g) g.el.style.translate = `0 ${Math.min(6, e.clientY - g.y)}px`; }}
      onPointerUp={(e: { clientY: number }) => { const g = pull.current; pull.current = null; if (g && g.y - e.clientY > 24) shut(); else if (g) g.el.style.translate = ""; }} onPointerCancel={() => { if (pull.current) pull.current.el.style.translate = ""; pull.current = null; }}>
      <button type="button" onClick={tap}>
        <span className="cfstack" aria-hidden="true">{b.faces.slice(0, 3).map((f) => <Face key={f.u} u={f.u} face={f.face} mini={f.mini} />)}</span>
        <span className="mp-rang"><b translate="no">{b.what}</b><small>{stage === "now" || stage === "over" ? <span>It's time</span> : stage === "ahead" ? <span translate="no">{dated(b.at, now)}</span> : <><span>Starts in</span> <span translate="no" className="mp-tick">{left(b.at, now)}</span></>}</small></span>
      </button>
      <button type="button" className="mp-shut" aria-label="Put it away" onClick={shut}><Icon d="M5 5l14 14M19 5L5 19" /></button>
    </div>
  );
}
