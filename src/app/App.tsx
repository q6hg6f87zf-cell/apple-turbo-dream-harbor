import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Home } from "../lib/home/shape";
import { listenForTrouble, loadHome } from "./api";
import { Wordmark } from "./bits";
import { Gate } from "./Gate";
import { guess, useLanguage } from "./lang";
import { MoonApp } from "./MoonApp";
import { healChunks } from "./now";

/** Nobody sees the moon until Tyrone knows them: first the woods, then the site. */
export function App() {
  const [home, setHome] = useState<Home | null>(null);
  const [stuck, setStuck] = useState(false);
  const [fresh, setFresh] = useState(false);
  const refresh = useCallback(async () => {
    const h = await loadHome();
    if (h) setHome(h);
    setStuck(!h);
  }, []);
  useEffect(() => {
    // Just through the gate? Then he greets them by name for the first time.
    try { if (sessionStorage.getItem("just-in")) { sessionStorage.removeItem("just-in"); setFresh(true); } } catch { /* He says welcome back instead. */ }
    void refresh();
  }, [refresh]);
  useEffect(unshift, []);
  useEffect(keys, []);
  useEffect(playing, []);
  useEffect(healChunks, []);
  useEffect(listenForTrouble, []);
  if (!home)
    return (
      <div className="splash">
        <h1><Wordmark /></h1>
        {stuck ? <><p>The gate's stuck, partner. Give it a second.</p><button className="b pri" onClick={() => void refresh()}>Try again</button></> : <p role="status">Lighting the lanterns</p>}
      </div>
    );
  if (home.state === "in") return <MoonApp home={home} refresh={refresh} fresh={fresh} />;
  return <Hello><Gate home={home} onIn={async (first) => {
    // A clean page for the home screen. An iPhone can leave this one shifted after its keyboard closes, and then taps miss.
    try { if (first) sessionStorage.setItem("just-in", "1"); } catch { /* As above. */ }
    location.reload();
    await new Promise(() => undefined);
  }} /></Hello>;
}
/** The gate speaks whatever their phone does. */
function Hello({ children }: { children: ReactNode }) {
  useLanguage(guess());
  return children;
}
/** Whether somebody's getting about with a keyboard. The outline round whatever's picked is for them; on a phone it's just a green box round the X. */
function keys() {
  const el = document.documentElement, off = new AbortController();
  addEventListener("keydown", (e) => { if (e.key === "Tab" || e.key?.startsWith("Arrow")) el.dataset.keys = ""; }, { capture: true, signal: off.signal });
  addEventListener("pointerdown", () => { delete el.dataset.keys; }, { capture: true, passive: true, signal: off.signal });
  return () => off.abort();
}
/**
 * Holding a finger down on something you play with is playing with it. Left alone, an iPhone takes a long press on a picture for wanting to
 * copy the words nearest to it, and turns half the screen blue. `pointerdown` can't stop that there; only this can.
 */
function playing() {
  const off = new AbortController();
  const ours = (e: Event) => e.target instanceof HTMLCanvasElement && getComputedStyle(e.target).touchAction === "none";
  document.addEventListener("touchstart", (e) => { if (e.cancelable && ours(e)) e.preventDefault(); }, { passive: false, signal: off.signal });
  document.addEventListener("contextmenu", (e) => { if (ours(e)) e.preventDefault(); }, { signal: off.signal });
  return () => off.abort();
}
/** When the keyboard goes away, put the page back where it was. iPhones don't always. */
function unshift() {
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");
  const back = () => setTimeout(() => { if (!typing()) scrollTo(0, 0); }, 80);
  document.addEventListener("focusout", back);
  return () => document.removeEventListener("focusout", back);
}
