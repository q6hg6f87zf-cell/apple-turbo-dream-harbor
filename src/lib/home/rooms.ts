import type { Backdrop } from "./backdrop";
import { TWO_TONE } from "./backdrop";
import type { Did, Fire, Someone } from "./fire";
import type { Mate } from "./friends";

/** Group chats: the shapes and the rules, shared by the page and the server. */
export const MOST_IN = 40;
export const MOST_ROOMS = 50;
export const MOST_NAME = 40;
/** Somebody who's left can't be put straight back in. */
export const REST_IN = 7;
export type RoomCard = { id: string; /** Empty until somebody calls it something. */ name: string; back: Backdrop | null; /** How many are in it, them included. */ n: number; /** A few of the others. */ faces: Someone[]; fresh: number; muted: boolean; at: string; last: { at: string; mine: boolean; name: string; body: string; gone: boolean; what?: "photo" | "photos" | "file" | "voice" | "sticker" | "gif" | "poll"; did?: Did } | null };
export type RoomMate = Mate & { on: boolean; keeper: boolean; you: boolean };
export type RoomInfo = { id: string; name: string; back: Backdrop | null; muted: boolean; /** They can take people out. */ keeper: boolean; people: RoomMate[] };
export type RoomFire = Fire & { room: RoomInfo };
export type RoomsBox = { rooms: RoomCard[] };
/** What a group with no name of its own is called: a few of the people in it. */
export const calledAfter = (names: string[]) => names.slice(0, 3).join(", ");
/** What a group can have behind it. The Store's and the seasons' stay where they are. */
export const roomBack = (b: Backdrop | null) => b === null || b.k === "moon" || b.k === "photo" || (TWO_TONE as readonly string[]).includes(b.k);
