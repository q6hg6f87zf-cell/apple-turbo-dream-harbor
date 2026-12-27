import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Between, Dot, Tie, World } from "../lib/home/shape";
import type { Arc, Globe } from "../scene/globe.js";
import { change, getTie, getWorld, isPractice, onPage } from "./api";
import { ago, Face, Icon, num } from "./bits";
import type { Engine } from "./engine";
import { MOON, pick } from "./voice";

type Label = [name: string, lat: number, lon: number, from: number, kind: number];
type Group = { key: string; lat: number; lon: number; who: number[] };
const INK = { ivory: "#ffe9c4", gold: "#ffb93a", mint: "#4dffab", rose: "#ff6f9c", ice: "#7cc8ff", lava: "#ff7a3a" } as const;

/** Everyone on a real Earth. Tap a light to see how you know them, and who else you both know. */
export function WorldMap({ still, live, say, go, onTop, refresh }: { still: boolean; live: boolean; say: Engine["say"]; go(p: string): void; onTop(on: boolean): void; refresh(): Promise<void> }) {
  const sky = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const [world, setWorld] = useState<World | null | undefined>(undefined);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [tie, setTie] = useState<Tie | null | undefined>(undefined);
  const [crowd, setCrowd] = useState<number[] | null>(null);
  const [lines, setLines] = useState(true);
  const [ready, setReady] = useState<"" | "yes" | "flat">("");
  const [fived, setFived] = useState<string[]>([]);
  const dots = useMemo(() => world?.dots ?? [], [world]);
  const mine = dots.find((d) => d.me) ?? null;
  const at = sel ? dots.findIndex((d) => d.u === sel) : -1;
  const them = at >= 0 ? dots[at] : null;

  const load = useCallback(async () => setWorld(await getWorld()), []);
  useEffect(() => void load(), [load]);
  const stay = useRef({ dots, groups, sel });
  stay.current = { dots, groups, sel };

  // The globe, and everything that has to keep up with it every frame.
  useEffect(() => {
    let dead = false;
    let raf = 0;
    let last = 0;
    let frame = 0;
    let labels: Label[] = [];
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    void fetch("/earth/names.json").then((r) => r.json()).then((l: Label[]) => { labels = l.sort((a, b) => a[3] - b[3]); }).catch(() => undefined);
    const group = (g: Globe) => {
      const taken: (Group & { x: number; y: number })[] = [];
      stay.current.dots.forEach((d, i) => {
        const [x, y, f] = g.at(d.lat, d.lon, 1.003);
        const near = f > 0 && taken.find((t) => Math.hypot(t.x - x, t.y - y) < (d.u === stay.current.sel ? 0 : 44) && !t.who.some((w) => stay.current.dots[w].u === stay.current.sel));
        if (near) near.who.push(i);
        else taken.push({ key: "", lat: d.lat, lon: d.lon, who: [i], x: f > 0 ? x : -999 - i * 99, y });
      });
      const next = taken.map(({ lat, lon, who }) => ({ key: who.map((w) => stay.current.dots[w].u).join("+"), lat, lon, who }));
      if (next.map((n) => n.key).join() !== stay.current.groups.map((n) => n.key).join()) setGroups(next);
    };
    const follow = (g: Globe) => {
      const list = pins.current?.children ?? [];
      stay.current.groups.forEach((p, i) => {
        const el = list[i] as HTMLElement | undefined;
        if (!el) return;
        const [x, y, f] = g.at(p.lat, p.lon, 1.003);
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(0.55 + f * 0.45).toFixed(3)})`;
        el.style.opacity = f.toFixed(2);
        el.style.visibility = f < 0.02 ? "hidden" : "visible";
        el.style.zIndex = String(Math.round(y));
      });
      if (frame % 3 && !calm) return;
      const spans = names.current?.children ?? [];
      const level = g.level();
      const used: [number, number, number][] = stay.current.groups.map((p) => { const [x, y, f] = g.at(p.lat, p.lon); return f > 0 ? [x, y, 34] : [-999, 0, 0]; });
      let n = 0;
      for (const l of labels) {
        if (n >= spans.length || l[3] > level + 0.6) break;
        if (level > 5.6 && l[4] === 0) continue;
        const [x, y, f] = g.at(l[1], l[2]);
        if (f < 0.35 || x < 0 || y < 0 || (y < 104 && x < 300) || (x > innerWidth - 90 && y < 280) || x > innerWidth || y > innerHeight) continue;
        const w = l[0].length * 3.6 + 10;
        if (used.some((u) => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < (u[2] === 34 ? 30 : 17))) continue;
        used.push([x, y, w]);
        const el = spans[n++] as HTMLElement;
        if (el.textContent !== l[0]) el.textContent = l[0];
        el.className = `n${l[4]}`;
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        el.style.opacity = (Math.min(1, (level + 0.6 - l[3]) * 2) * (l[4] === 2 ? 0.95 : 0.85)).toFixed(2);
      }
      for (; n < spans.length; n += 1) (spans[n] as HTMLElement).style.opacity = "0";
    };
    void import("../scene/globe.js").then(({ makeGlobe }) => makeGlobe(sky.current!, { calm, onTouch: () => { setSel(null); setCrowd(null); } })).then((g) => {
      if (dead) return g.dispose();
      globe.current = g;
      g.resize(innerWidth, innerHeight);
      setReady("yes");
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (document.hidden) return;
        const ms = last ? now - last : 16;
        last = now;
        frame += 1;
        g.step(Math.min(0.05, ms / 1000), ms);
        g.draw();
        if (frame % 10 === 1) group(g);
        follow(g);
      };
      raf = requestAnimationFrame(tick);
    }).catch((e: unknown) => { console.error("[globe]", e); if (!dead) setReady("flat"); });
    const size = () => globe.current?.resize(innerWidth, innerHeight);
    addEventListener("resize", size);
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener("resize", size); globe.current?.dispose(); globe.current = null; };
  }, []);
  // Tell the page this scene is up, so Tyrone's can rest.
  useEffect(() => { onTop(ready === "yes"); return () => onTop(false); }, [ready, onTop]);
  useEffect(() => { globe.current?.setStill(still); }, [still, ready]);
  useEffect(() => { globe.current?.setLive(live); }, [live, ready]);
  // Start on your own side of the world.
  const began = useRef(false);
  useEffect(() => {
    if (ready !== "yes" || !world || began.current) return;
    began.current = true;
    const home = mine ?? dots.find((d) => d.owner) ?? null;
    if (home) globe.current!.look(home.lat * 0.75, home.lon + 14);
  }, [ready, world, mine, dots]);

  const arcs = useMemo((): Arc[] => {
    if (!world) return [];
    const to = (i: number): [number, number] => [dots[i].lat, dots[i].lon];
    const list = world.ties.filter(([a, b]) => at < 0 ? lines : a === at || b === at);
    return list.map(([a, b, w]) => {
      const yours = dots[a].me || dots[b].me;
      const his = dots[a].owner || dots[b].owner;
      return { a: to(a), b: to(b), w: at < 0 ? w * 0.55 : w, color: yours ? "#ffb52e" : his ? "#4dffab" : INK[dots[a].ink] ?? "#7cc8ff", glow: at < 0 ? 0.35 + w * 0.5 : yours ? 1.5 : 0.75 };
    });
  }, [world, dots, at, lines]);
  useEffect(() => { globe.current?.setArcs(arcs); }, [arcs, ready]);

  // Slide the world out of the card's way.
  useEffect(() => {
    const h = card.current?.offsetHeight ?? 0;
    const wide = document.documentElement.classList.contains("wide");
    globe.current?.shift(wide && h ? -190 : 0, wide || !h ? 0 : -Math.min(h, innerHeight * 0.5) / 2);
  }, [sel, tie, crowd, ready]);

  const choose = (i: number) => {
    const d = dots[i];
    setCrowd(null);
    setSel(d.u);
    setTie(undefined);
    void getTie(d.u).then((t) => stay.current.sel === d.u && setTie(t));
    const g = globe.current;
    if (!g) return;
    // Step back far enough to see both ends of the line.
    const other = mine && !d.me && world?.ties.some(([a, b]) => (a === i && dots[b].me) || (b === i && dots[a].me)) ? mine : null;
    if (!other) return g.flyTo(d.lat, d.lon, Math.min(g.alt, 0.5));
    const [mla, mlo, far] = halfway(d, other);
    // Both ends have to fit in what the card leaves free.
    const wide = document.documentElement.classList.contains("wide");
    const free = wide ? Math.min(0.7, ((innerWidth - 560) / innerHeight) * 0.7) : Math.min(0.27, (innerWidth / innerHeight) * 0.7);
    g.flyTo(mla, mlo, Math.min(g.fit, Math.max(0.3, (2 * far) / (0.65 * Math.max(0.2, free)))));
  };
  const open = (g: Group) => {
    if (g.who.length === 1) return choose(g.who[0]);
    const all = g.who.map((i) => dots[i]);
    const span = Math.max(...all.map((d) => Math.hypot(d.lat - g.lat, (d.lon - g.lon) * Math.cos((g.lat * Math.PI) / 180))));
    // Too close together to pull apart: show a list instead.
    if (span < 0.35 || (globe.current?.alt ?? 0) < 0.2) { setSel(null); return setCrowd(g.who); }
    const [la, lo] = [all.reduce((s, d) => s + d.lat, 0) / all.length, all.reduce((s, d) => s + d.lon, 0) / all.length];
    globe.current?.flyTo(la, lo, Math.max(0.14, Math.min(globe.current.alt * 0.5, span * 0.075)));
  };
  const five = async (d: Dot) => {
    setFived((f) => [...f, d.u]);
    if (!d.u.startsWith("practice") && !isPractice()) await onPage({ do: "five", who: d.u });
    void getTie(d.u).then((t) => stay.current.sel === d.u && setTie(t));
  };
  const light = async () => {
    const r = await change({ profile: { map: "on" } });
    if (!r.ok) return;
    began.current = false;
    await Promise.all([load(), refresh()]);
    say(pick("light", MOON.light), "cheer");
  };
  const between = them && !them.me;
  return (
    <section id="world" aria-label="World map">
      <canvas ref={sky} role="img" aria-label={`The Earth, with ${dots.length} ${dots.length === 1 ? "light" : "lights"} on it. Drag to turn it, pinch to come closer.`} />
      <div className="names" ref={names} aria-hidden="true">{Array.from({ length: 44 }, (_, i) => <span key={i} />)}</div>
      <div className="pins" ref={pins}>
        {groups.map((g) => {
          const d = dots[g.who[0]];
          return d && (
            <button key={g.key} className={`${g.who.length > 1 ? "many" : ""}${d.u === sel ? " sel" : ""}${d.me && g.who.length === 1 ? " mine" : ""}`} style={{ "--ink": INK[d.ink] } as CSSProperties} onClick={() => open(g)}
              aria-label={g.who.length > 1 ? `${g.who.length} people near ${d.where}` : `${d.me ? "You" : d.name}, ${d.where}`}>
              <Face u={d.u} face={d.face} pet={d.pet} />
              {g.who.length > 1 && <em>{g.who.length}</em>}
              <span>{g.who.length > 1 ? "" : d.me ? "You" : d.name}</span>
            </button>
          );
        })}
      </div>
      <div className="wtop">
        <h2 tabIndex={-1} id="wt">World</h2>
        <p>{world === undefined || !ready ? "Finding everybody." : world === null ? "Couldn't reach the map. Try again in a moment." : ready === "flat" ? "This device can't draw the globe, but here's everyone." : `${num(dots.length)} ${dots.length === 1 ? "light" : "lights"} on${world.off ? `, ${num(world.off)} keeping quiet` : ""}`}</p>
        {isPractice() && <p className="note2">Made-up people, so you can try it.</p>}
      </div>
      {ready === "yes" && (
        <div className="wkeys" role="group" aria-label="Map controls">
          <button aria-label="Come closer" onClick={() => globe.current?.zoom(0.5)}><Icon d="M12 5v14M5 12h14" /></button>
          <button aria-label="Step back" onClick={() => globe.current?.zoom(2)}><Icon d="M5 12h14" /></button>
          <button aria-label="Show everyone's lines" aria-pressed={lines} onClick={() => setLines(!lines)}><Icon d="M5 18a1.5 1.5 0 1 0 .01 0M19 5a1.5 1.5 0 1 0 .01 0M6 17C8 10 12 7 17.5 6.2" /></button>
          {mine && <button aria-label="Find me" onClick={() => { setSel(null); setCrowd(null); globe.current?.flyTo(mine.lat, mine.lon, 0.5); }}><Icon d="M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 .01 0" /></button>}
        </div>
      )}
      <div className="wcard" ref={card}>
        {them ? (
          <article aria-live="polite">
            <header>
              <Face u={them.u} face={them.face} pet={them.pet} />
              <div><h3 className={`k-${them.ink}`}>{them.me ? "You" : them.name}</h3><p>{them.where}</p></div>
              <button aria-label="Close" onClick={() => setSel(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
            </header>
            {tie === undefined ? <p className="soft" role="status">Checking the ledger.</p> : tie && (
              <>
                {between && <Facts title={`You and ${them.name}`} b={tie.you} more={[...tie.same, ...(tie.km !== null && tie.km > 30 ? [`${num(tie.km)} km apart`] : [])]} none={tie.unlinked === "you" ? "Link your TikTok under You, and I can count the LIVEs you've shared." : "Nothing between you yet. Leave a note, or catch the same LIVE."} />}
                {between && !them.owner && tie.brent && <Facts title={`${them.name} and Brent`} b={tie.brent} more={[]} none="" />}
                {tie.both.length > 0 && <div className="both"><h4>{between ? "You both know" : "People you know"}</h4><ul>{tie.both.map((f) => { const i = dots.findIndex((d) => d.u === f.u); return <li key={f.u}><button onClick={() => (i >= 0 ? choose(i) : go(`@${f.u}`))}><Face u={f.u} face={f.face} pet={f.pet} /><span>{f.name}</span></button></li>; })}</ul></div>}
              </>
            )}
            <footer>
              {isPractice() && !them.me ? null : <button className="b sec" onClick={() => go(`@${them.u}`)}>{them.me ? "My porch" : "Visit their porch"}</button>}
              {between && <button className="b pri" disabled={fived.includes(them.u)} onClick={() => void five(them)}>{fived.includes(them.u) ? "High five given" : "High five"}</button>}
            </footer>
          </article>
        ) : crowd ? (
          <article>
            <header><div><h3>{crowd.length} right here</h3></div><button aria-label="Close" onClick={() => setCrowd(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
            <ul className="crowd">{crowd.map((i) => dots[i] && <li key={dots[i].u}><button onClick={() => choose(i)}><Face u={dots[i].u} face={dots[i].face} pet={dots[i].pet} /><span>{dots[i].me ? "You" : dots[i].name}</span></button></li>)}</ul>
          </article>
        ) : world && !mine ? (
          <article><p>You're not on the map, partner. Your light would sit near your part of the world, never on your street.</p><footer><button className="b pri" onClick={() => void light()}>Light me up</button></footer></article>
        ) : null}
      </div>
    </section>
  );
}

/** What's been counted between two people, in words. Zeroes aren't mentioned. */
function Facts({ title, b, more, none }: { title: string; b: Between | null; more: string[]; none: string }) {
  const n = (v: number, one: string, many: string) => (v ? [[num(v), v === 1 ? one : many]] : []);
  const list = b ? [...n(b.lives, "LIVE together", "LIVEs together"), ...n(b.mentions, "mention", "mentions"), ...n(b.gifts, "gift", "gifts"), ...n(b.notes, "note", "notes"), ...n(b.fives, "high five", "high fives")] : [];
  return (
    <div className="between">
      <h4>{title}</h4>
      {list.length > 0 && <dl>{list.map(([v, k]) => <div key={k}><dd>{v}</dd><dt>{k}</dt></div>)}</dl>}
      {!list.length && !more.length ? <p>{none}</p> : <p>{[...(b?.last ? [`Last together ${ago(b.last)}`] : []), ...more].join(". ")}{(b?.last || more.length) && "."}</p>}
    </div>
  );
}
function halfway(a: Dot, b: Dot): [lat: number, lon: number, half: number] {
  const v = (d: Dot) => { const [p, l] = [(d.lat * Math.PI) / 180, (d.lon * Math.PI) / 180]; return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]; };
  const [p, q] = [v(a), v(b)];
  const m = p.map((x, i) => x + q[i]);
  const len = Math.hypot(...m) || 1;
  return [(Math.asin(m[2] / len) * 180) / Math.PI, (Math.atan2(m[1], m[0]) * 180) / Math.PI, Math.acos(Math.min(1, len / 2))];
}
