import type { Mini } from "../lib/home/shape";
export type Move = "hop" | "spin" | "wave" | "roll" | "flip" | "dance" | "zoom" | "nod" | "nap";
export type Stage = { wear(look: Mini): Promise<void>; act(move: Move): void; turn(yaw: number): void; setStill(on: boolean): void; dispose(): void };
export function makeStage(canvas: HTMLCanvasElement, look: Mini, opts?: { calm?: boolean }): Promise<Stage>;
export function shoot(look: Mini, kind?: "face" | "full" | "pack", px?: number, wanted?: () => boolean): Promise<string>;
