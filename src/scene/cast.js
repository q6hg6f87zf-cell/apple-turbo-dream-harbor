/**
 * Tyrone, Georgie and the critters, for the sealed room his videos are drawn in. It is built into public/film/cast.js by
 * scripts/film-pack.mjs and only sent in when a scene asks for s.stage3d. There is no page in there: kit.js hands it a stand-in.
 */
import * as T from "../vendor/three.module.min.js";
import { makeMini, light, U } from "./mini.js";
import { makeTyrone } from "./tyrone.js";
import { roomLight } from "./fx.js";
import { critter3d, CRITTER_TIME } from "./critters3d.js";
const LOOK = { paint: "#ff4f7a", trim: "#ffc93a", metal: "#d9a34a", glow: "#5cff9a", finish: "candy", eyes: "dots", top: "ball", hat: "none", back: "none", wheel: "rubber", aura: "none" };
self.castKit = async (px, metalBits) => {
  const bmp = await createImageBitmap(new Blob([metalBits], { type: "image/jpeg" }));
  const mc = new OffscreenCanvas(bmp.width, bmp.height); mc.getContext("2d").drawImage(bmp, 0, 0);
  const metal = new T.CanvasTexture(mc);
  const cv = new OffscreenCanvas(64, 64);
  const gl = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
  gl.setClearColor(0, 0); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  // Everyone's made to the same scale here: Georgie comes up to Tyrone's axle.
  return {
    async stage(w, h, o = {}) {
      const scene = new T.Scene(); (o.room === "warm" ? roomLight(gl, scene) : light(gl, scene, o.light ?? 1));
      const key = new T.DirectionalLight(o.key ?? "#ffe2b8", o.keyPower ?? 2.2); key.position.set(...(o.from ?? [-3, 6, 5])); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -2, near: .1, far: 20 }); key.shadow.bias = -.0005; key.shadow.radius = 5; scene.add(key);
      const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: .42 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      const cam = new T.PerspectiveCamera(o.fov ?? 28, w / h, .05, 80); const all = []; let last = 0;
      return {
        w, h, camera: cam, key,
        async georgie(look = {}) { const m = await makeMini({ ...LOOK, ...look }); const g = new T.Group(); g.scale.setScalar(1.05); g.add(m.root); m.root.traverse(x => { if (x.isMesh) x.castShadow = x.receiveShadow = true; }); scene.add(g); const spot = new T.Vector3(); const a = { is: g, m, box: [.42, 0, 1.12], get antenna() { m.root.updateWorldMatrix(true, true); m.ant.localToWorld(spot.set(0, .155, 0)); const v = spot.clone().project(cam); return { x: (v.x * .5 + .5) * w, y: (-v.y * .5 + .5) * h, near: 1 / Math.max(.1, cam.position.distanceTo(spot)) }; }, at(x, z = 0, turn = 0) { g.position.set(x, g.position.y, z); g.rotation.y = turn; return a; }, up(y) { g.position.y = y; return a; }, face(k) { m.face(k); return a; }, act(k) { m.act(k); return a; }, pose(p) { Object.assign(m.pose, p); return a; }, roll(v) { m.roll = v; return a; } }; all.push(t => { const n = 3; for (let q = 1; q <= n; q++) m.step(last + (t - last) * q / n); }); return a; },
        tyrone() { const m = makeTyrone({ metal, aniso: 4 }); const g = new T.Group(); g.add(m.root); scene.add(g); let speed = 0; const a = { is: g, m, box: [1.12, 0, 3.08], at(x, z = 0, turn = 0) { g.position.set(x, g.position.y, z); g.rotation.y = turn; return a; }, act(k) { m.act(k); return a; }, look(x, y = 0) { m.state.lookX = x; m.state.lookY = y; return a; }, speed(v) { speed = v; return a; }, flat(on) { m.state.flat = on; return a; } }; all.push((t, dt) => m.update(dt, speed, false)); return a; },
        critter(k, level = 1) { const m = critter3d(k, level, 14); if (!m) throw new Error("no critter called " + k); const g = new T.Group(); g.add(m.root); scene.add(g); let go = 0; const a = { is: g, m, box: [m.r ?? .5, 0, m.h ?? .6], at(x, z = 0, turn = 0) { g.position.set(x, g.position.y, z); g.rotation.y = turn; return a; }, up(y) { g.position.y = y; return a; }, size(s) { const k = s / Math.max(m.h, .01); m.root.scale.setScalar(k); a.box = [(m.r ?? .5) * k, 0, s]; return a; }, go(v) { go = v; return a; } }; all.push((t, dt) => m.step(t, dt, go)); return a; },
        /** Everybody in the picture, whatever shape it is. turn walks round them, tilt looks up or down, room leaves space, at is where their middle sits. */
        frame(who, { turn = 0, tilt = .06, room = .18, at = [.5, .54], fov = 26, from = 0 } = {}) {
          const b = new T.Box3(), one = new T.Box3(); for (const a of [who].flat()) { const [w2, y0, y1] = a.box; const q = a.is.position, k = a.is.scale.x; b.union(one.set(new T.Vector3(q.x - w2 * k, q.y + y0 * k, q.z - w2 * k * .6), new T.Vector3(q.x + w2 * k, q.y + y1 * k, q.z + w2 * k * .6))); }
          const mid = b.getCenter(new T.Vector3()), sz = b.getSize(new T.Vector3()), asp = w / h, tan = Math.tan(fov * Math.PI / 360), wide = Math.abs(Math.cos(turn)) * sz.x + Math.abs(Math.sin(turn)) * sz.z;
          const d = Math.max(sz.y / 2 / tan, wide / 2 / (tan * asp)) * (1 + room) + sz.z / 2 + from, dir = new T.Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt));
          cam.fov = fov; cam.aspect = asp; cam.position.copy(mid).addScaledVector(dir, d); cam.position.y = Math.max(.12, cam.position.y); cam.lookAt(mid); cam.updateMatrixWorld();
          const up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), side = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); cam.position.addScaledVector(up, (at[1] - .5) * 2 * tan * d).addScaledVector(side, -(at[0] - .5) * 2 * tan * d * asp); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          // Whoever's nearest the lens looks bigger than the sums say. Back away until every corner of everybody is inside the picture.
          const all8 = [who].flat().flatMap(a => { const [w2, y0, y1] = a.box, q = a.is.position, k = a.is.scale.x; return [-1, 1].flatMap(i => [y0, y1].flatMap(y => [-1, 1].map(j => new T.Vector3(q.x + i * w2 * k, q.y + y * k, q.z + j * w2 * k * .6)))); }), p = new T.Vector3();
          for (let n = 0; n < 24; n++) { let over = 0; for (const v of all8) { p.copy(v).project(cam); over = Math.max(over, Math.abs(p.x) - .92, -p.y - .90, p.y - .94); } if (over <= 0) break; cam.position.addScaledVector(dir, d * Math.min(.2, over * .5 + .01)); cam.updateMatrixWorld(); }
        },
        /** Where a point in the scene falls on the picture. */
        where(x, y, z) { const v = new T.Vector3(x, y, z).project(cam); return { x: (v.x * .5 + .5) * w, y: (-v.y * .5 + .5) * h, near: 1 / Math.max(.1, cam.position.distanceTo(new T.Vector3(x, y, z))) }; },
        /** How far down the picture the ground meets the sky. */
        horizon() { const f = new T.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize().multiplyScalar(4000).add(cam.position); f.y = 0; return (-f.project(cam).y * .5 + .5) * h; },
        shot(from, to, fov) { cam.position.set(...from); if (fov) cam.fov = fov; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.lookAt(...to); },
        render(t) { const dt = Math.min(.05, Math.max(0, t - last)); U.t.value = t; CRITTER_TIME.t.value = t; for (const f of all) f(t, dt); last = t; gl.setPixelRatio(px); gl.setSize(w, h, false); gl.render(scene, cam); return { canvas: cv, w, h }; },
      };
    },
  };
};
