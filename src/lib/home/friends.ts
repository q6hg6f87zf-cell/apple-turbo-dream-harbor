import type { Ink, Mini } from "./shape";

/**
 * Friends. One person asks, the other says yes, and a lantern's lit for the two of them. It warms up with every day they do something
 * together, and it never goes out for having been left alone: nobody should lose a friend to a busy week.
 */
export const LAMPS = [
  { id: "tin", name: "Tin", days: 0 }, { id: "copper", name: "Copper", days: 5 }, { id: "silver", name: "Silver", days: 15 },
  { id: "gold", name: "Gold", days: 40 }, { id: "moon", name: "Moonstone", days: 100 },
] as const;
export type Lamp = (typeof LAMPS)[number]["id"];
export const lampFor = (days: number) => LAMPS.findLast((l) => days >= l.days) ?? LAMPS[0];
export const nextLamp = (days: number) => LAMPS.find((l) => l.days > days) ?? null;

/** How the two of you stand. "asked" is you waiting on them, "asking" is them waiting on you, "closed" is them not taking any. */
export type Tie = "me" | "none" | "asked" | "asking" | "friends" | "closed" | "blocked";
export type Mate = { u: string; name: string; mini: Mini; face?: string; ink: Ink };
export type Friend = Mate & { /** Days the two of you have done something together. */ days: number; since: string; /** On the site this minute, if they let friends see that. */ on: boolean; /** Today's already counted. */ today: boolean; /** Their Georgie's at yours, or yours is at theirs. */ over: "" | "here" | "there" };
export type Friends = { friends: Friend[]; asks: (Mate & { at: string })[]; sent: Mate[]; blocked: Mate[]; /** People can ask you. */ open: boolean };
/** What the Home Screen hears about: how many are waiting on an answer, and who's just said yes. */
export type FriendNews = { asks: number; lit: Pick<Mate, "u" | "name" | "mini">[] };
export const NO_FRIENDS: Friends = { friends: [], asks: [], sent: [], blocked: [], open: true };

/** How many people somebody can ask in a day, how many can be waiting at once, and how many friends there's room for. */
export const ASKS_A_DAY = 15;
export const MOST_WAITING = 40;
export const MOST_FRIENDS = 500;
/** After a quiet no, asking again goes nowhere for this long. */
export const REST_DAYS = 30;

export type Asked = "ok" | "friends" | "nobody" | "closed" | "slow down" | "enough" | "blocked";
const LINES = {
  en: { ask: "{0} wants to be friends. Come and light the lantern.", yes: "{0} said yes. Your lantern's lit." },
  es: { ask: "{0} quiere ser tu amigo. Ven a encender el farol.", yes: "{0} dijo que sí. Su farol ya está encendido." },
  fr: { ask: "{0} veut devenir ton ami. Viens allumer la lanterne.", yes: "{0} a dit oui. Votre lanterne est allumée." },
};
export const friendWords = (name: string, lang: string, how: "ask" | "yes") => (LINES[lang as keyof typeof LINES] ?? LINES.en)[how].replace("{0}", () => name);
