import type { Cheer } from "./fire";
import { countryName } from "./places";
import { critter } from "./goods";
import { GAMES, type Look, type Profile } from "./shape";

/**
 * What Tyrone says at the campfire when somebody new sits down. Only ever things they chose to show, so a welcome never gives
 * anything away. `n` picks the wording, and the page words it again in each reader's own language from the same parts.
 */
const PLAYS: Record<string, string> = { epic: "Fortnite", nintendo: "Nintendo", psn: "PlayStation", xbox: "Xbox", steam: "Steam", roblox: "Roblox" };
export const OPENERS = [
  "Scoot over, everybody. {0} just walked in, and I've already wiped down a chair.",
  "Well, I'll be damned. {0} found the place. Coffee's on, boots are optional.",
  "Porch light did its job. {0}'s here, and that makes this a better fire than it was a minute ago.",
  "Hold the story a second. {0} just sat down, and they'll want to hear it from the start.",
  "That's a new pair of boots on the step. Welcome in, {0}. That chair's yours now, and I mean for good.",
  "My sensors picked up good company. Turns out it's {0}. Glad you came, partner.",
];
const fill = (s: string, ...v: string[]) => s.replace(/\{(\d)\}/g, (_, i: string) => v[Number(i)] ?? "");
/** One true thing about them, if they've shown one. */
export const about = (from: string, game: string, pet: string) => (from ? `All the way from ${from}.` : game ? `Plays on ${game}, so somebody's getting an invite.` : pet ? `Brought a ${pet} along. It has already picked a spot.` : "");
export const NEXT = "There's an egg with your name on it in Moon Club, and a Georgie who's been waiting by the door all day. Look around, then come back and tell us one thing about you.";
export const ASK = "The rest of you, don't leave them talking to a robot. Say hello.";
export function welcome(p: Profile, look: Look, username: string, n: number, hidden = false): { event: Cheer; body: string } {
  const where = p.show.includes("region") ? [p.region, countryName(p.country)].filter(Boolean).join(", ") : "";
  const game = GAMES.find((g) => p.show.includes(g) && p.games[g]);
  const parts = [where, game ? PLAYS[game] : "", look.pet ? critter(look.pet)?.name ?? "" : ""] as const;
  const i = n % OPENERS.length;
  return { event: { kind: "welcome", ...(!hidden && { u: username }), name: p.callName, n: i, what: parts.join("|"), ...(!hidden && { mini: look.mini }) }, body: [fill(OPENERS[i], p.callName), about(...parts), NEXT, ASK].filter(Boolean).join(" ") };
}
/** The same welcome, back in pieces, for the page to put into the reader's language. */
export const hello = (e: Cheer) => { const [from = "", game = "", pet = ""] = (e.what ?? "").split("|"); return { open: fill(OPENERS[(e.n ?? 0) % OPENERS.length], e.name ?? ""), about: about(from, game, pet) }; };
