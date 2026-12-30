import type { Go } from "../lib/home/draws";
import type { Noise } from "../app/foley";
export type BallShow = {
  play(o: { draws: { nums: number[]; name: string | null }[]; beats: Go[]; clock(): number; onCall?(go: number, nums: number[]): void; onSay?(line: string, name?: string): void; onDone?(): void }): void;
  skip(): void;
  run(secs: number, fps?: number): void;
  peek(): { shot: string; calls: number; tris: number; k: number; in: number; lost: number; nan: boolean; cups: number[] };
  dispose(): void;
};
export function makeBalls(canvas: HTMLCanvasElement, o: { n?: number; k?: number; easy?: boolean; hear?(kind: Noise, n?: number): void; step?(far: number): void; stop?(): boolean }): Promise<BallShow | null>;
/** The colour a ball always is. */
export function hue(n: number): string;
