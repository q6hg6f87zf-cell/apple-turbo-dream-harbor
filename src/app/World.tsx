import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Between, Dot, Home, Pin, Tie, World } from "../lib/home/shape";
import { tidyPin } from "../lib/home/shape";
import type { Arc, Globe } from "../scene/globe.js";
import { countryName } from "../lib/home/places";
import { change, getTie, getWorld, isPractice, onPage } from "./api";
import { ago, Face, Icon, num } from "./bits";
import type { Engine } from "./engine";
import { GLASS } from "./MemorySlips";
import { MOON, pick } from "./voice";
import { areasOf, PIN, PinAim, PinAsk, pinWanted, TownFind, type Town, whereabouts, WhoIsWhere } from "./WorldBits";

type Label = [name: string, lat: number, lon: number, from: number, kind: number];
type Group = { key: string; lat: number; lon: number; who: number[] };
const INK = { ivory: "#ffe9c4", gold: "#ffb93a", mint: "#4dffab", rose: "#ff6f9c", ice: "#7cc8ff", lava: "#ff7a3a" } as const;

/** Everyone on a real Earth. Tap a light to see how you know them, and who else you both know. */
export function WorldMap({ home, still, live, say, go, refresh }: { home: Extract<Home, { state: "in" }>; still: boolean; live: boolean; say: Engine["say"]; go(p: string): void; refresh(): Promise<void> }) {
  const sky = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const [world, setWorld] = useState<World | null | undefined>(undefined);
  const [groups, setGroups] = useState<Group[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [tie, setTie] = useState<Tie | null | undefined>(undefined);
  const [crowd, setCrowd] = useState<{ name?: string; who: number[] } | null>(null);
  /** Pinning a real spot: being told what it means, then sliding the world under the pin. */
  const [pinning, setPinning] = useState<"" | "ask" | "aim">(() => (pinWanted() ? "ask" : ""));
  const [near, setNear] = useState<{ name: string; km: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState(false);
  const [looking, setLooking] = useState(false);
  const [towns, setTowns] = useState<Town[]>([]);
  /** Where the search for a town measures from. */
  const [townFrom, setTownFrom] = useState<Pin | null>(null);
  const needle = useRef<HTMLDivElement>(null);
  const sun = useRef<((ms: number) => [number, number]) | null>(null);
  const [lines, setLines] = useState(true);
  const [ready, setReady] = useState<"" | "yes" | "flat">("");
  const [fived, setFived] = useState<string[]>([]);
  const dots = useMemo(() => world?.dots ?? [], [world]);
  const mine = dots.find((d) => d.me) ?? null;
  const at = sel ? dots.findIndex((d) => d.u === sel) : -1;
  const them = at >= 0 ? dots[at] : null;

  const load = useCallback(async () => setWorld(await getWorld()), []);
  useEffect(() => void load(), [load]);
  const aiming = pinning === "aim";
  const areas = useMemo(() => areasOf(dots), [dots]);
  const stay = useRef({ dots, groups, sel, aiming });
  stay.current = { dots, groups, sel, aiming };

  // The globe, and everything that has to keep up with it every frame.
  useEffect(() => {
    let dead = false;
    let raf = 0;
    let last = 0;
    let frame = 0;
    let labels: Label[] = [];
    const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
    void fetch("/earth/names.json").then((r) => r.json()).then((l: Label[]) => { labels = l.sort((a, b) => a[3] - b[3]); if (!dead) setTowns(l.filter((x) => x[4] === 2).map(([name, lat, lon]) => ({ name, lat, lon }))); }).catch(() => undefined);
    const group = (g: Globe) => {
      const taken: (Group & { x: number; y: number })[] = [];
      stay.current.dots.forEach((d, i) => {
        const [x, y, f] = g.at(d.lat, d.lon, 1.003);
        const near = f > 0 && taken.find((t) => Math.hypot(t.x - x, t.y - y) < (d.u === stay.current.sel ? 0 : 44) && !t.who.some((w) => stay.current.dots[w].u === stay.current.sel));
        if (near) near.who.push(i);
        else taken.push({ key: "", lat: d.lat, lon: d.lon, who: [i], x: f > 0 ? x : -999 - i * 99, y });
      });
      const next = taken.map(({ lat, lon, who }) => ({ key: who.map((w) => stay.current.dots[w].u).join("+"), lat, lon, who }));
      // Who's together, and where: somebody who moves their pin is the same person in a new place.
      const told = (l: Group[]) => l.map((n) => `${n.key}@${n.lat},${n.lon}`).join();
      if (told(next) !== told(stay.current.groups)) setGroups(next);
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
      // Faces first, then the names under them, so no town is ever printed over a person.
      const used: [x: number, y: number, wide: number, tall: number][] = stay.current.aiming ? [] : stay.current.groups.flatMap((p) => {
        const [x, y, f] = g.at(p.lat, p.lon);
        const d = stay.current.dots[p.who[0]];
        if (f <= 0 || !d) return [];
        const name = p.who.length > 1 ? 0 : d.name.length * 3.8 + 6;
        return [[x, d.pinned && name ? y - 30 : y, 34, 30], ...(name ? [[x, y + (d.pinned ? 17 : 37), name, 15]] : [])] as [number, number, number, number][];
      });
      let n = 0;
      for (const l of labels) {
        if (n >= spans.length || l[3] > level + 0.6) break;
        if (level > 5.6 && l[4] === 0) continue;
        const [x, y, f] = g.at(l[1], l[2]);
        if (f < 0.35 || x < 0 || y < 0 || (y < 118 && x < 300) || (x > innerWidth - 90 && y < 280) || x > innerWidth || y > innerHeight) continue;
        const w = l[0].length * 3.6 + 10;
        if (used.some((u) => Math.abs(u[0] - x) < u[2] + w && Math.abs(u[1] - y) < u[3])) continue;
        used.push([x, y, w, 17]);
        const el = spans[n++] as HTMLElement;
        if (el.textContent !== l[0]) el.textContent = l[0];
        el.className = `n${l[4]}`;
        el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;
        el.style.opacity = (Math.min(1, (level + 0.6 - l[3]) * 2) * (l[4] === 2 ? 0.95 : 0.85)).toFixed(2);
      }
      for (; n < spans.length; n += 1) (spans[n] as HTMLElement).style.opacity = "0";
    };
    /** The pin stands in the middle of the view, and says what it's nearest to. */
    const point = (g: Globe) => {
      const [la, lo] = g.aim;
      const [x, y] = g.at(la, lo);
      if (needle.current) needle.current.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (frame % 12) return;
      const c = Math.cos((la * Math.PI) / 180);
      let best: { name: string; km: number } | null = null;
      for (const l of labels) if (l[4] === 2) { const km = Math.hypot(l[1] - la, (((l[2] - lo + 540) % 360) - 180) * c) * 111.2; if (!best || km < best.km) best = { name: l[0], km }; }
      const now = best && { name: best.name, km: Math.round(best.km) };
      setNear((was) => (was?.name === now?.name && was?.km === now?.km ? was : now));
    };
    void import("../scene/globe.js").then(({ makeGlobe, sunAt }) => { sun.current = sunAt; return makeGlobe(sky.current!, { calm, onTouch: () => { setSel(null); setCrowd(null); } }); }).then((g) => {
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
        if (stay.current.aiming) point(g);
      };
      raf = requestAnimationFrame(tick);
    }).catch((e: unknown) => { console.error("[globe]", e); if (!dead) setReady("flat"); });
    const size = () => globe.current?.resize(innerWidth, innerHeight);
    addEventListener("resize", size);
    return () => { dead = true; cancelAnimationFrame(raf); removeEventListener("resize", size); globe.current?.dispose(); globe.current = null; };
  }, []);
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
    if (!world || aiming) return [];
    const to = (i: number): [number, number] => [dots[i].lat, dots[i].lon];
    const list = world.ties.filter(([a, b]) => at < 0 ? lines : a === at || b === at);
    return list.map(([a, b, w]) => {
      const yours = dots[a].me || dots[b].me;
      const his = dots[a].owner || dots[b].owner;
      return { a: to(a), b: to(b), w: at < 0 ? w * 0.55 : w, color: yours ? "#ffb52e" : his ? "#4dffab" : INK[dots[a].ink] ?? "#7cc8ff", glow: at < 0 ? 0.35 + w * 0.5 : yours ? 1.5 : 0.75 };
    });
  }, [world, dots, at, lines, aiming]);
  useEffect(() => { globe.current?.setArcs(arcs); }, [arcs, ready]);

  // Slide the world out of the card's way.
  useEffect(() => {
    const h = card.current?.querySelector("article")?.offsetHeight ?? 0;
    const wide = document.documentElement.classList.contains("wide");
    globe.current?.shift(wide && h ? -190 : 0, wide || !h ? 0 : -Math.min(h, innerHeight * 0.5) / 2);
  }, [sel, tie, crowd, ready, pinning]);
  useEffect(() => { globe.current?.setNoon(aiming); }, [aiming, ready]);

  const choose = (i: number) => {
    const d = dots[i];
    setPinning("");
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
    if (span < 0.35 || (globe.current?.alt ?? 0) < 0.2) { setSel(null); return setCrowd({ who: g.who }); }
    const [la, lo] = [all.reduce((s, d) => s + d.lat, 0) / all.length, all.reduce((s, d) => s + d.lon, 0) / all.length];
    globe.current?.flyTo(la, lo, Math.max(0.14, Math.min(globe.current.alt * 0.5, span * 0.075)));
  };
  /** Everybody in one state or country, with all of them in view. */
  const visit = (name: string, who: number[]) => {
    if (who.length === 1) return choose(who[0]);
    setSel(null);
    setCrowd({ name, who });
    const v = who.map((i) => dots[i]);
    const [la, lo] = [v.reduce((s, d) => s + d.lat, 0) / v.length, v.reduce((s, d) => s + d.lon, 0) / v.length];
    const span = Math.max(2, ...v.map((d) => Math.hypot(d.lat - la, (d.lon - lo) * Math.cos((la * Math.PI) / 180))));
    globe.current?.flyTo(la, lo, Math.min(globe.current.fit, Math.max(0.25, span * 0.075)));
  };
  const aimAt = (at: Pin | null, close = 0.2) => {
    setSel(null);
    setCrowd(null);
    setTrouble(false);
    setNear(null);
    setPinning("aim");
    if (at) globe.current?.flyTo(at.lat, at.lon, close);
  };
  const keepPin = async (pin: Pin | null) => {
    setBusy(true);
    const r = await change({ profile: pin ? { map: "on", pin } : { pin: null } });
    if (r.ok) await Promise.all([load(), refresh()]);
    setBusy(false);
    setTrouble(!r.ok);
    if (!r.ok) return;
    setPinning("");
    setSel(home.username);
    void getTie(home.username).then((t) => setTie(t));
    if (pin) globe.current?.flyTo(pin.lat, pin.lon, 0.3);
    say(pin ? pick("pin", MOON.pin) : "Pin's out, partner. You're a random spot again.", "cheer");
  };
  // Taking the pin out moves their light, so the world goes along to where it is now.
  const wasAt = useRef("");
  useEffect(() => {
    const now = mine ? `${mine.lat},${mine.lon}` : "";
    if (wasAt.current && now && wasAt.current !== now && sel === mine!.u && !mine!.pinned) globe.current?.flyTo(mine!.lat, mine!.lon, 0.5);
    wasAt.current = now;
  }, [mine, sel]);
  const daylight = (d: Dot) => {
    const s = sun.current?.(Date.now());
    if (!s) return "";
    const r = Math.PI / 180;
    const up = Math.asin(Math.sin(d.lat * r) * Math.sin(s[0] * r) + Math.cos(d.lat * r) * Math.cos(s[0] * r) * Math.cos((d.lon - s[1]) * r)) / r;
    return up > 4 ? "The sun's up there right now." : up < -6 ? "It's dark there right now." : "The sun's low there right now.";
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
    <section id="world" aria-label="World map" className={aiming ? "aiming" : undefined}>
      <canvas ref={sky} role="img" aria-label={`The Earth, with ${dots.length} ${dots.length === 1 ? "light" : "lights"} on it. Drag to turn it, pinch to come closer.`} />
      <div className="names" ref={names} aria-hidden="true">{Array.from({ length: 44 }, (_, i) => <span key={i} />)}</div>
      <div className="pins" ref={pins}>
        {groups.map((g) => {
          const d = dots[g.who[0]];
          return d && (
            <button key={g.key} className={`${g.who.length > 1 ? "many" : ""}${d.u === sel ? " sel" : ""}${d.me && g.who.length === 1 ? " myself" : ""}${d.pinned && g.who.length === 1 ? " staked" : ""}`} tabIndex={aiming ? -1 : undefined} style={{ "--ink": INK[d.ink] } as CSSProperties} onClick={() => open(g)}
              aria-label={g.who.length > 1 ? `${g.who.length} people near ${d.where}` : `${d.me ? "You" : d.name}, ${whereabouts(d)}`}>
              <Face u={d.u} face={d.face} mini={d.mini} />
              {g.who.length > 1 && <em>{g.who.length}</em>}
              <span>{g.who.length > 1 ? "" : d.me ? "You" : d.name}</span>
            </button>
          );
        })}
      </div>
      {aiming && <div className="wneedle" ref={needle} aria-hidden="true"><i /><svg viewBox="0 0 48 64"><path d="M24 62S4 42 4 23a20 20 0 0 1 40 0c0 19-20 39-20 39z" fill="url(#wn)" stroke="#fff3da" strokeWidth="2.500" /><circle cx="24" cy="23" r="7.500" fill="#fff3da" /><defs><linearGradient id="wn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff6a78" /><stop offset="1" stopColor="#c4122e" /></linearGradient></defs></svg></div>}
      <div className="wtop">
        <p>{world === undefined || !ready ? "Finding everybody." : world === null ? "Couldn't reach the map. Try again in a moment." : ready === "flat" ? "This device can't draw the globe, but here's everyone." : `${num(dots.length)} ${dots.length === 1 ? "light" : "lights"} on${world.off ? `, ${num(world.off)} keeping quiet` : ""}`}</p>
        {isPractice() && <p className="note2">Made-up people, so you can try it.</p>}
      </div>
      {ready === "yes" && (
        <div className="wkeys" role="group" aria-label="Map controls">
          {!aiming && dots.length > 0 && <button aria-label="Find somebody" onClick={() => setLooking(true)}><Icon d={GLASS} /></button>}
          <button aria-label="Come closer" onClick={() => globe.current?.zoom(0.5)}><Icon d="M12 5v14M5 12h14" /></button>
          <button aria-label="Step back" onClick={() => globe.current?.zoom(2)}><Icon d="M5 12h14" /></button>
          {!aiming && <button aria-label="Show everyone's lines" aria-pressed={lines} onClick={() => setLines(!lines)}><Icon d="M5 18a1.5 1.5 0 1 0 .01 0M19 5a1.5 1.5 0 1 0 .01 0M6 17C8 10 12 7 17.5 6.2" /></button>}
          {!aiming && mine && <button aria-label="Find me" onClick={() => {
            setSel(null);
            setCrowd(null);
            const g = globe.current;
            // Already there? Then back out to the whole world.
            if (g) g.flyTo(mine.lat, mine.lon, Math.hypot(g.aim[0] - mine.lat, g.aim[1] - mine.lon) < 1 && g.alt < 0.6 ? g.fit : 0.5);
          }}><Icon d="M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 1 0 .01 0" /></button>}
        </div>
      )}
      <div className="wcard" ref={card}>
        {aiming ? <PinAim town={() => { const g = globe.current; if (g) setTownFrom({ lat: g.aim[0], lon: g.aim[1] }); }} near={near} busy={busy} trouble={trouble} put={() => { const g = globe.current; const at = g && tidyPin({ lat: g.aim[0], lon: g.aim[1] }); if (at) void keepPin(at); }} close={() => { setPinning(""); if (mine) globe.current?.flyTo(mine.lat, mine.lon, 0.6); }} />
        : pinning === "ask" && ready === "yes" && world ? <PinAsk area={mine?.area ?? home.profile.region} moving={Boolean(mine?.pinned)} found={(at) => aimAt(at, 0.12)} point={() => aimAt(mine?.pinned ? mine : home.spot ?? mine)} close={() => setPinning("")} />
        : them ? (
          <article aria-live="polite" className={them.me ? "wroomy" : undefined}>
            <header>
              <Face u={them.u} face={them.face} mini={them.mini} />
              <div><h3 className={`k-${them.ink}`}>{them.me ? "You" : them.name}</h3><p>{them.pinned && <Icon d={PIN} />}{whereabouts(them)}</p>{!them.me && daylight(them) && <p>{daylight(them)}</p>}</div>
              <button aria-label="Close" onClick={() => setSel(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button>
            </header>
            {them.me && <p>{them.pinned ? "That's your real spot, to about a kilometre. The whole squad can see it." : "That's a random spot. Nobody can tell from it where you really are."}{them.pinned && <> <button className="link" disabled={busy} onClick={() => void keepPin(null)}>Take my pin out</button></>}</p>}
            {trouble && them.me && <p className="trouble" role="alert">That didn't save, so nothing has changed. Try again in a moment.</p>}
            {tie === undefined ? <p className="soft" role="status">Checking the ledger.</p> : tie && (
              <>
                {between && <Facts title={`You and ${them.name}`} b={tie.you} more={[...tie.same, ...(tie.km !== null && tie.km > 30 ? [`${num(tie.km)} km apart`] : [])]} none={tie.unlinked === "you" ? "Link your TikTok under You, and I can count the LIVEs you've shared." : "Nothing between you yet. Leave a note, or catch the same LIVE."} />}
                {between && !them.owner && tie.brent && <Facts title={`${them.name} and Brent`} b={tie.brent} more={[]} none="" />}
                {tie.both.length > 0 && <div className="both"><h4>{between ? "You both know" : "People you know"}</h4><ul>{tie.both.map((f) => { const i = dots.findIndex((d) => d.u === f.u); return <li key={f.u}><button onClick={() => (i >= 0 ? choose(i) : go(`@${f.u}`))}><Face u={f.u} face={f.face} mini={f.mini} /><span>{f.name}</span></button></li>; })}</ul></div>}
              </>
            )}
            <footer>
              {isPractice() && !them.me ? null : <button className="b sec" onClick={() => go(`@${them.u}`)}>{them.me ? "My page" : "Visit their page"}</button>}
              {between && <button className="b pri" disabled={fived.includes(them.u)} onClick={() => void five(them)}>{fived.includes(them.u) ? "High five given" : "High five"}</button>}
              {them.me && ready === "yes" && <button className={`b ${them.pinned ? "sec" : "pri"}`} onClick={() => { setSel(null); setPinning("ask"); }}>{them.pinned ? "Move my pin" : "Pin my real spot"}</button>}
            </footer>
          </article>
        ) : crowd ? (
          <article>
            <header><div><h3>{crowd.name ?? `${crowd.who.length} right here`}</h3>{crowd.name && <p>{`${crowd.who.length} people`}</p>}</div><button aria-label="Close" onClick={() => setCrowd(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>
            <ul className="crowd">{crowd.who.map((i) => dots[i] && <li key={dots[i].u}><button onClick={() => choose(i)}><Face u={dots[i].u} face={dots[i].face} mini={dots[i].mini} /><span>{dots[i].me ? "You" : dots[i].name}</span></button></li>)}</ul>
          </article>
        ) : world && !mine ? (
          <article><p>{`You're not on the map, partner. Your light would sit at a random spot in ${home.profile.show.includes("region") && home.profile.region ? home.profile.region : countryName(home.profile.country)}.`}</p><footer><button className="b pri" onClick={() => void light()}>Light me up</button></footer></article>
        ) : world && ready ? (
          <div className="wshelf" role="group" aria-label="Where everybody is">
            {mine && !mine.pinned && ready === "yes" && <button className="wpinme" onClick={() => setPinning("ask")}><Icon d={PIN} /><b>Pin my real spot</b></button>}
            {areas.slice(0, 24).map((a) => <button key={a.name} onClick={() => visit(a.name, a.who)}><b>{a.name}</b><small translate="no">{a.who.length}</small></button>)}
          </div>
        ) : null}
      </div>
      {townFrom && <TownFind towns={towns} from={townFrom} pick={(t) => aimAt(t, 0.12)} close={() => setTownFrom(null)} />}
      {looking && <WhoIsWhere dots={dots} pick={choose} close={() => setLooking(false)} />}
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
