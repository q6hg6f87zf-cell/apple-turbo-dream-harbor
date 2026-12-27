import { useCallback, useEffect, useRef, useState } from "react";
import type { Pulse } from "../lib/squad/contract";
import { ARRIVE, DISCORD_INVITE, TABS, TIKTOK, TITLES, type View } from "./content";
import { useMe, usePulse } from "./data";
import { Engine } from "./engine";
import { Icon, num } from "./bits";
import { Join, Squad, Stories, Tyrone, You } from "./sections";

const isView = (v: string): v is View => v in TITLES;

export function MoonApp() {
  const [view, setView] = useState<View>("home");
  const [note, setNote] = useState("");
  const [demo, setDemo] = useState(false);
  const pulse = usePulse();
  const { me, setMe, refresh } = useMe();
  const engine = useRef<Engine | null>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const hero = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const grab = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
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
      { onView: go, onNote: setNote },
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
      const h = location.hash.slice(1);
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
    if (location.hash.slice(1) !== view && !(view === "home" && !location.hash)) history.replaceState(null, "", `#${view}`);
    if (view !== "home") say(...ARRIVE[view]);
  }, [view, say]);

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

  const tab = Math.max(0, TABS.findIndex((t) => t.id === (view === "join" ? "home" : view)));
  return (
    <>
      <canvas id="sky" ref={sky} role="img" aria-label="Tyrone, a one-wheeled robot with a television for a head, riding across a small moon. Drag to look around, tap him to say hello." />
      <div className="top">
        <span className="note" role="status">{note}</span>
        {(live || demo) && <span className="pill">{live ? "LIVE now" : "LIVE night preview"}</span>}
      </div>
      <main id="hero" ref={hero} inert={view !== "home"}>
        <div>
          <h1>Moon Squad</h1>
          <p>Good people and one very odd robot.</p>
        </div>
        <div id="cta">
          {live && <LiveButton live={live} />}
          <button className="b pri" onClick={() => go("join")}>Join the Moon Squad</button>
          <button className="b sec" onClick={() => go("squad")}>Look around</button>
        </div>
      </main>
      <div id="say" ref={bubble} role="status" aria-live="polite"><b /></div>

      <aside id="sheet" ref={sheet} aria-labelledby="ttl" inert={view === "home"}>
        <div id="grab" ref={grab}>
          <button className="bar" aria-label="Expand or shrink this card" onClick={() => engine.current?.toggle()} />
          <h2 id="ttl">{TITLES[view]}</h2>
          <button id="x" aria-label="Close" onClick={() => go("home")}><span><Icon d="M5 5l14 14M19 5L5 19" /></span></button>
        </div>
        <div id="body" ref={body}>
          {view === "join" && <Join invite={DISCORD_INVITE} />}
          {view === "squad" && <Squad pulse={pulse} me={me} go={go} demo={() => setDemo(true)} />}
          {view === "tyrone" && <Tyrone say={say} shrink={() => engine.current?.expand(false)} />}
          {view === "stories" && <Stories />}
          {view === "you" && <You me={me} setMe={setMe} refresh={refresh} say={say} go={go} />}
        </div>
      </aside>
      <div id="fade" />
      <nav id="tabs" aria-label="Main">
        <i style={{ transform: `translateX(${tab * 100}%)` }} />
        {TABS.map((t, i) => (
          <button key={t.id} onClick={() => go(t.id)} aria-current={i === tab ? "page" : undefined}>{t.icon}{t.name}</button>
        ))}
      </nav>
    </>
  );
}

function LiveButton({ live }: { live: NonNullable<Pulse["live"]> }) {
  return (
    <a className="b on-air" href={`${TIKTOK}/live`} target="_blank" rel="noopener noreferrer"><i />Brent is LIVE<small>{num(live.viewers)} watching</small></a>
  );
}
