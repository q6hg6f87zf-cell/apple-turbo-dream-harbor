import type { Quirk } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
/** Every one there is a play for. The tests hold it to the same list as the rules. */
export const PLAYS: string[];
/** Every critter he knows how to copy. */
export const COPIES: string[];
export type HabitStage = { show(q: Quirk, look: Mini): Promise<void>; setStill(on: boolean): void; dispose(): void };
