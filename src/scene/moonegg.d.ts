export type Part = "five" | "melt" | "egg" | "hatch" | "done";
/** How long each part takes, in seconds. */
export const MELTING: { in: number; spin: number; run: number; pull: number; rise: number; end: number };
export const HATCHING: { knock: number; creep: number; turn: number; burst: number; end: number };
export type MoonEgg = { /** Starts a part. `melt` and `hatch` say when they're over; the rest go on till they're told. */ play(part: Part, gold?: boolean): Promise<void>; /** Straight to the end of whatever's going on. */ skip(): void; hold(part: Part, at: number, gold?: boolean): void; dispose(): void };
/** `where` is the middle of it in page pixels, and half an egg's height. Throws where there's no WebGL. */
export function makeMoonEgg(canvas: HTMLCanvasElement, opts: { calm?: boolean; where(): { x: number; y: number; r: number }; /** The graphics card gave up. */ lost?(): void }): MoonEgg;
/** One on its own with nothing behind it, as a picture. */
export function shootEgg(part?: Part, px?: number): string;
