import { useCallback, useEffect, useRef, useState } from "react";
import type { Guest, Moment, Receipt, RoomRow } from "../lib/home/receipts.server";
import type { Home } from "../lib/home/shape";
import type { Pulse } from "../lib/squad/contract";
import { alerts, doc, getAbout, getReceipt, getRooms, isPractice, room as roomDo, type Watch } from "./api";
import { ago, Face, Figures, Fold, Icon, Mug, num, Pick } from "./bits";
import { TIKTOK } from "./content";
import { buzz } from "./sound";
import type { Engine } from "./engine";
import { useSpot } from "./spot";
import { Box, Lever } from "./fields";
import { tr } from "./lang";
import { liveLine } from "../lib/home/recap";
import { Totals } from "./Totals";
import { Page } from "./Win";
import type { FanNow } from "../lib/home/fan";
import { FanCard } from "./Fan";

type Say = Engine["say"];
type Go = (place: string) => void;
const lang = () => document.documentElement.lang || "en";
const long = (r: RoomRow) => { const m = Math.max(1, Math.round((Date.parse(r.endedAt ?? new Date().toISOString()) - Date.parse(r.startedAt)) / 60_000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const dated = (iso: string) => new Date(iso).toLocaleDateString(lang(), { weekday: "short", month: "short", day: "numeric" });

/** What's on, everything that really happened, and your own LIVE. */
export function Live({ pulse, home, eggs, claim, fan, up, say, go, ask }: { /** Not there while Brent has it switched off. */ fan?: FanNow; /** Shows them the level they've reached. */ up(): void; /** Something to take to Tyrone. */ ask(q: string): void; pulse: Pulse | null; home: Extract<Home, { state: "in" }>; /** LIVEs you were counted in and haven't claimed for. */ eggs: number; claim(): Promise<void>; say: Say; go: Go }) {
  const live = pulse?.live;
  const week = pulse?.week;
  const drop = pulse?.drop;
  const [tab, setTab] = useState<"now" | "past" | "sums" | "mine">("now");
  useSpot(`live.${tab}`);
  const [open, setOpen] = useState("");
  const [rooms, setRooms] = useState<{ brent: RoomRow[]; squad: RoomRow[]; watch: Watch } | null | undefined>(undefined);
  const load = useCallback(async () => setRooms(await getRooms()), []);
  useEffect(() => { void load(); const t = setInterval(() => { if (!document.hidden) void load(); }, 20_000); return () => clearInterval(t); }, [load]);
  if (open) return <OneRoom id={open} owner={home.owner} back={() => { setOpen(""); void load(); }} go={go} say={say} ask={ask} />;
  const on = [...(rooms?.brent ?? []), ...(rooms?.squad ?? [])].filter((r) => r.on);
  return (
    <Page className="live">
      <Pick label="LIVE" value={tab} options={[["now", "Now"], ["past", "Receipts"], ["sums", "Totals"], ["mine", "My LIVE"]]} onPick={setTab} />
      {tab === "sums" ? <Totals open={setOpen} go={go} ask={ask} start={() => setTab("mine")} /> : tab === "past" ? <Past rooms={rooms} open={setOpen} /> : tab === "mine" ? <Mine watch={rooms?.watch} rooms={rooms?.squad.filter((r) => r.mine) ?? []} open={setOpen} load={load} say={say} go={go} ask={ask} /> : (<>
      <div className={`air${live ? " on" : ""}`}>
        <img src="/icons/live.webp" alt="" />
        <h3>{live ? "Brent is LIVE" : "Nobody's on the air"}</h3>
        <p>{live ? `Started ${ago(live.startedAt)}. Come say hi.` : "The porch light's off. Flip the switch below and you'll know the second it's on."}</p>
        {live && (live.counted ? <Figures items={[["watching", live.viewers], ["likes", live.likes], ["comments", live.comments]]} /> : <p>Nobody's counting this one, so just come hang out.</p>)}
        <a className={live ? "b on-air" : "b sec"} href={live ? `${TIKTOK}/live` : TIKTOK} target="_blank" rel="noopener noreferrer">{live ? <><i />Watch on TikTok</> : "Brent on TikTok"}</a>
      </div>
      {on.length > 0 && <><h3>On right now</h3><ul className="rooms">{on.map((r) => <Row key={r.id} r={r} open={setOpen} />)}</ul></>}
      {(drop || eggs > 0) && <div className="stack"><button className="b pri" onClick={() => void (eggs && !drop ? claim() : go("club"))}>{drop ? "An egg drop is open" : `Claim ${eggs === 1 ? "an egg" : `${eggs} eggs`} for showing up`}</button></div>}
      {fan && !home.owner && <FanCard fan={fan} linked={!home.claim} up={up} />}
      <h3>Know when he's LIVE</h3>
      <Alerts say={say} />
      {home.claim ? (
        <>
          <h3>Make your LIVEs count</h3>
          <p>Type this in the chat next time Brent's LIVE. It proves that TikTok is yours, and your points land here.</p>
          <CodeLine code={home.claim} />
          <p className="fine">Copy it now and it's ready to paste the second you're in there. It works once, so keep it to yourself until then.</p>
        </>
      ) : null}
      {week && week.people > 0 && <><h3>This week</h3><Figures items={[["people", week.people], ["comments", week.comments], [week.lives === 1 ? "LIVE" : "LIVEs", week.lives]]} /></>}
      <Fold title="Showing up pays"><dl className="facts tall"><div><dt>An egg and 10 dust</dt><dd>For every LIVE you say something in.</dd></div><div><dt>Egg drops</dt><dd>20 minutes in, then every hour he's on.</dd></div><div><dt>Moon Points</dt><dd>They move you up the Standings and unlock the best paint.</dd></div></dl></Fold>
      </>)}
    </Page>
  );
}


/** What somebody's called is left just as it is. When TikTok never said who it was, that part's ours, so it's translated. */
const named = (n: string) => (n === "Somebody private" ? undefined : "no");
function Row({ r, open }: { r: RoomRow; open(id: string): void }) {
  return (
    <li><button onClick={() => open(r.id)}>
      <span className={`who${r.on ? " on" : ""}`}>{r.mini ? <Face u={r.u ?? ""} face={r.face} mini={r.mini} /> : <img className="mug" src="/icons/live.webp" alt="" />}</span>
      <span className="txt"><b><span translate="no">{r.name}</span>{r.on && <em>LIVE</em>}</b><span translate="no">{dated(r.startedAt)}, {long(r)}</span></span>
      <span className="sums"><b translate="no">{num(r.people)}</b><small>people</small></span><span className="sums"><b translate="no">{num(r.coins)}</b><small>coins</small></span>
    </button></li>
  );
}
function Past({ rooms, open }: { rooms: { brent: RoomRow[]; squad: RoomRow[] } | null | undefined; open(id: string): void }) {
  if (rooms === undefined) return <p className="soft" role="status">Digging out the receipts.</p>;
  if (!rooms) return <p className="soft">Couldn't reach the receipts. Try again in a moment.</p>;
  return (
    <>
      <p>Every LIVE Tyrone watched: who came, what they said and what they sent. Tap one.</p>
      <h3>Brent's LIVEs</h3>
      {rooms.brent.length ? <ul className="rooms">{rooms.brent.map((r) => <Row key={r.id} r={r} open={open} />)}</ul> : <p className="soft">The first one lands here next time he's LIVE.</p>}
      <h3>The squad's LIVEs</h3>
      {rooms.squad.length ? <ul className="rooms">{rooms.squad.map((r) => <Row key={r.id} r={r} open={open} />)}</ul> : <p className="soft">Nobody's switched theirs on yet. Yours could be first, under My LIVE.</p>}
    </>
  );
}
/** In their own words, so his advice fits the LIVEs they're really doing. */
function AboutMine({ ask }: { ask(q: string): void }) {
  const [was, setWas] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => { void getAbout().then((a) => { if (a !== null) { setWas(a); setText(a); } }); }, []);
  if (was === null) return null;
  return (
    <>
      <h3>Tell Tyrone about your LIVEs</h3>
      <label className="paper"><b>What they're like</b><span>What you do, who turns up, what you're after, and anything you won't do. Only he reads it.</span><textarea translate="no" rows={5} maxLength={2000} value={text} onChange={(e: { target: { value: string } }) => { setText(e.target.value); setNote(""); }} placeholder={tr("I play guitar and take requests, most nights around nine. I'd like more people talking. I never beg for gifts.")} /></label>
      {note && <p className="fine" role="status">{note}</p>}
      <div className="row2"><button className="b pri" disabled={text === was} onClick={async () => { const r = await doc({ about: text }); if (r.ok) setWas(text); setNote(r.ok ? "He's read it." : "That didn't save. Try again in a moment."); }}>Save it</button><button className="b sec" disabled={!was || text !== was} onClick={() => ask(tr("You've read what my LIVEs are like. Going by that and my numbers, how can I make them better?"))}>Ask him for ideas</button></div>
    </>
  );
}
/** The comment that proves a TikTok's theirs, with a button so it's already on their clipboard when they go LIVE. */
function CodeLine({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  const line = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 2600); return () => clearTimeout(t); }, [done]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`moon ${code}`); setDone(true); buzz(12); } catch {
      // Some in-app browsers won't let a page copy. Picking it out leaves them one tap from doing it themselves.
      if (line.current) getSelection()?.selectAllChildren(line.current);
    }
  };
  return <div className="codeline"><p className="readout key" translate="no"><span ref={line}>moon {code}</span></p><button className={`b ${done ? "sec" : "pri"}`} onClick={() => void copy()}><Icon d={done ? "M5 12.500l4.500 4.500L19 7.500" : "M9 9h10v10H9zM5 15V5h10"} /><span role="status">{done ? "Copied" : "Copy it"}</span></button></div>;
}
const EARS: Record<string, string> = { nokey: "", new: "Ready. He's on his way over to look.", listening: "You're LIVE and he's watching.", next: "You're LIVE and he's watching.", shift: "You're LIVE and he's watching.", relieved: "You're LIVE and he's watching.", off: "Ready and waiting. You weren't LIVE last time he looked.", ended: "Your last LIVE is saved below.", badkey: "TikTok's turning him away right now. Brent can fix that.", busy: "He's watching as many LIVEs as he can right now.", lost: "The line to TikTok dropped. He'll try again shortly.", claim: "He can see you, but he needs that code first." };
function Mine({ watch, rooms, open, load, say, go, ask }: { ask(q: string): void; watch?: Watch; rooms: RoomRow[]; open(id: string): void; load(): Promise<void>; say: Say; go: Go }) {
  const [note, setNote] = useState("");
  if (!watch) return <p className="soft" role="status">Warming up the antenna.</p>;
  // His own LIVEs have had somebody listening since the day the site opened.
  if (watch.always) return <><h3>Tyrone's already on it</h3><p>He watches every LIVE you do, by itself. There's nothing to switch on, and no code to type for that.</p><AboutMine ask={ask} /></>;
  const state = !watch.proven && ["listening", "next", "shift", "relieved"].includes(watch.state) ? "claim" : watch.state;
  const flip = async (on: boolean) => {
    const r = await roomDo({ watch: on });
    setNote(r.ok ? "" : ({ nokey: "Brent hasn't plugged in the TikTok connector yet, so this can't start.", tiktok: "Add your TikTok handle first, under You.", full: "Tyrone's watching as many LIVEs as he can right now. Try again later." }[r.error] ?? "That didn't take. Try again in a moment."));
    if (r.ok) say(on ? "I'll keep an eye on it, partner." : "Eyes off, partner.", "nod");
    await load();
  };
  return (
    <>
      <h3>Have Tyrone watch your LIVE</h3>
      <p>Same as he does for Brent: every comment, gift, like, share and new follower, and who showed up. It all adds up under Totals. It doesn't add to the Moon Standings.</p>
      <Lever on={watch.on} flip={(on) => void flip(on)}>Watch my LIVEs{watch.host && <> <span translate="no">(@{watch.host})</span></>}</Lever>
      {note && <p className="trouble" role="alert">{note}</p>}
      {!watch.host && <div className="stack"><button className="b sec" onClick={() => go("you")}>Add my TikTok</button></div>}
      {watch.on && !watch.proven && watch.code && (
        <>
          <p>The first time, prove it's you: type this in your own chat while you're LIVE.</p>
          <CodeLine code={watch.code} />
          <p className="fine">Copy it before you go LIVE, then paste it in your chat once you're on. Nothing's kept until he sees it. After that you're set for good.</p>
        </>
      )}
      {watch.on && EARS[state] && <p className="fine" role="status">{EARS[state]}</p>}
      {watch.on && !["listening", "next", "relieved"].includes(watch.state) && <button className="b pri wide-b" onClick={() => void flip(true)}>I'm LIVE right now</button>}
      {watch.on && watch.proven && <p className="fine">It stays on until you switch it off. He looks for you every ten minutes or so, and that button brings him straight over.</p>}
      {watch.on && <p className="fine">Everybody in the squad can see its receipts. Tell your viewers Tyrone's in the room. You can delete any LIVE afterwards.</p>}
      <p className="fine">Running a loveaway? Start one in <button className="link" onClick={() => go("draws")}>Draws</button> and gifts from your LIVE can fill the list by themselves.</p>
      <AboutMine ask={ask} />
      {rooms.length > 0 && <><h3>Your LIVEs so far</h3><ul className="rooms">{rooms.map((r) => <Row key={r.id} r={r} open={open} />)}</ul></>}
    </>
  );
}

/** One LIVE, start to finish. While it's on, it fills itself in. */
function OneRoom({ id, owner, back, go, say, ask }: { ask(q: string): void; id: string; owner: boolean; back(): void; go: Go; say: Say }) {
  const [d, setD] = useState<Receipt | null | undefined>(undefined);
  const [kind, setKind] = useState<"" | "c" | "g" | "f" | "s">("");
  const [find, setFind] = useState("");
  const [by, setBy] = useState<By>("");
  const [who, setWho] = useState("");
  const [many, setMany] = useState(10);
  const [older, setOlder] = useState<Moment[]>([]);
  const [more, setMore] = useState(false);
  const [sure, setSure] = useState(false);
  const want = useRef("");
  want.current = `${kind}|${find}|${by}|${who}|${many}`;
  const live = d?.room.on ?? false;
  const load = useCallback(async () => {
    const mine = `${kind}|${find}|${by}|${who}|${many}`;
    const r = await getReceipt(id, { kind, find, by, who: who.trim(), many });
    if (want.current !== mine) return;
    setD((was) => r ?? was ?? null);
    if (r) setMore(r.more);
  }, [id, kind, find, by, who, many]);
  useEffect(() => setOlder([]), [id, kind, find]);
  useEffect(() => { const t = setTimeout(() => void load(), find || who ? 300 : 0); return () => clearTimeout(t); }, [load, find, who]);
  useEffect(() => { if (!live) return; const t = setInterval(() => { if (!document.hidden) void load(); }, 6000); return () => clearInterval(t); }, [live, load]);
  const Back = <button className="b sec backto" onClick={back}><Icon d="M15 5l-7 7 7 7" />All LIVEs</button>;
  if (d === undefined) return <Page className="live">{Back}<p className="soft" role="status">Unrolling the receipt.</p></Page>;
  if (!d) return <Page className="live">{Back}<p className="soft">That one isn't here any more.</p></Page>;
  const r = d.room;
  const seen = new Set(d.moments.map((m) => m.id));
  const feed = [...d.moments, ...older.filter((m) => !seen.has(m.id))];
  // What's on the page now is put in order straight away. The full answer lands a moment later.
  const guests = by ? d.guests.filter((g) => g[by] > 0).sort((a, b) => b[by] - a[by]) : d.guests;
  const next = async () => { const last = feed.at(-1); if (!last) return; const g = await getReceipt(id, { kind, find, before: last.at }); if (!g) return; setOlder([...older, ...g.moments]); setMore(g.more); };
  return (
    <Page className="live receipt">
      {Back}
      <header className="rhead"><span className={`who${r.on ? " on" : ""}`}>{r.mini ? <Face u={r.u ?? ""} face={r.face} mini={r.mini} /> : <img className="mug" src="/icons/live.webp" alt="" />}</span><div><h3 translate="no">{r.name}</h3><p translate="no">{dated(r.startedAt)}, {long(r)}</p></div>{r.on && <em>LIVE</em>}</header>
      <Figures items={[...(r.on ? [["watching now", r.viewers] as [string, number]] : []), ["most at once", r.peak], ["people", r.people], ["comments", r.comments], ["likes", r.likes], ["gifts", r.gifts], ["coins", r.coins], ["new follows", r.follows], ["shares", r.shares]]} />
      {d.crowd.length > 2 && <Crowd points={d.crowd} />}
      <div className="stack"><button className="b pri" onClick={() => ask(liveLine(tr("Give me a recap of this LIVE."), r.id))}>Get Tyrone's recap</button></div>
      <h3>Who showed up</h3>
      <div className="kinds"><Pick label="Show" value={by} options={[["", "Everything"], ["comments", "Comments"], ["coins", "Gifts"], ["likes", "Likes"], ["shares", "Shares"], ["follows", "Follows"]]} onPick={(v) => { setBy(v); setMany(10); }} /></div>
      {(r.people > 12 || who) && <Box label="Find somebody" value={who} onChange={setWho} type="search" autoComplete="off" autoCapitalize="none" />}
      {guests.length ? <ol className="guests">{guests.slice(0, many).map((g, i) => <One key={g.key + g.name} g={g} n={i + 1} by={by} go={go} />)}</ol> : <p className="soft">{who ? "Nobody by that name in this one." : by ? NONE[by] : "Nobody yet."}</p>}
      {(d.guestsMore || guests.length > many) && <button className="b sec wide-b" onClick={() => setMany(many < 60 ? 60 : many + 100)}>Show more people</button>}
      {many > 10 && <button className="link" onClick={() => setMany(10)}>Just the top ten</button>}
      {d.sent && <p className="fine">{d.sent.shut ? `${num(d.sent.shut)} of the people here ${d.sent.shut === 1 ? "has" : "have"} a private TikTok. Only you can see that.` : "Nobody here had a private TikTok, as far as TikTok says. Only you can see that."}{d.sent.loose > 0 && <> <span>{`TikTok left the number off ${num(d.sent.loose)} of ${num(d.sent.said)} comments. They're all still in here.`}</span></>}</p>}
      {d.gifts.length > 0 && <><h3>What was sent</h3><ul className="gifts">{d.gifts.map((g) => <li key={g.name}>{g.pic && <img src={g.pic} alt="" loading="lazy" referrerPolicy="no-referrer" />}<b translate="no">{g.name}</b><span translate="no">×{num(g.many)}</span><small><span translate="no">{num(g.coins)}</span> coins</small></li>)}</ul></>}
      <h3>As it happened</h3>
      <Box label="Find a word or a name" value={find} onChange={setFind} type="search" autoComplete="off" />
      <div className="kinds"><Pick label="Show" value={kind} options={[["", "All"], ["c", "Comments"], ["g", "Gifts"], ["f", "Follows"], ["s", "Shares"]]} onPick={setKind} /></div>
      {feed.length ? <ul className="tape">{feed.map((m) => (
        <li key={m.id} className={`m-${m.kind}`}>
          <time translate="no">{new Date(m.at).toLocaleTimeString(lang(), { hour: "numeric", minute: "2-digit" })}</time>
          <p>{m.u ? <button className="link" translate="no" onClick={() => go(`@${m.u}`)}>{m.name}</button> : <b translate={named(m.name)}>{m.name}</b>}{m.host && <em>Host</em>} {m.kind === "c" ? <span translate="no">{m.body}</span> : m.kind === "g" ? <><span>sent</span> <b translate="no">{m.body}{m.many > 1 ? ` ×${num(m.many)}` : ""}</b> <small translate="no">{num(m.coins)}</small></> : m.kind === "f" ? <span>followed</span> : <span>shared it</span>}</p>
        </li>
      ))}</ul> : <p className="soft">Nothing like that in this one.</p>}
      {more && <button className="b sec wide-b" onClick={() => void next()}>Earlier</button>}
      <p className="fine">Straight from TikTok as it happened. If the line dropped for a moment, those seconds are missing.</p>
      {Boolean(d.theirs) && <p className="fine">{`TikTok's own counter for this LIVE last said ${num(d.theirs!)}. We counted ${num(r.coins)}. Only you can see this line.`}</p>}
      {(r.mine || (owner && r.name === "Brent")) && !r.on && <div className="stack"><button className="b sec bad" onClick={async () => { if (!sure) return setSure(true); await roomDo({ drop: r.id }); say("Shredded, partner.", "nod"); back(); }}>{sure ? "Delete this receipt, for good?" : "Delete this receipt"}</button></div>}
    </Page>
  );
}
type By = "" | "coins" | "comments" | "likes" | "shares" | "follows";
const NONE: Record<Exclude<By, "">, string> = { coins: "No gifts in this one.", comments: "Nobody's said anything yet.", likes: "No likes in this one.", shares: "Nobody shared this one.", follows: "No new followers in this one." };
const UNIT: Record<Exclude<By, "">, [string, string]> = { coins: ["coin", "coins"], comments: ["comment", "comments"], likes: ["like", "likes"], shares: ["share", "shares"], follows: ["followed", "followed"] };
/** One person. With a category picked it's that number and nothing else; without one it's all of them. */
function One({ g, n, by, go }: { g: Guest; n: number; by: By; go: Go }) {
  const what = by ? [] : [[g.coins, g.coins === 1 ? "coin" : "coins"], [g.comments, g.comments === 1 ? "comment" : "comments"], [g.likes, g.likes === 1 ? "like" : "likes"], [g.shares, g.shares === 1 ? "share" : "shares"]].filter(([v]) => v) as [number, string][];
  return (
    <li className={g.me ? "me" : undefined}><button disabled={!g.u} onClick={() => go(`@${g.u}`)}>
      <span className="rank" translate="no">{n}</span><Mug who={g} />
      <span className="txt"><b translate={named(g.name)}>{g.name}</b>{g.at && <span translate="no">@{g.at}</span>}{!by && <span>{what.map(([v, w], i) => <span key={w}>{i > 0 && ", "}<span translate="no">{num(v)}</span> <span>{w}</span></span>)}{g.follows > 0 && <span>{what.length > 0 && ", "}<span>followed</span></span>}{!what.length && !g.follows && <span>watched</span>}</span>}</span>
      {by && <span className="sums big1">{by !== "follows" && <b translate="no">{num(g[by])}</b>}<small>{UNIT[by][g[by] === 1 ? 0 : 1]}</small></span>}
    </button></li>
  );
}
/** How many were watching, minute by minute. */
function Crowd({ points }: { points: [number, number][] }) {
  const [at, setAt] = useState<number | null>(null);
  const end = Math.max(1, points.at(-1)![0]);
  const most = Math.max(1, ...points.map((p) => p[1]));
  const x = (m: number) => (m / end) * 100;
  const y = (v: number) => 38 - (v / most) * 34;
  const line = points.map(([m, v], i) => `${i ? "L" : "M"}${x(m).toFixed(2)} ${y(v).toFixed(2)}`).join("");
  const p = at === null ? null : points[at];
  const see = (e: { clientX: number; currentTarget: HTMLElement }) => { const b = e.currentTarget.getBoundingClientRect(); const m = ((e.clientX - b.left) / b.width) * end; let best = 0; points.forEach((q, i) => { if (Math.abs(q[0] - m) < Math.abs(points[best][0] - m)) best = i; }); setAt(best); };
  return (
    <figure className="watchers">
      <figcaption>{p ? <><b translate="no">{num(p[1])}</b> <span>watching</span>, <span translate="no">{p[0]} min</span></> : <>People watching. The most at once was <b translate="no">{num(most)}</b>.</>}</figcaption>
      <div role="img" aria-label="People watching over time" onPointerMove={see} onPointerDown={see} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d={`${line}L100 40L0 40Z`} className="fill" /><path d={line} className="line" vectorEffect="non-scaling-stroke" />{p && <path d={`M${x(p[0])} 0V40`} className="now" vectorEffect="non-scaling-stroke" />}</svg>
      </div>
      <div className="ax" translate="no"><span>0 min</span><span>{end} min</span></div>
    </figure>
  );
}

/** "Brent's LIVE", on this phone or computer. */
function Alerts({ say }: { say: Say }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    void navigator.serviceWorker?.getRegistration("/holler.js").then(async (r) => setOn(Boolean(await r?.pushManager?.getSubscription()))).catch(() => setOn(false));
  }, []);
  const flip = async (want: boolean) => {
    setNote("");
    const apple = /iPhone|iPad/.test(navigator.userAgent);
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return setNote(apple ? "On iPhone and iPad, add this site to your Home Screen first (Share, then Add to Home Screen). Open it from there and flip this again." : "This browser can't take alerts, partner. Try Chrome, Edge, Firefox or Safari.");
    if (isPractice()) return setNote("Alerts need the real site. This is the practice copy.");
    try {
      const reg = await navigator.serviceWorker.register("/holler.js");
      await navigator.serviceWorker.ready;
      const had = await reg.pushManager.getSubscription();
      if (!want) {
        if (had) {
          await alerts({ off: had.endpoint });
          await had.unsubscribe();
        }
        return setOn(false);
      }
      if ((await Notification.requestPermission()) !== "granted") return setNote("Your browser has alerts blocked for this site. Allow them in its settings, then try again.");
      const k = await alerts();
      if (!k.ok) throw new Error(k.error);
      const raw = atob(String(k.key).replace(/-/g, "+").replace(/_/g, "/"));
      const sub = had ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) }));
      const r = await alerts({ on: sub.toJSON() });
      if (!r.ok) throw new Error(r.error);
      setOn(true);
      say("I'll holler, partner. Loud.", "cheer");
    } catch {
      setNote("That didn't take. Try again in a moment.");
    }
  };
  return <><Lever on={on === true} flip={(w) => void flip(w)}>Holler at me when Brent goes LIVE</Lever>{note && <p className="fine" role="status">{note}</p>}</>;
}

