import { useEffect, useState } from "react";
import type { Board, Category, Period, Pulse } from "../lib/squad/contract";
import { getBoard, isPractice } from "./api";
import { pretend } from "./pretend";

const FAST = 6_000;
const SLOW = 45_000;

/** The public numbers. Checks often during a LIVE, rarely otherwise, and never in a hidden tab. */
export function usePulse(): Pulse | null {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  useEffect(() => {
    let stop = false;
    let live = false;
    /** Somebody just went to look for a LIVE. Check back quickly a few times. */
    let soon = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      clearTimeout(timer);
      if (!stop && !document.hidden) timer = setTimeout(load, live || soon > 0 || isPractice() ? FAST : SLOW);
    };
    const load = async () => {
      try {
        const r = await fetch("/api/squad/pulse");
        if (r.ok) {
          const p = (await r.json()) as Pulse;
          live = Boolean(p.live);
          soon = p.knock ? 4 : soon - 1;
          if (!stop) setPulse(isPractice() ? { ...p, drop: pretend.drop() } : p);
        }
      } catch {
        // Offline: keep showing the last numbers and try again.
      }
      next();
    };
    const wake = () => (document.hidden ? clearTimeout(timer) : void load());
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);
  return pulse;
}

export function useBoard(period: Period, category: Category, stamp: string | null) {
  const [state, setState] = useState<{ board: Board | null; ready: boolean; failed: boolean }>({ board: null, ready: false, failed: false });
  useEffect(() => {
    const ctrl = new AbortController();
    getBoard(period, category, ctrl.signal)
      .then((board) => { if (!ctrl.signal.aborted) setState({ board, ready: true, failed: false }); })
      .catch(() => {
        if (!ctrl.signal.aborted) setState((s) => ({ ...s, ready: true, failed: true }));
      });
    return () => ctrl.abort();
  }, [period, category, stamp]);
  return state;
}
