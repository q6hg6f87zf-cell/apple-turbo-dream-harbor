import type { Mini } from "../lib/home/shape";
export type Run = { start(): void; readonly state: "ready" | "run" | "over"; jump(): void; move(d: number): void; peek(): { lane: number; y: number; things: [string, number, number][] }; dispose(): void };
export function makeRun(canvas: HTMLCanvasElement, look: Mini, opts: { calm?: boolean; onScore(n: number): void; onStar?(): void; onEnd(score: number): void }): Promise<Run>;
