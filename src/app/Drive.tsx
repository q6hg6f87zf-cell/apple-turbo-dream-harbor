import { useCallback, useEffect, useRef, useState } from "react";
import type { Playground as World, Told } from "../scene/play.js";
import { Icon } from "./bits";
import { sound, wake } from "./chirps";

export const WHEEL = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.800a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zM3.600 10.200l6.300.9M20.400 10.200l-6.300.9M12 14.200V21";
const STAR = "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z";
const FLAG = "M6 21V4M6 5h12l-2.500 4L18 13H6";
type Race = { line: number; at: number } | null;
type Shout = { id: number; text: string; big?: boolean };
/** The fastest they've gone round, kept on this phone. Each track has its own, and a track that's been redrawn is a new track. */
const KEY = "georgie-laps";
const laps = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>; } catch { return {}; } };
function keep(k: string, secs: number): { best: number; first: boolean; beat: boolean } {
  const all = laps();
  const was = all[k];
  const beat = was === undefined || secs < was;
  if (beat) { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...Object.entries(all).filter(([x]) => x !== k), [k, secs]].slice(-30)))); } catch { /* It'll be forgotten, that's all. */ } }
  return { best: beat ? secs : was, first: was === undefined, beat };
}
export const clock = (s: number) => `${s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : Math.floor(s)}.${Math.floor((s * 10) % 10)}`;

/** Everything the playground says while somebody's driving, kept for the screen. `track` turns a line's number into its own name. */
export function useDriving(track: (line: number) => string) {
  const [on, setOn] = useState(false);
  const [stars, setStars] = useState<{ got: number; of: number; secs: number } | null>(null);
  const [race, setRace] = useState<Race>(null);
  const [shout, setShout] = useState<Shout | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const name = useRef(track);
  name.current = track;
  // Something big gets its moment. A small one that turns up on top of it waits for next time.
  const say = useCallback((text: string, big = false) => setShout((was) => (was?.big && !big && Date.now() - was.id < 2600 ? was : { id: Date.now(), text, big })), []);
  useEffect(() => { if (!shout) return; const t = setTimeout(() => setShout(null), shout.big ? 3400 : 1900); return () => clearTimeout(t); }, [shout]);
  const hear = useCallback((e: Told) => {
    if (e.drive !== undefined) { setOn(e.drive); setShout(null); setBest(null); }
    if (e.stars !== undefined) { setStars(e.stars); if (e.stars && e.stars.got === e.stars.of) say(`All of them, in ${clock(e.stars.secs)} seconds!`, true); }
    if (e.race !== undefined) { setRace(e.race); if (e.race) setBest(laps()[name.current(e.race.line)] ?? null); }
    if (e.lap) { const r = keep(name.current(e.lap.line), e.lap.secs); setBest(r.best); const s = clock(e.lap.secs); say(r.first ? `${s} seconds. That's the one to beat.` : r.beat ? `${s} seconds. Your best yet!` : `${s} seconds`, r.beat); }
    if (e.air) say(`${e.air.toFixed(1)} seconds in the air`);
    if (e.stunt) say(e.stunt === "goal" ? "Goal!" : "Right through the middle!", true);
  }, [say]);
  return { on, stars, race, shout, best, hear };
}
/** The clock on a lap. It's on the page, not in the scene, so it only ever touches the one bit of text. */
function Lap({ at, best }: { at: number; best: number | null }) {
  const el = useRef<HTMLElement>(null);
  useEffect(() => { const t = setInterval(() => { if (el.current) el.current.textContent = clock((Date.now() - at) / 1000); }, 100); return () => clearInterval(t); }, [at]);
  return <p className="lapclock"><Icon d={FLAG} /><b ref={el} translate="no">0.0</b>{best !== null && <small>{`Best ${clock(best)}`}</small>}</p>;
}
/** What's on the screen while they're driving. The steering's anywhere there isn't a button. */
export function Driving({ world, state, done }: { world: World; state: ReturnType<typeof useDriving>; done(): void }) {
  const [told, setTold] = useState(true);
  useEffect(() => { const t = setTimeout(() => setTold(false), 6500); return () => clearTimeout(t); }, []);
  const { stars, race, shout, best } = state;
  // A held button that never hears it's been let go would leave him flat out for good.
  useEffect(() => { const off = () => world.boost(false); addEventListener("blur", off); return () => { removeEventListener("blur", off); off(); }; }, [world]);
  return (
    <div className="driving">
      <div className="dash">
        {stars && <p className="starcount" role="status"><Icon d={STAR} /><b>{`${stars.got} of ${stars.of}`}</b></p>}
        {race && <Lap at={race.at} best={best} />}
      </div>
      <button className="b pri letgo" onClick={() => { sound("pop", 0.3); done(); }}>Done</button>
      {shout && <p key={shout.id} className={shout.big ? "yell mighty" : "yell"} role="status">{shout.text}</p>}
      {told && <p className="steerhint">Put your thumb down anywhere and push him where you want to go. Get the stars.</p>}
      <div className="levers" role="group" aria-label="Driving">
        <button className="beep" onClick={() => { wake(); world.beep(); }}><Icon d="M4 10v4h3.500L13 18.500v-13L7.500 10zM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11" /><span>Beep</span></button>
        <button className="hop3" onPointerDown={(e) => { e.preventDefault(); wake(); world.hop(); }} onClick={(e) => { if (e.detail === 0) world.hop(); }}><Icon d="M4 18c2-9 6-13 9.500-13S19 9 20 14M16.500 11.500L20 14l2-3.800" /><span>Hop</span></button>
        <button className="gofast" onPointerDown={(e) => { e.preventDefault(); wake(); e.currentTarget.setPointerCapture(e.pointerId); world.boost(true); }} onPointerUp={() => world.boost(false)} onPointerCancel={() => world.boost(false)} onLostPointerCapture={() => world.boost(false)} onKeyDown={(e) => { if (e.code === "Enter" && !e.repeat) world.boost(true); }} onKeyUp={(e) => { if (e.code === "Enter") world.boost(false); }} onContextMenu={(e) => e.preventDefault()}><Icon d="M13 2.500L5 13.500h6l-1 8 8-11h-6z" /><span>Fast</span></button>
      </div>
    </div>
  );
}
/** What a track's called when nobody's named it: whose it is, and exactly how it goes. */
export const trackName = (who: string, p: number[] | undefined) => { let h = 5381; for (const n of p ?? []) h = Math.trunc((h * 33) ^ Math.round(n * 100)) >>> 0; return `${who}:${h.toString(36)}`; };
