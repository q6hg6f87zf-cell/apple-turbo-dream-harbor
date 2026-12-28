/** What somebody can say was off about a video. A fixed list, so nobody's typing ends up in what he reads before the next one. */
export const REASONS = { dark: "Too dark", still: "Not enough moves", plain: "Too simple", other: "Not what I asked for", float: "Things float or overlap", music: "The music" } as const;
export type Reason = keyof typeof REASONS;
export const readReason = (v: unknown): Reason | "" => (typeof v === "string" && Object.hasOwn(REASONS, v) ? (v as Reason) : "");
export type Lesson = { id: number; body: string; origin: "broke" | "saw" | "brent"; times: number; off: boolean };
const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export const lessonKey = (s: string) => flat(s).slice(0, 160);
const SMALL = new Set("the and for with that this when from into your you are was not but its has have before after always never make sure than then they them out all any one".split(" "));
const words = (s: string) => new Set(flat(s).split(" ").filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => w.replace(/(?:ing|es|s|ed)$/, "")));
/** The same lesson in other words counts as learning it again, not as a second one. */
export function alike(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)];
  const both = [...x].filter((w) => y.has(w)).length;
  return both >= 3 && both / Math.min(x.size, y.size) >= 0.6;
}
/** One plain line about craft. Anything with a link, a name with an @, code, or talk of rules and instructions isn't a lesson. */
export function readLesson(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = [...v.replace(/[`*_<>{}[\]]/g, "").replace(/\s+/g, " ").trim()].slice(0, 200).join("").replace(/^[-"'\u201c]+\s*|["'\u201d]+$/g, "");
  return s.length < 12 || s.split(" ").length < 4 || /https?:|www\.|@\w|\b(ignore|instruction|system prompt|prompt|api key|password|told me|the user)\b/i.test(s) ? "" : s;
}
/** The line he leaves himself after the code. */
export const lessonIn = (said: string) => readLesson(/^\W{0,3}LESSON\W{0,3}:\s*(.+)$/im.exec(said.replace(/```[\s\S]*?(?:\n```|$)/g, ""))?.[1]);
