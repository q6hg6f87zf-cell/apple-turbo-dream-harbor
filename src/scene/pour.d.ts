import type { Mini } from "../lib/home/shape";
import type { Move } from "./mini.js";
import type { Feeling } from "./roam.js";
export type PourStage = { start(from: number, full: number): void; pour(on: boolean): void; level(k: number): void; sway(k: number): void; readonly flowing: boolean; done(): void; act(m: Move): void; face(f: Feeling): void; on(f: (what: "wake") => void): () => void; snap(): string; skip(sec: number): void; dispose(): void };
export function makePour(canvas: HTMLCanvasElement, look: Mini, opts?: { calm?: boolean; /** His own jar, not yours. */ tyrones?: boolean; easy?: boolean }): Promise<PourStage>;
