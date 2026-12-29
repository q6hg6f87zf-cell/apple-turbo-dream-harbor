import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, change, csv, daysIn, diamonds, MOST_DAYS, today, type Fan, type Sent, type Span, type Totals as All } from "../lib/home/totals";
import { findings } from "../lib/home/coach";
import { getLedger, getTotals } from "./api";
import { Fold, Icon, Mug, num } from "./bits";
import { Box, Drop } from "./fields";
import { tr } from "./lang";
import { homeZone } from "../lib/home/zone";

type Go = (place: string) => void;
type Range = Pick<Span, "from" | "to">;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || homeZone();
const lang = () => document.documentElement.lang || "en";
const say = (d: string, long = false) => new Date(`${d}T12:00:00`).toLocaleDateString(lang(), long ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" });
const hours = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`);
const CHIPS = [["7", "7 days"], ["30", "30 days"], ["month", "This month"], ["last", "Last month"], ["90", "90 days"], ["180", "180 days"], ["pick", "Pick dates"]] as const;
type Chip = (typeof CHIPS)[number][0];
function rangeOf(c: Chip, now: string): Range {
  if (c === "month") return { from: `${now.slice(0, 8)}01`, to: now };
  if (c === "last") { const end = addDays(`${now.slice(0, 8)}01`, -1); return { from: `${end.slice(0, 8)}01`, to: end }; }
  return { from: addDays(now, 1 - (Number(c) || 30)), to: now };
}
const LINES = { coins: "Coins", comments: "Comments", likes: "Likes", follows: "New followers", people: "People", peak: "Most watching", minutes: "Minutes live" } as const;
type Line = keyof typeof LINES;
const SORTS = { score: "Most engaged", coins: "Coins sent", comments: "Comments", likes: "Likes", lives: "LIVEs they came to", shares: "Shares", best: "Biggest gift", last: "Seen last" } as const;

/** Somebody's own LIVEs, added up between any two dates. Only ever shown to whoever's LIVEs they are. */
export function Totals({ open, go, start, ask }: { open(id: string): void; go: Go; /** Take these dates to Tyrone. */ ask(q: string): void; /** Where the switch is, for somebody with nothing here yet. */ start(): void }) {
  const tz = useMemo(zone, []);
  const now = useMemo(() => today(tz), [tz]);
  const [chip, setChip] = useState<Chip>("30");
  const [range, setRange] = useState<Range>(() => rangeOf("30", now));
  const [t, setT] = useState<All | null | undefined>(undefined);
  const want = useRef("");
  const days = daysIn(range.from, range.to);
  const bad = days < 1 ? "The first day has to come before the last." : days > MOST_DAYS ? `That's ${days} days. The most at once is ${MOST_DAYS}.` : "";
  const load = useCallback(async () => {
    if (bad || !range.from || !range.to) return;
    const mine = (want.current = `${range.from}|${range.to}`);
    const r = await getTotals({ ...range, tz });
    if (want.current === mine) setT((was) => r ?? was ?? null);
  }, [range, tz, bad]);
  const [every, setEvery] = useState(false);
  useEffect(() => { void load(); const i = setInterval(() => { if (!document.hidden && range.to >= now) void load(); }, 30_000); return () => clearInterval(i); }, [load, range.to, now]);
  if (t === undefined) return <p className="soft" role="status">Adding it all up.</p>;
  if (!t) return <p className="soft">Couldn't reach the totals. Try again in a moment.</p>;
  if (!t.since) return (
    <div className="nototals"><img src="/icons/live.webp" alt="" /><h3>Nothing to add up yet</h3><p>Have Tyrone watch your LIVEs and this fills in by itself: coins, comments, likes, new followers, who turned up the most, and every gift with who sent it and when.</p><button className="b pri" onClick={start}>Switch it on</button></div>
  );
  const s = t.sum;
  const busy = t.from !== range.from || t.to !== range.to;
  return (
    <div className={`totals${busy && !bad ? " busy" : ""}`}>
      <div className="chips when" role="group" aria-label="Which days">{CHIPS.map(([c, name]) => <button type="button" key={c} aria-pressed={chip === c} onClick={() => { setChip(c); if (c !== "pick") setRange(rangeOf(c, now)); }}>{name}</button>)}</div>
      {chip === "pick" && <div className="dates"><Box label="From" type="date" value={range.from} max={now} onChange={(from) => from && setRange({ ...range, from })} /><Box label="To" type="date" value={range.to} max={now} onChange={(to) => to && setRange({ ...range, to })} /></div>}
      {bad && <p className="trouble" role="alert">{bad}</p>}
      <section className="takings">
        <p translate="no">{say(t.from, true)} – {say(t.to, true)}</p>
        <strong translate="no">{num(s.coins)}</strong><span>coins sent to you</span>
        <Up now={s.coins} was={t.was?.coins} />
        {s.coins > 1 && <small>{`About ${num(diamonds(s.coins))} diamonds in your TikTok balance. TikTok doesn't publish its rate, so that's a guess at half.`}</small>}
      </section>
      <dl className="sumgrid">
        {([["LIVEs", s.lives, t.was?.lives], ["on air", s.minutes, t.was?.minutes, hours(s.minutes)], ["people", s.people, t.was?.people], ["comments", s.comments, t.was?.comments], ["new followers", s.follows, t.was?.follows], ["coins an hour", s.minutes ? Math.round((s.coins / s.minutes) * 60) : 0, t.was?.minutes ? Math.round((t.was.coins / t.was.minutes) * 60) : undefined], ["new faces", s.fresh, t.was?.fresh], ["likes", s.likes, t.was?.likes], ["shares", s.shares, t.was?.shares], ["gifts", s.gifts, t.was?.gifts], ["people who sent", s.givers, t.was?.givers], ["most watching", s.peak, t.was?.peak]] as [string, number, number | undefined, string?][]).slice(0, every ? 12 : 6).map(([name, v, was, as]) => <div key={name}><dd translate="no">{as ?? num(v)}</dd><dt>{name}</dt><Up now={v} was={was} small /></div>)}
      </dl>
      <button className="link more6" onClick={() => setEvery(!every)}>{every ? "Fewer numbers" : "Every number"}</button>
      {every && t.was && <p className="fine">{`Arrows compare with the ${days === 1 ? "day" : `${days} days`} just before.`}</p>}
      {s.lives === 0 ? <p className="soft">No LIVEs in those days.</p> : (<>
        <Standout t={t} ask={ask} />
        <Days t={t} />
        <Fold title="Your people" side={num(t.fans.length)}><Fans fans={t.fans} go={go} /></Fold>
        {s.gifts > 0 && <Fold title="Every gift" side={num(s.gifts)}><Ledger range={t} go={go} open={open} /></Fold>}
        {t.gifts.length > 0 && <Fold title="What they sent" side={num(t.gifts.length)}><ul className="giftrow">{t.gifts.slice(0, 40).map((g) => <li key={g.name}><Gift pic={g.pic} /><b translate="no">{g.name}</b><span translate="no">×{num(g.many)}</span><small><span translate="no">{num(g.coins)}</span> coins</small></li>)}</ul></Fold>}
        {t.joined.length > 0 && <Fold title="New followers" side={num(t.joined.length)}><Joined list={t.joined} go={go} /></Fold>}
        {t.week.length > 1 && <Fold title="Your best nights"><Week week={t.week} /></Fold>}
        <Fold title="Every LIVE" side={num(t.lives.length)}><Lives lives={t.lives} open={open} /></Fold>
        <Fold title="Take it with you"><Take t={t} /></Fold>
      </>)}
      <p className="fine">Counted straight from your LIVEs as they happened. Gifts to a guest or to the other side of a match are in the receipt, not in here. Only you can see this page.</p>
    </div>
  );
}
/** The few things worth knowing first, worked out from their own numbers. Tyrone takes it from there. */
function Standout({ t, ask }: { t: All; ask(q: string): void }) {
  const list = useMemo(() => findings(t), [t]);
  return (
    <>
      {list.length > 0 && <><h3>What stands out</h3><ul className="finds2">{list.map((f) => <li key={f.id} className={f.tone}><b>{f.title}</b><span>{f.body}</span></li>)}</ul></>}
      <button className="b pri wide-b" onClick={() => ask(tr(`Have a look at my LIVEs from ${t.from} to ${t.to}. What stands out, and what would you try next?`))}>Talk it through with Tyrone</button>
    </>
  );
}
function Up({ now, was, small }: { now: number; was?: number; small?: boolean }) {
  const c = change(now, was);
  if (c === null || c === 0) return null;
  return <em className={`up${c < 0 ? " down" : ""}${small ? " sm" : ""}`} translate="no"><Icon d={c > 0 ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6"} />{num(Math.abs(c))}%</em>;
}
const Gift = ({ pic }: { pic: string }) => { const [bad, setBad] = useState(false); return pic && !bad ? <img src={pic} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <img src="/icons/gift.svg" alt="" />; };

/** One bar a day, or a week when it's a long stretch. Touch one to read it. */
function Days({ t }: { t: All }) {
  const [what, setWhat] = useState<Line>("coins");
  const [at, setAt] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const bars = useMemo(() => {
    const n = daysIn(t.from, t.to);
    const by = n > 45 ? 7 : 1;
    const got = new Map(t.days.map((d) => [d.d, d]));
    return Array.from({ length: Math.ceil(n / by) }, (_, i) => {
      const from = addDays(t.from, i * by);
      const to = addDays(from, by - 1) > t.to ? t.to : addDays(from, by - 1);
      let v = 0;
      let lives = 0;
      for (let d = from; d <= to; d = addDays(d, 1)) { const x = got.get(d); if (!x) continue; v = what === "peak" ? Math.max(v, x.peak) : v + x[what]; lives += x.lives; }
      return { from, to, v, lives };
    });
  }, [t, what]);
  useEffect(() => setAt(null), [t.from, t.to]);
  const most = Math.max(1, ...bars.map((b) => b.v));
  const p = at === null ? null : bars[at];
  const label = (b: { from: string; to: string }) => (b.from === b.to ? say(b.from, true) : `${say(b.from)} – ${say(b.to)}`);
  const see = (e: { clientX: number; currentTarget: HTMLElement }) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(bars.length - 1, Math.floor(((e.clientX - b.left) / b.width) * bars.length)))); };
  const best = bars.reduce((a, b) => (b.v > a.v ? b : a), bars[0]);
  return (
    <>
      <h3>{daysIn(t.from, t.to) > 45 ? "Week by week" : "Day by day"}</h3>
      <Drop label="Show" blank={null} value={what} options={Object.entries(LINES)} onPick={(v) => setWhat(v as Line)} />
      <figure className="bars">
        <figcaption><b translate="no">{num((p ?? best).v)}</b> <span>{LINES[what]}</span><small translate="no">{label(p ?? best)}</small>{!p && best.v > 0 && <small>the best one</small>}</figcaption>
        <div role="img" aria-label={LINES[what]} onPointerMove={see} onPointerDown={see} onPointerLeave={() => setAt(null)}>{bars.map((b, i) => <i key={b.from} className={i === at ? "on" : undefined}><u style={{ height: `${b.v ? Math.max(2, (b.v / most) * 100) : 0}%` }} /></i>)}</div>
        <div className="ax" translate="no"><span>{say(t.from)}</span><span>{say(t.to)}</span></div>
      </figure>
      <button className="link" onClick={() => setTable(!table)}>{table ? "Hide the numbers" : "See the numbers"}</button>
      {table && <ul className="ins plain">{bars.filter((b) => b.lives).map((b) => <li key={b.from}><b translate="no">{label(b)}</b><span translate="no">{num(b.v)}</span></li>)}</ul>}
    </>
  );
}
function Fans({ fans, go }: { fans: Fan[]; go: Go }) {
  const [by, setBy] = useState<keyof typeof SORTS>("score");
  const [find, setFind] = useState("");
  const [most, setMost] = useState(10);
  const q = find.trim().toLowerCase().replace(/^@/, "");
  const list = useMemo(() => [...fans].sort((a, b) => (by === "last" ? b.last.localeCompare(a.last) : b[by] - a[by]) || b.score - a.score).filter((f) => (by === "score" || by === "last" || f[by] > 0) && (!q || f.name.toLowerCase().includes(q) || f.at.includes(q))), [fans, by, q]);
  const says = (f: Fan) => ([[f.coins, "coins"], [f.comments, "comments"], [f.likes, "likes"], [f.lives, f.lives === 1 ? "LIVE" : "LIVEs"], [f.shares, "shares"]] as [number, string][]).filter(([v]) => v).map(([v, w], i) => <span key={w}>{i > 0 && ", "}<span translate="no">{num(v)}</span> <span>{w}</span></span>);
  const big = (f: Fan) => (by === "last" ? say(f.last.slice(0, 10)) : num(f[by]));
  // Asked for one thing, it's that one thing. "Most engaged" and "Seen last" have nothing else to go on, so they keep the lot.
  const only = by !== "score" && by !== "last";
  const unit = (f: Fan) => (by === "score" ? "points" : by === "last" ? "" : by === "best" ? "coins" : by === "lives" ? (f.lives === 1 ? "LIVE" : "LIVEs") : ({ coins: ["coin", "coins"], comments: ["comment", "comments"], likes: ["like", "likes"], shares: ["share", "shares"] } as const)[by][f[by] === 1 ? 0 : 1]);
  return (
    <>
      
      <Drop label="Sort by" blank={null} value={by} options={Object.entries(SORTS)} onPick={(v) => { setBy(v as keyof typeof SORTS); setMost(10); }} />
      {by === "score" && <p className="fine">A point for a comment, 3 for a share, 5 for following, 5 for every LIVE they turned up to, and one for each 100 likes. Coins don't come into it.</p>}
      {fans.length > 10 && <Box label="Find a name or an @" value={find} onChange={setFind} type="search" autoComplete="off" autoCapitalize="none" />}
      <ol className="guests fans">{list.slice(0, most).map((f) => <li key={f.key}><button disabled={!f.u} onClick={() => go(`@${f.u}`)}><span className="rank" translate="no">{list.indexOf(f) + 1}</span><Mug who={f} /><span className="txt"><b translate="no">{f.name}</b><span translate="no">{f.at && `@${f.at} `}</span>{!only && <span>{says(f)}</span>}</span><span className="sums big1"><b translate="no">{big(f)}</b>{unit(f) && <small>{unit(f)}</small>}{f.fresh && <small className="new1">new</small>}</span></button></li>)}</ol>
      {!list.length && <p className="soft">{q ? "Nobody by that name." : "Nobody yet, in those days."}</p>}
      {list.length > most && <button className="b sec wide-b" onClick={() => setMost(most + 40)}>Show more</button>}
    </>
  );
}
const ORDERS = [["", "Newest first"], ["old", "Oldest first"], ["coins", "Most coins"], ["each", "Dearest gift"], ["many", "Biggest streak"]] as [string, string][];
/** Every gift by itself: who, what, how many, what it cost and when. */
function Ledger({ range, go, open }: { range: All; go: Go; open(id: string): void }) {
  const [by, setBy] = useState("");
  const [find, setFind] = useState("");
  const [rows, setRows] = useState<Sent[] | null>(null);
  const [more, setMore] = useState(false);
  const { from, to, tz } = range;
  const want = useRef("");
  const get = useCallback(async (skip: number, was: Sent[]) => { const mine = (want.current = `${from}|${to}|${by}|${find}|${skip}`); const r = await getLedger({ from, to, tz, by, find, skip }); if (want.current !== mine || !r) return; setRows([...was, ...r.sent]); setMore(r.more); }, [from, to, tz, by, find]);
  useEffect(() => { const t = setTimeout(() => void get(0, []), find ? 300 : 0); return () => clearTimeout(t); }, [get, find, range.sum.gifts]);
  if (!range.sum.gifts) return null;
  return (
    <>
      
      <Drop label="Order" blank={null} value={by} options={ORDERS} onPick={setBy} />
      <Box label="Find a person or a gift" value={find} onChange={setFind} type="search" autoComplete="off" autoCapitalize="none" />
      {rows && <ul className="ledger">{rows.map((g) => (
        <li key={g.id}><Gift pic={g.pic} />
          <span className="txt"><b translate="no">{g.name}</b><span translate="no">{g.handle && `@${g.handle}`}</span><span><b translate="no">{g.gift}{g.many > 1 && ` ×${num(g.many)}`}</b>{g.many > 1 && <> <span>{`at ${num(g.each)} each`}</span></>}</span><time translate="no">{new Date(g.at).toLocaleString(lang(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time></span>
          <span className="sums"><b translate="no">{num(g.to ? 0 : g.coins)}</b><small>{g.to ? "to a guest" : "coins"}</small></span>
          <span className="goes">{g.u && <button className="link" onClick={() => go(`@${g.u}`)}>Their page</button>}<button className="link" onClick={() => open(g.live)}>That LIVE</button></span></li>
      ))}</ul>}
      {rows && !rows.length && <p className="soft">Nothing like that.</p>}
      {more && rows && <button className="b sec wide-b" onClick={() => void get(rows.length, rows)}>Show more</button>}
    </>
  );
}
function Joined({ list, go }: { list: All["joined"]; go: Go }) {
  const [all, setAll] = useState(false);
  return (
    <>
      
      <ul className="ins">{list.slice(0, all ? 500 : 6).map((j) => <li key={j.name + j.at + j.when}>{j.u ? <button className="link" translate="no" onClick={() => go(`@${j.u}`)}>{j.name}</button> : <b translate="no">{j.name}</b>}{j.at && <a href={`https://www.tiktok.com/@${encodeURIComponent(j.at)}`} target="_blank" rel="noopener noreferrer" translate="no">@{j.at}</a>}<small translate="no">{say(j.when.slice(0, 10))}</small></li>)}</ul>
      {list.length > 6 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${num(list.length)}`}</button>}
    </>
  );
}
/** Which nights go best, on average, so a quiet Tuesday and a busy Friday can be compared fairly. */
function Week({ week }: { week: All["week"] }) {
  const most = Math.max(1, ...week.map((w) => w.coins / w.lives));
  const best = week.reduce((a, b) => (b.coins / b.lives > a.coins / a.lives ? b : a));
  const day = (wd: number) => new Date(Date.UTC(2026, 1, 1 + wd, 12)).toLocaleDateString(lang(), { weekday: "long", timeZone: "UTC" });
  return <><p className="fine">Coins in an average LIVE, by the day it started.</p><ul className="nights">{week.map((w) => <li key={w.wd} className={w === best ? "top1" : undefined}><b translate="no">{day(w.wd)}</b><i><u style={{ width: `${(w.coins / w.lives / most) * 100}%` }} /></i><span translate="no">{num(Math.round(w.coins / w.lives))}</span></li>)}</ul></>;
}
const LSORT = [["startedAt", "Newest first"], ["coins", "Most coins"], ["people", "Most people"], ["comments", "Most comments"], ["likes", "Most likes"], ["follows", "Most new followers"], ["minutes", "Longest"]] as [keyof All["lives"][number], string][];
const LUNIT: Record<string, string> = { coins: "coins", people: "people", comments: "comments", likes: "likes", follows: "new followers" };
function Lives({ lives, open }: { lives: All["lives"]; open(id: string): void }) {
  const [by, setBy] = useState<keyof All["lives"][number]>("startedAt");
  const [all, setAll] = useState(false);
  const list = [...lives].sort((a, b) => (by === "startedAt" ? b.startedAt.localeCompare(a.startedAt) : Number(b[by]) - Number(a[by])));
  return (
    <>
      
      <Drop label="Order" blank={null} value={by} options={LSORT as [string, string][]} onPick={(v) => setBy(v as keyof All["lives"][number])} />
      <ul className="rooms">{list.slice(0, all ? 400 : 6).map((l) => <li key={l.id}><button onClick={() => open(l.id)}><span className="txt"><b translate="no">{say(l.startedAt.slice(0, 10), true)}</b>{by === "startedAt" ? <span>{`${hours(l.minutes)}, ${num(l.comments)} comments, ${num(l.likes)} likes`}</span> : <span translate="no">{new Date(l.startedAt).toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" })}</span>}</span>{by === "startedAt" ? <><span className="sums"><b translate="no">{num(l.people)}</b><small>people</small></span><span className="sums"><b translate="no">{num(l.coins)}</b><small>coins</small></span></> : <span className="sums big1"><b translate="no">{by === "minutes" ? hours(l.minutes) : num(Number(l[by]))}</b>{by !== "minutes" && <small>{LUNIT[by as string]}</small>}</span>}</button></li>)}</ul>
      {list.length > 6 && <button className="link" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${num(list.length)}`}</button>}
    </>
  );
}
/** The same numbers as a file, for whoever does their books. */
function Take({ t }: { t: All }) {
  const [note, setNote] = useState("");
  const give = async (name: string, text: string) => {
    const f = new File(["\ufeff", text], name, { type: "text/csv" });
    try {
      if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] });
    } catch (e) { if ((e as Error).name === "AbortError") return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  };
  const gifts = async () => {
    setNote("Getting them together.");
    const r = await getLedger({ from: t.from, to: t.to, tz: t.tz, by: "old", find: "", skip: 0, all: true });
    setNote(!r ? "Couldn't get them. Try again in a moment." : r.more ? "That's more than 20,000 gifts, so this file has the first 20,000. Pick fewer days for the rest." : "");
    if (r) await give(`gifts ${t.from} to ${t.to}.csv`, csv(r.sent));
  };
  const lives = () => give(`lives ${t.from} to ${t.to}.csv`, [["Started (UTC)", "Minutes", "People", "Most watching", "Comments", "Likes", "New followers", "Shares", "Gifts", "Coins"], ...t.lives.map((l) => [l.startedAt, l.minutes, l.people, l.peak, l.comments, l.likes, l.follows, l.shares, l.gifts, l.coins])].map((r) => r.join(",")).join("\r\n"));
  return <><p>Files that open in Numbers, Excel or Google Sheets.</p><div className="row2"><button className="b sec" onClick={() => void gifts()}>Every gift</button><button className="b sec" onClick={() => void lives()}>Every LIVE</button></div>{note && <p className="fine" role="status">{note}</p>}</>;
}
