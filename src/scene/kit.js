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
