// @ts-nocheck
// The Store's display: one thing by itself, turning slowly. Drag it to look round the back.
// Everything here is built by the same code that builds it for real, so what's in the window is what they get.
import { fitter } from './fit.js';
import { hands } from './hands.js';
import { bench, light, makeMini, T, U } from './mini.js';

const PI = Math.PI, B = bench;
/** What's an object in its own right. Everything else in the Store is flat, and Store.tsx turns that over in CSS. */
export const SOLID = ['finish', 'eyes', 'top', 'hat', 'back', 'wheel', 'aura', 'pack', 'prop', 'furn'];
const scrub = (o) => o.traverse(x => { if (!x.geometry?.userData.keep) x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.userData.keep) { if (m.map && !m.map.userData?.keep) m.map.dispose(); m.dispose(); } });

/** One thing out of its box, stood on its own middle. `r` is how far out it reaches when it's turned, `h` how tall it is. */
export async function single(id, look, kit) {
  const [slot, k] = id.split(':'), P = await B.parts(), c = { paint: look.paint, trim: look.trim, metal: look.metal, glow: look.glow }, tick = [], g = new T.Group(); let yaw = -.45, size = null;
  if (slot === 'finish') g.add(B.put(B.ball(.24, 64), B.paint(k, c.paint, c.trim)));
  else if (slot === 'eyes') { const e = B.eyes(k, c, P, tick), s = new T.Mesh(P.screen, new T.MeshPhysicalMaterial({ color: B.col('#0a1f14'), roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: B.col(c.glow), emissiveIntensity: .012 })); s.position.set(0, .02, .18); g.add(s, e); yaw = -.25; }
  else if (slot === 'top') { await B.topOn(g, k, c, tick); yaw = -.3; }
  else if (slot === 'hat') await B.hatOn(g, k, c, tick);
  else if (slot === 'back') { await B.backOn(g, k, c, tick); yaw = PI - .45; }
  else if (slot === 'wheel') { g.add(await B.wheelOf(k, c, tick)); yaw = -1.05; }
  else if (slot === 'aura') { const m = await makeMini({ ...look, back: 'none', aura: k, kit: undefined, rider: undefined }); g.add(m.root); tick.push(t => m.step(t)); size = { r: .6, h: 1.24, y: .5 }; yaw = -.35; } // There's nothing to an aura without somebody in it.
  else if (slot === 'pack') { g.add(await (await import('./packs.js')).makePack({ T, PI, ...B, body: P.body }, { ...kit, pack: k, patch: '' }, '', tick)); yaw = PI - .42; }
  else if (slot === 'prop') { const o = (await import('./things.js')).thing(k); if (!o) throw new Error('no such thing'); const w = o.userData.part('water'); if (w?.material.uniforms?.t) tick.push(t => { w.material.uniforms.t.value = t; }); if (k === 'disco') tick.push(t => { o.userData.body.rotation.y = t * .7; }); g.add(o); }
  else if (slot === 'furn') { const o = (await import('./furnish.js')).furnish(k); if (!o) throw new Error('no such furniture'); o.userData.live.forEach(f => tick.push(t => f(t, 1))); if (/rug|shaggy|persian|braided/.test(k)) o.rotation.x = .95; g.add(o); yaw = -.5; }
  tick.forEach(f => f(2.4)); g.updateWorldMatrix(true, true);
  if (!size) {
    const all = new T.Box3(), b = new T.Box3(); g.traverse(x => { if (!x.isMesh || x.userData.air) return; const o = x.isInstancedMesh ? x : x.geometry; o.computeBoundingBox(); all.union(b.copy(o.boundingBox).applyMatrix4(x.matrixWorld)); });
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

/** How far in you can get. */
export const CLOSEST = 6;
/** Puts one thing on show. Only ever one of these at a time: a phone only has so many of them in it. `onZoom` hears how close in they are. */
export async function makeShow(canvas, id, { look, kit, calm = false, onZoom = () => {} }) {
  const gl = B.renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 140), fit = fitter(gl, canvas); light(gl, scene);
  let o; try { o = await single(id, look, kit); } catch (e) { gl.dispose(); gl.forceContextLoss(); throw e; } scene.add(o.root);
  let raf = 0, last = 0, t = 2.4, yaw = o.yaw, spin = 0, held = false, dead = false, go = 0; const front = yaw;
  // Up close: how far in (and where it's heading), what's in the middle, and how far you've tipped it.
  let near = false, z = 1, to = 1, px = 0, py = 0, tip = 0, touched = false, D = 10, e0 = 0, wide = 1, tall = 1; const mid = new T.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const world = () => Math.tan(cam.fov * PI / 360) * D, hold = () => { const k = Math.min(1, (to - 1) * 1.3); px = clamp(px, -wide * k, wide * k); py = clamp(py, -tall * k, tall * k); };
  const zoom = (v, x, y) => { const was = to; to = clamp(v, 1, CLOSEST); if (x !== undefined) { const r = canvas.getBoundingClientRect(), k = world(), nx = ((x - r.left) / r.width - .5) * 2 * k * cam.aspect, ny = -((y - r.top) / r.height - .5) * 2 * k; px += nx / was - nx / to; py += ny / was - ny / to; } hold(); onZoom(to); };
  const lo = -1.1, hi = 1.35;
  const draw = (now) => {
    raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const s = fit(Math.min(near ? 2.6 : 2, devicePixelRatio || 1)); if (!s) return;
    if (s.fresh) { cam.aspect = s.w / s.h; stand(cam, o.size, 1.22); mid.set(0, o.size.y, 0); D = cam.position.distanceTo(mid); e0 = Math.atan2(cam.position.y - o.size.y, cam.position.z); wide = (o.size.w ?? o.size.r * 2) / 2; tall = o.size.h / 2; }
    if (!calm) t += dt; if (!held) { const idle = Math.abs(spin) < .05 && !calm && !(near && touched) && to < 1.1; yaw += spin * dt; spin *= Math.exp(-dt * 2.2); if (idle) { go = Math.min(1, go + dt); yaw += dt * .55 * go; } else go = 0; if (calm && !near && Math.abs(spin) < .05) yaw += B.near(yaw, front) * Math.min(1, dt * 2); }
    z += (to - z) * (1 - Math.exp(-dt * 16)); if (!near) { const f = 1 - Math.exp(-dt * 6); tip -= tip * f; }
    const e = clamp(e0 + tip, lo, hi), B4 = canvas.height / 2 * z; cam.position.set(mid.x, mid.y + Math.sin(e) * D, Math.cos(e) * D); cam.lookAt(mid); cam.translateX(px); cam.translateY(py); cam.zoom = z; cam.updateProjectionMatrix(); B.PX.value = B4;
    o.root.rotation.y = yaw; U.t.value = t; o.step(t);
    gl.render(scene, cam);
  };
  const off = hands(canvas, {
    down: () => { held = true; spin = 0; touched = true; }, up: () => { held = false; }, grab: () => near,
    turn: (dx, dy, secs) => { const k = .012 / Math.pow(z, .75), d = dx * k; yaw += d; spin = clamp(d / secs, -9, 9); if (near) tip = clamp(tip + dy * k * .8, lo - e0, hi - e0); },
    pinch: (q, x, y) => zoom(to * q, x, y), pan: (dx, dy) => { if (to <= 1.02) return; const u = 2 * world() / (canvas.clientHeight * z); px -= dx * u; py += dy * u; hold(); }, twice: (x, y) => { if (near) to > 1.6 ? zoom(1) : zoom(2.8, x, y); },
  }); raf = requestAnimationFrame(draw);
  return {
    /** The whole screen to itself, and back again. */
    near(on) { near = on; touched = false; if (!on) { px = py = 0; zoom(1); } fit.again(); }, zoom: (v) => zoom(v), /** For testing: hold it still, turned this far. */ pose(y, up = 0) { yaw = y; tip = up; spin = 0; touched = held = true; },
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off(); scrub(o.root); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
