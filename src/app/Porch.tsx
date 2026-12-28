import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { countryName, flagOf } from "../lib/home/places";
import { FONTS, GAME_LINKS, GAMES, INKS, LINKS, SOCIALS, type Folk, type Font, type Game, type Look, type Page, type Social } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import type { Move } from "../scene/world.js";
import { change, flagFace, getFolks, getPage, onPage } from "./api";
import { ago, Face, Icon, MiniPic, num } from "./bits";
import { critter } from "../lib/home/goods";
import { SquadCard } from "./cards";
import { Box, GAME_NAME, SOCIAL_NAME } from "./fields";
import { tr } from "./lang";
import { Ground, Meaning } from "./Playground";
import { Signs } from "./Stars";
import { MOON, pick } from "./voice";

type Say = (line: string, move?: Move | "go" | null) => void;
const petName = (k: string) => critter(k)?.name ?? "";
export const FONT_NAME: Record<Font, string> = { moon: "Moon", pacifico: "Surf", dancing: "Ribbon", kaushan: "Brush", caveat: "Handwritten", lobster: "Diner", playfair: "Classic", righteous: "Neon", grandstander: "Bubble", bungee: "Marquee", elite: "Typewriter" };

/** Their name in lights, over whatever they've built. */
const Sign = ({ look, name }: { look: Look; name: string }) => <div className={`sign f-${look.font} k-${look.ink}`}><strong translate="no" style={{ "--n": Math.max(6, name.length) } as CSSProperties}>{name}</strong>{look.motto && <span translate="no">{look.motto}</span>}</div>;

export function PorchPage({ who, say, go, onSky, children }: { who: string; /** Shown under Tyrone's own page. */ children?: ReactNode; say: Say; go(place: string): void; onSky(sky: string): void }) {
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [trouble, setTrouble] = useState("");
  const [flagged, setFlagged] = useState("");
  const [spoken, setSpoken] = useState<Parameters<typeof Meaning>[0]["s"]>(null);
  const load = useCallback(async () => setPage(await getPage(who)), [who]);
  useEffect(() => {
    setPage(undefined);
    void load();
  }, [load]);
  useEffect(() => { onSky(page?.look.sky ?? ""); }, [page?.look.sky, onSky]);
  if (page === undefined) return <section><p className="soft" role="status">Knocking.</p></section>;
  if (!page) return <section><p>Nobody by that name lives here, partner. They may have changed it, or packed up.</p><div className="stack"><button className="b sec" onClick={() => go("folks")}>See who's around</button></div></section>;
  const { look } = page;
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
    <section className="page">
      <div className="yard">
        <Ground look={look} herd={look.herd[0] === "none" ? [] : look.herd} visitors={page.guests} pals={look.pet ? [look.pet] : []} away={Boolean(page.trip)} mine={page.me} scrolls dist={6} up={0.35} onSpoken={setSpoken} />
        <Sign look={look} name={page.name} />
        <Meaning s={spoken} />
      </div>
      {page.trip && <p className="fine mid">{`Georgie's out: ${tr(placeName(page.trip))}`}</p>}
      <div className="under">
        {page.username !== "tyrone" && <Face u={page.username} face={page.face} mini={look.mini} />}
        <p><b translate="no">@{page.username}</b>{where && <> {page.from.country && <span aria-hidden="true">{flagOf(page.from.country)}</span>} {where}</>}</p>
        {page.me ? <button className="b sec" onClick={() => go("play")}>Open my playground</button> : page.username !== "tyrone" && <button className="b pri" disabled={page.fived} onClick={() => void act({ do: "five", who }, pick("five", MOON.five), "wave")}>{page.fived ? "High five given" : "High five"}</button>}
      </div>
      {(page.guests.length > 0 || (!page.me && page.username !== "tyrone")) && (
        <div className="callers">
          {page.guests.length > 0 && <><b>Stopping by today</b><ul>{page.guests.map((g) => <li key={g.u}><button onClick={() => go(`@${g.u}`)}><MiniPic mini={g.mini} kind="full" px={200} /><span>{`${g.name}'s Georgie`}</span></button></li>)}</ul></>}
          {!page.me && page.username !== "tyrone" && (page.out === "here" ? <p className="soft">Yours is here until midnight.</p> : page.out ? <p className="soft">Yours is out visiting somebody else today.</p> : <button className="b sec" onClick={() => void act({ do: "visit", who }, "Georgie's gone over to say hello. He found some dust on the way.", "cheer")}>Send my Georgie over</button>)}
        </div>
      )}
      {look.about && <p className="about" translate="no">{look.about}</p>}
      <div className="facets">
        {look.pet && <div><img src={`/critters/${look.pet}.webp`} alt="" /><p>Best friend<b>{petName(look.pet)}</b></p></div>}
        {look.song && <div><i><Icon d="M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" /></i><p>On the radio<b translate="no">{look.song}</b></p></div>}
        {page.username !== "tyrone" && <div><i><Icon d="M7 13V7.5a1.5 1.5 0 0 1 3 0V11M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6c-2.4 0-3.6-1-4.8-3L3.6 14a1.4 1.4 0 0 1 2.3-1.5L7 14" /></i><p>High fives<b>{num(page.fives)}</b></p></div>}
        {page.birthday && <div><i className="cake">🎂</i><p>Birthday<b translate="no">{new Date(2000, page.birthday.month - 1, page.birthday.day).toLocaleDateString(document.documentElement.lang || "en", { month: "long", day: "numeric" })}</b></p></div>}
      </div>
      {page.stars && <Signs c={page.stars} />}
      {Object.keys(page.links).length > 0 && (
        <>
          <h3>Find {page.me ? "me" : page.name}</h3>
          <ul className="links">
            {SOCIALS.map((s) => page.links[s] && <li key={s}><a href={LINKS[s as Social](page.links[s]!)} rel="noopener nofollow"><b translate="no">{SOCIAL_NAME[s]}</b><span translate="no">@{page.links[s]}</span></a></li>)}
            {GAMES.map((g) => page.links[g] && <li key={g}><Tag g={g} name={page.links[g]!} /></li>)}
          </ul>
        </>
      )}
      {page.username !== "tyrone" && (
        <>
          <h3>Squad card</h3>
          <div className="mine"><SquadCard spin name={page.name} look={look} standing={page.standing} seed={page.starKey ?? page.username} since={page.since} birthday={page.birthday} stars={page.stars} /></div>
          <h3>Notes on the post</h3>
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

/** A gamertag: opens the app where there's a page for it, and copies the name where there isn't. */
function Tag({ g, name }: { g: Game; name: string }) {
  const [copied, setCopied] = useState(false);
  const link = GAME_LINKS[g];
  if (link) return <a href={link(name)} rel="noopener nofollow"><b translate="no">{GAME_NAME[g]}</b><span translate="no">{name}</span></a>;
  return <button onClick={() => void navigator.clipboard?.writeText(name).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); })}><b translate="no">{GAME_NAME[g]}</b><span translate={copied ? undefined : "no"}>{copied ? "Copied" : name}</span></button>;
}
/** Everybody in the squad. Tap one to visit. */
export function Folks({ go }: { go(place: string): void }) {
  const [find, setFind] = useState("");
  const [folks, setFolks] = useState<Folk[] | null | undefined>(undefined);
  useEffect(() => {
    let old = false;
    const t = setTimeout(() => void getFolks(find.trim()).then((f) => !old && setFolks(f)), find ? 300 : 0);
    return () => { old = true; clearTimeout(t); };
  }, [find]);
  return (
    <>
      <Box label="Find somebody" value={find} onChange={setFind} autoComplete="off" />
      {folks === undefined ? <p className="soft" role="status">Rounding everybody up.</p> : !folks ? <p className="soft">Couldn't reach the list. Try again in a moment.</p> : folks.length ? (
        <ul className="folks">
          {folks.map((f) => (
            <li key={f.username}><button data-sky={f.sky} onClick={() => go(`@${f.username}`)}>
              <Face u={f.username} face={f.face} mini={f.mini} />
              <b className={`k-${f.ink}`} translate="no">{f.name}</b><span>{f.owner ? "Runs the place" : f.country ? `${flagOf(f.country)} ${countryName(f.country)}` : f.username === "tyrone" ? "The steward" : "Squad"}</span>
            </button></li>
          ))}
        </ul>
      ) : <p className="soft">Nobody by that name, partner.</p>}
    </>
  );
}
