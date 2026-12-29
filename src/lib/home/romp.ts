import type { Quirk } from "./habits";
import type { Mini } from "./shape";

/** What two Georgies can get up to when one's visiting the other. The browser and the server share this list. */
export const ROMPS = [
  { id: "five", name: "High five", d: "M12 3v4M5 6l2.500 3M19 6l-2.500 3M6 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9.500 17h5", line: "They went up for it. They nearly always connect." },
  { id: "catch", name: "Play catch", d: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM5 9c4 1 6 4 6 11M19 9c-4 1-6 4-6 11", line: "No hands between the two of them, and it's still a good game." },
  { id: "dance", name: "Dance", d: "M9 18V5l10-2v12M9 18a2.600 2.600 0 1 1-2.600-2.600A2.600 2.600 0 0 1 9 18zM19 15a2.600 2.600 0 1 1-2.600-2.600A2.600 2.600 0 0 1 19 15z", line: "They've been practising. You can tell." },
  { id: "race", name: "Race", d: "M5 21V4M5 4h13l-2.500 4L18 12H5", line: "Once round the island. Loser says it was a warm-up." },
  { id: "fire", name: "Sit by the fire", d: "M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2 0-5 1-9zM6 21h12", line: "Two robots, one fire, and nothing that needs saying." },
] as const;
export type Romp = (typeof ROMPS)[number]["id"];
export const isRomp = (v: unknown): v is Romp => ROMPS.some((r) => r.id === v);
/** What each of them gets for the first thing they do together in a day. */
export const ROMP_DUST = 5;
/** A thing that just happened, and how long ago, in milliseconds. Its number decides who wins, so everybody sees the same ending. */
export type Romped = { id: number; kind: Romp; u: string; by: string; ago: number };
/** One Georgie who's over. `here` is whether his person's looking right now, and `days` is how many days the two of them have played. */
export type Caller = { u: string; name: string; mini: Mini; /** What he's in the habit of doing. */ habits?: Quirk[]; here: boolean; days: number; /** They've already been paid for playing today. */ paid: boolean };
export type Company = { callers: Caller[]; /** Whether whoever owns the playground is looking right now. */ host: boolean; last: Romped | null };
/** Somebody's shown up. For the phone alert, in whatever language they use. */
export function knock(name: string, lang: string) {
  if (lang === "es") return `El Georgie de ${name} acaba de llegar a tu patio.`;
  if (lang === "fr") return `Le Georgie de ${name} vient d'arriver dans ton terrain de jeu.`;
  return `${name}'s Georgie just rolled into your playground.`;
}
