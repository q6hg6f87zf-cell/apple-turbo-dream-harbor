import { useEffect, useRef, useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { critter, CRITTERS } from "../lib/home/goods";
import type { Mini } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import { away, CARDS, FIRST, LENGTHS, oddsOf, openTo, PLACES, placeName, type Card, type Hours } from "../lib/home/trips";
import type { Move, Stage } from "../scene/mini.js";
import { isPractice } from "./api";
import { MiniPic, num, Sheet } from "./bits";
import type { Engine } from "./engine";
import { buzz, note } from "./sound";
import { MiniStage } from "./Workshop";

type Do = (a: Act) => Promise<Gave | null>;
/** Three quick squeaks. It's all he's got, and he makes it work. */
export const squeak = (up = true) => [0, 90, 210].forEach((ms, i) => setTimeout(() => note((up ? 1250 : 1750) + (up ? 1 : -1) * i * 240 + Math.random() * 120, 0.12, 0.05, "sine"), ms));

/** The front of a postcard: where he went, him, and who came along. */
export function Front({ card, mini, pal }: { card: Pick2; mini: Mini; pal: string }) {
  return <span className="front"><img src={`/places/${card.place}.webp`} alt="" loading="lazy" /><MiniPic mini={mini} kind="full" px={300} />{pal && <img className="pal" src={`/critters/${pal}.webp`} alt="" loading="lazy" />}<b>{placeName(card.place)}</b></span>;
}
type Pick2 = { place: string };
export const until = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 60_000)); return m >= 60 ? `Home in ${Math.floor(m / 60)} h ${m % 60} min` : `Home in ${m} min`; };

export function Trips({ bag, owner, mini, act, say }: { bag: Bag; owner: boolean; mini: Mini; act: Do; say: Engine["say"] }) {
  const [to, setTo] = useState(PLACES[0].id);
  const [pal, setPal] = useState("");
  const [h, setH] = useState<Hours>(4);
  const [busy, setBusy] = useState(false);
  const [got, setGot] = useState<Gave | null>(null);
  const [now, setNow] = useState(Date.now());
  const { trip } = bag;
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), isPractice() ? 1000 : 10_000); return () => clearInterval(t); }, []);
  // Sending him off swaps the whole page, so start it from the top.
  const out = Boolean(trip);
  useEffect(() => { document.querySelector(".georgie.page-in")?.scrollTo(0, 0); }, [out]);
  const run = async (a: Act) => { setBusy(true); const g = await act(a); setNow(Date.now()); setBusy(false); return g; };
  if (trip) {
    const home = trip.back <= now;
    const far = Math.min(1, Math.max(0.03, (now - trip.at) / (trip.back - trip.at)));
    return (
      <section className="outing">
        <div className={home ? "abroad home" : "abroad"}><Front card={{ place: trip.to }} mini={mini} pal={trip.pal} /></div>
        <h3>{home ? "Georgie's home" : `He's at: ${placeName(trip.to)}`}</h3>
        {home ? <p>He's on the step with something behind his back.</p> : <><i className="meter"><u style={{ width: `${far * 100}%` }} /></i><p>{until(trip.back - now)}{isPractice() && <><br /><span>Practice trips only take a few seconds.</span></>}</p></>}
        <div className="stack">
          {home ? <button className="b pri" disabled={busy} onClick={async () => { const g = await run({ do: "home" }); if (g) { squeak(); buzz([12, 40, 12]); setGot(g); } }}>Let him in</button>
            : <button className="b sec" disabled={busy} onClick={async () => { if (await run({ do: "recall" })) say("He turned right around, partner. No hard feelings.", "nod"); }}>Call him home early</button>}
        </div>
        {!home && <p className="fine">Coming home early means he hasn't found anything yet. He doesn't mind.</p>}
      </section>
    );
  }
  const mine = CRITTERS.filter((c) => bag.critters[c.id]);
  const o = oddsOf(h, pal);
  const long = Math.round(away(h, pal) / 60_000);
  const next = PLACES.find((p) => !openTo(p.id, bag.trips, owner));
  return (
    <section className="outing">
      <h3>Where to?</h3>
      <div className="spots2">
        {PLACES.filter((p) => openTo(p.id, bag.trips, owner)).map((p) => (
          <button key={p.id} aria-pressed={to === p.id} onClick={() => setTo(p.id)}><img src={`/places/${p.id}.webp`} alt="" loading="lazy" /><b>{p.name}</b><small>{`${CARDS.filter((c) => c.place === p.id && c.id in bag.cards).length} of ${CARDS.filter((c) => c.place === p.id).length} postcards`}</small></button>
        ))}
      </div>
      {next && <p className="fine">{`Every trip he comes back from opens another place. ${PLACES.length - FIRST - bag.trips} to go.`}</p>}
      <h3>Who's going with him?</h3>
      {mine.length ? (
        <div className="pals">
          <button aria-pressed={!pal} onClick={() => setPal("")}><MiniPic mini={mini} px={160} /><b>Just him</b></button>
          {mine.map((c) => <button key={c.id} aria-pressed={pal === c.id} onClick={() => setPal(c.id)}><img src={`/critters/face/${c.id}.webp`} alt="" loading="lazy" /><b>{c.name}</b></button>)}
        </div>
      ) : <p className="soft">Nobody yet. Hatch a critter in Moon Club and it can tag along.</p>}
      {pal && <p className="helper"><b>{TALES[pal].job}.</b> <span>{perkLine(pal)}</span></p>}
      <h3>How long?</h3>
      <div className="chips">{LENGTHS.map((l) => <button key={l.h} aria-pressed={h === l.h} onClick={() => setH(l.h)}>{l.name}</button>)}</div>
      <dl className="facts">
        <div><dt>Gone for</dt><dd>{long >= 60 ? `${Math.floor(long / 60)} h ${long % 60} min` : `${long} min`}</dd></div>
        <div><dt>Moon Dust</dt><dd>{o.dust}</dd></div>
        <div><dt>Chance of a postcard</dt><dd>{CARDS.some((c) => c.place === to && !(c.id in bag.cards)) ? `${Math.round(o.card * 100)}%` : "You have them all"}</dd></div>
        <div><dt>Chance of an egg</dt><dd>{Math.round(o.egg * 1000) / 10}%</dd></div>
      </dl>
      <button className="b pri wide-b" disabled={busy} onClick={async () => { if (await run({ do: "trip", to, pal, h })) { squeak(false); say("Off he goes, partner. He packed a sandwich and he can't eat.", "wave"); } }}>Send him off</button>
      {got && <Back got={got} mini={mini} close={() => setGot(null)} />}
    </section>
  );
}
function Back({ got, mini, close }: { got: Gave; mini: Mini; close(): void }) {
  const card = CARDS.find((c) => c.id === got.card);
  return (
    <Sheet title="Georgie's home" close={close}>
      <div className="haul">
        {card ? <Full card={card} mini={mini} pal={got.pal ?? ""} /> : <><MiniPic mini={mini} kind="full" px={340} /><p>No postcard this time. He squeaked about it for a good while, so it must have been nice.</p></>}
        <ul><li><img src="/icons/dust.webp" alt="" /><b>{num(got.dust ?? 0)}</b> <span>Moon Dust</span></li>{got.eggs && <li><img src="/icons/egg.webp" alt="" /><b>An egg</b> <span>He sat on it the whole way.</span></li>}{got.opened && <li><img src={`/places/${got.opened}.webp`} alt="" /><b>{placeName(got.opened)}</b> <span>He can go there now.</span></li>}</ul>
      </div>
    </Sheet>
  );
}
const Full = ({ card, mini, pal }: { card: Card; mini: Mini; pal: string }) => <div className="postcard"><Front card={card} mini={mini} pal={pal} /><p>{card.text}</p><small>{pal ? <span>{`With the ${critter(pal)!.name}. `}</span> : null}<span>Translated from squeak by Tyrone</span></small></div>;

/** Everything he's sent home, and the gaps. */
export function Postcards({ bag, mini, toTrips }: { bag: Bag; mini: Mini; toTrips(): void }) {
  const [open, setOpen] = useState("");
  const n = Object.keys(bag.cards).length;
  const card = CARDS.find((c) => c.id === open);
  return (
    <section>
      <div className="tally"><h3>{n === CARDS.length ? "Every postcard there is" : `${n} of ${CARDS.length} postcards`}</h3><i className="meter"><u style={{ width: `${Math.max(3, (n / CARDS.length) * 100)}%` }} /></i></div>
      {!n && <><p className="soft">He hasn't written yet. Mostly because he hasn't been anywhere.</p><div className="stack"><button className="b pri" onClick={toTrips}>Send him somewhere</button></div></>}
      <ul className="album">{CARDS.map((c) => <li key={c.id}>{c.id in bag.cards ? <button aria-label={`Read the postcard from ${placeName(c.place)}`} onClick={() => setOpen(c.id)}><Front card={c} mini={mini} pal={bag.cards[c.id]} /></button> : <span className="gap"><b>{placeName(c.place)}</b></span>}</li>)}</ul>
      {card && <Sheet title={placeName(card.place)} close={() => setOpen("")}><Full card={card} mini={mini} pal={bag.cards[card.id]} /></Sheet>}
    </section>
  );
}

const MOVES: [Move, string][] = [["wave", "Wave"], ["spin", "Spin"], ["hop", "Hop"], ["flip", "Backflip"], ["dance", "Dance"], ["zoom", "Zoomies"], ["nod", "Yes, boss"], ["nap", "Nap"]];
export function Tricks({ mini, still }: { mini: Mini; still: boolean }) {
  const stage = useRef<Stage | null>(null);
  return (
    <section className="stunts">
      <div className="ring2"><MiniStage mini={mini} still={still} onStage={(s) => { stage.current = s; }} /></div>
      <div className="chips">{MOVES.map(([m, name]) => <button key={m} onClick={() => { if (m === "nap") void stage.current?.wear({ ...mini, eyes: "sleepy" }).then(() => { stage.current?.act("nap"); setTimeout(() => void stage.current?.wear(mini), 4300); }); else stage.current?.act(m); if (m === "nap") [0, 700, 1500].forEach((ms) => setTimeout(() => note(240, 0.5, 0.05, "sine"), ms)); else squeak(m !== "nod"); buzz(10); }}>{name}</button>)}</div>
    </section>
  );
}
