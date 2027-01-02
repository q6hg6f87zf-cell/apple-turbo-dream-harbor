import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { surge, swing, turns, type Battle, type Beat, type Hand, type Record_, type Rival, type Side, type Whole } from "../lib/home/battles";
import type { Arena } from "../lib/home/battles.server";
import type { Home } from "../lib/home/shape";
import { tiktokOf } from "../lib/home/tiktok";
import { getArena, getBattle, getFights, getRooms, type Watch } from "./api";
import { Count, Figures, Fold, Icon, MiniPic, Mug, num, Pick } from "./bits";
import { sound } from "./chirps";
import { buzz } from "./sound";
import { useSpot } from "./spot";
import { Chevron, GiftTag, partStyle, TikTokCard, TikTokMark } from "./TikTokCard";
import { Page } from "./Win";

export type Go = (place: string) => void;
type See = (s: { u?: string; key: string; name: string; pic?: string }) => void;
const lang = () => document.documentElement.lang || "en";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString(lang(), { weekday: "short", month: "short", day: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" });
/** The two who matter most: whoever's LIVE it is, and the best of the other side. */
const heads = (b: Battle): [Side, Side | undefined] => [b.sides.find((s) => s.host) ?? b.sides[0], b.sides.find((s) => !s.ours)];
/** A quiet star has no name to tap, and somebody TikTok never named has nothing to look up. */
const known = (s: { u?: string; key: string; at?: string }) => Boolean(s.u || s.at);

/** How it went, in two or three words. Nobody's named unless TikTok and the scores agree. */
export const outcome = (b: Battle) => (b.state === "on" ? "On right now" : b.state === "cut" ? "Ended early" : b.won === "won" ? `Won by ${num(b.ours - b.theirs)}` : b.won === "lost" ? `Lost by ${num(b.theirs - b.ours)}` : b.won === "drew" ? "A dead level draw" : "Not called");
const why = (b: Battle) => (b.state === "cut" ? "Somebody stopped it before the clock ran out, so it doesn't count for anybody." : b.state === "over" && !b.won ? "TikTok never made it clear who won, so nobody's guessing here. This is the last score Tyrone heard." : "");
const kindOf = (b: Pick<Battle, "state" | "won">) => (b.state === "cut" ? "cut" : b.won || "open");

/** Seconds left by the server's clock, so everybody's countdown says the same. */
function useLeft(b: Battle | null, lag: number) {
  const [now, setNow] = useState(() => Date.now());
  const on = b?.state === "on" && Boolean(b.endsAt);
  useEffect(() => { if (!on) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [on, b?.id]);
  if (!b || !on) return null;
  const whole = Math.max(1, (Date.parse(b.endsAt!) - Date.parse(b.startedAt)) / 1000);
  const left = Math.max(0, (Date.parse(b.endsAt!) - (now + lag)) / 1000);
  return { left, far: Math.min(1, left / whole) };
}
function Clock({ left, far }: { left: number; far: number }) {
  const r = 27, long = 2 * Math.PI * r;
  return (
    <div className={`btclock${left <= 30 ? " last" : ""}`} role="timer" aria-label={`${clock(left)} left`}>
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r={r} /><circle cx="32" cy="32" r={r} className="run" strokeDasharray={long} strokeDashoffset={long * (1 - far)} /></svg>
      <b translate="no">{clock(Math.ceil(left))}</b>
    </div>
  );
}

type Pop = { id: number; ours: boolean; n: number };
/** The two moons, with whoever's in it stood on top. The scene's in arena.js, and it says where everybody goes. */
function Stage({ b, lag, see }: { b: Battle | null; lag: number; see: See }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [left, right] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const scene = useRef<import("../scene/arena.js").Arena | null>(null);
  const [up, setUp] = useState(false);
  const [pops, setPops] = useState<Pop[]>([]);
  const was = useRef<{ id: string; ours: number; theirs: number; state: string } | null>(null);
  const t = useLeft(b, lag);
  const last = Boolean(t && t.left <= 30 && t.left > 0);

  useEffect(() => {
    let gone = false;
    const at = (el: HTMLDivElement | null, s: { x: number; y: number; r: number }) => { if (el) { el.style.transform = `translate(${s.x}px,${s.y}px)`; el.style.setProperty("--r", `${s.r}px`); } };
    void import("../scene/arena.js").then((m) => {
      if (gone || !canvas.current) return;
      scene.current = m.makeArena(canvas.current, { calm: calm(), place: (s) => { at(left.current, s.a); at(right.current, s.b); }, ready: () => canvas.current?.classList.add("on") });
      (canvas.current as HTMLCanvasElement & { arena?: unknown }).arena = scene.current;
      setUp(true);
    }, () => undefined);
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);

  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    if (!b) { s.set({ swing: 0.5, end: 0, last: 0 }); was.current = null; return; }
    const pull = b.state === "over" && b.won === "drew" ? 0.5 : swing(b.ours, b.theirs);
    const end = b.state === "over" && b.won === "won" ? 1 : 0;
    const w = was.current;
    was.current = { id: b.id, ours: b.ours, theirs: b.theirs, state: b.state };
    if (w?.id !== b.id) {
      s.jump({ swing: pull, end: 0, last: 0 });
      // One that's already over is played out for whoever's just opened it.
      if (!end) return;
      const k = setTimeout(() => s.set({ end }), 700);
      return () => clearTimeout(k);
    }
    s.set({ swing: pull, end });
    if (w.state === "on" && b.state !== "on") { if (b.won === "won") { sound("bells"); buzz(40); } else sound("chimes"); return; }
    const got = ([[true, b.ours - w.ours], [false, b.theirs - w.theirs]] as const).filter(([, n]) => n > 0);
    for (const [ours, n] of got) s.hit(ours, Math.min(1, 0.4 + n / Math.max(200, (b.ours + b.theirs) * 0.06)));
    if (got.length && !calm()) { const fresh = got.map(([ours, n]): Pop => ({ id: Math.random(), ours, n })); setPops((p) => [...p.slice(-6), ...fresh]); const k = setTimeout(() => setPops((p) => p.filter((x) => !fresh.includes(x))), 1700); return () => clearTimeout(k); }
  }, [b, up]);
  useEffect(() => { scene.current?.set({ last: last ? 1 : 0 }); }, [last, up]);

  const [a, z] = b ? heads(b) : [undefined, undefined];
  const side = (s: Side | undefined, ours: boolean) => (
    <div ref={ours ? left : right} className={`btspot ${ours ? "us" : "them"}`}>
      <img className="btmoon" src={ours ? "/icons/moon1.webp" : "/icons/moon2.webp"} alt="" draggable={false} />
      {s && <button className="btwho" disabled={!known(s)} onClick={() => see(s)} aria-label={s.name || "The other side"} translate={s.name ? "no" : undefined}>{s.mini ? <MiniPic key={s.key} mini={s.mini} kind="full" px={360} /> : <span className="btface"><Mug who={s} /></span>}</button>}
      <span className="btpops" aria-hidden="true">{pops.filter((p) => p.ours === ours).map((p) => <em key={p.id} translate="no">+{num(p.n)}</em>)}</span>
    </div>
  );
  const more = (ours: boolean) => b && b.sort !== "duel" && b.sides.filter((s) => s.ours === ours && s !== a && s !== z);
  const name = (s: Side | undefined, ours: boolean, n: number) => s && (
    <div className={`btscore ${ours ? "us" : "them"}`}>
      <b translate="no"><Count to={n} /></b>
      <span translate={s.name ? "no" : undefined}>{s.name || "The other side"}</span>
      {more(ours) ? <i>{(more(ours) as Side[]).slice(0, 3).map((m) => <Mug key={m.key} who={m} />)}</i> : null}
    </div>
  );
  return (
    <div className={`btstage${up ? " up" : ""}${last ? " btlast" : ""}${b?.state === "over" && b.won === "won" ? " btwon" : ""}${b ? "" : " btrest"}`}>
      <canvas ref={canvas} aria-hidden="true" />
      {side(a, true)}{side(z, false)}
      {b && <div className="bttop">{name(a, true, b.ours)}{t ? <Clock {...t} /> : <span />}{name(z, false, b.theirs)}</div>}
    </div>
  );
}
/** Who's got the most of it, as a rope: gold from the left, blue from the right. */
function Tug({ b }: { b: Battle }) {
  const [a, z] = heads(b);
  const gap = b.ours - b.theirs;
  const ahead = gap > 0 ? a : z;
  return (
    <div className="bttug">
      <i style={{ "--k": swing(b.ours, b.theirs) } as CSSProperties} aria-hidden="true"><u /></i>
      <p role="status">{b.state !== "on" ? null : !(b.ours + b.theirs) ? "Nobody's scored yet" : !gap ? "Dead level" : ahead?.name ? <><span translate="no">{ahead.name}</span> <span>{`is ahead by ${num(Math.abs(gap))}`}</span></> : `Behind by ${num(-gap)}`}</p>
    </div>
  );
}

/** The last few, as moons: gold for a win, blue for a loss, half and half for a draw, and only an outline if nobody called it. */
const SAID: Record<string, string> = { won: "won", lost: "lost", drew: "drew", open: "not called", cut: "ended early" };
const Form = ({ of, most }: { of: Battle[]; most: number }) => <span className="btform">{of.slice(0, most).reverse().map((b) => <i key={b.id} className={`f-${kindOf(b)}`} role="img" aria-label={SAID[kindOf(b)]} />)}</span>;

function Row({ b, open }: { b: Battle; open(id: string): void }) {
  const [a, z] = heads(b);
  const many = b.sides.length;
  return (
    <li><button className={`btrow r-${kindOf(b)}`} onClick={() => open(b.id)} style={{ "--k": swing(b.ours, b.theirs) } as CSSProperties}>
      <span className="btpair"><Mug who={a} />{z && <Mug who={z} />}</span>
      <span className="txt"><b translate="no">{a.name}</b><span><span translate={z?.name ? "no" : undefined}>{z?.name || "Somebody TikTok didn't name"}</span></span><small>{many > 2 ? <span>{b.sort === "team" ? "In teams" : `${many} of them in it`}</span> : null}<span translate="no">{day(b.startedAt)}</span></small></span>
      <span className="btnums" translate="no"><b>{num(b.ours)}</b><b>{num(b.theirs)}</b></span>
      <em className={`btend f-${kindOf(b)}`}>{b.state === "on" ? "On now" : b.state === "cut" ? "Early" : b.won === "won" ? "Won" : b.won === "lost" ? "Lost" : b.won === "drew" ? "Drew" : "Not called"}</em>
    </button></li>
  );
}
function List({ all, open }: { all: Battle[]; open(id: string): void }) {
  const [many, setMany] = useState(8);
  return <><ul className="btlist">{all.slice(0, many).map((b) => <Row key={b.id} b={b} open={open} />)}</ul>{all.length > many && <button className="b sec wide-b" onClick={() => setMany(many + 20)}>Show more</button>}</>;
}

/** The squad's battles. */
function Squad({ d, open, go }: { d: Arena; open(id: string): void; go: Go }) {
  if (!d.squad.length && !d.on.length) return <p className="soft">The first one lands here next time somebody Tyrone's watching goes into a battle.</p>;
  return (
    <>
      {d.table.length > 0 && <><h3>How the squad's doing</h3><p className="fine btkey">Gold is battles won, and blue is battles lost.</p><ol className="bttable">{d.table.slice(0, 12).map((t, i) => (
        <li key={t.u}><button onClick={() => go(`@${t.u}`)}><span className="rank">{i + 1}</span><Mug who={t.side} /><span className="txt"><b translate="no">{t.name}</b><Form of={d.squad.filter((b) => b.sides.some((s) => s.host && s.u === t.u))} most={6} /></span><Tally r={t.record} /></button></li>
      ))}</ol></>}
      {d.squad.length > 0 && <><h3>Latest battles</h3><List all={d.squad} open={open} /></>}
    </>
  );
}
const Tally = ({ r }: { r: Pick<Record_, "won" | "lost"> }) => <span className="btvs" role="img" aria-label={`${r.won} won, ${r.lost} lost`}><i translate="no">{r.won}</i><i translate="no">{r.lost}</i></span>;

/** Yours: how it's going, who you keep meeting, and every one of them. */
function Mine({ d, open, go, see }: { d: Arena; open(id: string): void; go: Go; see: See }) {
  const [watch, setWatch] = useState<Watch | null | undefined>(undefined);
  const none = !d.mine.length;
  useEffect(() => { if (none) void getRooms().then((r) => setWatch(r?.watch ?? null)); }, [none]);
  if (none) {
    if (watch === undefined) return <p className="soft" role="status">Looking for your battles.</p>;
    if (watch && (watch.always || (watch.on && watch.proven))) return <p className="soft">Tyrone's ready. Your first battle lands here the next time you're in one.</p>;
    return (
      <section className="btpitch">
        <h3>See how every battle really went</h3>
        <ul>
          <li><i className="p1" /><div><b>The score as it moves</b><span>Two moons, one clock, and every push as it lands.</span></div></li>
          <li><i className="p2" /><div><b>Who pulled for you</b><span>Taps and comments count just as much as gifts.</span></div></li>
          <li><i className="p3" /><div><b>Your record</b><span>Wins, streaks, your best half minute, and who you've been up against.</span></div></li>
        </ul>
        <button className="b pri" onClick={() => go("live:mine")}>{watch?.on ? "Finish setting it up" : "Have Tyrone watch my LIVEs"}</button>
        <p className="fine">It's one switch, under My LIVE. Everybody in the squad can see the battles he watches.</p>
      </section>
    );
  }
  const r = d.record;
  return (
    <>
      <section className="btrecord">
        <div className="btbig"><span><b translate="no"><Count to={r.won} /></b><small>wins</small></span><span><b translate="no"><Count to={r.lost} /></b><small>losses</small></span>{r.drew > 0 && <span><b translate="no"><Count to={r.drew} /></b><small>ties</small></span>}</div>
        <Form of={d.mine} most={12} />
        <dl><div><dt>Wins in a row</dt><dd translate="no">{r.run}</dd></div><div><dt>Longest run</dt><dd translate="no">{r.longest}</dd></div><div><dt>Best score</dt><dd translate="no">{num(r.best)}</dd></div></dl>
        {r.open > 0 && <p className="fine">{r.open === 1 ? "One more finished without TikTok making it clear who won, so it isn't counted." : `${r.open} more finished without TikTok making it clear who won, so they aren't counted.`}</p>}
      </section>
      {d.rivals.length > 0 && <><h3>Who you've been up against</h3><ul className="btrivals">{d.rivals.slice(0, 12).map((v) => <Foe key={v.side.key} v={v} see={see} />)}</ul></>}
      <h3>Your battles</h3>
      <List all={d.mine} open={open} />
    </>
  );
}
const Foe = ({ v, see }: { v: Rival; see: See }) => (
  <li><button disabled={!known(v.side)} onClick={() => see(v.side)}><Mug who={v.side} /><b translate="no">{v.side.name}</b><small>{v.times === 1 ? "1 battle" : `${v.times} battles`}</small><Tally r={v} /></button></li>
);

/** The score all the way through. Slide along it to see any moment. */
function Race({ b }: { b: Whole }) {
  const [at, setAt] = useState<number | null>(null);
  const beats: Beat[] = b.beats[0]?.[0] ? [[0, 0, 0], ...b.beats] : b.beats;
  const long = Math.max(1, b.state === "on" && b.endsAt ? (Date.parse(b.endsAt) - Date.parse(b.startedAt)) / 1000 : beats.at(-1)![0]);
  const most = Math.max(1, ...beats.flatMap((p) => [p[1], p[2]]));
  const [x, y] = [(s: number) => (s / long) * 100, (v: number) => 46 - (v / most) * 42];
  const line = (k: 1 | 2) => beats.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(2)} ${y(p[k]).toFixed(2)}`).join("");
  // What's between the two lines takes the colour of whoever's in front.
  const gap = (ours: boolean) => beats.slice(1).map((p, i) => { const q = beats[i]; return (p[1] + q[1] > p[2] + q[2]) === ours && (p[1] !== p[2] || q[1] !== q[2]) ? `M${x(q[0]).toFixed(2)} ${y(q[1]).toFixed(2)}L${x(p[0]).toFixed(2)} ${y(p[1]).toFixed(2)}L${x(p[0]).toFixed(2)} ${y(p[2]).toFixed(2)}L${x(q[0]).toFixed(2)} ${y(q[2]).toFixed(2)}Z` : ""; }).join("");
  const best = surge(b.beats);
  const p = at === null ? null : beats[at];
  const [a, z] = heads(b);
  const look = (e: { clientX: number; currentTarget: HTMLElement }) => { const r = e.currentTarget.getBoundingClientRect(); const s = ((e.clientX - r.left) / r.width) * long; let k = 0; beats.forEach((q, i) => { if (Math.abs(q[0] - s) < Math.abs(beats[k][0] - s)) k = i; }); setAt(k); };
  return (
    <figure className="btrace">
      <figcaption>
        <span className="us"><i /><span translate="no">{a.name}</span>{p && <b translate="no">{num(p[1])}</b>}</span>
        <span className="them"><i /><span translate={z?.name ? "no" : undefined}>{z?.name || "The other side"}</span>{p && <b translate="no">{num(p[2])}</b>}</span>
        {p && <time translate="no">{clock(p[0])}</time>}
      </figcaption>
      <div role="img" aria-label="The score from start to finish" onPointerMove={look} onPointerDown={look} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true">
          {best && <rect className="best" x={x(best.from)} width={Math.max(0.5, x(Math.min(30, long - best.from)))} y="0" height="48" />}
          <path className="g-us" d={gap(true)} /><path className="g-them" d={gap(false)} />
          <path className="l-them" d={line(2)} vectorEffect="non-scaling-stroke" /><path className="l-us" d={line(1)} vectorEffect="non-scaling-stroke" />
          {p && <path className="now" d={`M${x(p[0])} 0V48`} vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>
      <div className="ax" translate="no"><span>0:00</span><span>{clock(long)}</span></div>
      {best && <p className="fine">{`The lit stretch is the best half minute: ${num(best.gained)} points.`}</p>}
    </figure>
  );
}

const BITS: ["likes" | "comments" | "points" | "shares", string, string][] = [["likes", "taps", "M12 20S3.500 14.800 3.500 9A4.500 4.500 0 0 1 12 6.800 4.500 4.500 0 0 1 20.500 9C20.500 14.800 12 20 12 20z"], ["comments", "comments", "M4 5h16v11H11l-5 4v-4H4z"], ["points", "battle points", "M13 3L5 13.500h6L10 21l9-11h-6z"], ["shares", "shares", "M4 19c0-6 4-9 10-9V5l7 7-7 7v-5c-5 0-8 1-10 5z"]];
function Pulled({ h, n, top, see }: { h: Hand; n: number; top: number; see: See }) {
  return (
    <li className={h.me ? "me" : undefined} style={partStyle(h.part / top)}><button disabled={!known(h)} onClick={() => see(h)}>
      <span className="rank">{n}</span><Mug who={h} />
      <span className="txt"><b><span translate={h.name === "A quiet star" ? undefined : "no"}>{h.name}</span>{h.me && <em>you</em>}{h.grade ? <GiftTag level={h.grade} /> : null}</b>
        <span className="btbits">{BITS.filter(([k]) => h[k] > 0).map(([k, w, d]) => <span key={k} title={w}><Icon d={d} /><span translate="no">{num(h[k])}</span><span className="btsr">{w}</span></span>)}</span></span>
      <strong translate="no">{h.part >= 0.005 ? `${Math.round(h.part * 100)}%` : "<1%"}</strong>
    </button></li>
  );
}

/** One battle, start to finish. While it's on, it fills itself in. */
function One({ id, back, go, see }: { id: string; back(): void; go: Go; see: See }) {
  const [b, setB] = useState<(Whole & { now: number }) | null | undefined>(undefined);
  const [lag, setLag] = useState(0);
  const [many, setMany] = useState(10);
  const on = b?.state === "on";
  const load = useCallback(async () => { const r = await getBattle(id); if (r) setLag(r.now - Date.now()); setB((was) => (r === undefined ? was ?? null : r)); }, [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!on) return; const t = setInterval(() => { if (!document.hidden) void load(); }, 3000); return () => clearInterval(t); }, [on, load]);
  useSpot("battles.one");
  const Back = <button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All battles</button>;
  if (b === undefined) return <Page className="battles">{Back}<p className="soft" role="status">Fetching the battle.</p></Page>;
  if (!b) return <Page className="battles">{Back}<p className="soft">That one isn't here any more.</p></Page>;
  const flips = turns(b.beats);
  const long = (Date.parse(b.endedAt ?? new Date(Date.now() + lag).toISOString()) - Date.parse(b.startedAt)) / 1000;
  const top = Math.max(0.0001, b.hands[0]?.part ?? 1);
  return (
    <Page className="battles one">
      {Back}
      <Stage b={b} lag={lag} see={see} />
      <Tug b={b} />
      {!on && <header className={`btsaid f-${kindOf(b)}`}><h3>{outcome(b)}</h3>{why(b) && <p>{why(b)}</p>}</header>}
      <p className="btwhen" translate="no">{day(b.startedAt)}, {time(b.startedAt)}</p>
      {on && <Join b={b} />}
      <Figures items={[["people pulling", b.people], ["taps", b.sums.likes], ["comments", b.sums.comments], ["shares", b.sums.shares], ...(b.beats.length > 2 ? [["lead changes", flips] as [string, number]] : [])]} />
      {b.beats.length > 2 && long > 5 && <><h3>How it went</h3><Race b={b} /></>}
      {b.sort !== "duel" && <><h3>{b.sort === "team" ? "The teams" : "Everybody in it"}</h3><ol className="btsides">{b.sides.map((s) => <li key={s.key} className={s.ours ? "us" : "them"}><button disabled={!known(s)} onClick={() => see(s)}><Mug who={s} /><b translate={s.name ? "no" : undefined}>{s.name || "Somebody TikTok didn't name"}</b><strong translate="no">{num(s.score)}</strong></button></li>)}</ol></>}
      <h3><span>Who pulled for</span> <span translate="no">{heads(b)[0].name}</span></h3>
      {b.hands.length ? <><ol className="btpull">{b.hands.slice(0, many).map((h, i) => <Pulled key={h.key} h={h} n={i + 1} top={top} see={see} />)}</ol>{b.hands.length > many && <button className="b sec wide-b" onClick={() => setMany(many + 25)}>Show more people</button>}</> : <p className="soft">Nobody yet.</p>}
      <Fold title="How this is worked out">
        <dl className="facts tall"><div><dt>Who pulled</dt><dd>Taps, comments and TikTok's battle points each count the same, so nobody has to spend to be on here.</dd></div><div><dt>Who won</dt><dd>TikTok says who won, and the score has to agree. If it doesn't, nobody's named.</dd></div><div><dt>Moon Points</dt><dd>Battles don't add any. The Standings stay as they are.</dd></div></dl>
      </Fold>
      {b.heard && <Fold title="What TikTok sent"><p className="fine">{b.mine ? "Only you can see this. It counts the whole LIVE, and it's here in case a score ever looks wrong." : ""}</p><dl className="facts tall">{HEARD.filter(([k]) => b.heard![k]).map(([k, w]) => <div key={k}><dt>{w}</dt><dd translate="no">{num(b.heard![k])}</dd></div>)}</dl></Fold>}
      <div className="stack"><button className="b sec" onClick={() => go(`live:${b.live}`)}>See the whole LIVE</button></div>
    </Page>
  );
}
const HEARD: [string, string][] = [["battle.named", "Who's in it"], ["battle.score", "Score updates"], ["battle.4", "Starts"], ["battle.5", "Finishes"], ["battle.6", "Cut short"], ["battle.result", "Results"], ["battle.noresult", "Finishes with no result"], ["battle.nohost", "Ones we couldn't place"]];
/** Battles are won on TikTok, not here. */
const Join = ({ b }: { b: Battle }) => { const at = heads(b)[0].at; return at ? <div className="stack"><a className="b pri" href={`${tiktokOf(at)}/live`} target="_blank" rel="noopener noreferrer"><TikTokMark />Jump in on TikTok</a></div> : null; };

export function Battles({ start, home, go }: { /** A battle to open straight away. */ start: string; home: Extract<Home, { state: "in" }>; go: Go }) {
  const [open, setOpen] = useState(start);
  const [tab, setTab] = useState<"squad" | "mine">("squad");
  const [d, setD] = useState<Arena | null | undefined>(undefined);
  const [lag, setLag] = useState(0);
  const [pick, setPick] = useState("");
  /** The one that's just finished, kept up for a minute so they see how it ended. */
  const [done, setDone] = useState<Battle | null>(null);
  const [card, setCard] = useState<{ key: string; name: string; pic?: string } | null>(null);
  useSpot(open ? "battles.one" : `battles.${tab}`);
  const see = useCallback<See>((s) => { if (s.u) go(`@${s.u}`); else setCard({ key: s.key, name: s.name, pic: s.pic }); }, [go]);
  const load = useCallback(async () => { const r = await getArena(); if (r) setLag(r.now - Date.now()); setD((was) => r ?? was ?? null); }, []);
  useEffect(() => { if (open) return; void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 30_000); return () => clearInterval(t); }, [load, open]);
  const on = d?.on ?? [];
  const busy = on.length > 0;
  const live = useRef(on);
  live.current = on;
  useEffect(() => {
    if (open || !d) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const r = await getFights();
      if (!r) return;
      setLag(r.now - Date.now());
      const gone = live.current.filter((b) => !r.on.some((x) => x.id === b.id));
      setD((was) => was && { ...was, on: r.on });
      if (!gone.length) return;
      const end = await getBattle(gone[0].id);
      if (end && end.state !== "on") setDone(end);
      void load();
    }, busy ? 3000 : 10_000);
    return () => clearInterval(t);
  }, [busy, open, Boolean(d), load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(null), 60_000); return () => clearTimeout(t); }, [done]);
  const now = done ?? on.find((b) => b.id === pick) ?? on[0] ?? null;
  const sheet = card && <TikTokCard who={card} go={go} close={() => setCard(null)} />;
  if (open) return <><One key={open} id={open} back={() => setOpen("")} go={go} see={see} />{sheet}</>;
  let under: ReactNode;
  if (d === undefined) under = <p className="soft" role="status">Lining up the moons.</p>;
  else if (!d) under = <><p className="soft">Couldn't reach the battles. Try again in a moment.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></>;
  else under = <><Pick label="Battles" value={tab} options={[["squad", "The squad"], ["mine", "Mine"]]} onPick={setTab} />{tab === "squad" ? <Squad d={d} open={setOpen} go={go} /> : <Mine d={d} open={setOpen} go={go} see={see} />}</>;
  return (
    <Page className="battles">
      <div className="bthero">
        <Stage b={now} lag={lag} see={see} />
        {now ? (
          <>
            <Tug b={now} />
            {done ? <header className={`btsaid f-${kindOf(done)}`}><h3>{outcome(done)}</h3>{why(done) && <p>{why(done)}</p>}</header> : null}
            {on.length > 1 && !done && <div className="btswap" role="group" aria-label="Battles on right now">{on.map((b) => <button key={b.id} aria-pressed={b.id === now.id} onClick={() => setPick(b.id)}><Mug who={heads(b)[0]} /><span translate="no">{heads(b)[0].name}</span></button>)}</div>}
            <div className="btgo">{now.state === "on" && <Join b={now} />}<div className="stack"><button className="b sec" onClick={() => setOpen(now.id)}><span>{now.state === "on" ? "Who's pulling, and how it's going" : "Who pulled, and how it went"}</span><Chevron /></button></div></div>
          </>
        ) : <div className="btidle"><h3>All quiet up here</h3><p>{home.owner ? "Your next battle plays out right here, the second it starts." : "When somebody in the squad goes into a battle, it plays out right here."}</p></div>}
      </div>
      {under}
      {sheet}
    </Page>
  );
}
/** On a LIVE's receipt: the battles that happened in it. */
export function Fought({ all, open }: { all: Battle[]; open(id: string): void }) { return all.length ? <><h3>{all.length === 1 ? "The battle" : "Battles"}</h3><List all={all} open={open} /></> : null; }
