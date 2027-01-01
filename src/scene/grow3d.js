// @ts-nocheck
// How a critter changes as it grows. Ten levels, and every one adds something you can see from across the playground:
//  2 bigger   3 a ruff   4 a collar and a moon charm   5 a fuller tail and a mane   6 its own constellation, lit up on its side
//  7 glowing feet, brighter eyes, and it lights the ground   8 a few slow sparks that follow it round   9 a crown of moonstones, floating
//  10 the crown in gold, and an eclipse standing behind it with the northern lights coming off its edge
import { cap, co, col, halo, PI, slab, sp, T, to, tube } from './kit.js';

/** Each one's own light: the main colour, the second, and the leather on its collar. */
const LIGHT = {
  'porch-cat': ['#ffb03a', '#ff5a7a', '#7a2a1c'], 'snowshoe-hare': ['#9ad8ff', '#d8b0ff', '#2a5a9a'], 'static-raven': ['#8a7aff', '#4affea', '#4a2a7a'], 'creek-minnow': ['#5affd8', '#5aa8ff', '#1a6a7a'], 'whiskey-jack': ['#8ac8ff', '#ffd86a', '#a8342c'],
  porcupine: ['#ffb85a', '#ff7a4a', '#5a7a2a'], 'field-mouse': ['#ffd06a', '#ff9ac0', '#a83a4a'], ladybug: ['#ff5a6a', '#ffc84a', '#1c1424'], bumblebee: ['#ffd23a', '#ff9a3a', '#6a3a1a'], 'alley-fox': ['#ff9a3a', '#ffe08a', '#1a6a6a'],
  'creek-otter': ['#5ad8ff', '#7affb8', '#2a5a8a'], 'pine-marten': ['#b8ff6a', '#ffd25a', '#2a6a3a'], 'aurora-moth': ['#4affc0', '#ff6ae0', '#3a2a7a'], 'river-otter': ['#5ab8ff', '#8affea', '#a8542a'], 'great-horned-owl': ['#ffc04a', '#ff7a3a', '#7a2a1c'],
  'lynx-kit': ['#d8ff7a', '#ffb86a', '#6a2a6a'], 'lantern-bug': ['#e4ff5a', '#7affa8', '#5a2a3a'], 'porch-spider': ['#c08aff', '#ffe08a', '#2a1a4a'], 'creek-dragonfly': ['#4affe0', '#5a9aff', '#1a4a7a'], 'ridge-goat': ['#ffe6a0', '#8ad0ff', '#2a4a9a'],
  beaver: ['#ffb45a', '#7ae0ff', '#2a5a6a'], platypus: ['#4ae0e0', '#ffb07a', '#2a3a6a'], reindeer: ['#9ae4ff', '#ffd0e0', '#8a1c2a'], 'mountain-lion': ['#ffd27a', '#a8c4ff', '#3a2a5a'],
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
/** Several shapes in one, each with its own colour, so a whole crown is a single thing to draw. */
function fuse(list) {
  const P = [], N = [], C = [], I = [], m4 = new T.Matrix4(), v = new T.Vector3(), n3 = new T.Matrix3(), e = new T.Euler(), k = new T.Color(); let at = 0;
  for (const [g, c, x, y, z, r = [0, 0, 0], sc = 1] of list) {
    m4.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(e.set(...r)), Array.isArray(sc) ? new T.Vector3(...sc) : new T.Vector3(sc, sc, sc)); n3.getNormalMatrix(m4); k.set(c); const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); C.push(k.r, k.g, k.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + at); else for (let i = 0; i < p.count; i++) I.push(i + at); at += p.count; g.dispose();
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); o.setIndex(I); return o;
}
/** A cut stone, longer than it's wide. */
const cut = (r) => { const g = new T.SphereGeometry(r, 6, 4); g.scale(1, 1.55, 1); return g; };
let gilt = null;
const gold = () => gilt ??= (() => { const m = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, metalness: .9, roughness: .2, emissive: '#3a2208', emissiveIntensity: .5, envMapIntensity: 1.6 }); m.userData.own = 'gilt'; return m; })();
/** A crown that floats a finger above its head. Moonstones to begin with, then all of it in gold with a crescent at the front. */
function crown(r, a, b, full) {
  const g = new T.Group(), n = full ? 7 : 5, stones = [], metal = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * PI * 2, x = Math.sin(t) * r, z = Math.cos(t) * r;
    if (!full) { /* A plain silver circlet, with the stones sat on it. */ if (!i) metal.push([to(r, r * .045, PI * 2, 48), '#dfe9ff', 0, 0, 0, [PI / 2, 0, 0]]); metal.push([to(r * (i ? .13 : .19), r * .03, PI * 2, 18), '#f2f6ff', x * 1.04, r * .03, z * 1.04, [0, t, 0]]); stones.push([cut(r * (i ? .1 : .15)), i % 2 ? a : b, x * 1.05, r * .03, z * 1.05, [0, t, 0]]); continue; }
    if (!i) continue; // The crescent goes there.
    // A pointed arch, broad at the band and leaning out a touch, with a stone sat right on the tip.
    const tall = r * (i % 2 ? .38 : .54); metal.push([co(r * .2, tall, 14), '#ffc25a', x * 1.02, r * .1 + tall / 2, z * 1.02, [Math.cos(t) * .12, t, -Math.sin(t) * .12], [1, 1, .42]]); stones.push([cut(r * .075), i % 2 ? a : b, x * 1.08, r * .1 + tall + r * .06, z * 1.08]);
  }
  if (full) {
    const band = new T.CylinderGeometry(r * 1.01, r, r * .22, 48, 1, true), inside = new T.CylinderGeometry(r * .97, r * .96, r * .22, 48, 1, true).scale(-1, 1, 1); inside.computeVertexNormals();
    metal.push([band, '#ffb84e', 0, r * .02, 0], [inside, '#c98428', 0, r * .02, 0], [to(r * 1.01, r * .034, PI * 2, 48), '#ffdf98', 0, r * .13, 0, [PI / 2, 0, 0]], [to(r * 1.0, r * .034, PI * 2, 48), '#ffdf98', 0, -r * .09, 0, [PI / 2, 0, 0]], [slab(moonShape(r * .3), r * .07, r * .03), '#ffe3a4', 0, r * .46, r * 1.05, [-.1, 0, PI / 2]]);
    for (let i = 0; i < 14; i++) { const t = (i + .5) / 14 * PI * 2; stones.push([sp(r * .042, 8), i % 2 ? a : '#ffffff', Math.sin(t) * r * 1.03, r * .02, Math.cos(t) * r * 1.03]); } stones.push([cut(r * .1), b, 0, r * .5, r * 1.08]);
  }
  g.add(new T.Mesh(fuse(stones), gem())); if (metal.length) g.add(new T.Mesh(fuse(metal), gold())); return g;
}
/**
 * An eclipse, always face on however you're looking at it, so it never turns into a flat sheet. A thin bright ring, wider on one side the
 * way a crescent is, with the northern lights coming softly off the top of it and a few stars caught in the edge.
 */
function eclipse(R, back, a, b) {
  const q = new T.PlaneGeometry(1, 1), m = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: drift.t, R: { value: R }, bk: { value: back }, c1: { value: col(a).convertLinearToSRGB() }, c2: { value: col(b).convertLinearToSRGB() } },
    vertexShader: 'uniform float R,bk;varying vec2 u;void main(){u=position.xy*2.*1.75;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);float k=length(modelMatrix[0].xyz);vec3 e=normalize(v.xyz);v.xyz+=e*bk*k;v.xy+=position.xy*2.*1.75*R*k;gl_Position=projectionMatrix*v;}',
    fragmentShader: `varying vec2 u;uniform float t;uniform vec3 c1,c2;float h(float n){return fract(sin(n*91.7)*4381.3);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
void main(){float d=length(u),an=atan(u.x,u.y);float side=.5+.5*cos(an-.7);float w=mix(.010,.070,side*side);float ring=smoothstep(w+.012,w*.25,abs(d-1.))*(.25+.95*side);
float up=smoothstep(-.35,.75,u.y/max(d,.001));float ray=.45+.55*n1(an*7.+t*.25)*(.55+.9*n1(an*19.-t*.5));float reach=.10+.52*up*ray;float lights=d>1.?exp(-(d-1.)/reach*2.4)*(.12+.88*up)*ray:0.;
float glow=exp(-abs(d-1.)*9.)*.34*(.3+.7*side);float inner=d<1.?pow(d,7.)*.20*(.35+.65*side):0.;
float st=0.;for(int i=0;i<5;i++){float f=float(i),g=.7+(f-2.)*.62+.05*sin(t*.3+f);vec2 p=u-vec2(sin(g),cos(g))*(1.+.0*f);float z=(.030+.026*h(f+2.))*(.75+.25*sin(t*(1.1+f*.3)+f*4.));vec2 q=abs(p)/z;st+=max(0.,1.-q.x*q.y*1.6-dot(q,q)*.045)*step(max(q.x,q.y),4.5)*exp(-length(q)*.55)*1.8;}
vec3 rim=mix(c1,vec3(1.,.97,.9),.30+.62*side*ring);vec3 sky=mix(c1,c2,clamp((d-1.)*2.4+.5*n1(an*4.+t*.2)-.1,0.,1.));
float ar=clamp(ring,0.,1.),al=clamp(lights*.95,0.,1.),ag=clamp(glow*1.1+inner*.8,0.,1.),as=clamp(st,0.,1.);
// Laid over one another, back to front, so it's the same colour on a photograph as it is in the playground.
vec4 o=vec4(c1*ag,ag);o=vec4(sky,1.)*al+o*(1.-al);o=vec4(rim,1.)*ar+o*(1.-ar);o=vec4(vec3(1.),1.)*as+o*(1.-as);o*=smoothstep(1.75,1.3,d);gl_FragColor=o;}` }));
  m.frustumCulled = false; m.renderOrder = -1; m.userData.live = true; return m;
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
    if (quad || bird) {
      // It sits on top of the coat, not lost in it: a band, a gold edge either side, and a coin with a moon on.
      const [ry0, rz0, tip, r0] = A.ring, r = r0 + long * 1.02, ax = Math.sin(tip), ay = Math.cos(tip), fy = ry0 - r * Math.cos(tip), fz = rz0 - r * Math.sin(tip), w = s * .019; void ax; void ay;
      b.add(on, to(r, w, PI * 2, 44), hide, 0, ry0, rz0, [tip, 0, 0], [1, 1, 1.5], { m: gloss });
      for (const e of [-1, 1]) b.add(on, to(r + s * .002, s * .0062, PI * 2, 44), '#ffcf6a', 0, ry0 - Math.sin(tip) * e * w * 1.35, rz0 + Math.cos(tip) * e * w * 1.35, [tip, 0, 0], 1, { m: gloss });
      b.add(on, new T.CylinderGeometry(s * .058, s * .058, s * .016, 24).rotateX(PI / 2), '#ffcf6a', 0, fy - s * .052, fz + s * .03, [-.15, 0, 0], 1, { m: gloss }).add(on, slab(moonShape(s * .034), s * .01, s * .004), shine ? '#ffffff' : '#7a3a10', 0, fy - s * .053, fz + s * .042, [-.15, 0, -.35], 1, M);
    }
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
    const n = 5 + Math.floor((lv - 6) * .5), pts = Array.from({ length: n }, (_, i) => [.52 - i / (n - 1) * 1.1 + (R() - .5) * .08, (A.dome ? .5 : bird ? .05 : .28) + Math.sin(i * 1.9 + R() * 2) * .24]);
    // Round, so they're as neat from the front as they are side on.
    for (const x of [-1, 1]) {
      pts.forEach(([u, v], i) => b.add(on, sp(s * (i % 2 ? .0105 : .017), 10), i % 2 ? g1 : '#ffffff', ...skin(x, u, v, .8), [0, 0, 0], 1, { m: lit }));
      for (let i = 1; i < n; i++) { const [p, q] = [pts[i - 1], pts[i]]; b.add(on, tube([skin(x, p[0], p[1], .8), skin(x, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .82), skin(x, q[0], q[1], .8)], s * .0024, 8, 4), g1, 0, 0, 0, [0, 0, 0], 1, { m: lit }); }
    }
  }
  // 7: the light gets into its coat. Feet first, then the tips of things, then everywhere.
  if (lv >= 7) {
    const k = (lv - 6) / 4, up = (y, a, z) => Math.min(1, Math.max(0, (y - a) / (z - a)));
    if (quad) { for (const n of ['a', 'b', 'c', 'd']) paint(n, (v) => { const q = up(-v.y, A.lg * .1, A.lg * .95); return [g1, q * .62, q * (.42 + .42 * k)]; }); paint('head', (v) => { const q = up(v.y, A.hr * 1.3, A.hr * 2.6); return [g2, q * .75, q * (.3 + .6 * k)]; }); for (const n of ['el', 'er']) paint(n, (v) => { const q = up(v.y, A.hr * .35, A.hr * 1.5); return [g2, q * .8, q * k]; }); paint('tail', (v) => { const q = up(Math.hypot(v.y, v.z), .12 * s, .52 * s); return [q > .78 ? g2 : g1, q * .6, q * q * (.18 + .26 * k)]; }); if (lv >= 8) paint(on, (v) => { const q = up(v.y, cy + ry * .5, cy + ry * 1.3); return [g1, q * .42 * k, q * .3 * k]; }); }
    if (bird) { for (const n of ['wl', 'wr']) paint(n, (v) => { const q = up(-v.y, .06 * s, .3 * s); return [v.y < -.2 * s ? g2 : g1, q * .7, q * (.35 + .45 * k)]; }); paint('tail', (v) => { const q = up(-v.z, .1 * s, .42 * s); return [g1, q * .85, q * (.4 + .5 * k)]; }); if (lv >= 9) paint('head', (v) => { const q = up(v.y, A.top[2] * .7, A.top[2] * 1.3); return [g1, q * .6, q * .4]; }); }
    if (!quad && !bird) for (const n of Object.keys(b.g)) { /* Out at the tips of it: feet, feelers, the ends of its wings. The body only warms up along the top. */ let far = 0; paint(n, (v) => { far = Math.max(far, v.length()); return null; }); paint(n, n === on ? (v) => { const q = up(v.y, cy + ry * .1, cy + ry * 1.05); return [g1, q * .34 * k, q * .4 * k]; } : (v) => { const q = up(v.length(), far * .45, far); return [g1, q * .7 * k, q * .75 * k]; }); }
  }
  return (o) => {
    const live = [], body = b.p.body, tall = cy + ry;
    if (lv >= 7) { o.light ??= g1; if (lv < 10) { const h = halo(g1, s * (1.5 + (lv - 7) * .2), .16 + (lv - 7) * .035); h.position.set(cx, cy, cz - rz * .6); h.renderOrder = -1; body.add(h); } }
    if (lv >= 8) { const q = motes(8 + (lv - 8) * 4, Math.max(rx, rz) * 1.2 + s * .16, tall + s * .4, g1, g2, s * .045); q.position.set(cx, Math.max(-.05, cy - ry - s * .1), cz); body.add(q); }
    if (lv >= 9) {
      const [j, x0, y0, z0] = A.top, head = A.hr ?? (bird ? A.top[2] : Math.min(A.dome ? s * .19 : s * .2, .14)), r = head * (quad ? .56 : .66), g = crown(r, g1, g2, lv >= 10), y = y0 + r * (lv >= 10 ? .5 : .75) + s * .03; g.position.set(x0, y, z0); g.rotation.x = -.06; b.p[j].add(g);
      live.push((t) => { g.position.y = y + Math.sin(t * 1.4) * s * .014; g.rotation.y = lv >= 10 ? Math.sin(t * .5) * .35 : t * .45; });
      if (lv >= 10) { const e = eclipse(quad ? A.hr * 2.2 : bird ? A.R[1] * 1.75 : Math.max(rx, ry, rz) * 1.75, quad ? rz * 2.4 + A.hr * 1.6 : Math.max(rx, rz) * 2.2, g1, g2); if (quad) { e.position.set(0, A.hr * .28, 0); b.p.head.add(e); } else { e.position.set(cx, cy + ry * .35, cz); body.add(e); } }
    }
    return (t) => { drift.t.value = t; for (const f of live) f(t); };
  };
}
void cap;
