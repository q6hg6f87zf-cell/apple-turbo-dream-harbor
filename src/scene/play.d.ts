import type { Clock } from "../lib/home/hours";
import type { Look } from "../lib/home/shape";
import type { Mini } from "../lib/home/shape";
import type { Quirk } from "../lib/home/habits";
import type { Piece } from "../lib/home/house";
import type { Mood, Noise } from "../app/chirps";
export type Told = { /** They want him for something and he's out of dust. */ asleep?: boolean; say?: string; mood?: Mood; who?: string; meet?: string; met?: string; found?: boolean; hiding?: boolean; /** Somebody tapped a Georgie who's visiting. */ caller?: string; /** You've gone in the house, or come back out. */ inside?: boolean; /** The furniture's been moved, and this is where it all is now. */ items?: Piece[]; /** Which piece they've picked up, or -1. */ piece?: number; /** Somebody tapped something with shelves. */ shelf?: number; /** Somebody opened the chest. */ chest?: boolean; /** Who won the race: "host", or whose Georgie it was. */ won?: string; /** The two of them have finished. */ romped?: string; /** He's started one of his habits, or finished it. */ habit?: string; pick?: number; k?: string; plot?: Look["things"]; /** What's drawn on the land now. */ lines?: Look["lines"]; /** Which line they're holding, or -1. `k` says what it is. */ line?: number; /** How drawing one went. */ stroke?: "done" | "short" | "full"; /** Somebody's taken the wheel, or let go. */ drive?: boolean; /** Stars found while driving. Nothing means there aren't any out. */ stars?: { got: number; of: number; secs: number } | null; /** On the race track, and since when. */ race?: { line: number; at: number } | null; /** All the way round, in seconds. */ lap?: { secs: number; line: number }; /** How long he was off the ground. */ air?: number; /** Something worth shouting about. */ stunt?: "hoop" | "goal"; busy?: string; /** Somebody tapped the bulletin board. */ board?: boolean; /** The phone took the graphics back. */ lost?: boolean; broke?: unknown; hear?: Noise; /** How small, how long or which note: whatever `foley.ts` says it means for that one. */ how?: number };
export type Playground = {
  set(o: { look: Look; herd?: string[]; visitors?: { u: string; mini: Mini; name?: string; habits?: Quirk[] }[]; /** What he's picked up, that anybody can see. */ habits?: Quirk[]; pals?: string[]; away?: boolean; /** How grown each of the herd is, 1 to 10. */ kin?: Record<string, number>; /** What they've been called, for the signs over their heads. */ named?: Record<string, string>; /** How much Moon Dust he's got, 0 to 1. Left out for somebody else's. */ glow?: number }): Promise<void>;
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
  /** The thing they're holding: turned, resized, painted ("" for how it comes) or put away. */
  tweak(o: { turn?: number; size?: number; gone?: boolean; paint?: string }): void;
  /** What a finger draws next: one of LINES, or "" for nothing. */
  draw(k: string): void;
  /** The line they're holding. `brush` is the note a tap on a stone gives it, or -1 to go up by one. */
  line(o: { paint?: string; gone?: boolean; tune?: string; brush?: number }): void;
  /** He rolls along a path. With no number he picks, and he likes the ones that sing. */
  ride(i?: number): void;
  /** Take the wheel, or let go. `u` is whose, when it's one that's visiting. */
  drive(on: boolean, u?: string): void;
  hop(): void;
  boost(on: boolean): void;
  beep(): void;
  /** Off a page that scrolls and onto the whole screen, or back. */
  wide(on: boolean): void;
  /** Far enough back to see all of it, or close again. */
  whole(): void;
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
  peek(): { inside: boolean; door: boolean; pieces: number; x: number; z: number; lift: number; doing: string; hidden: boolean; cast: string[]; things: number; calls: number; tris: number; ratio: number; textures: number; geometries: number; lines: number; stones: number; drive: { v: number; y: number; up: boolean; yaw: number; x: number; z: number } | null; eye: { yaw: number; pitch: number; dist: number }; waiting: number; every: number; programs: number };
  fire(): void;
  dispose(): void;
};
export function makePlayground(canvas: HTMLCanvasElement, opts: { on?(e: Told): void; bubble?: HTMLElement | null; /** Where the names of whoever's visiting go. */ tags?: HTMLElement | null; /** The ring that shows under a thumb while driving. */ stick?: HTMLElement | null; /** His wheel turning: how fast, 0 to 1, and on what. */ rolling?(v: number, on: string): void; calm?: boolean; mine?: boolean; sway?: boolean; scrolls?: boolean; dist?: number; up?: number; /** Leaves the house off, for a small window. */ houseless?: boolean; /** For a phone that's had trouble with it before. */ light?: boolean }): Promise<Playground>;
