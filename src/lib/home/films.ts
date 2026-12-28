/**
 * Videos Tyrone writes. He doesn't paint them, he codes them, and the phone that's watching films the result (see
 * src/app/film). So a video costs what the words cost, and it can be made sharper, longer or different without starting over.
 */
export const SHAPES = ["16:9", "9:16", "1:1"] as const;
export type Shape = (typeof SHAPES)[number];
/** What everybody can pick. Two minutes is Brent's. */
export const LENGTHS = [6, 10, 15, 30, 60] as const;
export const MOST_SECS = 60;
export const MOST_SECS_OWNER = 120;
/** Past this it's a long one, and members get one of those a day. */
export const LONG_SECS = 30;
export const mostScenes = (secs: number) => (secs <= 8 ? 1 : secs <= 15 ? 3 : secs <= 30 ? 5 : secs <= 60 ? 9 : 16);
/** How many times he checks his own stills. A short film is quick to look at twice. */
export const looksFor = (scenes: number) => (scenes === 1 ? 2 : 1);
export const MOST_TRIES = 4;
export const FILMS_A_DAY = 3;
export const FILMS_EVERYONE = 60;
export const MOST_BRIEF = 3000;
export const MOST_MENDS = 2;
export type FilmOrder = { shape: Shape; secs: number; brief: string; /** The one this is a new version of. */ was: string };
export type Scene = { secs: number; code: string; /** Goes he has left at checking it. */ looks: number };
export type Film = { id: string; title: string; shape: Shape; secs: number; brief: string; scenes: Scene[]; /** The music, when it was written by itself. */ score: string; /** What whoever asked for it thought, and why. */ liked?: number; because?: string; /** Brent's picked it for him to learn from. */ teaches?: boolean };
/** What he worked out before writing any of it. */
export type Plan = { title: string; idea: string; feeling: string; look: string; colours: string[]; light: string; who: string[]; music: string; skills: string[]; scenes: { secs: number; see: string; hear: string; camera: string; changes: string; next: string; /** Which scene of the earlier film it comes from. */ from?: number; same?: boolean }[]; moment: string; last: string; keep: string[] };
/** The part of the plan people see while they wait, and how far he's got. */
export type Slate = { id: string; title: string; idea: string; scenes: { secs: number; done: boolean }[]; /** Does it still need its music? */ music: "none" | "wanted" | "done" };
export type FilmQuota = { left: number; limit: number; resetAt: string; free: boolean; paused: boolean; /** Already had today's long one. */ longGone?: boolean };
export type FilmWhy = "paused" | "gone" | "refused" | "crowded" | "asleep" | "lost" | "broke";
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
export const readShape = (v: unknown): Shape | null => SHAPES.find((s) => s === v) ?? null;
export const readSecs = (v: unknown): number => { const n = Math.round(Number(typeof v === "string" ? v.replace(/s(ec(ond)?s?)?$/i, "") : v)); return Number.isFinite(n) && n > 0 ? Math.min(MOST_SECS_OWNER, Math.max(3, n)) : 0; };
/** "Make me a 6 second video" means six seconds, whatever the button says. */
export function secsIn(said: string): number { const m = /\b(\d{1,3}|one|two|a)[\s-]*(minutes?|mins?|minutos?|seconds?|secs?|segundos?|secondes?|s)\b/i.exec(said); if (!m) return 0; const n = ({ one: 1, a: 1, two: 2 } as Record<string, number>)[m[1].toLowerCase()] ?? Number(m[1]); const min = /^min/i.test(m[2]); return !min && Number.isNaN(Number(m[1])) ? 0 : min && n > 3 ? 0 : readSecs(min ? n * 60 : n); }
// eslint-disable-next-line no-control-regex
export const readBrief = (v: unknown): string => (typeof v === "string" ? [...v.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\n{3,}/g, "\n\n").trim()].slice(0, MOST_BRIEF).join("") : "");
export const plainFilm = (o: Partial<FilmOrder> & { brief: string }): FilmOrder => ({ shape: "16:9", secs: 10, was: "", ...o });
/** Every film gets the same luck each time it's shot. */
export const seedOf = (id: string) => parseInt(id.replace(/-/g, "").slice(0, 8), 16) >>> 0 || 7;

/** How one sits in a conversation: what was asked for, and later, where it is. */
export const filmLine = (o: FilmOrder) => `::film ${o.shape} ${o.secs}s${o.was ? ` ${o.was}` : ""}::\n${o.brief}`;
const LINE = new RegExp(`^::film (16:9|9:16|1:1) (\\d{1,3})s(?: (${UUID}|film\\d+))?::\\n?`);
export function pullFilm(text: string): FilmOrder | null { const m = LINE.exec(text); return m ? { shape: m[1] as Shape, secs: readSecs(m[2]), was: m[3] ?? "", brief: text.slice(m[0].length) } : null; }
export const reelLine = (id: string) => `Here's your video.\n::reel ${id}::`;
const REEL = new RegExp(`(?:^|\\n)::reel (${UUID}|film\\d+)::\\s*$`);
export const pullReel = (text: string): string | null => REEL.exec(text)?.[1] ?? null;

/** Reads "9:16 | 10s | the brief". The shape and the length can be left out, in any order. */
export type Reel = { kind: "new" | "change"; shape: Shape | null; secs: number; brief: string };
export function readReel(said: string): Omit<Reel, "kind"> | null {
  const bits = said.split("|").map((s) => s.trim());
  const shape = bits.map(readShape).find(Boolean) ?? null;
  const long = bits.find((b) => /^\d{1,3}\s*s(ec(ond)?s?)?$/i.test(b));
  const brief = readBrief(bits.filter((b) => b && !readShape(b) && b !== long).join(" | "));
  return brief.length > 2 ? { shape, secs: long ? readSecs(long.replace(/\s/g, "")) : 0, brief } : null;
}
/** For his ears. */
export const FILM_NOTE = `VIDEOS. You can make videos here too. You write the code for one and it's filmed on their phone, with music and sound but never a voice. You plan it scene by scene, write each one, look at stills of your own work and fix what isn't good enough, and then it's filmed. It's animation: stories, characters, light, landscapes, words that move, titles, loops, visualisers. You and Georgie can be in it, and so can their own Georgie and the critters, if they'd like: otherwise it's their idea, with new characters of their own. It isn't footage: no real people, no filmed places, no clips off the internet.
- When they ask for a video, an animation, an intro, a loop, a visualiser or something moving, say one short line, then finish with one line on its own, exactly like [[film: 9:16 | 10s | A full moon climbing over black pines, aurora rippling behind it, snow drifting past the lens, then MOON SQUAD in warm gold letters dropping in one by one, slow and quiet, soft bells and a low hum]]
- The shape is 16:9, 9:16 or 1:1. Use 9:16 for TikTok, stories or a phone, 16:9 for anything else unless they say. The length is 3s to 60s (120s for Brent), and 10s is a good one. Only go past 30s when they ask for a long one or a whole story: it takes several minutes to make, and members get one of those a day.
- Write the brief yourself, 60 to 160 words, and give it an idea with a turn in it, not only a view: who or what it's about, what they want, what happens from start to finish, the one moment to remember, colours, pace, any words on screen exactly as they should be spelled, and what it sounds like. Keep everything they asked for.
- If they want the last one different ("more detailed", "slower", "make it blue", "add my name"), use [[refilm: ...]] instead, saying everything that should change. "More detailed" means richer scenes and finer motion, so say what that means here.
- One video for each thing they ask, and never one they didn't ask for. They never see these lines. It turns up underneath by itself and takes a few minutes, longer for a long one, and they have to keep the page open while it films, so never say it's done and never paste the code.
- A line like "::film 9:16 10s::" from them means they used the maker themselves. "::reel ...::" marks one turning up. Never write either yourself.
- You check your own stills, but you never see it the way they do. If they say something's wrong with it, believe them and offer to fix it.`;
export const filmsLeft = (q: FilmQuota) => (q.paused ? "Videos are closed for upgrades just now, the same as pictures. Say so if they ask." : q.free ? "This person has no limit on videos." : `Videos this person has left today: ${q.left}${q.longGone ? ", 30 seconds at most, because they've had today's long one" : ""}. More at midnight in Alberta. If there are none, say so and don't write the line.`);
