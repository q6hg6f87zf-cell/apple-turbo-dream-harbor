// @ts-nocheck
// Georgie's house as part of the playground: the building, what's in it, what's on the shelves, and everything about moving it round.
// Up close it's a dollhouse. The outside lifts off, and whichever walls are between you and the room get out of the way.
import { critter3d } from './critters3d.js';
import { figurine } from './figure.js';
import { makeBloom } from './flowers.js';
import { furnish, FURN } from './furnish.js';
import { makeHouse, WALLS } from './house.js';
import { HX, HZ, LOT, WH } from './house-size.js';
import { cy, G, M, me, melt, PI, scrap, T } from './kit.js';
import { shining, turn } from './plot.js';
import { thing, THING } from './things.js';
import { breath } from './warm.js';
import { fitOf, plans, tuck } from '../lib/home/house';

const V = (...a) => new T.Vector3(...a), ease = (k) => k * k * (3 - 2 * k), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
/** How far the porch comes out, for whoever's levelling the ground. */
export const deepOf = (h) => ({ veranda: 1.12, deck: 1.35 }[h.stoop] ?? 0);
const plain = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh;

// ---- one thing, small enough for a shelf ----
let pics = null;
/** What to call the ones that paint themselves. */
const HINT = { 'wheel:galaxy': '#5a3ac8', 'wheel:river': '#3aa0e0', 'wheel:moon': '#e8dcc0', 'top:flame': '#ff9a3a', 'top:neon': '#ff5ac8', 'top:lantern': '#ffc46a', 'prop:ufo': '#8affd0' };
/** One of somebody's own things, standing on its own feet, `fit` tall. */
export async function exhibit(id, fit, look) {
  const [kind, k] = id.split(':'), root = new T.Group();
  if (kind === 'keep') {
    pics ??= new T.TextureLoader(); const t = await pics.loadAsync(`/keeps/${k}.webp`); t.colorSpace = T.SRGBColorSpace; t.userData = { keep: true };
    // A cut-out, a few layers thick so it isn't just a sticker, on a little stand.
    const m = new T.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .55, side: T.DoubleSide }), e = new T.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: .8, color: '#8a6a4a', side: T.DoubleSide }); m.userData.own = 'keep' + k; e.userData.own = 'keepedge' + k;
    for (let i = 0; i < 4; i++) root.add(me(new T.PlaneGeometry(fit, fit), i === 3 ? m : e, 0, fit * .52, -.012 + i * .008)); root.add(me(cy(fit * .26, fit * .3, .022, 20), M('#5a3420', .5), 0, .011, 0));
    return { root };
  }
  const hint = HINT[id] ?? '', cast = (o, fine) => { const f = figurine(o, fine, hint); scrap(o); if (f) root.add(f); return f; }, stand = (f, tall) => { f.updateMatrixWorld(true); const b = new T.Box3().setFromObject(f), s = tall / Math.max(b.max.y - b.min.y, (b.max.x - b.min.x) * .92, .001); f.scale.multiplyScalar(s); f.position.set(-(b.min.x + b.max.x) / 2 * s, -b.min.y * s, -(b.min.z + b.max.z) / 2 * s); }, wood = () => M('#5a3420', .45);
  if (kind === 'critter') { const o = critter3d(k, 6, 0); if (!o) return null; o.step(1.2, .03, 0); const f = cast(o.root, 46); if (!f) return null; f.rotation.y = -.35; stand(f, fit * (o.fly ? .82 : 1)); f.position.y += .03 + (o.fly ? fit * .16 : 0); root.add(me(cy(fit * .34, fit * .38, .03, 22), wood(), 0, .015, 0)); if (o.fly) root.add(me(cy(.006, .006, fit * .4, 6), M('#d8a84a', .3, .9), 0, fit * .2, 0)); }
  else if (kind === 'flower') { const T8 = await import('./trees.js'), b = T8.TREE_IDS.includes(k) ? T8.makeSprig(k, 3) : makeBloom(k, 3, .5), v = new T.LatheGeometry([[0, 0], [.055, 0], [.075, .05], [.05, .12], [.032, .16], [.04, .18]].map(([a, c]) => new T.Vector2(a, c)), 20), h = new T.Group(); h.add(b); const f = cast(h, 34), q = new T.Box3().setFromObject(f), w = Math.max(q.max.x - q.min.x, q.max.y - q.min.y); root.scale.setScalar(fit / .4); f.scale.setScalar(.2 / w); f.position.y = b.spray ? .26 : .3; f.rotation.x = b.spray ? 0 : .55; root.add(me(v, M('#7ab8d8', .15, .1)), me(cy(.005, .006, .18, 6), M('#4a8a44', .7), 0, .21, 0)); }
  else { const { single } = await import('./shelf.js'), o = await single(id, look, { pack: 'satchel', main: '#c8843c', flap: '#6a3a20' }), f = cast(o.root, kind === 'prop' ? 46 : 42); if (!f) return null; f.rotation.y = o.yaw; stand(f, fit); }
  root.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = !o.material.transparent; } });
  // Never deeper than the shelf: anything that would poke out the back is brought forward.
  root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(root); if (b.min.z < -.13) root.children.forEach(c => { c.position.z += Math.min(.08, (-.13 - b.min.z)) / root.scale.x; });
  return { root };
}

export function makeHome(scene, { look: wear }) {
  const root = new T.Group(); root.position.set(LOT.x, LOT.y, LOT.z); scene.add(root);
  let shell = null, was = '', house = null, pieces = [], fused = [], glows = [], open = 0, want = 0, ajar = 0, wantDoor = 0, near = [], dead = false, turnNo = 0, lit = -1, editing = false, filling = false;
  const keyOf = (p) => JSON.stringify([p.k, p.c, p.pic, p.w ? 1 : 0]);
  const hung = (w) => shell.walls[w].hung;

  // ---- putting things where they go ----
  function seat(q) { const p = q.p, o = q.o; if (p.w) { const h = hung(p.w); if (o.parent !== h) h.add(o); o.position.set(-p.x, p.z, -.124); o.rotation.set(0, PI, 0); } else { if (o.parent !== shell.room) shell.room.add(o); o.position.set(p.x, q.spec.rug ? .006 + q.n * .0016 : .004, p.z); o.rotation.set(0, p.r * PI / 180, 0); } }
  function build(p) {
    if (p.k.startsWith('@')) { const k = p.k.slice(1), o = thing(k); if (!o) return null; const t = THING[k], f = Math.min(1, .8 / (t.r * 2)); o.scale.setScalar(f); const g = new T.Group(); g.add(o); return { o: g, spec: { w: t.r * 2 * f, d: t.r * 2 * f, h: t.h * f, spots: [] }, live: k === 'disco' ? [t => { o.userData.body.rotation.y = t * .7; }] : [], yard: k }; }
    const o = furnish(p.k, { c: p.c, pic: p.pic ? `/far/s/${p.pic}.webp` : undefined }); return o && { o, spec: o.userData.spec, live: o.userData.live };
  }
  /** What's on the shelves. Each one arrives when it's ready, so a slow phone never waits on all of them. */
  let line = Promise.resolve();
  const stock = (q) => (line = line.then(() => fill(q)).catch(e => { console.error('[shelf]', e); }));
  async function fill(q) {
    const spots = q.spec.spots ?? [], on = q.p.on ?? []; q.shows ??= [];
    for (let i = 0; i < spots.length; i++) { const id = on[i] || '', had = q.shows[i]; if ((had?.id ?? '') === id) continue; if (had) { had.o?.root.removeFromParent(); if (had.o) scrap(had.o.root); } if (!id) { q.shows[i] = null; continue; } const s = q.shows[i] = { id, o: null }; await breath(); if (dead || q.gone) return;
      const o = await exhibit(id, spots[i][3], wear()).catch(e => { console.error('[shelf]', id, e); return null; }); if (!o) continue; if (dead || q.gone || q.shows[i] !== s) { scrap(o.root); continue; } s.o = o; const [x, y, z] = spots[i]; o.root.position.x = x; o.root.position.y += y; o.root.position.z = z; q.o.add(o.root); }
  }
  /** Still things melt into a few big ones when nobody's moving the furniture. It's the difference between forty draws and four hundred. */
  function fuse() {
    unfuse(); if (!shell || editing) return;
    const stills = (list) => { const out = []; for (const q of list) { const shows = new Set((q.shows ?? []).map(s => s?.o?.root)); const walk = (o, own) => { if (!o.visible) return; if (o.userData.live === true) return; if (shows.has(o)) own = true; if (plain(o) && !o.material.isShaderMaterial && !(q.yard && !own)) { out.push(o); return; } for (const c of o.children) walk(c, own); }; walk(q.o, false); } return out; };
    for (const [home, list] of [[shell.room, pieces.filter(q => !q.p.w)], ...Object.keys(WALLS).map(w => [hung(w), pieces.filter(q => q.p.w === w)])]) { const out = stills(list); if (!out.length) continue; const a = melt(out, home); home.add(a); for (const o of out) { o.visible = false; o.userData.hid = true; } fused.push(a); }
  }
  function unfuse() { for (const f of fused.splice(0)) { f.removeFromParent(); f.traverse(o => o.geometry?.dispose()); } for (const q of pieces) q.o.traverse(o => { if (o.userData.hid) { o.visible = true; o.userData.hid = false; } }); }
  const drop = (q) => { q.gone = true; q.o.removeFromParent(); for (const s of q.shows ?? []) if (s?.o) scrap(s.o.root); scrap(q.o); };
  function relight() { glows = [shell && shining(shell.root)].filter(Boolean); lit = -1; }

  const api = {
    root, get on() { return Boolean(shell); }, get open() { return open; }, get inside() { return want > .5; }, get house() { return house; }, pieces: () => pieces,
    /** Builds whatever's different about it. Moving a chair never rebuilds the walls. */
    async set(h) {
      const no = ++turnNo; if (!h?.on) { if (shell) { unfuse(); pieces.splice(0).forEach(drop); shell.root.removeFromParent(); scrap(shell.root); shell = null; was = ''; } house = null; return true; }
      house = h; const p = plans(h), key = JSON.stringify(p); let fresh = false; unfuse();
      if (key !== was) { was = key; fresh = true; const s = makeHouse(p), old = shell; if (old) for (const q of pieces) q.o.removeFromParent(); shell = s; root.add(s.root); if (old) { old.root.removeFromParent(); scrap(old.root); } show(true); relight(); }
      // Match up what's already standing with what's wanted, so only new things are made.
      const spare = pieces.slice(), next = []; let rugs = 0;
      for (const p of h.items) { const k = keyOf(p), i = spare.findIndex(q => q.key === k); let q; if (i >= 0) q = spare.splice(i, 1)[0]; else { const b = build(p); if (!b) continue; q = { key: k, ...b }; } q.p = p; q.n = rugs++; seat(q); next.push(q); }
      spare.forEach(drop); pieces = next; if (!editing) fuse(); if (filling) void api.fill(); return fresh;
    },
    /** Puts everything out on the shelves. It isn't done until somebody's about to look, and then it's one thing at a time. */
    async fill() { filling = true; const no = turnNo; await Promise.all(pieces.map(stock)); if (!dead && no === turnNo && !editing) fuse(); },
    /** Winds the overhead light up on its chain, out of the way of whatever's going on under it. */
    raise(k) { if (shell?.beams) shell.beams.position.y = k * k * (3 - 2 * k) * 1.15; },
    /** Lid off, or back on. */
    enter(yes, now = false) { want = yes ? 1 : 0; if (yes && !filling) void api.fill(); if (now) { open = want; show(true); } }, door(yes) { wantDoor = yes ? 1 : 0; },
    edit(yes) { editing = yes; if (yes) unfuse(); else fuse(); },
    step(t, dt, l, yaw) {
      if (!shell) return; const go = open; open += clamp(want - open, -dt * .95, dt * .95); if (open !== go) show(true); ajar = mix(ajar, wantDoor, 1 - Math.exp(-dt * 6)); shell.door.rotation.y = ajar * 1.75;
      if (open > 0) { const s = Math.sin(yaw), c = Math.cos(yaw), n = [c > .2 && 's', c < -.2 && 'n', s > .2 && 'e', s < -.2 && 'w'].filter(Boolean); if (n.join() !== near.join()) { near = n; show(); } }
      if (Math.abs(l - lit) > .012) { lit = l; for (const g of glows) turn(g, .1 + .9 * l, .16); }
      shell.step(t, l); if (open > 0) for (const q of pieces) { for (const f of q.live) f(t, 1); }
      const b = 1; void b;
    },
    /** Every light in it that's on, wherever they are out in the world. */
    lamps(inside) {
      if (!shell) return []; const out = shell.lights.filter(l => Boolean(l.in) === inside).map(l => ({ x: LOT.x + l.at[0], y: LOT.y + l.at[1], z: LOT.z + l.at[2], c: l.c, k: l.k, how: l.fire ? 'fire' : 'soft', near: l.in ? -9 : 0 }));
      if (inside) for (const q of pieces) { const l = q.spec.light; if (!l) continue; const v = V(l[0], l[1], l[2]); q.o.localToWorld(v); out.push({ x: v.x, y: v.y, z: v.z, c: l[3], k: l[4], how: l[5] ?? 'soft', near: 3 - l[4] * .4 }); } return out;
    },
    /** Whether somebody that big can stand there without being in the couch. */
    blocks(x, z, r, skip) { x -= LOT.x; z -= LOT.z; for (const q of pieces) { if (q === skip || q.p.w || q.spec.rug) continue; const a = q.p.r * PI / 180, dx = x - q.p.x, dz = z - q.p.z, u = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)), v = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)); if (u < q.spec.w / 2 + r * .72 && v < q.spec.d / 2 + r * .72) return q; } return null; },
    /** What a finger's on: a piece of furniture, a bare wall, or the floor. */
    pick(ray, only) {
      let best = null, bd = 1e9; const m = new T.Matrix4(), l = new T.Ray(), b = new T.Box3(), hit = V(0, 0, 0);
      for (const q of pieces) { if (q.p.w && near.includes(q.p.w)) continue; const s = q.spec; q.o.updateWorldMatrix(true, false); m.copy(q.o.matrixWorld).invert(); l.copy(ray).applyMatrix4(m); if (q.p.w) b.set(V(-s.w / 2, -s.h / 2 - .04, 0), V(s.w / 2, s.h / 2 + .06, Math.max(.1, s.d))); else b.set(V(-s.w / 2, 0, -s.d / 2), V(s.w / 2, Math.max(.05, s.h + ((s.spots?.length && (q.p.on ?? []).some(Boolean)) ? .2 : 0)), s.d / 2)); if (!l.intersectBox(b, hit)) continue; const w = hit.clone().applyMatrix4(q.o.matrixWorld).distanceTo(ray.origin) + (s.rug ? .6 : 0) + (only === q ? -3 : 0); if (w < bd) { bd = w; best = q; } }
      return best;
    },
    /** Where on the floor a finger's pointing, in the room's own measurements. */
    floorAt(ray) { if (ray.direction.y > -.02) return null; const k = (LOT.y - ray.origin.y) / ray.direction.y; return { x: ray.origin.x + ray.direction.x * k - LOT.x, z: ray.origin.z + ray.direction.z * k - LOT.z }; },
    /** Which wall a finger's pointing at, and where on it. */
    wallAt(ray) { let best = null, bd = 1e9; for (const [w, c] of Object.entries(WALLS)) { if (near.includes(w)) continue; const n = V(Math.sin(c.r), 0, Math.cos(c.r)), o = V(LOT.x + c.at[0], LOT.y, LOT.z + c.at[1]).addScaledVector(n, -.12), d = ray.direction.dot(n); if (d < .02) continue; const k = o.sub(ray.origin).dot(n) / d; if (k < 0 || k > bd) continue; const h = ray.origin.clone().addScaledVector(ray.direction, k), g = shell.walls[w].g, l = g.worldToLocal(h); if (Math.abs(l.x) > c.len / 2 + .35 || l.y < -.7 || l.y > WH + 1.6) continue; bd = k; best = { w, x: -l.x, z: l.y }; } return best; },
    /** Slides one somewhere. Near a wall, furniture backs up against it and turns to face the room, the way you'd put it there yourself. */
    move(q, to, snap = true) {
      const p = { ...q.p, ...to }; if (!p.w && snap && !q.spec.rug) { const f = fitOf(p.k), gap = .34, sides = [['n', p.z + HZ, 0], ['w', p.x + HX, 90], ['e', HX - p.x, 270], ['s', HZ - p.z, 180]].map(([w, d, r]) => [w, d - f.d / 2 - .1, r]).sort((a, b) => a[1] - b[1]); if (sides[0][1] < gap) p.r = sides[0][2]; }
      q.p = tuck(p); if (q.p.w && !shell.walls[q.p.w]) q.p.w = 'n'; seat(q); return q.p;
    },
    stock, index: (q) => pieces.indexOf(q), items: () => pieces.map(q => q.p), center: (q) => q.p.w ? (() => { const c = WALLS[q.p.w], v = V(-q.p.x, q.p.z, -.2); shell.walls[q.p.w].g.localToWorld(v); return v; })() : V(LOT.x + q.p.x, LOT.y + q.spec.h / 2, LOT.z + q.p.z),
    /** For getting a phone ready: everything that'll ever be drawn, all at once. */
    all(yes) { if (!shell) return; if (yes) { shell.lid.visible = shell.yard.visible = shell.door.visible = true; shell.show(true, []); } else show(true); },
    dispose() { dead = true; unfuse(); pieces.splice(0).forEach(drop); if (shell) scrap(shell.root); root.removeFromParent(); },
  };
  function show(all) {
    if (!shell) return; const e = ease(clamp(open, 0, 1)); if (all) { shell.lid.position.y = e * 8.5; shell.lid.visible = open < .97; shell.door.position.y = .012 + e * 8.5; shell.door.visible = open < .97; } shell.show(open > 0, open > .05 ? near : ['s']); void FURN; void G;
  }
  return api;
}
