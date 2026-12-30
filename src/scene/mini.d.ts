import type { Quirk } from "../lib/home/habits";
import type { Kit, Mini } from "../lib/home/shape";
export type Move = "hop" | "spin" | "wave" | "roll" | "flip" | "dance" | "zoom" | "nod" | "nap";
export type Stage = { wear(look: Mini): Promise<void>; act(move: Move): void; turn(yaw: number): void; setStill(on: boolean): void; /** One slow turn, ending the way he stands. */ round(): void; /** Which way he stands when nobody's turning him, from now on. */ stand(yaw: number): void; dispose(): void };
export function makeStage(canvas: HTMLCanvasElement, look: Mini, opts?: { calm?: boolean; /** Somebody tapped him. Says what he does about it. */ tapped?: () => Move; /** Which way he stands when nobody's turning him. Straight on, near enough, unless there's something on his back to see. */ rest?: number }): Promise<Stage>;
export function shoot(look: Mini, kind?: "face" | "full" | "stand" | "pack" | "wheel" | "back", px?: number, wanted?: () => boolean): Promise<string>;
export type PetStage = { wear(id: string, level: number): void; dispose(): void };
export function makePetStage(canvas: HTMLCanvasElement, id: string, level: number, opts?: { calm?: boolean }): Promise<PetStage>;
export function shootPet(id: string, level: number, px?: number, wanted?: () => boolean): Promise<string>;
export function shootBag(kit: Kit, px?: number, wanted?: () => boolean): Promise<string>;
/** Him in the middle of a habit. Five wide to four tall. */
export function shootHabit(q: Quirk, look: Mini, px?: number, wanted?: () => boolean): Promise<string>;
