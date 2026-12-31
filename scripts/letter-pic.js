// @ts-nocheck
// The Messages icon: an envelope with a moon pressed into the wax. Open a page that imports this, call it, trim what comes back, and
// save it as public/icons/letters.webp. `open` is the one with the letter coming out, for the top of an empty box.
import { bench, T } from '../src/scene/mini.js';

const { put, slab, moonS, col } = bench;
const M = (c, r = .42, o = {}) => new T.MeshPhysicalMaterial({ color: col(c), roughness: r, clearcoat: .55, clearcoatRoughness: .25, ...o });
const poly = (p) => { const s = new T.Shape(); p.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; };
const round = (w, h, r) => { const s = new T.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
export function makeEnvelope(open) {
  const g = new T.Group(), paper = M('#fff8e6'), fold = M('#ffeabf'), under = M('#f0bf7c'), wax = M('#6d35e8', .2, { clearcoat: 1, clearcoatRoughness: .08 }), gold = M('#ffc93a', .2, { metalness: .5, emissive: col('#ff9a1a'), emissiveIntensity: .25 });
  g.add(put(slab(round(1, .7, .13), .16, .045), paper, 0, 0, 0));
  g.add(put(slab(poly([[-.95, -.62], [0, .08], [.95, -.62]]), .035, .028), fold, 0, 0, .13));
  for (const s of [-1, 1]) g.add(put(slab(poly(s < 0 ? [[-.97, -.58], [-.97, .58], [-.12, 0]] : [[.97, .58], [.97, -.58], [.12, 0]]), .02, .02), paper, 0, 0, .118));
  if (open) {
    g.add(put(slab(poly([[-.95, .6], [.95, .6], [0, 1.34]]), .04, .03), under, 0, 0, -.05));
    g.add(put(slab(round(.8, .62, .07), .03, .02), M('#ffffff', .6), 0, .56, .045)); for (const [y, w] of [[.94, .5], [.76, .58], [.58, .4]]) g.add(put(slab(round(w, .028, .02), .012, .006), M('#b9a6e8', .7), (w - .58), y, .085));
  } else g.add(put(slab(poly([[-.96, .62], [.96, .62], [0, -.16]]), .05, .038), fold, 0, .02, .165));
  const seal = new T.Group(), blob = new T.Shape(); for (let i = 0; i <= 60; i += 1) { const a = i / 60 * Math.PI * 2, r = .29 + Math.sin(a * 5 + 1) * .012 + Math.sin(a * 3) * .014; blob[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  seal.add(put(slab(blob, .06, .05), wax, 0, 0, 0), put(new T.TorusGeometry(.215, .018, 12, 48), M('#8a55ff', .2), 0, 0, .09), put(slab(moonS(.15), .04, .022), gold, -.01, 0, .1, [0, 0, -.35])); seal.position.set(0, open ? -.06 : -.1, open ? .2 : .25); g.add(seal);
  return g;
}
export function shootLetter(open = false, W = 1000) {
  const c = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setClearColor(0, 0); gl.setSize(W, W, false); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.3; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, .1, 40); cam.position.set(0, .35, 9); cam.lookAt(0, open ? .28 : 0, 0);
  const key = new T.DirectionalLight('#fff4e0', 2.9); key.position.set(-3, 5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); key.shadow.radius = 5;
  const rim = new T.DirectionalLight('#7aa8ff', 1.5); rim.position.set(5, 1, 2); s.add(new T.HemisphereLight('#dfe8ff', '#7a4a6a', 1.25), key, rim);
  const o = makeEnvelope(open); o.traverse((x) => { if (x.isMesh) x.castShadow = x.receiveShadow = true; }); o.rotation.set(-.08, -.34, .1); s.add(o); gl.render(s, cam); const u = c.toDataURL(); gl.dispose(); return u;
}
