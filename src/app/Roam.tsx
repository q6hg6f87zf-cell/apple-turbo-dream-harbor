import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { dayOf, specksFor } from "../lib/home/bag";
import { glowOf, roomFor, spiritOf, type Fuel } from "../lib/home/dust";
import { habitsShown } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import { homeDay } from "../lib/home/zone";
import { Icon } from "./bits";
import { poke, sound, speak } from "./chirps";
import { tr } from "./lang";
import { feelIt, keen, letHimFeel, sense, useSense } from "./motion";
import type { Hooks, Loose, Truth } from "./roaming";
import type { Yard } from "./between";
import { buzz } from "./sound";
import { happened } from "./mischief";

/** When he'll run out, said the way you'd say it. */
export const lasts = (f: Fuel, now = Date.now()) => when(f, now, "Good till {0}", "Good till {0} tomorrow");
/** The same with hardly any room to say it in. */
const till = (f: Fuel, now: number) => when(f, now, "Till {0}", "Till tomorrow");
function when(f: Fuel, now: number, on: string, next: string): string {
  const end = new Date(f.at + f.n * 3_600_000);
  const lang = document.documentElement.lang || "en";
  const days = Math.round((Date.parse(end.toDateString()) - Date.parse(new Date(now).toDateString())) / 86_400_000);
  const time = end.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
  return days < 1 ? tr(on).replace("{0}", time) : days === 1 ? tr(next).replace("{0}", time) : tr(on).replace("{0}", end.toLocaleDateString(lang, { weekday: "long" }));
}
export const SPIRITS = { out: "Out of dust", low: "Running low", fine: "Doing fine", bright: "Glowing" } as const;
/** How much dust he's got, as a jar with that much in it. */
export function DustJar({ glow, size = 40 }: { glow: number; size?: number }) {
  return <i className={`dustjar${glow <= 0 ? " none" : ""}`} style={{ "--full": glow, width: size, height: size * 1.2 } as CSSProperties} aria-hidden="true"><i /></i>;
}

/** How he's doing for dust, up in the corner of his front page. Tap it to pour him some more. */
export function DustChip({ fuel, pour }: { fuel: Fuel; pour(): void }) {
  const now = Date.now();
  const glow = glowOf(fuel, now);
  return <button type="button" className={`hqjar${glow <= 0.25 ? " hqlow" : ""}`} onClick={pour} aria-label={`${tr("Moon Dust for Georgie")}. ${tr(SPIRITS[spiritOf(glow)])}. ${glow > 0 ? lasts(fuel, now) : ""}`} translate="no"><DustJar glow={glow} size={20} /><span>{glow > 0 ? till(fuel, now) : tr("Out of dust")}</span></button>;
}

/** What each thing that happens to him sounds like. */
const BUMPS: Partial<Record<Parameters<Hooks["noise"]>[0], (hard: number) => void>> = {
  eat() { sound("crunch"); speak("happy"); }, live: () => speak("wow"),
  slip() { sound("skid"); speak("what"); }, over: () => speak("oops"), hook: () => sound("spring"), heave: () => speak("try"),
  bonk(hard) { sound("smack", 1 - hard, 0.35 + hard * 0.65); buzz(Math.round(4 + hard * 12)); }, stomp() { sound("smack", 0.8, 0.35); buzz(6); },
  grump: () => speak("no"), woozy: () => speak("sad"), phew: () => speak("happy"),
};
/** And up at the glass. */
const GLASS: Partial<Record<Parameters<Hooks["glass"]>[0], (a: number) => void>> = {
  knock(a) { sound("pane", 0.35, a); if (a >= 1) buzz(9); },
  leap: () => speak("wow"), bonk() { sound("smack", 0, 1); setTimeout(() => speak("oops"), 90); buzz(22); const os = document.querySelector(".os"); os?.classList.add("thunk"); setTimeout(() => os?.classList.remove("thunk"), 300); }, hello: () => speak("hello"),
  tink() { sound("pane", 1, 0.8); buzz(7); }, notice: (n) => speak(n > 2 ? "no" : "what"), sigh: () => speak("sad"), cloth: () => sound("unfold", 0.6, 0.7), huff: () => sound("huff"),
  rub(n) { for (let i = 0; i < n; i += 1) setTimeout(() => sound("rub"), i * 290); }, clean: () => sound("ding", 4, 0.8), proud: (n) => speak(n > 2 ? "yes" : "proud"), again: () => speak("look"), tune: () => speak("love"), enough: () => speak("no"), bye: () => speak("yes"),
};
const told = () => { try { return localStorage.getItem("georgie-told") === "1"; } catch { return true; } };
const tell = () => { try { localStorage.setItem("georgie-told", "1"); } catch { /* They'll hear it again, then. */ } };
type Props = { mini: Mini; bag: Bag; /** Something's open over the Home Screen. */ hidden: boolean; edit: boolean; still: boolean; live: boolean; calls: string[]; act(a: Act): Promise<Gave | null>; pour(): void; trips(): void; home(): void; /** The way off this phone and onto somebody else's. `Runs.tsx` looks after it. */ yard: Yard };
/** Georgie, loose on the Home Screen. He's only there when he's home: if he's off on a trip there's a sign up instead. */
export function Roam({ mini, bag, hidden, edit, still, live, calls, act, pour, trips, home, yard }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const loose = useRef<Loose | null>(null);
  const [card, setCard] = useState<{ x: number; y: number } | null>(null);
  const [, beat] = useState(0);
  /** Telling them about the phone: `ask` for an iPhone, `tell` for anything that doesn't need asking, `go` once he can feel it. */
  const [tip, setTip] = useState<"" | "ask" | "tell" | "go">("");
  const feels = useSense();
  const now = Date.now();
  const away = Boolean(bag.trip);
  const glow = glowOf(bag.fuel, now);
  const out = glow <= 0;
  const calm = still || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion:reduce)").matches);
  const at = useRef({ bag, live, calls, edit, calm, act, pour });
  at.current = { bag, live, calls, edit, calm, act, pour };
  const look = JSON.stringify({ ...mini, perch: undefined, plate: undefined });
  const worn = useRef(look);
  const showing = useRef(false);
  showing.current = !hidden;
  useEffect(() => {
    if (away) return;
    let dead = false;
    let mine: Loose | null = null;
    const feeling = feelIt();
    // After the page has settled: he's a treat, not something anybody should wait on.
    const t = setTimeout(async () => {
      try {
        const { letLoose } = await import("./roaming");
        if (dead || !layer.current) return;
        const read = (): Truth => { const a = at.current; const n = Date.now(); return { glow: glowOf(a.bag.fuel, n), live: a.live, calls: a.calls, specks: Math.max(0, specksFor(a.bag, n) - (a.bag.specks.day === dayOf(n) ? a.bag.specks.n : 0)), edit: a.edit, calm: a.calm, habits: habitsShown(a.bag.habits, a.bag.bond, homeDay()) }; };
        mine = await letLoose(layer.current, {
          look: JSON.parse(worn.current) as Mini, read,
          tapped() {
            if (read().glow <= 0) { at.current.pour(); return null; }
            const p = poke();
            const w = mine!.at();
            setCard((c) => c ?? { x: w.x, y: w.y - w.tall * 1.25 });
            return p;
          },
          lifted: () => { setCard(null); speak("wow"); },
          dropped: () => speak("giggle"),
          caught: async () => Boolean(await at.current.act({ do: "speck" })),
          noise: (n, hard = 0.5) => { BUMPS[n]?.(hard); if (n === "ceiling" || n === "wall") happened(n); else if (n === "hook") happened("hung"); else if (n === "woozy") happened("shook"); },
          glass: (what, a = 0) => { GLASS[what]?.(a); if (what === "leap") happened("knocked"); else if (what === "tune") happened("tune"); }, words: { leave: tr("Let him go back"), pane: tr("Georgie, up at the glass") }, bare() { if (sense() === "ask" && keen()) void letHimFeel(); },
          atGlass(up) { setCard(null); document.querySelector(".os")?.classList.toggle("atglass", up); },
          feel: (dt) => feeling.read(dt), jolt: () => feeling.jolt(),
          edge: (side) => yard.edge(side), left: (side, high) => yard.left(side, high),
        });
        if (dead) return mine.dispose();
        loose.current = mine;
        yard.him(mine);
        if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { georgie?: Loose }).georgie = mine;
        mine.show(showing.current);
      } catch (e) { if (/^(localhost|127\.)/.test(location.hostname)) console.warn("georgie", e); /* No 3D on this phone, or no signal. The Georgie app still has him. */ }
    }, 900);
    return () => { dead = true; clearTimeout(t); feeling.stop(); mine?.dispose(); loose.current = null; yard.him(null); };
  }, [away]);
  useEffect(() => { loose.current?.show(!hidden); if (hidden) setCard(null); }, [hidden]);
  useEffect(() => { if (worn.current === look) return; worn.current = look; loose.current?.wear(JSON.parse(look) as Mini); }, [look]);
  useEffect(() => { loose.current?.changed(); if (edit) setCard(null); }, [edit]);
  useEffect(() => { if (!card) return; const t = setTimeout(() => setCard(null), 6500); const shut = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".dustcard,.rhand")) setCard(null); }; document.addEventListener("pointerdown", shut); return () => { clearTimeout(t); document.removeEventListener("pointerdown", shut); }; }, [card]);
  // Told once, when he's out and there's nothing else going on. After that it's in Settings.
  useEffect(() => {
    if (hidden || edit || away || out || calm || tip || (feels !== "ask" && feels !== "on") || told()) return;
    const t = setInterval(() => { if (document.querySelector("dialog[open],.toast,.os.atglass,.os.lampout,.runcard") || !loose.current) return; setCard(null); setTip(sense() === "ask" ? "ask" : "tell"); loose.current.go("sit", undefined, 14); }, 7000);
    return () => clearInterval(t);
  }, [hidden, edit, away, out, calm, tip, feels]);
  useEffect(() => { if (hidden || edit) setTip(""); }, [hidden, edit]);
  useEffect(() => { if (tip !== "go") return; const t = setTimeout(() => setTip(""), 7000); return () => clearTimeout(t); }, [tip]);
  const let1 = async () => { const yes = await letHimFeel(); tell(); setTip(yes ? "go" : ""); if (yes) { speak("wow"); loose.current?.act("hop", "!"); } };
  useEffect(() => { const t = setInterval(() => beat((n) => n + 1), 60_000); return () => clearInterval(t); }, []);
  if (away) {
    const back = bag.trip!.back;
    const in_ = back <= now;
    return (
      <div className={`roam${hidden ? " away" : ""}`}>
        <button className={`gonesign${in_ ? " back" : ""}`} onClick={trips}><b>{in_ ? "He's back!" : "Gone out"}</b><small>{in_ ? "Let him in" : tr("Back at {0}").replace("{0}", new Date(back).toLocaleTimeString(document.documentElement.lang || "en", { hour: "numeric", minute: "2-digit" }))}</small></button>
      </div>
    );
  }
  const spirit = spiritOf(glow);
  /** There's somebody he could go and see. */
  const visit = yard.open;
  const broad = visit ? 292 : 240;
  return (
    <div className={`roam${hidden ? " away" : ""}`} ref={layer}>
      <canvas className="roamdark" aria-hidden="true" hidden />
      <canvas className="roamair" aria-hidden="true" />
      <div className="himbox" aria-hidden="true" />
      <i className="rspeck" hidden aria-hidden="true" />
      {/* They've said yes before, so on an iPhone that's just been opened, tapping him (or the glass) is asking enough. */}
      <button type="button" className="rhand" aria-label={`Georgie. ${tr(SPIRITS[spirit])}`} onClick={() => { if (sense() === "ask" && keen()) void letHimFeel(); }} />
      {out && !hidden && !edit && <button className="wakeme" onClick={pour}><DustJar glow={1} size={22} />{bag.fuel.at ? "He's out of dust" : "Wake him up"}</button>}
      {tip && !hidden && (
        <div className="feelcard" role="dialog" aria-label="Georgie can feel your phone move" style={{ left: "50%", translate: "-50% 0", bottom: "calc(116px + var(--sb))" }}>
          <svg className="tiphone" viewBox="0 0 64 84" aria-hidden="true"><g><rect x="12" y="4" width="40" height="76" rx="9" fill="#0a1030" stroke="#ffd98a" strokeWidth="2.5" /><path d="M27 10h10" stroke="#ffd98a" strokeWidth="2.5" strokeLinecap="round" /><g className="g1"><path d="M32 52v-7" stroke="#cfd6e6" strokeWidth="2" /><circle cx="32" cy="43" r="3" fill="#ffd23f" /><rect x="22" y="50" width="20" height="15" rx="5" fill={mini.paint} stroke="#fff3d0" strokeWidth="1.200" /><rect x="25" y="53" width="14" height="9" rx="2.500" fill="#0a1f14" /><path d="M29.500 56v3M34.500 56v3" stroke={mini.glow} strokeWidth="2.400" strokeLinecap="round" /><circle cx="32" cy="69" r="4" fill="#1a1a22" stroke="#9aa3b8" strokeWidth="1.500" /></g></g></svg>
          <div><b>{tip === "go" ? "Go on, tip it" : "He can feel your phone move"}</b><small>{tip === "go" ? "Turn it right over if you dare. And knock twice on the glass to get him up close." : tip === "ask" ? "Tip it and he'll slide. Turn it over and he's on the ceiling. Your iPhone checks with you first, and nothing leaves your phone." : "Tip it and he'll slide. Turn it over and he's on the ceiling. Knock twice on the glass to get him up close."}</small></div>
          {tip !== "go" && <span>{tip === "ask" ? <><button className="b pri" onClick={() => void let1()}>Let him feel it</button><button className="b sec" onClick={() => { tell(); setTip(""); }}>Not now</button></> : <button className="b pri" onClick={() => { tell(); setTip(""); }}>Got it</button>}</span>}
        </div>
      )}
      {card && !hidden && !tip && (
        <div className="dustcard" role="dialog" aria-label="Georgie's Moon Dust" style={{ width: broad, left: `clamp(12px,${card.x - broad / 2}px,calc(100vw - ${broad + 12}px))`, bottom: `calc(100% - ${card.y}px)`, "--tail": `${Math.min(broad - 26, Math.max(26, card.x - Math.min(Math.max(12, card.x - broad / 2), innerWidth - broad - 12)))}px` } as CSSProperties}>
          <DustJar glow={glow} />
          <div><b>{SPIRITS[spirit]}</b><small>{lasts(bag.fuel, now)}</small></div>
          <span>{roomFor(bag.fuel, now) > 0 && <button className="b pri" onClick={() => { setCard(null); pour(); }}>Pour</button>}<button className="rd" aria-label="Call him up to the glass" onClick={() => { setCard(null); loose.current?.call(); }}><Icon d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16M9 10.500v1.500M15 10.500v1.500M9.500 15.200c1.500 1 3.500 1 5 0" /></button>{visit && <button className="rd" aria-label="Send him to somebody's phone" onClick={() => { setCard(null); loose.current?.leave(card.x < innerWidth / 2 ? -1 : 1); }}><Icon d="M12.500 3.500h5a1.500 1.500 0 0 1 1.500 1.500v14a1.500 1.500 0 0 1-1.500 1.500h-5M3.500 12h10M10 8.500l3.500 3.500-3.500 3.500" /></button>}<button className="rd" aria-label="Open Georgie" onClick={() => { setCard(null); home(); }}><Icon d="M9 5l7 7-7 7" /></button></span>
        </div>
      )}
    </div>
  );
}
