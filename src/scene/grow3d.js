// @ts-nocheck
// How a critter changes as it grows. Ten levels, and every one adds something you can see from across the playground:
//  2 bigger   3 a ruff   4 a collar and a moon charm   5 a fuller tail and a mane   6 its own constellation, lit up on its side
//  7 glowing feet, brighter eyes, and it lights the ground   8 motes that follow it round   9 a crest of moon crystal   10 all of it, an aurora mane and a crescent overhead
import { cap, co, col, halo, PI, slab, sp, T, to, tube } from './kit.js';

/** Each one's own light: the main colour, the second, and the leather on its collar. */
const LIGHT = {
  'porch-cat': ['#ffb03a', '#ff5a7a', '#7a2a1c'], 'snowshoe-hare': ['#9ad8ff', '#d8b0ff', '#2a5a9a'], 'static-raven': ['#8a7aff', '#4affea', '#4a2a7a'], 'creek-minnow': ['#5affd8', '#5aa8ff', '#1a6a7a'], 'whiskey-jack': ['#8ac8ff', '#ffd86a', '#a8342c'],
  porcupine: ['#ffb85a', '#ff7a4a', '#5a7a2a'], 'field-mouse': ['#ffd06a', '#ff9ac0', '#a83a4a'], ladybug: ['#ff5a6a', '#ffc84a', '#1c1424'], bumblebee: ['#ffd23a', '#ff9a3a', '#6a3a1a'], 'alley-fox': ['#ff9a3a', '#ffe08a', '#1a6a6a'],
  'creek-otter': ['#5ad8ff', '#7affb8', '#2a5a8a'], 'pine-marten': ['#b8ff6a', '#ffd25a', '#2a6a3a'], 'aurora-moth': ['#4affc0', '#ff6ae0', '#3a2a7a'], 'river-otter': ['#5ab8ff', '#8affea', '#a8542a'], 'great-horned-owl': ['#ffc04a', '#ff7a3a', '#7a2a1c'],
  'lynx-kit': ['#d8ff7a', '#ffb86a', '#6a2a6a'], 'lantern-bug': ['#e4ff5a', '#7affa8', '#5a2a3a'], 'porch-spider': ['#c08aff', '#ffe08a', '#2a1a4a'], 'creek-dragonfly': ['#4affe0', '#5a9aff', '#1a4a7a'], 'ridge-goat': ['#ffe6a0', '#8ad0ff', '#2a4a9a'],
  'black-wolf': ['#8ab0ff', '#d8e4ff', '#8a1c2a'], 'bull-moose': ['#ffa84a', '#7affc8', '#8a2a1c'], wolverine: ['#ff6a3a', '#ffd06a', '#3a5a2a'], 'northern-lights-fox': ['#5cffc8', '#c07aff', '#2a1c6a'], 'snowy-owl': ['#a8dcff', '#ffffff', '#2a4a8a'],
  'bone-hare': ['#9ac4ff', '#e0ccff', '#2a3a6a'], 'stag-beetle': ['#ff7a4a', '#ffd86a', '#5a1c1a'], 'antenna-wisp': ['#8af0ff', '#d0a0ff', '#3a5a9a'], 'tiger-beetle': ['#3affb0', '#ffb43a', '#1a4a5a'], 'moon-jelly': ['#a894ff', '#6adcff', '#4a3a9a'], 'little-moon': ['#ffe08a', '#ffb0c8', '#8a5a1a'],
};
/** Bodies the family builders don't describe: which part it's on, its middle, its size, and where the top of the head is. */
const OWN = {
  'creek-minnow': { c: [0, 0, 0], R: [.08, .12, .24], top: ['body', 0, .11, .12], s: .55, fin: true }, ladybug: { c: [0, 0, 0], R: [.17, .17, .19], top: ['head', 0, .09, .06], s: .5, dome: true }, bumblebee: { c: [0, 0, -.03], R: [.16, .155, .2], top: ['head', 0, .085, .05], s: .5 },
  'aurora-moth': { c: [0, .01, .02], R: [.06, .06, .16], top: ['body', 0, .07, .13], s: .42 }, 'lantern-bug': { c: [0, .03, .06], R: [.1, .09, .1], top: ['head', 0, .085, .04], s: .42 }, 'porch-spider': { c: [0, .05, -.16], R: [.145, .135, .165], top: ['head', 0, .085, 0], s: .45, dome: true }, 'creek-dragonfly': { c: [0, 0, .04], R: [.07, .075, .11], top: ['head', 0, .055, .02], s: .36 },
  'stag-beetle': { c: [0, .05, -.06], R: [.165, .12, .22], top: ['body', 0, .14, .12], s: .5, dome: true }, 'antenna-wisp': { c: [0, 0, 0], R: [.17, .19, .16], top: ['body', 0, .18, 0], s: .6 }, 'tiger-beetle': { c: [0, .04, -.1], R: [.14, .1, .23], top: ['head', 0, .08, .02], s: .46, dome: true }, 'moon-jelly': { c: [0, 0, 0], R: [.27, .27, .27], top: ['body', 0, .27, 0], s: .8 }, 'little-moon': { c: [.02, 0, 0], R: [.2, .24, .07], top: ['body', .02, .27, 0], s: .75 },
};
export const lightOf = (kind) => LIGHT[kind] ?? LIGHT['little-moon'];

let stone = null;
/** Moon crystal: lit from inside, and brighter where it turns away from you. */
const gem = () => stone ??= (() => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .05, flatShading: true, envMapIntensity: 1.8 }); m.userData.own = 'gem'; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat ed=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),1.6);totalEmissiveRadiance+=vColor*(.55+1.5*ed);'); }; m.customProgramCacheKey = () => 'gem'; return m; })();
const rnd = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const num = (k) => [...k].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1;
/** A tuft that leans the way it's pointed. */
const tuft = (r, h) => { const g = co(r, h, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / h + .5; p.setZ(i, p.getZ(i) - u * u * h * .32); } g.computeVertexNormals(); return g; };
/** A little four-pointed star. */
const spark = (R) => { const q = new T.Shape(), k = R * .16; q.moveTo(0, R * 1.25); q.quadraticCurveTo(k, k, R * .8, 0); q.quadraticCurveTo(k, -k, 0, -R * 1.25); q.quadraticCurveTo(-k, -k, -R * .8, 0); q.quadraticCurveTo(-k, k, 0, R * 1.25); return q; };
const moonShape = (R) => { const s = new T.Shape(); s.absarc(0, 0, R, PI * .3, PI * 1.7, false); s.absarc(R * .5, 0, R * .8, PI * 1.62, PI * .38, true); return s; };

// ---- things that move by themselves ----
export const drift = { t: { value: 0 }, px: { value: 300 } };
const size = new T.Vector2();
/** A handful of lights going round. Worked out on the graphics card, so a whole herd of them costs nothing. */
function motes(n, r, h, a, b, big) {
  const q = new T.BufferGeometry(), A = new Float32Array(n * 4), R = rnd(n * 97 + 3); for (let i = 0; i < A.length; i++) A[i] = R();
  q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('a', new T.BufferAttribute(A, 4));
  const o = new T.Points(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: drift.t, px: drift.px, c1: { value: col(a) }, c2: { value: col(b) }, r: { value: r }, h: { value: h }, z: { value: big } },
    vertexShader: 'attribute vec4 a;uniform float t,r,h,px,z;uniform vec3 c1,c2;varying vec3 c;varying float f;void main(){float g=a.x*6.2832+t*(.35+.5*a.y)*(a.w>.5?1.:-1.);float q=r*(.78+.45*a.z);vec3 p=vec3(cos(g)*q,h*(.08+a.w*.95)+sin(t*(.7+a.x)+a.y*9.)*h*.07,sin(g)*q);c=mix(c1,c2,a.z);f=.4+.6*sin(t*(1.6+2.*a.y)+a.x*20.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(2.,z*(.5+1.1*a.y*a.y)*px*projectionMatrix[1][1]/-v.z);}',
    fragmentShader: 'varying vec3 c;varying float f;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);if(d>1.)discard;float s=max(0.,1.-abs(u.x*u.y)*26.)*pow(1.-d,3.);gl_FragColor=vec4(mix(c,vec3(1.),clamp(pow(1.-d,9.)+s*.6,0.,1.)),(pow(1.-d,3.5)*.8+s*.8)*max(0.,f));}' }));
  o.onBeforeRender = (gl) => { drift.px.value = gl.getDrawingBufferSize(size).y / 2; }; o.frustumCulled = false; o.renderOrder = 5; o.userData.live = true; return o;
}
/** Ribbons of northern lights, streaming off a back or a tail. `path` goes from where they start to where they end. */
function aurora(path, wide, a, b, n = 3) {
  const cu = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))), g = new T.Group(), N = 26;
  for (let k = 0; k < n; k++) {
    const P = [], V = [], I = [], v = new T.Vector3(), side = (k - (n - 1) / 2) * wide * .55;
    for (let i = 0; i <= N; i++) { const u = i / N; cu.getPointAt(u, v); for (const e of [0, 1]) { P.push(v.x + side * (1 + u), v.y, v.z); V.push(u, e); } if (i < N) { const p = i * 2; I.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(V, 2)); q.setIndex(I);
    const m = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: drift.t, c1: { value: col(a) }, c2: { value: col(b) }, w: { value: wide }, k: { value: k * 2.1 } },
      vertexShader: 'uniform float t,w,k;varying vec2 u;void main(){u=uv;vec3 p=position;float g=uv.x;float s=sin(g*5.-t*2.1+k)*g;p.x+=s*w*.55;p.y+=uv.y*w*(2.3+.8*sin(g*7.+t*1.3+k))*(1.-g*.3)*smoothstep(0.,.10,g+.05)+cos(g*4.-t*1.7+k)*w*.25*g;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float t,k;uniform vec3 c1,c2;varying vec2 u;void main(){float r=.62+.38*sin(u.x*22.+t*1.2+k*3.+sin(u.x*61.)*.8);float a=pow(1.-u.y,1.15)*smoothstep(0.,.04,u.y+.02)*smoothstep(0.,.07,u.x+.02)*(1.-pow(u.x,2.))*r;gl_FragColor=vec4(mix(c1,c2,clamp(u.y*1.1+u.x*.35,0.,1.))*1.5,a*.95);}' }));
    m.frustumCulled = false; m.renderOrder = 5; g.add(m);
  }
  g.userData.live = true; return g;
}

/**
 * Called by every critter just before it's put together. `b` is the creature so far, `m` its materials. Hands back what to do once
 * it's built: hang the parts that move by themselves, and keep them moving.
 */
export function grow(b, kind, lv, m) {
  if (lv < 2 || !LIGHT[kind]) return null;
  const [g1, g2, hide] = LIGHT[kind], A = b.A ?? OWN[kind]; if (!A) return null;
  const { fur, gloss, lit } = m, R = rnd(num(kind)), [cx, cy, cz] = A.c, [rx, ry, rz] = A.R, s = A.s, quad = A.fam === 'quad', bird = A.fam === 'bird', on = 'body';
  const long = b.add && A.len ? A.len : .015;
  /** A spot on its side, just above the fur. `u` runs tail to nose, `v` runs belly to back. */
  const skin = (x, u, v, off = 1) => { const w = Math.sqrt(Math.max(.05, 1 - u * u - v * v)), n = Math.hypot(w / rx, v / ry, u / rz), up = long * off; return [cx + x * (w * rx + w / rx / n * up), cy + v * ry + v / ry / n * up, cz + u * rz + u / rz / n * up]; };
  /** Repaints a part of it, spot by spot: `f` gets where the spot is and hands back [colour, how much, glow, longer or shorter]. */
  const v3 = new T.Vector3(), paint = (j, f) => { for (const x of b.g[j]?.children ?? []) { if (!x.isMesh) continue; const q = x.geometry, C = q.attributes.color, X = q.attributes.uv; if (!C || !X || x.material.isMeshBasicMaterial || x.material.userData.own === 'ink') continue; x.updateMatrix(); const k = new T.Color(); for (let i = 0; i < C.count; i++) { const r = f(v3.fromBufferAttribute(q.attributes.position, i).applyMatrix4(x.matrix)); if (!r) continue; k.fromBufferAttribute(C, i).lerp(col(r[0]), r[1]); C.setXYZ(i, k.r, k.g, k.b); X.setXY(i, X.getX(i) * (r[3] ?? 1), Math.max(X.getY(i), r[2] ?? 0)); } } };
  const soft = (n) => sp(1, n);
  // 3: a ruff, and it only gets grander.
  if (lv >= 3 && (quad || bird)) { const [nx, ny, nz] = A.neck, r = A.neckR, k = 1 + (lv - 3) * .022; b.add(on, soft(22), A.ruff, nx, ny - r * .1, nz + (bird ? 0 : s * .012), [quad ? -.55 : 0, 0, 0], [r * 1.06 * k, r * .98 * k, r * .52 * k], { len: 1.7 + (lv - 3) * .16 }); }
  // 4: a collar, and a moon on it.
  if (lv >= 4) {
    const shine = lv >= 7, tag = shine ? g1 : '#ffd66a', M = { m: shine ? lit : gloss };
    if (quad || bird) { const [ry0, rz0, tip, r0] = A.ring, r = r0 + long * .55, fy = ry0 - r * Math.cos(tip), fz = rz0 - r * Math.sin(tip); b.add(on, to(r, s * .02, PI * 2, 40), hide, 0, ry0, rz0, [tip, 0, 0], 1, { m: gloss }).add(on, to(r + s * .004, s * .0065, PI * 2, 40), '#ffcf6a', 0, ry0, rz0, [tip, 0, 0], 1, { m: gloss }).add(on, slab(moonShape(s * .05), s * .014, s * .006), tag, 0, fy - s * .045, fz + s * .022, [-.15, 0, -.35], 1, M); }
    else if (kind !== 'little-moon') b.add(on, tube([skin(-1, .2, .1, 1), skin(-1, .2, .75, 1.2), [cx, cy + ry + long * 1.2, cz + rz * .2], skin(1, .2, .75, 1.2), skin(1, .2, .1, 1)], s * .016, 20, 7), hide, 0, 0, 0, [0, 0, 0], 1, { m: gloss }).add(on, slab(moonShape(s * .06), s * .014, s * .006), tag, cx, cy + ry + s * .06, cz + rz * .2, [-.4, 0, -.35], 1, M);
  }
  // 5: a mane down its back, and a tail to be proud of.
  if (lv >= 5) {
    if (quad) { b.add(on, soft(18), A.coat, 0, cy + ry * .82, cz + rz * .18, [.06, 0, 0], [rx * .3, ry * .3, rz * .82], { len: 2.1 + (lv - 5) * .16 }); if (b.p.tail) b.p.tail.scale.setScalar(1.08 + (lv - 5) * .035); }
    if (bird) { for (const x of [-2, -1, 0, 1, 2]) b.add('tail', soft(10), x % 2 ? A.ruff : A.coat, x * .05 * s, -.06 * s, -.2 * s, [1.05, x * .17, 0], [.03 * s, .25 * s, .012], { len: .5 }); for (const x of [-1, 0, 1]) b.add('head', soft(8), A.coat, x * .03 * s, A.top[2] + s * .03, -s * .05, [-.7, 0, -x * .4], [s * .016, s * .085, s * .012], { len: .5 }); }
    if (A.dome) for (let i = 0; i < 5; i++) { const u = .55 - i * .27, w = Math.sqrt(1 - u * u); b.add(on, co(s * .034, s * (.12 + .02 * (lv - 5)), 7), g2, cx, cy + ry * w + s * .04, cz + u * rz, [-.55, 0, 0], 1, { m: gloss }); }
  }
  // 6: its own constellation. The same one every time, because it's this animal's.
  if (lv >= 6) {
    const n = 6 + Math.floor((lv - 6) * .8), pts = Array.from({ length: n }, (_, i) => [.6 - i / (n - 1) * 1.25 + (R() - .5) * .1, (A.dome ? .5 : bird ? .1 : .3) + Math.sin(i * 1.9 + R() * 2) * .27]);
    for (const x of [-1, 1]) {
      pts.forEach(([u, v], i) => { const p = skin(x, u, v, 1.1), big = i % 3 ? 1 : 1.7; b.add(on, slab(spark(s * .034 * big), s * .004, 0), i % 3 ? g1 : '#ffffff', ...p, [0, x * (PI / 2 - u * .9), 0], 1, { m: lit }); });
      for (let i = 1; i < n; i++) { const [p, q] = [pts[i - 1], pts[i]]; b.add(on, tube([skin(x, p[0], p[1], 1.02), skin(x, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 1.05), skin(x, q[0], q[1], 1.02)], s * .0036, 8, 5), g1, 0, 0, 0, [0, 0, 0], 1, { m: lit }); }
    }
  }
  // 7: the light gets into its coat. Feet first, then the tips of things, then everywhere.
  if (lv >= 7) {
    const k = (lv - 6) / 4, up = (y, a, z) => Math.min(1, Math.max(0, (y - a) / (z - a)));
    if (quad) { for (const n of ['a', 'b', 'c', 'd']) paint(n, (v) => { const q = up(-v.y, A.lg * .1, A.lg * .95); return [g1, q * .62, q * (.42 + .42 * k)]; }); paint('head', (v) => { const q = up(v.y, A.hr * 1.3, A.hr * 2.6); return [g2, q * .75, q * (.3 + .6 * k)]; }); for (const n of ['el', 'er']) paint(n, (v) => { const q = up(v.y, A.hr * .35, A.hr * 1.5); return [g2, q * .8, q * k]; }); paint('tail', (v) => { const q = up(Math.hypot(v.y, v.z), .12 * s, .52 * s); return [q > .78 ? g2 : g1, q * .6, q * q * (.18 + .26 * k)]; }); if (lv >= 8) paint(on, (v) => { const q = up(v.y, cy + ry * .55, cy + ry * 1.25) * (.5 + .5 * Math.sin(v.z * 14 / s + v.x * 5)); return [g1, q * .6 * k, q * .5 * k]; }); }
    if (bird) { for (const n of ['wl', 'wr']) paint(n, (v) => { const q = up(-v.y, .06 * s, .3 * s); return [v.y < -.2 * s ? g2 : g1, q * .7, q * (.35 + .45 * k)]; }); paint('tail', (v) => { const q = up(-v.z, .1 * s, .42 * s); return [g1, q * .85, q * (.4 + .5 * k)]; }); if (lv >= 9) paint('head', (v) => { const q = up(v.y, A.top[2] * .7, A.top[2] * 1.3); return [g1, q * .6, q * .4]; }); }
    if (!quad && !bird) for (const n of Object.keys(b.g)) paint(n, (v) => { const q = up(Math.sin(v.z * 26 / s + v.y * 17 / s + v.x * 6), .45, 1); return [g1, q * .55 * k, q * .7 * k]; });
  }
  // 9: a crest of moon crystal.
  if (lv >= 9) {
    const [j, x0, y0, z0] = A.top, big = lv >= 10 ? 1.25 : 1;
    for (const [i, x] of [0, -1, 1, -2, 2].entries()) { if (i > 2 && lv < 10) break; const h = s * (.17 - Math.abs(x) * .035) * big; b.add(j, new T.CylinderGeometry(0, s * .026 * big, h * .8, 5), i % 2 ? g1 : g2, x0 + x * s * .042, y0 + h * .42 - Math.abs(x) * s * .012, z0 - Math.abs(x) * s * .016, [-.28, i, -x * .26], 1, { m: gem }).add(j, new T.CylinderGeometry(s * .026 * big, 0, h * .24, 5), i % 2 ? g1 : g2, x0 + x * s * .042, y0 - h * .06 - Math.abs(x) * s * .012, z0 - Math.abs(x) * s * .016, [-.28, i, -x * .26], 1, { m: gem }); }
  }
  return (o) => {
    const live = [], body = b.p.body, tall = cy + ry;
    if (lv >= 7) { o.light ??= g1; const h = halo(g1, s * (1.5 + (lv - 7) * .2), .16 + (lv - 7) * .035); h.position.set(cx, cy, cz - rz * .6); h.renderOrder = -1; body.add(h); }
    if (lv >= 8) { const q = motes(9 + (lv - 8) * 9, Math.max(rx, rz) * 1.2 + s * .16, tall + s * .4, g1, g2, s * .05); q.position.set(cx, Math.max(-.05, cy - ry - s * .1), cz); body.add(q); }
    if (lv >= 10) {
      const top = cy + ry * .9; body.add(aurora(quad || bird ? [[0, A.neck[1] + A.neckR * .7, A.neck[2]], [0, top + s * .06, cz - rz * .25], [0, top + s * .1, cz - rz * 1.1], [0, top + s * .3, cz - rz * 1.9 - s * .3]] : [[cx, cy + ry * .75, cz], [cx, cy + ry * .8, cz - rz * .8 - s * .1], [cx, cy + ry * 1.0, cz - rz * 1.5 - s * .3]], s * .19, g1, g2, 3));
      const [j, x0, y0, z0] = A.top, c = new T.Mesh(slab(moonShape(s * .1), s * .022, s * .01), new T.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false })), g = new T.Group(); c.rotation.z = -.35; g.add(c, halo(g1, s * .62, .55)); g.position.set(x0, y0 + s * .36, z0 - s * .03); b.p[j].add(g); live.push((t) => { g.position.y = y0 + s * .36 + Math.sin(t * 1.5) * s * .02; c.rotation.y = Math.sin(t * .8) * .6; });
    }
    return (t) => { drift.t.value = t; for (const f of live) f(t); };
  };
}
void cap;
