import type { House } from "../lib/home/house";
import type { Kit, Mini } from "../lib/home/shape";
import type { Move } from "./mini";
export type Pane = { act(m: Move): void; setStill(on: boolean): void; run(secs: number): void; dispose(): void };
export function makeWindow(canvas: HTMLCanvasElement, o: { mini: Mini; kit: Kit; home: House; id: string; calm?: boolean; tapped?: () => Move; /** What's covered at the top and the bottom, in pixels. */ pad?: () => [number, number] }): Promise<Pane>;
