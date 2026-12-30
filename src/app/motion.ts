import { useSyncExternalStore } from "react";
import { feeler, pullOf, type Felt, type Pull } from "../lib/home/tilt";

/**
 * Listening to how the phone's being held, so Georgie can feel it. It's only ever listened to while he's out on the Home Screen,
 * it never leaves the phone, and nothing's kept but whether they said yes. An iPhone has to be asked, in a tap, once every time
 * the app's been shut; everything else just says.
 */
type Asks = { requestPermission?: () => Promise<"granted" | "denied"> };
const asks = (): Asks[] => (typeof window === "undefined" ? [] : [window.DeviceOrientationEvent, window.DeviceMotionEvent].filter(Boolean) as unknown as Asks[]);
/** `none`: this one can't tell. `ask`: it can, once they've said so. `on`: he can feel it. `off`: they'd rather he didn't. */
export type Sense = "none" | "ask" | "on" | "off";
const KEY = "georgie-feels";
const kept = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
let allowed = false;
let state: Sense = "none";
const ears = new Set<() => void>();
const set = (to: Sense) => { if (to !== state) { state = to; ears.forEach((f) => f()); } };
const work = () => {
  const list = asks();
  if (!list.length || !matchMedia("(pointer:coarse)").matches || !isSecureContext) return set("none");
  if (kept() === "0") return set("off");
  set(allowed || !list.some((a) => a.requestPermission) ? "on" : "ask");
};
/** They've said yes before, so tapping him is asking enough. */
export const keen = () => kept() === "1";
export const sense = () => state;
export const useSense = (): Sense => useSyncExternalStore((f) => { ears.add(f); if (ears.size === 1 || state === "none") work(); return () => ears.delete(f); }, () => state, () => "none");
/** Has to be called from inside a tap. True once he can feel it. */
export async function letHimFeel(): Promise<boolean> {
  try {
    const got = await Promise.all(asks().map((a) => a.requestPermission?.() ?? "granted"));
    allowed = got.length > 0 && got.every((g) => g === "granted");
  } catch { return false; /* Not a tap it'll count. They can always try again. */ }
  try { localStorage.setItem(KEY, allowed ? "1" : "0"); } catch { /* Just for now, then. */ }
  work();
  return allowed;
}
/** Some never needed asking, and an iPhone that said yes a minute ago remembers. Outside a tap this can't put a question up, only find out. */
async function quietly() {
  if (state !== "ask") return;
  try { const got = await Promise.all(asks().map((a) => a.requestPermission?.() ?? "granted")); allowed = got.length > 0 && got.every((g) => g === "granted"); } catch { return; }
  work();
}
export function stopFeeling() { try { localStorage.setItem(KEY, "0"); } catch { /* Just for now, then. */ } set("off"); }

export type Feeling = { /** What he feels, now. Call it once a frame. */ read(dt: number): Felt; /** The last hard jolt, right and down on the page, a push on whatever's in there. */ jolt(): Pull; stop(): void };
/** Starts listening. If they've never been asked he just doesn't feel anything. */
export function feelIt(): Feeling {
  work();
  void quietly();
  const f = feeler();
  const off = new AbortController();
  const sig = { signal: off.signal };
  let pull: Pull | null = null;
  let hard = 0;
  let push: Pull = { x: 0, y: 0 };
  let heard = 0;
  let base = 0;
  const turned = () => screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
  /** An iPhone counts a push the other way round from everybody else. */
  const flip = CSS.supports("-webkit-touch-callout", "none") ? 1 : -1;
  addEventListener("deviceorientation", (e) => {
    if (e.beta === null || e.gamma === null) return;
    heard = performance.now();
    // It's telling us, so there's nothing to ask.
    if (state === "ask") { allowed = true; work(); }
    const p = pullOf(e.beta, e.gamma, turned());
    // A phone's own reckoning is smooth enough already. This only takes the fizz off.
    pull = pull ? { x: pull.x + (p.x - pull.x) * 0.6, y: pull.y + (p.y - pull.y) * 0.6 } : p;
  }, sig);
  addEventListener("devicemotion", (e) => {
    const a = e.acceleration;
    let [x, y] = [a?.x ?? 0, a?.y ?? 0];
    let n = Math.hypot(x, y, a?.z ?? 0);
    if (a?.x == null) { const g = e.accelerationIncludingGravity; if (g?.x == null) return; n = Math.abs(Math.hypot(g.x, g.y ?? 0, g.z ?? 0) - (base += (Math.hypot(g.x, g.y ?? 0, g.z ?? 0) - base) * 0.05)); x = g.x; y = g.y ?? 0; }
    if (n > hard) { hard = n; const t = (turned() * Math.PI) / 180, [px, py] = [x * flip, -y * flip]; push = { x: px * Math.cos(t) + py * Math.sin(t), y: -px * Math.sin(t) + py * Math.cos(t) }; }
  }, sig);
  return {
    read(dt) {
      // Nothing for a while: it's stopped telling us, so he stands up straight and doesn't guess.
      if (pull && performance.now() - heard > 3000) pull = null;
      const on = state === "on";
      const r = f.step(on ? pull : null, on ? hard : 0, dt);
      hard = 0;
      return r;
    },
    jolt: () => push,
    stop: () => off.abort(),
  };
}
