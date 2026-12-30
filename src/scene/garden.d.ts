import type { Look as Bed } from "../lib/home/garden";
import type { Mini } from "../lib/home/shape";
import type { Move } from "./mini.js";
import type { Feeling } from "./roam.js";
/** A bed by its number, or something else that's been touched. */
export type Touched = number | "georgie" | "vase" | "pond" | "air" | "brush" | "sky" | /** The moon gate itself. */ "gate" | /** They've come through it: the number's which side they're on. */ "side";
export type GardenStage = {
  set(s: { beds: (Bed | null)[]; /** Nothing, or one for every place in the orchard. */ trees?: (Bed | null)[]; vase: string[]; mine?: boolean }): void;
  /** Gets the phone ready to draw it, a bit at a time, then starts it moving. `step` hears how far along it is. False if `stop` said they'd gone. */
  open(o?: { stop?(): boolean; step?(k: number): void }): Promise<boolean>;
  focus(i: number | null): void; readonly focused: number | null;
  tool(k: "can" | null): void;
  /** One plant has a drink by itself. */
  drink(i: number): void;
  /** Standing on the path and looking anywhere: all the way round, and up. */
  gaze(on: boolean): void;
  /** Lights up the empty places: all of them, or only the ones a tree or a flower could go in. */
  invite(on: boolean, what?: "tree" | "flower" | null): void;
  /** Which side of the moon gate: 0 the garden, 1 the orchard. `pass` goes through it, and `orchard` gets it ready early. */
  readonly side: 0 | 1; pass(n: 0 | 1, step?: (k: number) => void): Promise<void> | null; orchard(): Promise<void>;
  /** The hour to show, or null for whatever it really is. */
  time(h: number | null): void; readonly hour: number;
  /** How much of the top and bottom something else is covering. */
  pad(top: number, bottom: number, right?: number): void; readonly cost: { tris: number; calls: number; sharp: number; programs: number };
  burst(i: number): void; sow(i: number): void; petals(i: number, colour: string): void; rain(then?: () => void): void;
  act(m: Move): void; face(f: Feeling): void; glow(k: number): void;
  spot(i: number): [number, number, number]; /** A clean picture of it, with nothing but the garden in. */ shot(w?: number, h?: number): Promise<Blob | null>; /** Georgie has something out of the basket. */ feed(k: string): void; snap(): string; skip(sec: number): void; dispose(): void;
};
export function makeGarden(canvas: HTMLCanvasElement, o: { look: Mini; glow?: number; calm?: boolean; easy?: boolean; /** Whether it's theirs to work in. */ mine?: boolean; touched?(what: Touched, i?: number): void; wet?(i: number): void; lost?(): void }): Promise<GardenStage>;
