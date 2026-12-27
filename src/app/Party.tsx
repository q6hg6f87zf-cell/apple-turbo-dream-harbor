import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import type { Mini } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { MiniPic } from "./bits";
import { shuffle } from "./Workshop";

/** What happens when somebody taps the crescent in the title. A different one every time. */
export const PARTIES: { id: string; line: string; move: Move }[] = [
  { id: "shower", line: "Make it quick, partner. They don't hang about.", move: "cheer" },
  { id: "parade", line: "I told them single file. I'll be damned, they listened.", move: "wave" },
  { id: "float", line: "Who turned off the gravity?", move: "jets" },
  { id: "eclipse", line: "Nobody panic. It does that.", move: "nod" },
  { id: "peek", line: "You woke the neighbours, partner.", move: "hop" },
];
let ears: AudioContext | null = null;
/** Georgie doesn't talk. He squeaks, chirps and whirs. Made here from two tones, so there's nothing to download. */
export function chirp(seed = 0) {
  try {
    ears ??= new AudioContext();
    const a = ears;
    void a.resume();
    const out = a.createGain();
    out.gain.value = 0.09;
    out.connect(a.destination);
    let t = a.currentTime + 0.02;
    for (let i = 0; i < 3 + (seed % 3); i += 1) {
      const o = a.createOscillator();
      const g = a.createGain();
      const f = 900 + ((seed * 7 + i * 5) % 9) * 130;
      const d = 0.06 + ((seed + i) % 3) * 0.035;
      o.type = i % 2 ? "triangle" : "sine";
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * ((seed + i) % 2 ? 1.7 : 0.62), t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + d + 0.02);
      t += d + 0.03;
    }
  } catch {
    // No sound here. The rest still happens.
  }
}
const PEEKERS = ["alley-fox", "lynx-kit", "porcupine", "great-horned-owl"];
export function Party({ id, mini }: { id: string; mini: Mini }) {
  const crew = useMemo(() => (id === "parade" ? Array.from({ length: 7 }, (_, i) => (i === 3 ? mini : { ...mini, ...shuffle(null), aura: "none" })) : []), [id, mini]);
  // The eclipse sits right on the crescent, wherever the title is.
  const at = document.querySelector(".cres-b")?.getBoundingClientRect();
  const where = at ? ({ "--mx": `${at.left + at.width / 2}px`, "--my": `${at.top + at.height / 2}px` } as CSSProperties) : undefined;
  return (
    <div className={`party p-${id}`} style={where} aria-hidden="true">
      {id === "shower" && <Shower />}
      {crew.map((m, i) => <i key={i} style={{ animationDelay: `${i * 0.42}s` }}><MiniPic mini={m} kind="full" px={260} /></i>)}
      {id === "peek" && PEEKERS.map((c, i) => <i key={c} style={{ left: `${8 + i * 23}%`, animationDelay: `${i * 0.28}s` }}><img src={`/critters/face/${c}.webp`} alt="" /></i>)}
    </div>
  );
}
function Shower() {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = c.current!;
    const k = Math.min(2, devicePixelRatio || 1);
    el.width = innerWidth * k;
    el.height = innerHeight * k;
    const x = el.getContext("2d")!;
    const [W, H] = [el.width, el.height];
    const stars = Array.from({ length: 46 }, () => ({ t: -Math.random() * 3.6, x: Math.random() * 1.3 * W, y: Math.random() * 0.5 * H - 0.15 * H, v: (0.7 + Math.random() * 0.8) * H, l: 0.1 + Math.random() * 0.16, w: (1 + Math.random() * 2) * k, c: ["255,250,225", "190,225,255", "255,215,140"][Math.floor(Math.random() * 3)] }));
    let last = performance.now();
    let raf = 0;
    const go = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      x.clearRect(0, 0, W, H);
      x.globalCompositeOperation = "lighter";
      let on = false;
      for (const s of stars) {
        s.t += dt;
        if (s.t < 1.4) on = true;
        if (s.t < 0 || s.t > 1.4) continue;
        const a = Math.sin((s.t / 1.4) * Math.PI);
        const [px, py] = [s.x - s.v * s.t * 0.75, s.y + s.v * s.t * 0.5];
        const g = x.createLinearGradient(px, py, px + s.v * s.l * 0.83, py - s.v * s.l * 0.55);
        g.addColorStop(0, `rgba(${s.c},${a})`);
        g.addColorStop(1, `rgba(${s.c},0)`);
        x.strokeStyle = g;
        x.lineWidth = s.w;
        x.lineCap = "round";
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + s.v * s.l * 0.83, py - s.v * s.l * 0.55);
        x.stroke();
      }
      if (on) raf = requestAnimationFrame(go);
    };
    raf = requestAnimationFrame(go);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={c} />;
}
