import type { Clock } from "../lib/home/hours";
import type { Look } from "../lib/home/shape";
import type { Mini } from "../lib/home/shape";
import type { Quirk } from "../lib/home/habits";
import type { Piece } from "../lib/home/house";
import type { Mood, Noise } from "../app/chirps";
export type Told = { /** They want him for something and he's out of dust. */ asleep?: boolean; say?: string; mood?: Mood; who?: string; meet?: string; met?: string; found?: boolean; hiding?: boolean; /** Somebody tapped a Georgie who's visiting. */ caller?: string; /** You've gone in the house, or come back out. */ inside?: boolean; /** The furniture's been moved, and this is where it all is now. */ items?: Piece[]; /** Which piece they've picked up, or -1. */ piece?: number; /** Somebody tapped something with shelves. */ shelf?: number; /** Somebody opened the chest. */ chest?: boolean; /** Who won the race: "host", or whose Georgie it was. */ won?: string; /** The two of them have finished. */ romped?: string; /** He's started one of his habits, or finished it. */ habit?: string; pick?: number; k?: string; plot?: Look["things"]; busy?: string; /** Somebody tapped the bulletin board. */ board?: boolean; /** The phone took the graphics back. */ lost?: boolean; broke?: unknown; hear?: Noise; /** How small, how long or which note: whatever `foley.ts` says it means for that one. */ how?: number };
export type Playground = {
  set(o: { look: Look; herd?: string[]; visitors?: { u: string; mini: Mini; name?: string; habits?: Quirk[] }[]; /** What he's picked up, that anybody can see. */ habits?: Quirk[]; pals?: string[]; away?: boolean; /** How grown each of the herd is, 1 to 10. */ kin?: Record<string, number>; /** How much Moon Dust he's got, 0 to 1. Left out for somebody else's. */ glow?: number }): Promise<void>;
  tell(command: string, to?: { x: number; z: number }): void;
  meet(id: string, best?: boolean): void;
  /** One of his habits, now. With no name he picks. Says which, or null when he can't. */
  habit(id?: string): string | null;
  use(k: string): void;
  /** Two Georgies at once. False when it can't happen right now. */
  romp(kind: string, u: string, seed: number): boolean;
  edit(on: boolean): void;
  /** Through the front door, one way or the other. */
  inside(yes: boolean): void;
  /** Doing up the house: the outside of it, the inside, or finished. */
  doUp(where: "out" | "in" | ""): void;
  /** Turns whatever they're holding, or sends it round to the next wall. */
  nudge(turn: number): void;
  /** Picks a piece up by its place in the list. -1 puts it down. */
  hold(i: number): void;
  add(k: string): void;
  /** What's on the bulletin board, painted. */
  board(c: HTMLCanvasElement): void;
  tweak(o: { turn?: number; size?: number; gone?: boolean }): void;
  setStill(on: boolean): void;
  rest(on: boolean): void;
  /** Standing in the middle of it and looking anywhere: all the way round, and up. */
  gaze(on: boolean): void;
  /** The hour out there right now, 0 to 24. */
  hour(): number;
  time(c: Clock): void;
  view(o: { yaw?: number; pitch?: number; dist?: number }): void;
  pose(): Promise<void>;
  shot(w?: number, h?: number): Promise<Blob | null>;
  run(secs: number): void;
  peek(): { inside: boolean; door: boolean; pieces: number; x: number; z: number; lift: number; doing: string; hidden: boolean; cast: string[]; things: number; calls: number; tris: number; ratio: number; waiting: number; every: number; programs: number };
  fire(): void;
  dispose(): void;
};
export function makePlayground(canvas: HTMLCanvasElement, opts: { on?(e: Told): void; bubble?: HTMLElement | null; /** Where the names of whoever's visiting go. */ tags?: HTMLElement | null; calm?: boolean; mine?: boolean; sway?: boolean; scrolls?: boolean; dist?: number; up?: number; /** Leaves the house off, for a small window. */ houseless?: boolean; /** For a phone that's had trouble with it before. */ light?: boolean }): Promise<Playground>;
