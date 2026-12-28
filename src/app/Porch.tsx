import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { countryName, flagOf } from "../lib/home/places";
import { FONTS, GAME_LINKS, GAMES, INKS, LINKS, MAX_STICKERS, PETS, PROPS, SHOP_PROPS, SKIES, SOCIALS, type Folk, type Font, type Game, type Look, type Page, type Sky, type Social, type Sticker } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { change, flagFace, getFolks, getPage, onPage } from "./api";
import { ago, Face, Icon, MiniPic, num } from "./bits";
import { critter, inSlot, item, owns, toGet, type PorchSlot, type Stats } from "../lib/home/goods";
import { weather } from "./air";
import { SquadCard } from "./cards";
import { Box, GAME_NAME, SOCIAL_NAME } from "./fields";
import { Signs } from "./Stars";
import { MOON, pick } from "./voice";
import { Price } from "./Workshop";

type Say = (line: string, move?: Move | "go" | null) => void;
const isPet = (k: string) => (PETS as readonly string[]).includes(k);
export const artOf = (k: string) => (isPet(k) ? `/critters/${k}.webp` : `/things/${k}.webp`);
const petName = (k: string) => critter(k)?.name ?? "";
const SKY_NAME: Record<Sky, string> = { aurora: "Aurora", ember: "Ember", violet: "Violet", neon: "Neon", frost: "Frost", dawn: "Dawn", deep: "Deep water", storm: "Storm" };
export const FONT_NAME: Record<Font, string> = { moon: "Moon", pacifico: "Surf", dancing: "Ribbon", kaushan: "Brush", caveat: "Handwritten", lobster: "Diner", playfair: "Classic", righteous: "Neon", grandstander: "Bubble", bungee: "Marquee", elite: "Typewriter" };
const THING_NAME: Record<string, string> = { "brass-lantern": "Lantern", "field-chest": "Chest", "rain-barrel": "Barrel", "porch-chair": "Chair", "brass-gear": "Gear", "old-key": "Old key", "moon-glass": "Moon glass", "night-tonic": "Night tonic", "field-gauge": "Gauge", "old-world-circuit": "Circuit", "copper-wire": "Copper wire", "porch-door": "Door" };
const thingName = (k: string) => (isPet(k) ? petName(k) : THING_NAME[k] ?? item(`prop:${k}`)?.name ?? "");

/** The porch itself: a night sky, boards to stand on, their name in lights, and whatever they've hung up. */
export function Scene({ look, name, children }: { look: Look; name: string; children?: ReactNode }) {
  const { place: where, border, air } = look.porch;
  return (
    <div className="porch" data-sky={look.sky} data-border={border}>
      <div className="inside">
      <img key={where} className="where" src={`/places/${where}.webp`} alt="" draggable={false} /><i className="tone" /><i className="boards" />
      {air !== "clear" && <Air key={air} kind={air} />}
      {children ?? look.stickers.map((s, i) => <img key={i} src={artOf(s.k)} alt="" style={place(s)} draggable={false} />)}
      </div>
      <i className="edge" />
      <div className={`sign f-${look.font} k-${look.ink}`}><strong translate="no" style={{ "--n": Math.max(6, name.length) } as CSSProperties}>{name}</strong>{look.motto && <span translate="no">{look.motto}</span>}</div>
    </div>
  );
}
function Air({ kind }: { kind: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => weather(c.current!, kind), [kind]);
  return <canvas ref={c} className="weather" aria-hidden="true" />;
}
const place = (s: Sticker): CSSProperties => ({ left: `${s.x}%`, top: `${s.y}%`, transform: `translate(-50%,-50%) rotate(${s.r}deg) scale(${s.f ? -s.s : s.s},${s.s})` });

export function PorchPage({ who, say, go, onSky, children }: { who: string; /** Shown under Tyrone's own page. */ children?: ReactNode; say: Say; go(place: string): void; onSky(sky: string): void }) {
  const [page, setPage] = useState<Page | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [trouble, setTrouble] = useState("");
  const [flagged, setFlagged] = useState("");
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
      <Scene look={look} name={page.name} />
      {page.username !== "tyrone" && <MiniPic mini={look.mini} kind="full" px={420} className="host" />}
      <div className="under">
        {page.username !== "tyrone" && <Face u={page.username} face={page.face} mini={look.mini} />}
        <p><b translate="no">@{page.username}</b>{where && <> {page.from.country && <span aria-hidden="true">{flagOf(page.from.country)}</span>} {where}</>}</p>
        {page.me ? <button className="b sec" onClick={() => go("you")}>Decorate</button> : page.username !== "tyrone" && <button className="b pri" disabled={page.fived} onClick={() => void act({ do: "five", who }, pick("five", MOON.five), "wave")}>{page.fived ? "High five given" : "High five"}</button>}
      </div>
      {(page.guests.length > 0 || (!page.me && page.username !== "tyrone")) && (
        <div className="callers">
          {page.guests.length > 0 && <><b>Stopping by today</b><ul>{page.guests.map((g) => <li key={g.u}><button onClick={() => go(`@${g.u}`)}><MiniPic mini={g.mini} kind="full" px={200} /><span>{`${g.name}'s Georgie`}</span></button></li>)}</ul></>}
          {!page.me && page.username !== "tyrone" && (page.out === "here" ? <p className="soft">Yours is here until midnight.</p> : page.out ? <p className="soft">Yours is out visiting somebody else today.</p> : <button className="b sec" onClick={() => void act({ do: "visit", who }, "Georgie's gone over to say hello. He found some dust on the way.", "cheer")}>Send my Georgie over</button>)}
        </div>
      )}
      {look.about && <p className="about" translate="no">{look.about}</p>}
      <div className="facets">
        {look.pet && <div><img src={artOf(look.pet)} alt="" /><p>Keeps a<b>{petName(look.pet)}</b></p></div>}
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

const TOOLS = ["Things", "Place", "Sky", "Border", "Words"] as const;
/** Hang it, drag it, spin it. Saves itself a moment after you stop. */
export function Decorate({ look: first, stats, dust, buy, name, say, onSaved, onSky }: { look: Look; stats: Stats; dust: number; buy(id: string): Promise<boolean>; name: string; say: Say; onSaved(l: Look): void; onSky(sky: string): void }) {
  const [look, setLook] = useState(first);
  // The mini and the card are changed in their own apps. This only ever lays the porch over them.
  const rest = useRef(first);
  rest.current = first;
  const found = PETS.filter((k) => stats.owner || stats.critters.includes(k));
  const [tool, setTool] = useState<(typeof TOOLS)[number]>("Things");
  const [sel, setSel] = useState(-1);
  /** Something they've put up to look at but don't own. It shows here and nowhere else until it's theirs. */
  const [want, setWant] = useState("");
  const [buying, setBuying] = useState(false);
  const [slotOf, wanted] = want.split(":") as [PorchSlot | "prop", string];
  const shown: Look = want && slotOf !== "prop" ? { ...look, porch: { ...look.porch, [slotOf]: wanted } } : look;
  const [state, setState] = useState<"" | "saving" | "saved" | "stuck">("");
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef<null | { i: number; dx: number; dy: number }>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const waiting = useRef<Look | null>(null);
  const flush = useCallback(async () => {
    const l = waiting.current;
    if (!l) return;
    waiting.current = null;
    const r = await change({ look: l });
    setState(r.ok ? "saved" : "stuck");
    if (r.ok) onSaved(l);
  }, [onSaved]);
  useEffect(() => () => { clearTimeout(timer.current); void flush(); }, [flush]);
  useEffect(() => { onSky(look.sky); }, [look.sky, onSky]);
  const set = (c: Partial<Look>) => {
    const l = { ...look, ...c, mini: rest.current.mini, card: rest.current.card, show: rest.current.show };
    setLook(l);
    waiting.current = l;
    setState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  };
  const tweak = (i: number, c: Partial<Sticker>) => set({ stickers: look.stickers.map((s, k) => (k === i ? { ...s, ...c } : s)) });
  const at = (e: PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const s = look.stickers[sel];
  /** Try one on. If it's theirs it goes straight up and saves itself. */
  const wear = (slot: PorchSlot, k: string) => { const id = `${slot}:${k}`; if (owns(id, stats)) { setWant(""); set({ porch: { ...look.porch, [slot]: k } }); } else setWant(id); };
  const pay = async (id: string) => {
    setBuying(true);
    const ok = await buy(id);
    setBuying(false);
    if (!ok) return;
    setWant("");
    const [slot, k] = id.split(":");
    if (slot === "prop") hang(k); else set({ porch: { ...look.porch, [slot]: k } });
  };
  const rack = (slot: PorchSlot, art: (k: string) => ReactNode) => (
    <div className={`racks spots r-${slot}`}>{inSlot(slot).map((g) => { const k = g.id.split(":")[1]; const got = owns(g.id, stats); return (
      <button key={k} className={got ? undefined : "locked"} data-sky={look.sky} aria-pressed={shown.porch[slot] === k} onClick={() => wear(slot, k)}>{art(k)}<b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : toGet(g, stats).how}</small>}</button>
    ); })}</div>
  );
  const hang = (k: Sticker["k"]) => {
    if (look.stickers.length >= MAX_STICKERS) return say("Porch is full, partner. Take something down first.");
    set({ stickers: [...look.stickers, { k, x: 30 + Math.random() * 40, y: isPet(k) ? 76 : 48, s: 1, r: 0, f: false }] });
    setSel(look.stickers.length);
    say(pick("saved", MOON.saved), "nod");
  };
  return (
    <div className="deco" data-nodrag="">
      <div ref={box} className="stage" onPointerDown={(e) => e.target === e.currentTarget && setSel(-1)}>
        <Scene look={shown} name={name}>
          {look.stickers.map((k, i) => (
            <button key={i} className={`hung${i === sel ? " sel" : ""}`} style={place(k)} aria-label={`${thingName(k.k)}. Arrow keys move it`} aria-pressed={i === sel}
              onPointerDown={(e: PointerEvent<HTMLButtonElement>) => { const p = at(e); setSel(i); hold.current = { i, dx: k.x - p.x, dy: k.y - p.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e: PointerEvent<HTMLButtonElement>) => { const h = hold.current; if (h?.i !== i) return; const p = at(e); tweak(i, { x: Math.min(98, Math.max(2, p.x + h.dx)), y: Math.min(96, Math.max(4, p.y + h.dy)) }); }}
              onPointerUp={() => { hold.current = null; }} onPointerCancel={() => { hold.current = null; }}
              onKeyDown={(e: { key: string; preventDefault(): void }) => { const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (d) { e.preventDefault(); setSel(i); tweak(i, { x: Math.min(98, Math.max(2, k.x + d[0])), y: Math.min(96, Math.max(4, k.y + d[1])) }); } }}>
              <img src={artOf(k.k)} alt="" draggable={false} />
            </button>
          ))}
        </Scene>
      </div>
      {s && !want ? (
        <div className="tools" role="group" aria-label="Change what you picked">
          <button onClick={() => tweak(sel, { s: Math.max(0.4, s.s - 0.15) })}>Smaller</button><button onClick={() => tweak(sel, { s: Math.min(2.4, s.s + 0.15) })}>Bigger</button>
          <button onClick={() => tweak(sel, { r: ((s.r + 195) % 360) - 180 })}>Turn</button><button onClick={() => tweak(sel, { f: !s.f })}>Flip</button>
          <button onClick={() => { const rest = look.stickers.filter((_, k) => k !== sel); set({ stickers: [...rest, s] }); setSel(rest.length); }}>To front</button>
          <button onClick={() => { set({ stickers: look.stickers.filter((_, k) => k !== sel) }); setSel(-1); }}>Take down</button>
        </div>
      ) : <p className="fine mid" role="status">{{ "": "Tap something to hang it up. Drag to move it.", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>}
      <div className="pick" role="group" aria-label="What to change">{TOOLS.map((t) => <button key={t} aria-pressed={t === tool} onClick={() => { setTool(t); setWant(""); }}>{t}</button>)}</div>
      {tool === "Things" && <><h3>Yours</h3><div className="shelf">{[...SHOP_PROPS.filter((k) => owns(`prop:${k}`, stats)), ...PROPS, ...found].map((k) => <button key={k} aria-label={`Hang up: ${thingName(k)}`} onClick={() => { setWant(""); hang(k); }}><img src={artOf(k)} alt="" loading="lazy" /></button>)}</div></>}
      {tool === "Things" && SHOP_PROPS.some((k) => !owns(`prop:${k}`, stats)) && <><h3>In the shop</h3><p className="fine">You have <b translate="no">{num(dust)}</b> Moon Dust. Buy it once, hang it as often as you like.</p><div className="racks spots r-prop">{inSlot("prop").filter((g) => !owns(g.id, stats)).map((g) => <button key={g.id} className="locked" aria-pressed={want === g.id} onClick={() => { setSel(-1); setWant(g.id); }}><img src={artOf(g.id.split(":")[1])} alt="" loading="lazy" /><b>{g.name}</b><small>{g.need.dust !== undefined ? `${g.need.dust} dust` : toGet(g, stats).how}</small></button>)}</div></>}
      {tool === "Place" && rack("place", (k) => <span className="spot"><img src={`/places/${k}.webp`} alt="" loading="lazy" /></span>)}
      {tool === "Border" && rack("border", (k) => <span className="porch chip" data-border={k}><i className="edge" /></span>)}
      {tool === "Things" && !found.length && <p className="fine">Critters you find in Moon Club can sit here too.</p>}
      {tool === "Sky" && (
        <>
          <div className="swatches">{SKIES.map((k) => <button key={k} data-sky={k} aria-pressed={look.sky === k} onClick={() => set({ sky: k })}><i /><span>{SKY_NAME[k]}</span></button>)}</div>
          <h3>Weather</h3>
          {rack("air", (k) => <span className="spot skyish"><i className={`w-${k}`} /></span>)}
        </>
      )}
      {tool === "Words" && (
        <div className="rows">
          <div className="names2">
          <h3>Your name in lights</h3>
          <div className="fonts">{FONTS.map((k) => <button key={k} className={`f-${k}`} aria-label={FONT_NAME[k]} aria-pressed={look.font === k} onClick={() => set({ font: k })}><strong translate="no">{name}</strong><small>{FONT_NAME[k]}</small></button>)}</div>
          <div className="inks">{INKS.map((k) => <button key={k} className={`k-${k}`} aria-label={`${k} lettering`} aria-pressed={look.ink === k} onClick={() => set({ ink: k })}><strong className={`f-${look.font}`} translate="no">Aa</strong></button>)}</div>
          </div>
          <Box label="A line under your name" value={look.motto} onChange={(motto) => set({ motto })} maxLength={60} autoComplete="off" />
          <label className="box"><span>About you</span><div><textarea rows={4} maxLength={280} value={look.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
          <Box label="On your radio" value={look.song} onChange={(song) => set({ song })} maxLength={80} autoComplete="off" placeholder="A song and who plays it" />
          {found.length > 0 && <div className="box"><span>What follows you home</span><div className="pets small">{found.map((k) => <button type="button" key={k} aria-label={petName(k)} aria-pressed={look.pet === k} onClick={() => set({ pet: look.pet === k ? "" : k })}><img src={artOf(k)} alt="" loading="lazy" /></button>)}</div></div>}
        </div>
      )}
      {want && <div className="wanted">{slotOf === "prop" && <img src={artOf(wanted)} alt="" />}<Price g={item(want)!} stats={stats} dust={dust} busy={buying} buy={(id) => void pay(id)} /><button className="link" onClick={() => setWant("")}>{slotOf === "prop" ? "Never mind" : "Put it back how it was"}</button></div>}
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
/** Everybody on the porch. Tap one to visit. */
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
