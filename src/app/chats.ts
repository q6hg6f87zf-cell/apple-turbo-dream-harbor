import { createContext, useContext } from "react";
import type { Fire, Nod, Said, Someone } from "../lib/home/fire";
import { NEWS, type RoomInfo } from "../lib/home/rooms";
import { fire, findFire, findGroup, getFans, getFire, getGroup, getShared, getTalk, groupFans, groupShared, groupTalk, onGroup, type FireAct, type Reply } from "./api";

/**
 * Where something's being said: the campfire, or one of the groups. The page is the same for both, and everything it asks for or sends
 * goes through one of these, so a group can never end up talking to the campfire by mistake.
 */
export type Chat = {
  key: string;
  /** The group, or nothing for the campfire. */
  room: string;
  get(q: { after?: number; before?: number; around?: number; open?: boolean; writing?: boolean }): Promise<(Fire & { room?: RoomInfo }) | "gone" | null>;
  talk(id: number): Promise<{ said: Said[]; folk: Record<string, Someone> } | null>;
  fans(id: number): Promise<Nod[] | null>;
  shared(before?: number): Promise<Said[] | null>;
  find(words: string): Promise<Said[]>;
  act(b: FireAct): Promise<Reply>;
  /** Everybody in the group, them included. */
  people?(): Someone[];
};
export const CAMP: Chat = { key: "fire", room: "", get: getFire, talk: getTalk, fans: getFans, shared: getShared, find: findFire, act: fire };
const made = new Map<string, Chat>();
export function groupChat(room: string): Chat {
  let c = made.get(room);
  if (!c) made.set(room, (c = { key: room === NEWS ? NEWS : `g:${room}`, room, get: (q) => getGroup(room, q), talk: (id) => groupTalk(room, id), fans: (id) => groupFans(room, id), shared: (b) => groupShared(room, b), find: (w) => findGroup(room, w), act: (b) => onGroup({ ...b, room }) }));
  return c;
}
export const ChatAt = createContext<Chat>(CAMP);
export const useChat = () => useContext(ChatAt);

/** What was on the page last time they had a chat open, so going back to one is instant. Only for as long as the tab's open. */
const kept = new Map<string, unknown>();
export const lastSeen = {
  get: <T,>(me: string, key: string) => kept.get(`${me} ${key}`) as T | undefined,
  set(me: string, key: string, v: unknown) { kept.delete(`${me} ${key}`); kept.set(`${me} ${key}`, v); if (kept.size > 24) kept.delete(kept.keys().next().value!); },
};
