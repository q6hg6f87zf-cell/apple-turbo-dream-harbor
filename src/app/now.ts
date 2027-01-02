import { useEffect, useState } from "react";
import type { Now } from "../lib/home/town.server";
import { getNow, isPractice } from "./api";

/** The page's heartbeat: what's on, what's new, and whether a newer version of the site is up. */
export function useNow(front: boolean) {
  const [now, setNow] = useState<Now | null>(null);
  const [stale, setStale] = useState(false);
  useEffect(() => {
    let stop = false;
    let first = "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const n = await getNow();
      if (stop) return;
      if (n) {
        setNow(n);
        if (n.v && !first) first = n.v;
        // Only ever forwards, and at most once every ten minutes, so two versions can't bat somebody back and forth.
        if (n.v && n.v !== first && calmly()) setStale(true);
      }
      timer = setTimeout(load, isPractice() ? 60_000 : 30_000);
    };
    const wake = () => { if (!document.hidden) void load(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, []);
  return { now, stale: stale && front };
}
function calmly() {
  try {
    const last = Number(sessionStorage.getItem("renewed") ?? 0);
    if (Date.now() - last < 600_000) return false;
    sessionStorage.setItem("renewed", String(Date.now()));
    return true;
  } catch {
    return false;
  }
}
/** An old page asking for a piece that a new version replaced: fetch the new page instead of breaking. */
export function healChunks() {
  const again = (e: Event) => {
    // A piece that came but couldn't run, like the 3D on a device that can't draw it, would fail the same on a new page.
    const why = (e as Event & { payload?: { message?: string } }).payload?.message;
    if (why && !/fetch|import|load/i.test(why)) return;
    try {
      const last = Number(sessionStorage.getItem("healed") ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem("healed", String(Date.now()));
    } catch {
      return;
    }
    e.preventDefault();
    location.reload();
  };
  addEventListener("vite:preloadError", again);
  return () => removeEventListener("vite:preloadError", again);
}
/** Half-written words, kept on this device so a reload never eats them. */
export const draft = {
  get(k: string) { try { return localStorage.getItem(`draft-${k}`) ?? ""; } catch { return ""; } },
  set(k: string, v: string) { try { if (v) localStorage.setItem(`draft-${k}`, v); else localStorage.removeItem(`draft-${k}`); } catch { /* It just won't be remembered. */ } },
};
