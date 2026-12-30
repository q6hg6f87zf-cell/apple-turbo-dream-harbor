import { useEffect, useMemo, useRef, useState } from "react";
import type { Dot, Pin } from "../lib/home/shape";
import { tidyPin } from "../lib/home/shape";
import { Face, Icon, Sheet } from "./bits";
import { GLASS } from "./MemorySlips";

/** The parts round the globe: pinning a real spot, looking somebody up, and who's where. */
export const PIN = "M12 21.500s-6.500-6.300-6.500-11.300a6.500 6.500 0 0 1 13 0c0 5-6.500 11.300-6.500 11.300zM12 7.800a2.400 2.400 0 1 0 .01 0";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Somebody in Settings asked for it, so the map opens straight on it. */
let wanted = false;
export const pinNext = () => { wanted = true; };
export const pinWanted = () => { const w = wanted; wanted = false; return w; };
/** Where a light sits, in words. Only a pin is where somebody really is, so the rest say so. */
export const whereabouts = (d: Dot) => (d.pinned ? d.where : `Somewhere in ${d.where}`);

/** Before anybody's real spot goes up, what it means in plain words. Their phone's only asked once they press the button. */
export function PinAsk({ area, moving, found, point, close }: { area: string; moving: boolean; found(at: Pin): void; point(): void; close(): void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const locate = () => {
    if (!navigator.geolocation) return setNote("This browser can't tell me. Point to it yourself instead.");
    setBusy(true);
    setNote("");
    navigator.geolocation.getCurrentPosition((p) => {
      if (!here.current) return;
      setBusy(false);
      // Rounded right here, so the exact one never leaves the phone.
      const at = tidyPin({ lat: p.coords.latitude, lon: p.coords.longitude });
      if (at) found(at); else setNote("That didn't come through. Point to it yourself instead.");
    }, (e) => {
      if (!here.current) return;
      setBusy(false);
      setNote(e.code === 1 ? "Your phone won't share it with this site. Point to it yourself, or allow location in its settings." : "That didn't come through. Point to it yourself instead.");
    }, { timeout: 15_000, maximumAge: 600_000 });
  };
  return (
    <article className="wroomy">
      <header><i className="wbadge"><Icon d={PIN} /></i><div><h3>{moving ? "Move your pin" : "Pin your real spot"}</h3></div><button aria-label="Close" onClick={close}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
      {!moving && <p>{`Right now you're a random spot in ${area}.`}</p>}
      <p><b>Everybody in the squad will see where you really are.</b> <span>It's good to about a kilometre. It never follows you around, and you can take it out any time.</span></p>
      <p className="fine">Not many neighbours? Point to the nearest town instead.</p>
      {note && <p className="trouble" role="alert">{note}</p>}
      <footer><button className="b sec" onClick={point}>Point to it</button><button className="b pri" disabled={busy} onClick={locate}>{busy ? "Asking your phone" : "Use where I am"}</button></footer>
    </article>
  );
}
/** The world slides under the pin until it's on the right place. Nothing's saved until they say so. */
export function PinAim({ near, busy, trouble, town, put, close }: { town(): void; near: { name: string; km: number } | null; busy: boolean; trouble: boolean; put(): void; close(): void }) {
  return (
    <article className="waim">
      <p role="status">{near ? <b>{near.km < 4 ? `Right by ${near.name}` : `${near.km} km from ${near.name}`}</b> : <b>Drag the world under the pin</b>}{near && <span>Drag the world to move it, pinch to come closer.</span>}</p>
      <button className="b sec" onClick={town}><Icon d={GLASS} />Go to a town</button>
      {trouble && <p className="trouble" role="alert">That didn't save, so nothing has changed. Try again in a moment.</p>}
      <footer><button className="b sec" onClick={close}>Never mind</button><button className="b pri" disabled={busy} onClick={put}>{busy ? "Pinning it" : "Pin it here"}</button></footer>
    </article>
  );
}
export type Town = { name: string; lat: number; lon: number };
/** The quick way there: a town by name, the closest first. */
export function TownFind({ towns, from, pick, close }: { towns: Town[]; from: Pin; pick(t: Town): void; close(): void }) {
  const [q, setQ] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => box.current?.focus(), []);
  const hits = useMemo(() => {
    const w = plain(q).trim();
    const c = Math.cos((from.lat * Math.PI) / 180);
    const far = (t: Town) => Math.round(Math.hypot(t.lat - from.lat, (((t.lon - from.lon + 540) % 360) - 180) * c) * 111.2);
    return towns.filter((t) => plain(t.name).includes(w)).map((t) => ({ t, km: far(t), first: w && plain(t.name).startsWith(w) ? 0 : 1 })).sort((a, b) => a.first - b.first || a.km - b.km).slice(0, 12);
  }, [q, towns, from]);
  return (
    <Sheet title="Go to a town" close={close} className="wwho">
      <label className="wfind"><Icon d={GLASS} /><input ref={box} type="search" value={q} aria-label="Go to a town" placeholder="A town or city" autoComplete="off" onChange={(e: { target: { value: string } }) => setQ(e.target.value)} /></label>
      {hits.length ? <ul className="wtowns">{hits.map(({ t, km }) => <li key={`${t.name}${t.lat}`}><button onClick={() => { close(); pick(t); }}><b translate="no">{t.name}</b><small>{`${km} km away`}</small></button></li>)}</ul> : <p className="soft" role="status">That one's not on my map. Try a bigger town near it.</p>}
    </Sheet>
  );
}
export type Area = { name: string; who: number[] };
/** Everybody on the map by state or country, the busiest first. */
export function areasOf(dots: Dot[]): Area[] {
  const all = new Map<string, number[]>();
  dots.forEach((d, i) => all.set(d.area, [...(all.get(d.area) ?? []), i]));
  return [...all].map(([name, who]) => ({ name, who })).sort((a, b) => b.who.length - a.who.length || a.name.localeCompare(b.name));
}
/** Looking somebody up, instead of hunting for them round a globe. */
export function WhoIsWhere({ dots, pick, close }: { dots: Dot[]; pick(i: number): void; close(): void }) {
  const [q, setQ] = useState("");
  const areas = useMemo(() => {
    const w = plain(q).split(/\s+/).filter(Boolean);
    return areasOf(dots).map((a) => ({ ...a, who: a.who.filter((i) => { const t = plain(`${dots[i].name} ${dots[i].u} ${dots[i].where}`); return w.every((x) => t.includes(x)); }) })).filter((a) => a.who.length);
  }, [dots, q]);
  return (
    <Sheet title="Everybody on the map" close={close} className="wwho">
      <label className="wfind"><Icon d={GLASS} /><input type="search" value={q} aria-label="Find somebody" placeholder="A name or a place" autoComplete="off" onChange={(e: { target: { value: string } }) => setQ(e.target.value)} /></label>
      {!areas.length && <p className="soft" role="status">Nobody by that name's on the map.</p>}
      {areas.map((a) => (
        <section key={a.name}><h3><span>{a.name}</span><small translate="no">{a.who.length}</small></h3>
          <ul>{a.who.map((i) => <li key={dots[i].u}><button onClick={() => { close(); pick(i); }}><Face u={dots[i].u} face={dots[i].face} mini={dots[i].mini} /><b translate="no">{dots[i].name}</b>{dots[i].pinned && <Icon d={PIN} />}</button></li>)}</ul>
        </section>
      ))}
    </Sheet>
  );
}
