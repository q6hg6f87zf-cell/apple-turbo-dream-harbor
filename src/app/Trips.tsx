import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { crewOf, crewOut, goneFor, type Act, type Bag, type Gave } from "../lib/home/bag";
import { critter, item, type Stats } from "../lib/home/goods";
import { flower } from "../lib/home/garden";
import { SKILL, type Skill } from "../lib/home/growth";
import { FINDS, gearLevel, legOf, LEGS, partsIn, STORY, suited, wornOf } from "../lib/home/journey";
import { allDone, LAST, letterFor, nextPart, type Letter } from "../lib/home/letters";
import { momentOf } from "../lib/home/moments";
import type { Kit, Mini } from "../lib/home/shape";
import { CARDS, chance, charmLine, LENGTHS, oddsOf, placeName, PRIZE, STOPS, stopAt, type Card, type Stop, type Trip } from "../lib/home/trips";
import type { Move, Stage } from "../scene/mini.js";
import { isPractice } from "./api";
import { Icon, MiniPic, num, Sheet } from "./bits";
import { Bloom } from "./Garden";
import { sound, speak, still, type Mood, type Noise } from "./chirps";
import type { Engine } from "./engine";
import { Loadout } from "./Gear";
import type { Load } from "./packing";
import { Prize, Seals } from "./Road";
import { buzz } from "./sound";
import { MiniStage, Voice } from "./Workshop";

type Do = (a: Act) => Promise<Gave | null>;
/** What each place sounds like for a second, when he's standing in front of it. */
const AIR: Record<string, Noise> = { peaks: "wind", pines: "birds", lake: "waves", village: "bells", farm: "birds", rail: "train", fair: "gramophone", falls: "falls", desert: "tumbleweed", ghost: "ghosttown", drivein: "popcorn", salt: "whoosh", bayou: "frog", beach: "waves", harbour: "buoy", reef: "bubbles", city: "disco", volcano: "rumble", clouds: "wind", dish: "signal", station: "ufo", comet: "comet", farside: "shimmer", moon: "shimmer" };
export const hearPlace = (id: string) => { still(); sound(AIR[id] ?? "wind"); };
/** Him, packed, with whoever's riding. */
export const packed = (mini: Mini, kit: Kit, pack: string, rider = "", grown = 1, lv = kit.lv ?? 1): Mini => ({ ...mini, kit: { ...kit, pack, home: true, lv }, ...(rider && { rider, grown }) });

/** The front of a postcard: where he went, him, and who came along. */
export function Front({ card, mini, kit, pack, pal }: { card: { place: string }; mini: Mini; kit: Kit; pack?: string; pal: string }) {
  return <span className="front"><img src={`/places/${card.place}.webp`} alt="" loading="lazy" /><MiniPic mini={packed(mini, kit, pack ?? kit.pack, pal)} kind="full" px={320} /><b>{placeName(card.place)}</b></span>;
}
export const until = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m < 60 ? `Home in ${m} min` : m % 60 ? `Home in ${Math.floor(m / 60)} h ${m % 60} min` : `Home in ${m / 60} h`; };
const Way = ({ k }: { k: Skill }) => <em className="sk" style={{ color: SKILL[k].colour }}><Icon d={SKILL[k].icon} /><span>{SKILL[k].name}</span></em>;

/** Why he's going: the next part of the story there, or what he goes back for once it's told. */
export function Why({ place, been }: { place: string; been: Record<string, number> }) {
  const l = letterFor(place)!;
  const part = nextPart(been, place);
  return <div className="why" key={place}><Seals n={been[place] ?? 0} /><h3>{part === null ? <span translate={l.place === "moon" ? undefined : "no"}>{l.who}</span> : l.chapters[part].title}</h3><p>{part === null ? l.after : l.chapters[part].why}</p></div>;
}
/** What the moon wrote. */
export const Letterpaper = ({ children }: { children: string }) => <blockquote className="moonmail"><p>{children}</p><cite>The Moon</cite></blockquote>;
export const Keepsake = ({ l, lv = 0 }: { l: Letter; /** What it does for him, once it's his. */ lv?: number }) => <p className="keepsake"><img src={`/keeps/${l.place}.webp`} alt="" loading="lazy" /><span><b>{l.keep.name}</b><small>{l.keep.about}</small>{lv > 0 && <em>{charmLine(l.place, lv)}</em>}</span></p>;

/** The same look for as long as nothing's changed, so a ticking clock never makes him get dressed again. */
const usePacked = (mini: Mini, kit: Kit, pack: string, pal: string, level: number, lv: number) => { const key = JSON.stringify([mini, kit]); return useMemo(() => packed(mini, kit, pack, pal, level, lv), [key, pack, pal, level, lv]); }; // eslint-disable-line react-hooks/exhaustive-deps
/** Turned a little, so you can see his face and his pack. This way round, his antenna is on the far side of whoever's riding, and you can see their face as well. */
const SIDE = -0.8;
/** Him, live, in front of wherever he's off to or wherever he is. Tap the name to see it on the map. */
function View({ place, look, again, show = false, still, under, map }: { place: string; look: Mini; /** Changes when there's something new to show off. */ again: string; /** Somebody's just climbed on, so he starts with a turn. */ show?: boolean; still: boolean; under: ReactNode; map(): void }) {
  const stage = useRef<Stage | null>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } stage.current?.round(); }, [again]);
  return (
    <div className="hqview">
      <picture key={place}><source media="(orientation:portrait)" srcSet={`/places/tall/${place}.webp`} /><img src={`/places/${place}.webp`} alt="" /></picture>
      <MiniStage mini={look} still={still} rest={SIDE} onStage={(s) => { stage.current = s; if (show) s?.round(); }} />
      <Voice />
      <button className="hqplace" key={`t${place}`} onClick={map}><b>{placeName(place)}<Icon d="M9 5l7 7-7 7" /></b><span>{under}</span></button>
    </div>
  );
}
const span = (ms: number) => { const m = Math.max(1, Math.round(ms / 60_000)); return m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`; };
const useNow = () => { const [now, setNow] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), isPractice() ? 1000 : 10_000); return () => clearInterval(t); }, []); return [now, () => setNow(Date.now())] as const; };

type Shared = { bag: Bag; mini: Mini; kit: Kit; act: Do; say: Engine["say"]; still: boolean; map(): void };
/** At home and ready to go: where to, what he's taking, how long, and the button. All of it on one screen. */
export function Ready({ bag, stats, mini, kit, act, say, still, map, load, set, fresh, paint, dress, wear }: Shared & { stats: Stats; load: Load; set(l: Partial<Load>): void; fresh: string; paint(): void; dress(): void; wear(m: Mini): Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const { to, pal, pack, charm, h } = load;
  const now = Date.now();
  const crew = crewOf(bag, pal, pack, to, charm, suited(to, wornOf(mini)).length);
  const look = usePacked(mini, kit, pack, pal, crew.kin, crew.packAt);
  const o = oddsOf(h, crew);
  const been = bag.been[to] ?? 0;
  const parts = been < STORY ? Math.min(partsIn(h), STORY - been) : 0;
  const card = CARDS.some((c) => c.place === to && !(c.id in bag.cards));
  const find = legOf(to).find;
  const back = new Date(now + goneFor(bag, h, crew, now)).toLocaleTimeString(document.documentElement.lang || "en", { hour: "numeric", minute: "2-digit" });
  const send = async () => {
    setBusy(true);
    const g = await act({ do: "trip", to, pal, h, pack, charm });
    setBusy(false);
    if (!g) return;
    speak("proud");
    setTimeout(() => sound("whoosh"), 480);
    say("Off he goes, partner. He packed a sandwich and he can't eat.", "wave");
  };
  return (
    <>
      <View place={to} look={look} again={`${pack}${pal}${crew.packAt}`} show={Boolean(fresh)} still={still} map={map} under={<><Seals n={been} /><i>{been < STORY ? `Part ${been + 1} of ${STORY}` : "Letter delivered"}</i></>} />
      <div className="hqgo">
        <Loadout {...{ bag, stats, mini, kit, act, to, load, set, fresh, paint, dress, wear }} />
        <div className="hqlen" role="group" aria-label="How long?">{LENGTHS.map((l) => <button key={l.h} aria-pressed={h === l.h} onClick={() => { set({ h: l.h }); sound("pop"); }}><b>{l.name}</b><small>{span(goneFor(bag, l.h, crew, now))}</small></button>)}</div>
        <button className="hqodds" onClick={() => setMore(true)}><span>{crew.first ? "It's his first time out, so he won't be long." : `About ${o.dust} Moon Dust, some ${FINDS[find].name.toLowerCase()}, maybe an egg`}</span><Icon d="M9 5l7 7-7 7" /></button>
        <button className="b pri" disabled={busy} onClick={() => void send()}>{`Send him to: ${placeName(to)}`}</button>
      </div>
      {more && <Sheet title="What he might bring home" close={() => setMore(false)}>
        <ul className="gains">
          <li><Icon d="M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2" /><b translate="no">{back}</b><small>Home about</small></li>
          <li><img src="/icons/dust.webp" alt="" /><b translate="no">{o.dust}</b><small>Moon Dust</small></li>
          <li><img src={`/finds/${find}.webp`} alt="" /><b translate="no">{`${o.finds}+`}</b><small>{FINDS[find].name}</small></li>
          <li><img src="/icons/egg.webp" alt="" /><b translate="no">{`${Math.round(o.egg * 1000) / 10}%`}</b><small>An egg</small></li>
          <li><Icon d="M4 6h16v12H4zM14 9h3v3h-3zM7 10h4M7 13h6" /><b>{card ? <span translate="no">{`${Math.round(o.card * 100)}%`}</span> : "Got both"}</b><small>A postcard</small></li>
          <li><Seals n={been + parts} /><b>{parts === 2 ? "Two parts" : parts ? "One part" : "All told"}</b><small>Of the story</small></li>
        </ul>
        <p>{crew.first ? "It's his first time out, so he'll only be ten minutes. He wants to see how it goes." : STOPS[h] === 1 ? "He'll run into something on the way. You can tell him what to do, or let him work it out." : `He'll run into ${STOPS[h]} things on the way. You can tell him what to do, or let him work it out.`}</p>
        <p className="fine">What he's taking and what he's wearing change all of these. So does what he's good at.</p>
      </Sheet>}
    </>
  );
}
/** While he's gone: where he is, how long he'll be, and whatever he's run into. */
export function Gone({ trip, bag, mini, kit, act, say, still, map, home }: Shared & { trip: Trip; home(g: Gave): void }) {
  const [now, tick] = useNow();
  const [busy, setBusy] = useState(false);
  const run = async (a: Act) => { setBusy(true); const g = await act(a); tick(); setBusy(false); return g; };
  const back = trip.back <= now;
  const far = Math.min(1, Math.max(0.02, (now - trip.at) / (trip.back - trip.at)));
  const crew = crewOut(bag, trip);
  const look = usePacked(mini, kit, trip.pack, trip.pal, crew.kin, crew.packAt);
  const wait = back ? -1 : trip.stops.findIndex((s, i) => s.pick === undefined && stopAt(trip, i) <= now);
  const m = wait >= 0 ? momentOf(trip.stops[wait].m) : null;
  const told = trip.stops.filter((s) => s.pick !== undefined);
  const next = trip.stops.findIndex((_, i) => stopAt(trip, i) > now);
  return (
    <>
      <View place={trip.to} look={look} again={String(back)} still={still} map={map} under={<i>{back ? "Georgie's home" : until(trip.back - now)}</i>} />
      <div className="hqgo hqaside">
        <div className="trail" role="img" aria-label={back ? "Georgie's home" : until(trip.back - now)}><u style={{ width: `${far * 100}%` }} />{trip.stops.map((s, i) => <i key={i} style={{ left: `${((i + 1) / (trip.stops.length + 1)) * 100}%` }} className={s.pick !== undefined ? (s.ok ? "ok" : "eh") : stopAt(trip, i) <= now && !back ? "ask" : undefined} />)}<b style={{ left: `${far * 100}%` }}><MiniPic mini={mini} px={96} /></b></div>
        {back ? <><p className="hqstep">He's on the step with something behind his back.</p><button className="b pri" disabled={busy} onClick={async () => { const g = await run({ do: "home" }); if (g) home(g); }}>Let him in</button></> : <>
          {m ? (
            <div className="moment" key={m.id}>
              <p>{m.text}</p>
              {m.ways.map((w, i) => <button key={i} disabled={busy} onClick={async () => { const g = await run({ do: "way", i: wait, pick: i as 0 | 1 }); if (g?.stop) { speak(g.stop.ok ? "wow" : "oops"); buzz(g.stop.ok ? [10, 30, 10] : 14); } }}><b>{w.say}</b><span><Way k={w.skill} /><small>{PRIZE[w.skill]}</small></span><strong translate="no">{Math.round(chance(w.skill, crew) * 100)}%</strong></button>)}
              <p className="fine">No rush. If you don't answer, he'll use his own head.</p>
            </div>
          ) : <Why place={trip.to} been={bag.been} />}
          {told.length > 0 && <ul className="told">{[...told].reverse().map((s) => <Told key={s.m} s={s} />)}</ul>}
          {!m && next >= 0 && <p className="fine mid2">{`Something's coming up in about ${Math.max(1, Math.ceil((stopAt(trip, next) - now) / 60_000))} min.`}</p>}
          {isPractice() && <p className="fine mid2">Practice trips only take a minute.</p>}
          <button className="b sec" disabled={busy} onClick={async () => { if (await run({ do: "recall" })) { speak("yes"); say("He turned right around, partner. No hard feelings.", "nod"); } }}>Call him home early</button>
          <p className="fine mid2">Coming home early means he hasn't found anything yet. He doesn't mind.</p>
        </>}
      </div>
    </>
  );
}
/** How one of them went, in Tyrone's words. */
export function Told({ s }: { s: Stop }) {
  const m = momentOf(s.m);
  if (!m || s.pick === undefined) return null;
  const w = m.ways[s.pick];
  return <li className={s.ok ? "ok" : "eh"}><small>{m.text}</small><b>{s.alone ? "He went with: " : null}<span>{w.say}</span></b><span>{s.ok ? w.good : m.miss}</span></li>;
}
/** What he's come home with. */
export function Homecoming({ got, bag, mini, kit, close }: { got: Gave; bag: Bag; mini: Mini; kit: Kit; close(): void }) {
  const l = letterFor(got.to ?? "");
  const part = got.part ?? 0;
  const parts = part ? [...Array(got.parts ?? 1).keys()].map((i) => part - (got.parts ?? 1) + i).filter((i) => i >= 0) : [];
  const last = part === 3 && allDone(bag.been);
  const card = CARDS.find((c) => c.id === got.card);
  const pal = got.pal ? critter(got.pal) : null;
  const leg = got.chapter ? LEGS[got.chapter - 1] : null;
  const then = got.chapter ? LEGS[got.chapter] : undefined;
  return (
    <Sheet title="Georgie's home" close={close}>
      <div className="haul">
        {l && parts.map((i) => <section key={i} className="chapter"><Seals n={i + 1} /><h3>{l.chapters[i].title}</h3><p>{l.chapters[i].end}</p></section>)}
        {l && part === 3 && <section className="chapter"><Letterpaper>{l.letter}</Letterpaper><Keepsake l={l} lv={gearLevel(bag.gear, `keep:${l.place}`)} /><p className="fine">It can go along in his pocket now.</p></section>}
        {leg && <section className="finale" style={{ "--c": leg.tint } as Record<string, string>}><small>{`Chapter ${leg.n} is done`}</small><h3>{leg.name}</h3><p>{leg.end}</p><Prize leg={leg} mini={mini} kit={kit} won />{then && <p className="nextleg" style={{ "--c": then.tint } as Record<string, string>}><small>{`Chapter ${then.n} is open`}</small><b>{then.name}</b></p>}</section>}
        {last && <section className="chapter"><h3>{LAST.title}</h3><p>{LAST.why}</p><Letterpaper>{LAST.letter}</Letterpaper></section>}
        {l && !part && <section className="chapter"><h3 translate={l.place === "moon" ? undefined : "no"}>{l.who}</h3><p>{l.after}</p></section>}
        {card ? <Full card={card} mini={mini} kit={kit} pal={got.pal ?? ""} /> : <><MiniPic mini={packed(mini, kit, kit.pack, got.pal)} kind="full" px={340} /><p>No postcard this time. He squeaked about it for a good while, so it must have been nice.</p></>}
        <ul className="gots">
          <li><img src="/icons/dust.webp" alt="" /><b translate="no">{num(got.dust ?? 0)}</b> <span>Moon Dust</span></li>
          {got.find && got.finds ? <li><img src={`/finds/${got.find}.webp`} alt="" /><b translate="no">{got.finds}</b> <span>{FINDS[got.find].name}</span></li> : null}
          {got.eggs && <li><img src="/icons/egg.webp" alt="" /><b>{got.eggs > 1 ? `${got.eggs} eggs` : "An egg"}</b> <span>He sat on it the whole way.</span></li>}
          {got.xp && <li><MiniPic mini={mini} px={96} /><b>{`${got.xp} learned`}</b> <span>Spend it under Growing up.</span></li>}
          {pal && <li><img src={`/critters/face/${pal.id}.webp`} alt="" /><b>{got.grew ? `Level ${got.grew} now` : `${got.kin} closer to growing`}</b> <span>{pal.name}</span></li>}
          {got.patch && <li><img className="patch" src={`/far/s/${got.patch}.webp`} alt="" /><b>A patch for his pack</b> <span>{placeName(got.patch)}</span></li>}
          {got.seed && <li className="seedli"><Bloom id={got.seed} /><b>{flower(got.seed)?.name}</b> <span>A seed, for your garden.</span></li>}
          {got.opened && !leg && <li><img src={`/places/${got.opened}.webp`} alt="" /><b>{placeName(got.opened)}</b> <span>He can go there now.</span></li>}
        </ul>
        {got.stops && got.stops.length > 0 && <><h3>How it went</h3><ul className="told">{got.stops.map((s) => <Told key={s.m} s={s} />)}</ul></>}
      </div>
    </Sheet>
  );
}
export const Full = ({ card, mini, kit, pal }: { card: Card; mini: Mini; kit: Kit; pal: string }) => <div className="postcard"><Front card={card} mini={mini} kit={kit} pal={pal} /><p>{card.text}</p><small>{pal ? <span>{`With the ${critter(pal)!.name}. `}</span> : null}<span>Translated from squeak by Tyrone</span></small></div>;

const MOVES: [Move, string][] = [["wave", "Wave"], ["spin", "Spin"], ["hop", "Hop"], ["flip", "Backflip"], ["dance", "Dance"], ["zoom", "Zoomies"], ["nod", "Yes, boss"], ["nap", "Nap"]];
const SAYS: Record<Move, Mood> = { wave: "hello", spin: "giggle", hop: "happy", flip: "wow", dance: "hum", zoom: "giggle", nod: "yes", nap: "sleepy", roll: "giggle" };
export function Tricks({ mini, still }: { mini: Mini; still: boolean }) {
  const stage = useRef<Stage | null>(null);
  return (
    <section className="stunts">
      <div className="ring2"><MiniStage mini={mini} still={still} onStage={(s) => { stage.current = s; }} /><Voice /></div>
      <div className="chips">{MOVES.map(([m, name]) => <button key={m} onClick={() => { if (m === "nap") void stage.current?.wear({ ...mini, eyes: "sleepy" }).then(() => { stage.current?.act("nap"); setTimeout(() => void stage.current?.wear(mini), 4300); }); else stage.current?.act(m); speak(SAYS[m]); if (m === "hop" || m === "flip") sound("hop"); if (m === "zoom") sound("whoosh"); buzz(10); }}>{name}</button>)}</div>
    </section>
  );
}
export const packName = (id: string) => item(`pack:${id}`)?.name ?? "";
