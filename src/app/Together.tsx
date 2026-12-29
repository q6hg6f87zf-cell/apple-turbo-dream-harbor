import { useCallback, useEffect, useRef, useState } from "react";
import { ROMP_DUST, ROMPS, type Caller, type Company, type Romp, type Romped } from "../lib/home/romp";
import type { Playground as World } from "../scene/play.js";
import { getCompany, romp as ask } from "./api";
import { Icon, MiniPic } from "./bits";
import { sound, wake } from "./chirps";

/** Georgies who've come over, on both people's screens: who's here, what the two of them get up to, and who won. */

/** Asks who's over every few seconds while there's somebody to play with, and plays whatever the other person starts. */
export function useCompany(who: string, on: boolean, world: World | null) {
  const [all, setAll] = useState<Company | null>(null);
  const seen = useRef(0);
  /** Something that's been started and hasn't been shown yet, because the place is still opening up or somebody's busy. */
  const [next, setNext] = useState<Romped | null>(null);
  const load = useCallback(async () => {
    const c = await getCompany(who);
    if (!c) return;
    setAll(c);
    if (c.last && c.last.id > seen.current) { seen.current = c.last.id; if (c.last.ago < 15_000) setNext(c.last); }
  }, [who]);
  const some = Boolean(all?.callers.length);
  useEffect(() => {
    if (!on) return;
    let stop = false;
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = async () => { clearTimeout(t); if (stop || document.hidden) return; await load(); if (!stop) t = setTimeout(go, some ? 3500 : 15_000); };
    const back = () => { if (!document.hidden) void go(); };
    void go();
    document.addEventListener("visibilitychange", back);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", back); };
  }, [on, load, some]);
  useEffect(() => {
    if (!next || !world) return;
    let n = 0;
    const go = () => { if (world.romp(next.kind, next.u, next.id) || n++ > 16) { setNext(null); clearInterval(t); } };
    const t = setInterval(go, 500);
    go();
    return () => clearInterval(t);
  }, [next, world]);
  /** One of them starts it. Says what each of them got for it, or null if it didn't happen. */
  const start = useCallback(async (guest: string, kind: Romp): Promise<number | null> => {
    const r = await ask({ host: who, guest, kind });
    if (!r.ok || !r.last) return null;
    seen.current = Math.max(seen.current, r.last.id);
    setNext(r.last);
    void load();
    return r.dust ?? 0;
  }, [who, load]);
  return { all, start, load };
}

/** What the two of them can do, and a line about how it's going. */
export function Duo({ c, name, title, watching, doing, won, start, close, page }: { c: Caller; /** The other person. */ name: string; title: string; /** Whether the other person's looking right now. */ watching: boolean; /** What they're in the middle of. */ doing: string; /** Who won the last race, in words. */ won: string; start(kind: Romp): Promise<number | null>; close?(): void; page?(): void }) {
  const [asked, setAsked] = useState<Romp | "">("");
  const [got, setGot] = useState(0);
  const [stuck, setStuck] = useState(false);
  const on = ROMPS.find((r) => doing === `romp:${r.id}`);
  useEffect(() => { if (on) setAsked(""); }, [on]);
  useEffect(() => { if (!got) return; const t = setTimeout(() => setGot(0), 6000); return () => clearTimeout(t); }, [got]);
  const tap = async (k: Romp) => {
    if (on || asked) return;
    wake();
    sound("pop");
    setStuck(false);
    setAsked(k);
    const dust = await start(k);
    if (dust === null) { setAsked(""); setStuck(true); } else { if (dust) setGot(dust); setTimeout(() => setAsked(""), 4000); }
  };
  return (
    <div className="both2">
      <div className="duotop">
        <span className={watching ? "who on" : "who"}><MiniPic mini={c.mini} px={176} /></span>
        <div><b>{title}</b><small role="status">{stuck ? "That didn't take. Try again in a moment." : on ? on.line : won || (watching ? `${name} is watching too` : c.days > 1 ? `${c.days} days together` : c.days ? "First day together" : "Pick something for the two of them to do.")}</small></div>
        {got > 0 && <em>{`+${got} dust each`}</em>}
        {page && !got && <button className="x" aria-label={`See ${name}'s page`} onClick={page}><Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c.8-4 4-6 8-6s7.200 2 8 6" /></button>}
        {close && <button className="x" aria-label="Close" onClick={close}><Icon d="M5 5l14 14M19 5L5 19" /></button>}
      </div>
      <div className="cmds" role="group" aria-label="Things they can do together">{ROMPS.map((r) => <button key={r.id} aria-pressed={on?.id === r.id || asked === r.id || undefined} disabled={Boolean(on || asked) && on?.id !== r.id && asked !== r.id} onClick={() => void tap(r.id)}><Icon d={r.d} /><span>{r.name}</span></button>)}</div>
      {!c.paid && <p className="fine">{`The first thing they do together each day is worth ${ROMP_DUST} Moon Dust to both of you.`}</p>}
    </div>
  );
}
