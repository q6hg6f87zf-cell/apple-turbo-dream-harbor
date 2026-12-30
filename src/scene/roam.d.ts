import type { Quirk } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import type { Move } from "./mini.js";
/** How he's holding himself: which way he faces, how far he's tipped, whether he's sat down, how fast his wheel's going. */
export type Pose = { yaw: number; tilt: number; lean: number; nod: number; turn: number; squash: number; stretch: number; sit: number; roll: number; /** His shadow. None in the air. */ shade: number; /** How far over his antenna's bent, to the right as you see it. */ whip: number; /** And how far it's stretched. 1 is as it comes. */ long: number; /** Hooked over something to that side of it, or not. */ hook: number; /** Where his eyes are pointed, across and up. */ gaze: [number, number] };
export type Feeling = "happy" | "wide" | "hearts" | "stars" | "sleepy" | "wink" | "off" | "pulse" | "cross" | "dizzy" | "squint" | null;
/** What he's up to at the glass, as it happens. Places are on the page. */
export type AtGlass = "leap" | "bonk" | "hello" | "tink" | "notice" | "sigh" | "cloth" | "huff" | "rub" | "wipe" | "clean" | "proud" | "again" | "tune" | "enough" | "bye" | "home";
export type Spot = { x: number; y: number; tall: number; yaw: number };
export type Near = { begin(answer: (knocks: number[]) => { at: number[]; tune: boolean }): void; touch(x: number, y: number, down: boolean): void; knock(sec: number): void; mark(x: number, y: number): void; leave(): void; /** Draws the next bit of it. False once he's gone home. */ frame(dt: number, felt: { lean: number }): boolean; dispose(): void };
export type Roamer = { near(from: Spot, tell: (what: AtGlass, a?: number, b?: number) => Spot | void, opts?: { still?: boolean; sleepy?: boolean }): Promise<Near | null>; foot: number; lost: { on: boolean }; wear(look: Mini): Promise<void>; act(m: Move): void; /** Starts one of his habits. True once he has. */ habit(q: Quirk): Promise<boolean>; /** He's in the middle of one. */ readonly habited: boolean; /** Never mind. */ drop(): void; face(f: Feeling): void; dust(glow: number, now?: boolean): void; tip(): [number, number]; hook(): [number, number]; build(tall: number): [antenna: number, head: number]; draw(dt: number, pose: Pose, px: number): void; dispose(): void };
export const ROOM: number;
export function makeRoamer(canvas: HTMLCanvasElement, look: Mini): Promise<Roamer>;
