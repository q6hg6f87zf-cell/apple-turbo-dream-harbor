import { useSyncExternalStore } from "react";
import { MOST_MENDS, seedOf, type Slate, type Film, type FilmOrder, type FilmQuota, type FilmWhy } from "../../lib/home/films";
import { rest } from "../rest";
import { filmNow, filmStep, getFilm, getFilms, type Stepped } from "../api";

/**
 * Tyrone's videos on their way. He plans one, writes it a scene at a time, looks at stills of it that this phone takes for
 * him, and then this phone films it. The page asks for each step, because no single answer may take longer than five
 * minutes, but every step is kept where it's written: close the chat, come back tomorrow, and it carries on from there.
 */
export type ReelWork = FilmOrder & { key: string; at: number; state: "writing" | "done" | "failed"; /** Lines of it so far. */ lines: number; /** The plan, once he has one, and which scenes are written. */ board: Slate | null; film?: string; why?: FilmWhy | "limit" | "long" | "tries" | "everyone"; thread?: string | null; /** For Brent: what really happened. */ said?: string };
export type Take = {
  state: "queued" | "checking" | "filming" | "mending" | "done" | "old" | "stopped" | "broke" | "gone";
  /** How much is filmed, 0 to 1. */ k: number; /** The scene he's checking, from 1. */ scene?: number;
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
let mine: object | undefined;
/** How their own Georgie's dressed, for films he turns up in. */
export const dressReels = (mini: object) => { mine = mini; };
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
const fail = (key: string, r: { why?: ReelWork["why"]; said?: string } = {}) => put(key, { state: "failed", why: r.why || "lost", said: r.said });
const writing = (key: string) => works.get(key)?.state === "writing";
/** Takes in whatever a step came back with. True if that's the end of the writing, one way or the other. */
function heard(key: string, r: Stepped): boolean {
  if (r.quota) left = r.quota;
  if (r.film) { if (writing(key)) wrote(key, r.film); return true; }
  if (r.why) { if (writing(key)) fail(key, r); return true; }
  // Scenes come in side by side, so an older answer never unticks a newer one.
  if (r.board) { const was = works.get(key)?.board; put(key, { board: { ...r.board, scenes: r.board.scenes.map((x, i) => ({ ...x, done: x.done || Boolean(was?.scenes[i]?.done) })), music: was?.music === "done" ? "done" : r.board.music }, lines: 0 }); }
  return !writing(key);
}
/** The line dropped. The step carries on regardless, so ask how it's going until it isn't. */
async function wait(key: string, over: (busy: number[]) => boolean): Promise<void> {
  for (let i = 0, quiet = 0; i < 130 && writing(key); i += 1) {
    await nap(i < 3 ? 2000 : 4000);
    const r = await filmNow(key);
    if (!r) { if ((quiet += 1) > 40) return; continue; }
    left = r.quota;
    if (!r.one) return fail(key);
    if (r.one.state === "failed") return fail(key, { why: r.one.why || "lost" });
    if (r.one.film) { put(key, { thread: r.one.thread }); wrote(key, r.one.film); return; }
    if (r.one.board) heard(key, { board: r.one.board });
    if (over(r.one.busy)) return;
  }
}
async function scene(key: string, n: number): Promise<void> {
  for (let go = 0; go < 9 && writing(key) && !works.get(key)?.board?.scenes[n]?.done; go += 1) {
    const r = await filmStep({ do: "scene", key, n }, (m) => { if (m.lines) put(key, { lines: Math.max(works.get(key)?.lines ?? 0, m.lines) }); });
    if (heard(key, r)) return;
    if (r.error === "dropped" || r.busy) await wait(key, (busy) => !busy.includes(n));
    else if (r.error) return fail(key);
    else if (r.again) await nap(r.slow ? 12_000 : 800);
  }
}
/** Everything after the plan. The first scene sets the look, the rest are written three at a time, then the music. */
async function drive(key: string): Promise<void> {
  if (!works.get(key)?.board) await wait(key, () => Boolean(works.get(key)?.board));
  for (let round = 0; round < 6 && writing(key); round += 1) {
    const b = works.get(key)?.board;
    if (!b) return fail(key);
    if (b.scenes[0] && !b.scenes[0].done) { await scene(key, 0); continue; }
    const todo = b.scenes.map((x, i) => (x.done ? -1 : i)).filter((i) => i >= 0);
    if (todo.length) { await Promise.all([0, 1, 2].map(async () => { for (let n = todo.shift(); n !== undefined && writing(key); n = todo.shift()) await scene(key, n); })); continue; }
    const r = await filmStep({ do: "score", key });
    if (heard(key, r)) return;
    if (r.error) await wait(key, () => works.get(key)?.board?.music !== "wanted");
  }
  if (writing(key)) fail(key);
}
export async function refreshReels(): Promise<ReelWork[]> {
  const r = await getFilms();
  if (!r) return [];
  [left, on] = [r.quota, r.on];
  const fresh: ReelWork[] = [];
  for (const m of r.making) if (!works.has(m.key)) { const w: ReelWork = { ...m, at: Date.parse(m.at), state: "writing", lines: 0 }; works.set(m.key, w); fresh.push(w); void drive(m.key); }
  tell();
  return fresh;
}
/** One press, one video. Nothing happens if he's already at the desk. */
export function startReel({ shape, secs, brief, was }: FilmOrder, thread: string | null, onThread: (t: string) => void): ReelWork | null {
  if ([...works.values()].some((w) => w.state === "writing")) return null;
  const a: FilmOrder = { shape, secs, brief, was };
  const w: ReelWork = { ...a, key: crypto.randomUUID(), at: Date.now(), state: "writing", lines: 0, board: null, thread };
  works.set(w.key, w);
  tell();
  void (async () => {
    const r = await filmStep({ do: "make", ...a, key: w.key, thread }, (m) => { if (m.thread) { put(w.key, { thread: m.thread }); onThread(m.thread); } });
    if (r.error && r.error !== "dropped") {
      if (r.quota) left = r.quota;
      void refreshReels();
      return fail(w.key, { why: r.error === "slow down" ? "tries" : (["limit", "long", "everyone", "paused", "asleep", "gone"] as const).find((x) => x === r.error) ?? "lost" });
    }
    if (!heard(w.key, r)) await drive(w.key);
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
const script = (f: Film) => ({ parts: f.scenes.map((x) => ({ code: x.code, secs: x.secs })), score: f.score, shape: f.shape, seed: seedOf(f.id), mine });
/** Answers come back side by side, so only the scene each one's about is taken from it. */
const patch = (id: string, n: number, next: Film) => { const was = films.get(id); films.set(id, was && n >= 0 ? { ...was, scenes: was.scenes.map((x, i) => (i === n ? next.scenes[n] ?? x : x)) } : next); };
const mend = async (id: string, n: number, said: string) => { const r = await filmStep({ do: "mend", id, n, broke: said }); if (!r.film) return false; patch(id, n, r.film); return true; };
/** This phone takes stills of every scene, and he goes over them before anybody sees the film. */
async function check(id: string): Promise<void> {
  const { peek, Broke } = await camera();
  const fine = new Set<number>();
  for (let round = 0; round < 2; round += 1) {
    const f = films.get(id);
    const todo = (f?.scenes ?? []).map((x, i) => (x.looks > 0 && !fine.has(i) ? i : -1)).filter((i) => i >= 0);
    if (!f || !todo.length) return;
    const looks: Promise<void>[] = [];
    for (const [i, n] of todo.entries()) {
      mark(id, { state: "checking", scene: n + 1, k: i / todo.length });
      for (let go = 0; go <= MOST_MENDS; go += 1) try {
        const s = await peek(script(films.get(id)!), n, (k) => { if (Math.round(k * 20) % 4 === 0) mark(id, { k: (i + k) / todo.length }); });
        looks.push(filmStep({ do: "look", id, n, ...s }).then((r) => { if (r.film && r.better) patch(id, n, r.film); else fine.add(n); }));
        break;
      } catch (e) {
        // Filming it will say what's wrong, if this phone can't take stills.
        if (!(e instanceof Broke)) return;
        if (go === MOST_MENDS || !(await mend(id, n, saidOf(e)))) return;
      }
    }
    mark(id, { k: 1 });
    await Promise.all(looks);
  }
}
const saidOf = (e: { said: string; line: number; at: number }) => `${e.said}${e.line ? ` (line ${e.line})` : ""}${e.at >= 0 ? ` at frame ${e.at}` : ""}`;
/** Films it. If a scene falls over, Tyrone hears what happened and has another go, twice at most. */
export async function roll(id: string): Promise<void> {
  const was = takes.get(id);
  if (was && ["queued", "checking", "filming", "mending"].includes(was.state)) return;
  mark(id, { state: "queued", k: 0, why: "" });
  await inLine(async () => {
    if (await onShelf(id)) return;
    if (!(await findReel(id))) return mark(id, { state: "gone" });
    const { canFilm, shoot, Broke, Stuck, keepReel } = await camera();
    if (!canFilm()) return mark(id, { state: "old", view: null, why: "no video encoder" });
    const lock = await awake();
    try {
      await check(id).catch((e) => console.error("[film] stills", e));
      for (;;) {
        const f = films.get(id)!;
        const view = document.createElement("canvas");
        let poster = "";
        mark(id, { state: "filming", k: 0, view });
        try {
          let shown = 0;
          const r = await shoot(script(f), { watch: view, far: (k) => { if (!poster && k > 0.62) try { poster = view.toDataURL("image/jpeg", 0.8); } catch { /* No still, then. */ } if (k - shown >= 0.01 || k >= 1) { shown = k; mark(id, { k }); } } });
          mark(id, { state: "done", k: 1, view: null, blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, mute: r.mute, poster });
          void keepReel(id, r.blob);
          break;
        } catch (e) {
          if (e instanceof Stuck) { mark(id, { state: e.why, view: null, why: e.said }); break; }
          if (!(e instanceof Broke)) { console.error("[film]", e); mark(id, { state: "stopped", view: null, why: String(e).slice(0, 160) }); break; }
          // Every scene has a set number of goes at being fixed, counted where it's kept, so this always ends.
          mark(id, { state: "mending", view: null });
          if (!(await mend(id, e.scene, saidOf(e)))) { mark(id, { state: "broke", view: null, why: saidOf(e) }); break; }
        }
      }
    } finally { await lock.release(); }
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
      const r = await (await camera()).shoot(script(f), { hd: how === "hd", most, ...(how === "small" && f.secs > 60 && { first: 30 }), far: (k) => { if (k - shown >= 0.02 || k >= 1) { shown = k; mark(id, { k }); } } });
      if (how === "hd") { const old = takes.get(id)!.url; mark(id, { blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, hd: true, mute: r.mute }); if (old) setTimeout(() => URL.revokeObjectURL(old), 4000); }
      return { blob: r.blob, w: r.w, h: r.h };
    } catch (e) { console.error("[film]", e); return null; } finally { mark(id, { again: "", k: 1 }); await lock.release(); }
  });
}
