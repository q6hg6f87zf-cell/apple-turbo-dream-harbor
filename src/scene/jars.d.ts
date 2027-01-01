import type { Mini } from "../lib/home/shape";
/** Somebody's best, hung in the sky at the height they got to. */
export type Mark = { y: number; name: string; me?: boolean };
export type Jars = {
  start(marks?: Mark[]): void; resume(): void; best: number; readonly paused: boolean; readonly state: "ready" | "on" | "over"; readonly quality: { k: number; calls: number; tris: number };
  peek(): { state: string; paused: boolean; y: number; top: number; L: number; R: number; tilt: number; turn: number; x: number; unit: number; flies: { x: number; y: number; at: [number, number] }[]; moths: { x: number; at: [number, number] }[]; star: { at: [number, number]; s: number } | null; steady: number; line: number; t: number };
  skip(y: number, more?: object): void; run(secs: number, dt?: number): void; art(): void; dispose(): void;
};
export function makeJars(canvas: HTMLCanvasElement, look: Mini, opts: {
  calm?: boolean; best?: number; marks?: Mark[]; onScore(n: number): void;
  /** Where the clear sky is between the height and the buttons, and how far down they come, so nobody's lantern goes behind them. */ hud?(): { left: number; right: number; bottom: number } | null;
  /** A loop's closed round something. */ onCatch?(c: { n: number; moths: number; star: boolean; both: boolean }): void;
  /** One's reached its jar: which of how many, and which side. */ onLand?(i: number, n: number, side: number): void;
  /** The first moth's turned up, or one's landed on a jar. */ onMoth?(landed: boolean): void;
  onPlace?(place: string): void; onWind?(side: number): void; onStar?(): void; onSteady?(on: boolean): void;
  /** He's gone past somebody's best, or (with nobody) his own. */ onPass?(name: string | null): void;
  /** He's sliding, or he's off. */ onSlip?(off: boolean): void; onPause?(): void; onEnd(score: number): void;
}): Promise<Jars>;
