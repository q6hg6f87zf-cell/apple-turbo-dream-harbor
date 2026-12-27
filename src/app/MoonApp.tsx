import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import type { Pulse } from "../lib/squad/contract";
import { ARRIVE, DISCORD_INVITE, TABS, TIKTOK, TILES, TITLES, type View } from "./content";
import { useMe, usePulse } from "./data";
import { Engine } from "./engine";
import { Icon, num } from "./bits";
import { LETTERS, TITLE_H } from "../scene/title-letters";
import { Join, Squad, Stories, Tyrone, You } from "./sections";

const isView = (v: string): v is View => v in TITLES;

export function MoonApp() {
  const [view, setView] = useState<View>("home");
  const [note, setNote] = useState("");
  const [line, setLine] = useState("");
  const spot = useRef("");
  const [demo, setDemo] = useState(false);
  const [still, setStill] = useState(false);
  const pulse = usePulse();
  const { me, setMe, refresh } = useMe();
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

  const here = useRef(view);
  const go = useCallback((v: View) => {
    // Tapping the open tab again grows or shrinks its card.
    if (here.current === v) engine.current?.show(v);
    else setView(v);
  }, []);
  const say = useCallback<Engine["say"]>((line, move) => engine.current?.say(line, move), []);

  useEffect(() => {
    const e = new Engine(
      { sky: sky.current!, hero: hero.current!, sheet: sheet.current!, grab: grab.current!, body: body.current!, say: bubble.current! },
      { onView: go, onNote: setNote, onSay: setLine },
    );
    engine.current = e;
    // Back from the Discord login, or opened on a link such as /#squad.
    const q = new URLSearchParams(location.search);
    const auth = q.get("auth");
    if (auth) {
      history.replaceState(null, "", "/#you");
      if (auth !== "ok") setNote("Discord login didn't go through. Try again.");
    }
    const fromHash = () => {
      const h = location.hash.slice(1) || "home";
      if (isView(h)) setView(h);
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => {
      removeEventListener("hashchange", fromHash);
      e.destroy();
      engine.current = null;
    };
  }, [go]);

  useEffect(() => {
    here.current = view;
    engine.current?.show(view);
    // The phone's Back button closes an open card, as it would in an app.
    const at = location.hash.slice(1) || "home";
    if (at !== view) {
      if (view === "home") {
        if (history.state?.card) history.back();
        else history.replaceState(null, "", "/");
      } else if (at === "home") history.pushState({ ...history.state, card: true }, "", `#${view}`);
      else history.replaceState(history.state, "", `#${view}`);
    }
    if (view === "home") {
      cameFrom.current?.focus({ preventScroll: true });
      cameFrom.current = null;
      return;
    }
    cameFrom.current ??= document.activeElement as HTMLElement | null;
    title.current?.focus({ preventScroll: true });
    if (spot.current) engine.current?.spot(spot.current);
    spot.current = "";
    say(...ARRIVE[view]);
  }, [view, say]);

  useEffect(() => {
    try {
      setStill(localStorage.getItem("still") === "1");
    } catch {
      // Private browsing: it just starts moving.
    }
  }, []);
  useEffect(() => engine.current?.setStill(still), [still]);
  const pause = () => {
    setStill(!still);
    try {
      localStorage.setItem("still", still ? "0" : "1");
    } catch {
      // Not remembered, still works.
    }
  };

  // Asking for a trick while paused means you want to see it.
  const ask: typeof say = (line, move) => {
    if (still && move) {
      engine.current?.setStill(false);
      pause();
    }
    say(line, move);
  };

  // The sky changes when Brent really goes LIVE. The demo button borrows it for a moment.
  const isLive = Boolean(live);
  useEffect(() => engine.current?.setLive(isLive || demo), [isLive, demo]);
  useEffect(() => engine.current?.layout(), [isLive]);
  useEffect(() => {
    if (isLive) say("We're LIVE! Look busy.", "cheer");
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
        say("This is what a LIVE night looks like.", "cheer");
      }
      return;
    }
    spot.current = t.spot ?? "";
    go(t.view);
  };
  const tab = Math.max(0, TABS.findIndex((t) => t.id === (view === "join" ? "home" : view)));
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
          <button className="b pri" onClick={() => go("join")}>Join the Moon Squad</button>
          <div className="tiles">
            {TILES.map((t) => (
              <button key={t.id} className={`tile i-${t.id}`} onClick={() => open(t)}><span><img src={`/icons/${t.id}.webp`} alt="" width="104" height="104" /></span><small>{t.name}</small></button>
            ))}
          </div>
        </div>
      </main>
      <div id="say" ref={bubble} role="status" aria-live="polite"><b /></div>

      <aside id="sheet" ref={sheet} aria-labelledby="ttl" inert={view === "home"}>
        <div id="grab" ref={grab}>
          <button className="bar" aria-label="Expand or shrink this card" onClick={() => engine.current?.toggle()} />
          <h2 id="ttl" ref={title} tabIndex={-1}>{TITLES[view]}</h2>
          <button id="x" aria-label="Close" onClick={() => go("home")}><span><Icon d="M5 5l14 14M19 5L5 19" /></span></button>
        </div>
        <div id="body" ref={body}>
          {view === "join" && <Join invite={DISCORD_INVITE} />}
          {view === "squad" && <Squad pulse={pulse} me={me} go={go} />}
          {view === "tyrone" && <Tyrone say={ask} line={line} shrink={() => engine.current?.expand(false)} />}
          {view === "stories" && <Stories />}
          {view === "you" && <You me={me} setMe={setMe} refresh={refresh} say={say} go={go} />}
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

/** Drawn flat straight away. When the scene is ready, solid letters take its place. */
function Wordmark() {
  return (
    <svg viewBox={`0 0 1000 ${TITLE_H}`} role="img" aria-label="Moon Squad">
      {LETTERS.map((l, i) => <path key={i} d={l.d} transform={`translate(${l.x} ${TITLE_H - l.y}) scale(1 -1)`} />)}
    </svg>
  );
}

function LiveButton({ live }: { live: NonNullable<Pulse["live"]> }) {
  return (
    <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Brent is LIVE<small>{num(live.viewers)} watching</small></a>
  );
}
