import type { Kit, Mini } from "../lib/home/shape";
export const SOLID: string[];
export function shootItem(id: string, look: Mini, kit: Kit, px?: number, wanted?: () => boolean): Promise<string>;
export function makeShow(canvas: HTMLCanvasElement, id: string, o: { look: Mini; kit: Kit; calm?: boolean; onZoom?(z: number): void }): Promise<{ near(on: boolean): void; zoom(z: number): void; pose(yaw: number, up?: number): void; dispose(): void }>;
export const CLOSEST: number;
