import { useEffect, useRef, useState } from "react";
import { CRITTERS, inSlot, item, owns, PAGE_SLOTS, SLOT_NAME, toGet, type Item, type PageSlot, type Stats } from "../lib/home/goods";
import type { Flair, Look } from "../lib/home/shape";
import { change } from "./api";
import { Face, Pick, plate } from "./bits";
import type { Engine } from "./engine";
import { Page } from "./Win";
import { useSpot } from "./spot";
import { Price } from "./Workshop";

const TAU = Math.PI * 2;
type Bit = { x: number; y: number; s: number; v: number; p: number; c: number };
const LEAF = ["#e0382e", "#ff7a2a", "#ffb52e", "#b3261e"];
/**
 * What's drifting past, over somebody's page or in the little preview. One canvas, a few dozen bits, thirty frames a second at most,
 * and nothing at all while it's out of sight or the reader's asked for less movement.
 */
export function Air({ fx, few }: { fx: string; few?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || fx === "none") return;
    const x = c.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const k = Math.min(2, devicePixelRatio || 1);
    let [w, h] = [0, 0];
    const size = () => { w = c.clientWidth; h = c.clientHeight; c.width = Math.round(w * k); c.height = Math.round(h * k); };
    size();
    const watch = new ResizeObserver(size);
    watch.observe(c);
    const n = Math.round(({ snow: 70, rain: 80, fireflies: 26, leaves: 18, embers: 40, meteors: 60, moths: 9, jellies: 7, aurora: 40 }[fx] ?? 0) * (few ? 0.4 : 1));
    const all: Bit[] = Array.from({ length: n }, (_, i) => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.6, v: 0.5 + Math.random(), p: Math.random() * TAU, c: i }));
    const glow = (px: number, py: number, r: number, col: string, a: number) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, col); g.addColorStop(1, "transparent"); x.globalAlpha = a; x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
    const paint = (t: number) => {
      x.setTransform(k, 0, 0, k, 0, 0);
      x.clearRect(0, 0, w, h);
      if (fx === "aurora") for (let i = 0; i < 3; i += 1) {
        const g = x.createLinearGradient(0, 0, 0, h * 0.7);
        g.addColorStop(0, "transparent"); g.addColorStop(0.45, ["#2affa0", "#3ac8ff", "#a04bff"][i]); g.addColorStop(1, "transparent");
        x.globalAlpha = few ? 0.24 : 0.11; x.fillStyle = g; x.beginPath();
        const at = (q: number) => h * (0.12 + i * 0.05) + Math.sin(q * 5 + t * (0.25 + i * 0.1) + i * 2) * h * 0.06;
        x.moveTo(0, at(0)); for (let q = 0; q <= 1.001; q += 0.04) x.lineTo(q * w, at(q)); for (let q = 1; q >= -0.001; q -= 0.04) x.lineTo(q * w, at(q) + h * (0.34 + 0.1 * Math.sin(q * 9 - t * 0.5 + i))); x.fill();
      }
      for (const b of all) {
        const fall = (speed: number) => ((b.y + (t * speed * b.v) / h) % 1.1) * h - h * 0.05;
        if (fx === "snow") { x.globalAlpha = 0.35 + b.s * 0.5; x.fillStyle = "#fff"; x.beginPath(); x.arc(((b.x * w + Math.sin(t * 0.6 * b.v + b.p) * 18) % w + w) % w, fall(34), b.s * 2.8, 0, TAU); x.fill(); }
        else if (fx === "rain") { const y = fall(520); x.globalAlpha = 0.28 * b.s + 0.1; x.strokeStyle = "#bfe0ff"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(b.x * w, y); x.lineTo(b.x * w - 3, y + 16 * b.s + 6); x.stroke(); }
        else if (fx === "fireflies") { const [px, py] = [b.x * w + Math.sin(t * 0.35 * b.v + b.p) * 46, b.y * h + Math.cos(t * 0.28 * b.v + b.p * 2) * 34]; glow(px, py, 13 * b.s, "#e8ff7a", Math.max(0, Math.sin(t * 1.3 * b.v + b.p)) * 0.9); }
        else if (fx === "embers") { const y = h * 1.05 - ((b.y + (t * 38 * b.v) / h) % 1.1) * h; x.globalAlpha = Math.min(1, y / h + 0.1) * 0.9; x.fillStyle = b.c % 3 ? "#ff8a3a" : "#ffd66e"; x.beginPath(); x.arc(b.x * w + Math.sin(t * b.v + b.p) * 14, y, b.s * 2.3, 0, TAU); x.fill(); }
        else if (fx === "leaves") {
          x.save(); x.translate(((b.x * w + Math.sin(t * 0.7 * b.v + b.p) * 40) % w + w) % w, fall(42)); x.rotate(t * 0.8 * b.v + b.p); x.scale(Math.cos(t * b.v + b.p) * 0.5 + 0.6, 1); x.globalAlpha = 0.9; x.fillStyle = LEAF[b.c % 4];
          const r = 7 + b.s * 7; x.beginPath(); for (let i = 0; i < 11; i += 1) { const a = -Math.PI / 2 + ((i - 5) / 11) * TAU * 0.96; const q = [0.5, 0.62, 0.45, 0.95, 0.5, 1.05, 0.5, 0.95, 0.45, 0.62, 0.5][i] * r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.lineTo(0, r * 1.05); x.fill(); x.restore();
        } else if (fx === "meteors") {
          x.globalAlpha = 0.35 + 0.4 * Math.sin(t * b.v + b.p) ** 2; x.fillStyle = "#fff"; x.beginPath(); x.arc(b.x * w, b.y * h, b.s * 1.3, 0, TAU); x.fill();
          if (b.c < 3) { const q = ((t * 0.16 * b.v + b.y * 3) % 1) * 4; if (q < 1) { const [px, py] = [w * (1.1 - q * 1.2) + b.x * w * 0.4, h * (b.x * 0.4 + q * 0.4)]; const g = x.createLinearGradient(px, py, px + 90, py - 34); g.addColorStop(0, "#fff"); g.addColorStop(1, "transparent"); x.globalAlpha = Math.sin(q * Math.PI); x.strokeStyle = g; x.lineWidth = 2.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 90, py - 34); x.stroke(); } }
        } else if (fx === "moths") {
          const [px, py] = [w / 2 + Math.cos(t * 0.5 * b.v + b.p) * w * (0.18 + b.s * 0.26), h * 0.36 + Math.sin(t * 0.83 * b.v + b.p) * h * (0.1 + b.s * 0.2)]; const flap = Math.abs(Math.sin(t * 9 * b.v + b.p));
          glow(px, py, 16, "#7affc8", 0.35); x.globalAlpha = 0.95; x.fillStyle = "#b8ffe0"; x.save(); x.translate(px, py); x.rotate(Math.sin(t * b.v + b.p) * 0.6); for (const side of [-1, 1]) { x.beginPath(); x.ellipse(side * 5 * flap, -1, 5.5 * flap + 0.6, 6.5, side * 0.5, 0, TAU); x.fill(); } x.restore();
        } else if (fx === "jellies") {
          const y = h * 1.15 - ((b.y + (t * 13 * b.v) / h) % 1.3) * h; const px = b.x * w + Math.sin(t * 0.4 * b.v + b.p) * 24; const r = 13 + b.s * 15; const sq = 1 + Math.sin(t * 1.7 * b.v + b.p) * 0.12;
          glow(px, y, r * 2.3, "#8ad8ff", 0.3); x.globalAlpha = few ? 0.7 : 0.42; const g = x.createLinearGradient(0, y - r, 0, y + r * 0.4); g.addColorStop(0, "#e6f8ff"); g.addColorStop(1, "#6a7aff"); x.fillStyle = g; x.beginPath(); x.ellipse(px, y, r * sq, r * 0.86 / sq, 0, Math.PI, TAU); x.fill();
          x.strokeStyle = "#a8d8ff"; x.lineWidth = 1.6; for (let i = -2; i <= 2; i += 1) { x.beginPath(); x.moveTo(px + i * r * 0.36, y); x.quadraticCurveTo(px + i * r * 0.36 + Math.sin(t * 2 + i + b.p) * 6, y + r * 0.8, px + i * r * 0.3 + Math.sin(t * 1.6 + i * 2 + b.p) * 9, y + r * 1.7); x.stroke(); }
        }
      }
      x.globalAlpha = 1;
    };
    if (calm) { paint(4); return () => watch.disconnect(); }
    let raf = 0;
    let last = 0;
    let seen = true;
    const go = (now: number) => { raf = requestAnimationFrame(go); if (!seen || document.hidden || now - last < 31) return; last = now; paint(now / 1000); };
    const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    eye.observe(c);
    raf = requestAnimationFrame(go);
    return () => { cancelAnimationFrame(raf); watch.disconnect(); eye.disconnect(); };
  }, [fx, few]);
  return fx === "none" ? null : <canvas ref={ref} className="airfx" aria-hidden="true" />;
}

const HINT: Record<PageSlot, string> = { panel: "What your page is made of.", fx: "What drifts past while people are visiting.", plate: "What your name's written on: your page, the campfire, everywhere.", perch: "Who sits on your picture, everywhere it shows. Any critter you've found will do it." };
/** Dress your page. What you see at the top is what everybody else sees. */
export function StylePage({ look, name, username, face, stats, dust, buy, onSaved, say, go }: { look: Look; name: string; username: string; face?: string; stats: Stats; dust: number; buy(id: string): Promise<boolean>; onSaved(): Promise<void>; say: Engine["say"]; go(p: string): void }) {
  useSpot("you.style");
  const [f, setF] = useState<Flair>(look.flair);
  const [tab, setTab] = useState<PageSlot>("panel");
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const locked = PAGE_SLOTS.map((k) => `${k}:${f[k]}`).filter((id) => !owns(id, stats)).at(-1);
  const same = JSON.stringify(f) === JSON.stringify(look.flair);
  const mini = { ...look.mini, perch: f.perch === "none" ? undefined : f.perch, plate: f.plate === "none" ? undefined : f.plate };
  const save = async () => {
    setBusy(true);
    const r = await change({ look: { ...look, flair: f } });
    setBusy(false);
    setStuck(!r.ok);
    if (!r.ok) return;
    say("Now that's a page, partner. Folks'll slow down for that.", "cheer");
    await onSaved();
  };
  const found = CRITTERS.filter((c) => stats.critters.includes(c.id) || stats.owner);
  const Tile = ({ g }: { g: Item }) => { const id = g.id.slice(tab.length + 1); const got = owns(g.id, stats); const way = toGet(g, stats); return (
    <button className={got ? undefined : "locked"} aria-pressed={f[tab] === id} onClick={() => setF({ ...f, [tab]: id })}>
      {tab === "panel" ? <i className={`swatch slab p-${id}`} /> : tab === "fx" ? <i className="swatch dusk"><Air fx={id} few /></i> : tab === "plate" ? <i className="swatch dusk"><strong className={plate("ivory", { ...look.mini, plate: id === "none" ? undefined : id })} translate="no">{name}</strong></i> : <i className="swatch dusk"><Face u={username} face={face} mini={{ ...look.mini, perch: id === "none" ? undefined : id }} /></i>}
      <b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : way.how}</small>}
      {!got && way.done > 0 && way.done < 1 && <i className="far"><u style={{ width: `${way.done * 100}%` }} /></i>}
    </button>
  ); };
  return (
    <Page className="flair">
      <div className={`tryon p-${f.panel}`} data-sky={look.sky}>
        <Air fx={f.fx} few />
        <div className="slab"><Face u={username} face={face} mini={mini} /><div><b className={plate(look.ink, mini)} translate="no">{name}</b><span translate="no">@{username}</span>{look.motto && <p translate="no">{look.motto}</p>}</div></div>
      </div>
      <Pick label="Part of your page" value={tab} options={PAGE_SLOTS.map((s) => [s, SLOT_NAME[s]])} onPick={setTab} />
      <p className="fine">{HINT[tab]}</p>
      <div className={`racks s-${tab}`}>
        {inSlot(tab).map((g) => <Tile key={g.id} g={g} />)}
        {tab === "perch" && found.map((c) => <Tile key={c.id} g={{ id: `perch:c-${c.id}`, slot: "perch", name: c.name, need: { critter: c.id } }} />)}
      </div>
      {tab === "perch" && !found.length && <div className="stack"><button className="b sec" onClick={() => go("club")}>Go and find a critter</button></div>}
      {locked && item(locked) ? <Price g={item(locked)!} stats={stats} dust={dust} busy={busy} buy={async (id) => { setBusy(true); await buy(id); setBusy(false); }} /> : <button className="b pri wide-b" disabled={same || busy} onClick={() => void save()}>{busy ? "Hanging it up" : same ? "This is your page" : "Save my page"}</button>}
      {stuck && <p className="trouble" role="alert">That didn't save. Try again in a moment.</p>}
      <div className="row2"><button className="b sec" onClick={() => go(`@${username}`)}>See my page</button><button className="b sec" onClick={() => go("you")}>Change the words</button></div>
    </Page>
  );
}
