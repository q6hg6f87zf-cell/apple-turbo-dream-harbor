import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import type { Home } from "../lib/home/shape";
import type { Pulse } from "../lib/squad/contract";
import { change, listen } from "./api";
import { Chat } from "./Chat";
import { Icon, num, Wordmark } from "./bits";
import { ENTRANCE, TABS, TIKTOK, TILES, TITLES, type View } from "./content";
import { usePulse } from "./data";
import { Engine } from "./engine";
import { PorchPage } from "./Porch";
import { AboutTyrone, Squad, Stories, You } from "./sections";
import { ARRIVALS, MOON, pick } from "./voice";
import { WorldMap } from "./World";

/** Where you are: a tab, or somebody's page ("@jess"). It's also what's in the address bar. */
type Place = Exclude<View, "page"> | `@${string}`;
const readPlace = (h: string): Place | null => (/^@[a-z0-9_]{3,20}$/.test(h) ? (h as Place) : h !== "page" && h in TITLES ? (h as Place) : null);
const viewOf = (p: Place): View => (p.startsWith("@") ? "page" : (p as View));

export function MoonApp({ home, refresh, fresh }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; fresh: boolean }) {
  const [place, setPlace] = useState<Place>("home");
  const [note, setNote] = useState("");
  const spot = useRef("");
  const [demo, setDemo] = useState(false);
  const [still, setStill] = useState(false);
  const pulse = usePulse();
  const engine = useRef<Engine | null>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const grab = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  const live = pulse?.live ?? null;
  const view = viewOf(place);
  const name = home.profile.callName;

  const here = useRef(place);
  const go = useCallback((p: string) => {
    const to = readPlace(p);
    if (!to) return;
    // Tapping the open tab again grows or shrinks its card.
    if (here.current === to) engine.current?.show(viewOf(to));
    else setPlace(to);
  }, []);
  const say = useCallback<Engine["say"]>((l, move) => engine.current?.say(l, move), []);
  const paint = useCallback((s: string) => engine.current?.setSky(s), []);

  useEffect(() => {
    const e = new Engine(
      { sky: sky.current!, hero: hero.current!, sheet: sheet.current!, grab: grab.current!, body: body.current!, say: bubble.current! },
      { onView: go, onNote: setNote, hello: fresh ? MOON.first(name) : MOON.back(name) },
    );
    engine.current = e;
    // Back from linking Discord, or opened on a link such as /#squad or /#@jess.
    const q = new URLSearchParams(location.search);
    const auth = q.get("auth");
    if (auth) {
      history.replaceState(null, "", location.pathname + (auth === "ok" ? "#you" : location.hash));
      if (auth !== "ok") setNote("Discord didn't go through. Try again.");
      else void change({ discord: true }).then((r) => {
        setNote(r.ok ? "Discord linked." : "That Discord is already linked to somebody else.");
        void refresh();
      });
    }
    const fromHash = () => {
      const p = readPlace(location.hash.slice(1) || "home");
      if (p) setPlace(p);
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => {
      removeEventListener("hashchange", fromHash);
      e.destroy();
      engine.current = null;
    };
    // Once, on arrival. The greeting doesn't change under you.
  }, [go]);

  useEffect(() => {
    here.current = place;
    engine.current?.open(view);
    // The phone's Back button closes an open card, or goes back to the last page, as it would in an app.
    const at = location.hash.slice(1) || "home";
    if (at !== place) {
      if (place === "home") {
        if (history.state?.card) history.back();
        else history.replaceState(null, "", "/");
      } else if (at === "home" || view === "page") history.pushState({ ...history.state, card: at === "home" }, "", `#${place}`);
      else history.replaceState(history.state, "", `#${place}`);
    }
    if (place === "home") {
      cameFrom.current?.focus({ preventScroll: true });
      cameFrom.current = null;
      return;
    }
    cameFrom.current ??= document.activeElement as HTMLElement | null;
    if (view === "world" || view === "tyrone") document.getElementById(view === "world" ? "wt" : "ct")?.focus({ preventScroll: true });
    else title.current?.focus({ preventScroll: true });
    if (spot.current) engine.current?.spot(spot.current);
    spot.current = "";
    // On the map and in the chat his words have their own place, so he only moves.
    if (view !== "home") say(view === "world" || view === "tyrone" ? "" : pick(view, ARRIVALS[view]), ENTRANCE[view]);
  }, [place, view, say]);

  useEffect(() => {
    try {
      setStill(localStorage.getItem("still") === "1");
    } catch {
      // Private browsing: it just starts moving.
    }
  }, []);
  useEffect(() => { engine.current?.setStill(still); }, [still]);
  const pause = () => {
    setStill(!still);
    try {
      localStorage.setItem("still", still ? "0" : "1");
    } catch {
      // Not remembered, still works.
    }
  };
  // Somebody has to call the next listener. It may as well be whoever's here.
  const knock = pulse?.knock;
  const stamp = pulse?.updatedAt;
  useEffect(() => { if (knock) void listen(); }, [knock, stamp, live?.viewers]);
  const cover = useCallback((on: boolean) => engine.current?.cover(on), []);
  const mumble = useCallback((s: number) => engine.current?.mumble(s), []);
  // Asking for a trick while paused means you want to see it.
  const act: typeof say = (l, move) => {
    if (still && move) {
      engine.current?.setStill(false);
      pause();
    }
    say(l, move);
  };

  // The sky changes when Brent really goes LIVE. The demo button borrows it for a moment.
  const isLive = Boolean(live);
  useEffect(() => { engine.current?.setLive(isLive || demo); }, [isLive, demo]);
  useEffect(() => { engine.current?.layout(); }, [isLive]);
  useEffect(() => {
    if (isLive) say("Porch light's on, partner. He's LIVE.", "cheer");
  }, [isLive, say]);
  useEffect(() => {
    if (!demo) return;
    const t = setTimeout(() => setDemo(false), 14_000);
    return () => clearTimeout(t);
  }, [demo]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && go("home");
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [go]);

  const open = (t: (typeof TILES)[number]) => {
    if (t.id === "live") {
      if (live) window.open(`${TIKTOK}/live`, "_blank", "noopener");
      else {
        setDemo(true);
        say("He's not on right now, partner. This is what it looks like when he is.", "cheer");
      }
      return;
    }
    spot.current = t.spot ?? "";
    go(t.view);
  };
  const tab = Math.max(0, TABS.findIndex((t) => t.id === (view === "page" ? (place === `@${home.username}` ? "you" : place === "@tyrone" ? "tyrone" : "squad") : view === "stories" ? "home" : view)));
  return (
    <>
      <canvas id="sky" ref={sky} role="img" aria-label="Tyrone, a one-wheeled robot with a television for a head, riding across a small moon. Drag to look around, tap him to say hello." />
      <div className="top">
        <span className="note" role="status">{note}</span>
        <span className="right">
          {(live || demo) && <span className="pill">{live ? "LIVE now" : "LIVE night preview"}</span>}
          <button className="pause" onClick={pause} aria-label={still ? "Play the scene" : "Pause the scene"}><Icon d={still ? "M8 5.5l11 6.5-11 6.5z" : "M8.5 5.5v13M15.5 5.5v13"} /></button>
        </span>
      </div>
      <main id="hero" ref={hero} inert={view !== "home"}>
        <div className="head">
          <h1><Wordmark /></h1>
          <p>Good people and one very odd robot.</p>
        </div>
        <div id="cta">
          {live && <LiveButton live={live} />}
          <button className="b pri" onClick={() => go(`@${home.username}`)}>My porch</button>
          <div className="tiles">
            {TILES.map((t) => (
              <button key={t.id} className={`tile i-${t.id}`} onClick={() => open(t)}><span><img src={`/icons/${t.id}.webp`} alt="" width="104" height="104" /></span><small>{t.name}</small></button>
            ))}
          </div>
        </div>
      </main>
      <div id="say" ref={bubble} role="status" aria-live="polite"><b /></div>

      {view === "world" && <WorldMap still={still} live={isLive} say={say} go={go} onTop={cover} refresh={refresh} />}
      {view === "tyrone" && <Chat name={name} act={act} mumble={mumble} go={go} />}
      <aside id="sheet" ref={sheet} aria-labelledby="ttl" inert={view === "home" || view === "world" || view === "tyrone"}>
        <div id="grab" ref={grab}>
          <button className="bar" aria-label="Expand or shrink this card" onClick={() => engine.current?.toggle()} />
          <h2 id="ttl" ref={title} tabIndex={-1}>{TITLES[view]}</h2>
          <button id="x" aria-label="Close" onClick={() => go("home")}><span><Icon d="M5 5l14 14M19 5L5 19" /></span></button>
        </div>
        <div id="body" ref={body}>
          {view === "page" && <PorchPage key={place} who={place.slice(1)} say={say} go={go} onSky={paint}><AboutTyrone /></PorchPage>}
          {view === "squad" && <Squad pulse={pulse} go={go} say={say} />}
          {view === "stories" && <Stories />}
          {view === "you" && <You home={home} refresh={refresh} say={say} go={go} live={isLive} />}
        </div>
      </aside>
      <div id="fade" />
      <nav id="tabs" aria-label="Main">
        <i style={{ "--t": tab } as CSSProperties} />
        {TABS.map((t, i) => (
          <button key={t.id} onClick={() => go(t.id)} aria-current={i === tab ? "page" : undefined}><img src={`/icons/${t.id}.webp`} alt="" width="104" height="104" /><span>{t.name}</span></button>
        ))}
      </nav>
    </>
  );
}

function LiveButton({ live }: { live: NonNullable<Pulse["live"]> }) {
  return (
    <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Brent is LIVE{live.counted && <small>{num(live.viewers)} watching</small>}</a>
  );
}
