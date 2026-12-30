// @ts-nocheck
// Things for driving about with: a ramp, a ring to jump through, a ball as big as he is, a pile of leaves, and an arch to go under.
import { makeBloom } from './flowers.js';
import { K, PI, T, TAU, V } from './garden-land.js';
import { bake, box, thaw } from './kit.js';

const { mix } = K, put = K.put, col = K.col, std = K.std, phys = K.phys, C = (l) => new T.CatmullRomCurve3(l.map(p => V(...p))), S2 = [-1, 1];
const live = (o, name) => { o.userData.live = true; if (name) o.name = name; return o; }, many = (...a) => live(K.many(...a)), lines = (w, h, f, key, more) => K.drawn(w, h, f, { key: `toy:${key}`, ...more }), rod = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), ball = (r, a = 24, b = 16) => new T.SphereGeometry(r, a, b);

/** The ramp's side view: how high it is, that far up it, 0 to 1. He rolls on this, so the boards are laid on it too. */
export const RAMP = { l: 1.8, w: 1.1, h: .66, at: (v) => .66 * Math.max(0, Math.min(1, v)) ** 1.45 };
/** Where the middle of the ring is, and how big a hole there is in it. */
export const HOOP = { y: 1.24, r: .56 };
/** How far apart the arch's legs are. */
export const ARCH = { x: .66 };

export const TOYS = {
  /** It's the ground itself that's a different shape. There's nothing to stand on it. */
  hill() {},
  /** Raked up all afternoon. It won't last. */
  leaves(g) {
    const leaf = (() => { const s = new T.Shape(), tips = [[0, 1], [.2, .62], [.5, .78], [.46, .44], [.86, .4], [.56, .14], [.66, -.12], [.24, -.08], [.05, -.34], [.02, -.8]]; s.moveTo(-.02, -.8); s.lineTo(.02, -.8); for (const [x, y] of [...tips].reverse().slice(1)) s.lineTo(x, y); for (const [x, y] of tips.slice(1, -1)) s.lineTo(-x, y); const q = new T.ShapeGeometry(s).rotateX(-PI / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .16 * p.getX(i) ** 2 - .12 * p.getZ(i) ** 2); q.computeVertexNormals(); return q; })();
    const cs = ['#e8701e', '#d8401e', '#f0a52a', '#c2571a', '#ffc246', '#a83a1c'];
    g.add(put(K.bend(ball(1, 34, 14), v => { v.y = Math.max(-.02, v.y * .5 * (1 + .1 * Math.sin(v.x * 7) * Math.cos(v.z * 6))); v.x *= .8; v.z *= .74; }), std('#7a3c16', { roughness: 1 })));
    const m = std('#ffffff', { side: T.DoubleSide, roughness: .72 }); g.add(many(leaf, m, 480, (o, i, r) => { const u = Math.sqrt(r()), a = i * 2.39996, far = i > 432, d = far ? .84 + r() * .34 : u * .84, h = far ? .015 : .5 * Math.sqrt(Math.max(0, 1 - (d / .87) ** 2)) + .015; o.position.set(Math.cos(a) * d, h, Math.sin(a) * d * .94); o.rotation.set((r() - .5) * 1.1 + Math.sin(a) * d * (far ? .1 : .8), r() * TAU, (r() - .5) * 1.1 - Math.cos(a) * d * (far ? .1 : .8)); o.scale.setScalar(.095 + r() * .07); return col(cs[Math.floor(r() * cs.length)]).multiplyScalar(.82 + r() * .34); }, 8));
  },
  /** Three of them, and they never agree which way the wind's blowing. */
  pinwheel(g) {
    const stick = std('#f6efe2', { roughness: .5 }), pin = K.metal('#ffcf7a', .18); [['#ff4f6a', '#ffd23f', -.4, 1.18, .05, .33], ['#3aa8ff', '#ffffff', .06, 1.62, -.06, .4], ['#4ad08a', '#ff8ad0', .46, .98, .1, .3]].forEach(([a, b, x, h, z, r], i) => {
      g.add(put(rod(.02, .026, h, 12), stick, x, h / 2, z)); const w = new T.Group(); w.position.set(x, h, z + .05); w.rotation.set(0, (i - 1) * .22, 0);
      for (let k = 0; k < 6; k++) { const sail = K.sheet(8, 8, (u, v) => { const e = u * r, f = v * r * .56 * (1 - u * .35), curl = Math.sin(v * PI * .5); return [f * .92 - e * .06, e, .02 + curl * r * .34 * (1 - Math.abs(u - .55) * .9)]; }); const s = put(sail, phys(k % 2 ? a : b, { side: T.DoubleSide, roughness: .3, clearcoat: .7, clearcoatRoughness: .2 })); s.rotation.z = k / 6 * TAU; w.add(s); }
      w.add(put(ball(.032, 16, 12), pin, 0, 0, .1), put(rod(.008, .008, .12, 8).rotateX(PI / 2), pin, 0, 0, .04)); const o = bake(w); o.position.copy(w.position); o.rotation.copy(w.rotation); g.add(live(o, `spin${i}`));
    });
  },
  /** It came up to his chin. He's very brave about it. */
  bigball(g) {
    const t = lines(1024, 512, (x, w, h) => { const cs = ['#ff4f5e', '#fff6e4', '#ffb52e', '#fff6e4', '#2fa8e8', '#fff6e4']; for (let i = 0; i < 6; i++) { x.fillStyle = cs[i]; x.fillRect(i * w / 6, 0, w / 6 + 1, h); } x.strokeStyle = 'rgba(60,30,40,.28)'; x.lineWidth = 5; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(i * w / 6, 0); x.lineTo(i * w / 6, h); x.stroke(); } x.fillStyle = '#ffd23f'; for (let i = 0; i < 3; i++) { const cx = (i * 2 + 1.5) * w / 6, cy = h / 2; x.beginPath(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 22 : 46; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.fill(); } }, 'ball');
    g.add(put(ball(.42, 44, 30), phys('#ffffff', { map: t, roughness: .26, clearcoat: .9, clearcoatRoughness: .1 }))); for (const s of S2) g.add(put(K.turn([[0, .012], [.05, .012], [.062, .004], [.066, -.012]], 26), phys('#ffffff', { roughness: .2, clearcoat: 1 }), 0, s * .414, 0, [s < 0 ? PI : 0, 0, 0]));
  },
  /** White trellis, red roses, and a bee that's never there when you look. */
  arch(g) {
    const w = phys('#fffaf0', { roughness: .42, clearcoat: .35 }), X = ARCH.x, H = 1.26, path = (x, z) => C([[-x, 0, z], [-x, H * .55, z], [-x, H, z], [-x * .72, H + x * .72, z], [0, H + x, z], [x * .72, H + x * .72, z], [x, H, z], [x, H * .55, z], [x, 0, z]]);
    for (const z of [-.24, .24]) for (const [x, r] of [[X, .036], [X - .15, .02]]) g.add(put(K.loft(path(x, z), () => r, 44, 8), w)); const a = path(X - .075, 0); for (let i = 0; i < 27; i++) { const v = (i + .5) / 27, p = a.getPointAt(v); g.add(put(rod(.013, .013, .5, 6).rotateX(PI / 2), w, p.x, p.y, 0)); } for (const z of [-.24, .24]) for (let i = 0; i < 27; i++) { const v = (i + .5) / 27, p = path(X, z).getPointAt(v), q = path(X - .15, z).getPointAt(v), o = put(rod(.012, .012, p.distanceTo(q), 5), w); o.position.copy(p).lerp(q, .5); K.aim(o, q.clone().sub(p)); g.add(o); } for (const s of S2) for (const z of [-.24, .24]) g.add(put(K.turn([[0, 0], [.075, 0], [.075, .05], [.05, .08], [0, .08]], 20), w, s * X, 0, z));
    const vine = std('#4a7a34', { roughness: .8 }), main = path(X, 0), at = (v, k) => { const p = main.getPointAt(v), q = 26 * v + k * PI; return V(p.x * (1 + .05 * Math.cos(q)), p.y + .03 * Math.cos(q), .27 * Math.sin(q)); }; for (const k of [0, 1]) g.add(put(K.loft(new T.CatmullRomCurve3(Array.from({ length: 44 }, (_, i) => at(i / 43 * .97 + .015, k))), () => .013, 110, 5), vine));
    const lf = K.sheet(2, 3, (u, v) => { const e = (u - .5) * 2, ww = .034 * Math.sin(Math.min(1, v * .94 + .04) * PI) ** .8; return [e * ww, v * .11, e * e * .012 + v * v * .02]; }), lm = std('#ffffff', { side: T.DoubleSide, roughness: .55 }), gr = ['#3a7a34', '#57a046', '#2c6430', '#7ab856']; g.add(many(lf, lm, 420, (o, i, r) => { const v = .02 + r() * .96, p = at(v, i % 2), n = main.getPointAt(v), out = V(n.x, n.y - (n.y > H ? H : n.y), 0).normalize(); o.position.copy(p).addScaledVector(out, r() * .06); o.position.z += (r() - .5) * .16; o.rotation.set(r() * 2 - 1, r() * TAU, r() * 2 - 1); o.scale.setScalar(.7 + r() * .7); return col(gr[Math.floor(r() * 4)]); }, 21));
    const spots = [.07, .15, .22, .3, .37, .44, .5, .56, .63, .7, .78, .86, .93]; spots.forEach((v, i) => { const p = main.getPointAt(v), out = V(p.x, Math.max(.001, p.y - H), 0).normalize(), q = thaw(makeBloom('rose', i + 2, .25)), b = new T.Group(), f = i % 2 ? 1 : -1; b.add(q); b.position.copy(p).addScaledVector(out, .07).add(V(0, 0, f * .2)); K.aim(b, out.multiplyScalar(.7).add(V(0, .25, f * .9))); b.scale.setScalar(.92 + (i % 3) * .16); g.add(b); });
  },
  /** Old barn boards, bolted down. He's done the sums. The sums are wrong. */
  ramp(g) {
    const N = 13, w = K.wood('#c9925a', '#7a4a24', 1, 1), side = K.wood('#e8503f', '#a02a24', 1, 1), white = std('#fff6e6', { roughness: .5 }), iron = K.metal('#8a90a4', .4), at = (v) => V(0, RAMP.at(v), (v - .5) * RAMP.l);
    for (let i = 0; i < N; i++) { const a = at(i / N), b = at((i + 1) / N), l = a.distanceTo(b), o = put(box(RAMP.w - .02 * (i % 3), .045, l - .012, .012), w); o.position.copy(a).lerp(b, .5); o.position.y += .0; o.rotation.x = -Math.atan2(b.y - a.y, b.z - a.z); g.add(o); for (const s of S2) g.add(put(rod(.014, .014, .012, 8), iron, s * .45, o.position.y + .024, o.position.z, [o.rotation.x, 0, 0])); }
    for (const s of S2) { const sh = new T.Shape(); sh.moveTo(-RAMP.l / 2, -.01); for (let i = 1; i <= 24; i++) { const p = at(i / 24); sh.lineTo(p.z, p.y - .03); } sh.lineTo(RAMP.l / 2, -.01); sh.closePath(); const o = put(K.slab(sh, .05, .008), side, s * (RAMP.w / 2 - .02), .01, 0, [0, -PI / 2, 0]); g.add(o); const st = put(K.slab(K.starS(.15, .066), .012, .006), white, s * (RAMP.w / 2 + .016), .21, .55, [0, s * PI / 2, .2]); g.add(st); g.add(put(K.slab(K.starS(.08, .035), .012, .006), white, s * (RAMP.w / 2 + .016), .13, .22, [0, s * PI / 2, -.2])); g.add(put(K.loft(new T.CatmullRomCurve3(Array.from({ length: 18 }, (_, i) => at(i / 17).add(V(s * (RAMP.w / 2 - .005), .02, 0)))), () => .024, 50, 10), white)); }
    const back = put(box(RAMP.w - .08, RAMP.h - .04, .05, .01), side, 0, RAMP.h / 2 - .01, RAMP.l / 2 - .05); g.add(back); for (const v of [.16, .3, .44]) { const a = at(v + .12), b = at(v), arrow = new T.Shape(); arrow.moveTo(-.2, -.06); arrow.lineTo(0, .08); arrow.lineTo(.2, -.06); arrow.lineTo(.2, -.13); arrow.lineTo(0, .01); arrow.lineTo(-.2, -.13); arrow.closePath(); const o = put(new T.ShapeGeometry(arrow), std('#ffe07a', { roughness: .6, side: T.DoubleSide }), 0, 0, 0); o.position.copy(a).lerp(b, .5); o.position.y += .031; o.rotation.x = -PI / 2 - Math.atan2(a.y - b.y, a.z - b.z); o.scale.set(1, -1, 1); g.add(o); }
  },
  /** Nothing's holding it up. Best not to mention it. */
  hoop(g) {
    const gold = phys('#ffc53d', { metalness: .85, roughness: .16, clearcoat: 1, emissive: col('#ff9a1a'), emissiveIntensity: .22 }), hot = phys('#ffe9a8', { roughness: .3, emissive: col('#ffc64a'), emissiveIntensity: 1.5 }), Y = HOOP.y, r = HOOP.r + .06, q = new T.Group(); q.position.y = Y;
    q.add(put(new T.TorusGeometry(r, .042, 16, 90), gold), put(new T.TorusGeometry(r - .052, .014, 8, 90), hot), put(new T.TorusGeometry(r + .058, .012, 8, 90), gold)); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, big = i % 5 === 0, s = put(K.slab(K.starS(big ? .15 : i % 2 ? .075 : .1, big ? .066 : i % 2 ? .033 : .044), .035, .014), i % 2 ? hot : gold, Math.cos(a) * (r + .07), Math.sin(a) * (r + .07), .01); s.rotation.z = a - PI / 2; q.add(s); } { const o = bake(q); o.position.copy(q.position); g.add(live(o, 'ring')); }
    const veil = put(new T.CircleGeometry(r - .06, 48), K.lit('varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 q;uniform float t;void main(){float r=length(q),a=atan(q.y,q.x);float s=sin(a*3.+r*9.-t*2.)*.5+.5;float k=smoothstep(.35,1.,r)*(.10+.34*s)+.05;gl_FragColor=vec4(mix(vec3(1.,.72,.28),vec3(1.,.95,.75),s),k*smoothstep(1.,.97,r));}'), 0, Y, 0); veil.renderOrder = 4; g.add(live(veil, 'veil'));
    const stone = std('#9a94ae', { roughness: .8 }); g.add(put(K.turn([[.46, 0], [.46, .03], [.42, .06], [.36, .065], [.34, .05], [0, .05]], 48, 20), stone), put(new T.TorusGeometry(.35, .013, 8, 60).rotateX(PI / 2), hot, 0, .066, 0)); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; const s = put(K.slab(K.starS(.055, .024), .008, .004), hot, Math.cos(a) * .2, .056, Math.sin(a) * .2, [-PI / 2, 0, a]); g.add(s); }
  },
};
