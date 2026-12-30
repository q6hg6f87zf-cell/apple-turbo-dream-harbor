// @ts-nocheck
// Taking the wheel. One finger anywhere is the stick, a second looks round, and he goes where he's pushed: he leans, slides on
// snow, leaves the ground off the top of a hill and leaves tracks behind him. Everything he hits knows about it.
import { bake, col, me, PI, slab, star, T } from './kit.js';
import { D, ground, housed, rim } from './plot.js';
import { UNDER } from './lines.js';
import { HOOP, RAMP } from './toys.js';

const TAU = PI * 2, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }, near = (a, b) => ((b - a + PI) % TAU + TAU) % TAU - PI;
const TOP = 3.3, FAST = 5.4, REACH = 62, STARS = 8;
/** What a knock sounds like, for anything that isn't a plain bonk. */
const KNOCK = { windchime: ['chimes'], xmastree: ['chimes'], snowman: ['poof', 0], guitar: ['twang', 0], barrel: ['bonk', .2], chest: ['bonk', .4], pumpkin: ['bonk', .1], arcade: ['arcade'], radio: ['bonk', .5], flamingo: ['boing', .7], cactus: ['boing', .8], sapling: ['rustle'], sunflowers: ['rustle'], flowers: ['rustle'], mushrooms: ['boing', .4], pinwheel: ['rustle'], disco: ['disco'], globe: ['spinner'], wagonwheel: ['spinner'], hammock: ['rustle'], tent: ['rustle'], rocks: ['stone', .3], stump: ['bonk', .2], firepit: ['crackle', 1.2] };
/** Things low enough, or soft enough, that he goes straight through. */
const THROUGH = ['flowers', 'pond', 'trampoline', 'ramp'];

/** How high a ramp is at a spot, or 0. `p` is anything with where it is, which way it faces and how big. */
export const rampAt = (p, x, z) => { const o = p.o.position, a = p.o.rotation.y, dx = x - o.x, dz = z - o.z, u = (dx * Math.cos(a) - dz * Math.sin(a)) / p.s, v = (dx * Math.sin(a) + dz * Math.cos(a)) / p.s; return Math.abs(u) < RAMP.w / 2 + .02 && Math.abs(v) < RAMP.l / 2 ? RAMP.at(v / RAMP.l + .5) * p.s : 0; };

/** Little bits of whatever: dust, leaves, petals, sparks, drops. All of them together are one draw. */
export function makeBits(scene, U) {
  const N = 220, g = new T.BufferGeometry(), P = new Float32Array(N * 3), V = new Float32Array(N * 4), C = new Float32Array(N * 4), K = new Float32Array(N * 3); V.fill(-99); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('v', new T.BufferAttribute(V, 4)); g.setAttribute('c', new T.BufferAttribute(C, 4)); g.setAttribute('k', new T.BufferAttribute(K, 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, px: U.px, amb: D.amb, lit: D.lit }, vertexShader: 'attribute vec4 v,c;attribute vec3 k;uniform float t,px;varying vec4 q;varying vec3 e;void main(){float a=t-v.w,u=a/k.y;q=c;e=vec3(k.x,u,k.z);if(u<0.||u>1.){gl_Position=vec4(2.);gl_PointSize=0.;return;}float drag=k.x<.5?2.6:1.1;vec3 p=position+v.xyz*(1.-exp(-a*drag))/drag;p.y+=(k.x<.5?.25:k.x<1.5?-.9:k.x<2.5?.1:-3.4)*a*a*.5;if(k.x>.5&&k.x<1.5)p.x+=sin(a*5.+k.z*9.)*.12;vec4 w=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;gl_PointSize=min(180.,c.w*(k.x<.5?.6+1.6*u:1.)*px*projectionMatrix[1][1]/-w.z);}',
    fragmentShader: 'uniform vec3 amb;uniform float lit;varying vec4 q;varying vec3 e;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p),a=0.;vec3 l=min(vec3(1.2),amb*1.3+.12);if(e.x<.5){if(r>1.)discard;a=pow(1.-r,1.4)*.5*(1.-e.y)*smoothstep(0.,.08,e.y);}else if(e.x<1.5){float s=e.z*6.3+e.y*9.,c=cos(s),n=sin(s);p=mat2(c,n,-n,c)*p;p.x*=1.+.8*abs(sin(s*1.7));if(abs(p.x)>.5*(1.-p.y*p.y))discard;a=1.-smoothstep(.75,1.,e.y);}else if(e.x<2.5){float s=pow(max(0.,1.-abs(p.x)),7.)*pow(max(0.,1.-abs(p.y)),1.4)+pow(max(0.,1.-abs(p.y)),7.)*pow(max(0.,1.-abs(p.x)),1.4);a=min(1.,s*1.7+pow(max(0.,1.-r),5.))*(1.-e.y);l=vec3(1.35);}else{if(r>1.)discard;a=(.35+.65*r)*(1.-e.y);}gl_FragColor=vec4(q.rgb*l,a);\n#include <colorspace_fragment>\n}' })); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; scene.add(o);
  let i = 0, till = 0; const c = new T.Color();
  return {
    /** kind: 0 dust, 1 leaf or petal, 2 spark, 3 drop. */
    burst(kind, x, y, z, n, colours, { speed = 1, up = 1, size = .12, life = 1, wide = .1, vx = 0, vz = 0 } = {}) { for (let j = 0; j < n; j++) { const a = rnd(0, TAU), s = Math.sqrt(Math.random()) * speed; P.set([x + Math.cos(a) * wide * Math.random(), y, z + Math.sin(a) * wide * Math.random()], i * 3); V.set([Math.cos(a) * s + vx, rnd(.3, 1) * up, Math.sin(a) * s + vz, U.t.value + j * .002], i * 4); c.set(colours[j % colours.length]); C.set([c.r, c.g, c.b, size * rnd(.6, 1.3)], i * 4); K.set([kind, life * rnd(.7, 1.2), Math.random()], i * 3); i = (i + 1) % N; } for (const k of ['position', 'v', 'c', 'k']) g.attributes[k].needsUpdate = true; till = U.t.value + life * 1.3; o.visible = true; },
    step(t) { if (o.visible && t > till) o.visible = false; }, dispose() { scene.remove(o); g.dispose(); o.material.dispose(); },
  };
}

/** The mark a wheel leaves. It fades, like everything. */
function makeTracks(scene, U) {
  const N = 300, g = new T.BufferGeometry(), P = new Float32Array(N * 6), A = new Float32Array(N * 4).fill(-99), I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('a', new T.BufferAttribute(A, 2)); g.setIndex(I);
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, uniforms: { t: U.t, c: { value: col('#0c1a14') } }, vertexShader: 'attribute vec2 a;uniform float t;varying float k,s;void main(){k=clamp(1.-(t-a.x)/9.,0.,1.)*step(-50.,a.x);s=a.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k,s;uniform vec3 c;void main(){gl_FragColor=vec4(c,k*s*.3);}' })); o.frustumCulled = false; o.renderOrder = 1; scene.add(o);
  let i = 0, was = null; const end = () => { if (!was) return; was = null; i = (i + 1) % N; A.set([-99, 0, -99, 0], i * 4); };
  return {
    end, colour(c) { o.material.uniforms.c.value.set(c); },
    lay(x, z, dx, dz, deep) { if (was && Math.hypot(x - was.x, z - was.z) < .07) return; if (i === N - 1) { /* Round the corner it can't join up, so there's a gap one step long. */ i = 0; } const w = .045; i = (i + 1) % N; for (const [j, e] of [[0, -1], [1, 1]]) { const X = x - dz * w * e, Z = z + dx * w * e; P.set([X, ground(X, Z) + .022, Z], (i * 2 + j) * 3); A.set([U.t.value, deep], (i * 2 + j) * 2); } const n = (i + 1) % N; A.set([-99, 0, -99, 0], n * 4); was = { x, z }; g.attributes.position.needsUpdate = g.attributes.a.needsUpdate = true; },
    dispose() { scene.remove(o); g.dispose(); o.material.dispose(); },
  };
}

/**
 * `w` is the playground: who's in it, what's in it, and how to be heard. Nothing here runs until somebody presses Drive.
 * `on` hears {drive}, {stars}, {race}, {lap}, {air}, and `rolling(speed, surface)` keeps the wheel's sound going.
 */
export function makeDrive(w) {
  const { scene, U, on, props, cast, guests, lines, bits, things, eye, cen, stick: pad } = w;
  const d = { on: false, m: null, sx: 0, sy: 0, vx: 0, vz: 0, vy: 0, y: 0, air: 0, up: false, boost: 0, held: false, flips: 0, speed: 0, turn: 0, grade: 0, squash: 0, slip: 0, tick: 0, said: 0, looked: -9, zoom: 1, tip: 0 };
  let tracks = null, finger = null, looker = null, jump = 0, keys = new Set(), hum = 0, stars = null, race = null, shut = null;
  const show = (x, y, dx, dy) => { if (!pad) return; pad.classList.toggle('on', x !== null); if (x === null) return; pad.style.transform = `translate(${x}px,${y}px)`; pad.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; };

  // ---- stars to go and get ----
  const gold = () => { const g = new T.Group(); g.add(me(slab(star(.17, .078), .05, .022), new T.MeshStandardMaterial({ color: '#ffcf3f', metalness: .5, roughness: .2, emissive: '#ffb01a', emissiveIntensity: .75 }))); return bake(g).children[0]; };
  /** Eight of them, spread out, with something worth driving over or round between each one and the next. */
  function scatter() {
    clear(); const spots = [], ok = (x, z) => Math.hypot(x, z) < rim(Math.atan2(z, x)) * .8 && !housed(x, z, .55) && !w.blocked(x, z, .4) && spots.every(s => Math.hypot(s.x - x, s.z - z) > 1.7) && Math.hypot(d.m.x - x, d.m.z - z) > 1.6;
    for (const p of props) if (spots.length < 5 && ['ramp', 'hoop', 'trampoline', 'hill'].includes(p.k)) { const o = p.o.position, a = p.o.rotation.y, f = p.k === 'ramp' ? 1.55 * p.s : 0, x = o.x + Math.sin(a) * f, z = o.z + Math.cos(a) * f; if (Math.hypot(x, z) < rim(Math.atan2(z, x)) * .86 && !housed(x, z, .4)) spots.push({ x, z, h: p.k === 'hill' ? .55 : p.k === 'hoop' ? HOOP.y * p.s : p.k === 'trampoline' ? 1.9 : 1.15 }); }
    for (let i = 0; i < 900 && spots.length < STARS; i++) { const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * 6.4, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.2 - (i % 5 === 0 ? 2 : 0); if (ok(x, z)) spots.push({ x, z, h: .55 }); }
    const m = gold(), im = new T.InstancedMesh(m.geometry, m.material, spots.length); im.frustumCulled = false; scene.add(im); stars = { im, spots: spots.map((s, i) => ({ ...s, got: 0, i })), got: 0, t0: 0, over: 0 }; on({ stars: { got: 0, of: spots.length, secs: 0 } });
  }
  /** One right up against the camera would be a big yellow blur, so it's small until it isn't. */
  const shy = (x, y, z) => { const c = w.cam.position; return clamp((Math.hypot(c.x - x, c.y - y, c.z - z) - 1.7) / 1.5, 0, 1); };
  const clear = () => { if (!stars) return; scene.remove(stars.im); stars.im.geometry.dispose(); stars.im.material.dispose(); stars.im.dispose(); stars = null; };
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), PO = new T.Vector3(), SC = new T.Vector3();
  function twinkle(t, dt) {
    if (!stars) return; const s = stars, m = d.m; if (s.over && t > s.over) return scatter();
    for (const q of s.spots) { const y = ground(q.x, q.z) + q.h + Math.sin(t * 2 + q.i) * .05; if (!q.got && Math.hypot(m.x - q.x, m.z - q.z) < .56 && Math.abs(d.y + .5 - y) < .78) { q.got = t; if (!s.t0) s.t0 = t; s.got++; on({ hear: 'twinkle', how: s.got + 2 }); bits.burst(2, q.x, y, q.z, 12, ['#ffe07a', '#ffffff', '#ffb52e'], { speed: 1.6, up: 1.4, size: .17, life: .8 }); const all = s.got === s.spots.length; if (all) { s.over = t + 7; w.fire(); on({ hear: 'win' }); w.say('wow'); emote('stars', 2.4); } on({ stars: { got: s.got, of: s.spots.length, secs: Math.round((t - s.t0) * 10) / 10 } }); } const k = q.got ? Math.max(0, 1 - (t - q.got) * 4) * 1.4 : Math.min(1, (t - (s.born ??= t)) * 2 - q.i * .12); E.set(0, t * 1.8 + q.i, 0); s.im.setMatrixAt(q.i, M4.compose(PO.set(q.x, y + (q.got ? (t - q.got) * 2 : 0), q.z), Q.setFromEuler(E), SC.setScalar(Math.max(.0001, k * shy(q.x, y, q.z))))); } s.im.instanceMatrix.needsUpdate = true; void dt;
  }

  // ---- the race track ----
  const beside = (q, x, z) => { let b = null, bd = 1e9; for (const s of q.S) { const e = (s.x - x) ** 2 + (s.z - z) ** 2; if (e < bd) { bd = e; b = s; } } return { d: b.d, off: Math.sqrt(bd) }; };
  function timing(t) {
    const all = lines.traced; if (race && all[race.i] !== race.q) { race = null; on({ race: null }); }
    if (race) { const n = beside(race.q, d.m.x, d.m.z), L = race.q.L; if (n.off < UNDER.track.w + .35) { race.seen = t; let s = n.d - race.d; if (race.q.round) { if (s > L / 2) s -= L; if (s < -L / 2) s += L; } if (Math.abs(s) < 1.2) race.sum += s; race.d = n.d; } else if (t - race.seen > 3.5) { race = null; on({ race: null }); return; }
      const done = race.q.round ? Math.abs(race.sum) > L - .2 && Math.min(n.d, L - n.d) < .5 : Math.abs(race.sum) > L - 1.1 && (race.from ? n.d < .6 : L - n.d < .6); if (done) { const secs = Math.round((t - race.t0) * 100) / 100, { i, q } = race; race = null; on({ lap: { secs, line: i } }); on({ hear: 'ding', how: 3 }); w.say('proud'); emote('stars', 2); bits.burst(1, d.m.x, d.y + .9, d.m.z, 26, ['#ff4f7a', '#ffd23f', '#4ac8ff', '#5cff9a', '#ffffff'], { speed: 2.4, up: 3.2, size: .13, life: 1.7 }); if (q.round) go(i, q, t); } return; }
    if (d.speed > .6) all.forEach((q, i) => { if (race || q.k !== 'track') return; const n = beside(q, d.m.x, d.m.z); if (n.off > UNDER.track.w) return; const s = q.round ? Math.min(n.d, q.L - n.d) < .3 : n.d < .55 || q.L - n.d < .4; if (s) go(i, q, t, n.d); });
  }
  const go = (i, q, t, at = 0) => { race = { i, q, t0: t, sum: 0, d: at, seen: t, from: !q.round && at > q.L / 2 }; on({ race: { line: i, at: Date.now() } }); };

  // ---- hitting things ----
  const knock = (p, v) => { p.wob = Math.min(1.4, (p.wob ?? 0) + v * .32); if (t0 - (p.hitAt ?? -9) > .35) { p.hitAt = t0; const [k, n] = KNOCK[p.k] ?? ['bonk', .3]; on({ hear: k, how: n }); } }; let t0 = 0;
  /** Off whatever it was, with some of the speed left. */
  const bounce = (nx, nz, keep) => { const v = d.vx * nx + d.vz * nz; if (v >= 0) return 0; d.vx -= (1 + keep) * v * nx; d.vz -= (1 + keep) * v * nz; return -v; };
  function meetThings(t) {
    const m = d.m, low = d.y - ground(m.x, m.z) < .5;
    for (const p of props) {
      const o = p.o.position, spec = things[p.k], dx = m.x - o.x, dz = m.z - o.z, q = Math.hypot(dx, dz) || .001, r = spec.r * p.s;
      if (p.b || p.k === 'hill') continue;
      if (p.k === 'trampoline') { if (q < r * .92 && d.vy <= .2 && d.y < ground(m.x, m.z) + spec.h * p.s + .06) { d.vy = 5.7 + Math.min(1.6, d.speed * .2); d.up = true; d.y = Math.max(d.y, ground(m.x, m.z) + spec.h * p.s); d.air = 0; on({ hear: 'trampoline', how: .6 }); const b = p.o.userData.part('bed'); if (b) { b.userData.y ??= b.position.y; p.dip = 1; } if (t - d.said > 3) { d.said = t; w.say('giggle'); } } continue; }
      if (p.k === 'leaves') { if (q < r * .95 && low && d.speed > .8 && !(p.gone > 0)) { p.gone = 1; on({ hear: 'rustle' }); bits.burst(1, o.x, ground(o.x, o.z) + .2, o.z, 60, p.tint ? [p.tint, '#ffffff', p.tint] : ['#e8701e', '#ffc246', '#d8401e', '#f0a52a'], { speed: 2.2, up: 3.6, size: .17, life: 2.2, wide: r * .8, vx: d.vx * .5, vz: d.vz * .5 }); w.say('wow'); } if (q < r) { d.vx *= .985; d.vz *= .985; } continue; }
      if (p.k === 'hoop') { const a = p.o.rotation.y, side = dx * Math.sin(a) + dz * Math.cos(a), was = p.side ?? side; p.side = side; const u = dx * Math.cos(a) - dz * Math.sin(a), y = d.y + .48 - o.y - HOOP.y * p.s; if (Math.sign(side) !== Math.sign(was) && Math.abs(side) < .5 && Math.hypot(u, y) < HOOP.r * p.s) { on({ hear: 'win' }); on({ stunt: 'hoop' }); emote('stars', 2); w.say('wow'); p.wob = 1; bits.burst(2, o.x, o.y + HOOP.y * p.s, o.z, 34, ['#ffe07a', '#ffffff', '#ffb52e'], { speed: 3, up: 2, size: .2, life: 1.1, vx: d.vx * .3, vz: d.vz * .3 }); } continue; }
      if (p.k === 'arch') { if (q < .3 * p.s + .1 && t - (p.hitAt ?? -9) > 2) { p.hitAt = t; on({ hear: 'chimes' }); bits.burst(1, o.x, o.y + 1.8 * p.s, o.z, 26, ['#ff9ac0', '#ffd0e0', '#ffffff'], { speed: .8, up: .3, size: .1, life: 2.4, wide: .6 }); } const a = p.o.rotation.y; for (const s of [-.66, .66]) { const x = o.x + Math.cos(a) * s * p.s, z = o.z - Math.sin(a) * s * p.s, e = Math.hypot(m.x - x, m.z - z) || .001; if (e < .34 && low) { m.x = x + (m.x - x) / e * .34; m.z = z + (m.z - z) / e * .34; if (bounce((m.x - x) / .34, (m.z - z) / .34, .3) > .6) knock(p, .3); } } continue; }
      if (THROUGH.includes(p.k)) { if (q < r * .9 && low) { if (p.k === 'pond') { d.vx *= .97; d.vz *= .97; d.wet = t; } else if (p.k === 'flowers' && d.speed > 1 && t - (p.hitAt ?? -9) > .8) { knock(p, .5); bits.burst(1, m.x, d.y + .4, m.z, 9, ['#ff6a9a', '#ffd23f', '#a88aff', '#ffffff'], { speed: 1, up: 1.6, size: .1, life: 1.4 }); } } continue; }
      if (spec.soft || spec.r === undefined) continue; const need = r * .78 + .26; if (q >= need || d.y > ground(o.x, o.z) + spec.h * p.s * .92) { if (p.k === 'pinwheel' && q < need + .9) p.spun = Math.max(p.spun ?? 0, d.speed * 3); continue; } const nx = dx / q, nz = dz / q; m.x = o.x + nx * need; m.z = o.z + nz * need; const v = bounce(nx, nz, .38); if (v > .7) { knock(p, v); d.squash = Math.min(.14, v * .03); if (v > 3.2) { w.say('oops'); emote('wide', .8); } if (p.k === 'snowman') bits.burst(0, m.x - nx * .3, d.y + .5, m.z - nz * .3, 12, ['#ffffff'], { speed: 1.4, up: 1.4, size: .2, life: .7 }); if (p.k === 'firepit') bits.burst(2, o.x, o.y + .5, o.z, 22, ['#ffb03a', '#ff6a1a', '#ffe07a'], { speed: 1.2, up: 2.6, size: .1, life: 1.2 }); if (p.k === 'pinwheel') p.spun = 14; }
    }
    for (const q of lines.posts) { const dx = m.x - q.x, dz = m.z - q.z, e = Math.hypot(dx, dz) || .001, n = q.r + .24; if (e < n && d.y - ground(m.x, m.z) < .3) { m.x = q.x + dx / e * n; m.z = q.z + dz / e * n; if (bounce(dx / e, dz / e, .3) > .8) on({ hear: 'bonk', how: .6 }); } }
    for (const c of cast.values()) { if (c.busy || c.in) continue; const dx = c.x - m.x, dz = c.z - m.z, e = Math.hypot(dx, dz) || .001, n = .34 + c.o.r; if (e < n + .35 && d.speed > .7) { const s = Math.min(1, (n + .4 - e) * 3); if (!c.fly) { c.x += dx / e * s * .06 * d.speed; c.z += dz / e * s * .06 * d.speed; } if (t - (c.shoo ?? -9) > 1.4) { c.shoo = t; c.party = 1; c.goal = { x: c.x + dx / e * 1.3, z: c.z + dz / e * 1.3, near: .2 }; c.speed = 2.6; on({ hear: 'poof', how: Math.floor(rnd(0, 6)) }); } } }
    for (const q of guests) { if (q === m || q.busy || q.in) continue; bumpMate(q, t); } if (w.host && w.host !== m && w.host.mini && !w.host.in && !w.isAway()) bumpMate(w.host, t);
  }
  /** Two robots, one bit of grass. */
  const bumpMate = (q, t) => { const m = d.m, dx = q.x - m.x, dz = q.z - m.z, e = Math.hypot(dx, dz) || .001; if (e > .62 || d.y - ground(m.x, m.z) > .6) return; q.x += dx / e * (.62 - e); q.z += dz / e * (.62 - e); const v = bounce(-dx / e, -dz / e, .5); if (v > .8 && t - (q.bumped ?? -9) > .8) { q.bumped = t; q.mini.act(v > 2.4 ? 'spin' : 'hop'); q.mini.face('wide'); setTimeout(() => q.mini.face(''), 900); on({ hear: 'bump' }); } };

  /** The good bits. He looks round to see if you saw. */
  const emote = (k, secs) => { if (k === 'stars') d.glance = t0 + 1.5; w.feel(k, secs); };
  /** He's got his back to whoever's driving, so he looks over his shoulder when he's pleased with himself, and when he's been left stood there. */
  const glance = (dt, push) => {
    const m = d.m, p = m.mini.pose, c = w.cam.position; d.idle = push < .05 && d.speed < .25 && !d.up ? d.idle + dt : 0; const back = t0 < d.glance || d.idle > 1.5; let q = 0;
    if (back) { q = near(m.yaw, Math.atan2(c.x - m.x, c.z - m.z)); d.side ||= Math.sign(q) || 1; if (Math.sign(q) !== d.side && Math.abs(q) > 1.7) q += d.side * PI * 2; q = clamp(q, -3.4, 3.4); } else d.side = 0;
    p.turn = mix(p.turn, q, 1 - Math.exp(-dt * (back ? 6 : 9)));
  };
  /** Anybody stood between him and whoever's driving steps to one side, so there's never a back of a head in the way. */
  const makeWay = (dt) => {
    const c = w.cam.position, m = d.m, lx = m.x - c.x, lz = m.z - c.z, l = Math.hypot(lx, lz); if (l < 1) return; const ux = lx / l, uz = lz / l;
    const aside = (q, wide) => { const dx = q.x - c.x, dz = q.z - c.z, on = dx * ux + dz * uz, off = dx * -uz + dz * ux, gap = wide * (1 - .45 * clamp(on / l, 0, 1)); if (on < -.2 || on > l - .75 || Math.abs(off) > gap) return; const go = Math.sign(off || 1) * dt * 3.4 * Math.min(1, .25 + (gap - Math.abs(off)) / .5), x = q.x - uz * go, z = q.z + ux * go; if (Math.hypot(x, z) < rim(Math.atan2(z, x)) * .86 && !housed(x, z, .3)) { q.x = x; q.z = z; } };
    for (const q of guests) if (q !== m && !q.busy && !q.in) aside(q, 1.5); for (const q of cast.values()) if (!q.busy) aside(q, 1.2); if (w.host !== m && w.host?.mini && !w.host.in && !w.isAway()) aside(w.host, 1.5);
  };

  /** Pushed at the side of the house he goes along it instead, and round the corner when he gets there. Straight at it, he bumps. */
  const along2 = (m, x, z) => {
    const h = w.house(m.x, m.z), into = h ? -(x * h.x + z * h.z) : 0; if (into <= 0) return [x, z]; const by = 1 - ease((h.d - .4) / .7), l = Math.hypot(x, z); if (!by) return [x, z];
    const tx = -h.z, tz = h.x, side = x * tx + z * tz, going = d.vx * tx + d.vz * tz, way = Math.abs(going) > .5 ? Math.sign(going) : Math.sign(side); if (Math.abs(side) < l * .25 && Math.abs(going) < .5) return [x, z];
    const nx = mix(x, tx * way * l, by), nz = mix(z, tz * way * l, by); return [nx, nz];
  };

  function drive(dt, t) {
    t0 = t; const m = d.m; let sx = d.sx, sy = d.sy; if (keys.size) { sx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); sy = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0); const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } }
    const push = Math.hypot(sx, sy), a = eye.yaw, [wx, wz] = along2(m, -Math.sin(a) * sy + Math.cos(a) * sx, -Math.cos(a) * sy - Math.sin(a) * sx), floor = ground(m.x, m.z), land = lines.under(m.x, m.z) || w.land(), feel = UNDER[land] ?? w.lay(), wet = d.wet === t || land === 'creek';
    d.boost = clamp(d.boost + (d.held || keys.has('b') ? dt * 3 : -dt * 2.2), 0, 1); const most = mix(TOP, FAST, d.boost) * feel.pace, grip = d.up ? .55 : feel.grip;
    // Which way he's facing comes round towards where he's pushed, quicker when he's slow.
    if (push > .05) { const want = Math.atan2(wx, wz), off = near(m.yaw, want), rate = (d.up ? 2.4 : mix(12, 5.4, clamp(d.speed / TOP, 0, 1))) * (.5 + .5 * push); const s = clamp(off * 7, -rate, rate); d.turn = mix(d.turn, s, 1 - Math.exp(-dt * 12)); m.yaw += d.turn * dt; } else { d.turn = mix(d.turn, 0, 1 - Math.exp(-dt * 9)); m.yaw += d.turn * dt; }
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw); let along = d.vx * fx + d.vz * fz, side = d.vx * fz - d.vz * fx; const aim = push > .05 ? most * push * Math.max(.18, Math.cos(near(m.yaw, Math.atan2(wx, wz)) * .5)) : 0, pull = (aim > along ? 5.2 + d.boost * 4 : push > .05 ? 5 : 3.6) * (d.up ? .25 : 1) * (.55 + .45 * Math.min(1.3, feel.grip)); along += clamp(aim - along, -pull * dt * 1.6, pull * dt * 1.6); side *= Math.exp(-dt * 8.6 * grip); d.slip = Math.abs(side); d.vx = fx * along + fz * side; d.vz = fz * along - fx * side;
    // Hills push back.
    if (!d.up) { const gx = (ground(m.x + .1, m.z) - ground(m.x - .1, m.z)) / .2, gz = (ground(m.x, m.z + .1) - ground(m.x, m.z - .1)) / .2; if (Math.abs(gx) + Math.abs(gz) < 3) { d.vx -= gx * dt * 3.2; d.vz -= gz * dt * 3.2; } d.grade = mix(d.grade, clamp(-(gx * fx + gz * fz), -.6, .6), 1 - Math.exp(-dt * 12)); } else d.grade = mix(d.grade, clamp(-d.vy * .09, -.4, .4), 1 - Math.exp(-dt * 4));
    m.x += d.vx * dt; m.z += d.vz * dt; meetThings(t);
    { const r = Math.hypot(m.x, m.z), an = Math.atan2(m.z, m.x), e = rim(an) * .885; if (r > e) { const b = an + .02, c = an - .02, tx = Math.cos(b) * rim(b) - Math.cos(c) * rim(c), tz = Math.sin(b) * rim(b) - Math.sin(c) * rim(c), l = Math.hypot(tx, tz) || 1; let nx = -tz / l, nz = tx / l; if (nx * m.x + nz * m.z > 0) { nx = -nx; nz = -nz; } m.x *= e / r; m.z *= e / r; const v = bounce(nx, nz, .45); if (v > .9) { on({ hear: 'boing', how: clamp(1 - v / 5, 0, 1) }); d.squash = Math.min(.12, v * .025); } } }
    if (housed(m.x, m.z, .34)) { const { x, z, nx, nz } = w.wall(m.x, m.z, .34); m.x = x; m.z = z; if (bounce(nx, nz, .3) > .9) on({ hear: 'bonk', how: .2 }); }
    // Up and down. If the ground drops away quicker than he falls, he's flying.
    const y = ground(m.x, m.z); if (jump > 0) { jump -= dt; if (!d.up) { d.vy = 3.7; d.up = true; d.air = 0; d.flips = 0; jump = 0; on({ hear: 'hop' }); if (t - d.said > 2.5) { d.said = t; w.say('try'); } } else if (!d.flips && d.air > .12) { d.flips = 1; jump = 0; m.mini.act('flip'); on({ hear: 'whoosh', how: .7 }); } }
    if (d.up) { d.vy -= w.pull() * dt; d.y += d.vy * dt; d.air += dt; if (d.y <= y && d.vy <= 0) { const hard = -d.vy; d.up = false; d.y = y; d.vy = 0; d.squash = clamp(hard * .035, .03, .2); on({ hear: 'land', how: clamp(1 - hard / 6, 0, 1) }); puff(9, hard * .3); if (d.air > 8.6 / w.pull()) { on({ air: Math.round(d.air * 10) / 10 }); emote('stars', 1.4); w.say(d.flips ? 'proud' : 'wow'); } } }
    else { const fall = d.y + d.vy * dt - w.pull() * dt * dt * .5; if (y < fall - .02 && d.vy > .35 || y < d.y - .13) { d.up = true; d.air = 0; d.flips = 0; d.y = Math.max(fall, y); if (d.vy > 1.2 && t - d.said > 2) { d.said = t; w.say('wow'); } } else { const rise = (y - d.y) / Math.max(dt, .008); d.vy = mix(d.vy, clamp(rise, -4, 4.4), .5); d.y = Math.abs(y - d.y) < .12 ? mix(d.y, y, 1 - Math.exp(-dt * 34)) : y; } }
    d.speed = Math.hypot(d.vx, d.vz); m.lift = d.y - y; m.vx = d.vx; m.go = clamp(along / 1.5, -1.5, 3.2); d.squash *= Math.exp(-dt * 9);
    const acc = clamp((along - (d.was ?? along)) / Math.max(dt, .008), -9, 9); d.was = along; d.tip = mix(d.tip, clamp(-acc * .022, -.2, .2), 1 - Math.exp(-dt * 8)); m.tiltX = d.grade * .85 + d.tip; m.bank = clamp(-d.turn * d.speed * .034, -.42, .42); m.mini.pose.squash = -d.squash + Math.sin(t * 24) * .006 * Math.min(1, d.speed);
    // Tracks, dust and the noise of it.
    if (!d.up && d.speed > .5 && !lines.under(m.x, m.z)) tracks.lay(m.x, m.z, fx, fz, clamp(.45 + d.slip * .35 + d.boost * .2, 0, 1)); else tracks.end();
    d.tick += d.speed * dt; const every = land === 'planks' ? .3 : land === 'cobble' ? .2 : wet ? .42 : land === 'bed' ? .5 : land === 'stones' ? .47 : 0; if (every && !d.up && d.tick > every) { d.tick = 0; on({ hear: wet ? 'splash' : land === 'planks' ? 'plank' : land === 'bed' ? 'rustle' : 'pebble', how: wet ? .75 : Math.random() }); if (wet) bits.burst(3, m.x, d.y + .08, m.z, 7, ['#dff4ff', '#a8dcff'], { speed: 1.1, up: 1.9, size: .06, life: .55, vx: d.vx * .4, vz: d.vz * .4 }); if (land === 'bed') bits.burst(1, m.x, d.y + .25, m.z, 4, ['#ff6a9a', '#ffd23f', '#ffffff'], { speed: .8, up: 1.2, size: .08, life: 1.2 }); }
    if (!d.up && (d.slip > 1.5 || (d.boost > .3 && d.speed > 2.5)) && (d.dust = (d.dust ?? 0) + dt) > .035) { d.dust = 0; puff(1, .3); if (d.boost > .5) bits.burst(2, m.x - fx * .2, d.y + .12, m.z - fz * .2, 1, ['#ffe07a', '#8ad8ff', '#ffffff'], { speed: .5, up: .7, size: .12, life: .6 }); }
    if (d.slip > 2.1 && t - (d.skid ?? -9) > .7) { d.skid = t; on({ hear: 'squeal', how: clamp(1 - d.slip / 5, 0, 1) }); }
    if ((hum += dt) > .1) { hum = 0; w.rolling(d.up ? 0 : clamp(d.speed / FAST, 0, 1), wet ? 'creek' : land); }
    makeWay(dt); glance(dt, push); twinkle(t, dt); timing(t);
  }
  const puff = (n, v) => { const c = w.dust(); bits.burst(0, d.m.x, d.y + .05, d.m.z, n, [c], { speed: .5 + v, up: .5, size: .2, life: .75, wide: .16 }); };

  // ---- fingers, and keys for anybody who's got them ----
  const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ShiftLeft: 'b', ShiftRight: 'b' };
  const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '') || e.metaKey || e.ctrlKey || e.altKey;
  function listen() { const off = new AbortController(), sig = { signal: off.signal }; addEventListener('keydown', e => { if (typing(e)) return; if (e.code === 'Space') { if (e.target?.tagName === 'BUTTON') return; e.preventDefault(); if (!e.repeat) api.hop(); return; } const k = KEYS[e.code]; if (k) { e.preventDefault(); keys.add(k); } }, sig); addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) keys.delete(k); }, sig); addEventListener('blur', () => { keys.clear(); api.up(null); }, sig); return () => off.abort(); }
  const api = {
    get on() { return d.on; }, get who() { return d.on ? d.m : null; }, state: d,
    start(m) {
      d.on = true; d.m = m; Object.assign(d, { sx: 0, sy: 0, vx: 0, vz: 0, vy: 0, y: ground(m.x, m.z) + (m.lift ?? 0), up: false, air: 0, boost: 0, held: false, speed: 0, turn: 0, slip: 0, tip: 0, was: 0, looked: -9, zoom: 1, wet: -9, glance: 0, idle: 0, side: 0 }); if ((m.lift ?? 0) > .05) d.up = true;
      m.goal = null; m.free = false; m.lift = 0; m.driven = true; tracks ??= makeTracks(scene, U); tracks.colour(w.mark()); shut ??= listen(); scatter(); on({ drive: true });
    },
    stop() { if (!d.on) return; const m = d.m; d.on = false; m.driven = false; shut?.(); shut = null; keys.clear(); finger = looker = null; show(null); clear(); tracks?.end(); race = null; w.rolling(0, ''); m.lift = 0; m.tiltX = 0; m.bank = 0; m.go = 0; if (m.mini) { m.mini.pose.squash = 0; m.mini.pose.lean = 0; m.yaw += m.mini.pose.turn; m.mini.pose.turn = 0; } d.m = null; on({ drive: false, stars: null, race: null }); },
    step(dt, t) { if (d.on && d.m?.mini) drive(dt, t); },
    hop() { jump = .22; }, boost(yes) { if (yes && !d.held && d.on) { on({ hear: 'whoosh', how: .4 }); if (t0 - d.said > 3) { d.said = t0; w.say('happy'); emote('happy', 1); } } d.held = yes; },
    beep() { if (!d.on) return; w.say('hello'); d.m.mini.act('nod'); for (const c of cast.values()) if (!c.busy && Math.hypot(c.x - d.m.x, c.z - d.m.z) < 3.4) c.party = 1.6; for (const q of guests) if (q !== d.m && !q.busy && Math.hypot(q.x - d.m.x, q.z - d.m.z) < 3.4) q.mini.act('wave'); },
    down(e, box) { const x = e.clientX - box.left, y = e.clientY - box.top; if (!finger) { finger = { id: e.pointerId, x, y }; show(x, y, 0, 0); } else if (!looker) looker = { id: e.pointerId, x, y }; },
    move(e, box) { const x = e.clientX - box.left, y = e.clientY - box.top; if (finger?.id === e.pointerId) { let dx = x - finger.x, dy = y - finger.y; const l = Math.hypot(dx, dy); if (l > REACH) { finger.x += dx * (1 - REACH / l); finger.y += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; } const n = Math.min(1, l / REACH), k = n < .12 ? 0 : ((n - .12) / .88) ** .85 / Math.max(.001, Math.min(l, REACH)); d.sx = dx * k; d.sy = -dy * k; show(finger.x, finger.y, dx, dy); } else if (looker?.id === e.pointerId) { eye.yaw -= (x - looker.x) * .008; d.pitch = clamp((d.pitch ?? 0) + (y - looker.y) * .004, -.24, .6); looker.x = x; looker.y = y; d.looked = t0; } },
    up(e) { if (!e || finger?.id === e.pointerId) { finger = null; d.sx = d.sy = 0; show(null); } if (!e || looker?.id === e.pointerId) looker = null; },
    /** Behind him and a bit above, coming round after him as he turns, and never inside the house. */
    camera(dt, W, H) {
      const m = d.m, tall = W < H ? clamp(H / W * .56, 1, 1.22) : 1, want = (4.5 + d.speed * .34 + (d.up ? .5 : 0)) * tall * d.zoom, k = 1 - Math.exp(-dt * 6);
      eye.dist = mix(eye.dist, want, 1 - Math.exp(-dt * 2.4)); eye.pitch = mix(eye.pitch, .36 + (d.pitch ?? 0), 1 - Math.exp(-dt * 3)); if (t0 - d.looked > 2.5 && !looker) d.pitch = (d.pitch ?? 0) * Math.exp(-dt * .8);
      // Round the house it swings out to the open side of him, so there's never a wall or a roof in between. Holding straight on takes him all the way round.
      const wall = looker || t0 - d.looked < .7 ? null : w.house(m.x, m.z), by = wall ? 1 - ease((wall.d - 1.3) / 1.5) : 0;
      if (by > 0) { const go = d.speed > .5, bx = go ? -Math.sin(m.yaw) : Math.sin(eye.yaw), bz = go ? -Math.cos(m.yaw) : Math.cos(eye.yaw), out = .8 + .6 * Math.max(0, -(bx * wall.x + bz * wall.z)); eye.yaw += near(eye.yaw, Math.atan2(bx + wall.x * out, bz + wall.z * out)) * (1 - Math.exp(-dt * 3.4 * by)); }
      if (d.speed > .5 && !looker && t0 - d.looked > .7) { const off = near(eye.yaw, m.yaw + PI), away = .5 + .5 * Math.cos(off); eye.yaw += off * (1 - by) * Math.min(1, dt * (.25 + 1.5 * away * clamp(d.speed / TOP, 0, 1.4))); }
      cen.x = mix(cen.x, m.x + d.vx * .22, k); cen.z = mix(cen.z, m.z + d.vz * .22, k); cen.y = mix(cen.y, d.y + .62, 1 - Math.exp(-dt * 8)); return { d: eye.dist, fov: 42 + d.boost * 7 };
    },
    /** Something's been moved or drawn, so where the stars are might not be clear any more. */
    again() { if (d.on) scatter(); }, dispose() { api.stop(); tracks?.dispose(); },
  };
  return api;
}

// ---- the big ball ----
/** It's there to be pushed about, and it's back where it was put when somebody opens Decorate. */
export function rollBig(p, dt, t, w) {
  const b = p.b, o = p.o.position, r = .42 * p.s, on = w.on; if (b.reset && t > b.reset) { b.reset = 0; Object.assign(b, { vx: 0, vz: 0, vy: 0 }); o.x = p.home.x; o.z = p.home.z; w.bits.burst(2, o.x, ground(o.x, o.z) + r, o.z, 14, ['#ffffff', '#ffe07a'], { speed: 1.4, up: 1, size: .16, life: .7 }); }
  for (const m of w.who()) { const dx = o.x - m.x, dz = o.z - m.z, e = Math.hypot(dx, dz) || .001, need = r + (m.r2 ?? .27); if (e < need && Math.abs((m.lift ?? 0)) < r * 1.7) { const nx = dx / e, nz = dz / e, mv = m.pace ?? Math.max(.6, (m.go ?? 0) * 1.2), push = (m.vX ?? Math.sin(m.yaw) * mv) * nx + (m.vZ ?? Math.cos(m.yaw) * mv) * nz; o.x = m.x + nx * need; o.z = m.z + nz * need; const v = b.vx * nx + b.vz * nz, go = Math.max(push * 1.35, .5); if (go > v) { b.vx += (go - v) * nx; b.vz += (go - v) * nz; if (go > 1.4 && t - (b.hit ?? -9) > .3) { b.hit = t; b.vy = Math.min(2.6, go * .45); on({ hear: 'ball', how: Math.max(0, .5 - go / 12) }); } } } }
  const sp2 = Math.hypot(b.vx, b.vz); if (sp2 < .02 && !b.y && !b.vy) return; const g = .12; b.vx -= (ground(o.x + g, o.z) - ground(o.x - g, o.z)) / (2 * g) * dt * 5; b.vz -= (ground(o.x, o.z + g) - ground(o.x, o.z - g)) / (2 * g) * dt * 5; const drag = Math.exp(-dt * .75); b.vx *= drag; b.vz *= drag; o.x += b.vx * dt; o.z += b.vz * dt; b.vy -= 8 * dt; b.y += b.vy * dt; if (b.y <= 0) { b.y = 0; if (b.vy < -.8) { on({ hear: 'ball', how: 1 - Math.min(1, -b.vy / 3) }); b.vy *= -.5; } else b.vy = 0; }
  const knock = (nx, nz, keep) => { const v = b.vx * nx + b.vz * nz; if (v < 0) { b.vx -= (1 + keep) * v * nx; b.vz -= (1 + keep) * v * nz; if (v < -.8) on({ hear: 'ball', how: .4 }); } };
  { const q = Math.hypot(o.x, o.z), e = rim(Math.atan2(o.z, o.x)) * .93 - r; if (q > e) { o.x *= e / q; o.z *= e / q; knock(-o.x / e, -o.z / e, .7); } } if (housed(o.x, o.z, r)) { const f = w.wall(o.x, o.z, r); o.x = f.x; o.z = f.z; knock(f.nx, f.nz, .6); }
  for (const q of w.props) { if (q === p) continue; const s = w.things[q.k], a = q.o.position, dx = o.x - a.x, dz = o.z - a.z, e = Math.hypot(dx, dz) || .001; if (q.k === 'hockey') { const y = q.o.rotation.y, u = (dx * Math.cos(y) - dz * Math.sin(y)) / q.s, v = (dx * Math.sin(y) + dz * Math.cos(y)) / q.s; if (Math.abs(u) < .66 && v >= .3) continue; if (Math.abs(u) < .66 && v > -.35 && v < .3) { if (!b.reset && b.vx * Math.sin(y) + b.vz * Math.cos(y) < -.3) { b.reset = t + 2.4; w.fire(); on({ hear: 'win' }); on({ stunt: 'goal' }); w.say('proud'); w.feel('stars', 2.4); q.wob = 1; w.bits.burst(1, a.x, a.y + .8, a.z, 40, ['#ff4f7a', '#ffd23f', '#4ac8ff', '#5cff9a', '#ffffff'], { speed: 2.6, up: 3.4, size: .13, life: 1.8 }); } b.vx *= .86; b.vz *= .86; if (v < -.2) { b.vx += Math.sin(y) * .2; b.vz += Math.cos(y) * .2; } continue; } } if (q.b) { const need = r + .42 * q.s; if (e < need) { const nx = dx / e, nz = dz / e; o.x = a.x + nx * need; o.z = a.z + nz * need; const v = (b.vx - q.b.vx) * nx + (b.vz - q.b.vz) * nz; if (v < 0) { b.vx -= v * nx; b.vz -= v * nz; q.b.vx += v * nx; q.b.vz += v * nz; } } continue; } if (s.soft || q.k === 'flowers' || q.k === 'pond') continue; const need = s.r * q.s * .75 + r; if (e < need) { const nx = dx / e, nz = dz / e; o.x = a.x + nx * need; o.z = a.z + nz * need; knock(nx, nz, .65); q.wob = Math.max(q.wob ?? 0, .25); } }
  o.y = ground(o.x, o.z) + b.y; const body = p.o.userData.body, sp3 = Math.hypot(b.vx, b.vz); if (sp3 > .01) { AX.set(b.vz / sp3, 0, -b.vx / sp3); RQ.setFromAxisAngle(AX, sp3 * dt / r); b.q.premultiply(RQ); } if (body) { /* Its own middle is the middle of it, so it only has to turn. */ p.o.rotation.y = 0; body.quaternion.copy(b.q); }
}
const AX = new T.Vector3(), RQ = new T.Quaternion();
