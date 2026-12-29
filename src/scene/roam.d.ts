import type { Quirk } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import type { Move } from "./mini.js";
/** How he's holding himself: which way he faces, how far he's tipped, whether he's sat down, how fast his wheel's going. */
export type Pose = { yaw: number; tilt: number; lean: number; nod: number; turn: number; squash: number; stretch: number; sit: number; roll: number; /** His shadow. None in the air. */ shade: number };
export type Feeling = "happy" | "wide" | "hearts" | "stars" | "sleepy" | "wink" | "off" | "pulse" | null;
export type Roamer = { foot: number; lost: { on: boolean }; wear(look: Mini): Promise<void>; act(m: Move): void; /** Starts one of his habits. True once he has. */ habit(q: Quirk): Promise<boolean>; /** He's in the middle of one. */ readonly habited: boolean; /** Never mind. */ drop(): void; face(f: Feeling): void; dust(glow: number, now?: boolean): void; tip(): [number, number]; draw(dt: number, pose: Pose, px: number): void; dispose(): void };
export const ROOM: number;
export function makeRoamer(canvas: HTMLCanvasElement, look: Mini): Promise<Roamer>;
