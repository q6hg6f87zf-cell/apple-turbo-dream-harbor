/** Picking things up off a page and moving them: one finger moves, two turn and size, and the corner does both. */
export type Box = { x: number; y: number; s: number; r: number };
type P = [number, number];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Straight is easy to find: close enough counts. */
export const straighten = (r: number) => { const q = Math.round(r / (Math.PI / 2)) * (Math.PI / 2); return Math.abs(r - q) < 0.07 ? q : r; };
export function hands<T extends Box>(sizeOf: (t: T) => P, W: number, H: number) {
  /** A finger's place on the page, as this thing sees it: its own middle is 0,0 and it's never turned or scaled. */
  const inside = (t: T, [x, y]: P): P => {
    const [dx, dy] = [x - t.x, y - t.y];
    const [c, s] = [Math.cos(-t.r), Math.sin(-t.r)];
    return [(dx * c - dy * s) / t.s, (dx * s + dy * c) / t.s];
  };
  const on = (t: T, p: P, room: number) => { const [w, h] = sizeOf(t); const [x, y] = inside(t, p); const pad = room / t.s; return Math.abs(x) <= w / 2 + pad && Math.abs(y) <= h / 2 + pad; };
  /** Never so small it's lost, never so big it's all there is by a mile. */
  const big = (t: T, s: number) => { const [w, h] = sizeOf(t); const m = Math.max(w, h); return clamp(s, 40 / m, 2600 / m); };
  /** Where the corner handle is: bottom right, wherever that's got to. */
  const corner = (t: T): P => {
    const [w, h] = sizeOf(t);
    const [x, y] = [(w / 2) * t.s, (h / 2) * t.s];
    return [t.x + x * Math.cos(t.r) - y * Math.sin(t.r), t.y + x * Math.sin(t.r) + y * Math.cos(t.r)];
  };
  /** From how it was when the fingers landed, to where they are now. */
  const pinch = (t: T, from: P[], to: P[]): T => {
    if (from.length < 2 || to.length < 2) return { ...t, x: clamp(t.x + to[0][0] - from[0][0], 0, W), y: clamp(t.y + to[0][1] - from[0][1], 0, H) };
    const mid = (p: P[]) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
    const far = (p: P[]) => Math.max(1, Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));
    const lean = (p: P[]) => Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
    const [a, b] = [mid(from), mid(to)];
    return { ...t, x: clamp(t.x + b[0] - a[0], 0, W), y: clamp(t.y + b[1] - a[1], 0, H), s: big(t, t.s * (far(to) / far(from))), r: straighten(t.r + lean(to) - lean(from)) };
  };
  /** Dragging the corner: it follows the finger, so it turns and grows about its middle. */
  const pull = (t: T, p: P): T => {
    const [w, h] = sizeOf(t);
    return { ...t, s: big(t, (Math.hypot(p[0] - t.x, p[1] - t.y) * 2) / Math.hypot(w, h)), r: straighten(Math.atan2(p[1] - t.y, p[0] - t.x) - Math.atan2(h, w)) };
  };
  return { inside, on, big, corner, pinch, pull };
}
/** Down to the points that matter, so a long line takes up as little room as a short one. */
export function thin(p: number[], close = 1.4): number[] {
  if (p.length < 6) return p.map(Math.round);
  const keep = new Uint8Array(p.length / 2);
  keep[0] = keep[keep.length - 1] = 1;
  const work: P[] = [[0, keep.length - 1]];
  while (work.length) {
    const [a, b] = work.pop()!;
    const [ax, ay, bx, by] = [p[a * 2], p[a * 2 + 1], p[b * 2], p[b * 2 + 1]];
    const l = Math.hypot(bx - ax, by - ay);
    let far = close; let at = -1;
    for (let i = a + 1; i < b; i += 1) { const d = l < 0.01 ? Math.hypot(p[i * 2] - ax, p[i * 2 + 1] - ay) : Math.abs((bx - ax) * (ay - p[i * 2 + 1]) - (ax - p[i * 2]) * (by - ay)) / l; if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; work.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i >> 1]).map(Math.round);
}
