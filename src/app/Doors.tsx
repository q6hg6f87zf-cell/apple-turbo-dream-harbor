import { useEffect, useMemo, useState } from "react";
import { ALL_NAMES, doorsIn, offers, type Door } from "../lib/home/doors";
import type { Folk, Mini } from "../lib/home/shape";
import { getFolks } from "./api";
import { Face, Icon } from "./bits";
import { APPS, type App } from "./content";
import { buzz } from "./sound";

/** Pointing people at things with an @: what's offered while somebody's typing one, and the buttons a message turns into. */
export type Art = (a: App) => string;
const nameOf = (d: Door) => APPS[d.id as App];

/** Under a message that has "@draws" in it: one tap and they're there. */
export function DoorCards({ body, art, go, live }: { body: string; art: Art; go(p: string): void; live: boolean }) {
  const all = useMemo(() => doorsIn(body), [body]);
  if (!all.length) return null;
  return (
    <div className="doorways">{all.map((d) => (
      <button type="button" key={d.id} onClick={() => { buzz(10); go(d.id); }}>
        <span className="dooricon"><img src={art(d.id as App)} alt="" draggable={false} /></span>
        <span className="doorsay"><b>{nameOf(d)}</b><small>{d.id === "live" && live ? "Brent's LIVE right now" : d.line}</small></span>
        {d.id === "live" && live ? <em>LIVE</em> : null}
        <i><Icon d="M9 5l7 7-7 7" /></i>
      </button>
    ))}</div>
  );
}
/** The app's name in the middle of a sentence. */
export const DoorWord = ({ d, art, go }: { d: Door; art: Art; go(p: string): void }) => <button type="button" className="doorword" onClick={() => go(d.id)}><img src={art(d.id as App)} alt="" draggable={false} /><span translate="yes">{nameOf(d)}</span></button>;

type Person = { u: string; name: string; mini: Mini; face?: string };
export type Offer = { at: string; key: string; app?: Door; who?: Person; all?: boolean };
/** Who and what an @ could mean so far: whoever's about first, then the apps, then the rest of the squad. */
export function useOffers(half: string | undefined, about: Person[], me: string, owner: boolean): Offer[] {
  const [folks, setFolks] = useState<{ q: string; list: Folk[] }>({ q: "", list: [] });
  useEffect(() => {
    if (!half) return;
    let old = false;
    const t = setTimeout(() => void getFolks(half).then((f) => !old && f && setFolks({ q: half, list: f })), 180);
    return () => { old = true; clearTimeout(t); };
  }, [half]);
  return useMemo(() => {
    if (half === undefined) return [];
    const fits = (u: string, name: string) => u.startsWith(half) || name.toLowerCase().split(/\s+/).some((w) => w.startsWith(half)) || u.split("_").some((w) => w.startsWith(half));
    const near = [...new Map(about.map((p) => [p.u, p])).values()].filter((p) => p.u !== me && fits(p.u, p.name)).slice(0, half ? 4 : 3);
    const far = half ? folks.list.filter((f) => f.username !== me && f.username !== "tyrone" && !near.some((p) => p.u === f.username) && fits(f.username, f.name)).slice(0, 6 - near.length).map((f): Person => ({ u: f.username, name: f.name, mini: f.mini, face: f.face })) : [];
    const people = (l: Person[]): Offer[] => l.map((who) => ({ key: `@${who.u}`, at: who.u, who }));
    const apps = offers(half, half ? 4 : 5).map((app): Offer => ({ key: app.id, at: app.names[0], app }));
    const all: Offer[] = owner && ALL_NAMES.slice(0, 2).some((n) => n.startsWith(half)) && half ? [{ key: "all", at: "everybody", all: true }] : [];
    // An app they're typing the real name of comes first. One that only goes by it in another language waits behind the people.
    const [named, also] = half.length > 1 ? [apps.filter((o) => o.at.startsWith(half)), apps.filter((o) => !o.at.startsWith(half))] : [[], apps];
    return [...all, ...named, ...people(near), ...also, ...people(far)].slice(0, 9);
  }, [half, about, me, owner, folks]);
}
/** The little list over the box. */
export function Offers({ list, at, pick, art }: { list: Offer[]; at: number; pick(o: Offer): void; art: Art }) {
  return (
    <ul className="offers" role="listbox" aria-label="People and apps">{list.map((o, i) => (
      <li key={o.key}><button type="button" role="option" aria-selected={i === at} onPointerDown={(e: { preventDefault(): void }) => e.preventDefault()} onClick={() => pick(o)}>
        {o.app ? <span className="dooricon"><img src={art(o.app.id as App)} alt="" /></span> : o.all ? <span className="dooricon"><img src="/icons/squad.webp" alt="" /></span> : <Face u={o.who!.u} face={o.who!.face} mini={o.who!.mini} />}
        <span className="doorsay">{o.app ? <b>{nameOf(o.app)}</b> : o.all ? <b>Everybody</b> : <b translate="no">{o.who!.name}</b>}<small>{o.app ? o.app.line : o.all ? "Rings every phone with alerts on" : <span translate="no">@{o.at}</span>}</small></span>
        {o.app && <em>App</em>}
      </button></li>
    ))}</ul>
  );
}
