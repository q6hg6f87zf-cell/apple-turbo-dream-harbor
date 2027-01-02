import { ARCADE, type Arcade } from "./bag";
import type { Backdrop } from "./backdrop";
import { readFire, type Media } from "./fire";
import type { Mate } from "./friends";
import type { Gif } from "./gifs";
import type { Mark } from "./marks";
import type { NextPlan, Plan } from "./plans";

/** Private messages between friends: the shapes and the rules, shared by the page and the server. */
export const GROWN = 18;
export type Gift = "seed" | "fruit" | "flower";
export type Extra =
  | { k: "water" } | { k: "visit" }
  /** Whoever sent it changed what's behind the chat, for both of them. A picture's on the message itself. */
  | { k: "back"; /** They took it down. */ off?: boolean }
  /** Whoever made a plan moved it, or called it off. `id` is the message it's on. */
  | { k: "moved"; id: number; at?: string; off?: boolean }
  | { k: "gift"; what: Gift; id: string }
  | { k: "dare"; game: Arcade; score: number; /** What the other one got, once they've beaten it. */ won?: number };
export type Letter = { id: number; mine: boolean; body: string; at: string; gone: boolean; extra?: Extra; /** It's a plan, and the words are what it's called. */ plan?: Plan; /** Pictures and files on it, in the order they were picked. */ pack?: Media[]; gif?: Gif; /** What each of you put on it. */ mark?: Mark; theirs?: Mark; /** Yours was a big one. */ big?: true; /** When theirs was sent as a big one, in thousandths of a second. */ boom?: number; /** What it answers. */ re?: { id: number; mine: boolean; body: string; /** What it was, when it had no words. */ what?: Sort }; edited?: true };
export type Sort = "photo" | "photos" | "file" | "gif" | "play";
/**
 * Whether the two of you can talk. "ready" is yes. "wait" is them not having turned messages on, whatever the reason: it never says which.
 * "shut" is not being friends any more, or one of you having blocked the other. "barred" is you having blocked them.
 */
export type Way = "ready" | "wait" | "shut" | "barred";
/** Where they are with the age check. Only ever told to the person it's about. */
export type Gate = "new" | "in" | "no";
export type Chat = Mate & { on: boolean; way: Way; fresh: number; muted: boolean; last: { at: string; mine: boolean; body: string; extra?: Extra; gone: boolean; /** What it was, when there weren't any words. */ what?: "photo" | "photos" | "file" | "gif" } | null };
export type Box = { gate: Gate; /** They've switched messages off in Settings. */ off: boolean; chats: Chat[] };
export type Thread = { who: Mate & { on: boolean; owner: boolean }; way: Way; muted: boolean; /** What's behind it: for both of them, and for this one alone, which goes on top. */ back: Backdrop | null; own: Backdrop | null; letters: Letter[]; rev: number; more: boolean; /** The last one of yours they've read, if they let you see. */ read: number; writing: boolean; /** Game buttons already used today. */ did: ("water" | "visit")[]; gifts: number; /** The next plan the two of you have. */ next: NextPlan | null };
/** A line about something that's changed, rather than something anybody said. */
export const isLine = (x: Extra | undefined): x is Extract<Extra, { k: "back" | "moved" }> => x?.k === "back" || x?.k === "moved";

export const MOST_LETTER = 800;
export const GIFTS_A_DAY = 5;
export const PAGE = 40;
/** How long somebody has to put right what they've said. */
export const FIX_MINUTES = 60;
/** How long something taken back can still be reported. */
export const KEPT_DAYS = 30;
export const WHYS = { young: "I think they're under 18", mean: "Being cruel or threatening", rude: "Something sexual I didn't want", scam: "Asking for money, or a scam", other: "Something else" } as const;
export type Why = keyof typeof WHYS;
export const isWhy = (v: unknown): v is Why => typeof v === "string" && Object.hasOwn(WHYS, v);
export const isGame = (v: unknown): v is Arcade => (ARCADE as readonly string[]).includes(v as string);
/** Same rules as the campfire: words, and links to TikTok, YouTube, Spotify and here. */
export const readLetter = readFire;

/** How old somebody born then is, on the strictest reading of today anywhere in the world. Null if there's no such day. */
export function ageOn(y: unknown, m: unknown, d: unknown, now = Date.now()): number | null {
  if (![y, m, d].every((n) => typeof n === "number" && Number.isInteger(n))) return null;
  const [year, month, day] = [y, m, d] as number[];
  const born = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || born.getUTCFullYear() !== year || born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return null;
  const t = new Date(now - 12 * 3600_000);
  if (born.getTime() > t.getTime()) return null;
  return t.getUTCFullYear() - year - Number(t.getUTCMonth() < month - 1 || (t.getUTCMonth() === month - 1 && t.getUTCDate() < day));
}
const LINES = {
  en: { say: "{0} sent you a message", water: "{0} watered your garden", visit: "{0} sent Georgie over to see you", gift: "{0} sent you something for your garden", dare: "{0} has a score for you to beat", nudge: "{0} would like to message you. Open Messages to turn it on.", room: "{0} sent a message in a group", called: "{0} wants you in a group", in: "{0} added you to a group", news: "{0} posted an update", plan: "{0} made a plan", moved: "{0} moved a plan", off: "{0} called off a plan", desk: "Somebody's reported a private message. It's on your desk.", young: "Somebody's been reported as under 18. It's on your desk." },
  es: { say: "{0} te mandó un mensaje", water: "{0} regó tu jardín", visit: "{0} mandó a Georgie a verte", gift: "{0} te mandó algo para tu jardín", dare: "{0} te reta a superar su puntaje", nudge: "{0} quiere escribirte. Abre Mensajes para activarlo.", room: "{0} mandó un mensaje en un grupo", called: "{0} te llama en un grupo", in: "{0} te agregó a un grupo", news: "{0} publicó una novedad", plan: "{0} hizo un plan", moved: "{0} cambió la hora de un plan", off: "{0} canceló un plan", desk: "Alguien reportó un mensaje privado. Está en tu escritorio.", young: "Reportaron a alguien como menor de 18. Está en tu escritorio." },
  fr: { say: "{0} t'a envoyé un message", water: "{0} a arrosé ton jardin", visit: "{0} a envoyé Georgie te voir", gift: "{0} t'a envoyé quelque chose pour ton jardin", dare: "{0} te défie de battre son score", nudge: "{0} aimerait t'écrire. Ouvre Messages pour l'activer.", room: "{0} a envoyé un message dans un groupe", called: "{0} t'appelle dans un groupe", in: "{0} t'a ajouté à un groupe", news: "{0} a publié une nouveauté", plan: "{0} a fait un plan", moved: "{0} a déplacé un plan", off: "{0} a annulé un plan", desk: "Un message privé a été signalé. C'est sur ton bureau.", young: "Quelqu'un a été signalé comme ayant moins de 18 ans. C'est sur ton bureau." },
};
export type Ring = keyof (typeof LINES)["en"];
/** What a phone says. Never the words themselves: a lock screen's not private. */
export const ringWords = (name: string, lang: string, how: Ring) => (LINES[lang as keyof typeof LINES] ?? LINES.en)[how].replace("{0}", () => name);
