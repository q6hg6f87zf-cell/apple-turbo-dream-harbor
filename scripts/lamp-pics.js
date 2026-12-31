// @ts-nocheck
// The lanterns friends light for each other: five of them, each one finer than the last. The glass is empty, because whoever's lantern
// it is looks out through it. Open a page that imports this, call `shootLamp` for each name in LAMPS, trim what comes back, and save
// it in public/lamps.
import { bench, T } from '../src/scene/mini.js';

const { put, lathe, tube, slab, starS, moonS, col } = bench, PI = Math.PI;
const metal = (c, rough = .3, o = {}) => new T.MeshPhysicalMaterial({ color: col(c), metalness: .92, roughness: rough, envMapIntensity: 1.35, ...o });
const gem = (c, e = .5) => new T.MeshPhysicalMaterial({ color: col(c), emissive: col(c), emissiveIntensity: e * .55, envMapIntensity: .45, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 });
/** Beads, rivets, scallops: the same thing all the way round. */
const ring = (g, n, r, y, make, turn = 0) => { for (let i = 0; i < n; i += 1) { const a = i / n * PI * 2 + turn, o = make(i); o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.rotation.y = a; g.add(o); } };
const ballM = (r, m) => new T.Mesh(new T.SphereGeometry(r, 20, 14), m);
const band = (r, t, m, y) => put(new T.TorusGeometry(r, t, 16, 80).rotateX(PI / 2), m, 0, y, 0);
/** What each one's made of, and how it's been finished. */
export const LAMPS = {
  tin: { m: '#9aa6b8', d: '#566274', rough: .46, wires: 0 },
  copper: { m: '#e0824a', d: '#7c3a1c', rough: .27, wires: 2, rivets: 14, patina: '#3fa58c' },
  silver: { m: '#eaf2ff', d: '#7f93b8', rough: .15, wires: 2, scallops: 16, stars: 7, gem: '#1a7cff' },
  gold: { m: '#ffc34a', d: '#a8641a', rough: .17, wires: 2, scallops: 18, stars: 9, crown: true, drops: 'star', gem: '#ff1650' },
  moon: { m: '#d9cdfa', d: '#6d56c8', rough: .12, wires: 2, scallops: 20, stars: 9, crown: true, moon: true, drops: 'moon', gem: '#12d8c4', pearl: true },
};
export function makeLamp(k) {
  const d = LAMPS[k], g = new T.Group(), sheen = d.pearl ? { iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 620], clearcoat: 1, clearcoatRoughness: .06, metalness: .55 } : {};
  const m = metal(d.m, d.rough, sheen), dk = metal(d.d, d.rough + .12, d.pearl ? { metalness: .7 } : {}), trim = d.pearl ? metal('#ffd884', .16) : k === 'silver' ? metal('#ffffff', .1) : k === 'copper' ? metal('#ffb072', .2) : k === 'gold' ? metal('#fff0b0', .12) : dk;
  // The glass: a round belly, clear in the middle, with the light caught on it.
  const R = .62;
  // ---- the foot ----
  g.add(new T.Mesh(lathe([[0, -1.08], [.5, -1.08], [.56, -1.05], [.56, -.98], [.5, -.94], [.42, -.9], [.4, -.82], [.44, -.76], [.5, -.7], [.5, -.63], [.44, -.6], [0, -.6]], 72), m));
  g.add(band(.555, .026, trim, -1.015), band(.5, .02, trim, -.665));
  // ---- the cap ----
  const cap = k === 'tin' ? [[.44, .58], [.52, .6], [.54, .66], [.46, .72], [.3, .86], [.17, .93], [.17, 1.02], [.22, 1.05], [.2, 1.1], [0, 1.13]]
    : [[.44, .58], [.54, .6], [.57, .66], [.5, .73], [.43, .8], [.33, .87], [.21, .92], [.18, .98], [.18, 1.04], [.25, 1.08], [.23, 1.13], [.12, 1.19], [0, 1.21]];
  g.add(new T.Mesh(lathe(cap, 72), m), band(.545, .024, trim, .645), band(.19, .018, trim, .96));
  if (d.rivets) for (const y of [-.8, .765]) ring(g, d.rivets, y < 0 ? .425 : .47, y, () => ballM(.022, trim));
  if (d.patina) { const p = metal(d.patina, .7, { metalness: .2 }); g.add(band(.565, .009, p, -.972), band(.2, .009, p, .985), band(.5, .008, p, .735)); }
  if (d.scallops) ring(g, d.scallops, .53, .575, () => { const s = ballM(.056, trim); s.scale.set(1, .9, .5); return s; });
  if (d.stars) { const s = slab(starS(.062, .027), .012, .006); ring(g, d.stars, .405, .805, () => { const o = new T.Group(), q = new T.Mesh(s, gem('#ffe9a8', .9)); q.rotation.x = -.86; o.add(q); return o; }); }
  // ---- wires down the sides, out of the way of whoever's looking out ----
  if (d.wires) for (const s of [-1, 1]) { const p = [[.5, -.66], [.62, -.4], [.685, 0], [.62, .4], [.5, .62]].map(([x, y]) => [s * x, y, 0]); g.add(new T.Mesh(tube(p, .026, 60, 12), m)); g.add(put(new T.SphereGeometry(.05, 20, 14), trim, s * .685, 0, 0)); if (d.gem) g.add(put(new T.SphereGeometry(.036, 20, 14), gem(d.gem, .6), s * .7, 0, .035)); }
  else for (const s of [-1, 1]) g.add(new T.Mesh(tube([[.5, -.66], [.66, -.58], [.69, 0], [.66, .56], [.5, .62]].map(([x, y]) => [s * x, y, 0]), .034, 60, 12), m));
  if (d.gem) { g.add(put(new T.SphereGeometry(.075, 28, 20), gem(d.gem, .55), 0, -.85, .4, [0, 0, 0], [1, 1, .6]), put(new T.TorusGeometry(.082, .017, 12, 36), trim, 0, -.85, .405)); }
  if (d.crown) ring(g, 9, .22, 1.12, (i) => { const o = new T.Group(); o.add(put(new T.ConeGeometry(.034, .11, 16), trim, 0, .05, 0), put(new T.SphereGeometry(.021, 14, 10), i % 3 ? trim : gem(d.gem, .7), 0, .115, 0)); return o; });
  // ---- the handle ----
  const top = k === 'tin' ? 1.1 : 1.18;
  g.add(new T.Mesh(tube(Array.from({ length: 13 }, (_, i) => { const a = PI * i / 12; return [Math.cos(a) * .245, top - .1 + Math.sin(a) * .3, 0]; }), .026, 80, 12), dk));
  for (const s of [-1, 1]) g.add(put(new T.SphereGeometry(.045, 20, 14), trim, s * .238, top - .1, 0));
  if (d.moon) g.add(put(slab(moonS(.12), .045, .018), metal('#ffe3a0', .14, { emissive: col('#ffc860'), emissiveIntensity: .35 }), .02, top + .27, .03, [0, 0, -.55]));
  if (d.drops) for (const s of [-1, 1]) { g.add(new T.Mesh(tube([[s * .56, .62, .06], [s * .7, .55, .08], [s * .74, .43, .09]], .009, 20, 8), trim)); g.add(put(slab(d.drops === 'star' ? starS(.085, .038) : moonS(.075), .026, .011), d.drops === 'star' ? trim : gem('#fff0c0', .4), s * .74, .345, .09, [0, 0, s * .15])); }
  return g;
}
/** The glass by itself: only where the light catches it, so it can go over a face. */
export function paintGlass(w, h, cx, cy, r, pearl) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
  let q = x.createRadialGradient(cx, cy, r * .74, cx, cy, r); q.addColorStop(0, 'rgba(255,240,210,0)'); q.addColorStop(.7, pearl ? 'rgba(190,170,255,.28)' : 'rgba(255,226,170,.2)'); q.addColorStop(1, 'rgba(30,14,40,.62)'); x.fillStyle = q; x.fillRect(0, 0, w, h);
  // A window, bent round the shoulder of it, and its ghost low on the other side.
  x.save(); x.translate(cx - r * .42, cy - r * .42); x.rotate(-.78); q = x.createLinearGradient(0, -r * .2, 0, r * .2); q.addColorStop(0, 'rgba(255,255,255,.82)'); q.addColorStop(1, 'rgba(255,255,255,.08)'); x.fillStyle = q; x.beginPath(); x.ellipse(0, -r * .08, r * .34, r * .12, 0, 0, 7); x.fill(); x.restore();
  x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = r * .035; x.beginPath(); x.arc(cx, cy, r * .88, .25, .95); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = r * .028; x.beginPath(); x.arc(cx, cy, r * .9, 3.6, 4.05); x.stroke();
  return c;
}
export async function shootLamp(k, W = 900, H = 1260) {
  const c = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setClearColor(0, 0); gl.setSize(W, H, false); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12;
  const s = new T.Scene(), cam = new T.PerspectiveCamera(16, W / H, .1, 40); cam.position.set(0, .34, 10.6); cam.lookAt(0, .22, 0);
  // Somewhere for the metal to be: a night sky over a warm fire, with a couple of bright windows in it.
  const e = document.createElement('canvas'); e.width = 1024; e.height = 512; const x = e.getContext('2d'); let q = x.createLinearGradient(0, 0, 0, 512); [[0, '#5a78c8'], [.42, '#8aa0e0'], [.5, '#ffe0b0'], [.6, '#a85a2c'], [1, '#241020']].forEach(([a, b]) => q.addColorStop(a, b)); x.fillStyle = q; x.fillRect(0, 0, 1024, 512);
  x.fillStyle = '#fff'; x.fillRect(120, 70, 110, 200); x.fillRect(560, 40, 60, 250); x.fillStyle = '#ffd9a0'; x.fillRect(800, 110, 150, 120); x.fillStyle = '#0a0c24'; x.fillRect(300, 60, 70, 220); x.fillRect(690, 60, 60, 220);
  const t = new T.CanvasTexture(e); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; const pm = new T.PMREMGenerator(gl); s.environment = pm.fromEquirectangular(t).texture;
  const key = new T.DirectionalLight('#fff2dc', 2.4); key.position.set(-4, 6, 7); const rim = new T.DirectionalLight('#8ab4ff', 2.2); rim.position.set(5, 2, -3); const fire = new T.PointLight('#ffa040', 9, 6); fire.position.set(0, 0, .5); s.add(key, rim, fire);
  const o = makeLamp(k); s.add(o); gl.render(s, cam);
  // Where the middle of the glass comes out in the picture.
  const at = (px, py) => { const v = new T.Vector3(px, py, 0).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }, [cx, cy] = at(0, -.01), r = at(.6, -.01)[0] - cx;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const y = out.getContext('2d'); y.drawImage(paintGlass(W, H, cx, cy, r, LAMPS[k].pearl), 0, 0); y.drawImage(c, 0, 0); gl.dispose(); return { url: out.toDataURL(), cx, cy, r };
}
