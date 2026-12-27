export type SceneView = "home" | "world" | "page" | "squad" | "tyrone" | "stories" | "you";
export type Move = "hop" | "spin" | "flip" | "wave" | "nod" | "cheer" | "dance" | "jets" | "lasso" | "juggle" | "burnout" | "bow";
export type World = {
  resize(w: number, h: number, wide: boolean, panel: number, home?: [number, number] | null, card?: number, desk?: number, title?: { x: number; y: number; w: number; h: number }, tallCard?: number): void;
  tapEarth(x: number, y: number): boolean;
  tapTitle(x: number, y: number): boolean | "moon";
  moon(what: string): void;
  step(dt: number): void;
  draw(): void;
  /** Feed it frame times. True means it lowered its resolution and needs a resize. */
  tune(ms: number): boolean;
  setView(v: SceneView): void;
  setLive(on: boolean): void;
  look(x: number, y: number): void;
  orbit(dx: number, dy: number): void;
  hold(down: boolean, vx?: number, vy?: number): void;
  /** Freeze the scene. Looking around and changing tabs still work. */
  setStill(on: boolean): void;
  /** The sky a member picked for their page. */
  setSky(name: string): void;
  go(): void;
  say(seconds: number): void;
  /** Where the top of his head is on screen, or `up` metres above it. */
  headAt(up?: number): [number, number];
  hit(x: number, y: number): boolean;
  dispose(): void;
  ty: { act(name: Move): void };
};
export function makeWorld(canvas: HTMLCanvasElement, opts: { calm: boolean; onProgress(p: number): void }): Promise<World>;
