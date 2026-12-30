// @ts-nocheck
// Georgie on the Home Screen. Only what he looks like from one frame to the next: a small clear canvas with him stood on its
// bottom edge. Where the canvas is, and what he's up to, is app/roaming.ts.
import { bench, light, makeMini, T, U } from './mini.js';
import { ready } from './warm.js';
import { makeWhip } from './whip.js';

/** How much taller the picture is than he is, so there's room for his antenna, a hat and a jump. */
export const ROOM = 3.5 / 1.42;
const VIEW = 3.5, FOOT = .16;

export async function makeRoamer(canvas, look) {
  const gl = bench.renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(18, 1, .1, 40); light(gl, scene, 1.06);
  const far = VIEW / 2 / Math.tan(9 * Math.PI / 180), mid = VIEW * (.5 - FOOT); cam.position.set(0, mid + .95, far); cam.lookAt(0, mid, 0); cam.updateMatrixWorld();
  const shade = new T.Mesh(new T.CircleGeometry(.4, 36), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(.01,.0,.05,d*d*k);}' }));
  shade.rotation.x = -Math.PI / 2; shade.scale.set(1, 2.6, 1); scene.add(shade);
  let mini = await makeMini(look), dead = false, queue = 0, t = 0, dust = null, show = null, asked = 0, wears = look; const drop = () => { asked++; if (show) { show.stop(); show = null; } }; scene.add(mini.root); let whip = makeWhip(mini);
  const v = new T.Vector3(), lost = { on: false }; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost.on = true; });
  const foot = .5 - v.set(0, 0, 0).project(cam).y / 2; // From the top, 0 to 1.
  return {
    /** Where the ground is, down from the top of the picture. */
    foot, lost,
    async wear(next) { const q = ++queue, m = await makeMini(next); if (dead || q !== queue) return m.dispose(); drop(); wears = next; scene.remove(mini.root); whip.dispose(); mini.dispose(); mini = m; whip = makeWhip(m); scene.add(m.root); if (dust !== null) mini.dust(dust, true); },
    /** One of his habits, right where he's stood. True once it's all ready and he's begun, false if something else came up first. */
    async habit(q) { drop(); whip.off(); const n = asked, { perform } = await import('./habits.js'), p = await perform(q.id, { mini, look: wears, skill: q.k, pal: q.pal, px: bench.PX }); if (dead || n !== asked) { p.stop(); return false; } show = p; p.set.visible = false; scene.add(p.set); await ready(gl, scene, cam, p.all, 900); if (show !== p) return false; p.set.visible = true; p.on = true; return true; },
    get habited() { return Boolean(show); }, drop,
    /** Up to the glass, and he fills the screen. This one canvas does both, so it has to be the size of the screen while he's there. */
    async near(from, tell, opts) { drop(); const m = mini, { atGlass } = await import('./glass.js'); if (dead || m !== mini) return null; const g = atGlass({ gl, scene, mini, whip, shade, look: wears }, from, tell, opts), end = g.dispose; g.dispose = () => { if (dead) return; end.call(g); shade.visible = true; canvas.width = 0; }; return g; },
    act: (k) => mini.act(k), face: (k) => mini.face(k), dust(k, now) { dust = k; mini.dust(k, now); },
    /** Where he's hanging from in the picture, when he is: the top of the bend in his antenna. 0 to 1 each way. */
    hook() { v.copy(whip.peak); mini.ant.localToWorld(v).project(cam); return [.5 + v.x / 2, .5 - v.y / 2]; },
    /** How long his antenna is at its usual length, and how high up him it starts, for somebody this tall on the page. */
    build: (tall) => [.16 * 1.32 * tall / 1.42, .56 * 1.32 * tall / 1.42],
    /** Where the tip of his antenna is in the picture, 0 to 1 each way. */
    tip() { mini.tip.getWorldPosition(v).project(cam); return [.5 + v.x / 2, .5 - v.y / 2]; },
    /** `s` is how he's holding himself. See `Pose` in app/roaming.ts. */
    draw(dt, s, px) {
      if (dead || lost.on) return; if (canvas.width !== px || canvas.height !== px) gl.setSize(px, px, false); t += dt; U.t.value = t; bench.PX.value = px / 2;
      const r = mini.root, p = mini.pose; r.rotation.set(0, s.yaw, s.tilt, 'ZYX'); r.position.y = -.27 * s.sit; r.scale.set(1 - s.stretch * .45, 1 + s.stretch, 1 - s.stretch * .45);
      if (show?.on) { const o = show.off; if (show.step(dt)) show = null; else { r.position.set(o.x, o.y, o.z); r.rotation.set(o.tilt, o.yaw, o.roll, 'YXZ'); r.scale.setScalar(1); mini.wheel.position.set(0, .112, 0); shade.position.set(o.x, 0, o.z); shade.material.uniforms.k.value = .62 * Math.max(0, 1 - o.y * 2); shade.visible = o.y < .5; mini.step(t); gl.render(scene, cam); return; } }
      r.position.x = r.position.z = 0; shade.position.set(0, 0, 0); p.lean = s.lean; p.nod = s.nod; p.turn = s.turn; p.squash = s.squash; mini.roll = s.roll; mini.wheel.position.z = .15 * s.sit; mini.wheel.position.y = .112 + .015 * s.sit; mini.wheel.rotation.z = 0;
      mini.gaze.x = s.gaze[0]; mini.gaze.y = s.gaze[1];
      // His antenna, which bends the way you see it bend whichever way he's facing.
      const face = s.yaw + s.turn, cx = Math.cos(face), cz = Math.sin(face); if (s.hook) whip.hook(s.hook * cx, s.hook * cz, s.long); else whip.bend(s.whip * cx, s.whip * cz, s.long);
      shade.material.uniforms.k.value = s.shade * .62; shade.visible = s.shade > .01; mini.step(t); gl.render(scene, cam);
    },
    dispose() { if (dead) return; drop(); dead = true; whip.dispose(); mini.dispose(); scene.environment?.dispose(); shade.geometry.dispose(); shade.material.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
