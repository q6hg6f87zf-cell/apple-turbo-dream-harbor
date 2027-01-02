import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { countryName, flagOf } from "../lib/home/places";
import { FONTS, GAME_LINKS, GAMES, INKS, LINKS, SOCIALS, type Folk, type Font, type Game, type Look, type Mini, type Page, type Social } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import type { Move } from "../scene/world.js";
import { change, flagFace, getFolks, getPage, onPage } from "./api";
import { HABITS } from "../lib/home/habits";
import { ago, Called, EYE, Face, Gazing, HabitPic, Icon, MiniPic, num, plate } from "./bits";
import { BRANDS } from "./brands";
import { Driving, trackName, useDriving, WHEEL } from "./Drive";
import { Air } from "./Flair";
import { critter } from "../lib/home/goods";
import { SquadCard } from "./cards";
import { Bloom, GardenVisit } from "./Garden";
import { Box, GAME_NAME, SOCIAL_NAME } from "./fields";
import { tr } from "./lang";
import { Duo, useCompany } from "./Together";
import type { Playground as World } from "../scene/play.js";
import { Ground, Meaning } from "./Playground";
import { WallScreen } from "./Wall";
import { boardPicture, door, useWall } from "./walls";
import { RoleTag } from "./Looks";
import { LanternYard, TieBar } from "./Lanterns";
import { FanTag } from "./Fan";
import { GiveDust } from "./Bonus";
import { GiveRoles } from "./Roles";
import { Signs } from "./Stars";
import { MOON, pick } from "./voice";

type Say = (line: string, move?: Move | "go" | null) => void;
export const FONT_NAME: Record<Font, string> = { moon: "Moon", pacifico: "Surf", dancing: "Ribbon", kaushan: "Brush", caveat: "Handwritten", lobster: "Diner", playfair: "Classic", righteous: "Neon", grandstander: "Bubble", bungee: "Marquee", elite: "Typewriter" };

/** Their name in lights, over whatever they've built. */
const Sign = ({ look, name }: { look: Look; name: string }) => <div className={`sign f-${look.font} k-${look.ink}`}><strong translate="no" style={{ "--n": Math.max(6, name.length) } as CSSProperties}>{name}</strong>{look.motto && <span translate="no">{look.motto}</span>}</div>;

/** Their bulletin board, small. Tap it and it fills the screen. */
function Pinned({ who, me, open }: { who: string; me: boolean; open(): void }) {
  const wall = useWall(who);
  const c = useRef<HTMLCanvasElement>(null);
  const w = wall && wall !== "stuck" ? wall : null;
  useEffect(() => { if (!w) return; let old = false; void boardPicture(w, w.board, 760).then((p) => { const x = c.current?.getContext("2d"); if (old || !x) return; x.canvas.width = p.width; x.canvas.height = p.height; x.drawImage(p, 0, 0); }).catch(() => undefined); return () => { old = true; }; }, [w]);
  return <section className="slab wallpin"><h3>Bulletin board</h3><button aria-label={me ? "Open your board" : "Open their board"} onClick={open}><canvas ref={c} width={560} height={685} aria-hidden="true" /></button></section>;
}
export function PorchPage({ who, mini, refresh, owner = false, say, go, onSky, children }: { who: string; /** Their own Georgie. */ mini: Mini; /** Something about them has changed, like who they've blocked. */ refresh(): void; /** Whether it's Brent looking. */ owner?: boolean; /** Shown under Tyrone's own page. */ children?: ReactNode; say: Say; go(place: string): void; onSky(sky: string): void }) {
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [trouble, setTrouble] = useState("");
  const [flagged, setFlagged] = useState("");
  const [wall, setWall] = useState(false);
  const [plot, setPlot] = useState(false);
  const [spoken, setSpoken] = useState<Parameters<typeof Meaning>[0]["s"]>(null);
  const load = useCallback(async () => setPage(await getPage(who)), [who]);
  // While your Georgie's over there, whatever either of you starts happens on both screens.
  const [world, setWorld] = useState<World | null>(null);
  const [doing, setDoing] = useState("");
  const [won, setWon] = useState("");
  const [indoors, setIndoors] = useState(false);
  const { all: company, start } = useCompany(who, page?.out === "here", world);
  // Their place, on the whole screen: near enough to walk about in, and to take the wheel.
  const [roam, setRoam] = useState(false);
  const [looking, setLooking] = useState(false);
  const wheel = useDriving((i) => trackName(who, page?.look.lines[i]?.p));
  const wide = (on: boolean) => { setRoam(on); setLooking(false); if (!on) world?.gaze(false); world?.wide(on); };
  useEffect(() => { if (!roam) return; const out = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); wide(false); } }; addEventListener("keydown", out, true); return () => removeEventListener("keydown", out, true); }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setRoam(false); setLooking(false); }, [who]);
  useEffect(() => {
    setPage(undefined);
    void load();
  }, [load]);
  useEffect(() => { onSky(page?.look.sky ?? ""); }, [page?.look.sky, onSky]);
  if (page === undefined) return <section><p className="soft" role="status">Knocking.</p></section>;
  if (!page) return <section><p>Nobody by that name lives here, partner. They may have changed it, or packed up.</p><div className="stack"><button className="b sec" onClick={() => go("folks")}>See who's around</button></div></section>;
  const { look } = page;
  const mine = page.out === "here" ? company?.callers.find((x) => page.guests.some((y) => y.u === x.u) && x.u === company.callers[0].u) : undefined;
  const where = [page.from.city, page.from.region, page.from.country && countryName(page.from.country)].filter(Boolean).join(", ");
  const act = async (body: object, line: string, move: Move) => {
    setTrouble("");
    const r = await onPage(body);
    if (!r.ok) return setTrouble(r.error === "text" ? "Keep it to words, partner. No links on the porch post." : r.error === "slow down" ? "That's plenty of notes for one day." : "That didn't stick. Try again in a moment."), false;
    say(line, move);
    await load();
    return true;
  };
  return (
    <section className={`page p-${look.flair.panel}`}>
      <div className={`yard${roam ? " stepin" : ""}${wheel.on ? " wheeling" : ""}`}>
        <Ground who={page.me ? "" : page.username} onWorld={setWorld} onTold={(e) => { wheel.hear(e); if (e.busy !== undefined) { setDoing(e.busy); if (e.busy) setWon(""); } if (e.won) setWon(e.won); if (e.inside !== undefined) setIndoors(e.inside); if (!e.board) return; if (page.me) { door.open = true; go("play"); } else setWall(true); }} look={look} herd={look.herd[0] === "none" ? [] : look.herd} kin={page.kin} named={page.named} visitors={page.guests} pals={look.pet ? [look.pet] : []} habits={page.habits} away={Boolean(page.trip)} mine={page.me} scrolls up={0.2} onSpoken={setSpoken}>
          {world && !wheel.on && !looking && <div className="yardkeys">
            {roam ? <>
              {(mine || !page.trip) && <button className="stepup" onClick={() => world.drive(true, mine && !page.me ? mine.u : undefined)}><Icon d={WHEEL} /><span>Drive</span></button>}
              {!indoors && <button onClick={() => { setLooking(true); world.gaze(true); }}><Icon d={EYE} /><span>Look around</span></button>}
              {look.lines.some((l) => l.k === "chime") && !indoors && !page.trip && <button onClick={() => world.ride()}><Icon d="M9 18V6l10-2.500v12M9 18a2.600 2.600 0 1 1-2.600-2.600A2.600 2.600 0 0 1 9 18zM19 15.500a2.600 2.600 0 1 1-2.600-2.600 2.600 2.600 0 0 1 2.600 2.600z" /><span>{page.me ? "Play my stones" : "Play their stones"}</span></button>}
            </> : <button className="stepup" onClick={() => wide(true)}><Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /><span>{page.me ? "Full screen" : "Step in"}</span></button>}
            {look.home.on && <button className="goin" aria-pressed={indoors} onClick={() => world.inside(!indoors)}><Icon d="M4 11.500L12 4.500l8 7M6 10v10h12V10M10 20v-6h4v6" /><span>{indoors ? "Back outside" : "Go inside"}</span></button>}
          </div>}
          {roam && !wheel.on && <button className="leave4" aria-label="Back to the page" onClick={() => wide(false)}><Icon d="M5 5l14 14M19 5L5 19" /></button>}
          {roam && looking && <Gazing done={() => { setLooking(false); world?.gaze(false); }} />}
          {wheel.on && world && <Driving world={world} state={wheel} done={() => world.drive(false)} />}
        </Ground>
        {!wheel.on && !looking && <Sign look={look} name={page.name} />}
        <Meaning s={spoken} />
      </div>
      {mine && (page.trip ? <p className="fine mid">{`${page.name}'s Georgie is out, so yours is keeping the place warm.`}</p> : <section className="slab duoslab"><Duo c={mine} name={page.name} title={`Your Georgie and ${page.name}'s`} watching={Boolean(company?.host)} doing={doing} won={won === "host" ? `${page.name}'s Georgie won.` : won === mine.u ? "Your Georgie won." : won ? "Somebody else's Georgie won." : ""} start={(k) => start(mine.u, k)} /></section>)}
      {page.trip && <p className="fine mid">{`Georgie's out: ${tr(placeName(page.trip))}`}</p>}
      <Air fx={look.flair.fx} />
      <section className="slab ident">
        <div className="idtop">
          {page.username === "tyrone" ? <img className="mug" src="/icons/tyrone.webp" alt="" /> : <Face u={page.username} face={page.face} mini={look.mini} />}
          <div><b className={plate(look.ink, look.mini)} translate="no">{page.name}</b><span><span translate="no">@{page.username}</span>{page.owner && <em>Founder</em>}</span></div>
        </div>
        {(page.roles.length > 0 || page.fan) && <p className="worn">{page.fan && <FanTag fan={page.fan} />}{page.roles.map((r) => <RoleTag key={r.n} n={r.n} c={r.c} />)}</p>}
        {owner && !page.owner && page.username !== "tyrone" && <div className="fromdesk"><GiveRoles who={page.username} done={load} /><GiveDust who={page.username} /></div>}
        {look.about && <p className="about" translate="no">{look.about}</p>}
        {page.me && page.digest && <div className="about"><b>Today's digest from Tyrone</b><small> {page.digest.day}</small><p translate="no" style={{ whiteSpace: "pre-line" }}>{page.digest.text}</p></div>}
        {page.me && page.recap && <div className="about"><b>Your week, from Tyrone</b><small> {page.recap.day}</small><p translate="no" style={{ whiteSpace: "pre-line" }}>{page.recap.text}</p></div>}
        {page.me ? <div className="row2"><button className="b pri" onClick={() => go("style")}>Style my page</button><button className="b sec" onClick={() => go("play")}>Open my playground</button></div>
          : page.username !== "tyrone" && page.tie !== "blocked" && <div className="row2"><button className="b pri" disabled={page.fived} onClick={() => void act({ do: "five", who }, pick("five", MOON.five), "wave")}>{page.fived ? "High five given" : "High five"}</button>{!page.out && <button className="b sec" onClick={() => void act({ do: "visit", who }, "Georgie's gone over to say hello. He found some dust on the way.", "cheer")}>Send my Georgie over</button>}</div>}
        {page.tie && !page.me && page.username !== "tyrone" && <TieBar u={page.username} name={page.name} tie={page.tie} mine={mini} owner={page.owner} say={say} go={go} changed={() => { void load(); refresh(); }} />}
        {!page.me && page.out && <p className="soft">{page.out === "here" ? "Your Georgie's here until midnight. There's plenty for the two of them to do, up by the playground." : "Your Georgie's out visiting somebody else today."}</p>}
      </section>
      {page.username !== "tyrone" && <Pinned who={page.me ? "" : page.username} me={page.me} open={() => { if (page.me) { door.open = true; go("play"); } else setWall(true); }} />}
      {wall && !page.me && <WallScreen who={page.username} owner={owner} say={say} go={go} close={() => setWall(false)} />}
      {page.habits && page.habits.length > 0 && <section className="slab"><h3>{page.me ? "What your Georgie's like" : `What ${page.name}'s Georgie is like`}</h3><ul className="quirkrail">{page.habits.map((q) => <li key={q.id} style={{ "--h1": HABITS[q.id].hue[0], "--h2": HABITS[q.id].hue[1] } as CSSProperties}><button disabled={Boolean(page.trip) || !world} onClick={() => { if (world?.habit(q.id)) document.querySelector(".yard")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block: "start" }); }}><HabitPic q={q} mini={look.mini} /><b>{HABITS[q.id].name}</b><small>{HABITS[q.id].does}</small></button></li>)}</ul>{!page.trip && <p className="fine">Tap one and he'll do it.</p>}</section>}
      {page.guests.length > 0 && <section className="slab callers"><b>Stopping by today</b><ul>{page.guests.map((g) => <li key={g.u}><button onClick={() => go(`@${g.u}`)}><MiniPic mini={g.mini} kind="full" px={200} /><span>{`${g.name}'s Georgie`}</span></button></li>)}</ul></section>}
      {page.garden && !page.me && <section className="slab plotlink"><span className="bunch" aria-hidden="true">{[...new Set([...page.garden.trees, ...page.garden.beds].filter((b) => b?.bloom).map((b) => b!.k))].slice(0, 4).map((k) => <Bloom key={k} id={k} />)}</span><div><h3>{`${page.name}'s garden`}</h3><p>{![...page.garden.beds, ...page.garden.trees].some(Boolean) ? "Freshly dug, and nothing in it yet." : page.garden.dry ? "Some of it could do with a drink." : "It's looking lovely."}</p><button className="b sec" onClick={() => setPlot(true)}>Have a look round</button></div></section>}
      {plot && page.garden && <GardenVisit who={page.username} name={page.name} garden={page.garden} mini={look.mini} close={() => setPlot(false)} done={() => void load()} />}
      <Details page={page} where={where} />
      {Object.keys(page.links).length > 0 && (
        <section className="slab">
          <h3>{page.me ? "Find me" : `Where to find ${page.name}`}</h3>
          {(["Socials", "Games"] as const).map((k) => { const keys = (k === "Socials" ? SOCIALS : GAMES).filter((s) => page.links[s]); return keys.length > 0 && <div key={k} className="finds"><h4>{k}</h4><ul>{keys.map((s) => <Handle key={s} k={s} name={page.links[s]!} />)}</ul></div>; })}
        </section>
      )}
      {page.stars && <Signs c={page.stars} />}
      {page.username !== "tyrone" && (
        <>
          <section className="slab"><h3>Squad card</h3>
          <div className="mine"><SquadCard spin name={page.name} look={look} standing={page.standing} seed={page.starKey ?? page.username} since={page.since} birthday={page.birthday} stars={page.stars} /></div></section>
          <section className="slab"><h3>Notes on the post</h3>
          <form className="pin" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await act({ do: "note", who, text }, pick("note", MOON.note), "nod"))) setText(""); }}>
            <Box label={page.me ? "Leave a note for visitors" : `Leave ${page.name} a note`} value={text} onChange={setText} maxLength={200} autoComplete="off" />
            <button className="b sec" disabled={!text.trim()}>Pin it</button>
          </form>
          {trouble && <p className="trouble" role="alert">{trouble}</p>}
          <ul className="notes">
            {page.notes.map((n) => (
              <li key={n.id}>
                <Face u={n.from} face={n.face} mini={n.mini} />
                <div><p translate="no">{n.body}</p><small><button translate="no" onClick={() => go(`@${n.from}`)}>{n.name}</button> {ago(n.at)}</small></div>
                {n.mine ? <button aria-label={`Take down the note from ${n.name}`} onClick={() => void act({ do: "drop", id: n.id }, "Down it comes, partner.", "nod")}><Icon d="M5 5l14 14M19 5L5 19" /></button>
                  : <button className="flag" disabled={flagged === n.id} onClick={() => { setFlagged(n.id); void onPage({ do: "flag", id: n.id }); }}>{flagged === n.id ? "Reported" : "Report"}</button>}
              </li>
            ))}
          </ul>
          {!page.notes.length && <p className="soft">Nothing pinned up yet.</p>}
          {page.face && !page.me && <p className="fine"><button className="link" disabled={flagged === "face"} onClick={() => { setFlagged("face"); void flagFace(page.username); }}>{flagged === "face" ? "Picture reported to Brent" : "Report this picture"}</button></p>}
          </section>
        </>
      )}
      {page.username === "tyrone" && children}
    </section>
  );
}

/** The words on somebody's page, and how their name's written. Saves itself a moment after they stop. */
export function Words({ look: first, name, onSaved }: { look: Look; name: string; onSaved(): void }) {
  const [look, setLook] = useState(first);
  const [state, setState] = useState<"" | "saving" | "saved" | "stuck">("");
  const rest = useRef(first);
  rest.current = first;
  const waiting = useRef<Look | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useCallback(async () => {
    const l = waiting.current;
    if (!l) return;
    waiting.current = null;
    const r = await change({ look: l });
    setState(r.ok ? "saved" : "stuck");
    if (r.ok) onSaved();
  }, [onSaved]);
  useEffect(() => () => { clearTimeout(timer.current); void flush(); }, [flush]);
  const set = (c: Partial<Pick<Look, "font" | "ink" | "motto" | "about" | "song">>) => {
    const { font, ink, motto, about, song } = { ...look, ...c };
    const l = { ...rest.current, font, ink, motto, about, song };
    setLook(l);
    waiting.current = l;
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  };
  return (
    <div className="rows words">
      <div className="lights" data-sky={look.sky}><Sign look={look} name={name} /></div>
      <div className="names2">
        <div className="fonts">{FONTS.map((k) => <button key={k} className={`f-${k}`} aria-label={FONT_NAME[k]} aria-pressed={look.font === k} onClick={() => set({ font: k })}><strong translate="no">{name}</strong><small>{FONT_NAME[k]}</small></button>)}</div>
        <div className="inks">{INKS.map((k) => <button key={k} className={`k-${k}`} aria-label={`${k} lettering`} aria-pressed={look.ink === k} onClick={() => set({ ink: k })}><strong className={`f-${look.font}`} translate="no">Aa</strong></button>)}</div>
      </div>
      <Box label="A line under your name" value={look.motto} onChange={(motto) => set({ motto })} maxLength={60} autoComplete="off" />
      <label className="box"><span>About you</span><div><textarea rows={4} maxLength={280} value={look.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
      <Box label="On your radio" value={look.song} onChange={(song) => set({ song })} maxLength={80} autoComplete="off" placeholder="A song and who plays it" />
      <p className="fine" role="status">{{ "": "It saves by itself.", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>
    </div>
  );
}

const words = () => document.documentElement.lang || "en";
/** The plain facts, each in its own place, with only what they chose to show. */
function Details({ page, where }: { page: Page; where: string }) {
  const { look, standing: s } = page;
  const b = page.birthday;
  const soon = b ? (() => { const now = new Date(); now.setHours(0, 0, 0, 0); const at = new Date(now.getFullYear(), b.month - 1, b.day); if (at < now) at.setFullYear(at.getFullYear() + 1); return Math.round((at.getTime() - now.getTime()) / 864e5); })() : 0;
  const local = (n: number) => new Intl.RelativeTimeFormat(words(), { numeric: "auto" }).format(n, "day");
  const rows: [string, ReactNode, ReactNode, string?][] = [];
  if (where) rows.push(["Lives in", page.from.country ? <span className="flag">{flagOf(page.from.country)}</span> : null, <b key="b" translate="no">{where}</b>]);
  if (b) rows.push(["Birthday", "🎂", <b key="b" translate="no">{new Date(2000, b.month - 1, b.day).toLocaleDateString(words(), { month: "long", day: "numeric" })}</b>, soon < 31 ? local(soon) : ""]);
  if (look.pet) rows.push(["Best friend", <img key="i" src={`/critters/${look.pet}.webp`} alt="" />, <b key="b"><Called id={look.pet} named={page.named} /></b>]);
  if (look.song) rows.push(["On the radio", <Icon key="i" d="M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" />, <b key="b" translate="no">{look.song}</b>]);
  if (s) rows.push(["Moon Points", <img key="i" src="/icons/board.webp" alt="" />, <b key="b" translate="no">{num(s.points)}</b>, ""], ["LIVEs", <img key="i" src="/icons/live.webp" alt="" />, <b key="b" translate="no">{num(s.lives)}</b>]);
  if (page.username !== "tyrone") rows.push(["High fives", <Icon key="i" d="M7 13V7.5a1.5 1.5 0 0 1 3 0V11M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6c-2.4 0-3.6-1-4.8-3L3.6 14a1.4 1.4 0 0 1 2.3-1.5L7 14" />, <b key="b" translate="no">{num(page.fives)}</b>], ["In the squad since", <img key="i" src="/icons/squad.webp" alt="" />, <b key="b" translate="no">{new Date(page.since).toLocaleDateString(words(), { month: "long", year: "numeric" })}</b>]);
  return rows.length ? <section className="slab"><dl className="details">{rows.map(([name, art, value, more]) => <div key={name} className={name === "Lives in" || name === "On the radio" ? "long" : undefined}><i aria-hidden="true">{art}</i><dt>{name}</dt><dd>{value}{more && <small translate="no">{more}</small>}</dd></div>)}</dl></section> : null;
}
/** One tap opens them there. The little square copies the name instead, and it's all there is where no page exists to open. */
function Handle({ k, name }: { k: Social | Game; name: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => void navigator.clipboard?.writeText(name).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  const social = (SOCIALS as readonly string[]).includes(k);
  const link = social ? LINKS[k as Social](name) : GAME_LINKS[k as Game]?.(name);
  const b = BRANDS[k];
  const title = social ? SOCIAL_NAME[k as Social] : GAME_NAME[k as Game];
  const inside = <><i className="logo" style={{ background: b.bg }}><svg viewBox="0 0 24 24" fill={b.ink} aria-hidden="true"><path d={b.d} /></svg></i><span><b translate="no">{title}</b><small translate="no">{social && "@"}{name}</small></span></>;
  return (
    <li>
      {link ? <a href={link} target="_blank" rel="noopener noreferrer nofollow">{inside}</a> : <button className="gt" onClick={copy}>{inside}</button>}
      <button className="cp" aria-label={`Copy ${title} name`} onClick={copy}>{copied ? <Icon d="M5 13l4 4L19 7" /> : <Icon d="M9 9h10v10H9zM5 15V5h10" />}</button>
      {copied && <em role="status">Copied</em>}
    </li>
  );
}
/** Everybody in the squad. Tap one to visit. */
export function Folks({ go, me, mini, news, say, refresh }: { go(place: string): void; me: string; mini: Mini; /** Who's said yes since they last looked. */ news: { u: string }[]; say: Say; refresh(): void }) {
  const [find, setFind] = useState("");
  const [folks, setFolks] = useState<Folk[] | null | undefined>(undefined);
  useEffect(() => {
    let old = false;
    const t = setTimeout(() => void getFolks(find.trim()).then((f) => !old && setFolks(f)), find ? 300 : 0);
    return () => { old = true; clearTimeout(t); };
  }, [find]);
  return (
    <>
      <LanternYard mine={mini} me={me} news={news} say={say} go={go} blocked={refresh} />
      <h3 className="lmall">Everybody</h3>
      <Box label="Find somebody" value={find} onChange={setFind} autoComplete="off" />
      {folks === undefined ? <p className="soft" role="status">Rounding everybody up.</p> : !folks ? <p className="soft">Couldn't reach the list. Try again in a moment.</p> : folks.length ? (
        <ul className="folks">
          {folks.map((f) => (
            <li key={f.username}><button data-sky={f.sky} onClick={() => go(`@${f.username}`)}>
              <Face u={f.username} face={f.face} mini={f.mini} />
              <b className={plate(f.ink, f.mini)} translate="no">{f.name}</b>{f.roles?.[0] && <RoleTag n={f.roles[0].n} c={f.roles[0].c} />}<span>{f.owner ? "Runs the place" : f.country ? `${flagOf(f.country)} ${countryName(f.country)}` : f.username === "tyrone" ? "The steward" : "Squad"}</span>
            </button></li>
          ))}
        </ul>
      ) : <p className="soft">Nobody by that name, partner.</p>}
    </>
  );
}
