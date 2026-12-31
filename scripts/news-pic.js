// @ts-nocheck
// The Updates chat's picture: a megaphone with a moon on it. Open a page that imports this, call it, trim what comes back, and save it
// as public/icons/news.webp. It's lit the same way as the envelope in letter-pic.js, so they look right side by side.
import { bench, T } from '../src/scene/mini.js';

const { put, slab, moonS, col } = bench;
const M = (c, r = .36, o = {}) => new T.MeshPhysicalMaterial({ color: col(c), roughness: r, clearcoat: .7, clearcoatRoughness: .18, ...o });
const lathe = (p) => new T.LatheGeometry(p.map(([r, y]) => new T.Vector2(r, y)), 72);
export function makeMegaphone() {
  const g = new T.Group(), horn = new T.Group();
  const ivory = M('#fff6e2', .34, { side: T.DoubleSide }), inside = M('#5a28d8', .3, { side: T.DoubleSide }), grape = M('#6d35e8', .24), gold = M('#ffc12e', .2, { metalness: .55, emissive: col('#ff9a1a'), emissiveIntensity: .2 }), red = M('#ff5a6a', .3);
  // The horn opens along +y, and the whole thing's tipped over afterwards.
  horn.add(put(lathe([[.2, 0], [.235, .2], [.31, .42], [.44, .64], [.63, .84], [.83, .97]]), ivory, 0, 0, 0));
  horn.add(put(lathe([[.17, .02], [.2, .22], [.27, .43], [.4, .66], [.59, .855], [.8, .98]]), inside, 0, 0, 0));
  horn.add(put(new T.TorusGeometry(.83, .058, 20, 80), gold, 0, .975, 0, [Math.PI / 2, 0, 0]));
  horn.add(put(new T.SphereGeometry(.135, 32, 24), gold, 0, .4, 0));
  horn.add(put(new T.CylinderGeometry(.235, .25, .5, 56), grape, 0, -.24, 0), put(new T.TorusGeometry(.246, .036, 16, 56), gold, 0, 0, 0, [Math.PI / 2, 0, 0]), put(new T.TorusGeometry(.25, .036, 16, 56), gold, 0, -.48, 0, [Math.PI / 2, 0, 0]), put(new T.SphereGeometry(.236, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), red, 0, -.49, 0));
  const grip = new T.CatmullRomCurve3([[0, 0, 0], [.02, -.2, 0], [.09, -.42, 0], [.12, -.58, 0]].map((p) => new T.Vector3(...p)));
  g.add(horn); horn.rotation.z = -1.16; horn.position.set(-.34, .02, 0);
  g.add(put(new T.TubeGeometry(grip, 40, .095, 20), grape, -.42, -.2, 0), put(new T.SphereGeometry(.1, 24, 18), grape, -.3, -.78, 0));
  const moon = put(slab(moonS(.13), .03, .018), gold, -.45, -.02, .27, [0, 0, -.5]); g.add(moon);
  // What's coming out of it.
  const arc = (r, a, w) => { const c = new T.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const t = .41 - a + (i / 14) * a * 2; return new T.Vector3(Math.cos(t) * r, Math.sin(t) * r, 0); })); const m = new T.Group(); m.add(put(new T.TubeGeometry(c, 40, w, 16), ivory, 0, 0, 0)); for (const e of [0, 1]) { const p = c.getPoint(e); m.add(put(new T.SphereGeometry(w, 16, 12), ivory, p.x, p.y, 0)); } return m; };
  const waves = new T.Group(); waves.add(arc(1.62, .26, .058), arc(1.92, .3, .058)); waves.position.set(-.42, -.02, .1); g.add(waves);
  return g;
}
export function shootNews(W = 1000) {
  const c = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setClearColor(0, 0); gl.setSize(W, W, false); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.3; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, .1, 40); cam.position.set(0, .35, 9); cam.lookAt(0, 0, 0);
  const key = new T.DirectionalLight('#fff4e0', 2.9); key.position.set(-3, 5, 6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); key.shadow.radius = 5;
  const rim = new T.DirectionalLight('#7aa8ff', 1.5); rim.position.set(5, 1, 2); s.add(new T.HemisphereLight('#dfe8ff', '#7a4a6a', 1.25), key, rim);
  const o = makeMegaphone(); o.traverse((x) => { if (x.isMesh) x.castShadow = x.receiveShadow = true; }); o.rotation.set(.06, -.3, .02); s.add(o); gl.render(s, cam); const u = c.toDataURL(); gl.dispose(); return u;
}
