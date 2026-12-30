// @ts-nocheck
// Painting something another colour without it looking dipped. Only its own main colour changes, wherever that is: in the material,
// in the grain drawn on it, or in each leaf. Everything else stays how it was made, and so does the light and dark of it.
import { T } from './kit.js';

/** What each thing's main colour is, to start with. `grey` is for stone and tin, `wide` for how far either side still counts, `skip` for
 * a colour that never changes, `bright` when it's only the light ones, and `bulk` when the colour's in every needle. */
const FROM = {
  rocker: ['#b4703a', { wide: .035 }], firepit: ['#8a8494', { grey: 1 }], pumpkin: ['#f2761e'], snowman: ['#d8283e'], xmastree: ['#238a52', { wide: .16, bulk: 1 }], cactus: ['#d0683a'], mailbox: ['#d8283e', { wide: .035 }], telescope: ['#5a3a8a', { wide: .16 }], guitar: ['#c86a28', { wide: .06 }], radio: ['#a8602c'],
  hockey: ['#e0182f'], canoe: ['#d83a2a'], flamingo: ['#ff5a9e', { wide: .13 }], windchime: ['#a8663a'], sunflowers: ['#3a86d0'], mushrooms: ['#e868c8', { wide: .5, skip: ['#2f7a4a', .12] }], arcade: ['#5a2cd8', { wide: .1 }], disco: ['#dfe8ff', { grey: 1 }], coffee: ['#2a7ab8'], birdhouse: ['#58b8a8', { wide: .12 }], ufo: ['#b8c4e0', { grey: 1 }],
  trophy: ['#ffbd3f', { wide: .12 }], globe: ['#1a2a7a', { wide: .14 }], wagonwheel: ['#a8693a'], lantern: ['#c89040', { wide: .1 }], chest: ['#9a5c30', { wide: .022 }], barrel: ['#a8663a'], chair: ['#7a9ac0', { wide: .14 }], stump: ['#7a4c2c'], rocks: ['#8a86a0', { grey: 1 }], flowers: ['#ff7aa8', { wide: .5, skip: ['#4f8a34', .13], bright: 1 }], sapling: ['#3a9a62', { wide: .16, bulk: 1 }], board: ['#d84a34', { wide: .022 }],
  trampoline: ['#2a7ae8', { wide: .12 }], slide: ['#ff3f5a', { wide: .1 }], swing: ['#a8693a', { wide: .035 }], pond: ['#8a86a0', { grey: 1 }], moonlamp: ['#fff2c4', { wide: .14 }], rocket: ['#ff3f5a'], tent: ['#e8503a'], hammock: ['#e8405a', { wide: .5, skip: ['#7a4c2c', .035] }], leaves: ['#e8701e', { wide: .14 }], pinwheel: ['#ff4f6a', { wide: .5 }], bigball: ['#ff4f5e', { wide: .06 }], arch: ['#fffaf0', { grey: 1 }], ramp: ['#e8503f', { wide: .045 }], hoop: ['#ffc53d', { wide: .12 }],
};
/** Whether there's any point offering it. A hill's whatever colour the ground is. */
export const paints = (k) => k in FROM;

const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hsl = (r, g, b) => { const a = Math.max(r, g, b), z = Math.min(r, g, b), l = (a + z) / 2, d = a - z; if (d < 1e-5) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1) + 1e-6); return [(a === r ? ((g - b) / d + 6) % 6 : a === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6, Math.min(1, s), l]; };
const rgb = (h, s, l, o) => { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h * 6) % 2 - 1)), m = l - c / 2, i = Math.floor(h * 6) % 6; const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][i]; o[0] = r + m; o[1] = g + m; o[2] = b + m; };
/** The one question: given this colour, what's it now? Works in the same numbers a paint tin does, not a lamp. */
function job(k, hex) {
  const [from, { grey = 0, wide = .085, skip, bright } = {}] = FROM[k], no = skip && hsl(...new T.Color(skip[0]).convertLinearToSRGB().toArray())[0], c = new T.Color(from).convertLinearToSRGB(), t = new T.Color(hex).convertLinearToSRGB(), [h0, , l0] = hsl(c.r, c.g, c.b), [h1, s1, l1] = hsl(t.r, t.g, t.b);
  return (r, g, b, o) => {
    const [h, s, l] = hsl(r, g, b), top = Math.max(r, g, b), pure = top < .004 ? 0 : (top - Math.min(r, g, b)) / top, off = Math.abs(((h - h0 + 1.5) % 1) - .5); let w = grey ? (1 - ease(.2, .36, pure)) * ease(.04, .16, l) : (1 - ease(wide, wide * 1.5 + .012, off)) * ease(.16, .36, pure) * ease(.012, .07, l);
    if (skip) w *= ease(skip[1] * .8, skip[1] * 1.15, Math.abs(((h - no + 1.5) % 1) - .5)); if (bright) w *= ease(.24, .4, l);
    if (w < .004) { o[0] = r; o[1] = g; o[2] = b; return; }
    // Light stays light and dark stays dark, moved along towards the new colour.
    const d = l - l0, L = Math.min(.985, Math.max(.02, l1 + d * (d > 0 ? Math.min(1, (1 - l1) / Math.max(.08, 1 - l0) * 1.1) : Math.min(1.1, l1 / Math.max(.08, l0) * 1.05 + .1))));
    rgb(h1, Math.min(1, s1 * (grey ? 1 : .55 + .45 * Math.min(1.2, s / .75))), L, o); o[0] = r + (o[0] - r) * w; o[1] = g + (o[1] - g) * w; o[2] = b + (o[2] - b) * w;
  };
}
/** Everything in here that's its main colour, in the new one. Goes over the model once, before it's squashed together. */
export function dye(root, k, hex) {
  if (!FROM[k]) return;
  const f = job(k, hex), bulk = FROM[k][1]?.bulk, o = [0, 0, 0], done = new Map(), skins = new Map(), c = new T.Color();
  const one = (q) => { q.convertLinearToSRGB(); f(q.r, q.g, q.b, o); q.setRGB(o[0], o[1], o[2]).convertSRGBToLinear(); };
  const list = (a) => { for (let i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)); one(c); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; };
  /** The picture that's wrapped round it. White wood with brown grain is brown, so it's the picture that's painted. */
  const skin = (m) => { if (skins.has(m)) return skins.get(m); const src = m.image; if (!src?.width) return m; const e = document.createElement('canvas'); e.width = src.width; e.height = src.height; const x = e.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, e.width, e.height), a = d.data; let hit = 0; for (let i = 0; i < a.length; i += 4) { const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255; if (bulk) o[0] = o[1] = o[2] = Math.min(1, (r * .3 + g * .59 + b * .11) * 1.5); else f(r, g, b, o); if (Math.abs(o[0] - r) + Math.abs(o[1] - g) + Math.abs(o[2] - b) > .02) hit++; a[i] = o[0] * 255; a[i + 1] = o[1] * 255; a[i + 2] = o[2] * 255; } if (!hit) { skins.set(m, m); return m; } x.putImageData(d, 0, 0); const t = m.clone(); t.source = new T.Source(e); t.userData = {}; t.needsUpdate = true; skins.set(m, t); return t; };
  const coat = (m, each) => {
    if (done.has(m)) return done.get(m); const n = m.clone(); n.userData = { ...m.userData }; if (Object.hasOwn(m, 'onBeforeCompile')) { n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; } if (n.userData.own) n.userData.own += hex; done.set(m, n);
    // Where the colour's in the picture, or in each leaf, the white underneath it stays white.
    if (n.color && bulk && m.map) { one(n.color); } else if (n.color && !((m.map || each) && m.color.r > .9 && m.color.g > .9 && m.color.b > .9)) one(n.color); if (n.map) n.map = skin(m.map); if (n.sheenColor && n.sheen > 0) one(n.sheenColor); if (n.emissive && n.emissive.r + n.emissive.g + n.emissive.b > .02) one(n.emissive); if (n.emissiveMap) n.emissiveMap = skin(m.emissiveMap); return n;
  };
  root.traverse((x) => { if (!x.isMesh || x.material.isShaderMaterial) return; const each = Boolean(x.instanceColor) || [x.material].flat().some(m => m.vertexColors); x.material = Array.isArray(x.material) ? x.material.map(m => coat(m, each)) : coat(x.material, each); if (x.instanceColor) list(x.instanceColor); else if (x.material.vertexColors && x.geometry.attributes.color) { x.geometry = x.geometry.clone(); list(x.geometry.attributes.color); } });
}
