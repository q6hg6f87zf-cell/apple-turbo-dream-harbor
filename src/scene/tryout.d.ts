import type { Piece } from "../lib/home/house";
import type { Look } from "../lib/home/shape";
export const WITHIN: string[];
export const WITHOUT: string[];
export type Tryout = {
  /** Their own place with this one thing changed ("furn:couch"), or as it is ("furn:"). False if something else was asked for meanwhile. */
  show(look: Look, id: string): Promise<boolean>;
  readonly now: string;
  setStill(on: boolean): void;
  /** Where the new piece is standing, or the new thing in the yard, so putting it there for real puts it in the same place. */
  piece(): Piece | null;
  spot(): { x: number; z: number } | null;
  run(secs: number): void;
  peek(): Record<string, unknown>;
  dispose(): void;
};
export function makeTryout(canvas: HTMLCanvasElement, o?: { tag?: HTMLElement | null; calm?: boolean; easy?: boolean; /** How many pixels at the top have buttons over them. */ pad?: () => number; broke?(e: unknown): void }): Promise<Tryout>;
