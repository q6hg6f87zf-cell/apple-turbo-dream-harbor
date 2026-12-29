// @ts-nocheck
// Things on a shelf. Everything Georgie wears was made to be looked at up close, tens of thousands of triangles of it, and a house can have
// thirty of them out at once. So each one's cast again, small: the same shape and the same colours, in one piece a phone can carry.
import { T } from './kit.js';

let mats = null;
/** Everything on every shelf is made of one of these. The colour's in the shape itself. */
const stuff = () => (mats ??= Object.fromEntries([['matte', { roughness: .62, metalness: 0 }], ['shine', { roughness: .3, metalness: .05 }], ['metal', { roughness: .3, metalness: .85 }], ['glow', { roughness: .5, emissive: '#ffffff', emissiveIntensity: .8 }], ['clear', { roughness: .1, transparent: true, opacity: .4, depthWrite: false }]].map(([k, o]) => { const m = new T.MeshStandardMaterial({ vertexColors: true, color: '#ffffff', side: T.DoubleSide, ...o }); m.userData = { own: `figure:${k}`, keep: true }; if (k === 'glow') m.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=diffuseColor.rgb;'); }; return [k, m]; })));
const read = new Map();
/** A picture's colours, small, so they can be looked up by hand. */
function dots(map) {
  if (!map?.image) return null; if (read.has(map.uuid)) return read.get(map.uuid); let out = null;
  try { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(map.image, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, q = new T.Color(), lin = new Float32Array(256); for (let i = 0; i < 256; i++) lin[i] = q.setRGB(i / 255, 0, 0, T.SRGBColorSpace).r; out = (u, v, to) => { u = u * map.repeat.x + map.offset.x; v = v * map.repeat.y + map.offset.y; const a = Math.min(n - 1, Math.floor((u - Math.floor(u)) * n)), b = Math.min(n - 1, Math.floor((1 - (v - Math.floor(v))) * n)) * n; const p = (b + a) * 4; to[0] = lin[d[p]]; to[1] = lin[d[p + 1]]; to[2] = lin[d[p + 2]]; to[3] = d[p + 3] / 255; }; } catch { out = null; }
  if (read.size > 60) read.clear(); read.set(map.uuid, out); return out;
}
const kindOf = (m) => { if (m.fake) return m.fake; if (m.isMeshBasicMaterial) return m.opacity < .75 ? 'clear' : 'glow'; const e = m.emissive ? Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity : 0; return m.transparent && m.opacity < .75 && !m.map ? 'clear' : e > .5 ? 'glow' : m.metalness > .5 ? 'metal' : (m.roughness ?? 1) < .42 || (m.clearcoat ?? 0) > .3 ? 'shine' : 'matte'; };
/**
 * `root` in, a few plain meshes out, measured the same way. `fine` is how many steps across it's rounded to: anything closer together
 * than that becomes one point, which is what makes it light. `side` is how big it is.
 */
export function figurine(root, fine = 46, hint = '') {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), box = new T.Box3(), list = [], m4 = new T.Matrix4(), im = new T.Matrix4(), nm = new T.Matrix3(), v = new T.Vector3(), c = new T.Color(), px = [1, 1, 1, 1];
  root.traverse(o => { if (!o.isMesh || !o.visible || o.userData.strands) return; let m = [o.material].flat()[0]; const g = o.geometry?.attributes.position; if (!m || !g) return;
    // Surfaces that paint themselves can't be read, so they get their colour from whoever asked. Sparks and mist are left off.
    if (m.isShaderMaterial) { if (g.count < 180) return; const u = Object.values(m.uniforms ?? {}).find(q => q?.value?.isColor); m = { fake: m.transparent && !u ? 'clear' : 'glow', color: u ? u.value : new T.Color(m.transparent ? '#d4ecff' : hint || '#9ab8ff') }; } if (!m.color) return; if (hint && m.isMeshBasicMaterial && m.color.r + m.color.g + m.color.b < .06) m = { fake: 'glow', color: new T.Color(hint) }; list.push([o, m]); });
  if (!list.length) return null; { const b = new T.Box3(); for (const [o] of list) { if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox); } else { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); } box.union(b.applyMatrix4(m4.multiplyMatrices(back, o.matrixWorld))); } }
  const size = box.getSize(new T.Vector3()), per = fine / Math.max(size.x, size.y, size.z), lo = box.min, by = {};
  for (const [o, m] of list) {
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, I = g.index, k = kindOf(m), q = by[k] ??= { at: new Map(), p: [], n: [], c: [], w: [], i: [], a: [] }, tex = U && dots(m.map), glow = k === 'glow' && !(m.color.r + m.color.g + m.color.b > .3);
    // A thing that's all pattern keeps its pattern: small, busy parts are rounded off less.
    for (let n = 0, many = o.isInstancedMesh ? o.count : 1; n < many; n++) {
      m4.multiplyMatrices(back, o.matrixWorld); c.copy(glow && m.emissive ? m.emissive : m.color); if (o.isInstancedMesh) { o.getMatrixAt(n, im); m4.multiply(im); if (o.instanceColor) { const a = o.instanceColor.array; c.r *= a[n * 3]; c.g *= a[n * 3 + 1]; c.b *= a[n * 3 + 2]; } } nm.getNormalMatrix(m4); const flip = m4.determinant() < 0, mine = new Int32Array(P.count);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); const X = v.x, Y = v.y, Z = v.z; if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); if (flip) v.negate();
        const key = ((Math.round((X - lo.x) * per) * 256 + Math.round((Y - lo.y) * per)) * 256 + Math.round((Z - lo.z) * per)) * 27 + (v.x > .3 ? 1 : v.x < -.3 ? 2 : 0) * 9 + (v.y > .3 ? 1 : v.y < -.3 ? 2 : 0) * 3 + (v.z > .3 ? 1 : v.z < -.3 ? 2 : 0); let j = q.at.get(key); if (j === undefined) { j = q.w.length; q.at.set(key, j); q.p.push(0, 0, 0); q.n.push(0, 0, 0); q.c.push(0, 0, 0); q.w.push(0); q.a.push(0); }
        let r = c.r, e = c.g, b = c.b; px[3] = 1; if (tex) { tex(U.getX(i), U.getY(i), px); r *= px[0]; e *= px[1]; b *= px[2]; } if (C && m.vertexColors) { r *= C.getX(i); e *= C.getY(i); b *= C.getZ(i); }
        const a = j * 3; q.p[a] += X; q.p[a + 1] += Y; q.p[a + 2] += Z; q.n[a] += v.x; q.n[a + 1] += v.y; q.n[a + 2] += v.z; q.c[a] += r; q.c[a + 1] += e; q.c[a + 2] += b; q.w[j]++; q.a[j] += m.transparent || m.alphaTest ? px[3] : 1; mine[i] = j;
      }
      const L = I ? I.count : P.count; for (let i = 0; i < L; i += 3) { const a = mine[I ? I.getX(i) : i], b = mine[I ? I.getX(i + 1) : i + 1], d = mine[I ? I.getX(i + 2) : i + 2]; if (a === b || b === d || a === d) continue; if (flip) q.i.push(a, d, b); else q.i.push(a, b, d); }
    }
  }
  const out = new T.Group();
  for (const [k, q] of Object.entries(by)) { if (!q.i.length) continue; const n = q.w.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); for (let j = 0; j < n; j++) { const w = q.w[j], a = j * 3, l = Math.hypot(q.n[a], q.n[a + 1], q.n[a + 2]) || 1; for (let s = 0; s < 3; s++) { P[a + s] = q.p[a + s] / w; N[a + s] = q.n[a + s] / l; C[a + s] = q.c[a + s] / w; } }
    // The same triangle twice over, once everything's rounded, is one triangle.
    const seen = new Set(), I = []; for (let i = 0; i < q.i.length; i += 3) { const a = q.i[i], b = q.i[i + 1], d = q.i[i + 2], x = Math.min(a, b, d), z = Math.max(a, b, d), s = (x * n + (a + b + d - x - z)) * n + z; if (seen.has(s)) continue; seen.add(s); if (q.a[a] / q.w[a] + q.a[b] / q.w[b] + q.a[d] / q.w[d] < 1.1) continue; I.push(a, b, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(n > 65535 ? new T.BufferAttribute(new Uint32Array(I), 1) : new T.BufferAttribute(new Uint16Array(I), 1)); const o = new T.Mesh(g, stuff()[k]); o.castShadow = false; o.receiveShadow = k !== 'clear' && k !== 'glow'; if (k === 'clear') o.renderOrder = 2; out.add(o); }
  return out;
}
