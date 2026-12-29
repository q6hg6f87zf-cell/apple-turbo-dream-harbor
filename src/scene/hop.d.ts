import type { Mini } from "../lib/home/shape";
export type Landed = { skip: number; quick: number; kind: string };
export type Hop = { start(): void; leap(): void; readonly state: "ready" | "on" | "air" | "pull" | "over"; readonly quality: { k: number; calls: number; tris: number }; peek(): { state: string; at: number; next: number; score: number; night?: number }; dispose(): void };
export function makeHop(canvas: HTMLCanvasElement, look: Mini, opts: { calm?: boolean; onScore(n: number): void; onStar?(got: number): void; onLand?(l: Landed): void; onTether?(got: number, used: boolean): void; onLeap?(): void; /** The dark's started coming up behind him. */ onNight?(): void; onEnd(score: number): void }): Promise<Hop>;
export function makeSky(canvas: HTMLCanvasElement, opts?: { calm?: boolean }): { turn(i: number): void; dispose(): void };
