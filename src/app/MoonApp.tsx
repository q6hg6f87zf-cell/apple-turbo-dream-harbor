import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DAILY, statsOf, waiting, type Act, type Bag, type Gave } from "../lib/home/bag";
import type { Home } from "../lib/home/shape";
import type { Pulse } from "../lib/squad/contract";
import { change, club as clubDo, getClub, listen, type Club as Purse } from "./api";
import { Arcade } from "./Arcade";
import { Face, Icon, MiniPic, num, snap, Wordmark } from "./bits";
import { Standings } from "./Board";
import { Chat } from "./Chat";
import { MoonClub } from "./Club";
import { APPS, DOCK, ICONS, MOVED, TIKTOK, type App } from "./content";
import { usePulse } from "./data";
import { Engine } from "./engine";
import { Fire } from "./Fire";
import { Folks, PorchPage } from "./Porch";
import { Rings } from "./Rings";
import { AboutTyrone, Live, You } from "./sections";
import { Studio } from "./Studio";
import { MOON, pick } from "./voice";
import { Page, Win, type Come, type Go } from "./Win";
import { Workshop } from "./Workshop";
import { WorldMap } from "./World";

/** Where you are: the home screen, an app, or somebody's porch ("@jess"). It's also what's in the address bar. */
type Place = "home" | App | `@${string}`;
const readPlace = (h: string): Place | null => (/^@[a-z0-9_]{3,20}$/.test(h) ? (h as Place) : h === "home" || h in APPS ? (h as Place) : MOVED[h] ?? null);
const here = (): Place => readPlace(location.hash.slice(1)) ?? "home";
/** How many pages deep we are, kept in the browser's own history so Back always knows. */
const depth = () => Number((history.state as { deep?: number } | null)?.deep ?? 0);
type Window = { place: Exclude<Place, "home">; id: number; come: Come; leave: Go };
type InHome = Extract<Home, { state: "in" }>;

export function MoonApp({ home, refresh, fresh }: { home: InHome; refresh(): Promise<void>; fresh: boolean }) {
  const [wins, setWins] = useState<Window[]>([]);
  const [settled, setSettled] = useState(true);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState<{ line: string; id: number } | null>(null);
  const [demo, setDemo] = useState(false);
  const [still, setStill] = useState(false);
  const [sky, setSky] = useState("");
  const [purse, setPurse] = useState<Purse | null>(null);
  const [seen, setSeen] = useState(0);
  const [clubTab, setClubTab] = useState<"mine" | "more">("mine");
  const pulse = usePulse();
  const engine = useRef<Engine | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const now = useRef<Place>("home");
  const ids = useRef(0);
  const deep = useRef(0);
  const live = pulse?.live ?? null;
  const name = home.profile.callName;
  const top = wins.at(-1);
  const place: Place = top && !(top.leave && wins.length === 1) ? (top.leave ? wins[wins.length - 2].place : top.place) : "home";

  // ---- moving between the home screen and the apps ----
  const show = useCallback((to: Place, back: boolean) => {
    const from = now.current;
    if (to === from) return;
    now.current = to;
    engine.current?.cover(false);
    setSettled(false);
    setWins((w) => {
      const open = w.filter((x) => !x.leave);
      if (to === "home") return open.slice(-1).map((x) => ({ ...x, leave: "icon" }));
      const next: Window = { place: to, id: (ids.current += 1), come: from === "home" ? "icon" : back ? "none" : "side", leave: "" };
      if (from === "home") return [next];
      return back ? [next, ...open.slice(-1).map((x): Window => ({ ...x, leave: "side" }))] : [...open.slice(-1), next];
    });
    setSky("");
    engine.current?.show(to === "tyrone" ? "tyrone" : "home");
  }, []);
  const go = useCallback((p: string) => {
    const to = readPlace(p);
    if (!to || to === now.current) return;
    if (to === "home") {
      const n = depth();
      if (n > 0) return history.go(-n); // The address bar catches up, and that closes the app.
      history.replaceState({ deep: 0 }, "", location.pathname);
      return show("home", true);
    }
    deep.current = depth() + 1;
    history.pushState({ deep: deep.current }, "", `#${to}`);
    show(to, false);
  }, [show]);
  const done = useCallback((id: number, gone: boolean) => {
    // Whatever just finished moving decides what's left: the closed one goes, or everything under the new one does.
    setWins((w) => (gone ? w.filter((x) => x.id !== id) : w.slice(Math.max(0, w.findIndex((x) => x.id === id)))));
    setSettled(true);
  }, []);
  useEffect(() => {
    // The apps with their own scene, or none at all, let Tyrone's rest.
    engine.current?.cover(settled && place !== "home" && place !== "tyrone");
  }, [settled, place]);
  const spotOf = useCallback((p: Place) => {
    const id = p.startsWith("@") ? "folks" : p;
    return document.querySelector<HTMLElement>(`[data-icon="${id}"]`)?.getBoundingClientRect() ?? null;
  }, []);
  const last = useRef<Place>("home");
  useEffect(() => {
    if (place === "home" && last.current !== "home") document.querySelector<HTMLElement>(`[data-icon="${last.current}"]`)?.closest("button")?.focus({ preventScroll: true });
    last.current = place;
  }, [place]);

  // ---- what Tyrone says ----
  const say = useCallback<Engine["say"]>((line, move) => {
    if (now.current === "home" || now.current === "tyrone") return engine.current?.say(line, move);
    if (line) setToast({ line, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600 + toast.line.length * 45);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const e = new Engine({ sky: canvas.current!, hero: hero.current!, say: bubble.current! }, { onNote: setNote, hello: fresh ? MOON.first(name) : MOON.back(name) });
    engine.current = e;
    // Back from linking Discord, or opened on a link such as /#club or /#@jess.
    const auth = new URLSearchParams(location.search).get("auth");
    const at = auth === "ok" ? "you" : here();
    history.replaceState({ deep: 0 }, "", location.pathname + (at === "home" ? "" : `#${at}`));
    if (auth && auth !== "ok") setNote("Discord didn't go through. Try again.");
    if (auth === "ok") void change({ discord: true }).then((r) => { setNote(r.ok ? "Discord linked." : "That Discord is already linked to somebody else."); void refresh(); });
    if (at !== "home") show(at, false);
    const moved = () => { const d = depth(); show(here(), d < deep.current || here() === "home"); deep.current = d; };
    addEventListener("popstate", moved);
    return () => {
      removeEventListener("popstate", moved);
      e.destroy();
      engine.current = null;
    };
    // Once, on arrival. The greeting doesn't change under you.
  }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- what you're carrying ----
  const load = useCallback(async () => { const c = await getClub(); if (c) setPurse(c); }, []);
  const stamp = pulse?.updatedAt;
  const dropId = pulse?.drop?.id;
  useEffect(() => { void load(); }, [load, stamp, dropId, place === "home", home.owner]); // eslint-disable-line react-hooks/exhaustive-deps
  const bag = useCallback((b: Bag) => setPurse((p) => p && { ...p, bag: b }), []);
  const act = useCallback(async (a: Act): Promise<Gave | null> => {
    const r = await clubDo(a);
    if (r.ok) {
      bag(r.bag);
      return r.gave;
    }
    say({ dust: "You're a little light on dust, partner.", eggs: "Nest's empty, partner.", already: "Already done that one, partner.", nothing: "Nothing there to pick up, partner." }[r.error] ?? "That didn't take. Try again in a moment, partner.");
    void load();
    return null;
  }, [bag, load, say]);
  const buy = useCallback(async (id: string) => {
    const g = await act({ do: "buy", item: id });
    if (g) say(pick("bought", MOON.bought), "cheer");
    return Boolean(g);
  }, [act, say]);
  const stats = useMemo(() => (purse ? statsOf(purse.bag, { ...purse.facts, owner: home.owner }) : { points: 0, lives: 0, streak: 0, critters: [], run: 0, trail: 0, got: [], owner: home.owner }), [purse, home.owner]);
  const left = purse && waiting(purse.bag, { ...purse.facts, drop: pulse?.drop?.id ?? null }, Date.now());
  const openPurse = purse && pulse ? { ...purse, facts: { ...purse.facts, drop: pulse.drop?.id ?? null } } : purse;
  useEffect(() => { try { setSeen(Number(localStorage.getItem("fire-seen") ?? 0)); } catch { /* The dot just stays on. */ } }, []);
  const sawFire = useCallback((id: number) => { setSeen((s) => Math.max(s, id)); try { localStorage.setItem("fire-seen", String(id)); } catch { /* Not remembered. */ } }, []);

  // ---- the scene behind it all ----
  useEffect(() => { try { setStill(localStorage.getItem("still") === "1"); } catch { /* Private browsing: it just starts moving. */ } }, []);
  useEffect(() => { engine.current?.setStill(still); }, [still]);
  const pause = () => { setStill(!still); try { localStorage.setItem("still", still ? "0" : "1"); } catch { /* Not remembered, still works. */ } };
  // Somebody has to call the next listener. It may as well be whoever's here.
  const knock = pulse?.knock;
  useEffect(() => { if (knock) void listen(); }, [knock, stamp, live?.viewers]);
  const mumble = useCallback((s: number) => engine.current?.mumble(s), []);
  // Asking for a trick while paused means you want to see it.
  const trick: typeof say = (l, move) => { if (still && move) { engine.current?.setStill(false); pause(); } engine.current?.say(l, move); };
  const isLive = Boolean(live);
  useEffect(() => { engine.current?.setLive(isLive || demo); }, [isLive, demo]);
  useEffect(() => { engine.current?.layout(); }, [isLive, Boolean(purse)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (isLive) say("Porch light's on, partner. He's LIVE.", "cheer"); }, [isLive, say]);
  useEffect(() => { if (!demo) return; const t = setTimeout(() => setDemo(false), 14_000); return () => clearTimeout(t); }, [demo]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && now.current !== "home" && !document.querySelector("dialog[open]") && history.back();
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);

  const look = home.look;
  const inside = (p: Window["place"]) => {
    if (p.startsWith("@")) return <Page><PorchPage who={p.slice(1)} say={say} go={go} onSky={setSky}><AboutTyrone /></PorchPage></Page>;
    switch (p as App) {
      case "world": return <WorldMap still={still} live={isLive} say={say} go={go} refresh={refresh} />;
      case "tyrone": return <Chat name={name} act={trick} mumble={mumble} go={go} />;
      case "fire": return <Fire owner={home.owner} go={go} say={say} onSeen={sawFire} />;
      case "you": return <You home={home} stats={stats} refresh={refresh} say={say} go={go} live={isLive} />;
      case "live": return <Live pulse={pulse} home={home} eggs={left?.live ?? 0} claim={async () => { if (await act({ do: "live" })) say("Attendance noted, partner. In egg form."); }} say={say} go={go} />;
      case "board": return <Standings pulse={pulse} standing={home.standing} name={name} go={go} />;
      case "rings": return <Rings owner={home.owner} face={home.face} look={look} say={say} refresh={refresh} />;
      case "folks": return <Page><Folks go={go} /></Page>;
      default:
    }
    if (!openPurse) return <Page><p className="soft" role="status">Turning out your pockets.</p></Page>;
    const { dust } = openPurse.bag;
    if (p === "club") return <MoonClub key={clubTab} purse={openPurse} act={act} look={look} start={clubTab} say={say} go={go} onPet={async (pet) => { const r = await change({ look: { ...look, pet } }); if (r.ok) say(pet ? "It's decided you're its person, partner." : "Back to the club it goes."); await refresh(); }} />;
    if (p === "cards") return <Studio look={look} name={name} seed={home.starKey ?? home.username} standing={home.standing} stats={stats} dust={dust} buy={buy} onSaved={refresh} say={say} go={go} />;
    if (p === "arcade") return <Arcade purse={openPurse} mini={look.mini} onBag={bag} go={go} />;
    return <Workshop look={look} stats={stats} dust={dust} buy={buy} onSaved={refresh} say={say} still={still} />;
  };
  const badge = (a: App) => (a === "live" ? (live ? "LIVE" : left?.live ? String(left.live) : "") : a === "club" && left ? String([left.daily, left.tracks, left.drop, left.points > 0].filter(Boolean).length + (left.eggs ? 1 : 0) || "") : a === "fire" && purse && purse.said > seen ? "new" : "");
  const opened = place !== "home";
  // "My Mini" wears your own.
  const [mine, setMine] = useState("/icons/you.webp");
  useEffect(() => { let old = false; void snap({ ...look.mini, aura: "none" }, "face", 208).then((u) => !old && setMine(u), () => undefined); return () => { old = true; }; }, [look.mini]);
  const art = (a: App) => (a === "mini" ? mine : a === "folks" ? "/icons/squad.webp" : a === "club" ? "/critters/face/alley-fox.webp" : `/icons/${a}.webp`);
  const launch = (a: App) => { if (a === "club") setClubTab("mine"); go(a); };
  const key = (a: App, dock = false) => {
    const b = badge(a);
    return (
      <button key={a} className={dock ? "dk" : `tile i-${a}`} onClick={() => launch(a)} aria-label={`${APPS[a]}${b === "new" ? ", new messages" : b === "LIVE" ? ", on now" : b ? `, ${b} waiting` : ""}`}>
        <span data-icon={a}>{a === "you" ? <Face u={home.username} face={look.show === "photo" ? home.face : undefined} mini={look.mini} /> : <img src={art(a)} alt="" width="104" height="104" />}{b && <em className={b === "LIVE" ? "hot" : b === "new" ? "dot" : undefined}>{b === "new" ? "" : b}</em>}</span>
        <small>{APPS[a]}</small>
      </button>
    );
  };
  return (
    <div className={opened ? "os opened" : "os"}>
      <canvas id="sky" ref={canvas} role="img" aria-label="Tyrone, a one-wheeled robot with a television for a head, riding across a small moon. Drag to look around, tap him to say hello." />
      <div className="top" inert={opened}>
        <span className="note" role="status">{note}</span>
        <span className="right">
          {(live || demo) && <span className="pill">{live ? "LIVE now" : "LIVE night preview"}</span>}
          <button className="pause" onClick={pause} aria-label={still ? "Play the scene" : "Pause the scene"}><Icon d={still ? "M8 5.5l11 6.5-11 6.5z" : "M8.5 5.5v13M15.5 5.5v13"} /></button>
        </span>
      </div>
      <main id="hero" ref={hero} inert={opened}>
        <div className="head">
          <h1><Wordmark /></h1>
          <p>Good people and one very odd robot.</p>
        </div>
        <div id="cta">
          {live && <LiveButton live={live} />}
          {purse && left && <Today bag={purse.bag} left={left} mini={look.mini} name={name} until={pulse?.drop?.until} act={async (a, line) => { const g = await act(a); if (g) say(line, "cheer"); }} open={() => { setClubTab("more"); go("club"); }} />}
          <nav className="tiles" aria-label="Apps">{ICONS.map((a) => key(a))}</nav>
        </div>
      </main>
      <nav id="dock" aria-label="Dock" inert={opened}>{DOCK.map((a) => key(a, true))}</nav>
      <div id="say" ref={bubble} role="status" aria-live="polite"><b /></div>
      {wins.map((w) => (
        <Win key={w.id} app={w.place.startsWith("@") ? "page" : w.place} title={w.place.startsWith("@") ? (w.place === `@${home.username}` ? "My porch" : w.place === "@tyrone" ? "Tyrone's porch" : "Porch") : APPS[w.place as App]} icon={w.place.startsWith("@") ? undefined : w.place === "you" ? mine : art(w.place as App)} spot={() => spotOf(w.place)} come={w.come} leave={w.leave}
          sky={w.place.startsWith("@") ? sky : undefined} clear={w.place === "tyrone"} onHome={() => go("home")} onBack={depth() > 1 ? () => history.back() : undefined} onDone={(gone) => done(w.id, gone)}>
          {inside(w.place)}
        </Win>
      ))}
      {toast && <div className="toast" key={toast.id} role="status"><img src="/icons/tyrone.webp" alt="" /><b>{toast.line}</b></div>}
    </div>
  );
}

/** One card on the home screen with the best thing to do right now. */
function Today({ bag, left, mini, name, until, act, open }: { bag: Bag; left: ReturnType<typeof waiting>; mini: InHome["look"]["mini"]; name: string; until?: number; act(a: Act, line: string): Promise<void>; open(): void }) {
  const [busy, setBusy] = useState(false);
  const next = left.drop ? { b: "Egg drop", t: `Closes in ${Math.max(1, Math.round(((until ?? 0) - Date.now()) / 60_000))} minutes`, k: "Grab it", a: { do: "drop" } as Act, line: "Got one, partner. Don't sit on it." }
    : left.daily ? { b: `${hour()}, ${name}`, t: `${DAILY(bag.streak ? bag.streak + 1 : 1)} Moon Dust waiting`, k: "Claim", a: { do: "daily" } as Act, line: pick("claim", MOON.claim) }
    : left.live ? { b: "You were there", t: "An egg for turning up", k: "Claim", a: { do: "live" } as Act, line: "Attendance noted, partner. In egg form." }
    : left.eggs ? { b: left.eggs === 1 ? "You've got an egg" : `You've got ${left.eggs} eggs`, t: "Something's moving in there", k: "Hatch" }
    : left.tracks ? { b: "Tracks in the yard", t: "Something came through last night", k: "Look" }
    : { b: `${hour()}, ${name}`, t: `Day ${bag.streak} in a row. All caught up`, k: "Moon Club" };
  return (
    <div className="today">
      <MiniPic mini={mini} />
      <div><b>{next.b}</b><span>{next.t}</span></div>
      <button className="b pri" disabled={busy} onClick={async () => { if (!next.a) return open(); setBusy(true); await act(next.a, next.line!); setBusy(false); }}>{next.k}</button>
      <small className="has" aria-label={`${bag.dust} Moon Dust, ${bag.eggs} eggs`}><img src="/icons/dust.webp" alt="" />{num(bag.dust)}<img src="/icons/egg.webp" alt="" />{num(bag.eggs)}</small>
    </div>
  );
}
const hour = (h = new Date().getHours()) => (h < 5 ? "Up late" : h < 12 ? "Mornin'" : h < 17 ? "Afternoon" : "Evenin'");
function LiveButton({ live }: { live: NonNullable<Pulse["live"]> }) {
  return <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Brent is LIVE{live.counted && <small>{num(live.viewers)} watching</small>}</a>;
}
