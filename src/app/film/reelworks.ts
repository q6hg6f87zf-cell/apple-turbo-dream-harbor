import { useSyncExternalStore } from "react";
import { MOST_MENDS, seedOf, type Film, type FilmOrder, type FilmQuota, type FilmWhy } from "../../lib/home/films";
import { rest } from "../rest";
import { filmNow, getFilm, getFilms, mendFilm, writeFilm } from "../api";

/**
 * Tyrone's videos on their way. First he writes one, then this phone films it. Both halves live out here, not on the
 * card, so closing the chat or scrolling off doesn't lose anything.
 */
export type ReelWork = FilmOrder & { key: string; at: number; state: "writing" | "done" | "failed"; /** Lines of it so far. */ lines: number; film?: string; why?: FilmWhy | "limit" | "tries" | "everyone"; thread?: string | null; /** For Brent: what really happened. */ said?: string };
export type Take = {
  state: "queued" | "filming" | "mending" | "done" | "old" | "stopped" | "broke" | "gone";
  /** How much is filmed, 0 to 1. */ k: number;
  /** What it looks like as it's made. The card puts this on the page. */ view: HTMLCanvasElement | null;
  url: string; blob: Blob | null; w: number; h: number; hd: boolean; /** This phone couldn't put the music in. */ mute: boolean; poster: string;
  /** Busy making another copy of one that's already here. */ again: "" | "hd" | "small"; /** What the browser said when it stopped. */ why?: string;
};
const works = new Map<string, ReelWork>();
const films = new Map<string, Film>();
const takes = new Map<string, Take>();
let left: FilmQuota | null = null;
let on = true;
let turn = 0;
const ears = new Set<() => void>();
const tell = () => { turn += 1; ears.forEach((f) => f()); };
const hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
const put = (key: string, w: Partial<ReelWork>) => { const was = works.get(key); if (was) { works.set(key, { ...was, ...w }); tell(); } };
const mark = (id: string, t: Partial<Take>) => { takes.set(id, { ...(takes.get(id) ?? BLANK), ...t }); tell(); };
const BLANK: Take = { state: "queued", k: 0, view: null, url: "", blob: null, w: 0, h: 0, hd: false, mute: false, poster: "", again: "" };
export const useReels = () => { useSyncExternalStore(hear, () => turn, () => 0); return { works, films, takes, quota: left, on, busy: [...works.values()].some((w) => w.state === "writing"), paused: Boolean(left?.paused) }; };
export const reelsIn = (thread: string) => [...works.values()].filter((w) => w.thread === thread && w.state === "writing");
export const anyLeft = (q: FilmQuota | null) => !q || q.free || q.left > 0;

const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const wrote = (key: string, f: Film, thread?: string | null) => { films.set(f.id, f); put(key, { state: "done", film: f.id, ...(thread !== undefined && { thread }) }); void roll(f.id); };
/** The line dropped, or the page was closed. He carries on writing regardless, so ask how it went. */
async function follow(key: string) {
  let missing = 0;
  for (let i = 0; i < 220 && works.get(key)?.state === "writing"; i += 1) {
    const r = await filmNow(key);
    if (r?.quota) left = r.quota;
    if (r?.one?.film) return wrote(key, r.one.film, r.one.thread);
    if (r?.one?.state === "failed") return put(key, { state: "failed", why: r.one.why || "lost" });
    if (r && !r.one && (missing += 1) > 1) return put(key, { state: "failed", why: "lost" });
    await nap(3000);
  }
  put(key, { state: "failed", why: "lost" });
}
export async function refreshReels(): Promise<ReelWork[]> {
  const r = await getFilms();
  if (!r) return [];
  [left, on] = [r.quota, r.on];
  const fresh: ReelWork[] = [];
  for (const m of r.making) if (!works.has(m.key)) { const w: ReelWork = { ...m, at: Date.parse(m.at), state: "writing", lines: 0 }; works.set(m.key, w); fresh.push(w); void follow(m.key); }
  tell();
  return fresh;
}
/** One press, one video. Nothing happens if he's already at the desk. */
export function startReel({ shape, secs, brief, was }: FilmOrder, thread: string | null, onThread: (t: string) => void): ReelWork | null {
  if ([...works.values()].some((w) => w.state === "writing")) return null;
  const a: FilmOrder = { shape, secs, brief, was };
  const w: ReelWork = { ...a, key: crypto.randomUUID(), at: Date.now(), state: "writing", lines: 0, thread };
  works.set(w.key, w);
  tell();
  void (async () => {
    const r = await writeFilm({ ...a, key: w.key, thread }, (m) => { if (m.thread) { put(w.key, { thread: m.thread }); onThread(m.thread); } if (m.lines) put(w.key, { lines: m.lines }); });
    if (r.quota) left = r.quota;
    if (r.film) return wrote(w.key, r.film);
    if (r.error === "dropped") return follow(w.key);
    if (r.error) void refreshReels();
    put(w.key, { state: "failed", said: r.said, why: r.why ?? (r.error === "slow down" ? "tries" : (["limit", "everyone", "paused", "asleep", "gone"] as const).find((x) => x === r.error) ?? "lost") });
  })();
  return w;
}
/** The code for one from before. Null if it isn't there any more. */
export async function findReel(id: string): Promise<Film | null> {
  const had = films.get(id);
  if (had) return had;
  const f = await getFilm(id);
  if (f) { films.set(id, f); tell(); }
  return f ?? null;
}

// ---- the camera, one film at a time ----
let line: Promise<unknown> = Promise.resolve();
const inLine = <T>(job: () => Promise<T>): Promise<T> => { const r = line.then(job, job); line = r.catch(() => undefined); return r; };
const camera = () => import("./camera");
/** Keeps the screen on while it's filming, if the phone allows it. */
const awake = async () => { rest.on += 1; const done = await lamp(); return { release: async () => { rest.on = Math.max(0, rest.on - 1); await done?.release().catch(() => undefined); } }; };
const lamp = async () => { try { return await (navigator as { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen"); } catch { return undefined; } };
/** One that was filmed on this phone before, if it's still here. */
export async function onShelf(id: string): Promise<boolean> {
  if (takes.get(id)?.url) return true;
  const f = await findReel(id);
  if (!f) { mark(id, { state: "gone" }); return false; }
  const c = await camera();
  const b = await c.keptReel(id);
  if (!b || takes.get(id)?.url) return Boolean(b);
  const [w, h] = c.SIZES[f.shape];
  mark(id, { state: "done", k: 1, blob: b, url: URL.createObjectURL(b), w, h });
  return true;
}
/** Films it. If the code falls over, Tyrone hears what happened and has another go, twice at most. */
export async function roll(id: string): Promise<void> {
  const was = takes.get(id);
  if (was && ["queued", "filming", "mending"].includes(was.state)) return;
  mark(id, { state: "queued", k: 0, why: "" });
  await inLine(async () => {
    if (await onShelf(id)) return;
    let f = await findReel(id);
    if (!f) return mark(id, { state: "gone" });
    const { shoot, Broke, Stuck, keepReel } = await camera();
    const lock = await awake();
    for (let go = 0; ; go += 1) {
      const view = document.createElement("canvas");
      let poster = "";
      mark(id, { state: "filming", k: 0, view });
      try {
        let shown = 0;
        const r = await shoot({ code: f.code, shape: f.shape, secs: f.secs, seed: seedOf(f.id) }, { watch: view, far: (k) => { if (!poster && k > 0.62) try { poster = view.toDataURL("image/jpeg", 0.8); } catch { /* No still, then. */ } if (k - shown >= 0.02 || k >= 1) { shown = k; mark(id, { k }); } } });
        mark(id, { state: "done", k: 1, view: null, blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, mute: r.mute, poster });
        void keepReel(id, r.blob);
        break;
      } catch (e) {
        if (e instanceof Stuck) { mark(id, { state: e.why, view: null, why: e.said }); break; }
        const said = e instanceof Broke ? `${e.said}${e.line ? ` (line ${e.line})` : ""}${e.at >= 0 ? ` at frame ${e.at}` : ""}` : "";
        if (!said) { console.error("[film]", e); mark(id, { state: "stopped", view: null, why: String(e).slice(0, 160) }); break; }
        if (go >= MOST_MENDS) { mark(id, { state: "broke", view: null }); break; }
        mark(id, { state: "mending", view: null });
        const better = await mendFilm(id, said);
        if (!better) { mark(id, { state: "broke", view: null }); break; }
        films.set(id, better);
        f = better;
      }
    }
    await lock.release();
  });
}
/** Another copy of one that's here: sharper to keep, or small enough to send. */
export async function copyOf(id: string, how: "hd" | "small", most?: number): Promise<{ blob: Blob; w: number; h: number } | null> {
  const [f, t] = [films.get(id) ?? (await findReel(id)), takes.get(id)];
  if (!f || !t || t.again) return null;
  if (how === "small" && most && t.blob && t.blob.size <= most) return { blob: t.blob, w: t.w, h: t.h };
  mark(id, { again: how, k: 0 });
  return inLine(async () => {
    const lock = await awake();
    try {
      let shown = 0;
      const r = await (await camera()).shoot({ code: f.code, shape: f.shape, secs: f.secs, seed: seedOf(f.id) }, { hd: how === "hd", most, far: (k) => { if (k - shown >= 0.02 || k >= 1) { shown = k; mark(id, { k }); } } });
      if (how === "hd") { const old = takes.get(id)!.url; mark(id, { blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, hd: true, mute: r.mute }); if (old) setTimeout(() => URL.revokeObjectURL(old), 4000); }
      return { blob: r.blob, w: r.w, h: r.h };
    } catch (e) { console.error("[film]", e); return null; } finally { mark(id, { again: "", k: 1 }); await lock.release(); }
  });
}
