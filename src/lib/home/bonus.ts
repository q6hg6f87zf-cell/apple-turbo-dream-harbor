import { tidy, type Mini } from "./shape";

/** Moon Dust from Brent's own hand: how much he can give at once, and the reasons he reaches for most. */
export const MOST_BONUS = 200;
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
export type Bonus = { id: number; dust: number; why: string; at: string };
/** One time he gave some out, for his desk. */
export type Given = { batch: string; dust: number; why: string; at: string; people: { u: string; name: string }[]; n: number; seen: number; thanked: number };
/** Somebody he could give some to. */
export type Friend = { u: string; name: string; face?: string; mini: Mini; /** At his latest LIVE. */ came: boolean; dust: number; me: boolean };
export type Handing = { batch: string; who: string[]; dust: number; why: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What the desk sent, checked. The word back says what's wrong with it. */
export function readHanding(v: unknown): Handing | "dust" | "why" | "who" {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  if (typeof b.dust !== "number" || !Number.isInteger(b.dust) || b.dust < 1 || b.dust > MOST_BONUS) return "dust";
  const why = tidy(b.why, WHY_LONG);
  if (!why) return "why";
  const who = Array.isArray(b.who) ? [...new Set(b.who.filter((u): u is string => typeof u === "string" && /^[a-z0-9_]{3,20}$/.test(u)))].slice(0, 5000) : [];
  if (!who.length || typeof b.batch !== "string" || !UUID.test(b.batch)) return "who";
  return { batch: b.batch, who, dust: b.dust, why };
}
const LANG = { en: 0, es: 1, fr: 2 } as const;
/** What their phone says. */
export function bonusWords(dust: number, why: string, lang: string) {
  const l = LANG[lang as keyof typeof LANG] ?? 0;
  const said = WHYS.find((w) => w[0] === why)?.[l] ?? why;
  return [`Brent gave you ${dust} Moon Dust. ${said}`, `Brent te dio ${dust} de polvo lunar. ${said}`, `Brent t'a donné ${dust} poussières de lune. ${said}`][l];
}
