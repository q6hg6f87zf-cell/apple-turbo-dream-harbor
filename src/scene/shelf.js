// @ts-nocheck
// The Store's display: one thing by itself, turning slowly. Drag it to look round the back.
// Everything here is built by the same code that builds it for real, so what's in the window is what they get.
import { fitter } from './fit.js';
import { hands } from './hands.js';
import { lightAt, newLight } from '../lib/home/hours';
import { bench, light, makeMini, T, U } from './mini.js';

const PI = Math.PI, B = bench;
/** What's an object in its own right. Everything else in the Store is flat, and Store.tsx turns that over in CSS. */
export const SOLID = ['finish', 'eyes', 'top', 'hat', 'back', 'wheel', 'aura', 'pack', 'prop', 'furn'];
/** Parts of a house. They're shown on the whole house, his own one, with that part changed. */
export const BUILT = ['house', 'siding', 'roof', 'door', 'window', 'sill', 'stoop', 'topper', 'glow', 'wallpaper', 'dado', 'floor', 'ceiling', 'drape'], WITHIN = ['wallpaper', 'dado', 'floor', 'ceiling', 'drape'];
export const LAND = ['place', 'border', 'air'];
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
/** Their own house with one part of it changed, so what's in the window is what it'll look like on theirs. */
async function built(id, home, scene) {
  const [slot, k] = id.split(':'), [{ makeHouse }, { plans }] = await Promise.all([import('./house.js'), import('../lib/home/house')]), inn = WITHIN.includes(slot), dark = slot === 'glow' || slot === 'ceiling', h = makeHouse(plans({ ...home, [slot]: k })), root = new T.Group(); root.add(h.root); h.glow.emissiveIntensity = dark ? 1.2 : .5;
  if (inn) { h.lid.visible = h.door.visible = h.yard.visible = false; } for (const l of h.lights) if (Boolean(l.in) === inn) { const p = new T.PointLight(l.c, l.k * (dark ? 1.1 : .5), 6.5, 1.5); p.position.set(...l.at); root.add(p); }
  const key = new T.DirectionalLight(dark ? '#a8c0ff' : '#fff0d8', dark ? .5 : 1.7); key.position.set(4, 7, 6); scene.add(key); if (dark) scene.traverse(o => { if (o.isLight && !root.getObjectById(o.id)) o.intensity *= .5; });
  return { root, yaw: -.5, wide: { house: 13.5, siding: 9, roof: 11, door: 6.4, window: 7.5, sill: 7.5, stoop: 9, topper: 9.5, glow: 12.5 }[slot] ?? 9.6, high: { topper: 2.9, roof: 2.4, door: .8, window: 1.05, sill: 1, stoop: 1.1 }[slot] ?? (inn ? .8 : 1.7), tilt: inn ? .5 : .12, step(t, yaw) { h.step(t, dark ? 1 : .35); if (inn) { const s = Math.sin(-yaw), c = Math.cos(yaw); h.show(true, [c > .2 && 's', c < -.2 && 'n', s > .2 && 'e', s < -.2 && 'w'].filter(Boolean)); } } };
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
/** How far in you can get. */
export const CLOSEST = 6;
/** Puts one thing on show. Only ever one of these at a time: a phone only has so many of them in it. `onZoom` hears how close in they are. */
export async function makeShow(canvas, id, { look, kit, porch, sky, home, calm = false, onZoom = () => {} }) {
  const land = LAND.includes(id.split(':')[0]), hut = BUILT.includes(id.split(':')[0]), gl = B.renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(land ? 40 : 26, 1, .1, 140), fit = fitter(gl, canvas); light(gl, scene, land ? .4 : 1);
  if (land) scene.children.filter(o => o.isLight).forEach(o => { o.intensity *= .3; });
  let o, p; try { if (land) p = await scenery(id, porch, sky, scene); else o = hut ? await built(id, home, scene) : await single(id, look, kit); } catch (e) { gl.dispose(); gl.forceContextLoss(); throw e; }
  if (o) scene.add(o.root); if (p) gl.toneMappingExposure = p.expose;
  let raf = 0, last = 0, t = 2.4, yaw = o?.yaw ?? 0, spin = 0, held = false, dead = false, go = 0; const front = yaw;
  // Up close: how far in (and where it's heading), what's in the middle, and how far you've tipped it.
  let near = false, z = 1, to = 1, px = 0, py = 0, tip = 0, touched = false, D = 10, e0 = 0, wide = 1, tall = 1; const mid = new T.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const world = () => Math.tan(cam.fov * PI / 360) * D, hold = () => { const k = Math.min(1, (to - 1) * 1.3); px = clamp(px, -wide * k, wide * k); py = clamp(py, -tall * k, tall * k); };
  const zoom = (v, x, y) => { const was = to; to = clamp(v, 1, CLOSEST); if (x !== undefined) { const r = canvas.getBoundingClientRect(), k = world(), nx = ((x - r.left) / r.width - .5) * 2 * k * cam.aspect, ny = -((y - r.top) / r.height - .5) * 2 * k; px += nx / was - nx / to; py += ny / was - ny / to; } hold(); onZoom(to); };
  const [lo, hi] = hut ? [.02, 1.25] : land ? [.1, 1.2] : [-1.1, 1.35];
  const draw = (now) => {
    raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const s = fit(Math.min(near && !hut && !land ? 2.6 : 2, devicePixelRatio || 1)); if (!s) return;
    if (s.fresh) {
      cam.aspect = s.w / s.h; const slim = near ? .5 : 0;
      if (hut) { cam.fov = 26; cam.near = .3; cam.far = 80; D = o.wide / clamp(cam.aspect, slim || .7, 1.1) * 1.02; e0 = o.tilt; mid.set(0, o.high, 0); wide = 2.6; tall = 1.8; }
      else if (land) { D = 16.5 / clamp(cam.aspect, slim || .62, 1.15); e0 = .35; mid.set(0, -.3, 0); wide = 5; tall = 3; }
      else { stand(cam, o.size, 1.22); mid.set(0, o.size.y, 0); D = cam.position.distanceTo(mid); e0 = Math.atan2(cam.position.y - o.size.y, cam.position.z); wide = (o.size.w ?? o.size.r * 2) / 2; tall = o.size.h / 2; }
    }
    if (!calm) t += dt; if (!held) { const idle = Math.abs(spin) < .05 && !calm && !(near && touched) && to < 1.1; yaw += spin * dt; spin *= Math.exp(-dt * 2.2); if (idle) { go = Math.min(1, go + dt); yaw += dt * (p ? .16 : .55) * go; } else go = 0; if (calm && !near && Math.abs(spin) < .05) yaw += B.near(yaw, front) * Math.min(1, dt * 2); }
    z += (to - z) * (1 - Math.exp(-dt * 16)); if (!near) { const f = 1 - Math.exp(-dt * 6); tip -= tip * f; }
    const e = clamp(e0 + tip, lo, hi), a = o && !hut ? 0 : yaw, B4 = canvas.height / 2 * z; cam.position.set(mid.x + Math.sin(-a) * Math.cos(e) * D, mid.y + Math.sin(e) * D, Math.cos(a) * Math.cos(e) * D); cam.lookAt(mid); cam.translateX(px); cam.translateY(py); cam.zoom = z; cam.updateProjectionMatrix(); B.PX.value = B4; if (p) p.u.px.value = B4;
    if (hut) { o.root.rotation.y = 0; U.t.value = t; o.step(t, yaw); } else if (o) { o.root.rotation.y = yaw; U.t.value = t; o.step(t); } else p.step(t);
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
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off(); if (o) scrub(o.root); p?.dispose(); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
