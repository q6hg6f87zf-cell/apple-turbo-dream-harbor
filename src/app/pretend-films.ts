import { FILMS_A_DAY, type Film, type FilmOrder, type FilmQuota, type FilmWhy } from "../lib/home/films";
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
const used = () => { const day = dayIn(RESET_ZONE, Date.now()); try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; n: number } | null; if (k?.day === day) return k; } catch { /* None yet. */ } return { day, n: 0 }; };
const count = (n: number) => { const u = used(); u.n += n; try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* It just won't count. */ } };
const quota = (): FilmQuota => ({ left: Math.max(0, FILMS_A_DAY - used().n), limit: FILMS_A_DAY, resetAt: new Date(resetAfter(RESET_ZONE, Date.now())).toISOString(), free: false, paused: practicePictures.room().quota.paused });
const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const practiceFilms = {
  room: () => ({ on: true, quota: quota(), making: [] }),
  one: (id: string) => made.get(id) ?? null,
  async make(a: FilmOrder & { key: string }, hear: (m: { lines?: number }) => void): Promise<{ film?: Film; why?: FilmWhy; error?: string; quota?: FilmQuota }> {
    if (quota().paused) return { error: "paused", quota: quota() };
    if (!quota().left) return { error: "limit", quota: quota() };
    count(1);
    for (let n = 8; n < 120; n += 14) { await nap(420); hear({ lines: n }); }
    if (/\b(fail|refuse)/i.test(a.brief)) { count(-1); return { why: /refuse/i.test(a.brief) ? "refused" : "lost", quota: quota() }; }
    const { CONSTELLATION, MOONRISE } = await import("../lib/home/reels");
    const code = a.shape === "9:16" || /moon|mountain|landscape|luna|lune/i.test(a.brief) ? MOONRISE : CONSTELLATION;
    const film: Film = { id: `film${Date.now()}`, title: code === MOONRISE ? "Moonrise" : "Constellation", shape: a.shape, secs: a.secs, brief: a.brief, code: /\bbroken\b/i.test(a.brief) ? code.replace(/^return \{/m, "notAThing();\nreturn {") : code };
    made.set(film.id, film);
    return { film, quota: quota() };
  },
  async mend(id: string): Promise<Film | null> { await nap(2600); const f = made.get(id); if (!f) return null; const film = { ...f, code: f.code.replace("notAThing();\n", "") }; made.set(id, film); return film; },
  /** Plays Tyrone when he's asked for a video or a document, or handed a file. */
  async wish(said: string, papers: Paper[]): Promise<{ said: string; film?: FilmOrder } | null> {
    await nap(700);
    if (papers.length) return { said: `${tr("Got it, partner. On the real site I'd open that and read it through with you. This is the practice copy, so nobody's home upstairs.")}` };
    const asks = /\b(make|create|write|build|give|draft|turn|code|need|want|show)\b/i.test(said) || said.split(" ").length < 7;
    if (asks && /\b(video|animation|animate|clip|intro|visuali[sz]er|v[ií]deo|animaci[oó]n|vid[ée]o)\b/i.test(said)) {
      const change = /\b(more|slower|faster|bluer?|detailed|longer|again)\b/i.test(said) && [...made.values()].pop();
      return { said: tr("Rolling the camera, partner."), film: { shape: change ? change.shape : /tiktok|phone|vertical|story/i.test(said) ? "9:16" : "16:9", secs: 10, brief: said, was: change ? change.id : "" } };
    }
    const kind = /\b(excel|spreadsheet|xlsx|budget|table|hoja de c[aá]lculo|tableur)\b/i.test(said) ? "excel" : /\b(word|docx|letter|carta|lettre)\b/i.test(said) ? "word" : /\b(pdf|document|checklist|printable|flyer|documento)\b/i.test(said) ? "pdf" : null;
    return asks && kind ? { said: SAMPLES[kind] } : null;
  },
};
