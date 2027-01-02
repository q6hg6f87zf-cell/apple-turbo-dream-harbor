import type { Backdrop } from "./backdrop";
import { forBoth } from "./backdrop";
import type { Did, Fire, Someone } from "./fire";
import type { Mate } from "./friends";
import type { NextPlan } from "./plans";

/** Group chats: the shapes and the rules, shared by the page and the server. */
export const MOST_IN = 40;
export const MOST_ROOMS = 50;
export const MOST_NAME = 40;
/** Somebody who's left can't be put straight back in. */
export const REST_IN = 7;
export type RoomCard = { id: string; /** Empty until somebody calls it something. */ name: string; back: Backdrop | null; /** How many are in it, them included. */ n: number; /** A few of the others. */ faces: Someone[]; fresh: number; muted: boolean; at: string; last: { at: string; mine: boolean; name: string; body: string; gone: boolean; what?: "photo" | "photos" | "file" | "voice" | "sticker" | "gif" | "poll"; did?: Did } | null };
export type RoomMate = Mate & { on: boolean; keeper: boolean; you: boolean };
export type RoomInfo = { id: string; name: string; back: Backdrop | null; /** Theirs alone, over the top of the one everybody sees. */ mine: Backdrop | null; /** Which special one it is. */ kind?: "news"; /** Everybody can write in the updates chat, and not only Brent. */ open?: boolean; /** They can write in it. */ may: boolean; muted: boolean; /** They can take people out. */ keeper: boolean; people: RoomMate[]; /** The next plan that's coming up. */ next: NextPlan | null };
export type RoomFire = Fire & { room: RoomInfo };
export type RoomsBox = { rooms: RoomCard[]; news: NewsCard };
/** What a group with no name of its own is called: a few of the people in it. */
export const calledAfter = (names: string[]) => names.slice(0, 3).join(", ");
/** What a group can have behind it. The Store's and the seasons' stay where they are. */
export const roomBack = forBoth;
/** The updates chat, wherever a group's id would go. */
export const NEWS = "news";
/** Long enough for everything that's new on the site this week. */
export const MOST_NEWS = 2000;
/** It on the list of chats. `fresh` counts what they haven't read, but nothing from before they joined or older than a fortnight. */
export type NewsCard = { fresh: number; muted: boolean; last: { at: string; mine: boolean; name: string; body: string; what?: string } | null };
/** The first line of an update, when there's more under it, is what it's called. */
export function headline(body: string): [title: string, rest: string] {
  const i = body.indexOf("\n");
  const title = i > 0 ? body.slice(0, i).trim() : "";
  return title && [...title].length <= 80 && body.slice(i).trim() ? [title, body.slice(i).trim()] : ["", body];
}
