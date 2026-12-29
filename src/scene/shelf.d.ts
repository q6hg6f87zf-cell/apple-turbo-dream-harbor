import type { Kit, Look, Mini } from "../lib/home/shape";
export const SOLID: string[];
export const LAND: string[];
export const BUILT: string[];
export function shootItem(id: string, look: Mini, kit: Kit, px?: number, wanted?: () => boolean): Promise<string>;
export function makeShow(canvas: HTMLCanvasElement, id: string, o: { look: Mini; kit: Kit; porch: Look["porch"]; sky: Look["sky"]; home: Look["home"]; calm?: boolean; onZoom?(z: number): void }): Promise<{ near(on: boolean): void; zoom(z: number): void; pose(yaw: number, up?: number): void; dispose(): void }>;
export const CLOSEST: number;
