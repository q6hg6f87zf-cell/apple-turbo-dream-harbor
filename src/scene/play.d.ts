import type { Clock } from "../lib/home/hours";
import type { Look } from "../lib/home/shape";
import type { Mini } from "../lib/home/shape";
import type { Mood } from "../app/chirps";
export type Told = { /** They want him for something and he's out of dust. */ asleep?: boolean; say?: string; mood?: Mood; who?: string; meet?: string; met?: string; found?: boolean; hiding?: boolean; pick?: number; k?: string; plot?: Look["things"]; busy?: string; /** Somebody tapped the bulletin board. */ board?: boolean; /** The phone took the graphics back. */ lost?: boolean; broke?: unknown; hear?: "boing" | "splash" | "pop" | "twang" | "whoosh" | "ding" | "thud" | "crackle" };
export type Playground = {
  set(o: { look: Look; herd?: string[]; visitors?: { u: string; mini: Mini }[]; pals?: string[]; away?: boolean; /** How grown each of the herd is, 1 to 10. */ kin?: Record<string, number>; /** How much Moon Dust he's got, 0 to 1. Left out for somebody else's. */ glow?: number }): Promise<void>;
  tell(command: string, to?: { x: number; z: number }): void;
  meet(id: string, best?: boolean): void;
  use(k: string): void;
  edit(on: boolean): void;
  add(k: string): void;
  /** What's on the bulletin board, painted. */
  board(c: HTMLCanvasElement): void;
  tweak(o: { turn?: number; size?: number; gone?: boolean }): void;
  setStill(on: boolean): void;
  rest(on: boolean): void;
  /** The hour out there right now, 0 to 24. */
  hour(): number;
  time(c: Clock): void;
  view(o: { yaw?: number; pitch?: number; dist?: number }): void;
  pose(): Promise<void>;
  shot(w?: number, h?: number): Promise<Blob | null>;
  run(secs: number): void;
  peek(): { x: number; z: number; lift: number; doing: string; hidden: boolean; cast: string[]; things: number; calls: number; tris: number; ratio: number; waiting: number; every: number; programs: number };
  fire(): void;
  dispose(): void;
};
export function makePlayground(canvas: HTMLCanvasElement, opts: { on?(e: Told): void; bubble?: HTMLElement | null; calm?: boolean; mine?: boolean; sway?: boolean; scrolls?: boolean; dist?: number; up?: number; /** For a phone that's had trouble with it before. */ light?: boolean }): Promise<Playground>;
