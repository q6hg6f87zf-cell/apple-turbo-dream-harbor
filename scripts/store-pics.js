// @ts-nocheck
// Pictures of everything Georgie can wear or carry, and of the houses, for the Store's shelves. They're the same for everybody, so
// they're taken once and kept in public/store and public/house. Open a page that imports this, call these for each one, trim what
// comes back to its edges, and save it. The shelves used to have the phone draw every one, and it took a while to fill them.
import { bench, light, makeMini, T, U } from '../src/scene/mini.js';
import { makeHouse } from '../src/scene/house.js';
import { single } from '../src/scene/shelf.js';
import { EMPTY_HOUSE, plans } from '../src/lib/home/house';
import { EMPTY_KIT, EMPTY_MINI } from '../src/lib/home/shape';

const LOOK = { ...EMPTY_MINI, paint: '#ff4f7a', trim: '#ffc93a', metal: '#d9a34a', glow: '#7fdcff' };
/** One thing by itself, turned to its best side. The aura's the odd one out: there's nothing to it without somebody in it. */
export const shootWare = (id, px = 720) => bench.next(() => true, async ({ gl, scene }) => {
  const [slot, k] = id.split(':'), o = slot === 'aura' ? await (async () => { const m = await makeMini({ ...LOOK, aura: k }); return { root: m.root, size: { r: .62, h: 1.3, y: .52 }, yaw: -.3, step: t => m.step(t) }; })() : await single(id, LOOK, EMPTY_KIT), cam = new T.PerspectiveCamera(22, 1, .1, 60);
  o.root.rotation.y = o.yaw; scene.add(o.root); o.step(2.4); U.t.value = 2.4; const f = Math.tan(cam.fov * Math.PI / 360), need = Math.max(o.size.h, (o.size.w ?? o.size.r * 2) * 1.2, o.size.r * 1.7) * 1.16; cam.position.set(0, o.size.y + need * .2, need / (2 * f) + o.size.r * .55); cam.near = need * .05; cam.far = need * 20; cam.lookAt(0, o.size.y, 0); cam.updateProjectionMatrix(); gl.setSize(px, px, false); bench.PX.value = px / 2; gl.render(scene, cam); scene.remove(o.root); return bench.develop(gl);
});
/** How each house is dressed for its picture. */
const DRESS = {
  cabin: {}, barn: { siding: 'planks', wallpaint: '#b3202a', roof: 'tin', roofpaint: '#5a6a80', door: 'barn', topper: 'vane', trim: '#f6efe2' }, cottage: { siding: 'plaster', wallpaint: '#f4ead2', roof: 'thatch', door: 'round', doorpaint: '#1f7a3a', window: 'arch', stoop: 'roses' },
  aframe: { siding: 'planks', wallpaint: '#8a4a2a', roof: 'slate', roofpaint: '#2c3040', topper: 'pipe', stoop: 'deck', trim: '#4a2e20' }, modern: { siding: 'planks', wallpaint: '#d9b382', roof: 'tin', roofpaint: '#2a2e3a', topper: 'pipe', trim: '#2a2e3a', window: 'tall', door: 'glass', doorpaint: '#c8503a' },
  tea: { siding: 'clap', wallpaint: '#6fa88a', roof: 'scale', roofpaint: '#3a4a7a', door: 'arch', window: 'hex', glow: 'paper', trim: '#fff8ec' }, dome: { siding: 'panels', wallpaint: '#aab4cc', roof: 'tin', roofpaint: '#7a88a8', door: 'hatch', window: 'round', topper: 'dish', sill: 'none' }, castle: { siding: 'castle', roof: 'scale', roofpaint: '#3a4a9a', door: 'arch', stoop: 'arch', topper: 'none', window: 'gothic', sill: 'none', trim: '#e8e0d4' },
};
/** A whole house, all of it in the picture, on nothing. */
export async function shootHut(k, w = 1200, h = 860) {
  const c = document.createElement('canvas'), gl = new T.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(24, w / h, .5, 90); gl.setClearColor(0, 0); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.08; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setSize(w, h, false); light(gl, scene, .62);
  const key = new T.DirectionalLight('#fff0d8', 2.6); key.position.set(-5, 8, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); key.shadow.normalBias = .03; key.shadow.radius = 3; scene.add(key);
  const o = makeHouse(plans({ ...EMPTY_HOUSE, ...DRESS[k], house: k })); o.glow.emissiveIntensity = .7; scene.add(o.root); o.step(3, .5); o.root.traverse(x => { if (x.isMesh && x.material.transparent && x.material.opacity < .45 && x.material.depthWrite === false && x.geometry.type === 'SphereGeometry') x.visible = false; /* Smoke, which would make every house with a chimney smaller than the rest. */ }); o.root.rotation.y = -.5; o.root.updateWorldMatrix(true, true);
  const b = new T.Box3().setFromObject(o.root), m = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()), f = Math.tan(12 * Math.PI / 180), d = Math.max(s.y / 2 / f, s.x / 2 / f / (w / h)) * 1.12 + s.z / 2; cam.position.set(m.x, m.y + d * .16, m.z + d); cam.lookAt(m); cam.updateProjectionMatrix(); gl.shadowMap.needsUpdate = true; gl.render(scene, cam); const url = c.toDataURL('image/png'); gl.dispose(); gl.forceContextLoss(); return url;
}
