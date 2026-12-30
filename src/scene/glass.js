// @ts-nocheck
// Somebody's knocked on the glass, and Georgie's come right up to see who. It's the same one of him that lives on the Home Screen,
// so he's wearing what he's wearing, and he sets off from exactly where he was. The far side of the glass is the screen: there's a
// flat bit of the world just in front of him that he bumps into, breathes on and rubs, and everything he does to it is told to
// whoever's asked (app/pane.ts draws the marks). Distances are his: he's 1.42 tall.
import { T, bench } from './mini.js';

const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3;
/** Up to the middle of his screen, and out to the front of it. */
const FACE = .53, FRONT = .285, FOV = 50, TAN = Math.tan(FOV * PI / 360);

/** A polishing cloth, a good soft one with a stitched edge. It bunches up where he's holding it and trails behind when he moves it. */
function cloth(c, trim) {
  const N = 34, S = .185, el = document.createElement('canvas'); el.width = el.height = 256; const x = el.getContext('2d'), base = new T.Color(c);
  x.fillStyle = `#${base.getHexString(T.SRGBColorSpace)}`; x.fillRect(0, 0, 256, 256);
  // Waffle weave, which is what the good ones are.
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const g = x.createRadialGradient(i * 8 + 4, j * 8 + 4, 0, i * 8 + 4, j * 8 + 4, 5.4); g.addColorStop(0, 'rgba(0,0,0,.17)'); g.addColorStop(.62, 'rgba(0,0,0,.03)'); g.addColorStop(1, 'rgba(255,255,255,.17)'); x.fillStyle = g; x.fillRect(i * 8, j * 8, 8, 8); }
  x.strokeStyle = trim; x.lineWidth = 13; x.strokeRect(6, 6, 244, 244); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 1.8; x.setLineDash([7, 5]); x.strokeRect(9, 9, 238, 238); x.setLineDash([]); x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 2; x.strokeRect(13.5, 13.5, 229, 229);
  const map = new T.CanvasTexture(el); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const g = new T.PlaneGeometry(1, 1, N, N), P = g.attributes.position, at = P.array.slice(), m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: .96, side: T.DoubleSide })); m.frustumCulled = false; P.setUsage(T.DynamicDrawUsage);
  let vx = 0, vy = 0, lx = 0, ly = 0;
  return { m, step(dt, t, X, Y, press) {
    const k = 1 - Math.exp(-dt * 14); vx += ((X - lx) / Math.max(dt, .004) - vx) * k; vy += ((Y - ly) / Math.max(dt, .004) - vy) * k; lx = X; ly = Y;
    const sx = clamp(vx * .07, -.09, .09), sy = clamp(vy * .07, -.09, .09), a = P.array;
    for (let i = 0; i < P.count; i++) {
      const u = at[i * 3], v = at[i * 3 + 1], r = Math.hypot(u, v), w = Math.atan2(v, u), far = r * r * 2.4;
      // Folds run out from where he's got hold of it, and the corners hang.
      const f1 = Math.sin(w * 7 + .8 + Math.sin(w * 2) * .9), f2 = Math.sin(w * 13 + 2.1 - r * 3), fold = Math.sign(f1) * Math.abs(f1) ** .6 * .62 + f2 * .3, bunch = 1 - .3 * Math.exp(-r * r * 30) - .07 * fold * r;
      a[i * 3] = u * S * bunch - sx * far; a[i * 3 + 1] = v * S * bunch - sy * far - .02 * far * (1 - press); a[i * 3 + 2] = -.004 - Math.exp(-r * r * 40) * .022 - (.5 + .5 * fold) * r * (.4 + r) * .021 * (1.5 - press * .6) - (1 - press) * far * .022;
    }
    P.needsUpdate = true; g.computeVertexNormals();
  }, gone() { g.dispose(); map.dispose(); m.material.dispose(); } };
}

/**
 * `from` is where he is on the page now: `{ x, y, tall, yaw }`, his wheel and his height, in page pixels. `tell(what, …)` hears about
 * everything as it happens. `still` is for anybody who'd rather things didn't move: he's just there, and then he isn't.
 */
export function atGlass({ gl, scene, mini, whip, shade, look }, from, tell, { still = false, sleepy = false } = {}) {
  const cam = new T.PerspectiveCamera(FOV, 1, .03, 60), root = mini.root, own = { x: root.scale.x }; let W = 1, H = 1, t = 0, dead = false;
  const size = () => { const w = innerWidth, h = innerHeight, r = Math.min(2, devicePixelRatio || 1) * (w * h > 700_000 ? .8 : 1); if (w === W && h === H) return; W = w; H = h; gl.setSize(Math.round(w * r), Math.round(h * r), false); cam.aspect = w / h; cam.updateProjectionMatrix(); bench.PX.value = h * r / 2; };
  W = innerWidth; H = innerHeight;
  /** How far off something is when you can see this much of the world across the narrow way. */
  const off = (v) => v / (2 * TAN * Math.min(1, W / H)), GLASS = () => off(.44) - .004;
  /** A place on the page, this far in. */
  const world = (x, y, d, o = V()) => o.set((x / W * 2 - 1) * d * TAN * W / H, (1 - y / H * 2) * d * TAN, -d);
  // How far off his front is, and where on the page the middle of his face is.
  const d0 = 1.42 * H / (from.tall * 2 * TAN), s = { d: d0 - FRONT, x: from.x, y: from.y - from.tall * FACE / 1.42, yaw: from.yaw, roll: 0, sway: 0, flat: 0, tall: 0, dip: 0 }, aim = { nod: 0, turn: 0, lean: 0, gx: 0, gy: 0 }, p = mini.pose, gaze = mini.gaze;
  const hatted = look.hat && look.hat !== 'none'; const rag = cloth('#ffd98a', look.trim), hand = { on: false, x: W / 2, y: H * .3, d: 1, press: 0, rag: 0 }; rag.m.visible = false; scene.add(rag.m);
  const to = V(), dir = V(), face = (f) => mini.face(sleepy && f === null ? 'sleepy' : f); let feel = { lean: 0 }, finger = null, blink = 0;
  const MID = () => [W / 2, H * (W < H ? .47 : .54)], NEAR = .44, BACK = () => W < H ? .67 : .74;
  // ---- what he's up to ----
  function* over(sec, f) { for (let q = 0; q < sec; q += last) { f(Math.min(1, q / sec)); yield; } f(1); }
  function* wait(sec) { for (let q = 0; q < sec; q += last) yield; }
  /** Springs to somewhere, and settles. */
  const spring = { d: off(BACK()), x: W / 2, y: MID()[1], vd: 0, vx: 0, vy: 0, on: false };
  const marks = [], knocks = []; let quiet = 0, wiped = 0, leaving = false, last = 1 / 60;
  function* come() {
    const [mx, my] = MID(), d1 = off(NEAR), { d, x, y, yaw } = s;
    face('wide'); yield* over(.13, (k) => { p.squash = -.3 * k; aim.gy = .4; });
    p.squash = 0; tell('leap'); s.tall = .2;
    yield* over(.56, (k) => { const e = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, z = mix(k, e, .35); s.d = Math.exp(mix(Math.log(d), Math.log(d1), z)); s.x = mix(x, mx, ease(k)); s.y = mix(y, my, ease(k)) - Math.sin(k * PI) * H * .1; s.yaw = mix(yaw, 0, out(k)); s.roll = Math.sin(k * PI) * .3 * (x < mx ? -1 : 1); mini.roll = 30; s.tall = .2 * (1 - k); });
    // Bonk.
    mini.roll = 0; s.d = d1; s.roll = 0; s.flat = 1; face('squint'); tell('bonk', mx, my); yield* wait(.16);
    face('wide'); Object.assign(spring, { d: off(BACK()), x: mx, y: my, vd: .9, vx: 0, vy: 26, on: true }); yield* over(.2, (k) => { s.flat = 1 - k; });
    yield* over(.42, (k) => { aim.turn = Math.sin(k * PI * 6) * .34 * (1 - k); }); aim.turn = 0;
  }
  function* hello() { aim.gx = aim.gy = 0; face('happy'); tell('hello'); mini.act('hop'); aim.lean = .12; yield* wait(.55); aim.lean = -.1; yield* wait(.4); aim.lean = 0; face(null); yield* wait(.2); }
  /** Raps on the glass with the end of his antenna. */
  function* rap(at) {
    if (!hand.on) { hand.on = true; hand.d = GLASS() + .42; hand.x = W * .5 - W * .05; hand.y = H * .22; }
    const x = W * (W < H ? .66 : .57), y = s.y - H * (W < H ? .16 : .3); aim.gx = .5; aim.gy = .8; const x0 = hand.x, y0 = hand.y, d = hand.d; yield* over(.2, (k) => { const e = ease(k); hand.x = mix(x0, x, e); hand.y = mix(y0, y, e); hand.d = mix(d, GLASS() + .16, e); });
    let gone = 0; for (const q of at) { yield* wait(Math.max(0, q - gone - .07)); gone = Math.max(gone, q - .07); yield* over(.045, (k) => { hand.d = GLASS() + .16 * (1 - k * k); }); tell('tink', hand.x, hand.y); p.nod = .12; yield* over(.06, (k) => { hand.d = GLASS() + .16 * out(k); }); gone += .105; }
    aim.gx = aim.gy = 0; yield* wait(.12);
  }
  const put = function* () { if (!hand.on) return; const { d, x, y } = hand; yield* over(.24, (k) => { hand.d = mix(d, s.d + FRONT * .5, ease(k)); hand.x = mix(x, s.x - W * .1, ease(k)); hand.y = mix(y, s.y - H * .24, ease(k)); }); hand.on = false; rag.m.visible = false; hand.rag = 0; };
  /** Fetches the cloth out from behind him, breathes on it, and gets to work. */
  function* clean() {
    const list = marks.splice(0); if (!list.length) return; wiped++; const cx = list.reduce((a, m) => a + m.x, 0) / list.length, cy = list.reduce((a, m) => a + m.y, 0) / list.length, see = () => { aim.gx = clamp((cx - s.x) / (W * .3), -1, 1); aim.gy = clamp((s.y - cy) / (H * .2), -1, 1); aim.turn = aim.gx * .3; aim.nod = -aim.gy * .2; };
    // Sees it. Looks closer. Looks at you.
    see(); face(wiped > 2 ? 'cross' : 'wide'); tell('notice', wiped); yield* wait(.38); face(wiped > 2 ? 'cross' : 'squint'); Object.assign(spring, { d: off(.56), x: mix(W / 2, cx, .25), y: mix(MID()[1], cy, .2) }); yield* wait(.5);
    aim.gx = aim.gy = aim.turn = aim.nod = 0; face(wiped > 1 ? 'cross' : null); aim.lean = .1; if (wiped > 1) tell('sigh'); yield* wait(wiped > 1 ? .75 : .45); aim.lean = 0;
    // Round behind him for the cloth.
    if (!hand.on) { hand.on = true; hand.d = s.d + FRONT + .1; hand.x = s.x - W * .1; hand.y = s.y - H * .24; } const a = { ...hand }, back = s.d + FRONT * 2.4;
    yield* over(.22, (k) => { hand.d = mix(a.d, back, ease(k)); hand.x = mix(a.x, s.x + W * .16, ease(k)); hand.y = mix(a.y, s.y - H * .1, k); }); rag.m.visible = true; tell('cloth'); const b = { ...hand };
    see(); face('squint'); yield* over(.3, (k) => { const e = ease(k); hand.rag = out(k); hand.d = mix(b.d, GLASS() + .1, e); hand.x = mix(b.x, cx + W * .16, e); hand.y = mix(b.y, cy - H * .1, e) - Math.sin(k * PI) * H * .08; });
    // Hah.
    aim.nod = -.14; yield* wait(.12); aim.nod = .16; list.forEach((m) => tell('huff', m.x, m.y)); yield* wait(.5); see();
    const R = Math.min(W, H) * .075, pts = list.slice(0, 14); let px = hand.x, py = hand.y;
    for (const [i, m] of pts.entries()) {
      yield* over(.1, (k) => { hand.x = mix(px, m.x + R, k); hand.y = mix(py, m.y, k); hand.d = mix(hand.d, GLASS() + .012, k); hand.press = k; });
      const turns = pts.length > 5 ? 1 : wiped > 2 ? 2 : 3, sec = turns * (wiped > 2 ? .2 : .29); tell('rub', turns, sec / turns);
      yield* over(sec, (k) => { const w = k * TAU * turns, r = R * (1 - .55 * Math.abs(Math.sin(k * PI * 1.5))); hand.x = m.x + Math.cos(w) * r; hand.y = m.y + Math.sin(w) * r * .9; aim.lean = -Math.cos(w) * .07; spring.x = mix(W / 2, m.x, .25) + Math.cos(w) * W * .012; tell('wipe', hand.x, hand.y); }); px = hand.x; py = hand.y; if (i === pts.length - 1) { tell('rub', 1, .2); yield* over(.2, (k) => { hand.x = mix(px, cx - W * .2, ease(k)); hand.y = mix(py, cy + H * .012, k); tell('wipe', hand.x, hand.y); }); }
    }
    hand.press = 0; aim.lean = 0; const c = { ...hand }; yield* over(.22, (k) => { hand.d = mix(c.d, s.d + FRONT * 2, ease(k)); hand.x = mix(c.x, s.x + W * .16, ease(k)); hand.y = mix(c.y, s.y - H * .16, ease(k)); if (k > .7) hand.rag = 1 - (k - .7) / .3; }); rag.m.visible = false;
    tell('clean', cx, cy); face(wiped > 2 ? null : 'happy'); tell('proud', wiped); Object.assign(spring, { d: off(BACK()), x: W / 2, y: MID()[1] }); yield* put(); mini.act(wiped > 2 ? 'nod' : 'hop'); yield* wait(.8); face(null); aim.gx = aim.gy = aim.turn = aim.nod = 0;
    if (wiped > 3) { face('cross'); tell('enough'); yield* wait(.9); leaving = true; }
  }
  function* stay(answer) {
    let idle = 0;
    while (!leaving) {
      if (finger?.down) { idle = 0; quiet = 0; } else { idle += last; quiet += last; }
      if (finger && (finger.down || idle < 1.2)) { aim.gx = clamp((finger.x - s.x) / (W * .26), -1, 1); aim.gy = clamp((s.y - finger.y) / (H * .2), -1, 1); aim.turn = aim.gx * .24; aim.nod = -aim.gy * .16; } else { aim.gx = Math.abs(Math.sin(t * .7)) > .93 ? .5 : 0; aim.gy = aim.turn = aim.nod = 0; }
      // They've stopped. Say it back, then tidy up.
      if (knocks.length > 1 && quiet > .72) { const r = answer(knocks.splice(0)); face(r.tune ? 'stars' : 'happy'); tell('again', r.tune ? 1 : 0); yield* rap(r.at); if (r.tune) { mini.act('spin'); tell('tune'); yield* wait(.7); } if (!marks.length) yield* put(); face(null); idle = 0; continue; }
      if (marks.length && quiet > .95) { knocks.length = 0; yield* clean(); idle = 0; continue; }
      if (idle > 3.6) break; yield;
    }
  }
  function* go() {
    tell('bye'); yield* put(); face('wink'); mini.act('wave'); aim.lean = .1; yield* wait(leaving ? .25 : .75); aim.lean = 0; face(null); spring.on = false; const { d, x, y } = s, home = tell('home') ?? from, y1 = home.y - home.tall * FACE / 1.42, d1 = 1.42 * H / (home.tall * 2 * TAN) - FRONT; s.tall = .1; tell('leap');
    yield* over(.62, (k) => { const e = ease(k); s.d = Math.exp(mix(Math.log(d), Math.log(d1), e)); s.x = mix(x, home.x, e); s.y = mix(y, y1, e) - Math.sin(k * PI) * H * .09; s.yaw = TAU * ease(clamp(k * 1.15)) - .28 * e; mini.roll = -26; s.tall = .1 * (1 - k); });
  }
  let first = true, script = null, ended = false;
  /** All of it, start to finish. `answer` works out what to rap back. */
  const play = function* (answer) {
    if (still) { const [mx, my] = MID(); Object.assign(s, { d: off(BACK()), x: mx, y: my, yaw: 0 }); face('happy'); tell('hello'); yield* wait(1.2); face(null); marks.forEach((m) => tell('clean', m.x, m.y)); marks.length = 0; for (let q = 0; q < 3 && !leaving; q += last) { if (finger) { aim.gx = clamp((finger.x - s.x) / (W * .26), -1, 1); aim.gy = clamp((s.y - finger.y) / (H * .2), -1, 1); } if (marks.length) { yield* wait(.5); marks.forEach((m) => tell('clean', m.x, m.y)); marks.length = 0; q = 0; } yield; } return; }
    yield* come(); if (leaving) return yield* go(); yield* hello(); if (!leaving) yield* rap(answer(knocks.splice(0)).at); if (!leaving) yield* clean(); yield* stay(answer); yield* go();
  };
  return {
    size, cam,
    begin(answer) { W = H = 0; size(); shade.visible = false; mini.act(null); script = play(answer); },
    /** A finger on the glass: where, and whether it's down. A knock leaves a mark, and so does dragging one about. */
    touch(x, y, down) { finger = { x, y, down }; quiet = 0; }, knock(sec) { knocks.push(sec); }, mark(x, y) { if (marks.length < 40) marks.push({ x, y }); },
    /** That's enough, whatever he's in the middle of. He gives you a wink and he's off. */
    leave() { if (leaving || !script) return; leaving = true; marks.length = knocks.length = 0; Object.assign(aim, { nod: 0, turn: 0, lean: 0, gx: 0, gy: 0 }); s.flat = 0; script = still ? [][Symbol.iterator]() : go(); }, get busy() { return !ended; },
    frame(dt, f) {
      if (dead) return false; size(); last = dt; t += dt; feel = f; const k = (n) => 1 - Math.exp(-dt * n);
      if (!ended && script && script.next().done) { ended = true; return false; }
      if (spring.on) { for (const q of ['d', 'x', 'y']) { const w = q === 'd' ? 190 : 120; spring['v' + q] += ((spring[q] - s[q]) * w - spring['v' + q] * (q === 'd' ? 15 : 14)) * dt; s[q] += spring['v' + q] * dt; } s.d = Math.max(off(NEAR), s.d); }
      // He's stood up in there, whichever way they're holding it, and he drifts about a bit: nobody's ever quite still.
      s.sway = mix(s.sway, still ? 0 : clamp(feel.lean, -.6, .6), k(9)); const up = 1 - clamp(Math.log(s.d / off(BACK())) / Math.log((d0 - FRONT) / off(BACK()))), bob = Math.sin(t * 1.9) * .008 * up;
      const roll = s.roll + s.sway * .8, front = s.d, sq = s.flat;
      world(s.x, s.y, front, root.position); root.position.z -= FRONT; root.position.x += (Math.sin(roll) * FACE + s.sway * .05 * up); root.position.y += -Math.cos(roll) * FACE + bob;
      // Seen from straight on wherever he is, the way he was from outside.
      const away = clamp(1 - up); root.rotation.set(Math.atan2(root.position.y + FACE, front) * away * .9, s.yaw + Math.atan2(root.position.x, front) * away * -1 * (Math.cos(s.yaw) > 0 ? 1 : 0), roll, 'ZYX');
      root.scale.set((1 + sq * .07) * (1 - s.tall * .3), (1 + sq * .05) * (1 + s.tall), 1 - sq * .22);
      for (const [q, w] of [['nod', 11], ['turn', 11], ['lean', 10]]) p[q] = mix(p[q], aim[q], k(w)); p.squash = mix(p.squash, 0, script && s.d > off(1) ? 0 : k(12)); gaze.x = mix(gaze.x, aim.gx, k(20)); gaze.y = mix(gaze.y, aim.gy, k(20));
      if (script === null || !spring.on) mini.roll *= .98; else mini.roll = 0;
      mini.step(t); root.updateMatrixWorld(true);
      if (hand.on) {
        world(hand.x, hand.y, hand.d, to); if (rag.m.visible) { rag.m.position.copy(to); rag.m.scale.setScalar(Math.max(.001, hand.rag) * off(.44) / 1.02); rag.m.rotation.z = Math.sin(hand.x * .02) * .2 + .35; rag.step(dt, t, hand.x / W, -hand.y / H, hand.press); to.z -= .125; to.y += .035; }
        // It comes over the top, and whatever's on the end of it hangs down in front of him the right way round to see.
        dir.set(0, -.94, .34).normalize(); const inv = mini.ant.matrixWorld.clone().invert(), p1 = to.clone().applyMatrix4(inv), d1 = dir.transformDirection(inv); whip.reach(p1, d1, .16 + .2 * p1.length() + (hatted ? .24 : 0));
      } else { const w = still ? 0 : clamp((s.x - (this.lx ?? s.x)) * -.03 / Math.max(dt, .008) * .06 + Math.sin(t * 2.3) * .05, -1.2, 1.2); this.w = mix(this.w ?? 0, w, k(10)); whip.bend(this.w, s.flat * .5, 1); } this.lx = s.x;
      gl.render(scene, cam); return true;
    },
    dispose() { if (dead) return; dead = true; script = null; scene.remove(rag.m); rag.gone(); whip.off(); root.position.set(0, 0, 0); root.scale.setScalar(1); mini.roll = 0; Object.assign(p, { lean: 0, nod: 0, turn: 0, squash: 0 }); gaze.x = gaze.y = 0; },
  };
}
