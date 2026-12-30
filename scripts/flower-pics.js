// @ts-nocheck
// Portraits of the flowers, for the seed packets, the basket and the book. They're the same for everybody, so they're taken once and
// kept in public/flowers. Open a page that imports this, call shootFlower for each one, and save what comes back.
import { makeBerry, makeBloom, makePlant, NIGHT } from '../src/scene/flowers.js';
import { bench, T, U } from '../src/scene/mini.js';
import { makeFruit, makeSprig, makeTree, TREE_IDS } from '../src/scene/trees.js';

/** Which way each one's best side is. */
const TURN = { tulip: [.35, .3, -.12], lantern: [.62, .2, -.1], orchid: [1.42, .0, 0], moonflower: [1.12, 0, -.1], iris: [.34, .62, -.08], sunflower: [1.2, .1, -.06], hydrangea: [.5, .2, -.1], blackdahlia: [1.1, .1, -.12] };
const KEEP = { fireweed: .52, lavender: .5, bluebell: .34, bramble: .5, raspberry: .56, foxglove: .8, blueberry: .62, strawberry: .86 };
const HOLD = { bramble: [.1, -.3, 0], magnolia: [.1, .3, -.2], wisteria: [0, .4, 0] };
/** `kind` is 'bloom' for one flower close up, 'plant' for all of it, or 'fruit' for what's picked off it. */
export const shootFlower = (id, px = 220, kind = 'bloom', wanted = () => true) => bench.next(wanted, async ({ gl, scene, cam }) => {
  const root = new T.Group(), was = NIGHT.value; let gone; NIGHT.value = 0; bench.PX.value = px / 2;
  if (kind === 'plant') { const m = TREE_IDS.includes(id) ? makeTree(id, { p: 1, seed: 5, bare: true }) : makePlant(id, { p: 1, seed: 5 }); m.set(1); m.step(U.t.value, .02, .3); root.add(m.root); gone = () => m.dispose(); }
  else if (kind === 'fruit') { const q = makeFruit(id) ?? makeBerry(id); root.add(q); root.rotation.set(.32, .5, -.22); gone = () => {}; }
  else { const q = TREE_IDS.includes(id) ? makeSprig(id, 3) : makeBloom(id, 3); root.add(q); root.rotation.set(...(q.spray ? HOLD[id] ?? [.1, .5, 0] : TURN[id] ?? [1.02, .1, -.14])); gone = () => root.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) if (m) { for (const k of ['map', 'bumpMap', 'emissiveMap', 'alphaMap']) if (m[k] && !m[k].userData.keep) m[k].dispose(); m.dispose(); } }); }
  scene.add(root); root.updateWorldMatrix(true, true); const box = new T.Box3().setFromObject(root); /* Only the top of the tall ones: it's the flower they're after. */ if (kind === 'bloom' && KEEP[id]) box.min.y = box.max.y - (box.max.y - box.min.y) * KEEP[id]; const c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()), r = Math.max(s.x, s.y) * .54;
  const fov = cam.fov, asp = cam.aspect; cam.aspect = 1; const d = r / Math.tan(cam.fov * Math.PI / 360) + s.z * .4; cam.position.set(c.x, c.y + d * (kind === 'plant' ? .16 : .05), c.z + d); cam.lookAt(c); cam.near = Math.max(.01, d - s.z - r); cam.updateProjectionMatrix();
  gl.setSize(px, px, false); gl.render(scene, cam); scene.remove(root); gone(); NIGHT.value = was; cam.near = .1; cam.fov = fov; cam.aspect = asp; return bench.develop(gl);
});
