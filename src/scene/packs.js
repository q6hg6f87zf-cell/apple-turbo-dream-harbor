// @ts-nocheck
// What Georgie carries on trips. Every pack takes two colours, a patch from somewhere he's been, and has a seat for a friend.
// They're built with the same tools as his hats, handed in as `H`, and stand behind him: out is minus z.
import { critter3d } from './critters3d.js';

const patches = new Map();
/** A rounded box, softer than a plain one. */
const soft = (H, w, h, d, r = .035, bev = .014) => { const s = new H.T.Shape(), a = Math.min(r, w / 2 - .001, h / 2 - .001); s.moveTo(-w / 2 + a, -h / 2); s.lineTo(w / 2 - a, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + a); s.lineTo(w / 2, h / 2 - a); s.quadraticCurveTo(w / 2, h / 2, w / 2 - a, h / 2); s.lineTo(-w / 2 + a, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - a); s.lineTo(-w / 2, -h / 2 + a); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + a, -h / 2); return H.slab(s, d, bev); };
const straps = (H, g, m) => { for (const x of [-1, 1]) g.add(H.put(H.tube([[x * .14, .19, .0], [x * .225, .13, .1], [x * .25, 0, .15], [x * .235, -.1, .1], [x * .15, -.15, -.01]], .0135, 26), m)); };
const studs = (H, g, m, list, r = .009) => { for (const p of list) g.add(H.put(H.ball(r, 10), m, ...p)); };

/** Each one hangs its parts on `g` and says where a friend sits: [x, y, z], how big, and how far in they are. */
const PACK = {
  satchel(H, g, k) {
    const m = H.flat(k.main, .82), f = H.flat(k.flap, .78), b = H.flat('#ffc13a', .3, .85);
    g.add(H.put(soft(H, .31, .25, .09), m, 0, -.03, -.075), H.put(soft(H, .325, .17, .02, .05), f, 0, .035, -.132, [.07, 0, 0]), H.put(soft(H, .3, .03, .1, .014), f, 0, .1, -.076));
    for (const x of [-.085, .085]) g.add(H.put(soft(H, .024, .1, .008, .008, .003), f, x, -.055, -.146), H.put(soft(H, .036, .028, .01, .006, .003), b, x, -.05, -.152));
    straps(H, g, f); return { seat: [0, .115, -.075], s: .9 };
  },
  ranger(H, g, k) {
    const m = H.flat(k.main, .85), f = H.flat(k.flap, .8), b = H.flat('#ffc13a', .3, .85), rope = H.flat('#e2bf82', .9), roll = H.flat('#dfe4f4', .95);
    g.add(H.put(soft(H, .33, .34, .12, .05), m, 0, 0, -.09), H.put(soft(H, .345, .1, .145, .045), f, 0, .145, -.09), H.put(soft(H, .22, .14, .045, .03), f, 0, -.07, -.175), H.put(soft(H, .225, .05, .055, .02), m, 0, -.005, -.176));
    for (const x of [-1, 1]) { g.add(H.put(soft(H, .06, .18, .09, .02), f, x * .185, -.05, -.09)); g.add(H.put(new H.T.CapsuleGeometry(.024, .1, 6, 14), H.flat('#7aa0c8', .3, .5), x * .185, .035, -.09)); g.add(H.put(soft(H, .022, .16, .008, .006, .003), f, x * .085, .09, -.168), H.put(soft(H, .034, .024, .01, .006, .003), b, x * .085, .045, -.2)); }
    g.add(H.put(new H.T.CapsuleGeometry(.045, .28, 8, 22), roll, 0, -.2, -.1, [0, 0, H.PI / 2])); for (const x of [-.1, .1]) g.add(H.put(new H.T.TorusGeometry(.049, .007, 8, 26), rope, x, -.2, -.1, [0, H.PI / 2, 0]));
    straps(H, g, f); return { seat: [0, .195, -.09], s: .9 };
  },
  basket(H, g, k) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = k.main; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const o = (i + j) % 2; x.fillStyle = o ? 'rgba(255,240,200,.30)' : 'rgba(40,16,4,.34)'; x.beginPath(); x.roundRect(i * 16 + 1, j * 16 + (o ? 4 : 1), 14, o ? 8 : 14, 4); x.fill(); } const t = new H.T.CanvasTexture(c); t.colorSpace = H.T.SRGBColorSpace; t.wrapS = t.wrapT = H.T.RepeatWrapping; t.repeat.set(5, 2.4);
    const w = new H.T.MeshStandardMaterial({ map: t, roughness: .8, side: H.T.DoubleSide }), f = H.flat(k.flap, .8), wall = H.lathe([[.0, -.17], [.105, -.17], [.125, -.15], [.148, .06], [.155, .09]], 40); g.add(H.put(wall, w, 0, 0, -.13, [0, 0, 0], [1.12, 1, .82]), H.put(new H.T.TorusGeometry(.156, .017, 10, 44), f, 0, .09, -.13, [H.PI / 2, 0, 0], [1.12, .82, 1]), H.put(new H.T.TorusGeometry(.12, .012, 8, 40), f, 0, -.165, -.13, [H.PI / 2, 0, 0], [1.12, .82, 1]));
    // A checked cloth, hung over the side.
    const q = document.createElement('canvas'); q.width = q.height = 64; const y = q.getContext('2d'); y.fillStyle = '#fff6e8'; y.fillRect(0, 0, 64, 64); y.fillStyle = 'rgba(216,32,56,.55)'; for (let i = 0; i < 4; i++) { y.fillRect(i * 16, 0, 8, 64); y.fillRect(0, i * 16, 64, 8); } const cl = new H.T.CanvasTexture(q); cl.colorSpace = H.T.SRGBColorSpace; const p = new H.T.PlaneGeometry(.2, .13, 14, 6), P = p.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i), v = .065 - P.getY(i); P.setZ(i, -Math.sqrt(Math.max(0, .029 - u * u * .62)) - .012 * Math.sin(u * 46) * v * 7); } p.computeVertexNormals(); g.add(H.put(p, new H.T.MeshStandardMaterial({ map: cl, roughness: .9, side: H.T.DoubleSide }), 0, .038, -.118));
    straps(H, g, f); return { seat: [0, -.02, -.13], s: 1, deep: true };
  },
  booster(H, g, k, tick) {
    const m = H.paint('candy', k.main, k.flap), f = H.flat(k.flap, .35, .4), d = H.flat('#3a3f52', .4, .8), fires = [];
    g.add(H.put(soft(H, .2, .22, .07, .03), d, 0, 0, -.05)); for (const x of [-1, 1]) { const o = new H.T.Group(); o.add(H.put(H.lathe([[0, -.13], [.05, -.13], [.066, -.1], [.066, .06], [.058, .14], [.03, .19], [0, .2]], 32), m), H.put(new H.T.TorusGeometry(.0665, .008, 8, 34), f, 0, .06, 0, [H.PI / 2, 0, 0]), H.put(new H.T.TorusGeometry(.0665, .008, 8, 34), f, 0, -.07, 0, [H.PI / 2, 0, 0]), H.put(H.lathe([[.034, -.13], [.052, -.18], [.046, -.18], [.03, -.13]], 28), d)); const s = new H.T.Shape(); s.moveTo(0, .02); s.lineTo(.07, -.06); s.lineTo(.07, -.12); s.lineTo(0, -.09); s.closePath(); o.add(H.put(H.slab(s, .008, .004), f, x * .06, 0, 0, [0, x > 0 ? 0 : H.PI, 0])); const fl = H.put(H.lathe([[0, 0], [.03, -.03], [.022, -.09], [0, -.16]], 18), new H.T.MeshBasicMaterial({ color: H.col('#ffb03a'), transparent: true, opacity: .85, depthWrite: false, blending: H.T.AdditiveBlending }), 0, -.172, 0); fires.push(fl); o.add(fl); o.position.set(x * .095, 0, -.115); g.add(o); }
    g.add(H.put(H.ball(.014, 14), H.glow('#ff5a5a', 1.1), -.02, .06, -.09), H.put(H.ball(.014, 14), H.glow('#5cff9a', 1.1), .02, .06, -.09)); straps(H, g, d); tick.push(t => fires.forEach((q, i) => { q.scale.set(1, .55 + .3 * Math.sin(t * 23 + i * 2) * Math.sin(t * 7), 1); })); return { seat: [0, .16, -.105], s: .85 };
  },
  birdhouse(H, g, k) {
    const m = H.flat(k.main, .8), f = H.flat(k.flap, .75), d = H.flat('#1c1018', .9), s = new H.T.Shape(); s.moveTo(-.12, -.16); s.lineTo(.12, -.16); s.lineTo(.12, .06); s.lineTo(0, .17); s.lineTo(-.12, .06); s.closePath(); g.add(H.put(H.slab(s, .15, .008), m, 0, 0, -.11));
    for (const x of [-1, 1]) g.add(H.put(soft(H, .2, .022, .2, .008, .005), f, x * .078, .128, -.11, [0, 0, -x * .74])); g.add(H.put(new H.T.CylinderGeometry(.045, .045, .012, 30), d, 0, .025, -.192, [H.PI / 2, 0, 0]), H.put(new H.T.TorusGeometry(.047, .008, 8, 34), f, 0, .025, -.196), H.put(new H.T.CylinderGeometry(.007, .007, .06, 8), f, 0, -.045, -.215, [H.PI / 2, 0, 0]));
    for (const y of [-.12, -.08]) g.add(H.put(soft(H, .225, .006, .004, .002, .002), f, 0, y, -.19)); straps(H, g, f); return { seat: [0, .195, -.11], s: .85, patch: [0, -.1, -.199, .04] };
  },
  lamp(H, g, k, tick) {
    const m = H.flat(k.main, .6, .3), f = H.flat(k.flap, .7), b = H.flat('#c98a34', .3, .95), l = []; g.add(H.put(soft(H, .24, .26, .06, .03), f, 0, -.02, -.055)); for (const x of [-.09, .09]) g.add(H.put(new H.T.CylinderGeometry(.012, .012, .52, 12), m, x, .1, -.1)); g.add(H.put(new H.T.CylinderGeometry(.011, .011, .3, 12), m, 0, .345, -.1, [0, 0, H.PI / 2]), H.put(new H.T.CylinderGeometry(.01, .01, .19, 12), m, 0, -.08, -.1, [0, 0, H.PI / 2]));
    for (const [x, y, s, c] of [[-.15, .27, 1, '#ffb53d'], [.15, .25, .85, '#ff9a4a'], [0, -.03, .8, '#ffd27a']]) { const o = new H.T.Group(); o.add(H.put(new H.T.CylinderGeometry(.03, .034, .065, 18), H.glow(c, 1.1)), H.put(new H.T.CylinderGeometry(.04, .04, .01, 18), b, 0, -.037), H.put(new H.T.ConeGeometry(.044, .03, 18), b, 0, .046), H.put(new H.T.TorusGeometry(.015, .003, 8, 18), b, 0, .068)); for (let i = 0; i < 4; i++) { const a = i * H.PI / 2 + .4; o.add(H.put(new H.T.CylinderGeometry(.003, .003, .07), b, Math.cos(a) * .037, 0, Math.sin(a) * .037)); } o.position.set(x, y, -.13); o.scale.setScalar(s); g.add(o); l.push(o); }
    straps(H, g, f); tick.push(t => l.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.9 + i * 2) * .16; })); return { seat: [0, .11, -.12], s: .8, patch: null };
  },
  chest(H, g, k, tick) {
    const m = H.flat(k.main, .75), f = H.flat(k.flap, .7), b = H.flat('#ffc13a', .24, .95), gold = H.flat('#ffc93a', .2, .9, .28); g.add(H.put(soft(H, .32, .17, .16, .015, .01), m, 0, -.06, -.12)); const lid = new H.T.Group(), L = new H.T.CylinderGeometry(.09, .09, .335, 28, 1, false, 0, H.PI); const lm = H.flat(k.main, .75); lm.side = H.T.DoubleSide; lid.add(H.put(L, lm, 0, 0, -.082, [0, 0, H.PI / 2]), H.put(new H.T.PlaneGeometry(.32, .16), H.flat(k.flap, .9), 0, .012, -.082, [H.PI / 2, 0, 0])); for (const x of [-.13, 0, .13]) lid.add(H.put(new H.T.TorusGeometry(.092, .009, 8, 26, H.PI), b, x, 0, -.082, [0, H.PI / 2, 0])); lid.position.set(0, .03, -.036); lid.rotation.x = .85; const hinge = new H.T.Group(); hinge.add(lid); g.add(hinge);
    for (const x of [-.13, 0, .13]) g.add(H.put(soft(H, .02, .185, .172, .004, .004), b, x, -.06, -.12)); g.add(H.put(soft(H, .05, .055, .012, .01, .004), b, 0, -.02, -.212), H.put(H.ball(.008, 10), f, 0, -.02, -.222)); for (let i = 0; i < 20; i++) { const a = i * 2.4, r = .018 * Math.sqrt(i); g.add(H.put(new H.T.CylinderGeometry(.021, .021, .007, 16), gold, Math.cos(a) * r * 1.6, .03 + (i % 4) * .007, -.13 + Math.sin(a) * r * .7, [Math.sin(i) * .6, 0, Math.cos(i * 1.7) * .6])); }
    straps(H, g, f); tick.push(t => { lid.rotation.x = .85 + Math.sin(t * 1.6) * .05; }); return { seat: [0, .045, -.135], s: .85, patch: [.085, -.095, -.214, .036] };
  },
  radio(H, g, k, tick) {
    const m = H.flat(k.main, .5), f = H.flat(k.flap, .6), d = H.flat('#1c1a26', .6), b = H.flat('#d8dcec', .25, .9); g.add(H.put(soft(H, .31, .25, .11, .03), m, 0, -.01, -.09), H.put(soft(H, .32, .035, .12, .015), f, 0, .105, -.09), H.put(new H.T.CylinderGeometry(.068, .068, .012, 36), d, -.068, -.025, -.158, [H.PI / 2, 0, 0]), H.put(new H.T.TorusGeometry(.07, .008, 8, 40), b, -.068, -.025, -.163)); for (let i = 1; i < 4; i++) g.add(H.put(new H.T.TorusGeometry(.016 * i, .0025, 6, 28), b, -.068, -.025, -.166));
    g.add(H.put(soft(H, .1, .045, .008, .008, .003), H.glow('#ffcf7a', 1), .075, .035, -.158)); const n = H.put(new H.T.BoxGeometry(.004, .036, .004), H.glow('#ff4a4a', 1), .075, .035, -.168); g.add(n); const dl = []; for (const x of [.045, .105]) { const q = H.put(new H.T.CylinderGeometry(.019, .021, .02, 20), b, x, -.05, -.165, [H.PI / 2, 0, 0]); g.add(q); dl.push(q); } g.add(H.put(new H.T.CylinderGeometry(.004, .005, .34, 8), b, .12, .28, -.1, [0, 0, -.16]), H.put(H.ball(.013, 12), H.glow('#ff5a6a', 1.1), .147, .448, -.1)); straps(H, g, f); tick.push(t => { n.position.x = .075 + Math.sin(t * .7) * .036; }); return { seat: [-.02, .13, -.09], s: .85, patch: [.075, -.105, -.157, .034] };
  },
  crater(H, g, k) {
    const m = H.paint('moon', k.main, k.flap), f = H.flat(k.flap, .7); m.emissive = H.col('#ffe9b0'); m.emissiveIntensity = .12; g.add(H.put(H.ball(.19, 40), m, 0, -.01, -.15, [0, 0, 0], [1, .96, .8])); for (const [a, b, r] of [[.3, .35, .042], [-.5, .1, .03], [.1, -.4, .036], [-.2, .62, .024], [.62, -.12, .026]]) { const x = Math.sin(a) * Math.cos(b) * .19, y = Math.sin(b) * .185, z = -Math.cos(a) * Math.cos(b) * .152; const o = H.put(new H.T.TorusGeometry(r, r * .24, 8, 26), m, x, y - .01, z - .15); o.lookAt(x * 2, y * 2 - .01, z * 2 - .15); g.add(o); } straps(H, g, f); return { seat: [0, .165, -.14], s: .85, patch: null };
  },
};
export const PACK_IDS = Object.keys(PACK);

/** The pack itself, sewn patch and all, and whoever's riding. Resolves once its pictures are in. */
export async function makePack(H, kit, rider, tick) {
  const g = new H.T.Group(), at = (PACK[kit.pack] ?? PACK.satchel)(H, g, kit, tick), spot = at.patch === undefined ? { satchel: [0, .02, -.157, .048], ranger: [0, -.085, -.215, .046], basket: [0, -.075, -.257, .046], booster: [.09, .01, -.182, .034] }[kit.pack] : at.patch; let wait;
  if (kit.patch && spot) {
    const [x, y, z, r] = spot; if (!patches.has(kit.patch)) patches.set(kit.patch, new H.T.TextureLoader().loadAsync(`/far/s/${kit.patch}.webp`).then(t => { t.colorSpace = H.T.SRGBColorSpace; t.userData.keep = true; const a = t.image.width / t.image.height; t.repeat.set(1 / a, 1); t.offset.set((1 - 1 / a) / 2, 0); return t; }).catch(() => { patches.delete(kit.patch); return null; }));
    wait = patches.get(kit.patch).then(map => { if (!map) return; const tilt = kit.pack === 'basket' ? .09 : kit.pack === 'satchel' ? .07 : 0; g.add(H.put(new H.T.CircleGeometry(r, 36), new H.T.MeshStandardMaterial({ map, roughness: .85 }), x, y, z - .002, [tilt, H.PI, 0]), H.put(new H.T.TorusGeometry(r, r * .1, 8, 44), H.flat('#fff3da', .9), x, y, z - .002, [-tilt, 0, 0])); });
  }
  if (rider) {
    const o = critter3d(rider);
    if (o) {
      // Small enough to carry, whatever size they are at home. Anything that flies keeps up beside him.
      const s = Math.min(.36 / o.h, .2 / Math.max(.08, o.r)) * at.s * (rider === 'little-moon' ? .62 : 1), [x, y, z] = at.seat, r = o.root; r.scale.setScalar(s); g.add(r); let last = 0;
      const air = Boolean(o.fly);
      tick.push(t => { const dt = Math.min(.05, Math.max(0, t - last)); last = t; if (air) { r.position.set(x + .19 + Math.sin(t * 1.1) * .05, y + .2 + Math.sin(t * 1.9) * .035, z + .04 + Math.cos(t * 1.1) * .05); r.rotation.y = -.5 + Math.sin(t * .7) * .4; } else { r.position.set(x, y - (at.deep ? .02 : 0) + Math.abs(Math.sin(t * 2.1)) * .008, z); r.rotation.y = Math.sin(t * .55) * .55; r.rotation.z = Math.sin(t * 1.3) * .05; } o.step(t, dt, 0); });
    }
  }
  if (wait) await wait; return g;
}
