export type Spot = { x: number; y: number; r: number };
export type Stage = { a: Spot; b: Spot; front: number };
export function stageAt(w: number, h: number, swing: number, end?: number): Stage;
export const OURS: number[];
export const THEIRS: number[];
export type Arena = { drawn: boolean; set(v: { swing?: number; end?: number; last?: number }): void; jump(v: { swing?: number; end?: number; last?: number }): void; hit(ours: boolean, k?: number): void; skip(seconds: number): void; dispose(): void };
export function makeArena(canvas: HTMLCanvasElement, o?: { calm?: boolean; place?(s: Stage): void; ready?(): void }): Arena;
