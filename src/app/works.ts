import { useSyncExternalStore } from "react";
import type { Order, Quota, Why } from "../lib/home/images";
import { getPictures, makePicture, pictureNow } from "./api";

/**
 * Pictures on their way. They live outside the chat, so closing it, or opening another app while one develops, doesn't lose it.
 */
export type Work = Order & { key: string; at: number; state: "making" | "done" | "failed"; why?: Why | "limit" | "tries" | "everyone"; photo?: string; thread?: string | null };
const all = new Map<string, Work>();
let left: Quota | null = null;
let on = true;
let turn = 0;
const ears = new Set<() => void>();
const tell = () => { turn += 1; ears.forEach((f) => f()); };
const hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
const put = (key: string, w: Partial<Work>) => { const was = all.get(key); if (was) { all.set(key, { ...was, ...w }); tell(); } };
/** Any change to any of them. */
export const useWorks = () => { useSyncExternalStore(hear, () => turn, () => 0); return { all, quota: left, on, busy: [...all.values()].some((w) => w.state === "making"), paused: Boolean(left?.paused) }; };
export const workIn = (thread: string) => [...all.values()].filter((w) => w.thread === thread && w.state === "making");

const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** The line dropped, or the page was closed. The server carries on regardless, so ask it how it went instead of guessing. */
async function follow(key: string) {
  let missing = 0;
  for (let i = 0; i < 200 && all.get(key)?.state === "making"; i += 1) {
    const r = await pictureNow(key);
    if (r?.quota) left = r.quota;
    if (r?.one?.state === "done" && r.one.photo) return put(key, { state: "done", photo: r.one.photo, thread: r.one.thread });
    if (r?.one?.state === "failed") return put(key, { state: "failed", why: r.one.why || "lost" });
    if (r && !r.one && (missing += 1) > 1) return put(key, { state: "failed", why: "lost" }); // It never got there.
    await nap(3000);
  }
  put(key, { state: "failed", why: "lost" });
}
/** What's left today, and anything still developing from before. */
export async function refresh(): Promise<Work[]> {
  const r = await getPictures();
  if (!r) return [];
  [left, on] = [r.quota, r.on];
  const fresh: Work[] = [];
  for (const m of r.making) if (!all.has(m.key)) { const w: Work = { ...m, at: Date.parse(m.at), state: "making" }; all.set(m.key, w); fresh.push(w); void follow(m.key); }
  tell();
  return fresh;
}
/** One press, one picture. Nothing happens if there's one on the go already. */
export function start({ prompt, size, ratio, kind, refs, style }: Order, thread: string | null, onThread: (t: string) => void): Work | null {
  if ([...all.values()].some((w) => w.state === "making")) return null;
  const a: Order = { prompt, size, ratio, kind, refs, style };
  const w: Work = { ...a, key: crypto.randomUUID(), at: Date.now(), state: "making", thread };
  all.set(w.key, w);
  tell();
  void (async () => {
    const r = await makePicture({ ...a, key: w.key, thread }, (t) => { put(w.key, { thread: t }); onThread(t); });
    if (r.quota) left = r.quota;
    if (r.photo) return put(w.key, { state: "done", photo: r.photo });
    if (r.error === "dropped") return follow(w.key);
    if (r.error === "limit" || r.error === "slow down" || r.error === "everyone" || r.error === "paused") { void refresh(); return put(w.key, { state: "failed", why: r.error === "slow down" ? "tries" : r.error }); }
    put(w.key, { state: "failed", why: r.why ?? (r.error === "asleep" || r.error === "prompt" || r.error === "gone" ? r.error : "lost") });
  })();
  return w;
}
