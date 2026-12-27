import type { Move } from "./world.js";
export type Found = { id: "lantern" | "log" | "owl" | "fire" | "bush" | "tree" | "radio" | "tyrone" | "moon"; on?: boolean; pet?: string };
export type Woods = {
  /** `free` is the part of the screen nothing covers: left, top, right, bottom. */
  resize(w: number, h: number, free: [number, number, number, number]): void;
  step(dt: number): void;
  draw(): void;
  act(m: Move | "go"): void;
  tap(x: number, y: number): Found | null;
  ride(): void;
  lightAll(): void;
  headAt(): [number, number];
  look(x: number, y: number): void;
  orbit(dx: number, dy: number): void;
  hold(down: boolean): void;
  setStill(on: boolean): void;
  tune(ms: number): boolean;
  dispose(): void;
};
export function makeWoods(canvas: HTMLCanvasElement, opts: { calm: boolean }): Promise<Woods>;
