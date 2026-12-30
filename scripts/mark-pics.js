// @ts-nocheck
// Georgie's own campfire reactions, one feeling each. They're looked at the size of a fingernail, so it's only his head, his eyes are
// bigger than life, and each one's its own colour. Open a page that imports this, call `shootMark` for each name in MOODS, trim what
// comes back, and save it in public/marks.
import { bench, light, makeMini, T, U } from '../src/scene/mini.js';
import { EMPTY_MINI } from '../src/lib/home/shape';

const { put, flat, glow, ball, lathe, tube, slab, starS, moonS, col } = bench, PI = Math.PI;
const heart = (k) => { const s = new T.Shape(); s.moveTo(0, -.95 * k); s.bezierCurveTo(-1.35 * k, -.1 * k, -1.05 * k, .95 * k, -.45 * k, .85 * k); s.bezierCurveTo(-.15 * k, .8 * k, 0, .55 * k, 0, .4 * k); s.bezierCurveTo(0, .55 * k, .15 * k, .8 * k, .45 * k, .85 * k); s.bezierCurveTo(1.05 * k, .95 * k, 1.35 * k, -.1 * k, 0, -.95 * k); return s; };
const shine = (c, e = .25) => new T.MeshPhysicalMaterial({ color: col(c), emissive: col(c), emissiveIntensity: e, roughness: .16, clearcoat: 1, clearcoatRoughness: .08 });
const water = () => new T.MeshPhysicalMaterial({ color: col('#4ab8ff'), emissive: col('#1a8aff'), emissiveIntensity: .55, roughness: .04, clearcoat: 1 });
const drop = (r) => lathe([[0, r * 2.3], [r * .22, r * 1.6], [r * .72, r * .62], [r, -.1 * r], [r * .8, -r * .72], [r * .4, -r], [0, -r * 1.06]], 28);
const fat = (shape, d = .05) => slab(shape, d, d * .4);
/** A mouth, for the feelings that need one to read at this size. */
const mouth = (g, kind, c) => {
  const m = glow(c, 1.25);
  if (kind === 'laugh') { const s = new T.Shape(); s.moveTo(-.062, .02); s.lineTo(.062, .02); s.bezierCurveTo(.06, -.07, -.06, -.07, -.062, .02); g.add(put(slab(s, .005, .004), m, 0, -.052, .212)); }
  if (kind === 'oh') g.add(put(new T.TorusGeometry(.02, .0085, 12, 30), m, 0, -.066, .212, [0, 0, 0], [1, 1.25, 1]));
  if (kind === 'wobble') g.add(put(tube([[-.05, -.016, 0], [-.028, .008, 0], [0, -.002, 0], [.028, .008, 0], [.05, -.016, 0]], .008, 60, 10), m, 0, -.062, .212));
  if (kind === 'smile') g.add(put(new T.TorusGeometry(.036, .0082, 10, 30, PI).rotateZ(PI), m, 0, -.046, .212));
};
/** paint, trim, light, what his eyes do, how he's leaning, and whatever's going on round him. */
export const MOODS = {
  love: { p: '#ff5a96', t: '#ffd0e0', g: '#ff86b0', eyes: 'hearts', lean: -.12, top: 'heart', big: 1.42, round: (g) => { for (const [x, y, z, r, k] of [[-.25, .2, .2, .3, .1], [.27, .02, .24, -.34, .082], [.22, .27, .1, -.16, .062]]) g.add(put(fat(heart(k)), shine('#ff2f5e'), x, y, z, [0, 0, r])); } },
  laugh: { p: '#ffb52e', t: '#fff0c0', g: '#7dffd8', eyes: 'happy', lean: .2, mouth: 'laugh', big: 1.4, lift: .03, round: (g) => { for (const s of [-1, 1]) g.add(put(drop(.062), water(), s * .27, .05, .24, [0, 0, s * .95]), put(drop(.038), water(), s * .33, .18, .16, [0, 0, s * 1.2])); } },
  cry: { p: '#4a8cff', t: '#d6e8ff', g: '#8fe0ff', eyes: 'sleepy', lean: -.1, mouth: 'wobble', big: 1.3, lift: .028, nod: .1, round: (g) => { for (const s of [-1, 1]) g.add(put(drop(.062), water(), s * .13, -.09, .26), put(drop(.044), water(), s * .17, -.215, .24, [0, 0, s * .2])); } },
  wow: { p: '#a06aff', t: '#e6d6ff', g: '#9ff4ff', eyes: 'wide', lean: .05, mouth: 'oh', big: 1.12, lift: .032, round: (g) => { for (const [x, y, r] of [[-.27, .235, .72], [-.34, .1, 1.2], [.27, .235, -.72], [.34, .1, -1.2]]) g.add(put(new T.CapsuleGeometry(.024, .075, 8, 18), shine('#ffd84a', .5), x, y, .02, [0, 0, r])); } },
  sleepy: { p: '#4a50c8', t: '#b8c0ff', g: '#b4c4ff', eyes: 'sleepy', lean: .26, big: 1.35, round: (g) => { const z = (k) => { const s = new T.Shape(); [[-1, 1], [1, 1], [1, .62], [-.42, -.6], [1, -.6], [1, -1], [-1, -1], [-1, -.62], [.42, .6], [-1, .6]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * k, y * k)); s.closePath(); return s; }; g.add(put(fat(z(.088), .034), shine('#ffe08a', .5), .2, .225, .2, [0, 0, -.12]), put(fat(z(.058), .026), shine('#ffe08a', .5), .33, .345, .12, [0, 0, .08])); } },
  cross: { p: '#ff4030', t: '#ffc0a0', g: '#ffe04a', eyes: 'cross', lean: -.05, big: 1.42, nod: .08, round: (g) => { const f = new T.MeshStandardMaterial({ color: col('#ffffff'), roughness: 1, emissive: col('#ffd8c8'), emissiveIntensity: .35 }); for (const s of [-1, 1]) for (const [x, y, r] of [[.265, .13, .058], [.31, .18, .08], [.38, .235, .062], [.33, .265, .05]]) g.add(put(ball(r, 18), f, s * x, y, .02)); } },
  wink: { p: '#2ec88a', t: '#d0ffe8', g: '#c8ffe4', eyes: 'wink', lean: -.18, mouth: 'smile', big: 1.36, lift: .024, round: (g) => { const s4 = (k) => { const s = new T.Shape(); s.moveTo(0, k); s.quadraticCurveTo(k * .16, k * .16, k, 0); s.quadraticCurveTo(k * .16, -k * .16, 0, -k); s.quadraticCurveTo(-k * .16, -k * .16, -k, 0); s.quadraticCurveTo(-k * .16, k * .16, 0, k); return s; }; g.add(put(fat(s4(.15), .03), shine('#fff0a0', .7), .24, .2, .24), put(fat(s4(.078), .024), shine('#fff0a0', .7), .325, .03, .2)); } },
  cool: { p: '#17c4e8', t: '#ffe08a', g: '#ffffff', eyes: 'shades', lean: .12, mouth: 'smile', big: 1.3, lift: .03, round: (g) => { const s = new T.Shape(); s.moveTo(-.075, .046); s.lineTo(.075, .046); s.quadraticCurveTo(.08, -.056, 0, -.057); s.quadraticCurveTo(-.08, -.056, -.075, .046); for (const x of [-1, 1]) g.add(put(slab(s, .008, .006), shine('#ff3f9a', .6), x * .1, .066, .203)); g.add(put(new T.BoxGeometry(.05, .018, .012), shine('#ff3f9a', .6), 0, .1, .21)); } },
  stars: { p: '#3a3f9a', t: '#ffd86a', g: '#ffe08a', eyes: 'stars', lean: .1, top: 'star', big: 1.42, mouth: 'smile', lift: .026, round: (g) => { for (const [x, y, z, r, k] of [[-.26, .19, .2, .3, .105], [.28, .05, .24, -.2, .08], [.22, .27, .1, .2, .06]]) g.add(put(fat(starS(k, k * .5)), shine('#ffc42e', .4), x, y, z, [0, 0, r])); } },
  party: { p: '#ff6ac0', t: '#8af0ff', g: '#fff08a', eyes: 'happy', hat: 'party', lean: -.16, mouth: 'laugh', big: 1.36, lift: .03, round: (g) => { const C = ['#ffd23f', '#5ce1ff', '#7dff9a', '#ff5a7a', '#b88aff']; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = .3 + (i % 3) * .035, y = .05 + Math.sin(a) * .28; g.add(put(new T.BoxGeometry(.056, .032, .008), shine(C[i % 5], .4), Math.cos(a) * r * (y > .32 ? .75 : 1), y, .06 + (i % 3) * .05, [i, i * 2, i * 1.3])); } } },
  dizzy: { p: '#9ad83a', t: '#f0ffc0', g: '#1a4a10', eyes: 'dizzy', lean: .22, big: 1.16, pale: true, mouth: 'wobble', lift: .034, round: (g) => { for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; g.add(put(fat(starS(.062, .031), .022), shine('#ffd23f', .5), Math.cos(a) * .25, .235 + Math.sin(a) * .045, Math.sin(a) * -.16 + .08, [0, 0, a])); } } },
  moon: { p: '#e8e2f4', t: '#ffe08a', g: '#ffe9a0', eyes: 'moons', lean: .08, top: 'moon', big: 1.42, mouth: 'smile', lift: .026, round: (g) => { g.add(put(fat(moonS(.135), .05), shine('#ffd86a', .5), .25, .2, .2, [0, 0, -.5])); for (const [x, y, k] of [[-.27, .2, .056], [-.31, .03, .04], [.31, -.06, .04]]) g.add(put(fat(starS(k, k * .5), .02), shine('#fff2c0', .6), x, y, .2)); } },
};
export const shootMark = (k, px = 640) => bench.next(() => true, async ({ gl, scene }) => {
  const d = MOODS[k], cam = new T.PerspectiveCamera(18, 1, .1, 20); gl.setSize(px, px, false); bench.PX.value = px / 2;
  const m = await makeMini({ ...EMPTY_MINI, finish: 'gloss', paint: d.p, trim: d.t, metal: '#e8edf6', glow: d.g, eyes: 'off', hat: d.hat ?? 'none', top: d.top ?? 'ball' });
  m.wheel.visible = false; m.ant.scale.multiplyScalar(.66); m.ant.position.y -= .012; scene.add(m.root); m.step(2.4); U.t.value = 2.4;
  const tick = [], e = bench.eyes(d.eyes, { glow: d.g, trim: d.t }, await bench.parts(), tick); tick.forEach((f) => f(1.2)); e.scale.setScalar(d.big); e.position.y = .035 + (d.lift ?? .002); e.position.z = .206; m.body.add(e);
  if (d.mouth) mouth(m.body, d.mouth, d.g);
  if (d.pale) m.body.traverse((o) => { if (o.material?.isMeshPhysicalMaterial && o.material.color.getHexString() === '0a1f14') { o.material.color.set('#e8ffb0'); } });
  const round = new T.Group(); d.round(round); m.body.add(round);
  m.body.rotation.set(d.nod ?? 0, 0, 0); m.root.rotation.set(0, -.2, d.lean); const y = m.body.position.y * 1.32 + .1; cam.position.set(0, y + .06, 5.1); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
  gl.render(scene, cam); const u = await bench.develop(gl); scene.remove(m.root); m.dispose(); return u;
});
