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
import type { Loose, Truth } from "./roaming";

/** When he'll run out, said the way you'd say it. */
export function lasts(f: Fuel, now = Date.now()): string {
  const end = new Date(f.at + f.n * 3_600_000);
  const lang = document.documentElement.lang || "en";
  const days = Math.round((Date.parse(end.toDateString()) - Date.parse(new Date(now).toDateString())) / 86_400_000);
  const time = end.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
  return days < 1 ? tr("Good till {0}").replace("{0}", time) : days === 1 ? tr("Good till {0} tomorrow").replace("{0}", time) : tr("Good till {0}").replace("{0}", end.toLocaleDateString(lang, { weekday: "long" }));
}
export const SPIRITS = { out: "Out of dust", low: "Running low", fine: "Doing fine", bright: "Glowing" } as const;
/** How much dust he's got, as a jar with that much in it. */
export function DustJar({ glow, size = 40 }: { glow: number; size?: number }) {
  return <i className={`dustjar${glow <= 0 ? " none" : ""}`} style={{ "--full": glow, width: size, height: size * 1.2 } as CSSProperties} aria-hidden="true"><i /></i>;
}

/** The one line in the Georgie app: how he's doing for dust, and the jar. */
export function DustLine({ fuel, pour }: { fuel: Fuel; pour(): void }) {
  const now = Date.now();
  const glow = glowOf(fuel, now);
  const room = roomFor(fuel, now) > 0;
  return <button type="button" className="dustline" onClick={pour} disabled={!room}><DustJar glow={glow} size={24} /><span><b>{SPIRITS[spiritOf(glow)]}</b>{glow > 0 && <small>{lasts(fuel, now)}</small>}</span>{room && <em>Pour</em>}</button>;
}

type Props = { mini: Mini; bag: Bag; /** Something's open over the Home Screen. */ hidden: boolean; edit: boolean; still: boolean; live: boolean; calls: string[]; act(a: Act): Promise<Gave | null>; pour(): void; trips(): void; home(): void };
/** Georgie, loose on the Home Screen. He's only there when he's home: if he's off on a trip there's a sign up instead. */
export function Roam({ mini, bag, hidden, edit, still, live, calls, act, pour, trips, home }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const loose = useRef<Loose | null>(null);
  const [card, setCard] = useState<{ x: number; y: number } | null>(null);
  const [, beat] = useState(0);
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
          noise: (n) => { if (n === "eat") { sound("crunch"); speak("happy"); } else if (n === "live") speak("wow"); },
        });
        if (dead) return mine.dispose();
        loose.current = mine;
        if (/^(localhost|127\.)/.test(location.hostname)) (window as unknown as { georgie?: Loose }).georgie = mine;
        mine.show(showing.current);
      } catch (e) { if (/^(localhost|127\.)/.test(location.hostname)) console.warn("georgie", e); /* No 3D on this phone, or no signal. The Georgie app still has him. */ }
    }, 900);
    return () => { dead = true; clearTimeout(t); mine?.dispose(); loose.current = null; };
  }, [away]);
  useEffect(() => { loose.current?.show(!hidden); if (hidden) setCard(null); }, [hidden]);
  useEffect(() => { if (worn.current === look) return; worn.current = look; loose.current?.wear(JSON.parse(look) as Mini); }, [look]);
  useEffect(() => { loose.current?.changed(); if (edit) setCard(null); }, [edit]);
  useEffect(() => { if (!card) return; const t = setTimeout(() => setCard(null), 6500); const shut = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".dustcard,.rhand")) setCard(null); }; document.addEventListener("pointerdown", shut); return () => { clearTimeout(t); document.removeEventListener("pointerdown", shut); }; }, [card]);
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
  return (
    <div className={`roam${hidden ? " away" : ""}`} ref={layer}>
      <canvas className="roamair" aria-hidden="true" />
      <div className="himbox" aria-hidden="true" />
      <i className="rspeck" hidden aria-hidden="true" />
      <button type="button" className="rhand" aria-label={`Georgie. ${tr(SPIRITS[spirit])}`} />
      {out && !hidden && !edit && <button className="wakeme" onClick={pour}><DustJar glow={1} size={22} />{bag.fuel.at ? "He's out of dust" : "Wake him up"}</button>}
      {card && !hidden && (
        <div className="dustcard" role="dialog" aria-label="Georgie's Moon Dust" style={{ left: `clamp(12px,${card.x - 120}px,calc(100vw - 252px))`, bottom: `calc(100% - ${card.y}px)`, "--tail": `${Math.min(214, Math.max(26, card.x - Math.min(Math.max(12, card.x - 120), innerWidth - 252)))}px` } as CSSProperties}>
          <DustJar glow={glow} />
          <div><b>{SPIRITS[spirit]}</b><small>{lasts(bag.fuel, now)}</small></div>
          <span>{roomFor(bag.fuel, now) > 0 && <button className="b pri" onClick={() => { setCard(null); pour(); }}>Pour</button>}<button className="rd" aria-label="Open Georgie" onClick={() => { setCard(null); home(); }}><Icon d="M9 5l7 7-7 7" /></button></span>
        </div>
      )}
    </div>
  );
}
