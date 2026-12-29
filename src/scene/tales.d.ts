import type { HabitId } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import type { Mood } from "../app/chirps";
type Noise = "boing" | "splash" | "pop" | "twang" | "whoosh" | "ding" | "thud" | "crackle";
export type TaleStage = {
  /** Part 0, 1 or 2 of where he got it. */
  play(part: number): void;
  /** Him doing it, as well as he can, for as long as anybody's watching. */
  show(knack: number): void;
  /** How much of the picture's behind words, 0 to 1 from the right and from the bottom. He's kept clear of it. */
  leave(right: number, bottom: number): void;
  run(secs: number): void;
  peek(): { on: number; going: boolean; show: boolean; calls: number; tris: number };
  dispose(): void;
};
/** Null when they'd gone before it was ready. `done` hears each time a part's finished. */
export function makeTale(canvas: HTMLCanvasElement, o: { id: HabitId; look: Mini; pal?: string; easy?: boolean; hear?(k: Noise): void; say?(m: Mood): void; done?(part: number): void; /** How far along it is, 0 to 1. */ step?(far: number): void }): Promise<TaleStage | null>;
/** Every habit with a story. */
export const TOLD: string[];
