export type Arc = { a: [number, number]; b: [number, number]; w: number; color: string; glow?: number };
export type Globe = {
  resize(w: number, h: number): void;
  shift(x: number, y: number): void;
  flyTo(lat: number, lon: number, alt?: number, seconds?: number): void;
  look(lat: number, lon: number): void;
  /** Under 1 comes closer, over 1 backs off. */
  zoom(k: number): void;
  home(): void;
  readonly alt: number;
  readonly fit: number;
  level(): number;
  at(lat: number, lon: number, r?: number): [x: number, y: number, facing: number];
  setArcs(list: Arc[]): void;
  setLive(on: boolean): void;
  setStill(on: boolean): void;
  /** Daylight wherever you're looking. */
  setNoon(on: boolean): void;
  /** The spot in the middle of the view. */
  readonly aim: [lat: number, lon: number];
  step(dt: number, ms?: number): void;
  draw(): void;
  dispose(): void;
};
export function makeGlobe(canvas: HTMLCanvasElement, opts?: { calm?: boolean; onMove?(): void; onTouch?(): void }): Promise<Globe>;
export function sunAt(ms: number): [lat: number, lon: number];
