// @ts-nocheck
// Shapes and materials everything in the playground is built from, and a way to squash a pile of them into a few draw calls.
import * as T from '../vendor/three.module.min.js';

export const PI = Math.PI;
export const col = (c) => new T.Color(c);
export const M = (c, r = .5, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
export const G = (c, k = 1.4) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .4 });
export const GL = (c, o = .35) => new T.MeshStandardMaterial({ color: c, roughness: .06, metalness: .1, transparent: true, opacity: o, side: T.DoubleSide, depthWrite: false });
export const me = (g, m, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(...r); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); o.castShadow = o.receiveShadow = !m.transparent; return o; };
export const rr = (w, h, r) => { r = Math.min(r, w / 2 - .001, h / 2 - .001); const s = new T.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; };
export const slab = (sh, d, b = .03) => { const g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 18 }); g.translate(0, 0, -d / 2); return g; };
export const box = (w, h, d, b = .03) => slab(rr(Math.max(.01, w - 2 * b), Math.max(.01, h - 2 * b), b), Math.max(.005, d - 2 * b), b);
export const cy = (a, b, h, n = 24, o = false) => new T.CylinderGeometry(a, b, h, Math.min(n, 28), 1, o);
export const sp = (r, n = 22) => { n = Math.min(n, r < .06 ? 8 : r < .13 ? 12 : r < .3 ? 18 : 26); return new T.SphereGeometry(r, n, Math.round(n * .7)); };
export const to = (r, t, arc = PI * 2, n = 40) => new T.TorusGeometry(r, t, 10, Math.min(n, 44), arc);
export const co = (r, h, n = 24) => new T.ConeGeometry(r, h, Math.min(n, 24));
export const cap = (r, l, n = 12) => new T.CapsuleGeometry(r, l, 5, n);
export const tube = (p, r, n = 24, k = 9) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), Math.min(n, 30), r, k);
export const la = (p, n = 32) => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), Math.min(n, 36));
export const star = (R, r = R * .48) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s.closePath(); return s; };
let sd = 7;
/** The same "random" every time, so a chest looks like the same chest tomorrow. */
export const seed = (n) => { sd = n; };
export const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
export const draw = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const kept = new Map();
export const grain = (a, b, n = 60, v = false) => { const key = [a, b, n, v].join(); if (kept.has(key)) return kept.get(key); const t = draw(256, 256, (x) => { x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.strokeStyle = b; for (let i = 0; i < n; i++) { x.globalAlpha = .1 + R() * .35; x.lineWidth = .6 + R() * 2; x.beginPath(); const y = R() * 256; for (let k = 0; k <= 256; k += 16) { const w = y + Math.sin(k * .04 + i) * 3 + Math.sin(k * .1 + i * 3); if (v) x.lineTo(w, k); else x.lineTo(k, w); } x.stroke(); } }); t.wrapS = t.wrapT = T.RepeatWrapping; t.userData = { keep: true }; kept.set(key, t); return t; };
export const W = (a = '#a8693a', b = '#5a3018', v = false) => M('#fff', .68, 0, { map: grain(a, b, 60, v) });
export const brass = '#e8a83a', iron = '#4a4f60', cream = '#fff3da';

export const sign = (m) => [m.type, m.color?.getHexString(), m.roughness?.toFixed(2), m.metalness?.toFixed(2), m.map?.uuid, m.emissive?.getHexString(), m.emissiveIntensity, m.opacity, m.transparent, m.side, m.blending, m.toneMapped, m.vertexColors, m.userData.own].join('|');
/** Many small meshes in, one mesh for each material out. Anything marked userData.live is left alone to move by itself. */
export function bake(g) {
  g.updateMatrixWorld(true);
  const back = g.matrixWorld.clone().invert(), by = new Map(), live = [];
  const walk = (o) => {
    if (o.userData.live) return void live.push(o);
    if (o.isMesh) { const k = sign(o.material) + (o.castShadow ? 1 : 0) + o.renderOrder; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    for (const c of o.children) walk(c);
  };
  walk(g);
  const out = new T.Group(), v = new T.Vector3(), nm = new T.Matrix3(), m4 = new T.Matrix4();
  for (const list of by.values()) {
    let n = 0, ni = 0;
    for (const o of list) { n += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), uv = new Float32Array(n * 2), I = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), hasC = list[0].geometry.attributes.color, C = hasC && new Float32Array(n * 3);
    let a = 0, b = 0;
    for (const o of list) {
      const q = o.geometry, p = q.attributes.position, w = q.attributes.normal, u = q.attributes.uv, c = q.attributes.color;
      m4.multiplyMatrices(back, o.matrixWorld); nm.getNormalMatrix(m4); const flip = m4.determinant() < 0;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(P, (a + i) * 3); v.fromBufferAttribute(w, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3); if (u) { uv[(a + i) * 2] = u.getX(i); uv[(a + i) * 2 + 1] = u.getY(i); } if (C && c) { C[(a + i) * 3] = c.getX(i); C[(a + i) * 3 + 1] = c.getY(i); C[(a + i) * 3 + 2] = c.getZ(i); } }
      const x = q.index, k = x ? x.count : p.count;
      for (let i = 0; i < k; i += 3) { const t = [0, 1, 2].map(j => a + (x ? x.getX(i + j) : i + j)); if (flip) t.reverse(); I[b++] = t[0]; I[b++] = t[1]; I[b++] = t[2]; }
      a += p.count; q.dispose();
    }
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('normal', new T.BufferAttribute(N, 3)); q.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (C) q.setAttribute('color', new T.BufferAttribute(C, 3)); q.setIndex(new T.BufferAttribute(I, 1));
    const o = new T.Mesh(q, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; o.renderOrder = list[0].renderOrder; out.add(o);
  }
  for (const o of live) { m4.multiplyMatrices(back, o.matrixWorld); m4.decompose(o.position, o.quaternion, o.scale); out.add(o); }
  return out;
}
/** Lots of copies of a shape, made into one plain shape with their colours in it, so bake() can join it to its neighbours. For things there are only a few of. */
export function thaw(g) {
  const swap = []; g.traverse(o => { if (o.isInstancedMesh) swap.push(o); }); const m = new T.Matrix4(), n = new T.Matrix3(), v = new T.Vector3(), c = new T.Color();
  for (const o of swap) {
    const s = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = s.attributes.position, N = s.attributes.normal, UV = s.attributes.uv, K = P.count, p = new Float32Array(K * o.count * 3), q = new Float32Array(K * o.count * 3), k = new Float32Array(K * o.count * 3), uv = new Float32Array(K * o.count * 2);
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); n.getNormalMatrix(m); if (o.instanceColor) o.getColorAt(i, c); else c.setRGB(1, 1, 1); for (let j = 0; j < K; j++) { const a = i * K + j; v.fromBufferAttribute(P, j).applyMatrix4(m).toArray(p, a * 3); v.fromBufferAttribute(N, j).applyMatrix3(n).normalize().toArray(q, a * 3); c.toArray(k, a * 3); if (UV) { uv[a * 2] = UV.getX(j); uv[a * 2 + 1] = UV.getY(j); } } }
    const e = new T.BufferGeometry(); e.setAttribute('position', new T.BufferAttribute(p, 3)); e.setAttribute('normal', new T.BufferAttribute(q, 3)); e.setAttribute('color', new T.BufferAttribute(k, 3)); e.setAttribute('uv', new T.BufferAttribute(uv, 2)); const t = o.material.clone(); t.vertexColors = true; if (Object.hasOwn(o.material, 'onBeforeCompile')) { t.onBeforeCompile = o.material.onBeforeCompile; t.customProgramCacheKey = o.material.customProgramCacheKey; }
    const w = new T.Mesh(e, t); w.position.copy(o.position); w.quaternion.copy(o.quaternion); w.scale.copy(o.scale); w.castShadow = o.castShadow; w.receiveShadow = o.receiveShadow; for (const x of [...o.children]) w.add(x); o.parent.add(w); o.parent.remove(o);
  } return g;
}
/** Whether a material does something of its own, like sway. Those stay themselves. */
const odd = (m) => !m || m.isShaderMaterial || Object.hasOwn(m, 'onBeforeCompile') || m.transparent || m.alphaTest > 0;
/**
 * A model with a hundred parts costs a hundred draws, wherever it's stood. This gets one ready for bake(): crumbs too small to see
 * the shape of turn into simple ones, and small crowds of petals and rivets become ordinary shapes, so they can all be joined up.
 * Anything with a name moves by itself and is left alone. `k` is how much smaller than it was made it'll stand.
 */
export function thrift(g, k = 1) {
  const kin = (o) => { for (let p = o; p && p !== g; p = p.parent) if (p.name) return true; return false; }, box = new T.Box3(), v = new T.Vector3(), c = new T.Vector3(), m = new T.Matrix4(), list = [];
  g.traverse(o => { if (o.isInstancedMesh && !kin(o) && !odd(o.material)) list.push(o); });
  for (const o of list) {
    box.setFromBufferAttribute(o.geometry.attributes.position); box.getSize(v); box.getCenter(c); let big = 0; for (let i = 0; i < Math.min(o.count, 12); i++) { o.getMatrixAt(i, m); big = Math.max(big, m.getMaxScaleOnAxis()); }
    const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; if (n > 8 && Math.max(v.x, v.y, v.z) * big * k < .034) { const q = new T.OctahedronGeometry(1); q.scale(Math.max(v.x, .001) * .62, Math.max(v.y, .001) * .62, Math.max(v.z, .001) * .62); q.translate(c.x, c.y, c.z); q.computeVertexNormals(); o.geometry = q; }
    if ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * o.count <= 6000) { o.userData.live = false; const p = o.parent, w = new T.Group(); p.add(w); w.add(o); thaw(w); for (const x of [...w.children]) p.add(x); p.remove(w); }
  }
  // Whatever's plain now comes out of the bunch it was in, exactly where it was, so bake() can have it. What's left stays as it is.
  g.updateMatrixWorld(true); const back = g.matrixWorld.clone().invert(), out = []; const loose = (o) => { for (let p = o.parent; p && p !== g; p = p.parent) if (p.userData.live) return true; return false; };
  g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.userData.live && !o.children.length && !kin(o) && !odd(o.material) && !Array.isArray(o.material) && loose(o)) out.push(o); });
  for (const o of out) { const q = o.geometry.clone().applyMatrix4(m.multiplyMatrices(back, o.matrixWorld)), w = new T.Mesh(q, o.material); if (m.determinant() < 0) { const x = q.index, a = x ? x.array : null; if (a) for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; } } w.castShadow = o.castShadow; w.receiveShadow = o.receiveShadow; w.renderOrder = o.renderOrder; o.parent.remove(o); g.add(w); }
  return g;
}
/** After bake(): the plain painted parts that only differ in colour become one, with the colours in it. */
export function blend(g) {
  const by = new Map(), c = new T.Color(); for (const o of [...g.children]) { const q = o.material; if (!o.isMesh || o.isInstancedMesh || o.name || o.children.length || o.userData.live || Array.isArray(q) || odd(q) || q.map || q.bumpMap || q.normalMap || q.emissiveMap || (q.emissive && q.emissive.r + q.emissive.g + q.emissive.b > .003 && q.emissiveIntensity > 0)) continue; const id = [q.type, Math.round(q.roughness * 4), Math.round(q.metalness * 2), q.side, q.flatShading, Math.round((q.clearcoat ?? 0) * 2), q.sheen > 0, q.transmission > 0, o.castShadow, o.renderOrder].join('|'); if (!by.has(id)) by.set(id, []); by.get(id).push(o); }
  for (const l of by.values()) {
    if (l.length < 2) continue; for (const o of l) { const q = o.geometry, n = q.attributes.position.count, was = q.attributes.color, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c.copy(o.material.color); if (o.material.vertexColors && was) { c.r *= was.getX(i); c.g *= was.getY(i); c.b *= was.getZ(i); } c.toArray(C, i * 3); } q.setAttribute('color', new T.BufferAttribute(C, 3)); }
    const one = l[0].material.clone(); one.color.set('#ffffff'); one.vertexColors = true; const w = new T.Group(); for (const o of l) { g.remove(o); o.material = one; w.add(o); } const r = bake(w).children[0]; g.add(r);
  } return g;
}
/** Parts that move by themselves, like a seat or a rocket: each one stays a part, with everything in it joined up. */
export function parts(g, k) { for (const o of [...g.children]) { if (!o.isGroup || !o.name || !o.userData.live || o.children.length < 4) continue; o.traverse(x => { if (x !== o && x.name) x.userData.live = true; }); o.userData.live = false; o.updateMatrixWorld(true); thrift(o, k); const b = blend(bake(o)); o.clear(); for (const x of [...b.children]) o.add(x); o.userData.live = true; } return g; }
/**
 * The same trick without using anything up: a copy of a lot of still things as a few big ones, for when nobody's moving them about.
 * `same` says which ones can share. `root` is what they're measured from. The originals stay where they were.
 */
export function melt(list, root, same = (o) => sign(o.material) + (o.castShadow ? 1 : 0) + o.renderOrder) {
  root.updateWorldMatrix(true, false); const back = root.matrixWorld.clone().invert(), by = new Map(), out = new T.Group(), m4 = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3();
  for (const o of list) { o.updateWorldMatrix(true, false); const k = same(o) + (o.geometry.attributes.color ? 'c' : ''); if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const l of by.values()) {
    let n = 0, ni = 0; for (const o of l) { const c = o.geometry.attributes.position.count; n += c; ni += o.geometry.index ? o.geometry.index.count : c; }
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), I = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), C = l[0].geometry.attributes.color && new Float32Array(n * 3); let a = 0, b = 0;
    for (const o of l) { const q = o.geometry, p = q.attributes.position, w = q.attributes.normal, u = q.attributes.uv, c = q.attributes.color; m4.multiplyMatrices(back, o.matrixWorld); nm.getNormalMatrix(m4); const flip = m4.determinant() < 0; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(P, (a + i) * 3); if (w) v.fromBufferAttribute(w, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3); if (u) { U[(a + i) * 2] = u.getX(i); U[(a + i) * 2 + 1] = u.getY(i); } if (C && c) { C[(a + i) * 3] = c.getX(i); C[(a + i) * 3 + 1] = c.getY(i); C[(a + i) * 3 + 2] = c.getZ(i); } } const x = q.index, k = x ? x.count : p.count; for (let i = 0; i < k; i += 3) { const t = [0, 1, 2].map(j => a + (x ? x.getX(i + j) : i + j)); if (flip) t.reverse(); I[b++] = t[0]; I[b++] = t[1]; I[b++] = t[2]; } a += p.count; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(I, 1)); const o = new T.Mesh(g, l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; o.renderOrder = l[0].renderOrder; out.add(o);
  }
  return out;
}
/** Everything in it, gone from the graphics card. Shared pictures stay. */
export const scrap = (o) => o.traverse(x => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.userData.keep) { for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k] && !m[k].userData?.keep) m[k].dispose(); m.dispose(); } });
/** A soft round light to stand in for a bloom. */
let soft = null;
export const halo = (c, size, k = 1) => { soft ??= (() => { const t = draw(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); t.userData = { keep: true }; return t; })(); const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: col(c).multiplyScalar(k), transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); s.scale.setScalar(size); s.userData.live = true; return s; };
export { T };
