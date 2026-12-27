import { useCallback, useEffect, useRef, useState } from "react";
import { ARCADE_DAILY, dayOf, type Bag, type Gave } from "../lib/home/bag";
import type { Mini } from "../lib/home/shape";
import type { Run } from "../scene/run.js";
import { endGame, startGame, type Club } from "./api";
import { Icon, MiniPic, num } from "./bits";
import { Way } from "./Club";
import { Page } from "./Win";

type Game = "run" | "trail";
type End = { score: number; gave: Gave | null };
/** Two games that run right here, played as your own mini. */
export function Arcade({ purse, mini, onBag, go }: { purse: Club; mini: Mini; onBag(b: Bag): void; go(p: string): void }) {
  const [game, setGame] = useState<Game | "">("");
  const [quiet, setQuiet] = useState(false);
  const { bag } = purse;
  const today = bag.played.day === dayOf(Date.now()) ? bag.played.dust : 0;
  const finish = useCallback(async (g: Game, score: number): Promise<Gave | null> => {
    const r = await endGame(g, score);
    if (!r.ok) return null;
    onBag(r.bag);
    return r.gave;
  }, [onBag]);
  useEffect(() => { try { setQuiet(localStorage.getItem("quiet") === "1"); } catch { /* Sound stays on. */ } }, []);
  const hush = () => { setQuiet(!quiet); try { localStorage.setItem("quiet", quiet ? "0" : "1"); } catch { /* Not remembered. */ } };
  if (game) {
    const P = game === "run" ? MoonRun : StarTrail;
    return <div className="playing"><P mini={mini} best={bag[game]} quiet={quiet} hush={hush} finish={finish} onQuit={() => setGame("")} /></div>;
  }
  return (
    <Page className="arcade">
      <div className="games">
        <button className="game g-run" onClick={() => setGame("run")}><MiniPic mini={{ ...mini, aura: "none" }} kind="full" px={420} /><b>Moon Run</b><span>Dodge the rocks, jump the logs, grab the stars.</span><small>{bag.run ? `Best ${num(bag.run)} m` : "Not ridden yet"}</small></button>
        <button className="game g-trail" onClick={() => setGame("trail")}><Seven lit={-1} /><b>Star Trail</b><span>The stars light up in order. Follow them back.</span><small>{bag.trail ? `Best ${num(bag.trail)} stars` : "Not followed yet"}</small></button>
      </div>
      <div className="tally"><h3>Today's dust from playing</h3><span>{today} of {ARCADE_DAILY}</span><i className="meter"><u style={{ width: `${Math.max(3, (today / ARCADE_DAILY) * 100)}%` }} /></i></div>
      <p className="fine">You can play as long as you like. Best scores unlock paint, hats and a jetpack.</p>
      <h3>More to do</h3>
      <ul className="ways2"><Way icon="world" name="Tracks in the yard" text="A new critter passes through every night. One try to meet it." act={<button className="b sec" onClick={() => go("club")}>Look</button>} /></ul>
    </Page>
  );
}
type Play = { mini: Mini; best: number; quiet: boolean; hush(): void; finish(g: Game, score: number): Promise<Gave | null>; onQuit(): void };

let audio: AudioContext | null = null;
/** One soft note. */
function note(hz: number, long = 0.3, loud = 0.09, kind: OscillatorType = "triangle") {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    const t = audio.currentTime;
    o.type = kind;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + long + 0.05);
  } catch {
    // No sound on this device.
  }
}
const Sound = ({ quiet, hush }: { quiet: boolean; hush(): void }) => <button className="round" onClick={hush} aria-label={quiet ? "Turn sound on" : "Turn sound off"}><Icon d={quiet ? "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"} /></button>;
/** What you got, once a game's over. */
function Result({ end, best, unit, again, quit }: { end: End; best: number; unit: string; again(): void; quit(): void }) {
  const { score, gave } = end;
  return (
    <div className="result" role="status">
      <h3>{num(score)} {unit}</h3>
      <p>{gave ? <>{gave.best ? "A new best. " : best ? `Best so far: ${num(best)}. ` : ""}{gave.dust ? `${gave.dust} Moon Dust in your pocket.` : "You've had all of today's dust, so that one was for glory."}</> : "That score didn't reach Tyrone, so it hasn't been counted."}</p>
      <div className="row2"><button className="b pri" onClick={again}>Go again</button><button className="b sec" onClick={quit}>Arcade</button></div>
    </div>
  );
}

function MoonRun({ mini, best, quiet, hush, finish, onQuit }: Play) {
  const c = useRef<HTMLCanvasElement>(null);
  const run = useRef<Run | null>(null);
  const out = useRef<HTMLElement>(null);
  const [ready, setReady] = useState<"" | "yes" | "flat">("");
  const [on, setOn] = useState(false);
  const [end, setEnd] = useState<End | null>(null);
  const loud = useRef(!quiet);
  loud.current = !quiet;
  useEffect(() => {
    let dead = false;
    void import("../scene/run.js").then((m) => m.makeRun(c.current!, mini, {
      calm: matchMedia("(prefers-reduced-motion:reduce)").matches,
      onScore: (n) => { if (out.current) out.current.textContent = `${n} m`; },
      onStar: () => loud.current && note(880 + Math.random() * 300, 0.18, 0.05),
      onEnd: (score) => { setOn(false); if (loud.current) note(130, 0.6, 0.12, "sawtooth"); void finish("run", score).then((gave) => !dead && setEnd({ score, gave })); },
    })).then((r) => { if (dead) return r.dispose(); run.current = r; setReady("yes"); }).catch((e: unknown) => { console.error("[run]", e); if (!dead) setReady("flat"); });
    return () => { dead = true; run.current?.dispose(); run.current = null; };
    // One game per visit. Changing your mini happens somewhere else.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    setEnd(null);
    await startGame("run");
    run.current?.start();
    setOn(true);
  };
  return (
    <>
      <canvas ref={c} className="field" role="img" aria-label="Moon Run. Swipe or use the arrow keys to change lanes, tap or press space to jump." />
      <div className="hud"><b ref={out as never} aria-hidden="true">{on ? "0 m" : ""}</b><Sound quiet={quiet} hush={hush} /></div>
      {end ? <Result end={end} best={best} unit="metres" again={() => void start()} quit={onQuit} /> : !on && (
        <div className="result"><h3>Moon Run</h3><p>{ready === "flat" ? "This device can't draw the moon in 3D, so this one won't run here. Star Trail will." : "Swipe left or right to change lanes. Tap or swipe up to jump. Arrow keys work too."}</p>
          <div className="row2">{ready !== "flat" && <button className="b pri" disabled={!ready} onClick={() => void start()}>{ready ? "Ride" : "Warming up"}</button>}<button className="b sec" onClick={onQuit}>Arcade</button></div></div>
      )}
    </>
  );
}

const SKY: [number, number][] = [[18, 30], [36, 16], [60, 22], [82, 38], [68, 60], [40, 56], [24, 80]];
const NOTES = [262, 294, 330, 392, 440, 523, 587];
const NAMES = ["Red", "Orange", "Gold", "Green", "Blue", "Violet", "Pink"];
function Seven({ lit, tap, off }: { lit: number; tap?(i: number): void; off?: boolean }) {
  return (
    <div className="seven">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={SKY.map((p) => p.join()).join(" ")} /></svg>
      {SKY.map(([x, y], i) => { const s = { left: `${x}%`, top: `${y}%` }; const k = `s${i}${lit === i ? " lit" : ""}`; return tap ? <button key={i} className={k} style={s} aria-label={`${NAMES[i]} star`} disabled={off} onClick={() => tap(i)} /> : <i key={i} className={k} style={s} />; })}
    </div>
  );
}
function StarTrail({ best, quiet, hush, finish, onQuit }: Play) {
  const [seq, setSeq] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const [lit, setLit] = useState(-1);
  const [mode, setMode] = useState<"ready" | "watch" | "yours" | "over">("ready");
  const [end, setEnd] = useState<End | null>(null);
  const loud = useRef(!quiet);
  loud.current = !quiet;
  const dead = useRef(false);
  useEffect(() => { dead.current = false; return () => { dead.current = true; }; }, []);
  const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const show = async (s: number[]) => {
    setMode("watch");
    await wait(650);
    const beat = Math.max(300, 620 - s.length * 22);
    for (const i of s) {
      if (dead.current) return;
      setLit(i);
      if (loud.current) note(NOTES[i]);
      await wait(beat * 0.68);
      setLit(-1);
      await wait(beat * 0.32);
    }
    setAt(0);
    if (!dead.current) setMode("yours");
  };
  const more = (s: number[]) => { let n = Math.floor(Math.random() * 7); if (n === s.at(-1)) n = (n + 1 + Math.floor(Math.random() * 6)) % 7; const next = [...s, n]; setSeq(next); void show(next); };
  const start = async () => { setEnd(null); await startGame("trail"); more([]); };
  const tap = async (i: number) => {
    if (mode !== "yours") return;
    setLit(i);
    setTimeout(() => !dead.current && setLit((l) => (l === i ? -1 : l)), 200);
    if (seq[at] !== i) {
      setMode("over");
      if (loud.current) note(110, 0.7, 0.12, "sawtooth");
      setLit(seq[at]);
      const score = seq.length - 1;
      const gave = await finish("trail", score);
      if (!dead.current) setEnd({ score, gave });
      return;
    }
    if (loud.current) note(NOTES[i]);
    if (at + 1 < seq.length) return setAt(at + 1);
    more(seq);
  };
  return (
    <div className="starry">
      <div className="hud"><b role="status">{mode === "watch" ? "Watch" : mode === "yours" ? `Your turn, ${at + 1} of ${seq.length}` : ""}</b><Sound quiet={quiet} hush={hush} /></div>
      <Seven lit={lit} tap={(i) => void tap(i)} off={mode !== "yours"} />
      {end ? <Result end={end} best={best} unit={end.score === 1 ? "star" : "stars"} again={() => void start()} quit={onQuit} /> : mode === "ready" && (
        <div className="result"><h3>Star Trail</h3><p>Watch the stars light up, then tap them in the same order. One more every time.</p><div className="row2"><button className="b pri" onClick={() => void start()}>Start</button><button className="b sec" onClick={onQuit}>Arcade</button></div></div>
      )}
    </div>
  );
}
