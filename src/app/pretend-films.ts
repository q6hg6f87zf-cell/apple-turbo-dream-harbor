import type { Stepped } from "./api";
import { FILMS_A_DAY, secsIn, type Slate, type Film, type FilmOrder, type FilmQuota } from "../lib/home/films";
import { dayIn, resetAfter, RESET_ZONE } from "../lib/home/images";
import type { Paper } from "../lib/home/papers";
import { practicePictures } from "./pretend-pictures";
import { SAMPLES } from "./sample-docs";
import { tr } from "./lang";

/**
 * Tyrone's videos and documents on a preview, where nobody's thinking. The writing's made up, but everything after it is
 * real: the phone films a real MP4 out of real code, and the documents save as real files. Say "fail" for one that gets
 * lost, "refuse" for one he won't make, and "broken" for one that falls over and has to be fixed.
 */
const KEY = "moon-practice-films";
const made = new Map<string, Film>();
const jobs = new Map<string, { board: Slate; a: FilmOrder; code(i: number): string }>();
const used = () => { const day = dayIn(RESET_ZONE, Date.now()); try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; n: number } | null; if (k?.day === day) return k; } catch { /* None yet. */ } return { day, n: 0 }; };
const count = (n: number) => { const u = used(); u.n += n; try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* It just won't count. */ } };
const quota = (): FilmQuota => ({ left: Math.max(0, FILMS_A_DAY - used().n), limit: FILMS_A_DAY, resetAt: new Date(resetAfter(RESET_ZONE, Date.now())).toISOString(), free: false, paused: practicePictures.room().quota.paused });
const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const practiceFilms = {
  room: () => ({ on: true, quota: quota(), making: [] }),
  one: (id: string) => made.get(id) ?? null,
  /** The same steps as the real thing, with made-up writing. The stills are taken for real, and he's always pleased with them. */
  async step(a: Parameters<typeof import("./api").filmStep>[0], hear: (m: { lines?: number }) => void): Promise<Stepped> {
    if (a.do === "look") { await nap(1600); return { film: made.get(a.id), better: false }; }
    if (a.do === "mend") { await nap(2200); const f = made.get(a.id); if (!f) return { why: "broke" }; const film = { ...f, scenes: f.scenes.map((x) => ({ ...x, code: x.code.replace("notAThing();\n", "") })) }; made.set(a.id, film); return { film }; }
    if (a.do === "make") {
      if (quota().paused) return { error: "paused", quota: quota() };
      if (!quota().left) return { error: "limit", quota: quota() };
      count(1);
      await nap(2600);
      if (/\b(fail|refuse)/i.test(a.brief)) { count(-1); return { why: /refuse/i.test(a.brief) ? "refused" : "lost", quota: quota() }; }
      const { CONSTELLATION, MOONRISE } = await import("../lib/home/reels");
      const moon = a.shape === "9:16" || /moon|mountain|landscape|luna|lune/i.test(a.brief);
      const n = a.secs <= 8 ? 1 : a.secs <= 15 ? 2 : a.secs <= 30 ? 3 : 6;
      const code = (i: number) => { const c = (i % 2 === 0) === moon ? MOONRISE : CONSTELLATION; return /\bbroken\b/i.test(a.brief) && !i ? c.replace(/^return \{/m, "notAThing();\nreturn {") : c; };
      jobs.set(a.key, { board: { id: `film${Date.now()}`, title: moon ? "Moonrise" : "Constellation", idea: a.brief.slice(0, 160), scenes: Array.from({ length: n }, () => ({ secs: a.secs / n, done: false })), music: n > 1 ? "wanted" : "none" }, a, code });
      return { board: jobs.get(a.key)!.board, quota: quota() };
    }
    const j = jobs.get(a.key);
    if (!j) return { error: "gone" };
    for (let k = 12; k < 120; k += 18) { await nap(300); hear({ lines: k }); }
    j.board = a.do === "scene" ? { ...j.board, scenes: j.board.scenes.map((x, i) => (i === a.n ? { ...x, done: true } : x)) } : { ...j.board, music: "done" };
    if (j.board.scenes.some((x) => !x.done) || j.board.music === "wanted") return { board: j.board };
    const film: Film = { id: j.board.id, title: j.board.title, shape: j.a.shape, secs: j.a.secs, brief: j.a.brief, score: "", scenes: j.board.scenes.map((x, i) => ({ secs: x.secs, code: j.code(i), looks: 1 })) };
    made.set(film.id, film);
    return { film, quota: quota() };
  },
  async fix(idea: string) { await nap(1200); return { ok: true as const, brief: `${idea.trim().replace(/[.\s]+$/, "")}. ${tr("It starts quiet and dark, with one warm light. Something small moves, stops, and looks up. The camera drifts in close, holds its breath for half a second, and then everything lifts at once. Deep blue, soft gold and one bright red. Slow bells, then strings. It ends on the light, still glowing.")}` }; },
  /** Plays Tyrone when he's asked for a video or a document, or handed a file. */
  async wish(said: string, papers: Paper[]): Promise<{ said: string; film?: FilmOrder } | null> {
    await nap(700);
    if (papers.length) return { said: `${tr("Got it, partner. On the real site I'd open that and read it through with you. This is the practice copy, so nobody's home upstairs.")}` };
    const asks = /\b(make|create|write|build|give|draft|turn|code|need|want|show)\b/i.test(said) || said.split(" ").length < 7;
    if (asks && /\b(video|animation|animate|clip|intro|visuali[sz]er|v[ií]deo|animaci[oó]n|vid[ée]o)\b/i.test(said)) {
      const change = /\b(more|slower|faster|bluer?|detailed|longer|again)\b/i.test(said) && [...made.values()].pop();
      return { said: tr("Rolling the camera, partner."), film: { shape: change ? change.shape : /tiktok|phone|vertical|story/i.test(said) ? "9:16" : "16:9", secs: Math.min(60, secsIn(said)) || 10, brief: said, was: change ? change.id : "" } };
    }
    const kind = /\b(excel|spreadsheet|xlsx|budget|table|hoja de c[aá]lculo|tableur)\b/i.test(said) ? "excel" : /\b(word|docx|letter|carta|lettre)\b/i.test(said) ? "word" : /\b(pdf|document|checklist|printable|flyer|documento)\b/i.test(said) ? "pdf" : null;
    return asks && kind ? { said: SAMPLES[kind] } : null;
  },
};
