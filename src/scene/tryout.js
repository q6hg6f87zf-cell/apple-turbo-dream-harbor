// @ts-nocheck
// Trying something out before you get it: your own yard, your own house and your own room, with the one new thing in it.
// It's the real island, the real house and the real furniture, all from the code that builds the playground, so what's here is what you get.
import { fitter } from './fit.js';
import { deepOf, makeHome } from './home3d.js';
import { hands } from './hands.js';
import { HX, HZ, LOT } from './house-size.js';
import { halo, me, PI, T, scrap } from './kit.js';
import { makeLines } from './lines.js';
import { light, makeMini, U as MT } from './mini.js';
import { ground, housed, lotNow, makePlot, rim, setLot, shining, turn } from './plot.js';
import { GLOW, thing, THING } from './things.js';
import { warm } from './warm.js';
import { between, lightAt, newLight } from '../lib/home/hours';
import { fitOf, freeSpot } from '../lib/home/house';
import { hum, stonesOn } from '../lib/home/land';

const V = (...a) => new T.Vector3(...a), mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), near = (a, b) => ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI;
export const WITHIN = ['wallpaper', 'dado', 'floor', 'ceiling', 'drape'], WITHOUT = ['house', 'siding', 'roof', 'door', 'window', 'sill', 'stoop', 'topper', 'glow'];
/** Weather that's only worth looking at after dark. */
const DARK = ['fireflies', 'meteors', 'embers', 'confetti'];
/** Paths that light up. */
const LIT = ['festoon', 'glow'];
/** Where to stand for each part of the outside: which way round, how high up, how far back, and what to look at (across, up, out from the middle). */
const STAND = { siding: [.5, .16, 8.4, .3, 1, .6], roof: [.62, .46, 10, .2, 2, 0], door: [.24, .1, 6, 0, .95, HZ], window: [.42, .1, 6, .9, 1.05, HZ], sill: [.36, .12, 5, 1.1, .8, HZ], stoop: [.36, .15, 8.4, 0, 1, HZ + .4], topper: [.5, .2, 7.6, .3, 2.9, 0], glow: [.4, .13, 10.4, 0, 1.3, .8] };
/** The same for the inside. */
const ROOM = { wallpaper: [.6, .42, 7.4, 0, 1.05, 0], dado: [.6, .36, 5.6, -.5, .55, -.6], floor: [.6, .82, 7.2, 0, .1, .1], ceiling: [.6, .16, 6.2, 0, 1.55, 0], drape: [.6, .3, 5.4, -.9, 1.05, -.9] };

/**
 * `tag` is a page element that floats over whatever's being tried. `easy` is for phones that need it simpler. `pad` is how much of the
 * top of the picture has buttons over it, so the middle of the scene sits in the middle of what's left.
 */
export async function makeTryout(canvas, { tag = null, calm = false, easy = false, pad = () => 0, broke = () => {} } = {}) {
  const gl = new T.WebGLRenderer({ canvas, antialias: !easy, powerPreference: 'high-performance' }), fit = fitter(gl, canvas), was = lotNow();
  gl.toneMapping = T.ACESFilmicToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor('#050816');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .1, 140), U = { t: { value: 0 }, gp: { value: V(0, -50, 0) }, px: { value: 300 } };
  light(gl, scene, .5); scene.traverse(o => { if (o.isLight) o.intensity *= .35; }); const hemi = scene.children.find(o => o.isHemisphereLight), studio = scene.children.filter(o => o.isDirectionalLight).map(o => [o, o.intensity]); scene.fog = new T.FogExp2('#000', 0);
  const key = new T.DirectionalLight('#fff', 1.75); key.castShadow = true; key.shadow.mapSize.set(easy ? 512 : 1024, easy ? 512 : 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 26 }); key.shadow.normalBias = .035; key.shadow.radius = 3;
  const back = new T.DirectionalLight('#9ab8ff', 1.5); back.position.set(6, 5, -8); const face = new T.PointLight('#ffe6c8', 1.6, 5, 1.6); scene.add(key, key.target, back, face);
  const lamps = [0, 1, 2].map(() => { const p = new T.PointLight('#fff', 0, 6.5, 1.5); scene.add(p); return p; });
  let wearing = null; const plot = makePlot(scene, U), nest = makeHome(scene, { look: () => wearing }), lines = makeLines(scene, U, { easy }), L = newLight(); let linesWas = '', sung = 0;

  let dead = false, raf = 0, t = 0, last = 0, still = calm, ratio = Math.min(easy ? 1.25 : 2, devicePixelRatio || 1), slow = 0, W = 1, H = 1, count = 0, every = easy ? 2 : 1, no = 0, begun = false, mode = 'yard', hour = 10, wantHour = 10, air = 'clear', lit = 1, propLit = -1, shine = [], him = null, himLook = '', worn = '', props = [], propsWas = '', fresh = null, tried = null, grown = 1, bad = 0;
  const g = { x: 0, z: 1, y: 0, yaw: 0, to: 0 }, eye = { yaw: .3, pitch: .3, dist: 6, x: 0, y: .5, z: 0 }, want = { ...eye }, turnBy = { yaw: 0, pitch: 0, vy: 0, zoom: 1 }; let held = false, posn = null;
  // The one they're looking at stands in a ring of light. On a wall there's no floor to put it on, so the price does the pointing.
  const ring = new T.Mesh(new T.RingGeometry(.9, 1, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: '#ffc93a', transparent: true, opacity: .9, depthWrite: false, toneMapped: false })), pool = halo('#ffb93a', 1, .5); ring.visible = pool.visible = false; ring.renderOrder = 4; scene.add(ring, pool);

  function daylight(dt) {
    const d = between(hour, wantHour), a = Math.abs(d); hour = a < .02 || !dt ? wantHour : (hour + Math.sign(d) * Math.min(a, dt * (2.4 + a * 2.2)) + 24) % 24;
    lightAt(hour, air, L); const sky = plot.daylight(L), day = L.day * (sky ? 1 : .55); key.color.setRGB(...L.key); key.intensity = L.power; key.shadow.radius = L.soft; key.shadow.intensity = L.shade; back.color.setRGB(...L.rim); back.intensity = L.edge; hemi.color.setRGB(...L.sky); hemi.groundColor.setRGB(...L.earth); hemi.intensity = L.fill * (sky ? 1 : .6);
    for (const [o, v] of studio) o.intensity = v * (1 - .55 * day); scene.environmentIntensity = .42 * (1 + .5 * day); gl.toneMappingExposure = L.expose; scene.fog.color.setRGB(...L.low); scene.fog.density = sky ? L.fog : 0; lit = L.lamps; if (Math.abs(lit - propLit) > .012) { propLit = lit; for (const s of shine) turn(s, lit, .2); }
  }
  function lampsOn() {
    const inn = mode === 'in', all = inn ? nest.lamps(true).map(q => ({ ...q, d: q.near + Math.hypot(q.x - eye.x, q.z - eye.z) })) : [...props.filter(p => GLOW[p.k]).map(p => { const [c, k, how, h] = GLOW[p.k]; return { x: p.o.position.x, y: p.o.position.y + h * p.s + .25, z: p.o.position.z + .12, c, k, how, d: p === fresh ? -9 : Math.hypot(p.o.position.x - eye.x, p.o.position.z - eye.z) }; }), ...nest.lamps(false).map(q => ({ ...q, d: Math.hypot(q.x - eye.x, q.z - eye.z) - 1.5 }))].filter(Boolean), by = all.sort((a, b) => a.d - b.d), on = inn ? .32 + .72 * lit : .1 + 1.05 * lit;
    lamps.forEach((l, i) => { const q = by[i]; if (!q) { l.intensity = 0; return; } l.color.set(q.how === 'party' ? `hsl(${Math.floor(t * 70) % 360} 90% 62%)` : q.c); l.position.set(q.x, q.y, q.z); l.intensity = q.k * on * (q.how === 'fire' ? .82 + .2 * Math.sin(t * 11) * Math.sin(t * 7.3) : q.how === 'breathe' ? .75 + .3 * Math.sin(t * 1.6) : q.how === 'screen' ? .8 + .3 * Math.sin(t * 5) : 1); });
  }

  // ---- what's in it ----
  const put = (q) => { const o = thing(q.k, q.c); if (!o) return null; const p = { k: q.k, o, s: q.s ?? 1 }; o.scale.setScalar(p.s); o.rotation.y = (q.r ?? 0) * PI / 180; o.position.set(q.x, ground(q.x, q.z), q.z); scene.add(o); return p; };
  /** A bit of grass near the front with nothing on it, big enough for this. */
  function clearing(r, taken) { for (const [x, z] of [[0, 1.6], [.7, 2], [-.8, 2], [0, 2.8], [1.5, 1.2], [-1.6, 1.2], [1.6, 2.7], [-1.7, 2.7], [0, .4], [2.6, 1.4], [-2.6, 1.4], [0, -1]]) if (Math.hypot(x, z) + r < 5 && !housed(x, z, r + .2) && !taken.some(q => Math.hypot(q.x - x, q.z - z) < r + (THING[q.k]?.r ?? .4) * (q.s ?? 1) + .1)) return { x, z }; return null; }
  /** One of each path, drawn by somebody who knew what they were doing, wherever it runs into the least of what's already there. */
  function sketch(k, taken, drawn) {
    const loop = k === 'track', runs = []; for (let i = 0; i < 24; i++) {
      const a = i / 24 * PI * 2, c = Math.cos(a), s = Math.sin(a), p = [];
      if (k === 'creek') { if (s < -.1) continue; const e = rim(a) * 1.01; for (const [d, w] of [[.16, .1], [.34, .75], [.52, -.5], [.72, .45], [.88, 0], [1, 0]]) p.push(c * e * d - s * w, s * e * d + c * w); }
      else for (const [x, z] of [[0, 1.7], [-1.8, 1.6], [1.8, 1.6]]) { const q = []; if (loop) for (let j = 0; j <= 14; j++) { const b = a + j / 14 * PI * 2, r = 2.05 + .3 * Math.sin(b * 2 + 1); q.push(x + Math.cos(b) * r * 1.15, z + 1 + Math.sin(b) * r * .85); } else for (const [u, v] of [[-2.5, .5], [-1.3, -.45], [0, .1], [1.2, .6], [2.5, -.3]]) q.push(x + u * c - v * s, z + u * s + v * c); runs.push(q); }
      if (p.length) runs.push(p);
    }
    const cost = (p) => { let n = 0; for (let i = 0; i < p.length - 2; i += 2) for (let j = 0; j < 4; j++) { const x = mix(p[i], p[i + 2], j / 4), z = mix(p[i + 1], p[i + 3], j / 4), r = Math.hypot(x, z) / rim(Math.atan2(z, x)); if (housed(x, z, .55)) n += 6; if (k !== 'creek' && r > .86) n += 6; if (z < -2.6) n += 2; for (const q of taken) if (Math.hypot(q.x - x, q.z - z) < (THING[q.k]?.r ?? .4) * (q.s ?? 1) + .35) n += 2; for (const l of drawn) for (let m = 0; m < l.p.length; m += 2) if (Math.hypot(l.p[m] - x, l.p[m + 1] - z) < .7) n += 1; } return n; };
    let best = runs[0], least = 1e9; for (const p of runs) { const n = cost(p); if (n < least) { least = n; best = p; } } const p = best.map(v => Math.round(v * 100) / 100); return { k, p, ...(k === 'chime' && { n: hum(stonesOn(p), 3) }) };
  }
  /** The same as in the playground: the hills go up, the paths go over them, and everything stands on top. */
  function settle(all) {
    plot.lay(null); plot.mold(props.filter(p => p.k === 'hill').map(p => [p.o.position.x, p.o.position.z, THING.hill.r * p.s, THING.hill.h * p.s])); lines.set(all); plot.lay(lines.over); plot.mow(lines.bare); for (const p of props) p.o.position.y = ground(p.o.position.x, p.o.position.z);
  }

  /** Somewhere for him to stand beside it, where he isn't in the way of it. */
  function beside(x, z, r, inn) {
    const s = Math.sin(want.yaw), c = Math.cos(want.yaw); let best = null, far = 9;
    for (const d of [r + .5, r + .75, r + 1.05]) for (const a of [-1.2, 1.2, -1.7, 1.7, -.8, .8, 2.3, -2.3]) { const u = Math.sin(a) * d, v = Math.cos(a) * d, px = x + u * c + v * s, pz = z - u * s + v * c; if (inn ? Math.abs(px - LOT.x) > HX - .42 || Math.abs(pz - LOT.z) > HZ - .42 || nest.blocks(px, pz, .3) || nest.blocks(px + s * .7, pz + c * .7, .05) || nest.blocks(px + s * 1.2, pz + c * 1.2, .05) : Math.hypot(px, pz) > 4.9 || housed(px, pz, .5) || props.some(q => Math.hypot(q.o.position.x - px, q.o.position.z - pz) < (THING[q.k]?.r ?? .4) * q.s + .32)) continue; const w = d + Math.abs(a) * .1; if (w < far) { far = w; best = { x: px, z: pz }; } }
    return best;
  }

  /** Shows their own place with one thing changed in it, or nothing changed at all. The last one asked for is the one that counts. */
  async function show(look, id) {
    const turnNo = ++no, gone = () => dead || turnNo !== no, [slot, k] = id ? id.split(':') : ['', ''], next = WITHIN.includes(slot) || slot === 'furn' ? 'in' : WITHOUT.includes(slot) ? 'out' : 'yard', moved = next !== mode || !begun; wearing = look.mini;
    const home = { ...look.home, ...(next !== 'yard' && { on: true }), ...((WITHIN.includes(slot) || WITHOUT.includes(slot)) && k && { [slot]: k }) }; let piece = null;
    if (slot === 'furn' && k) { piece = freeSpot(home.items, k); home.items = [...home.items, piece]; }
    const porch = { ...look.porch, ...(['place', 'border', 'air'].includes(slot) && k && { [slot]: k }) }, lot = home.on ? { deep: deepOf(home) } : null; air = porch.air;
    await new Promise(ok => { plot.set({ place: porch.place, border: porch.border, air: porch.air, sky: look.sky, lot }, ok); setTimeout(ok, begun ? (slot === 'place' ? 900 : 1) : 3000); }); if (gone()) return false;
    nest.edit(Boolean(piece)); await nest.set(home); if (gone()) return false;
    // Whatever's already out in the yard, and the new one with it.
    const mine = (look.things ?? []).filter(q => THING[q.k]), spot = slot === 'prop' && k ? clearing(THING[k]?.r ?? .4, mine) : null, out = mine.concat(slot === 'prop' && k ? [{ k, r: 0, s: 1, ...(spot ?? { x: 0, z: 1.6 }), new: true }] : []), key2 = JSON.stringify([out, porch.place, lot]);
    if (key2 !== propsWas) { propsWas = key2; for (const p of props) { scene.remove(p.o); scrap(p.o); } props = []; fresh = null; for (const q of out) { if (!spot && slot === 'prop' && k && !q.new && Math.hypot(q.x, q.z - 1.6) < 1) continue; const p = put(q); if (p) { props.push(p); if (q.new) fresh = p; } } shine = props.map(p => shining(p.o)); propLit = -1; }
    if (slot !== 'prop' || !k) fresh = null;
    const had = look.lines ?? [], path = slot === 'line' && k ? sketch(k, mine, had) : null, all = path ? [...had, path] : had, key3 = key2 + JSON.stringify(all); plot.claim(); if (key3 !== linesWas) { linesWas = key3; settle(all); }
    if (himLook !== JSON.stringify(look.mini)) { himLook = JSON.stringify(look.mini); const m = await makeMini(look.mini); if (gone()) { himLook = ''; m.dispose(); return false; } if (him) { scene.remove(him.root); him.dispose(); } him = m; m.root.traverse(o => { if (o.isMesh && !o.material.transparent && !o.material.isShaderMaterial) { o.castShadow = o.receiveShadow = true; } }); scene.add(m.root); }

    // ---- where to look from ----
    nest.enter(next === 'in', moved || calm); tried = null; mode = next; const mid = (a) => ({ yaw: a[0], pitch: a[1], dist: a[2], x: LOT.x + a[3], y: LOT.y + a[4], z: LOT.z + a[5] });
    if (next === 'in') {
      wantHour = slot === 'ceiling' ? 21 : 19.2; if (piece) { const q = nest.pieces().at(-1), f = fitOf(k), at = nest.center(q), left = piece.w === 'e' || (!piece.w && piece.r === 270), behind = piece.w === 's'; tried = { q, top: f.wall ? f.d / 2 : q.spec.h, wall: Boolean(f.wall), r: Math.max(f.w, f.d) / 2, rug: Boolean(f.rug) }; Object.assign(want, { yaw: behind ? PI - .6 : left ? -.6 : .6, pitch: f.rug ? .78 : .5, dist: f.wall ? 6.2 : 6.6, x: mix(LOT.x, at.x, .55), y: LOT.y + (f.wall ? .95 : .5), z: mix(LOT.z, at.z, .55) }); }
      else Object.assign(want, k || slot !== 'furn' ? mid(ROOM[slot] ?? [.6, .56, 8, 0, .55, 0]) : mid([.6, .56, 8, 0, .55, 0]));
    } else if (next === 'out') {
      wantHour = slot === 'glow' ? 21.4 : 16.6; if (slot === 'house' || !k) { const b = new T.Box3().setFromObject(nest.root), h = Math.min(7, b.max.y - LOT.y), w = b.max.x - b.min.x, d = b.max.z - b.min.z, y = .46, across = w * Math.cos(y) + d * Math.sin(y); Object.assign(want, { yaw: y, pitch: .15, x: (b.min.x + b.max.x) / 2, y: LOT.y + h * .44, z: (b.min.z + b.max.z) / 2, dist: 0, tall: h * 1.02 + .3, wide: across * .96, deep: (w * Math.sin(y) + d * Math.cos(y)) / 2 }); } else { Object.assign(want, mid(STAND[slot])); want.tall = 0; }
    } else if (fresh) { const q = THING[k], p = fresh.o.position; wantHour = GLOW[k] ? 20.2 : 10; tried = { p: fresh, top: q.h, r: q.r }; Object.assign(want, { yaw: .32, pitch: .17, x: p.x, y: p.y + Math.min(q.h, 2.2) * .5, z: p.z, dist: 0, tall: Math.max(q.h * 1.5, 1.7), wide: q.r * 2 + 2.3, deep: q.r }); }
    else if (path) { const xs = path.p.filter((_, i) => i % 2 === 0), zs = path.p.filter((_, i) => i % 2), [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], o = new T.Object3D(); wantHour = LIT.includes(k) ? 20.6 : 10; o.position.set((a + b) / 2, 0, (c + d) / 2); o.position.y = ground(o.position.x, o.position.z); /* It's on the ground, so there's no ring round it, only the price over the middle. */ tried = { p: { o, k, s: 1 }, top: k === 'festoon' ? 1.7 : .7, r: .5, wall: true }; Object.assign(want, { yaw: .3, pitch: .5, x: o.position.x, y: o.position.y, z: o.position.z, dist: 0, tall: (d - c) * .62 + 1.6, wide: b - a + 1.4, deep: (d - c) / 2 }); }
    else { wantHour = slot === 'border' ? 19.4 : slot === 'air' && DARK.includes(porch.air) ? 21.6 : 10; Object.assign(want, slot === 'border' ? { yaw: .34, pitch: .24, dist: 9.6, x: 0, y: .3, z: 1.6, tall: 0 } : { yaw: .18, pitch: .13, dist: 11.4, x: 0, y: 1.5, z: 0, tall: 0 }); }
    if (next === 'in' || (next === 'yard' && !fresh && !path)) want.tall = 0;
    if (moved) { Object.assign(turnBy, { yaw: 0, pitch: 0, vy: 0 }); hour = wantHour; } turnBy.zoom = 1; if (tried) { grown = calm ? 1 : 0; }
   
    // He comes over to see.
    const at = tried?.q ? { x: LOT.x + tried.q.p.x, z: LOT.z + tried.q.p.z } : tried ? { x: tried.p.o.position.x, z: tried.p.o.position.z } : null; let s2 = null;
    if (next === 'in') s2 = (at && !tried.wall && !tried.rug && beside(at.x, at.z, tried.r, true)) || beside(LOT.x + .2, LOT.z + .5, .1, true); else if (next === 'out') s2 = { x: LOT.x - 1.75, z: LOT.z + HZ + deepOf(home) + .75 }; else s2 = at ? beside(at.x, at.z, tried.r, false) : beside(.7, 1.6, .1, false);
    him.root.visible = Boolean(s2); if (s2) { g.x = s2.x; g.z = s2.z; g.to = want.yaw + (at ? Math.sign(near(want.yaw, Math.atan2(at.x - g.x, at.z - g.z))) * .4 : 0); if (moved) g.yaw = g.to; if (begun && k) { him.act('hop'); him.face(k ? 'stars' : ''); setTimeout(() => !dead && him?.face(''), 1500); } }
    if (!begun) { size(); eye.dist = 0; place(0, true); U.t.value = MT.t.value = t; daylight(0); nest.step(t, 1, lit, eye.yaw); if (next === 'in') nest.all(true); await warm(gl, scene, cam, { stop: () => dead }); if (dead) return false; nest.all(false); begun = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (moved) place(0, true);
    worn = id; return !gone();
  }

  // ---- looking at it ----
  /** Far enough back to see all of it, whatever shape the picture is. */
  const distOf = (w) => { if (!w.tall) return w.dist * clamp(.98 / (W / H), .82, 1.6); const k = Math.tan(cam.fov * PI / 360), room = 1 - pad() / H * .9; return Math.max(w.tall / room / 2 / k, w.wide / 2 / k / (W / H)) + (w.deep ?? .4); };
  function place(dt, now) {
    const k = now ? 1 : 1 - Math.exp(-dt * 4.2); for (const n of ['pitch', 'x', 'y', 'z']) eye[n] = mix(eye[n], want[n], k); eye.yaw += near(eye.yaw, want.yaw) * k; eye.dist = mix(eye.dist || distOf(want), distOf(want), k);
    if (!held) { turnBy.yaw += turnBy.vy * dt; turnBy.vy *= Math.exp(-dt * 3); } const lim = mode === 'in' ? 1.5 : 2; turnBy.yaw = clamp(turnBy.yaw, -lim, lim); turnBy.pitch = clamp(turnBy.pitch, (mode === 'in' ? .16 : .05) - want.pitch, 1.15 - want.pitch);
    const y = eye.yaw + turnBy.yaw + (still ? 0 : Math.sin(t * .32) * .11), p = eye.pitch + turnBy.pitch, d = eye.dist / turnBy.zoom; posn ??= V(0, 0, 0); posn.set(eye.x + Math.sin(y) * Math.cos(p) * d, eye.y + Math.sin(p) * d, eye.z + Math.cos(y) * Math.cos(p) * d); if (mode !== 'in') posn.y = Math.max(posn.y, ground(posn.x, posn.z) + .25); cam.position.copy(posn); cam.lookAt(eye.x, eye.y, eye.z); return y;
  }
  const size = () => { const s = fit(ratio); if (!s) return null; const p = pad(); if (s.fresh || s.w !== W || s.h !== H || p !== size.pad) { size.pad = p; U.px.value = canvas.height / 2; W = s.w; H = s.h; cam.aspect = W / H; cam.setViewOffset(W, H, 0, -p / 2, W, H); cam.updateProjectionMatrix(); eye.dist = 0; } return s; };
  const pt = V(0, 0, 0);
  function frame(now) {
    raf = requestAnimationFrame(frame); if (document.hidden || gl.getContext().isContextLost()) { last = 0; return; } const real = last ? (now - last) / 1000 : 0, dt = Math.min(.05, real); last = now;
    // Fewer dots, then shadows that move every other frame, for a phone that can't keep up.
    if (real > 0 && real < 5) { slow = slow * .96 + (real > .13 ? .2 : real > .042 ? .04 : 0); if (slow > .6) { slow = 0; if (ratio > 1) ratio = Math.max(1, ratio - .25); else if (every < 3) every++; } }
    const s = size(); if (!s) return; gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = s.fresh || grown < 1 || ++count % every === 0; try { draw(dt); } catch (e) { if (!bad++) { console.error('[tryout]', e); broke(e); } }
  }
  function draw(dt) {
    plot.claim(); if (!still) t += dt; U.t.value = MT.t.value = t; daylight(calm ? 0 : dt); const y = place(calm ? 1 : dt); nest.step(t, calm ? 1 : dt, lit, y); lampsOn(); plot.step(t, lit); for (const p of props) { const q = p.o.userData.part('water'); if (q) q.material.uniforms.t.value = t; if (p.k === 'disco') p.o.userData.body.rotation.y = t * .7; }
    if (lines.stones.length && !still && t - sung > .34) { sung = t; const s = lines.stones[Math.floor(t / .34) % (lines.stones.length + 4)]; if (s) lines.ring(s); } lines.step(t, dt, lit, 0);
    // It drops in with a bit of a bounce.
    if (tried && grown < 1) { grown = Math.min(1, grown + dt / .55); const u = grown, e = u < 1 ? 1 + Math.pow(2, -9 * u) * Math.sin((u * 9 - .75) * 2.1) * -1 : 1, o = tried.q ? tried.q.o : tried.p.o; o.scale.setScalar(Math.max(.02, e) * (tried.p?.s ?? 1)); }
    if (him?.root.visible) { g.yaw += near(g.yaw, g.to + (held ? 0 : turnBy.yaw * .6)) * Math.min(1, dt * 4); him.root.position.set(g.x, mode === 'in' ? LOT.y : ground(g.x, g.z), g.z); him.root.rotation.y = g.yaw; him.step(t); const a = y; face.position.set(g.x + Math.sin(a) * 1.3, him.root.position.y + 1.25, g.z + Math.cos(a) * 1.3); face.intensity = 1.7 * (.24 + .8 * lit); U.gp.value.set(g.x, 0, g.z); } else face.intensity = 0;
    const inn = mode === 'in', c = inn || mode === 'out' ? LOT : { x: eye.x, z: eye.z - (fresh ? 0 : 1.4) }, big = inn ? 4.4 : mode === 'out' ? 6 : fresh ? 3.6 : 6.4; key.position.set(c.x + L.from[0] * 12.5, L.from[1] * 12.5, c.z + L.from[2] * 12.5); key.target.position.set(c.x, 0, c.z); if (big !== key.wide) { key.wide = big; Object.assign(key.shadow.camera, { left: -big, right: big, top: big, bottom: -big }); key.shadow.camera.updateProjectionMatrix(); }
    const o = tried && (tried.q ? tried.q.o : tried.p.o); ring.visible = pool.visible = Boolean(o) && !tried.wall; if (o) { const at = tried.q ? nest.center(tried.q) : o.position; if (!tried.wall) { const f = tried.q ? LOT.y + .02 : o.position.y + .03, r = tried.r + .14 + Math.sin(t * 3) * .015; ring.position.set(at.x, f, at.z); ring.scale.setScalar(r); pool.position.set(at.x, f + .05, at.z); pool.scale.setScalar(r * 2.6); pool.visible = false; }
      if (tag) { pt.set(at.x, (tried.wall ? at.y : tried.q ? LOT.y : o.position.y) + tried.top + .16, at.z).project(cam); tag.style.transform = `translate(${((pt.x + 1) / 2 * W).toFixed(1)}px,${Math.max(pad() + 34, (1 - pt.y) / 2 * H).toFixed(1)}px)`; tag.style.opacity = grown > .6 && pt.z < 1 ? 1 : 0; } } else if (tag) tag.style.opacity = 0;
    gl.render(scene, cam);
  }
  const off = hands(canvas, { down: () => { held = true; turnBy.vy = 0; }, up: (tap) => { held = false; if (tap && him?.root.visible) him.act(['hop', 'spin', 'wave'][count % 3]); }, grab: () => true, turn: (dx, dy, secs) => { const d = -dx * .0062; turnBy.yaw += d; turnBy.vy = clamp(d / secs, -4, 4); turnBy.pitch += dy * .0045; }, pinch: (q) => { turnBy.zoom = clamp(turnBy.zoom * q, .8, 2.4); }, pan: () => {}, twice: () => { turnBy.zoom = turnBy.zoom > 1.3 ? 1 : 1.9; } });
  void me;
  return {
    show, /** What's up now, by its id. */ get now() { return worn; }, setStill(on) { still = on || calm; },
    /** Where the new piece went, so putting it there for real puts it in the same place. */
    piece: () => (tried?.q ? { ...tried.q.p } : null), spot: () => (fresh ? { x: Math.round(fresh.o.position.x * 100) / 100, z: Math.round(fresh.o.position.z * 100) / 100 } : null),
    /** For testing: carry on for this many seconds without waiting for them. */
    run(secs) { for (let i = 0; i < secs * 30; i++) draw(1 / 30); }, peek: () => ({ mode, worn, begun, calls: gl.info.render.calls, tris: gl.info.render.triangles, him: him?.root.visible, hour }),
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off(); if (him) him.dispose(); for (const p of props) scrap(p.o); nest.dispose(); lines.dispose(); plot.dispose(); setLot(was); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
