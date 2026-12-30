/** The nightly copies: what the desk and the server both need to know about them. */

/** How many days a copy is kept. Files and closed accounts are gone from everywhere a day after that. */
export const COPIES_KEPT = 14;
/** Made in the night, made by hand, made just before going back to an older one, or handed over from Brent's own phone. */
export type Kind = "night" | "hand" | "before" | "phone";
export const KINDS: Record<Kind, string> = { night: "Made overnight", hand: "You made this one", before: "Just before you went back", phone: "From your phone" };
export type Copy = { id: string; at: string; kind: Kind; bytes: number };
/** How the last night went. */
export type Night = { day: string; at: number; ok: boolean; tries: number; said: string };
export type Copies = { state: "on" | "nobucket" | "nocode" | "away"; copies: Copy[]; night: Night | null };
/** What's in one, next to what's here now. */
export type Inside = { at: string; people: number; said: number; tables: number; /** Who's joined since. They'd have to sign up again. */ joined: string[]; joinedMore: number; /** Campfire messages since. */ since: number };

/** The name says when and why. `2026-12-29T10-04-11Z.night.msq` */
export const nameFor = (kind: Kind, now = Date.now()) => `${new Date(now).toISOString().slice(0, 19).replace(/:/g, "-")}Z.${kind}.msq`;
export function readName(path: string, bytes = 0): Copy | null {
  const m = /(?:^|\/)((\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)Z\.(night|hand|before|phone)\.msq)$/.exec(path);
  return m ? { id: m[1], at: `${m[2]}:${m[3]}:${m[4]}.000Z`, kind: m[5] as Kind, bytes } : null;
}
/** Which ones have had their time. The newest two stay whatever happens, so a quiet month never leaves nothing. */
export const stale = (all: Copy[], now = Date.now()) => [...all].sort((a, b) => b.at.localeCompare(a.at)).slice(2).filter((c) => Date.parse(c.at) < now - COPIES_KEPT * 864e5);
