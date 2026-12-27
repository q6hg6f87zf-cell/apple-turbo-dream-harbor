// @ts-nocheck
// Moon Hop: your own Georgie rolls round a little moon. One tap and he jumps, straight out from wherever he's standing, to land on the next.
import * as T from '../vendor/three.module.min.js';
import { light, makeMini, U } from './mini.js';
import { makeDot } from './fx.js';

const SPEED = 11, FEET = .02, TETHER = 5, PI2 = Math.PI * 2;
const TINTS = ['#ffffff', '#ffd9a0', '#a8d8ff', '#ffb0c8', '#c4b0ff', '#a8ffd8'];
export async function makeHop(canvas, look, { calm = false, onScore, onStar, onLand, onTether, onLeap, onEnd }) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200); scene.background = new T.Color('#090c26'); light(gl, scene, 1.05);
  const mini = await makeMini({ ...look, aura: 'none' }), rider = new T.Group(), lean = new T.Group(); lean.add(mini.root); lean.scale.setScalar(.86); rider.add(lean); scene.add(rider);
  // The sky climbs through colours as he does.
  const sky = { h: { value: 0 }, t: U.t };
  const back = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: sky, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 u;uniform float h,t;float r(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      vec3 pal(float k){k=mod(k,5.);vec3 a=vec3(.05,.07,.24),b=vec3(.02,.20,.24),c=vec3(.23,.06,.30),d=vec3(.30,.09,.10),e=vec3(.06,.10,.36);return k<1.?mix(a,b,k):k<2.?mix(b,c,k-1.):k<3.?mix(c,d,k-2.):k<4.?mix(d,e,k-3.):mix(e,a,k-4.);}
      void main(){float y=u.y;vec3 c=mix(pal(h*.022+.8),pal(h*.022)*.35,smoothstep(0.,1.,y));float w=sin(u.x*4.+h*.05+t*.12)*.09+sin(u.x*9.-t*.2)*.03;float b=smoothstep(.30,.0,abs(y-.62-w))*(.55+.45*sin(u.x*40.+t*.6+sin(u.x*7.)*4.));c+=pal(h*.022+1.6)*b*.55;
      for(int l=0;l<3;l++){float f=float(l);vec2 p=vec2(u.x*(16.+f*10.),u.y*(30.+f*16.)+h*(.25+f*.22));vec2 i=floor(p);float s=step(.90,r(i+f*17.));vec2 o=vec2(r(i+3.),r(i+7.))-.5;float d=length(fract(p)-.5-o*.6);c+=s*smoothstep(.16,.0,d)*(.5+.5*sin(t*1.6+r(i)*30.))*vec3(1.,.95,.85);}
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); back.renderOrder = -10; back.frustumCulled = false; scene.add(back);
  const map = await new T.TextureLoader().loadAsync('/world/moon-a2.jpg'); map.colorSpace = T.SRGBColorSpace;
  const dot = makeDot(), ball = new T.SphereGeometry(1, 56, 40);
  const s5 = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? .11 : .24; s5[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s5.closePath(); const starG = new T.ExtrudeGeometry(s5, { depth: .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }); starG.center();
  const starM = new T.MeshStandardMaterial({ color: '#ffc93a', emissive: '#ff9a1a', emissiveIntensity: .7, metalness: .3, roughness: .3 });
  // the dotted line, the bits that fly off, and the lasso
  const N = 26, aimG = new T.BufferGeometry(), aimP = new Float32Array(N * 3); aimG.setAttribute('position', new T.BufferAttribute(aimP, 3)); const aim = new T.Points(aimG, new T.PointsMaterial({ map: dot, color: '#b8ffdc', size: 1.9, transparent: true, opacity: .95, depthWrite: false })); aim.frustumCulled = false; scene.add(aim);
  const DN = 90, dp = new Float32Array(DN * 3).fill(-999), dc = new Float32Array(DN * 3), dv = Array.from({ length: DN }, () => [0, 0, 0]), dustG = new T.BufferGeometry(); dustG.setAttribute('position', new T.BufferAttribute(dp, 3)); dustG.setAttribute('color', new T.BufferAttribute(dc, 3)); const dust = new T.Points(dustG, new T.PointsMaterial({ map: dot, vertexColors: true, size: 2.2, transparent: true, opacity: .85, depthWrite: false })); dust.frustumCulled = false; scene.add(dust); let di = 0; const tint = new T.Color();
  const puff = (n, x, y, vx, vy, spread, c) => { tint.set(c); for (let i = 0; i < n; i++) { di = (di + 1) % DN; dp.set([x + (Math.random() - .5) * .3, y + (Math.random() - .5) * .3, .3], di * 3); tint.toArray(dc, di * 3); dv[di] = [vx + (Math.random() - .5) * spread, vy + (Math.random() - .5) * spread, .5 + Math.random() * .5]; } };
  const rope = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: '#ffd66e' })); rope.frustumCulled = false; rope.visible = false; scene.add(rope);
  const moons = [], stars = [];
  let state = 'ready', at = 0, a = -Math.PI / 2, dir = 1, x = 0, y = 0, vx = 0, vy = 0, from = null, far = 0, hop = 0, score = 0, got = 0, t = 0, last = 0, raf = 0, dead = false, camY = 0, camX = 0, over = 0, landed = 0, quick = 0, wide = 4, pulled = 0, squash = 0;
  const rnd = (lo, hi) => lo + Math.random() * (hi - lo);
  const moon = (n, px, py) => {
    // Gentle for the first few. After that each kind of trouble turns up one at a time, so it's never a surprise twice.
    const r = n < 3 ? 1.25 : Math.max(.62, rnd(1.18, 1.42) - Math.min(n, 60) * .011), kind = n > 11 && Math.random() < .2 + Math.min(.25, n * .004) ? 'crack' : n > 6 && Math.random() < .3 + Math.min(.25, n * .005) ? 'drift' : n > 18 && Math.random() < .3 ? 'back' : '';
    const m = new T.Mesh(ball, new T.MeshStandardMaterial({ map, color: kind === 'crack' ? '#ff9a7a' : TINTS[Math.floor(n / 6) % TINTS.length], roughness: .9, emissive: kind === 'crack' ? '#7a1400' : '#10143a', emissiveIntensity: .5 })); m.scale.setScalar(r); m.rotation.set(rnd(0, 6), rnd(0, 6), 0);
    const glow = new T.Sprite(new T.SpriteMaterial({ map: dot, color: kind === 'crack' ? '#ff6a3a' : kind === 'drift' ? '#5cc8ff' : '#8f9bff', transparent: true, opacity: .42, blending: T.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(r * 4.1); glow.position.set(px, py, -1.2);
    m.position.set(px, py, 0); scene.add(m, glow);
    const o = { n, r, x: px, y: py, px, kind, m, glow, w: (n < 3 ? 1.7 : Math.min(3.3, 1.85 + n * .032)) * rnd(.92, 1.08), go: rnd(0, 6), sway: kind === 'drift' ? Math.min(wide - r - .3, rnd(.7, 1.3)) : 0, life: kind === 'crack' ? 3.4 : 0, dead: 0 }; moons.push(o); return o;
  };
  const grow = () => { while (moons.length < 7 || moons.at(-1).y < camY + 22) { const b = moons.at(-1), n = b.n + 1, room = Math.max(.2, wide - 2.05), side = n < 2 ? .4 : Math.random() < .5 ? -1 : 1, px = Math.max(-room, Math.min(room, b.px * -.35 + side * rnd(.25, 1) * room)), gap = n < 3 ? 4 : rnd(3.9, 4.7) + Math.min(.7, n * .012), dx = px - b.px, o = moon(n, px, b.y + Math.sqrt(Math.max(9, gap * gap - dx * dx)));
      // Stars sit beside the straight line, so going for one costs a little safety.
      if (n > 1 && Math.random() < .62) { const k = rnd(.4, .6), s = new T.Mesh(starG, starM), off = rnd(.1, .55) * (Math.random() < .5 ? -1 : 1); s.position.set(b.px + dx * k + off, b.y + (o.y - b.y) * k, .1); s.visible = true; scene.add(s); stars.push(s); } } };
  const drop = (o) => { scene.remove(o.m, o.glow); o.m.material.dispose(); o.glow.material.dispose(); };
  const clear = () => { moons.splice(0).forEach(drop); stars.splice(0).forEach(s => scene.remove(s)); };
  const begin = () => { clear(); camY = 0; camX = 0; moon(0, 0, 0); grow(); at = 0; a = -Math.PI * .8; dir = 1; score = got = hop = quick = 0; from = moons[0]; landed = t; over = pulled = 0; rope.visible = false; rider.visible = true; };
  const here = () => moons.find(m => m.n === at);
  const leap = () => { if (state !== 'on') return; const m = here(); vx = Math.cos(a) * SPEED; vy = Math.sin(a) * SPEED; from = m; far = 0; state = 'air'; puff(8, x, y, -vx * .15, -vy * .15, 3, '#d8d0ea'); mini.act('spin'); onLeap?.(); };
  const land = (m) => {
    const ax = x - m.x, ay = y - m.y; a = Math.atan2(ay, ax); const cross = ax * vy - ay * vx; dir = m.kind === 'back' ? -Math.sign(cross || 1) : Math.sign(cross || 1); squash = 1; puff(12, m.x + Math.cos(a) * m.r, m.y + Math.sin(a) * m.r, 0, 0, 5, '#fff0d0');
    const skip = m.n - at; at = m.n; const fast = t - landed < 1.25 && !pulled; quick = fast ? quick + 1 : 0; landed = t; pulled = 0; if (skip > 0) { score += skip; hop++; onScore(score); } state = 'on'; onLand?.({ skip, quick, kind: m.kind });
  };
  const lose = () => { if (got >= TETHER) { got = 0; state = 'pull'; pulled = .001; onTether?.(0, true); return; } state = 'over'; over = 0; setTimeout(() => !dead && onEnd(score), calm ? 250 : 950); };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(1.75, devicePixelRatio || 1); if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { gl.setPixelRatio(d); gl.setSize(w, h, false); } cam.aspect = w / h; cam.updateProjectionMatrix(); const tall = Math.max(13.5, 6.4 / cam.aspect); cam.userData.z = tall / (2 * Math.tan(15 * Math.PI / 180)); const half = Math.min(4.2, tall * cam.aspect / 2); if (Math.abs(half - wide) > .05) { wide = half; if (state === 'ready') begin(); } };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const dt = Math.min(.034, (now - (last || now)) / 1000); last = now; t += dt; U.t.value = t; size();
    for (const m of moons) { m.go += dt; if (m.sway) m.x = Math.max(-wide + m.r + .8, Math.min(wide - m.r - .8, m.px + Math.sin(m.go * 1.05) * m.sway)); m.m.position.set(m.x, m.y, 0); m.glow.position.x = m.x; m.m.rotation.z += dt * .12;
      if (m.kind === 'crack' && state !== 'ready' && m.n === at && (state === 'on') && !m.dead) { m.life -= dt; const k = Math.max(0, m.life / 3.4); m.m.material.emissiveIntensity = .5 + (1 - k) * 2.2 * (.6 + .4 * Math.sin(t * (6 + (1 - k) * 26))); m.m.position.x += (1 - k) * .05 * Math.sin(t * 60); if (m.life <= 0) { m.dead = 1; puff(40, m.x, m.y, 0, 0, 9, '#ff8a5a'); m.m.visible = m.glow.visible = false; vx = 0; vy = -2; from = m; lose(); } } }
    if (state === 'on' || state === 'ready') { const m = here(); a += dir * m.w * dt; x = m.x + Math.cos(a) * (m.r + FEET); y = m.y + Math.sin(a) * (m.r + FEET); }
    else if (state === 'air') { x += vx * dt; y += vy * dt; far += SPEED * dt; if (Math.random() < .7) puff(1, x, y, -vx * .06, -vy * .06, .8, look.glow ?? '#5cff9a');
      for (const m of moons) if (m !== from && !m.dead && Math.hypot(x - m.x, y - m.y) < m.r + .16) { land(m); break; }
      if (state === 'air') { for (const s of stars) if (s.visible && Math.hypot(x - s.position.x, y - s.position.y) < .62) { s.visible = false; puff(10, s.position.x, s.position.y, 0, 0, 5, '#ffd66e'); got = Math.min(TETHER, got + 1); onStar?.(got); onTether?.(got, false); } if (Math.abs(x) > wide + 1.4 || y < camY - 8.5 || far > 11) lose(); } }
    else if (state === 'pull') { const m = moons.filter(o => !o.dead && o.n <= at).at(-1) ?? moons.find(o => !o.dead); pulled += dt; const k = Math.min(1, pulled / .55), e = k * k, tx = m.x, ty = m.y + m.r + FEET; x += (tx - x) * e; y += (ty - y) * e; const q = rope.geometry.attributes.position; q.setXYZ(0, m.x, m.y, .2); q.setXYZ(1, x, y + .4, .2); q.needsUpdate = true; rope.visible = true; if (k >= 1) { rope.visible = false; at = m.n; a = Math.PI / 2; state = 'on'; landed = t; if (m.kind === 'crack') m.life = 3.4; } }
    else { over += dt; vy -= 5 * dt; x += vx * .5 * dt; y += vy * .5 * dt; }
    squash = Math.max(0, squash - dt * 4);
    rider.position.set(x, y, .25); const up = state === 'over' ? a + over * 9 : state === 'air' ? Math.atan2(vy, vx) : state === 'pull' ? Math.PI / 2 : a; rider.rotation.z = up - Math.PI / 2; lean.rotation.y = dir > 0 ? -1.15 : 1.15; lean.scale.set(.86 + squash * .1, .86 - squash * .16, .86); mini.roll = state === 'on' || state === 'ready' ? 9 : 2; mini.step(t);
    const show = state === 'on' || state === 'ready', long = hop < 6 ? 5.2 : hop < 16 ? 3 : 1.7; for (let i = 0; i < N; i++) { const k = show ? .95 + (i + (t * 3 % 1)) * .3 : 999; const on = show && k < long; aimP.set(on ? [x + Math.cos(a) * k, y + Math.sin(a) * k, .15] : [0, -999, 0], i * 3); } aimG.attributes.position.needsUpdate = true;
    for (const s of stars) { s.rotation.y = Math.sin(t * 2.4 + s.position.y) * .8; }
    for (let i = 0; i < DN; i++) { const d = dv[i]; if (d[2] <= 0) { dp[i * 3 + 1] = -999; continue; } d[2] -= dt; dp[i * 3] += d[0] * dt; dp[i * 3 + 1] += d[1] * dt; d[0] *= .97; d[1] *= .97; } dustG.attributes.position.needsUpdate = dustG.attributes.color.needsUpdate = true;
    const m = here() ?? moons[0], aimY = (state === 'air' ? Math.max(m.y, y - .5) : m.y) + 3.1; camY += (aimY - camY) * (1 - Math.exp(-dt * 3.4)); camX += ((state === 'air' ? x : m.x) * .12 - camX) * (1 - Math.exp(-dt * 3)); if (state !== 'ready') { grow(); while (moons[0].y < camY - 13 && moons[0].n < at - 1) drop(moons.shift()); while (stars[0]?.position.y < camY - 13) scene.remove(stars.shift()); }
    sky.h.value = camY; cam.position.set(camX, camY + .4, cam.userData.z ?? 26); cam.lookAt(camX, camY + .2, 0); gl.render(scene, cam);
  };
  const off = new AbortController(), sig = { signal: off.signal };
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); leap(); }, sig);
  addEventListener('keydown', e => { if ([' ', 'ArrowUp', 'Enter', 'w'].includes(e.key) && (state === 'on' || state === 'air')) { e.preventDefault(); if (!e.repeat) leap(); } }, sig);
  begin(); raf = requestAnimationFrame(frame);
  return {
    start() { begin(); state = 'on'; landed = t; onScore(0); onTether?.(0, false); }, leap,
    get state() { return state; },
    /** Where a tap right now would land him, for testing. */
    peek() { const m = here(); if (!m || state !== 'on') return { state, at, next: -1, score }; const [cx, cy] = [Math.cos(a), Math.sin(a)]; let best = null; for (const o of moons) { if (o === m || o.dead) continue; const px = o.x - x, py = o.y - y, k = px * cx + py * cy; if (k <= 0 || k > 10) continue; const off = Math.abs(px * cy - py * cx); if (off < o.r * .8 && (!best || k < best.k)) best = { n: o.n, k }; } return { state, at, next: best?.n ?? -1, score }; },
    dispose() { dead = true; cancelAnimationFrame(raf); off.abort(); clear(); mini.dispose(); scene.environment?.dispose(); [ball, starG, aimG, dustG, back.geometry, rope.geometry].forEach(g => g.dispose()); map.dispose(); dot.dispose?.(); gl.dispose(); gl.forceContextLoss(); },
  };
}
