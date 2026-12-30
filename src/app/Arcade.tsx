import { useCallback, useEffect, useRef, useState } from "react";
import { arcadeMost, dayOf, GAME_DUST, type Bag, type Gave } from "../lib/home/bag";
import type { Mini } from "../lib/home/shape";
import type { Hop, Landed } from "../scene/hop.js";
import type { Run } from "../scene/run.js";
import { endGame, getScores, startGame, type Club, type Scores } from "./api";
import { Face, MiniPic, num, Pick } from "./bits";
import { Way } from "./Club";
import { Air, clock, StarMap } from "./StarMap";
import { buzz, note, Sound } from "./sound";
import { Page } from "./Win";

type Game = "run" | "trail" | "hop";
type End = { score: number; gave: Gave | null };
/** Games that run right here, played as your own Georgie, and the squad's best at each. */
export function Arcade({ purse, mini, onBag, go }: { purse: Club; mini: Mini; onBag(b: Bag): void; go(p: string): void }) {
  const [game, setGame] = useState<Game | "map" | "">("");
  const [quiet, setQuiet] = useState(false);
  const { bag } = purse;
  const most = arcadeMost(bag, Date.now());
  const today = bag.played.day === dayOf(Date.now()) ? bag.played.dust : 0;
  const finish = useCallback(async (g: Game, score: number): Promise<Gave | null> => {
    const r = await endGame(g, score);
    if (!r.ok) return null;
    onBag(r.bag);
    return r.gave;
  }, [onBag]);
  useEffect(() => { try { setQuiet(localStorage.getItem("quiet") === "1"); } catch { /* Sound stays on. */ } }, []);
  const hush = () => { setQuiet(!quiet); try { localStorage.setItem("quiet", quiet ? "0" : "1"); } catch { /* Not remembered. */ } };
  if (game === "map") return <div className="playing"><StarMap bag={bag} onBag={onBag} quiet={quiet} hush={hush} onQuit={() => setGame("")} board={<Ranks only="map" />} /></div>;
  if (game) {
    const P = game === "run" ? MoonRun : game === "hop" ? MoonHop : StarTrail;
    return <div className="playing"><P mini={mini} best={bag[game]} quiet={quiet} hush={hush} finish={finish} onQuit={() => setGame("")} /></div>;
  }
  return (
    <Page className="arcade">
      <button className={`daily${bag.mapDay === dayOf(Date.now()) ? " done" : ""}`} onClick={() => setGame("map")}>
        <Few />
        <span><b>{"Today's Star Map"}</b><span>{bag.mapDay === dayOf(Date.now()) ? "Solved. A new one lands at midnight, Alberta time." : "One line, every square, stars in order."}</span>{bag.mapRun > 1 && <small><span translate="no">{bag.mapRun}</span> <span>days in a row</span></small>}</span>
      </button>
      <div className="games">
        <button className="game g-hop" onClick={() => setGame("hop")}><MiniPic mini={{ ...mini, aura: "none" }} kind="full" px={420} /><b>Moon Hop</b><span>Jump from world to world, ahead of the dark.</span><small>{bag.hop ? `Best ${num(bag.hop)} moons` : "Not hopped yet"}</small></button>
        <button className="game g-run" onClick={() => setGame("run")}><MiniPic mini={{ ...mini, aura: "none" }} kind="full" px={420} /><b>Moon Run</b><span>Swerve, jump and duck. It only gets faster.</span><small>{bag.run ? `Best ${num(bag.run)} m` : "Not ridden yet"}</small></button>
        <button className="game g-trail" onClick={() => setGame("trail")}><Seven lit={-1} /><b>Star Trail</b><span>The stars light up in order. Follow them back.</span><small>{bag.trail ? `Best ${num(bag.trail)} stars` : "Not followed yet"}</small></button>
      </div>
      <h3>The squad's best</h3>
      <Ranks />
      <div className="tally"><h3>Today's dust from playing</h3><span>{today} of {most}</span><i className="meter"><u style={{ width: `${Math.max(3, Math.min(1, today / most) * 100)}%` }} /></i></div>
      <p className="fine">You can play as long as you like. Best scores unlock paint, hats and a jetpack.</p>
      <h3>More to do</h3>
      <ul className="ways2"><Way icon="world" name="Tracks in the yard" text="A new critter passes through every night. One try to meet it." act={<button className="b sec" onClick={() => go("club")}>Look</button>} /></ul>
    </Page>
  );
}
type Play = { mini: Mini; best: number; quiet: boolean; hush(): void; finish(g: Game, score: number): Promise<Gave | null>; onQuit(): void };

/** What you got, once a game's over. */
function Result({ end, best, unit, game, again, quit }: { game: Game; end: End; best: number; unit: string; again(): void; quit(): void }) {
  const { score, gave } = end;
  return (
    <div className="result" role="status">
      <h3>{num(score)} {unit}</h3>
      <p>{gave ? <>{gave.best ? "A new best. " : best ? `Best so far: ${num(best)}. ` : ""}{gave.dust ? `${gave.dust} Moon Dust in your pocket.` : !GAME_DUST[game](score) ? "Too short for any dust that time." : "You've had all of today's dust, so that one was for glory."}</> : "That score didn't reach Tyrone, so it hasn't been counted."}</p>
      <div className="row2"><button className="b pri" onClick={again}>Go again</button><button className="b sec" onClick={quit}>Arcade</button></div>
      <Ranks only={game} />
    </div>
  );
}
const GAMES: [Game | "map", string][] = [["hop", "Moon Hop"], ["run", "Moon Run"], ["trail", "Star Trail"], ["map", "Star Map"]];
/** The squad's best, today or ever. Under a finished game it's only that one, and only the top of it. */
function Ranks({ only }: { only?: Game | "map" }) {
  const [game, setGame] = useState<Game | "map">(only ?? "hop");
  const [when, setWhen] = useState<"today" | "ever">("today");
  const [all, setAll] = useState<Scores | null | undefined>(undefined);
  useEffect(() => { let old = false; setAll(undefined); void getScores(game).then((s) => !old && setAll(s)); return () => { old = true; }; }, [game]);
  const rows = all?.[when] ?? [];
  const mine = rows.findIndex((r) => r.me);
  const top = only ? rows.slice(0, 5) : rows;
  const say = (n: number) => (game === "map" ? clock(n) : game === "run" ? `${num(n)} m` : num(n));
  return (
    <div className={only ? "ranks few" : "ranks"}>
      {!only && <Pick label="Which game" value={game} options={GAMES} onPick={setGame} />}
      <Pick label="When" value={when} options={[["today", "Today"], ["ever", "All time"]]} onPick={setWhen} />
      {all === undefined ? <p className="soft" role="status">Counting.</p> : !rows.length ? <p className="soft">{all ? "Nobody yet. It's yours for the taking." : "The scoreboard's stuck. Try again in a moment."}</p> : (
        <ol>{[...top, ...(only && mine >= 5 ? [rows[mine]] : [])].map((r) => { const at = rows.indexOf(r); return <li key={`${at}`} className={r.me ? "me" : undefined}><b translate="no">{at + 1}</b>{r.mini ? <Face u={r.u ?? ""} face={r.face} mini={r.mini} /> : <i aria-hidden="true" />}<span translate={r.mini ? "no" : undefined}>{r.name}</span><strong translate="no">{say(r.score)}</strong></li>; })}</ol>
      )}
    </div>
  );
}
/** A pill or two for what you're carrying, and a word when something good happens. */
function useCall() {
  const [word, setWord] = useState<{ n: number; text: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const call = useCallback((text: string) => { clearTimeout(timer.current); setWord((w) => ({ n: (w?.n ?? 0) + 1, text })); timer.current = setTimeout(() => setWord(null), 1300); }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [word && <p className="shout" key={word.n} role="status">{word.text}</p>, call] as const;
}

/** One tap: jump. The whole game is knowing when. */
function MoonHop({ mini, best, quiet, hush, finish, onQuit }: Play) {
  const c = useRef<HTMLCanvasElement>(null);
  const hop = useRef<Hop | null>(null);
  const [ready, setReady] = useState<"" | "yes" | "flat">("");
  const [on, setOn] = useState(false);
  const [score, setScore] = useState(0);
  const [got, setGot] = useState(0);
  const [end, setEnd] = useState<End | null>(null);
  const [shout, call] = useCall();
  const loud = useRef(!quiet);
  loud.current = !quiet;
  useEffect(() => {
    let dead = false;
    void import("../scene/hop.js").then((m) => m.makeHop(c.current!, mini, {
      calm: matchMedia("(prefers-reduced-motion:reduce)").matches,
      onScore: setScore,
      onLeap: () => { if (loud.current) note(330, 0.14, 0.05); },
      onNight: () => { call("The dark's coming up. Keep moving!"); if (loud.current) note(98, 0.9, 0.09, "sawtooth"); },
      onStar: () => { buzz(8); if (loud.current) note(1050, 0.2, 0.05); },
      onTether: (n, used) => { setGot(n); if (used) { buzz([20, 40, 20]); call("Lassoed!"); if (loud.current) note(196, 0.5, 0.09); } },
      onLand: (l: Landed) => { buzz(12); if (loud.current) note(392 * 2 ** (Math.min(l.quick, 12) / 12), 0.25, 0.07); if (l.skip > 1) call("Skipped one!"); else if (l.quick === 3) call("Quick feet"); else if (l.quick === 6) call("On fire"); else if (l.quick === 10) call("Unreal"); else if (l.kind === "crack") call("It's cracking. Go!"); else if (l.kind === "thorn") call("Mind the thorns"); },
      onEnd: (n) => { setOn(false); buzz(60); if (loud.current) note(130, 0.6, 0.12, "sawtooth"); void finish("hop", n).then((gave) => !dead && setEnd({ score: n, gave })); },
    })).then((h) => { if (dead) return h.dispose(); hop.current = h; setReady("yes"); }).catch((e: unknown) => { console.error("[hop]", e); if (!dead) setReady("flat"); });
    return () => { dead = true; hop.current?.dispose(); hop.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => { setEnd(null); await startGame("hop"); hop.current?.start(); setOn(true); };
  return (
    <>
      <canvas ref={c} className="field" role="img" aria-label="Moon Hop. Tap, or press space, to jump the way the dots point." />
      <div className="hud"><b translate="no">{on ? num(score) : ""}</b><span className="kit">{on && <span className={got >= 5 ? "lasso full" : "lasso"} aria-label={`Lasso, ${got} of 5 stars`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < got ? "on" : undefined} />)}</span>}<Sound quiet={quiet} hush={hush} /></span></div>
      {on && shout}
      {end ? <Result game="hop" end={end} best={best} unit={end.score === 1 ? "moon" : "moons"} again={() => void start()} quit={onQuit} /> : !on && (
        <div className="result"><h3>Moon Hop</h3><p>{ready === "flat" ? "This device can't draw the moon in 3D, so this one won't run here. Star Trail and the Star Map will." : "Georgie rolls round and round. Tap, and he jumps the way the dots point. Fiery worlds don't last, and thorns end it. Five stars fill the lasso, which saves him once. Eight moons up, the dark starts to follow."}</p>
          <div className="row2">{ready !== "flat" && <button className="b pri" disabled={!ready} onClick={() => void start()}>{ready ? "Jump in" : "Warming up"}</button>}<button className="b sec" onClick={onQuit}>Arcade</button></div></div>
      )}
    </>
  );
}

function MoonRun({ mini, best, quiet, hush, finish, onQuit }: Play) {
  const c = useRef<HTMLCanvasElement>(null);
  const run = useRef<Run | null>(null);
  const out = useRef<HTMLElement>(null);
  const [ready, setReady] = useState<"" | "yes" | "flat">("");
  const [on, setOn] = useState(false);
  const [kit, setKit] = useState({ shield: false, pull: false });
  const [shout, call] = useCall();
  const [end, setEnd] = useState<End | null>(null);
  const loud = useRef(!quiet);
  loud.current = !quiet;
  useEffect(() => {
    let dead = false;
    void import("../scene/run.js").then((m) => m.makeRun(c.current!, mini, {
      calm: matchMedia("(prefers-reduced-motion:reduce)").matches,
      onScore: (n) => { if (out.current) out.current.textContent = `${n} m`; },
      best,
      onStar: (n) => loud.current && note(660 * 2 ** ((Math.min(n, 13) - 1) / 12), 0.18, 0.05),
      onKit: (shield, pull) => setKit({ shield, pull: pull > 0 }),
      onCall: (what, name) => { const w = { close: "Close one! +8", chain: "Star streak!", shield: "Shield", magnet: "Star magnet", saved: "Shield's gone", best: "New best!", duck: "Duck! Swipe down", zone: name ?? "" }[what]; if (what !== "close") buzz(what === "saved" ? [30, 40, 30] : 12); if (loud.current && what !== "zone") note({ close: 740, chain: 1175, shield: 523, magnet: 587, saved: 165, best: 1047, duck: 440, zone: 0 }[what], 0.35, 0.07); call(w); },
      onEnd: (score) => { setOn(false); buzz(60); if (loud.current) note(130, 0.6, 0.12, "sawtooth"); void finish("run", score).then((gave) => !dead && setEnd({ score, gave })); },
    })).then((r) => { if (dead) return r.dispose(); run.current = r; setReady("yes"); }).catch((e: unknown) => { console.error("[run]", e); if (!dead) setReady("flat"); });
    return () => { dead = true; run.current?.dispose(); run.current = null; };
    // One game per visit. Changing your mini happens somewhere else.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    setEnd(null);
    await startGame("run");
    if (run.current) run.current.best = Math.max(best, end?.score ?? 0);
    run.current?.start();
    setOn(true);
  };
  return (
    <>
      <canvas ref={c} className="field" role="img" aria-label="Moon Run. Swipe or use the arrow keys to change lanes, tap or press space to jump, swipe down or use the down arrow to duck." />
      <div className="hud"><b ref={out as never} aria-hidden="true">{on ? "0 m" : ""}</b><span className="kit">{on && kit.shield && <span className="has">Shield</span>}{on && kit.pull && <span className="has red">Magnet</span>}<Sound quiet={quiet} hush={hush} /></span></div>
      {on && shout}
      {end ? <Result game="run" end={end} best={best} unit="metres" again={() => void start()} quit={onQuit} /> : !on && (
        <div className="result"><h3>Moon Run</h3><p>{ready === "flat" ? "This device can't draw the moon in 3D, so this one won't run here. Star Trail and the Star Map will." : "Swipe left or right to change lanes. Tap or swipe up to jump the logs, and swipe down to duck under the striped beams. Crystals are too tall to jump. A shield takes one hit for you, and a magnet pulls the stars in."}</p>
          <div className="row2">{ready !== "flat" && <button className="b pri" disabled={!ready} onClick={() => void start()}>{ready ? "Ride" : "Warming up"}</button>}<button className="b sec" onClick={onQuit}>Arcade</button></div></div>
      )}
    </>
  );
}

/** Seven stars, and the shapes they fall into as you get further. */
const SKIES: { name: string; at: [number, number][]; line: number[] }[] = [
  { name: "The Dipper", at: [[18, 30], [36, 16], [60, 22], [82, 38], [68, 60], [40, 56], [24, 80]], line: [0, 1, 2, 3, 4, 5, 6] },
  { name: "The Lantern", at: [[50, 12], [28, 32], [72, 32], [22, 60], [78, 60], [38, 84], [62, 84]], line: [0, 1, 3, 5, 6, 4, 2, 0] },
  { name: "The Fox", at: [[16, 20], [38, 34], [62, 34], [84, 20], [76, 60], [50, 84], [24, 60]], line: [0, 1, 2, 3, 4, 5, 6, 0] },
  { name: "The Wheel", at: [[50, 48], [50, 14], [82, 32], [82, 66], [50, 84], [18, 66], [18, 32]], line: [1, 2, 3, 4, 5, 6, 1] },
  { name: "The Moose", at: [[14, 26], [30, 44], [70, 44], [86, 26], [50, 58], [40, 84], [60, 84]], line: [0, 1, 4, 2, 3, 2, 4, 6, 5, 4] },
  { name: "The Comet", at: [[80, 18], [62, 34], [44, 26], [46, 52], [28, 48], [26, 74], [12, 88]], line: [0, 1, 2, 4, 6, 5, 3, 1] },
];
const NOTES = [262, 294, 330, 392, 440, 523, 587];
const NAMES = ["Red", "Orange", "Gold", "Green", "Blue", "Violet", "Pink"];
/** One star: a cut stone with a light in it. The colour comes from which one it is. */
const Orb = () => <svg viewBox="-50 -50 100 100" aria-hidden="true"><path className="halo5" d="M0-44C4-14 14-4 44 0 14 4 4 14 0 44-4 14-14 4-44 0-14-4-4-14 0-44z" /><path className="face5" d="M0-34 9.500-12.500 32.500-10.500 15.500 5 20.500 27.500 0 15.500-20.500 27.500-15.500 5-32.500-10.500-9.500-12.500z" /><path className="cut5" d="M0-34 0 0 32.500-10.500M0 0 20.500 27.500M0 0-20.500 27.500M0 0-32.500-10.500" /><path className="shine5" d="M0-34 9.500-12.500 0 0-9.500-12.500zM32.500-10.500 15.500 5 0 0zM-20.500 27.500-15.500 5 0 0z" /></svg>;
function Seven({ lit, tap, off, sky = 0 }: { lit: number; tap?(i: number): void; off?: boolean; sky?: number }) {
  const { at, line } = SKIES[sky % SKIES.length];
  return (
    <div className="seven">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline key={sky} className="haze" points={line.map((i) => at[i].join()).join(" ")} /><polyline key={`l${sky}`} points={line.map((i) => at[i].join()).join(" ")} /></svg>
      {at.map(([x, y], i) => { const s = { left: `${x}%`, top: `${y}%` }; const k = `s${i}${lit === i ? " lit" : ""}`; return tap ? <button key={i} className={k} style={s} aria-label={`${NAMES[i]} star`} disabled={off} onClick={() => tap(i)}><Orb /></button> : <i key={i} className={k} style={s}><Orb /></i>; })}
    </div>
  );
}
/** A taste of the day's map for its button. */
const Few = () => <svg className="fewmap" viewBox="0 0 60 60" aria-hidden="true"><path d="M10 10H50V30H30V50H50M10 10V50" /><circle cx="10" cy="50" r="6" /><circle cx="50" cy="10" r="6" /><circle cx="50" cy="50" r="6" /></svg>;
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
    const beat = Math.max(205, 600 - s.length * 31);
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
  // Every third star the sky rearranges itself, so it's the colours and notes that carry you, not the places.
  const base = Math.floor(Math.max(0, seq.length - 1) / 3);
  // Past seven it turns again, right before your go. The colours stay with their stars.
  const sky = base + (seq.length > 7 && (mode === "yours" || mode === "over") ? 1 : 0);
  const [again, setAgain] = useState(true);
  const [shout, call] = useCall();
  const more = (s: number[]) => { if (s.length === 7) call("Now the sky turns"); else if (s.length && s.length % 3 === 0) call(SKIES[(s.length / 3) % SKIES.length].name); let n = Math.floor(Math.random() * 7); if (n === s.at(-1)) n = (n + 1 + Math.floor(Math.random() * 6)) % 7; const next = [...s, n]; setSeq(next); void show(next); };
  const start = async () => { setEnd(null); setAgain(true); await startGame("trail"); more([]); };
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
  const press = useRef(tap);
  press.current = tap;
  useEffect(() => { const k = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 7) void press.current(n - 1); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  return (
    <div className="starry">
      <Air at={base} />
      <div className="hud"><b role="status">{mode === "watch" ? "Watch" : mode === "yours" ? `Your turn, ${at + 1} of ${seq.length}` : ""}</b><Sound quiet={quiet} hush={hush} /></div>
      <Seven sky={sky} lit={lit} tap={(i) => void tap(i)} off={mode !== "yours"} />
      {shout}
      {mode === "yours" && again && seq.length > 2 && <button className="b sec peek2" onClick={() => { setAgain(false); void show(seq); }}>Show me again, once</button>}
      {end ? <Result game="trail" end={end} best={best} unit={end.score === 1 ? "star" : "stars"} again={() => void start()} quit={onQuit} /> : mode === "ready" && (
        <div className="result"><h3>Star Trail</h3><p>Watch the stars light up, then tap them in the same order. One more every time, and quicker. Past seven the sky turns before your go, so follow the colours, not the places.</p><div className="row2"><button className="b pri" onClick={() => void start()}>Start</button><button className="b sec" onClick={onQuit}>Arcade</button></div></div>
      )}
    </div>
  );
}
