// @ts-nocheck
// Georgie's antenna when it's got some give in it: it whips about as he moves, stretches, hooks over things and holds them. The rest of
// the time it's the straight one he was built with. It's worked out as a line through the middle, then wrapped in a tube.
import { T } from './mini.js';

const RINGS = 26, ROUND = 12, ROOT = -.08, WIDE = .0138, V = () => new T.Vector3();

export function makeWhip(mini) {
  const rod = mini.ant.children[0], top = mini.tip, own = rod.geometry, up = new T.Vector3(0, 1, 0);
  const P = new Float32Array(RINGS * ROUND * 3), N = new Float32Array(RINGS * ROUND * 3), I = [], line = Array.from({ length: RINGS }, V), peak = V(), a = V(), b = V(), c = V(), d = V();
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < ROUND; j++) { const k = i * ROUND + j, n = i * ROUND + (j + 1) % ROUND; I.push(k, k + ROUND, n, n, k + ROUND, n + ROUND); }
  const g = new T.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N]]) { const at = new T.BufferAttribute(v, 3); at.setUsage(T.DynamicDrawUsage); g.setAttribute(k, at); } g.setIndex(I); g.boundingSphere = new T.Sphere(V(), 9);
  let key = '';
  /** Wraps the tube round the line, and puts what's on the end of it on the end of it. */
  const wrap = (wide = WIDE) => {
    // Something square on to it to start from, carried along so it never twists.
    d.subVectors(line[1], line[0]).normalize(); b.set(0, 0, 1); if (Math.abs(d.z) > .9) b.set(1, 0, 0); b.addScaledVector(d, -b.dot(d)).normalize();
    for (let i = 0; i < RINGS; i++) {
      if (i) { d.subVectors(line[Math.min(RINGS - 1, i + 1)], line[i - 1]).normalize(); b.addScaledVector(d, -b.dot(d)).normalize(); } c.crossVectors(d, b); const u = i / (RINGS - 1), r = wide * (1 - .16 * u);
      for (let j = 0; j < ROUND; j++) { const w = j / ROUND * Math.PI * 2, x = Math.cos(w), y = Math.sin(w), k = (i * ROUND + j) * 3; a.set(b.x * x + c.x * y, b.y * x + c.y * y, b.z * x + c.z * y); N[k] = a.x; N[k + 1] = a.y; N[k + 2] = a.z; P[k] = line[i].x + a.x * r; P[k + 1] = line[i].y + a.y * r; P[k + 2] = line[i].z + a.z * r; }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; if (rod.geometry !== g) rod.geometry = g;
    top.position.copy(line[RINGS - 1]).addScaledVector(d, .02); top.quaternion.setFromUnitVectors(up, d);
    peak.copy(line[0]); for (const p of line) if (p.y > peak.y) peak.copy(p);
  };
  /** A bend, walked along a bit at a time. `turn(u)` is how far over it's gone by then. */
  const walk = (long, x, z, turn) => { const n = RINGS - 1, s = long / n; let px = 0, py = ROOT; line[0].set(0, ROOT, 0); for (let i = 1; i <= n; i++) { const w = turn((i - .5) / n); px += Math.sin(w) * s; py += Math.cos(w) * s; line[i].set(px * x, py, px * z); } };
  return {
    /** The highest bit of it, for hanging him by. It's in with the rest of the antenna. */
    peak,
    /** Bent over by `x` and `z` radians by the time it gets to the end. */
    bend(x, z, long = 1) { const k = `${x.toFixed(3)} ${z.toFixed(3)} ${long.toFixed(3)}`; if (k === key) return; key = k; const m = Math.hypot(x, z); if (m < .004 && Math.abs(long - 1) < .004) return this.off(k); const h = Math.min(m, 2.3); walk(.16 * long, m ? x / m : 1, m ? z / m : 0, (u) => h * u ** 1.35 * 1.25); wrap(WIDE / Math.sqrt(Math.max(1, long))); },
    /** Hooked over something off to one side (`x`, `z` says which way), and hanging off it. */
    hook(x, z, long) { key = ''; const curl = .27, all = .16 * long + curl, at = 1 - curl / all; walk(all, x, z, (u) => { const k = Math.max(0, (u - at) / (1 - at)); return Math.min(1, k * 1.5) * 2.55; }); wrap(WIDE / Math.sqrt(Math.max(1, long)) + .0015); },
    /** Reaching for somewhere: `to` is where, `along` the way it should be going when it gets there. Both as the antenna sees it. */
    reach(to, along, lift = .3) { key = ''; const p1 = c.set(0, ROOT + lift, 0).clone(), p2 = along.clone().multiplyScalar(-lift * .9).add(to), n = RINGS - 1, far = to.length(); for (let i = 0; i <= n; i++) { const u = i / n, q = 1 - u; line[i].set(0, ROOT, 0).multiplyScalar(q * q * q).addScaledVector(p1, 3 * q * q * u).addScaledVector(p2, 3 * q * u * u).addScaledVector(to, u * u * u); } wrap(WIDE / Math.sqrt(Math.max(1, far * 2.6)) + .0025); },
    /** Straight again, like it came. */
    off(k = '') { key = k; if (rod.geometry !== own) rod.geometry = own; top.position.set(0, .1, 0); top.quaternion.identity(); peak.set(0, .08, 0); },
    dispose() { this.off(); g.dispose(); },
  };
}
