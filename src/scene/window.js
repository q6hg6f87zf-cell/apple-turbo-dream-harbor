// @ts-nocheck
// The Store's window. Georgie on a turntable, wearing today's pick, or standing next to it if it isn't something you wear.
import { fitter } from './fit.js';
import { bench, light, makeMini, T, U } from './mini.js';
import { single } from './shelf.js';
import { dressedIn, WORN } from '../lib/home/shop';

const PI = Math.PI, B = bench, near = (a, b) => ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** The disc he stands on: turned cream wood with a brass band round it. */
function plinth() {
  const g = new T.Group(), add = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; g.add(o); }, lathe = (p, n = 64) => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), n), cream = new T.MeshPhysicalMaterial({ color: '#f4dfb6', roughness: .42, clearcoat: .5, clearcoatRoughness: .3, side: T.DoubleSide }), brass = new T.MeshStandardMaterial({ color: '#e0a23c', roughness: .22, metalness: .95, side: T.DoubleSide });
  add(lathe([[.0005, 0], [.6, 0], [.615, -.012], [.615, -.05], [.6, -.06]]), cream, 0); add(lathe([[.6, -.06], [.632, -.066], [.632, -.088], [.6, -.094]]), brass, 0); add(lathe([[.6, -.094], [.66, -.1], [.674, -.115], [.674, -.16], [.5, -.17]]), cream, 0);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), q = x.createRadialGradient(128, 128, 10, 128, 128, 126); q.addColorStop(0, 'rgba(40,18,10,.85)'); q.addColorStop(.45, 'rgba(40,18,10,.38)'); q.addColorStop(1, 'rgba(40,18,10,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const shade = (r) => { const o = new T.Mesh(new T.CircleGeometry(r, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); o.renderOrder = 1; return o; }; return { g, shade, map };
}
/** What stands next to him: a prop, a piece of furniture, or a whole house, small enough to be a model of one. */
async function beside(id, look, kit, home) {
  const [slot, k] = id.split(':'), g = new T.Group(); let step = () => {}, w = 1, h = 1;
  if (slot === 'house') { const [{ makeHouse }, { plans }] = await Promise.all([import('./house.js'), import('../lib/home/house')]), o = makeHouse(plans({ ...home, house: k })); o.glow.emissiveIntensity = .9; g.add(o.root); step = (t) => o.step(t, .6); }
  else { const o = await single(id, look, kit); g.add(o.root); step = o.step; }
  g.rotation.y = -.42; g.updateWorldMatrix(true, true); const b = new T.Box3(), v = new T.Box3(); g.traverse(x => { if (!x.isMesh || x.userData.air || !x.visible) return; const o = x.isInstancedMesh ? x : x.geometry; o.computeBoundingBox(); if (o.boundingBox) b.union(v.copy(o.boundingBox).applyMatrix4(x.matrixWorld)); });
  w = b.max.x - b.min.x; h = Math.min(8, b.max.y - b.min.y); const s = Math.min(1.12 / w, 1.2 / h), root = new T.Group(), hold = new T.Group(); root.add(hold); hold.add(g); hold.scale.setScalar(s); g.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); return { root, step, w: w * s, h: h * s };
}
/** `pad` says how much of the top has an awning over it, and how much of the bottom is the sill. */
export async function makeWindow(canvas, { mini, kit, home, id, calm = false, tapped, pad = () => [0, 0] }) {
  const gl = B.renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 30), fit = fitter(gl, canvas), P = plinth(), him = await makeMini(dressedIn(mini, kit, id)), worn = WORN.includes(id.split(':')[0]), it = worn || !id ? null : await beside(id, mini, kit, home).catch(e => { console.error('[window]', e); return null; });
  light(gl, scene, .95); const warmth = new T.PointLight('#ffc27a', 5, 6, 1.4); warmth.position.set(.2, 2.6, 1.5); scene.add(warmth, new T.HemisphereLight('#ffd9a0', '#7a4020', .55));
  const slot = id.split(':')[0], rest = slot === 'back' ? -.5 : slot === 'pack' ? 2.62 : slot === 'wheel' ? -.72 : it ? .2 : -.24, high = it ? Math.max(1.38, it.h) : { back: 1.48, aura: 1.5, hat: 1.42 }[slot] ?? 1.38, wide = it ? 1.36 + it.w : slot === 'back' ? 1.6 : 1.36, x0 = it ? -(it.w / 2 + .06) : 0, turny = new T.Group(); scene.add(turny); turny.add(him.root);
  if (it) { him.root.position.x = x0; it.root.position.x = .44; scene.add(it.root); const s = P.shade(it.w * .62); s.position.set(.44, .004, 0); scene.add(s); P.g.scale.set(1.62, 1, 1.05); } scene.add(P.g); const s0 = P.shade(.4); s0.position.set(x0, .005, 0); scene.add(s0);
  let dead = false, raf = 0, last = 0, t = 0, yaw = rest - .4, spin = 0, drag = null, still = calm, go = 0, n = 0;
  const size = () => { const s = fit(Math.min(2, devicePixelRatio || 1)), p = pad(); if (!s) return null; if (s.fresh || p.join() !== size.was) { size.was = p.join(); cam.aspect = s.w / s.h; const room = Math.max(.3, 1 - (p[0] + p[1]) / s.h), k = Math.tan(13 * PI / 180), need = Math.max((high + .14) / room, wide / cam.aspect * 1.02), y = high * .5 - .13; cam.position.set(0, y + .34, need / 2 / k); cam.lookAt(0, y, 0); cam.setViewOffset(s.w, s.h, it ? 0 : s.w * .055 /* Left a touch, because the price hangs on the right. */, -(p[0] - p[1]) / 2, s.w, s.h); cam.updateProjectionMatrix(); B.PX.value = canvas.height / 2; } return s; };
  const draw = (now) => {
    raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; if (!size()) return; if (!still) { t += dt; go += dt; }
    // He sways for a while, shows himself off from all round, and comes back to face the street.
    if (!drag) { yaw += spin * dt; spin *= Math.exp(-dt * 2.4); const u = go % 13, k = clamp((u - 8.4) / 4, 0, 1), aim = rest + (still ? 0 : Math.sin(t * .6) * .14) + PI * 2 * k * k * (3 - 2 * k); if (Math.abs(spin) < .05) yaw += near(yaw, aim) * Math.min(1, dt * 2.2); } him.root.rotation.y = yaw; P.g.rotation.y = it ? 0 : yaw; if (it) it.root.rotation.y = Math.sin(t * .4) * .2; U.t.value = t; him.step(t); it?.step(t); gl.render(scene, cam);
  };
  const off = new AbortController(), sig = { signal: off.signal };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, t: e.timeStamp, moved: 0 }; spin = 0; }, sig);
  addEventListener('pointermove', e => { if (!drag) return; const d = (e.clientX - drag.x) * .012; yaw += d; spin = clamp(d / Math.max(.004, (e.timeStamp - drag.t) / 1000), -8, 8); drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp; }, sig);
  const up = e => { if (drag && drag.moved < 9 && e.type === 'pointerup') him.act(tapped?.() ?? ['hop', 'spin', 'wave'][n++ % 3]); drag = null; go = 0; }; addEventListener('pointerup', up, sig); addEventListener('pointercancel', up, sig);
  raf = requestAnimationFrame(draw);
  return {
    act: (k) => him.act(k), setStill(on) { still = on || calm; }, /** For testing. */ run(secs) { t += secs; go += secs; },
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off.abort(); him.dispose(); scene.traverse(o => { if (o.isMesh && !o.geometry.userData.keep) o.geometry.dispose(); }); P.map.dispose(); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
