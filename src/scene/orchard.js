// @ts-nocheck
// Through the moon gate: a river coming down out of a lake, with room along the banks for nine more beds, and eight places a
// tree can stand. Nothing's in the way of the view till somebody grows it. garden.js lights it, and brings it to life.
import { NIGHT } from './flowers.js';
import { clamp, col, dice, ease, fbm, flagstone, K, lantern, lawn, leafGeo, leafy, mix, mossy, needles, petal5, PI, put, slabM, spruce, ss, stones, swaying, T, TAU, tufts, V, wetMat } from './garden-land.js';

// ---- the lie of the land ----
/** The middle of the river, and how wide it is, on the way down from the lake at the back to your feet. */
const along = (list) => (z) => { if (z >= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (z >= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return mix(p, q, ease((a - z) / (a - b))); } return list[list.length - 1][1]; };
const MID = along([[8, 2.5], [4.8, 1.95], [2.2, .98], [0, .12], [-2.2, -.34], [-4.4, -.1], [-6.6, .3], [-9, .2], [-14, 0]]), HALF = along([[7.5, 1.75], [3.4, 1.3], [0, .92], [-4.2, .82], [-7, 1.08], [-8.6, 2.1], [-10, 5], [-12, 9], [-16, 16]]);
/** How far a place is from the water. Below 0 it's in it. */
export const shore = (x, z) => Math.abs(x - MID(z)) - HALF(z);
const ISLE = { x: .15, z: -11.2, r: 1.5 };
export function high(x, z) {
  const d = shore(x, z) + (fbm(x * 1.7 + 3, z * 1.7) - .5) * .22, i = Math.hypot(x - ISLE.x, (z - ISLE.z) * 1.15) / ISLE.r;
  const bank = d < 0 ? -.5 * ss(0, .7, -d) - .02 : .1 * ss(0, .16, d) + .22 * ss(.1, 1.3, d) + (.62 * ss(1.3, 4.6, d) + .9 * ss(4.4, 10, d)) * (1 - .8 * ss(4.6, 8.5, z)) + (fbm(x * .7 + 9, z * .7) - .5) * .36 * ss(.8, 3, d) + (fbm(x * 2.1, z * 2.1 + 5) - .5) * .06 * ss(.2, .7, d);
  return Math.max(bank, i < 1.35 ? .34 * (1 - ss(.42, 1.12, i)) - .06 + (fbm(x * 2, z * 2) - .5) * .1 : -9);
}
const on = ([x, z], up = 0) => V(x, high(x, z) + up, z);
/** The nine new beds, in the order they're opened up. */
export const BEDS = [[-1.62, 1.75], [1.98, .62], [-1.72, .02], [1.62, -1.32], [-2.0, -1.72], [1.42, -2.98], [-1.98, -3.22], [1.72, -5.62], [-1.62, -5.62]].map(p => on(p, .035));
/** And where trees go. The last one's the island. */
export const TREES = [[-3.0, .85], [2.75, -2.15], [-3.15, -2.75], [3.75, 1.75], [-3.05, -6.4], [3.0, -5.9], [4.15, -9.2], [ISLE.x, ISLE.z]].map(p => on(p, .02));
export const HOME = on([-1.0, 3.5]);
/** Where the lamps stand. */
const LAMPS = [[-.46, 2.36, .8], [2.42, 1.72, .74], [-1.2, -3.86, .7], [1.42, -4.72, .7]];
const FLAGS = [[0, 14.6, .36], [.1, 13.5, .32], [-.12, 12.4, .34], [.05, 11.3, .3], [-.1, 10.2, .34], [.08, 9.1, .31], [-.12, 8.0, .34], [0, 6.8, .32], [-.2, 5.6, .36], [-.62, 5.0, .3], [-.25, 4.45, .32], [-.86, 4.0, .3], [-.62, 3.35, .38], [-1.28, 3.3, .24], [-1.75, 2.85, .27], [-2.2, 2.4, .28], [-2.34, 1.75, .24], [-2.28, 1.1, .26], [-2.3, .5, .23], [-2.38, -.1, .26], [-2.5, -.72, .23], [-2.56, -1.3, .25], [-2.54, -1.9, .23], [-2.5, -2.5, .25], [-2.4, -3.1, .23], [-2.2, -3.65, .24], [-1.84, -4.12, .28], [1.72, -4.32, .28], [2.2, -4.6, .24], [2.42, -5.2, .26]];
const BRIDGE = { z: -4.34, a: -1.5, b: 1.42, up: .62, wide: .66 };

function ground() {
  const nx = 150, nz = 190, P = [], C = [], UV = [], I = [], c = col('#fff'), grass = col('#5c8a3c'), deep = col('#33562c'), dry = col('#8a8c4c'), mould = col('#4a3626'), silt = col('#6e6656'), bed = col('#2a3a34');
  // Closer together in the middle, where people are looking.
  const gx = (u) => { const s = u * 2 - 1; return Math.sign(s) * (Math.abs(s) * 5.6 + Math.abs(s) ** 4 * 15); }, gz = (v) => mix(10, -17, v) + (v < .12 ? (.12 - v) * 60 : 0);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = gx(i / nx), z = gz(j / nz), y = high(x, z), isl = Math.hypot(x - ISLE.x, z - ISLE.z) < ISLE.r * 1.2; P.push(x, y, z); UV.push(x * .42, z * .42); c.copy(grass).lerp(deep, fbm(x * .9 + 2, z * .9) * 1.1).lerp(dry, Math.max(0, fbm(x * .35 + 9, z * .35) - .5) * 1.1); if (!isl || y < .04) c.lerp(silt, 1 - ss(.03, .13, y)); if (y < -.02) c.lerp(bed, ss(.0, .25, -y)); let soil = 0; for (const p of BEDS) soil = Math.max(soil, 1 - ss(.36, .62, Math.hypot(x - p.x, z - p.z))); for (const p of TREES) soil = Math.max(soil, 1 - ss(.4, .85, Math.hypot(x - p.x, z - p.z))); c.lerp(mould, soil * .7); C.push(c.r, c.g, c.b); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; if (P[a * 3 + 1] < -.42 && P[b * 3 + 4] < -.42 && P[a * 3 + 4] < -.42 && P[b * 3 + 1] < -.42) continue; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** The river, and the near end of the lake. It knows how close to a bank it is, so it's darker in the middle and quick at the edges. */
function river(S) {
  const nx = 26, nz = 118, P = [], D = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const z = mix(17, -15.5, j / nz), s = i / nx * 2 - 1, half = Math.min(13, HALF(z) + .5); P.push(MID(z) + s * half, 0, z); D.push(Math.min(Math.abs(s) * half / HALF(z), 1.2)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('sh', new T.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeVertexNormals();
  const o = put(g, wetMat(S, { d: 'vs', a: 'smoothstep(-15.4,-12.6,w.z)*smoothstep(13.,8.,abs(w.x))', flow: '.03,-.20', extra: 'varying float vs;', shine: .34 }), 0, .0, 0); o.renderOrder = 1; o.castShadow = o.receiveShadow = false; return o;
}
/** Red lacquer, brass caps, and high enough in the middle for a boat. */
function bridge() {
  const g = new T.Group(), { z, a, b, up, wide } = BRIDGE, red = K.phys('#a3271c', { roughness: .34, clearcoat: .7, clearcoatRoughness: .2, bumpMap: K.grain('wood', 1, 6), bumpScale: .35 }), dark = K.std('#ffffff', { map: K.drawn(128, 128, (x, w) => { const R = dice(12); x.fillStyle = '#8a5a40'; x.fillRect(0, 0, w, w); for (let i = 0; i < 90; i++) { x.strokeStyle = R() < .6 ? 'rgba(40,20,14,.4)' : 'rgba(230,180,140,.25)'; x.lineWidth = .6 + R() * 2; const y = R() * w; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 5, w * .7, y - 5, w, y); x.stroke(); } }, { key: 'or:plank' }), roughness: .7 }), brass = K.metal('#d8a24a', .28), y0 = high(a, z) - .02, y1 = high(b, z) - .02, top = (v) => mix(y0, y1, v) + up * Math.sin(v * PI) ** .92, at = (v, s = 0, h = 0) => V(mix(a, b, v), top(v) + h, z + s * wide / 2), n = 26;
  const planks = K.many(new T.BoxGeometry(1, .035, wide + .1, 1, 1, 6), dark, n, (o, i, R) => { const v = (i + .5) / n, p = at(v), q = at(Math.min(1, v + .01)).sub(at(Math.max(0, v - .01))); o.position.copy(p); o.rotation.z = Math.atan2(q.y, q.x); o.scale.x = (b - a) / n * 1.16; return col('#ffffff').multiplyScalar(.75 + R() * .4); }, 6); g.add(planks);
  for (const s of [-1, 1]) {
    const line = (h, r, m, from = -.02, to = 1.02) => g.add(put(K.loft(Array.from({ length: 13 }, (_, i) => { const v = mix(from, to, i / 12); return at(clamp(v), s, h).add(V((v < 0 ? v : v > 1 ? v - 1 : 0) * 3, 0, 0)).toArray(); }), () => r, 34, 9), m));
    line(-.05, .045, red, 0, 1); line(.27, .017, red); line(.46, .026, red, -.04, 1.04);
    for (let i = 0; i <= 6; i++) { const v = i / 6, p = at(v, s), end = i === 0 || i === 6, h = end ? .62 : .5; g.add(put(new T.CylinderGeometry(end ? .036 : .024, end ? .04 : .026, h + .12, 12), red, p.x, p.y + h / 2 - .06, p.z)); const cap = put(K.turn(end ? [[0, 0], [.046, 0], [.048, .02], [.036, .035], [.05, .06], [.046, .09], [.02, .115], [0, .13]] : [[0, 0], [.031, 0], [.032, .014], [.024, .024], [0, .034]], 18, end ? 14 : 0), brass, p.x, p.y + h - .005, p.z); g.add(cap); }
  }
  for (const v of [.2, .8]) for (const s of [-1, 1]) { const p = at(v, s * .82); g.add(put(new T.CylinderGeometry(.045, .055, p.y + .5, 10), red, p.x, p.y / 2 - .28, p.z)); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g;
}
/** Three numbers with nothing to do with their neighbours'. The first few out of the dice still are, a bit, and it showed: petals in rows. */
const toss = (seed) => { const R = dice(seed); for (let i = 0; i < 5; i++) R(); return [R(), R(), R()]; };
/** Paper lanterns somebody's sent down the river. They only go out once it's dark. */
function boats(n) {
  const g = new T.Group(), paper = new T.MeshStandardMaterial({ color: '#fff0d0', roughness: .8, emissive: '#ffa848', emissiveIntensity: 1.5, side: T.DoubleSide, map: K.drawn(128, 64, (x, w, h) => { const q = x.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#ffd890'); q.addColorStop(1, '#fff6e4'); x.fillStyle = q; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(120,50,20,.75)'; for (let i = 0; i < 4; i++) { x.fillRect(i * w / 4 - 1.5, 0, 3, h); x.save(); x.translate((i + .5) * w / 4, h / 2); x.beginPath(); x.arc(0, 0, 8, .8, TAU - .8); x.arc(4, 0, 6, TAU - 1.1, 1.1, true); x.fill(); x.restore(); } }, { key: 'or:paper' }) }); paper.emissiveMap = paper.map;
  const box = new T.CylinderGeometry(.075, .062, .13, 4, 1, true).rotateY(PI / 4).translate(0, .085, 0), raft = new T.BoxGeometry(.17, .02, .17).translate(0, .012, 0), wood = K.std('#7a4c30', { roughness: .9 }), a = K.many(box, paper, n, () => {}), b = K.many(raft, wood, n, () => {}); g.add(a, b); const o = new T.Object3D(), seeds = Array.from({ length: n }, (_, i) => { return toss(i * 91 + 7); });
  g.step = (t, dark) => { g.visible = dark > .02; if (!g.visible) return; for (let i = 0; i < n; i++) { const [p, q, s] = seeds[i], u = (i / n + t * .0042) % 1, z = mix(-12.5, 7, u), side = (q - .5) * 1.1 + Math.sin(t * .13 + p * 20) * .12; let x = MID(z) + side * Math.min(HALF(z), 2.4); const d = Math.hypot(x - ISLE.x, z - ISLE.z); if (d < ISLE.r + .25) x += Math.sign(x - ISLE.x || 1) * (ISLE.r + .25 - d); o.position.set(x, .004 + Math.sin(t * 1.3 + p * 9) * .006, z); o.rotation.set(Math.sin(t * 1.1 + q * 9) * .05, p * 6 + t * .06 * (s - .5), Math.cos(t * .9 + s * 9) * .05); o.scale.setScalar(dark * (.9 + s * .35) * Math.min(1, u * 14, (1 - u) * 14)); o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); } a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true; paper.emissiveIntensity = 1.3 + .3 * Math.sin(t * 3.1) * Math.sin(t * 1.7); };
  return g;
}
/** Petals on the water, off whatever's in flower. */
function drift(n) {
  const geo = K.sheet(2, 2, (u, v) => { const s = u * 2 - 1; return [s * .02 * Math.sin((v * .8 + .1) * PI), .003 + s * s * .005, (v - .5) * .05]; }), m = K.std('#ffffff', { side: T.DoubleSide, roughness: .6, emissive: col('#ffffff'), emissiveIntensity: .05 }), q = K.many(geo, m, n, () => '#ffffff'), o = new T.Object3D(), seeds = Array.from({ length: n }, (_, i) => { return toss(i * 53 + 11); }); q.castShadow = false; let cs = [], had = '';
  q.tint = (list) => { const key = list.join(); if (key === had) return; had = key; cs = list; q.visible = cs.length > 0; const c = new T.Color(); if (cs.length) for (let i = 0; i < n; i++) q.setColorAt(i, c.set(cs[i % cs.length])); if (q.instanceColor) q.instanceColor.needsUpdate = true; }; q.visible = false;
  q.step = (t) => { if (!q.visible) return; const m2 = Math.min(n, 40 + cs.length * 34); q.count = m2; for (let i = 0; i < m2; i++) { const [p, s, r] = seeds[i], u = (p + t * .009) % 1, z = mix(-9.5, 7.5, u), e = Math.sign(s - .5) * Math.abs(s * 2 - 1) ** .7 * .93; o.position.set(MID(z) + e * Math.min(HALF(z), 2.6) + Math.sin(t * .3 + r * 20) * .04, .007, z); o.rotation.set(0, r * 6 + t * .15 * (r - .5), 0); o.scale.setScalar(.8 + r * .6); o.updateMatrix(); q.setMatrixAt(i, o.matrix); } q.instanceMatrix.needsUpdate = true; };
  return q;
}
/** Reeds with their feet in the water, and wild iris in between. */
function reeds() {
  const g = new T.Group(), R = dice(29), list = []; for (let i = 0; i < 2600 && list.length < 74; i++) { const z = mix(4.6, -8.6, R()), s = R() < .5 ? -1 : 1, x = MID(z) + s * (HALF(z) + (R() - .7) * .22); if (fbm(x * 1.1 + 5, z * 1.1) < .5 || Math.abs(z - BRIDGE.z) < .75 || BEDS.some(p => Math.hypot(p.x - x, p.z - z) < .62) || (s < 0 && z > 2.3)) continue; list.push(V(x, Math.max(-.1, high(x, z)) - .02, z)); }
  const b = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, h = .62 + (i * .37 % 1) * .4, q = K.sheet(1, 4, (u, v) => [(u - .5) * .026 * (1 - v * v), v * h, v * v * (.1 + (i % 3) * .07)]); q.rotateY(a); q.translate(Math.cos(a) * .035 * (i % 4), 0, Math.sin(a) * .035 * (i % 4)); b.push(q); }
  const q = K.many(joined(b), swaying(K.std('#ffffff', { side: T.DoubleSide, roughness: .6 }), .09), list.length, (o, i, r) => { o.position.copy(list[i]); o.rotation.y = r() * 6; o.scale.setScalar(.42 + r() * .42); return col(['#6a9a48', '#7fae54', '#4f8040'][Math.floor(r() * 3)]).multiplyScalar(.7 + r() * .5); }, 3); q.castShadow = q.receiveShadow = true; g.add(q);
  const cat = K.many(new T.CapsuleGeometry(.013, .07, 3, 8).translate(0, .47, 0), swaying(K.std('#6a3e22', { roughness: 1 }), .09), Math.floor(list.length / 2), (o, i, r) => { const p = list[i * 2]; o.position.set(p.x + (r() - .5) * .06, p.y, p.z + (r() - .5) * .06); o.scale.setScalar(.9 + r() * .45); o.rotation.z = (r() - .5) * .2; }, 4); cat.castShadow = true; g.add(cat); return g;
}
const joined = (list) => { let n = 0, m = 0; for (const g of list) { n += g.attributes.position.count; m += g.index.count; } const P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = []; let a = 0; for (const g of list) { P.set(g.attributes.position.array, a * 3); N.set(g.attributes.normal.array, a * 3); for (const i of g.index.array) I.push(i + a); a += g.attributes.position.count; g.dispose(); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); o.setIndex(I); return o; };

/** All of it. The sky, the mountains and the lake are the garden's own, and so's the light. */
export async function makeOrchard(S, breath = async () => {}, small = false) {
  const g = new T.Group(), R = dice(19), map = lawn(), land = put(ground(), K.std('#ffffff', { vertexColors: true, map, bumpMap: map, bumpScale: 1.6, roughness: .96 })); land.receiveShadow = true; await breath();
  const wet = river(S), over = bridge(), rm = mossy(K.std('#ffffff', { roughness: .88 }), .6), m = mossy(K.std('#b4aea6', { roughness: .92, bumpMap: K.grain('felt', 2, 2), bumpScale: 1.4 }), .55), fire = K.std('#ffdca0', { emissive: col('#ffb45a'), emissiveIntensity: 1, roughness: .5 }), lampAt = [], lamps = new T.Group(); await breath();
  // Stones all the way down both sides, bigger where the river turns, and round the island.
  const rocks = []; for (const s of [-1, 1]) for (let z = 16; z > -9.2;) { const w = .16 + R() ** 2 * .3, x = MID(z) + s * (HALF(z) + (R() - .35) * .12); if (R() < .86) rocks.push([V(x, .0 + w * .1, z), [w * (1 + R() * .5), w * (.55 + R() * .4), w * (.9 + R() * .4)], R() * 6, (R() - .5) * .3]); z -= w * (.62 + R() * .5); } for (let a = 0; a < TAU; a += .2 + R() * .16) { const w = .2 + R() * .26; rocks.push([V(ISLE.x + Math.cos(a) * ISLE.r * 1.02, w * .12, ISLE.z + Math.sin(a) * ISLE.r * .9), [w * 1.3, w * .8, w], R() * 6, (R() - .5) * .3]); }
  for (let i = 0; i < 18; i++) { const z = mix(5, -8, R()), s = R() < .5 ? -1 : 1, x = MID(z) + s * (HALF(z) + 1.4 + R() * 3); if (BEDS.some(p => Math.hypot(p.x - x, p.z - z) < .9) || TREES.some(p => Math.hypot(p.x - x, p.z - z) < 1) || FLAGS.some(([p, q]) => Math.hypot(p - x, q - z) < .6)) continue; const w = .18 + R() * .34; rocks.push([V(x, high(x, z) + w * .1, z), [w * 1.4, w * .8, w * 1.1], R() * 6, 0]); }
  const bank = stones(rocks, rm, 61, .8); await breath();
  for (const [x, z, s] of LAMPS) { const l = lantern(m, fire), y = high(x, z); l.scale.setScalar(s); l.position.set(x, y - .01, z); l.rotation.y = .3; lamps.add(l); lampAt.push(V(x, y + .6 * s, z)); }
  const sm = slabM(), path = new T.Group(); FLAGS.forEach(([x, z, r], i) => { path.add(flagstone(sm, x, high(x, z) - .012, z, r, i + 40)); }); await breath();
  const clear = (x, z, w = .5) => shore(x, z) > .06 && !FLAGS.some(([p, q, r]) => Math.hypot(p - x, (q - z) * 1.15) < r * .96) && !BEDS.some(p => Math.hypot(p.x - x, p.z - z) < w) && !TREES.some(p => Math.hypot(p.x - x, p.z - z) < .62) && !(Math.abs(z - BRIDGE.z) < .3 && x > BRIDGE.a - .1 && x < BRIDGE.b + .1);
  const grass = tufts(small ? 2600 : 4200, (r) => { const isl = r() < .06, a = r() * TAU, x = isl ? ISLE.x + Math.cos(a) * r() ** .6 * 1.25 : (r() - .5) * 13, z = isl ? ISLE.z + Math.sin(a) * r() ** .6 * 1.1 : r() < .14 ? mix(6, 15, r()) : mix(6.6, -10, r() ** .8); if (isl ? high(x, z) < .06 || Math.hypot(x - ISLE.x, z - ISLE.z) < .5 : !clear(x, z)) return null; return V(x, high(x, z) - .008, z); }, { seed: 13 }); await breath();
  // The meadow: drifts of small flowers, thickest where it's furthest from the path.
  const list = []; for (let i = 0; i < 9000 && list.length < (small ? 760 : 1100); i++) { const x = (R() - .5) * 13, z = i % 9 ? mix(6.2, -9.4, R()) : mix(6, 14.5, R()); if (!clear(x, z, .52) || fbm(x * .8 + 3, z * .8 + 1) < (z > 2 ? .4 : .5)) continue; list.push(V(x, high(x, z) + .05 + R() * .07, z)); }
  const cs = ['#ffffff', '#ffe9f4', '#d8d0ff', '#ffe27a', '#ffb8d8'].map(c => col(c)), bloom = K.many(petal5(), swaying(K.std('#ffffff', { side: T.DoubleSide, roughness: .7, emissive: col('#ffffff'), emissiveIntensity: .03 }), .02, 0), list.length, (o, i, r) => { const p = list[i]; o.position.copy(p); o.rotation.set((r() - .5) * .9 + .3, r() * 6, (r() - .5) * .9, 'YXZ'); o.scale.setScalar(.05 + r() * .04); return cs[Math.floor(clamp(fbm(p.x * .5 + 20, p.z * .5) * 1.7 - .3 + (r() - .5) * .3) * 4.99)]; }, 6), mat = K.many(leafGeo(.07, .02, .2, 1, 3), leafy('#3a6a30', '#7eb050', 'mat'), list.length * 3, (o, i, r) => { const p = list[Math.floor(i / 3)]; o.position.set(p.x + (r() - .5) * .08, p.y - .07, p.z + (r() - .5) * .08); o.rotation.set(.3 + r() * .7, r() * TAU, 0, 'YXZ'); o.scale.setScalar(.8 + r() * .8); return col('#fff').multiplyScalar(.7 + r() * .5); }, 8); await breath();
  // Spruce down both sides, a long way back, so whatever's grown in front of them stands out.
  const dark = []; for (let i = 0; i < 900 && dark.length < 42; i++) { const s = R() < .5 ? -1 : 1, near = i % 3 === 0, x = s * ((near ? 5.6 : 6.4) + R() ** 1.4 * 9), z = near ? mix(16, 4, R()) : mix(4, -9.5, R()); if (shore(x, z) < 1.6 || dark.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.3)) continue; dark.push([x, z, 2.8 + R() * 2.8]); }
  const trees = K.many(spruce(19, 6), swaying(K.std('#ffffff', { vertexColors: true, roughness: .9, side: T.DoubleSide, map: needles() }), .018), dark.length, (o, i, r) => { const [x, z, h] = dark[i]; o.position.set(x, high(x, z) - .1, z); o.rotation.y = r() * 6; o.scale.set(h * .92, h, h * .92); return col(['#3f7050', '#356448', '#4d7c50', '#2f5a4a'][Math.floor(r() * 4)]).multiplyScalar(.8 + r() * .5); }, 3);
  const rush = reeds(), float = boats(9), petals = drift(280); g.add(land, wet, over, bank, lamps, path, grass, bloom, mat, trees, rush, float, petals); g.visible = false;
  return { root: g, water: wet, lampAt, fire, /** What the river needn't draw twice. */ plain: [wet, land, grass, bloom, mat, path, petals], thin(k) { grass.count = Math.round(grass.count * (k ? .5 : .7)); if (k > 1) { mat.visible = false; bloom.count = Math.round(bloom.count * .5); } }, /** Whose petals are on the water. */ petals: (list) => petals.tint(list), step(t) { float.step(t, clamp(NIGHT.value * 1.4 - .3)); petals.step(t); } };
}
