// @ts-nocheck
// The Store's display: one thing by itself, turning slowly. Drag it to look round the back.
// Everything here is built by the same code that builds it for real, so what's in the window is what they get.
import { fitter } from './fit.js';
import { lightAt, newLight } from '../lib/home/hours';
import { bench, light, T, U } from './mini.js';

const PI = Math.PI, B = bench;
/** What's an object in its own right. Everything else in the Store is flat, and Store.tsx turns that over in CSS. */
export const SOLID = ['finish', 'eyes', 'top', 'hat', 'back', 'wheel', 'aura', 'pack', 'prop'];
export const LAND = ['place', 'border', 'air'];
const scrub = (o) => o.traverse(x => { if (!x.geometry?.userData.keep) x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.userData.keep) { if (m.map && !m.map.userData?.keep) m.map.dispose(); m.dispose(); } });

/** One thing out of its box, stood on its own middle. `r` is how far out it reaches when it's turned, `h` how tall it is. */
async function single(id, look, kit) {
  const [slot, k] = id.split(':'), P = await B.parts(), c = { paint: look.paint, trim: look.trim, metal: look.metal, glow: look.glow }, tick = [], g = new T.Group(); let yaw = -.45, size = null;
  if (slot === 'finish') g.add(B.put(B.ball(.24, 64), B.paint(k, c.paint, c.trim)));
  else if (slot === 'eyes') { const e = B.eyes(k, c, P, tick), s = new T.Mesh(P.screen, new T.MeshPhysicalMaterial({ color: B.col('#0a1f14'), roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: B.col(c.glow), emissiveIntensity: .012 })); s.position.set(0, .02, .18); g.add(s, e); yaw = -.25; }
  else if (slot === 'top') { B.TOPS[k]?.(g, c, tick, P); if (k === 'snowflake') yaw = -2.46; }
  else if (slot === 'hat') B.HATS[k]?.(g, c, tick);
  else if (slot === 'back') { B.BACKS[k]?.(g, c, tick); if (g.userData.wait) await g.userData.wait; yaw = ['guitar', 'sword', 'surf', 'backpack', 'jets'].includes(k) ? PI - .45 : -.45; }
  else if (slot === 'wheel') { const moon = k === 'moon', tyre = moon ? B.paint('moon', '#fff', '#fff') : B.flat('#2b2130', .65); if (moon) { tyre.emissive = B.col('#ffe9b0'); tyre.emissiveIntensity = .25; } g.add(B.put(P.wheel, tyre), B.put(P.hub, k === 'gold' ? B.flat('#ffbd3f', .2, 1) : B.flat(c.metal, .3, .9))); B.WHEELS[k]?.(g, c); yaw = -1.05; }
  else if (slot === 'aura') { g.add(B.aura(k, tick)); size = { r: .5, h: .95, y: .42 }; }
  else if (slot === 'pack') { g.add(await (await import('./packs.js')).makePack({ T, PI, ...B }, { ...kit, pack: k, patch: '' }, '', tick)); yaw = PI - .42; }
  else if (slot === 'prop') { const o = (await import('./things.js')).thing(k); if (!o) throw new Error('no such thing'); const w = o.userData.part('water'); if (w?.material.uniforms?.t) tick.push(t => { w.material.uniforms.t.value = t; }); if (k === 'disco') tick.push(t => { o.userData.body.rotation.y = t * .7; }); g.add(o); }
  tick.forEach(f => f(2.4)); g.updateWorldMatrix(true, true);
  if (!size) {
    const all = new T.Box3(), b = new T.Box3(); g.traverse(x => { if (!x.isMesh) return; x.geometry.computeBoundingBox(); all.union(b.copy(x.geometry.boundingBox).applyMatrix4(x.matrixWorld)); });
    const mid = all.getCenter(new T.Vector3()), s = all.getSize(new T.Vector3()); g.position.set(-mid.x, -mid.y, -mid.z); size = { r: Math.hypot(s.x, s.z) / 2, h: s.y, y: 0, w: Math.max(s.x, s.z) };
  }
  const root = new T.Group(); root.add(g);
  return { root, size, yaw, step: (t) => tick.forEach(f => f(t)) };
}
/** Stands back far enough to see all of it, whichever way it's turned. */
function stand(cam, { r, h, y, w = r * 2 }, room) {
  const k = Math.tan(cam.fov * PI / 360), wide = Math.min(r * 2, w * 1.16), need = Math.max(h, wide / Math.min(1, cam.aspect)) * room; cam.position.set(0, y + need * .2, need / (2 * k) + r * .55); cam.near = need * .05; cam.far = need * 20; cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
}
/** A still for the shelf, from the same booth that takes everybody's picture. */
export const shootItem = (id, look, kit, px = 200, wanted = () => true) => B.next(wanted, async ({ gl, scene }) => {
  const o = await single(id, look, kit), cam = new T.PerspectiveCamera(22, 1, .1, 60); gl.setSize(px, px, false); scene.add(o.root); o.root.rotation.y = o.yaw; stand(cam, o.size, 1.16); B.PX.value = px / 2; U.t.value = 2.4;
  gl.render(scene, cam); scene.remove(o.root); const url = await B.develop(gl); scrub(o.root); return url;
});

/** Somewhere to play, a border or some weather. These are only anything in the round, so this one's a whole island, small. */
async function scenery(id, porch, sky, scene) {
  const { makePlot } = await import('./plot.js'), [slot, k] = id.split(':'), u = { t: { value: 0 }, gp: { value: new T.Vector3(0, -50, 0) }, px: { value: 300 } }, plot = makePlot(scene, u), L = newLight(), night = ['fireflies', 'meteors', 'embers', 'confetti'].includes(k) || slot === 'border';
  await new Promise(ok => { const late = setTimeout(ok, 2500); plot.set({ place: slot === 'place' ? k : porch.place, border: slot === 'border' ? k : 'none', air: slot === 'air' ? k : 'clear', sky }, () => { clearTimeout(late); ok(); }); });
  lightAt(slot === 'place' ? 11 : night ? 21 : 10, slot === 'air' ? k : 'clear', L); plot.daylight(L);
  const key = new T.DirectionalLight(), rim = new T.DirectionalLight(), hemi = new T.HemisphereLight(); key.color.setRGB(...L.key); key.intensity = L.power; key.position.set(-5, 8, 6); rim.color.setRGB(...L.rim); rim.intensity = L.edge; rim.position.set(6, 5, -8); hemi.color.setRGB(...L.sky); hemi.groundColor.setRGB(...L.earth); hemi.intensity = L.fill; scene.add(key, rim, hemi);
  return { u, expose: L.expose, step(t) { u.t.value = t; plot.step(t, L.lamps); }, dispose: () => plot.dispose() };
}
/** Puts one thing on show. Only ever one of these at a time: a phone only has so many of them in it. */
export async function makeShow(canvas, id, { look, kit, porch, sky, calm = false }) {
  const land = LAND.includes(id.split(':')[0]), gl = B.renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(land ? 40 : 26, 1, .1, 140), fit = fitter(gl, canvas); light(gl, scene, land ? .4 : 1);
  if (land) scene.children.filter(o => o.isLight).forEach(o => { o.intensity *= .3; });
  let o, p; try { if (land) p = await scenery(id, porch, sky, scene); else o = await single(id, look, kit); } catch (e) { gl.dispose(); gl.forceContextLoss(); throw e; }
  if (o) scene.add(o.root); if (p) gl.toneMappingExposure = p.expose;
  let raf = 0, last = 0, t = 2.4, yaw = o?.yaw ?? 0, spin = 0, held = false, dead = false, go = 0; const home = yaw;
  const draw = (now) => {
    raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const s = fit(Math.min(2, devicePixelRatio || 1)); if (!s) return;
    if (s.fresh) { cam.aspect = s.w / s.h; if (o) stand(cam, o.size, 1.22); B.PX.value = canvas.height / 2; if (p) p.u.px.value = canvas.height / 2; }
    if (!calm) t += dt; if (!held) { yaw += spin * dt; spin *= Math.exp(-dt * 2.2); if (Math.abs(spin) < .05 && !calm) { go = Math.min(1, go + dt); yaw += dt * (p ? .16 : .55) * go; } else go = 0; if (calm && Math.abs(spin) < .05) yaw += B.near(yaw, home) * Math.min(1, dt * 2); }
    if (o) { o.root.rotation.y = yaw; U.t.value = t; o.step(t); } else { const d = 15.5 / Math.min(1.15, Math.max(.62, cam.aspect)); cam.position.set(Math.sin(-yaw) * d, 5.4, Math.cos(yaw) * d); cam.lookAt(0, -.3, 0); cam.updateProjectionMatrix(); p.step(t); }
    gl.render(scene, cam);
  };
  const off = B.spinner(canvas, { down: () => { held = true; spin = 0; }, turn: (d, v) => { yaw += d; spin = v; }, up: () => { held = false; } }); raf = requestAnimationFrame(draw);
  return { dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off(); if (o) scrub(o.root); p?.dispose(); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); } };
}
