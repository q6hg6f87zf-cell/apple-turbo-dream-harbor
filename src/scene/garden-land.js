// @ts-nocheck
// The garden itself, before anything's planted: three crescents of dry stone climbing from a round pond to a moon gate, with
// the wisteria over it, the pines either side and the mountains behind. garden.js brings it to life.
import { HIGH, NIGHTS } from './gaze.js';
import { bench, T, U } from './mini.js';
import { clamp, dice, ease, kit, mix, TAU } from './sewing.js';

const { PX, col, put } = bench, PI = Math.PI, K = kit({ ...bench, T, PI, U }), V = K.V;
const ss = (a, b, x) => ease(clamp((x - a) / (b - a)));
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ease(x - i), g = ease(y - j); return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
export const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
const NO = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n1(p);p=p*2.03+17.1;a*=.5;}return s;}';

// ---- the lie of the land ----
/** The middle of the pond. The crescents go round it. */
export const POND = { x: 0, z: 1.5, r: 1.12 };
/** Where each crescent's wall stands, and how high the ground behind it is. */
const STEP = [[1.78, .36], [3.0, .92], [4.5, 1.5]];
const ENDS = [[82, 116], [70, 104], [62, 92]], RAD = PI / 180;
const polar = (x, z) => [Math.hypot(x, z - POND.z), Math.atan2(x, POND.z - z)];
export const at = (r, a) => [POND.x + Math.sin(a) * r, POND.z - Math.cos(a) * r];
/** How high terrace `i` is in this direction. They run out into the lawn at both ends, which is what makes crescents of them. */
const rise = (i, a) => { const was = i ? STEP[i - 1][1] : 0, [p, q] = ENDS[i]; return (STEP[i][1] - was) * (1 - ss(p * RAD, q * RAD, Math.abs(a))); };
export function high(x, z) {
  const [r, a] = polar(x, z); let y = 0; for (let i = 0; i < 3; i++) if (r >= STEP[i][0]) y += rise(i, a);
  return y + (fbm(x * .5 + 4, z * .5 + 7) - .5) * .5 * ss(5.6, 10, r) + (fbm(x * 1.3, z * 1.3 + 3) - .5) * .07 * ss(1.9, 2.4, r) - .34 * ss(8, 17, r) - 2.3 * ss(6.9, 10.5, r) * ss(.2, .75, Math.cos(a));
}
const GATE = { z: -4.5, y: 2.74, r: 1.24, w: .27 };
/** The nine places something can grow, in the order they're opened up. The last is the urn in the moon gate. */
export const PLACES = [[2.38, -29.5], [2.38, 29.5], [3.68, -14.5], [3.68, 14.5], [3.6, -29.5], [3.6, 29.5], [5.1, -14.6], [5.1, 14.6]].map(([r, d]) => { const [x, z] = at(r, d * RAD); return V(x, high(x, z) + .035, z); }).concat([V(0, STEP[2][1] + .66, -3.62)]);
/** Where Georgie stands when he's nobody to see to, and where the vase is. */
export const HOME = V(-.93, .02, 2.6), VASE = V(.93, .56, 2.74);

/** The stones you walk on. */
const FLAGS = [[0, -2.98, .34], [-.42, -3.05, .22], [.44, -3.02, .24], [-1.36, .72, .22], [-1.52, 1.12, .2], [1.36, .7, .22], [1.5, 1.05, .19], [-1.42, 2.02, .24], [-.98, 2.6, .34], [1.4, 1.95, .22], [-.62, 2.98, .27], [0, 3.1, .3], [.62, 2.98, .26], [1.15, 2.5, .3], [.2, 3.66, .32], [-.35, 3.72, .26], [-.1, 4.3, .34], [.4, 4.42, .28], [.1, 5.0, .36], [-.5, 5.1, .28], [0, 5.8, .4]];

// ---- what things are made of ----
/** Moss, on whatever's facing up. */
const mossy = (m, k = 1, c = '#4f7a34') => { m.onBeforeCompile = (s) => {
  s.uniforms.mossC = { value: col(c) }; s.uniforms.mossK = { value: k }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn,vWq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nmat4 im_=mat4(1.);\n#ifdef USE_INSTANCING\nim_=instanceMatrix;\n#endif\nvWn=normalize(mat3(modelMatrix)*mat3(im_)*normal);vWq=(modelMatrix*im_*vec4(position,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWn,vWq;uniform vec3 mossC;uniform float mossK;${NO}`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat ms_=fb(vWq.xz*3.1+vWq.y*2.);float mk_=smoothstep(.35,.9,normalize(vWn).y+(ms_-.5)*1.3)*mossK;diffuseColor.rgb*=.8+.42*fb(vWq.xy*9.+vWq.z*7.);diffuseColor.rgb=mix(diffuseColor.rgb,mossC*(.55+.9*n1(vWq.xz*46.)),clamp(mk_,0.,1.));`);
}; m.customProgramCacheKey = () => 'moss'; return m; };
/** Leaves and grass, moving. Everything off the ground goes with the wind, further the higher it is. */
export const wind = { value: .5 };
export const swaying = (m, k = .05, up = 1) => { m.onBeforeCompile = (s) => { s.uniforms.t = U.t; s.uniforms.wd = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t,wd;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 ip_=instanceMatrix[3].xyz;float sw_=(sin(t*1.5+ip_.x*1.9+ip_.z*1.3)+.45*sin(t*3.3+ip_.x*5.+ip_.y*3.))*wd*${k.toFixed(3)}*${up ? 'max(0.,position.y)' : '1.'};transformed.x+=sw_;transformed.z+=sw_*.6;\n#endif`); }; m.customProgramCacheKey = () => `sway${k}${up}`; return m; };
const STONE = ['#a49c92', '#8d8b90', '#b3a998', '#7d7f88', '#9a9184', '#bdb4a6', '#87807a'];
/** A stone: a ball squared off, knocked about a bit. */
const stoneGeo = (seed, sq = .42, nx = 11, ny = 7) => { const g = new T.SphereGeometry(.5, nx, ny), P = g.attributes.position, f = (v) => Math.sign(v) * Math.abs(v * 2) ** sq * .5; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + (n2(x * 3 + seed * 7, y * 3 + z * 4 + seed) - .5) * (sq > .6 ? .42 : .16); P.setXYZ(i, f(x) * n, f(y) * n, f(z) * n); } g.computeVertexNormals(); return g; };

function stones(list, m, seed = 1, sq = .42) {
  const g = new T.Group(), geos = [0, 1, 2].map(i => stoneGeo(seed + i, sq, sq > .6 ? 14 : 10, sq > .6 ? 10 : 6)); const by = [[], [], []]; list.forEach((s, i) => by[i % 3].push(s));
  by.forEach((l, i) => { if (l.length) { const q = K.many(geos[i], m, l.length, (o, j, R) => { const [p, s, ry, tilt = 0, c] = l[j]; o.position.copy(p); o.rotation.set((R() - .5) * .08, ry, tilt + (R() - .5) * .07); o.scale.set(...s); return col(c ?? STONE[Math.floor(R() * STONE.length)]).multiplyScalar(.72 + R() * .34); }, seed * 31 + i); q.castShadow = q.receiveShadow = true; g.add(q); } }); return g;
}
/** A dry stone wall along an arc round the pond: `top(a)` high, standing on `base(a)`. */
function arcWall(r, a0, a1, base, top, { h = .135, w = .25, d = .22, seed = 1, skip } = {}) {
  const R = dice(seed * 97 + 5), out = [];
  for (let y = 0, row = 0; y < 5; row++) { const hh = h * (.82 + R() * .4); let any = false; for (let a = a0 + (row % 2) * .5 * w / r; a < a1;) { const ww = w * (.62 + R() * .85), m = a + ww / r / 2, b = base(m), t = top(m); if (y < t - b + hh * .35) { any = true; if (!skip?.(m, b + y)) { const [x, z] = at(r + (R() - .5) * .03, m), cut = Math.min(hh, Math.max(hh * .5, t - b - y + hh * .1)); out.push([V(x, b + y + cut / 2, z), [ww * 1.04, cut * 1.09, d * (.9 + R() * .25)], -m]); } } a += ww / r; } y += hh * .93; if (!any) break; }
  return out;
}
const flagMap = () => K.drawn(256, 256, (x, w) => { const R = dice(21); x.fillStyle = '#d2cdc6'; x.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${R() < .5 ? '40,36,44' : '235,228,215'},${.03 + R() * .09})`; const r = 1 + R() * 9; x.beginPath(); x.ellipse(R() * w, R() * w, r, r * .6, R() * 6, 0, 7); x.fill(); } }, { key: 'gd:flag' });

/** Mown grass, from above. */
export const lawn = () => K.drawn(512, 512, (x, w) => { const R = dice(5); x.fillStyle = '#b8bcae'; x.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const a = R() * w, b = R() * w, l = 4 + R() * 12, t = R() * 6.3; x.strokeStyle = R() < .5 ? `rgba(30,44,18,${.08 + R() * .2})` : `rgba(246,255,214,${.06 + R() * .2})`; x.lineWidth = .6 + R() * 1.5; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + Math.cos(t) * l * .5, b + Math.sin(t) * l * .5 - 2, a + Math.cos(t) * l, b + Math.sin(t) * l); x.stroke(); } }, { key: 'gd:lawn' });
function ground() {
  // Rings that sit exactly on each wall, so the steps are sheer and everywhere else is smooth.
  const rs = [POND.r - .02, POND.r + .12, 1.45, 1.62]; for (let i = 0; i < 3; i++) { const [r] = STEP[i], next = STEP[i + 1]?.[0] ?? 6.6; rs.push(r - .001, r); for (let k = 1; k < 5; k++) rs.push(mix(r, next, k / 5)); } for (let r = 6.6; r < 34; r *= 1.13) rs.push(r);
  const n = 160, P = [], C = [], uv = [], I = [], c = col('#fff'), grass = col('#5c8a3c'), deep = col('#33562c'), dry = col('#8a8c4c'), mould = col('#4a3626');
  rs.forEach((r) => { for (let i = 0; i <= n; i++) { const a = -PI + i / n * TAU, [x, z] = at(r, a); let y = 0; for (let k = 0; k < 3; k++) if (r >= STEP[k][0]) y += rise(k, a); y += high(x, z) - (() => { let q = 0; const [rr] = polar(x, z); for (let k = 0; k < 3; k++) if (rr >= STEP[k][0]) q += rise(k, a); return q; })(); if (r < POND.r) y = -.03; P.push(x, y, z); uv.push(x * .42, z * .42);
    c.copy(grass).lerp(deep, fbm(x * .9 + 2, z * .9) * 1.1).lerp(dry, Math.max(0, fbm(x * .35 + 9, z * .35) - .5) * 1.1); let soil = 0; for (const p of PLACES.slice(0, 8)) soil = Math.max(soil, 1 - ss(.36, .62, Math.hypot(x - p.x, z - p.z))); c.lerp(mould, soil * .7); C.push(c.r, c.g, c.b); } });
  for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1, cx = (P[a * 3] + P[(a + 1) * 3] + P[b * 3]) / 3, cz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2; if (Math.abs(cx) < .42 && cz < .02 && cz > -3.0) continue; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals();
  // The rings on either side of a wall share a normal each way, so no smear of light down the drop.
  const map = lawn();
  const m = K.std('#ffffff', { vertexColors: true, map, bumpMap: map, bumpScale: 1.6, roughness: .96 }), o = put(g, m); o.receiveShadow = true; return o;
}

/** Bits of green for the lawn, the tops of the walls and round the beds. `where(R)` gives a spot, or nothing. */
export function tufts(n, where, { h = .1, seed = 3, cs = ['#5f9440', '#7bab4c', '#3f6e34', '#96bb5a'] } = {}) {
  const g = K.sheet(1, 2, (u, v) => [(u - .5) * .1 * (1 - v * v), v, v * v * .5]), one = []; for (let i = 0; i < 7; i++) { const b = g.clone(), a = i * 2.4; b.scale(1.12, .5 + (i % 4) * .17, .5 + (i % 3) * .3); b.rotateY(a); b.translate(Math.cos(a) * .5 * (i / 8), 0, Math.sin(a) * .5 * (i / 8)); one.push(b); }
  const all = join(one), list = [], R = dice(seed); for (let i = 0; i < n * 3 && list.length < n; i++) { const p = where(R); if (p) list.push(p); }
  const q = K.many(all, swaying(K.std('#ffffff', { side: T.DoubleSide, roughness: .7 }), .22), list.length, (o, i, r) => { o.position.copy(list[i]); o.rotation.y = r() * 6; const s = h * (.6 + r() * .8); o.scale.setScalar(s); return col(cs[Math.floor(r() * cs.length)]).multiplyScalar(.75 + r() * .5); }, seed); q.receiveShadow = true; return q;
}
/** Several shapes in one. */
export const join = (list) => { let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U2 = new Float32Array(n * 2), I = new Uint32Array(m); let a = 0, b = 0; for (const g of list) { P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); if (g.attributes.uv) U2.set(g.attributes.uv.array, a * 2); const x = g.index.array; for (let i = 0; i < x.length; i++) I[b + i] = x[i] + a; a += g.attributes.position.count; b += x.length; g.dispose(); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('uv', new T.BufferAttribute(U2, 2)); o.setIndex(new T.BufferAttribute(I, 1)); return o; };
export const leafGeo = (L = .1, W = .05, cup = .25, nu = 2, nv = 4) => K.sheet(nu, nv, (u, v) => { const s = (u - .5) * 2, w = W * Math.sin(Math.min(1, v * .96 + .04) * PI) ** .75; return [s * w, v * L, s * s * w * cup - v * v * L * .3]; });
export const leafy = (a = '#3f7a34', b = '#8cc45c', key = 'leaf') => swaying(K.phys('#ffffff', { side: T.DoubleSide, roughness: .5, clearcoat: .25, clearcoatRoughness: .5, map: K.drawn(64, 128, (x, w, h) => { const q = x.createLinearGradient(0, h, 0, 0); q.addColorStop(0, a); q.addColorStop(1, b); x.fillStyle = q; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(230,255,200,.4)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, 0); x.stroke(); x.lineWidth = 1; for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, h - i * h / 9); x.quadraticCurveTo(w / 2 + s * w * .3, h - i * h / 9 - 7, w / 2 + s * w * .5, h - i * h / 9 - 18); x.stroke(); } }, { key: `gd:${key}` }) }), .05, 0);

// ---- the moon gate, and what's growing over it ----
function gate(R) {
  const g = new T.Group(), m = mossy(K.std('#ffffff', { roughness: .92, bumpMap: K.grain('felt', 1, 1), bumpScale: 1.2 }), .85), list = [], n = 30;
  // The ring: every stone cut to the circle.
  const wedge = K.bend(new T.SphereGeometry(.5, 13, 9), (v) => { const f = (q, e) => Math.sign(q) * Math.abs(q * 2) ** e * .5; v.set(f(v.x, .3), f(v.y, .3), f(v.z, .3)); });
  const ring = K.many(wedge, m, n, (o, i, r) => { const a = (i + .5) / n * TAU, q = GATE.r + GATE.w / 2; o.position.set(Math.cos(a) * q, GATE.y + Math.sin(a) * q, GATE.z); o.rotation.z = a; o.scale.set(GATE.w * (1.02 + r() * .06), TAU * q / n * .985, .62 + r() * .03); return col(STONE[Math.floor(r() * 7)]).multiplyScalar(1.02 + r() * .2); }, 4); ring.castShadow = ring.receiveShadow = true; g.add(ring);
  // The wall it stands in, higher over the gate and dropping away on both sides.
  const topAt = (x) => { const q = Math.abs(x); return q < 1.72 ? GATE.y + Math.sqrt(Math.max(0, 1.82 ** 2 - q * q)) * .98 : mix(GATE.y + .62, 2.62, ss(1.7, 2.7, q)); };
  for (let y = STEP[2][1] - .1, row = 0; y < 4.7; row++) { const h = .15 + R() * .07; for (let x = -2.2 + (row % 2) * .12; x < 2.2;) { const w = .2 + R() * .2, cx = x + w / 2, cy = y + h / 2, q = Math.hypot(cx, cy - GATE.y); if (q > GATE.r + GATE.w - .02 && cy < topAt(cx) - h * .2) list.push([V(cx, cy, GATE.z + (R() - .5) * .03), [w * 1.05, h * 1.1, .46 + R() * .05], 0]); x += w; } y += h * .95; }
  const r = POND.z - GATE.z, base = (a) => high(...at(r, a)) - .1; for (const s of [-1, 1]) list.push(...arcWall(r - .16, s > 0 ? .37 : -1.12, s > 0 ? 1.12 : -.37, base, (a) => mix(2.62, 2.25, ss(.4, .95, Math.abs(a))), { h: .17, w: .3, d: .44, seed: s + 5 }));
  g.add(stones(list, m, 3));
  // Slates along the top.
  const caps = []; for (const s of [-1, 1]) for (let a = .4; a < 1.13; a += .058) { const [x, z] = at(r - .16, s * a); caps.push([V(x, mix(2.62, 2.25, ss(.4, .95, a)) + .1, z), [.36, .07, .6], -s * a, 0, '#6a6c78']); } for (let i = -9; i <= 9; i++) { const a = i / 9 * 1.18, q = 1.86; caps.push([V(Math.sin(a) * q, GATE.y + Math.cos(a) * q, GATE.z), [.27, .075, .66], 0, -a, '#6a6c78']); } g.add(stones(caps, m, 8));
  // Pillars where the wall ends.
  for (const s of [-1, 1]) { const [x, z] = at(r - .16, s * 1.17), y = high(x, z), l = []; for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) { const a = k * PI / 2 + (i % 2) * .4; l.push([V(x + Math.cos(a) * .15, y + .1 + i * .24, z + Math.sin(a) * .15), [.36, .26, .3], -a]); } l.push([V(x, y + 2.3, z), [.72, .1, .72], .3, 0, '#6a6c78']); g.add(stones(l, m, 12 + s)); const ball = put(new T.SphereGeometry(.2, 28, 20), m, x, y + 2.54, z); ball.castShadow = true; g.add(ball); }
  return g;
}
function wisteria() {
  const g = new T.Group(), R = dice(77), bark = K.std('#7a6252', { roughness: .95, bumpMap: K.grain('wood', 1, 8), bumpScale: 1.5 }), over = (a, q = 1.72, z = .34) => V(Math.sin(a) * q, GATE.y + Math.cos(a) * q, GATE.z + z), vines = [];
  const trunk = (s) => { const pts = [V(s * 1.86, 1.42, GATE.z + .42), V(s * 1.74, 2.0, GATE.z + .4), V(s * 1.92, 2.6, GATE.z + .36)]; for (let i = 0; i <= 8; i++) pts.push(over(s * mix(1.45, -.35, i / 8), 1.78 + Math.sin(i * 1.9) * .07, .33 + Math.sin(i * 1.3) * .05)); return pts; };
  for (const s of [-1, 1]) { const c = new T.CatmullRomCurve3(trunk(s)); vines.push(K.loft(c, v => mix(.075, .018, v ** .7) * (1 + .14 * Math.sin(v * 60)), 60, 8)); const d = new T.CatmullRomCurve3(trunk(s).map((p, i) => p.clone().add(V(Math.sin(i * 2.1) * .07, Math.cos(i * 1.7) * .06, .03 + Math.cos(i * 2.1) * .05)))); vines.push(K.loft(d, v => mix(.045, .012, v), 60, 6)); }
  const wood = put(join(vines), bark); wood.castShadow = true; g.add(wood);
  // Hanging flowers: a long cone of little ones each, pale at the top and deep at the tip.
  const floret = join([0, 1, 2].map(i => { const b = K.sheet(2, 2, (u, v) => { const s = (u - .5) * 2, w = .5 * Math.sin((v * .9 + .1) * PI) ** .6; return [s * w, v * .95, (s * s * .3 + v * v * .45) * .5]; }); b.rotateX(i ? 1.1 : -.35); b.rotateZ(i ? (i - 1.5) * 1.5 : 0); return b; })), drops = [];
  for (let i = 0; i < 40; i++) { const a = mix(-1.42, 1.42, (i + R() * .7) / 40); drops.push([over(a, 1.62 + R() * .2, .28 + R() * .2), .34 + R() * .42 * Math.cos(a * .8), R() * 6]); } for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, a = s * mix(.4, .82, R()), [x, z] = at(5.72, a); drops.push([V(x, 2.62 - R() * .1, z), .26 + R() * .3, R() * 6]); }
  const pts = []; for (const [p, L, f] of drops) { const n = Math.round(L * 74); for (let i = 0; i < n; i++) { const v = i / n, a = i * 2.4 + f, r = .078 * Math.sin(Math.min(1, v * .92 + .16) * PI) ** .8 + .006; pts.push([p, L, v, a, r]); } }
  const pal = ['#f1e4ff', '#cdb0f8', '#a884f0', '#8560dc'].map(col), c = V(), mp = swaying(K.phys('#ffffff', { side: T.DoubleSide, roughness: .6, sheen: .6, sheenRoughness: .4, sheenColor: col('#ffffff'), emissive: col('#a080ff'), emissiveIntensity: .06 }), .02, 0);
  const f = K.many(floret, mp, pts.length, (o, i, r) => { const [p, L, v, a, q] = pts[i]; o.position.set(p.x + Math.cos(a) * q, p.y - v * L, p.z + Math.sin(a) * q); o.rotation.set(.5 + v * .6, -a + PI / 2, 0); o.scale.setScalar(mix(.062, .026, v) * (.85 + r() * .3)); const k = v * 2.9, j = Math.floor(k); return pal[j].clone().lerp(pal[Math.min(3, j + 1)], k - j); }, 9); f.castShadow = true; g.add(f); g.bloom = mp;
  const lv = K.many(leafGeo(.15, .04, .2), leafy('#4a8a3a', '#a8d868', 'wist'), 620, (o, i, r) => { const w = i % 4 === 3, s = r() < .5 ? -1 : 1, p = w ? (() => { const [x, z] = at(5.66, s * mix(.36, 1.08, r())); return V(x, 2.66 + (r() - .3) * .16, z); })() : over(mix(-1.55, 1.55, r()), 1.6 + r() * .4, .22 + r() * .26); o.position.copy(p); o.rotation.set(r() * 1.4 - .1, r() * TAU, PI + (r() - .5) * 1.7); o.scale.setScalar(.7 + r() * .7); return col('#ffffff').multiplyScalar(.6 + r() * .55); }, 31); lv.castShadow = true; g.add(lv);
  c; return g;
}
/** Ivy down the walls and little things in the cracks. */
function creepers() {
  const g = new T.Group(), R = dice(41), spots = []; for (let i = 0; i < 3; i++) for (let k = 0; k < [60, 95, 120][i]; k++) { const c = [[-60, -24, 22, 55], [-52, -30, 6, 26, 50], [-46, -7, 24, 40]][i], a = (c[Math.floor(R() * c.length)] + (R() - .5) * 15) * RAD, h = rise(i, a); if (Math.abs(Math.sin(a) * STEP[i][0]) < .56) continue; const [x, z] = at(STEP[i][0] - .13 - R() * .04, a); spots.push([V(x, STEP[i][1] - R() ** 1.4 * h * .95 + .03, z), a]); }
  const heart = K.sheet(2, 4, (u, v) => { const s = (u - .5) * 2, w = .055 * Math.sin(Math.min(1, v * .82 + .18) * PI) ** .8; return [s * w, v * .1 - (1 - v) * Math.abs(s) * .012, s * s * .012]; }); const iv = K.many(heart, leafy('#2c5a2e', '#6ea04a', 'ivy'), spots.length, (o, i, r) => { const [p, a] = spots[i]; o.position.copy(p); o.rotation.set(.35 + r() * .4, -a, PI + (r() - .5) * 1.6, 'YXZ'); o.scale.setScalar(.65 + r() * .6); return col('#ffffff').multiplyScalar(.7 + r() * .5); }, 12); iv.castShadow = iv.receiveShadow = true; g.add(iv);
  return g;
}
export const petal5 = (r = .5) => { const a = []; for (let i = 0; i < 5; i++) { const b = K.sheet(2, 2, (u, v) => { const s = (u - .5) * 2, w = r * .52 * Math.sin(Math.min(1, v * .8 + .12) * PI) ** .6; return [s * w, .06 * v + s * s * .05, -v * r]; }); b.rotateY(i * TAU / 5); a.push(b); } return join(a); };
/** A carpet of tiny flowers along the top of each wall. Small on purpose: it's what's planted that should stand out. */
function carpet() {
  const g = new T.Group(), R = dice(63), list = []; for (let i = 0; i < 3; i++) for (let k = 0; k < [150, 210, 170][i]; k++) { const a = (R() - .5) * 2 * (ENDS[i][0] + 8) * RAD, r = STEP[i][0] + .02 + R() ** 1.6 * .24, [x, z] = at(r, a); if (Math.abs(x) < .58 || fbm(x * 1.6 + 3, z * 1.6) < .44) continue; list.push(V(x, high(x, z) + .03 + R() * .04, z)); } for (let k = 0; k < 90; k++) { const a = (R() - .5) * 2.2 + PI, r = POND.r + .26 + R() * .3, [x, z] = at(r, a * (R() < .5 ? 1 : -1)); list.push(V(x, .03 + R() * .03, z)); }
  const cs = ['#ffffff', '#ffe9f4', '#d8d0ff', '#bcd2ff'].map(col), fl = K.many(petal5(), swaying(K.std('#ffffff', { side: T.DoubleSide, roughness: .7, emissive: col('#ffffff'), emissiveIntensity: .03 }), .02, 0), list.length, (o, i, r) => { o.position.copy(list[i]); o.rotation.set((r() - .5) * .9 + .3, r() * 6, (r() - .5) * .9, 'YXZ'); o.scale.setScalar(.045 + r() * .03); return cs[Math.floor(r() * 4)]; }, 6), eye = K.many(new T.SphereGeometry(.0075, 6, 5), K.std('#ffcf4a', { roughness: .6 }), list.length, (o, i) => { o.position.copy(list[i]); o.position.y += .008; }, 6);
  const mat = K.many(leafGeo(.05, .018, .2, 1, 3), leafy('#3a6a30', '#7eb050', 'mat'), list.length * 4, (o, i, r) => { const p = list[Math.floor(i / 4)]; o.position.set(p.x + (r() - .5) * .09, p.y - .03, p.z + (r() - .5) * .09); o.rotation.set(.5 + r() * .8, r() * TAU, 0, 'YXZ'); o.scale.setScalar(.8 + r() * .8); return col('#fff').multiplyScalar(.7 + r() * .5); }, 8); g.add(fl, eye, mat); return g;
}
function ferns() {
  const g = new T.Group(), one = []; for (let f = 0; f < 7; f++) { const a = f * TAU / 7, L = .34 + (f % 3) * .06; for (let i = 1; i < 11; i++) { const v = i / 11, x = v * L * .82, y = Math.sin(v * 2.2) * L * .52; for (const s of [-1, 1]) { const b = K.sheet(1, 2, (u, w) => [(u - .5) * .024 * Math.sin(w * 2.6 + .4), 0, w * .11 * Math.sin((1 - v * .8) * 1.7)]); b.rotateY(s > 0 ? .3 : PI - .3); b.rotateZ(-v * .7 + .3); b.translate(x, y, 0); b.rotateY(a); one.push(b); } } }
  const geo = join(one), list = [[-1.62, .95], [1.66, .9], [-2.2, -.3], [2.24, -.36], [-.7, -.42], [.72, -.44], [-3.2, -1.1], [3.25, -1.0], [-.7, -1.7], [.72, -1.72], [-2.2, -2.5], [2.25, -2.45], [-1.7, 3.1], [1.85, 3.0], [-2.9, .6], [2.95, .5]]; const q = K.many(geo, leafy('#2f6a30', '#86bc58', 'fern'), list.length, (o, i, r) => { const [x, z] = list[i]; o.position.set(x, high(x, z) + .01, z); o.rotation.y = r() * 6; o.scale.setScalar(.75 + r() * .5); return col('#fff').multiplyScalar(.75 + r() * .4); }, 14); q.castShadow = q.receiveShadow = true; g.add(q); return g;
}

/** Big round bushes in flower, out on the lawn. Only ever seen on a wide screen, or if you look round. */
function bushes() {
  const g = new T.Group(), petal = join([0, 1, 2, 3].map(i => { const b = K.sheet(2, 2, (u, v) => { const s = (u - .5) * 2; return [s * .42 * Math.sin(Math.min(1, v * .8 + .15) * PI), .08 + s * s * .08, -v * .95]; }); b.rotateY(i * PI / 2); return b; })), leaf = leafGeo(.17, .055, .2, 1, 3), lm = leafy('#24562c', '#5e9a48', 'bush');
  for (const [x, z, s, c1, c2] of [[-4.0, .1, 1, '#8ea8ff', '#d8c8ff'], [4.1, -.2, 1.05, '#ff9ac8', '#ffe0f0'], [-5.2, -1.4, 1.2, '#f4f0ff', '#cfe0ff'], [5.3, -1.6, 1.15, '#b48cff', '#e8d4ff'], [-3.4, 3.1, .8, '#ffb0d4', '#fff0f6'], [3.5, 3.0, .82, '#9ab8ff', '#e6eeff'], [-5.6, 1.6, 1.1, '#c49aff', '#f0e0ff'], [5.7, 1.4, 1.1, '#fff4fa', '#ffcfe6']]) {
    const R = dice(Math.round(x * 91 + z * 37) + 999), b = new T.Group(), y = high(x, z), dir = () => { const a = R() * TAU, v = R() ** .8; return V(Math.cos(a) * Math.sqrt(1 - v * v), v, Math.sin(a) * Math.sqrt(1 - v * v)); }; b.position.set(x, y, z); b.add(put(new T.SphereGeometry(.44, 18, 10), K.std('#1a3a20', { roughness: 1 }), 0, .2, 0, [0, 0, 0], [1, .9, 1]));
    b.add(K.many(leaf, lm, 260, (o, i, r) => { const d = dir(); o.position.copy(d).multiplyScalar(.42 + r() * .08).setY(d.y * .5 + .16); K.aim(o, d.add(V(r() - .5, r() * .3, r() - .5))); o.rotateY(r() * 6); o.scale.setScalar(.8 + r() * .6); return col('#fff').multiplyScalar(.65 + r() * .5); }, 5));
    const heads = Array.from({ length: 13 }, () => dir().setY(R() * .85 + .15).normalize()), a1 = col(c1), a2 = col(c2); const f = K.many(petal, swaying(K.std('#ffffff', { side: T.DoubleSide, roughness: .7 }), .01, 0), heads.length * 26, (o, i, r) => { const h = heads[Math.floor(i / 26)], k = i % 26, yy = 1 - (k + .5) / 26 * 1.3, an = k * 2.4, q = Math.sqrt(1 - yy * yy), d = V(Math.cos(an) * q, yy, Math.sin(an) * q); K.aim(o, d); o.position.set(h.x * .5, h.y * .56 + .18, h.z * .5).addScaledVector(d, .1); o.rotateY(r() * 6); o.scale.setScalar(.042 + r() * .014); return a1.clone().lerp(a2, r()); }, 7); b.add(f); b.scale.setScalar(s); b.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(b);
  }
  return g;
}

// ---- water ----
/** The pond. It gives back whatever sky there is, and `mirror` is what's standing round it. */
export const pool = { mirror: { value: null }, m4: { value: new T.Matrix4() }, on: { value: 0 }, /** How bright the camera's set. */ ex: { value: 1 }, drops: { value: Array.from({ length: 6 }, () => new T.Vector3(0, 0, -9)) } };
const REFLECT = `vec3 sk(vec3 d){float y=max(0.,d.y);vec3 c=mix(low,mid,smoothstep(0.,.3,y));c=mix(c,top,smoothstep(.25,.85,y));return c+gl*.16*exp(-y*7.);}`;
/** What the water's drawn with. `d` is how far out from the middle a place is, 1 at the edge, and `a` how solid it is there. */
export const wetMat = (S, { d, a, flow = '0.,0.', extra = '', /** How much more of the sky it gives back than still water would. */ shine = 0 }) => new T.ShaderMaterial({ transparent: true, uniforms: { t: U.t, ...S, ...pool, tMirror: pool.mirror }, vertexShader: `${extra ? 'attribute float sh;varying float vs;' : ''}varying vec3 w;varying vec4 q;uniform mat4 m4;void main(){${extra ? 'vs=sh;' : ''}vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=m4*p;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `${NO}${extra}varying vec3 w;varying vec4 q;uniform float t,on,st,moon,lamps,ex;uniform vec3 top,mid,low,gl,key,md;uniform sampler2D tMirror;uniform vec3 drops[6];${REFLECT}
float hh(vec2 p){vec2 u=p+vec2(${flow})*t;float h=n1(u*3.+t*.22)*.5+n1(u*7.-t*.31)*.22+n1(u*15.+vec2(t*.5,-t*.4))*.08;for(int i=0;i<6;i++){float a=t-drops[i].z,d=length(p-drops[i].xy);h+=a>0.&&a<3.?sin(d*42.-a*13.)*exp(-a*1.7)*exp(-abs(d-a*.31)*9.)*.55:0.;}return h;}
void main(){vec2 p=w.xz;float e=.012,h=hh(p);vec3 n=normalize(vec3((h-hh(p+vec2(e,0.)))*.055/e,1.,(h-hh(p+vec2(0.,e)))*.055/e));vec3 v=normalize(w-cameraPosition),r=reflect(v,n);r.y=abs(r.y);
float f=.05+.95*pow(1.-max(0.,dot(-v,n)),4.2);float d=${d};
vec3 bed=mix(vec3(.02,.09,.10),vec3(.10,.17,.11),smoothstep(.55,1.,d))*(.35+.9*dot(key,vec3(.33))*.5+.2)+vec3(.01,.03,.035);float ca=pow(1.-abs(n1(p*5.+t*.35+n1(p*9.-t*.2))*2.-1.),6.);bed+=key*ca*.06*(1.-d*.4);
vec3 s=sk(r);vec2 z=q.xy/q.w+n.xz*.055;vec4 im=texture2D(tMirror,clamp(z,.002,.998));{vec3 y=min(pow(im.rgb,vec3(2.2)),vec3(.96)),A=1.-.9837*y,B=.0246-.433*y;im.rgb=.6/ex*(-B+sqrt(B*B+.952*A*y))/(2.*A);}s=mix(s,im.rgb,on*im.a);
float g=max(0.,dot(r,md));s+=vec3(1.,.95,.82)*(smoothstep(.9990,.9996,g)*1.6+pow(g,260.)*.9)*moon*(1.-on*im.a);
vec2 c=r.xz/(r.y+.2)*24.;vec2 k=floor(c);float hs=h1(k);s+=vec3(.8,.9,1.)*step(.965,hs)*smoothstep(.32,.0,length(fract(c)-.5))*st*.7*(1.-on*im.a);
vec3 o=mix(bed,s,clamp(f*1.25+.18+${shine.toFixed(2)},0.,1.));o+=key*pow(max(0.,dot(r,normalize(vec3(.3,.75,.5)))),240.)*.5;o*=mix(.72,1.,smoothstep(1.,.86,d));gl_FragColor=vec4(o,${a});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
function water(S) {
  const g = new T.Group(), m = wetMat(S, { d: `length(p-vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)}))/${POND.r.toFixed(2)}`, a: 'smoothstep(1.02,.985,d)' });
  const o = put(new T.CircleGeometry(POND.r + .03, 72).rotateX(-PI / 2), m, POND.x, .012, POND.z); o.renderOrder = 1; g.add(o); g.face = o;
  // Rim stones, and pads with a lotus on.
  const R = dice(17), rim = []; for (let a = 0; a < TAU - .02;) { const w = .24 + R() * .16; const q = Math.min(w, (TAU - a) * (POND.r + .1)), m2 = a + q / (POND.r + .1) / 2, [x, z] = at(POND.r + .1, m2); rim.push([V(x, .03, z), [q * 1.02, .13 + R() * .04, .27 + R() * .05], -m2, 0]); a += q / (POND.r + .1); } const rm = mossy(K.std('#ffffff', { roughness: .88 }), .5); g.add(stones(rim, rm, 22));
  const pad = K.sheet(26, 5, (u, v) => { const a = .16 + u * (TAU - .32), r = v * (1 + .02 * Math.sin(a * 9)); return [Math.cos(a) * r, .03 * v ** 6 + .012 * Math.sin(a * 5) * v * v, Math.sin(a) * r]; }), pm = K.phys('#ffffff', { roughness: .32, clearcoat: .7, clearcoatRoughness: .25, side: T.DoubleSide, map: K.drawn(256, 64, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2f7a4a'); q.addColorStop(.3, '#3f9050'); q.addColorStop(1, '#86c070'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(220,255,200,.35)'; for (let i = 0; i < 22; i++) { x.beginPath(); x.moveTo(i * w / 22, 0); x.lineTo(i * w / 22 + 3, h); x.stroke(); } x.fillStyle = 'rgba(150,60,90,.5)'; x.fillRect(0, 0, w, 3); }, { key: 'gd:pad' }) });
  const pads = [[-.62, 1.12, .19], [-.36, .92, .13], [-.8, 1.44, .12], [.68, 1.98, .17], [.42, 2.2, .12], [.86, 1.72, .1]]; g.pads = K.many(pad, pm, pads.length, (o, i, r) => { const [x, z, s] = pads[i]; o.position.set(x, .026, z); o.rotation.y = r() * 6; o.scale.setScalar(s); return col('#fff').multiplyScalar(.85 + r() * .3); }); g.pads.receiveShadow = true; g.add(g.pads);
  const lp = K.sheet(4, 6, (u, v) => { const s = (u - .5) * 2, w = .3 * Math.sin(Math.min(1, v * .93 + .05) * PI) ** .8; return [s * w, v * .95, -s * s * .16 + v * v * .24]; }), lm = K.phys('#ffffff', { roughness: .5, side: T.DoubleSide, sheen: .5, emissive: col('#ff9ad0'), emissiveIntensity: .1, map: K.drawn(32, 128, (x, w, h) => { const q = x.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#fffbe8'); q.addColorStop(.45, '#ffe0ee'); q.addColorStop(1, '#ff8cc0'); x.fillStyle = q; x.fillRect(0, 0, w, h); }, { key: 'gd:lotus' }) }); g.lotus = [[-.6, 1.12, .13], [.66, 1.97, .11]].map(([x, z, s]) => { const l = new T.Group(); l.add(K.many(lp, lm, 22, (o, i) => { const k = Math.floor(i / 7.4), a = i * 2.4; o.rotation.set([.32, .72, 1.12][k] ?? 1.2, a, 0, 'YXZ'); o.position.y = .05; o.scale.setScalar([.72, .9, 1][k] ?? 1); }), put(new T.SphereGeometry(.13, 14, 10), K.std('#ffd24a', { roughness: .7, emissive: col('#ffb020'), emissiveIntensity: .25 }), 0, .1, 0)); l.position.set(x, .03, z); l.scale.setScalar(s); g.add(l); return l; });
  return g;
}

// ---- the country round about ----
/** What the hour does to all of it. garden.js fills these in from lib/home/hours. */
export const skyU = () => ({ top: { value: col('#02040e') }, mid: { value: col('#070e2a') }, low: { value: col('#14264c') }, gl: { value: col('#4a6ac8') }, key: { value: col('#b4c6ff') }, amb: { value: col('#8a9cff') }, st: { value: 1 }, moon: { value: 1 }, day: { value: 0 }, haze: { value: 0 }, lamps: { value: 1 }, md: { value: V(0, .05, -1).normalize() }, sd: { value: V(0, 1, 0) }, sun: { value: 0 }, sv: { value: V(-.5, .6, .4).normalize() } });
function sky(S) {
  const o = new T.Mesh(new T.SphereGeometry(90, 48, 28), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: U.t, ...S }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${NO}varying vec3 v;uniform float t,st,moon,day,sun;uniform vec3 top,mid,low,gl,md,sd;${REFLECT}
${HIGH}${NIGHTS}
vec2 clouds(float az,float up){vec2 cq=vec2(az*2.2+t*.004,up*9.+az*.6);return vec2(fb(cq+fb(cq*1.7)*.9),fb(cq+vec2(.10,-.16)+fb(cq*1.7+.2)*.9));}
void main(){vec3 d=normalize(v);vec3 c=sk(d);float up=max(0.,d.y);
if(st>.01)c+=st*nights(d,t)*smoothstep(-.02,.16,d.y);
float az=atan(d.x,-d.z);for(int i=0;i<2;i++){float f=float(i);float w=az*2.4+f*1.7+.55*sin(az*2.+t*.05+f*2.)+.2*n1(vec2(az*5.+t*.07,f));float cu=.075+.035*sin(w)+f*.055+.03*n1(vec2(az*9.,t*.11+f*4.));float a=smoothstep(cu,cu+.012,up)*exp(-(up-cu)*(8.-f*2.));float ra=.45+.75*pow(n1(vec2(az*(34.+f*12.)+t*.16,up*1.2+f*7.)),1.6);float en=smoothstep(.15,.7,n1(vec2(az*1.4+t*.03,f*5.+t*.02)));c+=st*a*ra*en*smoothstep(3.1,2.5,abs(az))*mix(vec3(.16,.95,.55),vec3(.52,.26,.95),clamp((up-cu)*5.,0.,1.))*.62;}
float g=dot(d,md);float an=acos(clamp(g,-1.,1.));float R=.052;vec3 X=normalize(cross(vec3(0,1,0),md)),Y=cross(md,X);vec2 q=vec2(dot(d,X),dot(d,Y))/R;float disc=smoothstep(1.,.955,length(q));
float ma=fb(q*1.7+3.)*.62+fb(q*4.4+9.)*.38;float cr=0.;for(int i=0;i<5;i++){float f=float(i);vec2 o=vec2(sin(f*2.4+1.),cos(f*3.7))*.62;float r=.10+.07*h1(vec2(f,2.));float l=length(q-o)/r;cr+=smoothstep(1.15,1.,l)*smoothstep(.72,1.,l)*.18-smoothstep(1.,.2,l)*.06;}
vec3 mc=mix(vec3(.62,.63,.70),vec3(1.12,1.08,.98),smoothstep(.36,.62,ma))+cr;mc*=.80+.34*sqrt(max(0.,1.-dot(q,q)));c=mix(c,mc*1.05,disc*moon);c+=vec3(.62,.72,1.)*moon*(exp(-max(0.,an-R)*20.)*.24+exp(-an*5.)*.12)*(1.-disc);
float sg=max(0.,dot(d,sd));c+=sun*(vec3(1.,.82,.55)*(pow(sg,900.)*3.+pow(sg,60.)*.34+pow(sg,8.)*.16));
vec2 cd=clouds(az,up);/* Behind you, one end of the sky meets the other. Both of them are there for a bit, so you can't see where. */if(abs(az)>2.5)cd=mix(cd,clouds(az-sign(az)*6.28319,up),.5*smoothstep(2.5,3.1416,abs(az)));float cn=cd.x,ce=cd.y;float cl=smoothstep(.44,.80,cn)*smoothstep(.015,.10,up)*smoothstep(.75,.30,up);vec3 cc=mix(low,vec3(1.),.35*day)*(.30+.80*day)+gl*(.10+1.25*day*clamp((cn-ce)*3.2+.22,0.,1.))+moon*vec3(.16,.19,.30)*clamp((cn-ce)*4.+.3,0.,1.);c=mix(c,cc,cl*(.34+.46*day));float hc=high(d,t);c=mix(c,mix(low*1.4+moon*.1,mix(vec3(1.),gl,.18)*1.04,day),hc*.88*day*(1.-sun*.25*pow(sg,40.)));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); o.renderOrder = -10; o.frustumCulled = false; return o;
}
/** The lake you can see through the gate, with the light lying across it. */
export function lake(S) {
  const o = new T.Mesh(new T.PlaneGeometry(70, 24, 1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ uniforms: { t: U.t, ...S }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${NO}varying vec3 w;uniform float t,moon,sun,haze;uniform vec3 top,mid,low,gl,md,sd;${REFLECT}void main(){vec2 p=w.xz*vec2(1.,2.4);float a=n1(p*1.3+t*.25)+.5*n1(p*3.1-t*.4)+.25*n1(p*7.+t*.7);vec3 v=normalize(w-cameraPosition);vec3 r=normalize(vec3(v.x+(a-.87)*.10,abs(v.y)+(a-.87)*.20+.05,v.z));vec3 c=sk(vec3(r.x,abs(r.y),r.z))*.72;float x=v.x/-v.z-md.x/-md.z;float path=exp(-x*x*260.)*smoothstep(.78,1.25,a);c+=vec3(.95,.93,.86)*moon*(path*1.5+exp(-x*x*70.)*.16);float y=v.x/-v.z-sd.x/-sd.z;c+=vec3(1.,.8,.5)*sun*exp(-y*y*60.)*smoothstep(.8,1.3,a)*.8*step(sd.z,0.);gl_FragColor=vec4(mix(c,low,.12+haze*.4),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); o.position.set(0, .12, -20); return o;
}
/** Mountains with a valley through the middle, so the moon comes up in the gate. */
function peaks(S) {
  const g = new T.Group(), range = (z, deep, w, nx, nz, hi, seed, notch, wood) => {
    const rid = (x, y) => { let s = 0, a = .55, f = 1; for (let k = 0; k < 5; k++) { const n = 1 - Math.abs(n2(x * f + seed + k * 9, y * f + k * 5) * 2 - 1); s += a * n * n; a *= .5; f *= 2.1; } return s; };
    const geo = new T.PlaneGeometry(w, deep, nx, nz).rotateX(-PI / 2), P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getZ(i), v = (y + deep / 2) / deep, env = Math.sin(clamp(1.06 - v) * PI) ** .8, val = notch[0] + (1 - notch[0]) * ss(notch[1], notch[2], Math.abs(x - notch[3])); P.setXYZ(i, x + (n2(x, y) - .5) * .6, wood ? (fbm(x * .16 + seed, y * .2) * hi * env * val + (n2(x * 2.6, y * 2.6 + seed) * .5) * env) : rid(x * .075, y * .09) * hi * env * val, y); } geo.computeVertexNormals();
    const o = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { t: U.t, ...S, wood: { value: wood ? 1 : 0 }, hi: { value: hi }, hz: { value: wood ? .25 : .52 } }, vertexShader: 'varying vec3 n,w;void main(){n=normal;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${NO}varying vec3 n,w;uniform vec3 key,amb,low,gl,sv,mid;uniform float wood,hi,hz,haze,day;void main(){vec3 N=normalize(n);float nz=fb(w.xz*1.4+w.y*.7),fi=fb(w.xz*6.+w.y*4.);N=normalize(N+vec3(nz-.5,0.,fi-.5)*.7);float h=w.y/hi;vec3 rock=mix(vec3(.21,.22,.28),vec3(.40,.37,.38),nz)*(.7+.6*fi);vec3 pine=mix(vec3(.035,.085,.07),vec3(.09,.17,.10),fi)*(.6+.8*nz);float sn=smoothstep(.26,.44,h+(nz-.5)*.34)*smoothstep(.28,.62,N.y+(fi-.5)*.3);vec3 c=mix(mix(pine,rock,smoothstep(.10,.30,h+(nz-.5)*.2)),vec3(.86,.91,1.),sn);c=mix(c,pine,wood);float l=max(0.,dot(N,sv));vec3 o=c*(key*l*1.15+amb*(.26+.2*N.y));o+=c*gl*.12;float k=clamp(hz*(1.-h*.55)+haze*.6,0.,.93);o=mix(o,low*.86+gl*.05,k*(.55+.45*smoothstep(.75,.0,h)));gl_FragColor=vec4(o,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); o.position.set(0, -1.4, z); return o; };
  g.add(range(-44, 30, 130, 200, 34, 19, 3.3, [.24, 2.3, 9.5, .5]), range(-20, 14, 84, 170, 16, 5.6, 8.1, [.28, 1.2, 12, 0], true)); return g;
}
export const needles = () => K.drawn(128, 256, (x, w, h) => { const R2 = dice(3); x.fillStyle = '#7d8c80'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const a = R2() * w, b = R2() * h, e = (a / w - .5) * 2, l = 9 + R2() * 15; x.strokeStyle = R2() < .5 ? `rgba(18,34,26,${.2 + R2() * .4})` : `rgba(236,255,226,${.12 + R2() * .4})`; x.lineWidth = 1 + R2() * 1.6; x.beginPath(); x.moveTo(a, b); x.lineTo(a + e * l, b - l * .8); x.stroke(); } }, { key: 'gd:needles' });
/** One spruce, a unit tall. `tiers` and `thick` are how much of it there is. */
export function spruce(tiers = 27, thick = 9, seed = 5) {
  // A tree's a hundred and some boughs, each a drooping hand of needles, darker the closer in they are.
  const boughs = [], D = dice(seed), n = tiers; for (let k = 0; k < n; k++) { const v = k / (n - 1), L = .285 * (1 - v) ** .78 + .022, c = Math.round(mix(thick, 4, v)); for (let i = 0; i < c; i++) { const l = L * (.72 + D() * .5), a = i / c * TAU + k * 2.4 + (D() - .5) * .5, y = .1 + v * .84 + (D() - .5) * .035, dr = mix(.62, .2, v) + D() * .16, wide = l * mix(.36, .5, v); const g = K.sheet(2, 4, (u, w) => { const e = (u - .5) * 2, tooth = 1 + .24 * ((Math.round(w * 4) % 2) * 2 - 1), wd = wide * Math.sin(Math.min(1, w * .84 + .14) * PI) ** .7 * (w > .98 ? .15 : tooth); return [w * l, y + w * l * .22 - w * w * l * dr * 1.3 - Math.abs(e) * wd * .6, e * wd]; }); g.rotateY(a); boughs.push(g); } } boughs.push(new T.ConeGeometry(.016, .13, 6).translate(0, .955, 0)); const geo = join(boughs), P = geo.attributes.position, N = geo.attributes.normal, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), o = Math.hypot(x, z), v = P.getY(i), k = .22 + 1.12 * clamp(o / (.31 * (1.04 - v) + .03)) ** 1.5; C.set([k * .96, k, k * .84], i * 3); /* Lit as one round tree, not a hundred flat leaves. */ const d = V(x, .1 + .12 * v, z).normalize().lerp(V(N.getX(i), Math.abs(N.getY(i)), N.getZ(i)), .4).normalize(); N.setXYZ(i, d.x, d.y, d.z); } geo.setAttribute('color', new T.BufferAttribute(C, 3));
  return geo;
}
function pines(R) {
  const geo = spruce();
  const list = []; for (let i = 0; i < 400 && list.length < 46; i++) { const s = R() < .5 ? -1 : 1, x = s * (2.5 + R() ** 1.5 * 16), z = -5.4 - R() * 12 + Math.max(0, Math.abs(x) - 5) * .6; if (Math.abs(x) < 1.9 + (-z - 5) * .24 || Math.hypot(x, z - POND.z) < 7.2) continue; if (list.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.15)) continue; list.push([x, z, 2.5 + R() * 3.1]); }
  // Two or three close by, to frame the picture.
  list.push([-6.0, -1.6, 4.8], [6.2, -1.9, 5.3], [-7.2, 1.0, 4.4], [7.4, .8, 4.0], [-5.2, -4.4, 5.6], [5.3, -4.6, 5.0], [-2.85, -5.9, 5.0], [2.9, -6.3, 5.6], [-3.7, -5.3, 4.2], [3.9, -5.4, 4.0]);
  const g = new T.Group(), q = K.many(geo, swaying(K.std('#ffffff', { vertexColors: true, roughness: .9, side: T.DoubleSide, map: needles() }), .018), list.length, (o, i, r) => { const [x, z, h] = list[i]; o.position.set(x, high(x, z) - .1, z); o.rotation.y = r() * 6; o.scale.set(h * .92, h, h * .92); return col(['#3f7050', '#356448', '#4d7c50', '#2f5a4a'][Math.floor(r() * 4)]).multiplyScalar(.8 + r() * .5); }, 3), tr = K.many(new T.CylinderGeometry(.02, .034, .3, 7).translate(0, .12, 0), K.std('#5a4034', { roughness: 1 }), list.length, (o, i) => { const [x, z, h] = list[i]; o.position.set(x, high(x, z) - .1, z); o.scale.setScalar(h); }, 3); q.castShadow = true; g.add(q, tr);
  /** Makes room by the gate for the tops of the trees behind it. The six that stand there are the last ones in the list. */
  g.room = (yes) => { for (const o of [q, tr]) { const n = list.length - (yes ? 6 : 0); if (o.count !== n) o.count = n; } }; return g;
}

// ---- things people put in gardens ----
export function lantern(m, glowM) {
  const g = new T.Group(); g.add(put(K.turn([[0, 0], [.19, 0], [.19, .05], [.14, .08], [.075, .12], [.062, .36], [.09, .42], [.17, .45], [.175, .5], [0, .5]], 6), m)); const cage = new T.Group(); for (let i = 0; i < 6; i++) { const a = (i + .5) * TAU / 6; const p = put(new T.CylinderGeometry(.018, .018, .19, 6), m, Math.cos(a) * .115, .595, Math.sin(a) * .115); cage.add(p); } const fire = put(new T.SphereGeometry(.075, 20, 14), glowM, 0, .59, 0); fire.scale.y = 1.1; g.add(cage, fire, put(K.turn([[0, .85], [.03, .84], [.045, .81], [.03, .78], [.08, .765], [.17, .725], [.255, .69], [.25, .668], [0, .7]].reverse(), 6), m)); g.traverse(o => { if (o.isMesh && o !== fire) o.castShadow = o.receiveShadow = true; }); return g;
}
/** One flat stone to step on, cut to no particular shape. */
export function flagstone(sm, x, y, z, r, sd) { const q = dice(sd * 31 + 7), c = 6 + sd % 3, pt = []; for (let i = 0; i < c; i++) { const a = (i + (q() - .5) * .35) / c * TAU, d = r * (.9 + q() * .26), p = [Math.cos(a) * d, Math.sin(a) * d * .82]; pt.push(p); } const sm2 = []; for (let i = 0; i < c; i++) { const a = pt[(i + c - 1) % c], b = pt[i], e = pt[(i + 1) % c]; for (const k of [.0, .25, .5, .75, 1]) { const f = [mix(b[0], a[0], .3), mix(b[1], a[1], .3)], g2 = [mix(b[0], e[0], .3), mix(b[1], e[1], .3)], w = 1 - k; sm2.push(new T.Vector2(w * w * f[0] + 2 * w * k * b[0] + k * k * g2[0], w * w * f[1] + 2 * w * k * b[1] + k * k * g2[1])); } } const sh = new T.Shape(sm2); const e = new T.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .014, bevelSegments: 2 }).rotateX(-PI / 2); const o = put(e, sm, x, y, z); o.rotation.y = q() * 6; o.receiveShadow = true; return o; }
export const slabM = () => mossy(K.std('#c2bbb0', { roughness: .9, map: flagMap(), bumpMap: flagMap(), bumpScale: 1.2 }), .34);
function furniture(S) {
  const g = new T.Group(), m = mossy(K.std('#b4aea6', { roughness: .92, bumpMap: K.grain('felt', 2, 2), bumpScale: 1.4 }), .55), fire = K.std('#ffdca0', { emissive: col('#ffb45a'), emissiveIntensity: 1, roughness: .5 }), lamps = [];
  for (const [x, z, s] of [[-1.5, 1.78, .8], [1.52, 1.62, .8], [-.74, -3.3, .74], [.74, -3.3, .74]]) { const l = lantern(m, fire); l.scale.setScalar(s); l.position.set(x, high(x, z) - .01, z); l.rotation.y = .3; g.add(l); lamps.push(V(x, high(x, z) + .6 * s, z)); }
  // The stairs: slabs worn in the middle, with a kerb up each side.
  const slab = K.bend(new T.BoxGeometry(.92, .17, .4, 14, 2, 4), v => { v.y -= Math.max(0, v.y) * (1 - (v.x / .46) ** 2) * .13; v.z += .012 * Math.sin(v.x * 9); }), sm = slabM(), n = 10; const steps = K.many(slab, sm, n, (o, i, r) => { const [y, z] = stair(i); o.position.set((r() - .5) * .02, y - .085, z); o.rotation.y = (r() - .5) * .03; return col('#ffffff').multiplyScalar(.86 + r() * .24); }, 5); steps.castShadow = steps.receiveShadow = true; g.add(steps);
  const under = K.many(new T.BoxGeometry(.9, .5, .34), K.std('#a8a098', { roughness: 1, map: flagMap() }), n, (o, i) => { const [y, z] = stair(i); o.position.set(0, y - .36, z - .02); }); g.add(under);
  const kerb = []; for (const s of [-1, 1]) for (let i = 0; i < n * 1.5; i++) { const [y, z] = stair(i / 1.5); kerb.push([V(s * .53, y + .0, z), [.17, .26, .23], 0]); } g.add(stones(kerb, m, 41));
  // Landing under the gate, and the path round the pond.
  const flag = (x, z, r, sd) => flagstone(sm, x, high(x, z) - .012, z, r, sd);
  let k = 0; for (const [x, z, r] of FLAGS) g.add(flag(x, z, r, ++k));
  // The urn in the gate, and a plinth with a vase on it.
  const urn = put(K.turn([[0, 0], [.27, 0], [.27, .05], [.2, .08], [.13, .13], [.12, .17], [.2, .22], [.33, .33], [.4, .47], [.41, .56], [.45, .6], [.46, .64], [.43, .655], [.38, .64], [.37, .56], [0, .56]], 48), m, 0, STEP[2][1], -3.62); urn.castShadow = urn.receiveShadow = true; g.add(urn); const moon = put(new T.TorusGeometry(.12, .022, 8, 30, PI * 1.25), K.metal('#d8b46a', .3), 0, STEP[2][1] + .43, -3.62 + .385); moon.rotation.set(-.28, 0, PI * .37); g.add(moon);
  const pl = put(K.turn([[0, 0], [.21, 0], [.21, .05], [.17, .08], [.14, .12], [.135, .4], [.16, .44], [.22, .47], [.225, .52], [.2, .54], [0, .54]], 8), m, VASE.x, high(VASE.x, VASE.z) - .005, VASE.z); pl.castShadow = pl.receiveShadow = true; g.add(pl);
  return Object.assign(g, { lamps, fire });
}
/** Top of step `i`: how high, how far back. */
export const stair = (i) => [.12 + i * .1533, .06 - i * .315];

/** All of it. `S` is the light, `step` keeps it moving. */
export async function makeLand(breath = async () => {}) {
  const g = new T.Group(), R = dice(9), S = skyU(), wallM = mossy(K.std('#ffffff', { roughness: .92, bumpMap: K.grain('felt', 1, 1), bumpScale: 1.2 }), .8), walls = [];
  const dome = sky(S), far = peaks(S), floor = ground(), w = water(S), top = wisteria(), extra = furniture(S);
  for (let i = 0; i < 3; i++) { const [r] = STEP[i], e = ENDS[i][1] * RAD * .93; const sum = (n, a) => { let q = 0; for (let k = 0; k < n; k++) q += rise(k, a); return q; }; walls.push(...arcWall(r - .1, -e, e, (a) => sum(i, a) - .04, (a) => sum(i + 1, a) + .02, { seed: i + 2, skip: (a) => Math.abs(Math.sin(a) * r) < .5 })); }
  await breath(); const sea = lake(S), ivy = creepers(), mat = carpet(), fern = ferns(); await breath(); const bush = bushes(), trees = pines(R); await breath(); const stonework = stones(walls, wallM, 2), out = new T.Group(), way = new T.Group(); way.add(gate(R), top); out.add(dome, far, sea); g.add(floor, stonework, way, ivy, mat, fern, bush, w, extra, trees);
  const grass = tufts(4300, (r) => { const front = r() < .62, a = front ? PI + (r() - .5) * 2.2 : r() * TAU, d = POND.r + .3 + r() ** (front ? .8 : .7) * (front ? 4.6 : 7), [x, z] = at(d, a), q = polar(x, z)[1]; if ((Math.abs(x) < .6 && z < .2 && z > -3.6) || FLAGS.some(([p, q2, w]) => Math.hypot(p - x, (q2 - z) * 1.15) < w * .96) || PLACES.some(p => Math.hypot(p.x - x, p.z - z) < .5) || STEP.some(([s], i) => Math.abs(d - s + .08) < .16 && rise(i, q) > .05)) return null; return V(x, high(x, z) - .008, z); }); g.add(grass);
  /** Everything that shows up in the pond. The rest of the country's too far off to matter. */
  const lampAt = extra.lamps;
  return { root: g, /** The sky, the mountains and the lake, which are the same from both sides of the gate. */ out, sea, /** The gate and what's growing on it. */ way, trees, S, wind, lampAt, fire: extra.fire, wisteria: top.bloom, water: w, dome, far, /** What there's no need to draw twice. */ plain: [w, dome, far, sea, floor, grass, ivy, mat, fern, bush, trees], /** What goes first if the phone can't keep up. */ thin(k) { grass.count = Math.round(grass.count * (k ? .5 : .62)); if (k > 1) { bush.visible = false; mat.visible = false; } }, step(t) { for (let i = 0; i < w.lotus.length; i++) { const l = w.lotus[i]; l.position.y = .03 + Math.sin(t * .8 + i * 2) * .004; l.rotation.z = Math.sin(t * .6 + i) * .03; } } };
}
export { mossy, stones, STONE, NO, K, V, PX, U, T, put, col, bench, TAU, PI, clamp, mix, ease, ss, dice };
