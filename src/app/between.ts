import { useEffect, useSyncExternalStore } from "react";
import { ASKS, clock, type Beat, type Deed, type Sent2, type Who } from "../lib/home/dash";
import type { Loose } from "./roaming";
import { getBeat, isPractice, leavingHome, runDo } from "./api";

/**
 * Where everybody's Georgie is, kept up to date. It asks more often the more there is going on: hardly ever when there's nobody
 * else about, and every couple of seconds while somebody's is out. Nothing's shown the moment it's heard. The server says when,
 * and every phone goes by the same clock, so it happens on all of them together.
 */
/** How Georgie on the Home Screen and the rest of the squad's phones fit together. */
export type Yard = { /** Whether there's anybody to send him to. */ open: boolean; edge(side: -1 | 1): boolean; left(side: -1 | 1, high: number): void; /** Here he is, or he isn't any more. */ him(l: Loose | null): void };
const time = clock();
/** The server's time, now. */
export const serverNow = () => time.now();
/** How long till something, in milliseconds. */
export const until = (t: number) => t - time.now();
/** The server's time, turned into this phone's. */
export const here = (t: number) => time.here(t);
let beat: Beat | null = null;
let home = false;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let asking = false;
const ears = new Set<() => void>();
/** When they last put a finger on it. Picking it back up asks straight away. */
let touched = Date.now();
const feel = () => { const was = touched; touched = Date.now(); if (touched - was > ASKS.idle) void ask(); };
const wait = () => {
  const b = beat;
  if (!b) return ASKS.about;
  const at = Date.now() - touched > ASKS.idle ? ASKS.down : ASKS;
  let ms = b.about > 0 ? at.about : at.alone;
  if (b.guest || b.out?.how === "going" || b.out?.how === "there") ms = ASKS.busy;
  if (b.race) {
    ms = Math.min(ms, b.race.how === "done" ? ASKS.about : ASKS.race);
    // Be there for the start and the finish, whichever's next.
    for (const t of [b.race.starts, b.race.ends]) if (t && until(t) > -150) ms = Math.min(ms, Math.max(120, until(t) + 140));
  }
  // In an app there's nothing of his to see, unless there's a run on.
  return home || b.race ? ms : Math.max(ms, 25_000);
};
export async function ask() {
  clearTimeout(timer);
  if (asking || !users || document.hidden) return;
  asking = true;
  try {
    const sent = Date.now();
    const b = await getBeat(home);
    if (b) { time.heard(b.t, sent, Date.now()); beat = b; ears.forEach((f) => f()); }
  } finally {
    asking = false;
    if (users && !document.hidden) timer = setTimeout(() => void ask(), wait());
  }
}
const subscribe = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
export const useBeat = (): Beat | null => useSyncExternalStore(subscribe, () => beat, () => null);
/** Keeps it going while the page is open. `front` is whether they're looking at their home screen. */
export function useRuns(front: boolean) {
  useEffect(() => {
    users += 1;
    const wake = () => { if (document.hidden) { clearTimeout(timer); if (home) leavingHome(); } else void ask(); };
    const bye = () => { if (home) leavingHome(); };
    document.addEventListener("visibilitychange", wake);
    addEventListener("pagehide", bye);
    addEventListener("pointerdown", feel, { capture: true, passive: true });
    return () => { users -= 1; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); removeEventListener("pagehide", bye); removeEventListener("pointerdown", feel, { capture: true }); };
  }, []);
  useEffect(() => {
    if (home === front && beat) return;
    if (home && !front) leavingHome();
    home = front;
    void ask();
  }, [front]);
}
const after = async <T,>(p: Promise<T>): Promise<T> => { const r = await p; void ask(); return r; };
export const sendTo = (to: Who, side: -1 | 1, high: number) => after(runDo<Sent2>({ do: "send", to: to.u, side, high }));
export const passTo = (id: number, to: Who, side: -1 | 1, high: number) => after(runDo<Sent2>({ do: "on", id, to: to.u, side, high }));
export const callHome = (id: number) => after(runDo<{ ok: boolean }>({ do: "home", id }));
export const deed = (id: number, kind: Deed) => runDo<{ ok: boolean; dust?: number }>({ do: "deed", id, kind });
export const catchHim = (race: string) => runDo<{ ok: boolean }>({ do: "catch", race });
export const startRun = (secs: number, tell: boolean) => after(runDo<{ ok: boolean; error?: string }>({ do: "race", secs, tell }));
export const stopRun = () => after(runDo<{ ok: boolean }>({ do: "stop" }));
export const practising = () => isPractice();
