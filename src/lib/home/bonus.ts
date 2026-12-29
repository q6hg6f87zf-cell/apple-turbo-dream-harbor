import { tidy, type Mini } from "./shape";

/** A present from Brent's own hand, Moon Dust, eggs or both: how much he can give at once, and the reasons he reaches for most. */
export const MOST_BONUS = 200;
export const MOST_EGGS = 4;
export const BONUS_STEPS = [25, 50, 100, 200];
/** English, Spanish, French. Anything he types himself goes out just as he wrote it. */
export const WHYS: [string, string, string][] = [
  ["Showing up every LIVE", "Por estar en cada LIVE", "Pour être là à chaque LIVE"],
  ["Helping somebody out", "Por ayudar a alguien", "Pour avoir aidé quelqu'un"],
  ["Winning a game on LIVE", "Por ganar un juego en el LIVE", "Pour avoir gagné un jeu en LIVE"],
  ["Making everybody laugh", "Por hacer reír a todos", "Pour avoir fait rire tout le monde"],
  ["Welcome to the squad", "Te damos la bienvenida al squad", "Bienvenue dans le squad"],
  ["Happy birthday", "Feliz cumpleaños", "Bon anniversaire"],
  ["Just because", "Porque sí", "Juste comme ça"],
];
export const WHY_LONG = 120;
/** One that's come to somebody. `why` is his words. */
export type Bonus = { id: number; dust: number; eggs: number; why: string; at: string };
/** One time he gave some out, for his desk. */
export type Given = { batch: string; dust: number; eggs: number; why: string; at: string; people: { u: string; name: string }[]; n: number; seen: number; thanked: number };
/** Somebody he could give some to. */
export type Friend = { u: string; name: string; face?: string; mini: Mini; /** At his latest LIVE. */ came: boolean; dust: number; me: boolean };
export type Handing = { batch: string; who: string[]; dust: number; eggs: number; why: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What the desk sent, checked. The word back says what's wrong with it. */
export function readHanding(v: unknown): Handing | "dust" | "why" | "who" {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const whole = (n: unknown, most: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= most ? n : -1);
  const dust = whole(b.dust, MOST_BONUS);
  const eggs = b.eggs === undefined ? 0 : whole(b.eggs, MOST_EGGS);
  if (dust < 0 || eggs < 0 || dust + eggs < 1) return "dust";
  const why = tidy(b.why, WHY_LONG);
  if (!why) return "why";
  const who = Array.isArray(b.who) ? [...new Set(b.who.filter((u): u is string => typeof u === "string" && /^[a-z0-9_]{3,20}$/.test(u)))].slice(0, 5000) : [];
  if (!who.length || typeof b.batch !== "string" || !UUID.test(b.batch)) return "who";
  return { batch: b.batch, who, dust, eggs, why };
}
const LANG = { en: 0, es: 1, fr: 2 } as const;
/** "50 Moon Dust and 2 eggs", in their language. */
export function bundle(dust: number, eggs: number, lang: string) {
  const l = LANG[lang as keyof typeof LANG] ?? 0;
  const some = [`${dust} Moon Dust`, `${dust} de polvo lunar`, `${dust} poussières de lune`][l];
  const laid = eggs === 1 ? ["an egg", "un huevo", "un œuf"][l] : `${eggs} ${["eggs", "huevos", "œufs"][l]}`;
  return [dust ? some : "", eggs ? laid : ""].filter(Boolean).join([" and ", " y ", " et "][l]);
}
/** What their phone says. */
export function bonusWords(dust: number, eggs: number, why: string, lang: string) {
  const l = LANG[lang as keyof typeof LANG] ?? 0;
  const said = WHYS.find((w) => w[0] === why)?.[l] ?? why;
  return `${["Brent gave you", "Brent te dio", "Brent t'a donné"][l]} ${bundle(dust, eggs, lang)}. ${said}`;
}
