// @ts-nocheck
// Opening a big scene without the phone locking up. Every material is a small program the phone has to build before it can draw with
// it, and left alone it builds the lot in one go on the first frame, with the page frozen while it does. An iPhone can take a tenth of
// a second over each. So they're built a few at a time, each few is drawn once behind the curtain, and the page gets to breathe between.

/** The next frame, or soon after if there aren't any (a page in the background). */
export const breath = () => new Promise(ok => { let t = 0, f = 0; const go = () => { clearTimeout(t); cancelAnimationFrame(f); ok(); }; f = requestAnimationFrame(go); t = setTimeout(go, 120); });
const drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;
/** Things that need a different program, near enough. */
const kind = (o) => [o.material].flat().map(m => m?.uuid).join() + (o.isInstancedMesh ? 'i' : '') + (o.instanceColor ? 'c' : '') + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '');
/** compile() walks a scene. This is one with only these in it, so the lights aren't counted twice. */
const only = (list) => ({ traverse: (f) => list.forEach(f), traverseVisible() {} });
const LAYER = 30;

/** Builds what a few things need, and says when it's ready to draw. Never waits long: whatever's left gets built when it's drawn. */
export async function ready(gl, scene, cam, root, most = 1500) {
  const list = []; root.traverse(o => { if (drawable(o)) list.push(o); });
  let mats; try { mats = [...gl.compile(only(list), cam, scene)]; } catch { return; }
  const till = performance.now() + most;
  while (performance.now() < till && !mats.every(m => gl.properties.get(m).currentProgram?.isReady() ?? true)) await new Promise(ok => setTimeout(ok, 8));
}

/** Gets everything in a scene ready to draw. `step` hears how far along it is, 0 to 1. False if `stop` says they've gone. */
export async function warm(gl, scene, cam, { stop, step, /** A second picture some of it's drawn into (a reflection, say). That has to be got ready as well. */ also, /** Only what's under this, and drawn into a picture nobody sees, for something that turns up while they're watching. */ root = scene, into = null } = {}) {
  const list = [], seen = new Set(), lights = [];
  scene.traverse(o => { if (o.isLight) lights.push(o); }); root.traverse(o => { if (!drawable(o)) return; const k = kind(o); if (!seen.has(k)) { seen.add(k); list.push(o); } });
  const g = gl.getContext(), dot = new Uint8Array(4), was = cam.layers.mask, auto = gl.shadowMap.autoUpdate; let size = 2;
  lights.forEach(l => l.layers.enable(LAYER)); gl.shadowMap.autoUpdate = false;
  try {
    for (let i = 0; i < list.length;) {
      const few = list.slice(i, i + size); await ready(gl, scene, cam, { traverse: f => few.forEach(f) }); if (stop?.()) return false;
      const t = performance.now(), cull = few.map(o => o.frustumCulled); few.forEach(o => { o.layers.enable(LAYER); o.frustumCulled = false; }); cam.layers.set(LAYER);
      if (gl.shadowMap.enabled && few.some(o => o.castShadow)) gl.shadowMap.needsUpdate = true;
      try { gl.setRenderTarget(into); gl.render(scene, cam); if (also) { const some = few.filter(also.has), rest = few.filter(o => !also.has(o)); if (some.length) { rest.forEach(o => o.layers.disable(LAYER)); gl.setRenderTarget(also.target); gl.render(scene, cam); gl.setRenderTarget(null); } } } finally { cam.layers.mask = was; few.forEach((o, j) => { o.layers.disable(LAYER); o.frustumCulled = cull[j]; }); }
      // Asking for one dot back means waiting till it's really drawn, so nothing piles up behind.
      g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, dot); if (into) gl.setRenderTarget(null);
      const ms = performance.now() - t; i += few.length; size = ms > 90 ? 1 : ms < 24 ? Math.min(8, size + 1) : size; step?.(i / list.length); await breath(); if (stop?.()) return false;
    }
  } finally { cam.layers.mask = was; lights.forEach(l => l.layers.disable(LAYER)); gl.shadowMap.autoUpdate = auto; gl.shadowMap.needsUpdate = true; }
  return true;
}
