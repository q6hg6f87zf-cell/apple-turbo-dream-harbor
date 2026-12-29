// @ts-nocheck
// Moon Hop: your own Georgie rolls round one little world after another. One tap and he jumps, straight out from wherever he's standing, to
// land on the next. They get smaller, faster and stranger, and once you're going the dark starts coming up behind you.
import * as T from '../vendor/three.module.min.js';
import { any, clamp, ease, fuse, GLSL, glows, mix, paint, raw, rnd, starShape, steady, TAU, trail } from './arcade-kit.js';
import { light, makeMini, U } from './mini.js';
import { warm } from './warm.js';

const SPEED = 12, FEET = .02, TETHER = 5, PI = Math.PI;
/** What the little worlds are made of: two colours for the ground, one for the low places, the light that comes off them, what grows, and how. */
const LANDS = {
  moon: { a: '#d9d6e4', b: '#8f8ca8', c: '#5a5876', air: '#9ab0ff', kind: 0 }, moss: { a: '#7fce7a', b: '#3f8f5e', c: '#1c5a5e', air: '#8affc8', kind: 1, grow: 'pine' }, frost: { a: '#f2faff', b: '#a8d6f4', c: '#4a90c8', air: '#8adcff', kind: 1, grow: 'ice' },
  dune: { a: '#ffcf8a', b: '#e08a4a', c: '#9a4a34', air: '#ffb46a', kind: 2 }, candy: { a: '#ffd4ea', b: '#ff7ab8', c: '#c84a9a', air: '#ff9ad8', kind: 2 }, deep: { a: '#a98aff', b: '#5a3ac8', c: '#2a1a70', air: '#b48aff', kind: 1, grow: 'gem' }, gold: { a: '#fff0b4', b: '#f0b23a', c: '#a86a1c', air: '#ffd86a', kind: 0 },
  crack: { a: '#5a2a2a', b: '#2e1418', c: '#ff5a1a', air: '#ff6a3a', kind: 3 }, thorn: { a: '#5e4a78', b: '#3a2a56', c: '#241a3c', air: '#ff4a7a', kind: 1 },
};
const TURN = ['moon', 'moss', 'frost', 'dune', 'candy', 'deep', 'gold'];
const SKIES = [['#050a24', '#12204e', '#5a4ab0', '#3affb4'], ['#031420', '#0c3a4a', '#2a9a90', '#a8ff9a'], ['#060a2a', '#14408a', '#6ab4ff', '#8affea'], ['#170818', '#5a2430', '#ff8a5a', '#ffd06a'], ['#14061e', '#54205e', '#ff7ac0', '#a8b4ff'], ['#08041e', '#2a1668', '#a06aff', '#5ae4ff'], ['#14100a', '#5a3c18', '#ffc45a', '#ff9ad0']].map(l => l.map(raw));

/** Gas, northern lights and three depths of stars, straight onto the screen. */
const backdrop = (S) => new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: S, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: GLSL + `varying vec2 u;uniform float t,h,asp;uniform vec3 hi,lo,rim,au;
float dots(vec2 p,float cut,float s){vec2 i=floor(p);float r=h1(i+s);if(r<cut)return 0.;vec2 o=vec2(h1(i+3.),h1(i+7.))*.6+.2;float m=(r-cut)/(1.-cut),d=length(fract(p)-o);return smoothstep(.05+.10*m*m,0.,d)*(.4+.9*m)*(.65+.35*sin(t*(1.+r*2.)+r*70.));}
void main(){vec2 p=vec2((u.x-.5)*asp,u.y);float y=u.y+.06*sin(u.x*3.+h*.05);vec3 c=mix(lo,hi,smoothstep(-.1,.95,y));
vec2 q=vec2(p.x*1.7+h*.004,p.y*1.5+h*.022);float w=f2(q*1.5+vec2(t*.008,0.));float g=f2(q*2.1+w*1.7+vec2(0.,t*.01)),g2=f2(q*4.7-w*2.+5.);float cloud=smoothstep(.40,.86,g+.16*g2);c+=rim*cloud*.36+au*smoothstep(.50,.94,g2*.6+w*.55)*cloud*.34;c*=.86+.30*smoothstep(.2,.7,w);
float az=p.x*3.1;for(int i=0;i<2;i++){float f=float(i);float base=.34+f*.26+.07*sin(az+f*2.+h*.03)+.04*n2(vec2(az*2.4,t*.13+f*4.));float k=y-base;float a=smoothstep(0.,.025,k)*exp(-k*(5.5-f));float ray=.35+.9*pow(n2(vec2(az*15.+t*.22+f*9.,k*1.4+f*3.)),1.6);c+=mix(au,rim,clamp(k*3.,0.,1.))*a*ray*smoothstep(.2,.7,n2(vec2(az*.9+t*.03,f*5.+h*.01)))*.50;}
float s=dots(p*11.+vec2(0.,h*.10),.90,1.)+dots(p*19.+vec2(0.,h*.24),.90,2.)*.7+dots(p*34.+vec2(3.,h*.5),.90,3.)*.45;c+=vec3(.95,.96,1.)*s;
float vg=length((u-.5)*vec2(.9,1.));c*=1.08-.62*vg*vg;gl_FragColor=vec4(c,1.);}` }));
/** The same sky by itself, for behind Star Trail. It's soft, so it's drawn small and costs next to nothing. */
export function makeSky(canvas, { calm = false } = {}) {
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' }), scene = new T.Scene(), cam = new T.PerspectiveCamera(), C = SKIES.map(l => l), S = { t: { value: 3 }, h: { value: 0 }, asp: { value: .5 }, hi: { value: C[5][0].clone() }, lo: { value: C[5][1].clone() }, rim: { value: C[5][2].clone() }, au: { value: C[5][3].clone() } }, m = backdrop(S), keep = steady(gl, canvas, 1); m.frustumCulled = false; scene.add(m); let raf = 0, last = 0, to = 5, dead = false, n = 0;
  const draw = (now) => { if (dead) return; raf = requestAnimationFrame(draw); if (document.hidden || n++ % 2) return; const dt = last ? Math.min(.1, (now - last) / 1000) : .03; last = now; const r = keep.size(); if (!r) return; S.asp.value = r.w / r.h; if (!calm) S.t.value += dt; S.h.value += (to * 9 - S.h.value) * (1 - Math.exp(-dt * .8)); ['hi', 'lo', 'rim', 'au'].forEach((q, c) => S[q].value.lerp(C[to % C.length][c], 1 - Math.exp(-dt * 1.2))); gl.render(scene, cam); };
  raf = requestAnimationFrame(draw); return { /** Which sky to drift towards. */ turn(i) { to = 5 + i; }, dispose() { dead = true; cancelAnimationFrame(raf); m.geometry.dispose(); m.material.dispose(); gl.dispose(); gl.forceContextLoss(); } };
}

export async function makeHop(canvas, look, { calm = false, onScore, onStar, onLand, onTether, onLeap, onNight, onEnd }) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 200), px = { value: 300 }, keep = steady(gl, canvas, 1.75); light(gl, scene, 1.05);
  const mini = await makeMini({ ...look, aura: 'none' }), rider = new T.Group(), lean = new T.Group(); lean.add(mini.root); lean.scale.setScalar(.86); rider.add(lean); scene.add(rider);

  // ---- the sky climbs through colours as he does ----
  const S = { t: U.t, h: { value: 0 }, asp: { value: .5 }, night: { value: -99 }, hi: { value: SKIES[0][0].clone() }, lo: { value: SKIES[0][1].clone() }, rim: { value: SKIES[0][2].clone() }, au: { value: SKIES[0][3].clone() } };
  const back = backdrop(S); back.renderOrder = -10; back.frustumCulled = false; scene.add(back);
  // The dark. It comes up from underneath like smoke, and it isn't in a hurry till you are.
  const dark = new T.Mesh(new T.PlaneGeometry(40, 26, 1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { t: U.t, rim: S.rim, k: { value: 0 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GLSL + 'varying vec2 p;uniform float t,k;uniform vec3 rim;void main(){float d=13.-p.y;float e=d-1.1*f2(vec2(p.x*.55+t*.12,t*.35+p.y*.3))-.7*n2(vec2(p.x*1.6-t*.3,t*.6));float a=smoothstep(-.1,1.5,e);float ed=exp(-abs(e-.35)*2.8);vec3 c=vec3(.012,.004,.03)+vec3(1.,.16,.42)*ed*.75*(.7+.5*n2(vec2(p.x*3.+t,t*1.6)))+rim*.05*n2(p*.9+t*.2);gl_FragColor=vec4(c,max(a*.97,ed*.5)*k);}' })); dark.renderOrder = 8; dark.frustumCulled = false; scene.add(dark);

  // ---- the little worlds ----
  const ball = new T.SphereGeometry(1, 64, 44), sun = new T.Vector3(-.55, .62, .56).normalize();
  const VERT = 'varying vec3 n,o,w;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);w=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const FRAG = GLSL + `varying vec3 n,o,w;uniform vec3 a,b,c,air,sun;uniform float kind,seed,hot,t;
float n3(vec3 p){return (n2(p.xy+seed)+n2(p.yz+seed*1.3+4.)+n2(p.zx-seed+9.))/3.;}float f3(vec3 p){return n3(p)*.55+n3(p*2.1+3.)*.28+n3(p*4.4+7.)*.17;}
float hgt(vec3 p){float h=f3(p*2.6);if(kind<.5){for(int i=0;i<7;i++){float f=float(i)+seed;vec3 k=normalize(vec3(sin(f*12.9),cos(f*7.3),sin(f*4.1+2.)));float r=.13+.17*h1(vec2(f,2.)),d=length(p-k)/r;h+=smoothstep(1.5,1.,d)*smoothstep(.62,1.,d)*.075-smoothstep(1.05,.2,d)*.13;}}else if(kind>1.5&&kind<2.5){h=.5+.24*sin((p.y+.14*f3(p*2.))*15.+seed)+.24*(h-.5);}return h;}
void main(){vec3 p=normalize(o),N=normalize(n);float h=hgt(p);vec3 T1=normalize(cross(p,vec3(.3,1.,.2))),T2=cross(p,T1);float e=.022;float hx=hgt(normalize(p+T1*e))-h,hy=hgt(normalize(p+T2*e))-h;N=normalize(N-(T1*hx+T2*hy)*(kind>2.5?9.:7.5));
vec3 col=h<.42?mix(c,b,smoothstep(.26,.42,h)):mix(b,a,smoothstep(.42,.66,h));float l=dot(N,sun),lit=smoothstep(-.18,.95,l);float f=pow(1.-max(0.,normalize(w).z),2.4);
vec3 k=col*(.10+1.06*lit)+col*air*.16*(1.-lit);if(kind>.5&&kind<1.5){float wet=smoothstep(.42,.38,h);vec3 H=normalize(sun+vec3(0.,0.,1.));k+=vec3(1.)*pow(max(0.,dot(normalize(w),H)),60.)*wet*.8;}
if(kind>2.5){float v=abs(n3(p*5.2)-.5);float cr=smoothstep(.05+.05*hot,.0,v)+smoothstep(.10,.0,abs(n3(p*2.4+2.)-.5))*.5;k+=c*cr*(1.1+hot*2.2)*(.75+.35*sin(t*(5.+hot*20.)));}
k+=air*f*(.35+.95*smoothstep(-.5,.7,dot(normalize(w),sun)));gl_FragColor=vec4(k,1.);}`;
  const airM = new T.PlaneGeometry(2, 2), AIR = { v: 'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', f: 'varying vec2 u;uniform vec3 air,sun;uniform float s,hot;void main(){float d=length(u)*s;if(d<.90)discard;float g=exp(-(d-1.)*5.2)*smoothstep(s,s*.55,d);float side=.45+.75*max(0.,dot(normalize(u),normalize(sun.xy)));gl_FragColor=vec4(air*g*side*(.62+hot*.7),1.);}' };
  const coat = paint(null, { roughness: .6 }), cone = (r, h, y, n = 8) => new T.ConeGeometry(r, h, n).translate(0, y, 0), prism = (h, r, c, x, z, a, lit) => [[new T.CylinderGeometry(r * .9, r, h, 6).toNonIndexed(), c, x, h / 2 - .03, z, [0, 0, a], 1, lit], [new T.ConeGeometry(r * .9, r * 2, 6).toNonIndexed(), c, x - Math.sin(a) * (h / 2 + r), h / 2 - .03 + Math.cos(a) * (h / 2 + r), z, [0, 0, a], 1, lit]];
  const plants = { pine: fuse([[new T.CylinderGeometry(.02, .03, .14, 6), '#5a3a28', 0, .05, 0], ...[0, 1, 2].flatMap(i => [[cone(.15 - i * .036, .2, .2 + i * .11), '#1f7a56'], [cone(.10 - i * .026, .11, .255 + i * .11), '#eaf6ff']])]), ice: fuse([...prism(.26, .045, '#c8f2ff', 0, 0, .04, .3), ...prism(.16, .034, '#8ad8ff', .06, .02, -.42, .3), ...prism(.13, .03, '#a8e8ff', -.055, .02, .46, .3)]), gem: fuse([...prism(.24, .045, '#c89aff', 0, 0, -.05, .55), ...prism(.15, .034, '#7ae0ff', .06, .02, -.5, .55), ...prism(.12, .03, '#ff9ae0', -.055, .02, .5, .55)]), thorn: fuse([[new T.ConeGeometry(.085, .42, 7).translate(0, .19, 0), '#d8062e', 0, 0, 0, [0, 0, 0], 1, .4], [new T.ConeGeometry(.055, .24, 7).translate(0, .1, 0), '#f0244e', .08, 0, .05, [0, 0, -.4], 1, .4], [new T.ConeGeometry(.055, .24, 7).translate(0, .1, 0), '#f0244e', -.08, 0, .05, [0, 0, .4], 1, .4]]) };
  const hoop = (() => { const g = new T.RingGeometry(1.42, 1.95, 72, 1); return g; })(), ringM = (c) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: raw(c) } }, vertexShader: 'varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float r;uniform vec3 c;void main(){float k=(r-1.42)/.53;float b=.55+.45*sin(k*34.)*sin(k*13.+1.);gl_FragColor=vec4(c*(.7+.5*b),(.25+.6*b)*smoothstep(0.,.08,k)*smoothstep(1.,.85,k));}' });
  const starG = fuse([[starShape(.24, .125, .06), '#ff9c14', 0, 0, 0, [0, 0, 0], 1, .32]]);

  // ---- the line, the bits that fly off, and the lasso ----
  const shine = glows(190, px); scene.add(shine.o); const bits = Array.from({ length: 90 }, () => ({ l: 0 })); let bi = 0;
  const puff = (n, x, y, vx, vy, spread, c, size = .3) => { for (let i = 0; i < n; i++) Object.assign(bits[bi = (bi + 1) % bits.length], { x: x + rnd(-.15, .15), y: y + rnd(-.15, .15), vx: vx + rnd(-.5, .5) * spread, vy: vy + rnd(-.5, .5) * spread, l: rnd(.4, 1), c, size: size * rnd(.5, 1.3) }); };
  const tail = trail(34, .19, look.glow ?? '#5cff9a', { gain: 1.25 }); scene.add(tail.o); const waves = Array.from({ length: 4 }, () => { const m = new T.Mesh(new T.RingGeometry(.9, 1, 64), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); m.visible = false; m.renderOrder = 4; scene.add(m); return { m, k: 1 }; }); let wi = 0; const wave = (x, y, r, c) => { const w = waves[wi = (wi + 1) % 4]; w.k = 0; w.r = r; w.m.position.set(x, y, .1); w.m.material.color.set(c); w.m.visible = true; };
  const rope = trail(18, .07, '#ffd66e', { gain: 1.6 }); rope.o.visible = false; scene.add(rope.o);
  const moons = [], stars = [];
  let state = 'ready', at = 0, a = -PI / 2, dir = 1, x = 0, y = 0, vx = 0, vy = 0, from = null, far = 0, hop = 0, score = 0, got = 0, t = 0, last = 0, raf = 0, dead = false, camY = 0, camX = 0, over = 0, landed = 0, quick = 0, wide = 4, pulled = 0, squash = 0, night = -99, told = false, shake = 0, zoom = 1;
  const angle = (d) => ((d + PI) % TAU + TAU) % TAU - PI;
  const moon = (n, mx, my) => {
    // Gentle for the first three. After that each kind of trouble turns up one at a time, so it's never a surprise twice.
    const hard = Math.min(1, n / 45), r = n < 3 ? 1.2 : Math.max(.5, rnd(1.06, 1.32) - Math.min(n, 48) * .0145), roll = Math.random();
    const kind = n < 5 ? '' : n > 14 && roll < .16 + hard * .14 ? 'thorn' : n > 8 && roll < .36 + hard * .20 ? 'crack' : n > 5 && roll < .60 + hard * .22 ? 'drift' : n > 12 && roll < .80 + hard * .12 ? 'back' : '';
    const L = LANDS[kind === 'crack' ? 'crack' : kind === 'thorn' ? 'thorn' : TURN[Math.floor(n / 7 + (n % 7 > 4 && n % 2 ? 1 : 0)) % TURN.length]], g = new T.Group(), hot = { value: 0 }, air = { value: raw(L.air) }, own = [];
    const body = new T.Mesh(ball, new T.ShaderMaterial({ uniforms: { a: { value: raw(L.a) }, b: { value: raw(L.b) }, c: { value: raw(L.c) }, air, sun: { value: sun }, kind: { value: L.kind }, seed: { value: rnd(0, 60) }, hot, t: U.t }, vertexShader: VERT, fragmentShader: FRAG })); body.rotation.set(rnd(0, 6), rnd(0, 6), 0); g.add(body); own.push(body.material);
    const s = 2.1, sky = new T.Mesh(airM, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { air, sun: { value: sun }, s: { value: s }, hot }, vertexShader: AIR.v, fragmentShader: AIR.f })); sky.scale.setScalar(s); sky.position.z = -.4; g.add(sky); own.push(sky.material);
    const spin = new T.Group(); g.add(spin); let thorns = null;
    if (kind === 'thorn') { // A quarter of it's brambles. Don't come down there.
      const mid = rnd(0, TAU), half = mix(.48, .72, hard); thorns = { mid, half, turn: rnd(.35, .7) * (Math.random() < .5 ? -1 : 1) }; const k = Math.round(half * 2 / .24); for (let i = 0; i <= k; i++) { const q = mid - half + i / k * half * 2, m = new T.Mesh(plants.thorn, coat); m.position.set(Math.cos(q) * .985, Math.sin(q) * .985, rnd(-.05, .1)); m.rotation.z = q - PI / 2; m.scale.setScalar(rnd(.8, 1.1) / Math.max(.75, r)); spin.add(m); } }
    else if (L.grow) for (let i = 0, k = Math.round(r * 5); i < k; i++) { const q = rnd(0, TAU), m = new T.Mesh(plants[L.grow], coat), z = rnd(-.75, -.12); const c = Math.sqrt(1 - z * z); m.position.set(Math.cos(q) * c * .99, Math.sin(q) * c * .99, z); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), m.position.clone().normalize()); m.scale.setScalar(rnd(.75, 1.25) / Math.max(.8, r)); spin.add(m); }
    if (!kind && n > 2 && n % 6 === 4) { const m = new T.Mesh(hoop, ringM(L.air)); m.rotation.set(-1.22, rnd(-.35, .35), 0); g.add(m); own.push(m.material); }
    g.position.set(mx, my, 0); g.scale.setScalar(r); scene.add(g);
    const o = { n, r, x: mx, y: my, px: mx, kind, g, body, spin, hot, own, thorns, air: L.air, w: (n < 3 ? 1.95 : Math.min(4.3, 2.15 + n * .046)) * rnd(.92, 1.1), go: rnd(0, 6), sway: kind === 'drift' ? Math.min(wide - r - .3, rnd(.8, 1.5)) : 0, pace: 1.15 + hard * .8, life: kind === 'crack' ? mix(2.7, 1.7, hard) : 0, dead: 0 }; o.full = o.life; moons.push(o); return o;
  };
  const grow = () => { while (moons.length < 7 || moons.at(-1).y < camY + 22) { const b = moons.at(-1), n = b.n + 1, room = Math.max(.2, wide - 1.95), side = n < 2 ? .4 : Math.random() < .5 ? -1 : 1, mx = clamp(b.px * -.35 + side * rnd(.25, 1) * room, -room, room), gap = n < 3 ? 4 : rnd(3.8, 4.7) + Math.min(.9, n * .018), dx = mx - b.px, o = moon(n, mx, b.y + Math.sqrt(Math.max(9, gap * gap - dx * dx)));
      // Stars sit beside the straight line, so going for one costs a little safety.
      if (n > 1 && Math.random() < .56) { const k = rnd(.4, .6), s = new T.Mesh(starG, coat), f = rnd(.15, .62) * (Math.random() < .5 ? -1 : 1); s.position.set(b.px + dx * k + f, b.y + (o.y - b.y) * k, .1); scene.add(s); stars.push(s); } } };
  const drop = (o) => { scene.remove(o.g); o.own.forEach(m => m.dispose()); }, clear = () => { moons.splice(0).forEach(drop); stars.splice(0).forEach(s => scene.remove(s)); };
  const begin = () => { clear(); camY = 0; camX = 0; moon(0, 0, 0); grow(); at = 0; a = -PI * .8; dir = 1; score = got = hop = quick = 0; from = moons[0]; landed = t; over = pulled = shake = 0; night = -99; told = false; rope.o.visible = false; rider.visible = true; dark.material.uniforms.k.value = 0; for (const b of bits) b.l = 0; };
  const here = () => moons.find(m => m.n === at);
  const leap = () => { if (state !== 'on') return; const m = here(); vx = Math.cos(a) * SPEED; vy = Math.sin(a) * SPEED; from = m; far = 0; state = 'air'; tail.reset(x, y, .1); puff(8, x, y, -vx * .15, -vy * .15, 3, m.air); mini.act('spin'); onLeap?.(); };
  const lose = () => { if (got >= TETHER) { got = 0; state = 'pull'; pulled = .001; rope.reset(x, y, .2); onTether?.(0, true); return; } state = 'over'; over = 0; shake = 1; setTimeout(() => !dead && onEnd(score), calm ? 250 : 1050); };
  const pricked = (m, q) => m.thorns && Math.abs(angle(q - m.thorns.mid - m.spin.rotation.z)) < m.thorns.half * .94;
  const land = (m) => {
    const ax = x - m.x, ay = y - m.y; a = Math.atan2(ay, ax); if (pricked(m, a)) { puff(30, x, y, 0, 0, 8, '#ff4a7a'); vx *= -.5; vy = 4; from = m; return lose(); }
    const cross = ax * vy - ay * vx; dir = m.kind === 'back' ? -Math.sign(cross || 1) : Math.sign(cross || 1); squash = 1; x = m.x + Math.cos(a) * m.r; y = m.y + Math.sin(a) * m.r; puff(14, x, y, 0, 0, 5, m.air); wave(m.x, m.y, m.r, m.air);
    const skip = m.n - at; at = m.n; const fast = t - landed < 1.15 && !pulled; quick = fast ? quick + 1 : 0; landed = t; pulled = 0; if (skip > 0) { score += skip; hop++; onScore(score); } state = 'on'; onLand?.({ skip, quick, kind: m.kind });
  };
  const size = () => { const r = keep.size(); if (!r) return false; if (r.fresh) { px.value = canvas.height / 2; cam.aspect = r.w / r.h; cam.updateProjectionMatrix(); S.asp.value = cam.aspect; const tall = Math.max(13.5, 6.4 / cam.aspect); cam.userData.z = tall / (2 * Math.tan(15 * PI / 180)); const half = Math.min(4.2, tall * cam.aspect / 2); if (Math.abs(half - wide) > .05) { wide = half; if (state === 'ready') begin(); } } return true; };
  const step = (dt) => {
    for (const m of moons) {
      m.go += dt; if (m.sway) m.x = clamp(m.px + Math.sin(m.go * m.pace) * m.sway, -wide + m.r + .7, wide - m.r - .7); m.g.position.x = m.x; m.body.rotation.y += dt * .16; if (m.thorns) m.spin.rotation.z += m.thorns.turn * dt * (1 + Math.min(1, m.n / 50));
      if (m.kind === 'crack' && m.n === at && state === 'on' && !m.dead) { m.life -= dt; const k = 1 - Math.max(0, m.life / m.full); m.hot.value = k; m.g.position.x += k * .05 * Math.sin(t * 60); if (Math.random() < k * .5) puff(1, m.x + rnd(-1, 1) * m.r, m.y + rnd(-1, 1) * m.r, 0, 1.5, 2, '#ff7a3a'); if (m.life <= 0) { m.dead = 1; puff(46, m.x, m.y, 0, 0, 10, '#ff7a3a', .45); wave(m.x, m.y, m.r, '#ff7a3a'); m.g.visible = false; shake = .8; vx = 0; vy = -2; from = m; lose(); } }
    }
    if (state === 'on' || state === 'ready') { const m = here(); a += dir * m.w * dt; x = m.x + Math.cos(a) * (m.r + FEET); y = m.y + Math.sin(a) * (m.r + FEET); if (state === 'on' && pricked(m, a)) { puff(26, x, y, 0, 0, 7, '#ff4a7a'); vx = Math.cos(a) * 5; vy = Math.sin(a) * 5; from = m; lose(); } }
    else if (state === 'air') {
      x += vx * dt; y += vy * dt; far += SPEED * dt; if (Math.random() < .5) puff(1, x, y, -vx * .06, -vy * .06, .8, look.glow ?? '#5cff9a', .2);
      for (const m of moons) if (m !== from && !m.dead && Math.hypot(x - m.x, y - m.y) < m.r + .15) { land(m); break; }
      if (state === 'air') { for (const s of stars) if (s.visible && Math.hypot(x - s.position.x, y - s.position.y) < .62) { s.visible = false; puff(12, s.position.x, s.position.y, 0, 0, 5, '#ffd66e'); got = Math.min(TETHER, got + 1); onStar?.(got); onTether?.(got, false); } if (Math.abs(x) > wide + 1.4 || y < camY - 8.5 || far > 11.5) lose(); }
    } else if (state === 'pull') { const m = moons.filter(o => !o.dead && !o.thorns && o.n <= at).at(-1) ?? moons.find(o => !o.dead && !o.thorns) ?? moons.find(o => !o.dead); pulled += dt; const k = Math.min(1, pulled / .55), e = k * k, tx = m.x, ty = m.y + m.r + FEET; x += (tx - x) * e; y += (ty - y) * e; rope.o.visible = true; for (let i = 0; i < 18; i++) { const u = 1 - i / 17; rope.add(mix(m.x, x, u) + Math.sin(u * PI * 2 + t * 30) * .12 * (1 - k), mix(m.y, y + .4, u), .2); } if (k >= 1) { rope.o.visible = false; at = m.n; a = PI / 2; state = 'on'; landed = t; wave(m.x, m.y, m.r, '#ffd66e'); if (m.kind === 'crack') m.life = m.full; night = Math.min(night, m.y - 7.5); } }
    else { over += dt; vy -= 5 * dt; x += vx * .5 * dt; y += vy * .5 * dt; }
    // The dark. It starts once you've found your feet, and it always stays just behind somebody quick.
    if (state === 'on' || state === 'air') { if (hop >= 8) { if (night < -50) night = camY - 12; if (!told && hop >= 9) { told = true; onNight?.(); } night = Math.max(night + dt * (.62 + Math.min(1.35, hop * .021)), camY - 11.5); if (y < night - .35) { puff(26, x, y, 0, 3, 5, '#ff4a7a'); vx = 0; vy = 1; got = 0; from = here(); lose(); } } }
    squash = Math.max(0, squash - dt * 4); tail.add(x, y, .1); for (const b of bits) { if (b.l <= 0) continue; b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= .965; b.vy *= .965; }
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); if (document.hidden) { last = 0; return; } const ms = last ? now - last : 16; last = now; keep.tick(ms); if (!size()) return; const dt = Math.min(.05, ms / 1000); t += dt; U.t.value = t; const parts = dt > .02 ? 2 : 1; for (let i = 0; i < parts; i++) step(dt / parts); show(dt); gl.render(scene, cam);
  };
  function show(dt) {
    rider.position.set(x, y, .25); const up = state === 'over' ? a + over * 9 : state === 'air' ? Math.atan2(vy, vx) : state === 'pull' ? PI / 2 : a; rider.rotation.z = up - PI / 2; lean.rotation.y = dir > 0 ? -1.15 : 1.15; const st = state === 'air' ? Math.min(1, far * .5) : 0; lean.scale.set(.86 + squash * .14 - st * .05, .86 - squash * .2 + st * .1, .86); mini.roll = state === 'on' || state === 'ready' ? 11 : 2; mini.step(t);
    let n = 0; const aim = state === 'on' || state === 'ready', long = hop < 4 ? 4.4 : hop < 10 ? 2.7 : hop < 24 ? 1.6 : .9; if (aim) for (let i = 0; i < 18; i++) { const k = .95 + (i + (t * 3.4 % 1)) * .28; if (k > long) break; shine.put(n++, x + Math.cos(a) * k, y + Math.sin(a) * k, .15, .30 * (1 - k / long * .5), '#b8ffdc', .95 * (1 - ease(clamp(k / long)))); }
    if (rider.visible) shine.put(n++, x, y, -.1, 1.9, look.glow ?? '#5cff9a', .18); for (const s of stars) if (s.visible) { s.rotation.y = Math.sin(t * 2.4 + s.position.y) * .8; s.rotation.z = Math.sin(t * 1.3 + s.position.x) * .12; shine.put(n++, s.position.x, s.position.y, 0, 1.6, '#ffb43a', .42 + .1 * Math.sin(t * 4 + s.position.y)); } for (const b of bits) if (b.l > 0) shine.put(n++, b.x, b.y, .3, b.size * 2.2, b.c, Math.min(1, b.l * 2)); shine.draw(n);
    tail.k.value = state === 'air' ? 1 : tail.k.value * Math.exp(-dt * 7); tail.o.visible = tail.k.value > .02; tail.draw(); if (rope.o.visible) rope.draw(); for (const w of waves) { if (w.k >= 1) { w.m.visible = false; continue; } w.k = Math.min(1, w.k + dt * 2.2); w.m.scale.setScalar(w.r * (1 + ease(w.k) * 1.15)); w.m.material.opacity = (1 - w.k) ** 2 * .75; }
    const m = here() ?? moons[0], ty = (state === 'air' ? Math.max(m.y, y - .5) : m.y) + 3.1; camY += (ty - camY) * (1 - Math.exp(-dt * 3.4)); camX += ((state === 'air' ? x : m.x) * .14 - camX) * (1 - Math.exp(-dt * 3)); if (state !== 'ready') { grow(); while (moons[0].y < camY - 13 && moons[0].n < at - 1) drop(moons.shift()); while (stars[0]?.position.y < camY - 13) scene.remove(stars.shift()); }
    const z = Math.max(0, camY) / 26, i = Math.floor(z) % SKIES.length, j = (i + 1) % SKIES.length, k = ease(clamp((z % 1 - .6) / .4)); ['hi', 'lo', 'rim', 'au'].forEach((q, c) => S[q].value.copy(SKIES[i][c]).lerp(SKIES[j][c], k)); S.h.value = camY;
    const dk = dark.material.uniforms.k; dk.value = mix(dk.value, night > -50 ? 1 : 0, 1 - Math.exp(-dt * 1.4)); dark.visible = dk.value > .01; dark.position.set(camX, night - 13, 1);
    shake = Math.max(0, shake - dt * 1.8); zoom = mix(zoom, state === 'over' ? .86 : 1, 1 - Math.exp(-dt * 2.5)); const q = shake * shake * .5; cam.position.set(camX + rnd(-1, 1) * q, camY + .4 + rnd(-1, 1) * q, (cam.userData.z ?? 26) * zoom); cam.lookAt(camX, camY + .2, 0);
  }
  const off = new AbortController(), sig = { signal: off.signal };
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); leap(); }, sig); canvas.addEventListener('webglcontextlost', e => e.preventDefault(), sig);
  addEventListener('keydown', e => { if ([' ', 'ArrowUp', 'Enter', 'w'].includes(e.key) && (state === 'on' || state === 'air')) { e.preventDefault(); if (!e.repeat) leap(); } }, sig);
  size(); begin(); night = -8; show(.016); dark.visible = rope.o.visible = true; dark.material.uniforms.k.value = 1; { const extra = new T.Group(); Object.values(plants).forEach(g => extra.add(new T.Mesh(g, coat))); extra.add(new T.Mesh(hoop, ringM('#ffffff'))); waves[0].m.visible = true; scene.add(extra); await warm(gl, scene, cam, { stop: () => dead }); scene.remove(extra); } begin(); raf = requestAnimationFrame(frame);
  return {
    start() { begin(); state = 'on'; landed = t; onScore(0); onTether?.(0, false); }, leap,
    get state() { return state; }, get quality() { return { k: keep.k, calls: gl.info.render.calls, tris: gl.info.render.triangles }; },
    /** For the picture on the arcade's button: him out of the way. */
    art() { rider.traverse(o => { o.visible = false; }); hop = 99; },
    /** For testing: the dark, this far behind him. */
    dusk(d) { hop = Math.max(hop, 9); night = y - d; dark.material.uniforms.k.value = 1; },
    /** Where a tap right now would land him, for testing. */
    peek() { const m = here(); if (!m || state !== 'on') return { state, at, next: -1, score }; const [cx, cy] = [Math.cos(a), Math.sin(a)]; let best = null; for (const o of moons) { if (o === m || o.dead) continue; const qx = o.x - x, qy = o.y - y, k = qx * cx + qy * cy; if (k <= 0 || k > 10.5) continue; const f = Math.abs(qx * cy - qy * cx); if (f < o.r * .8 && (!best || k < best.k)) { const e = Math.sqrt(o.r * o.r - f * f), hx = x + cx * (k - e) - o.x, hy = y + cy * (k - e) - o.y; best = { n: o.n, k, bad: pricked(o, Math.atan2(hy, hx)) }; } } return { state, at, next: best && !best.bad ? best.n : -1, score, night: y - night }; },
    dispose() { dead = true; cancelAnimationFrame(raf); off.abort(); clear(); mini.dispose(); scene.environment?.dispose(); scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); [o.material].flat().forEach(m => m?.dispose?.()); }); [ball, airM, hoop, starG, ...Object.values(plants)].forEach(g => g.dispose()); gl.dispose(); gl.forceContextLoss(); },
  };
}
void any;
