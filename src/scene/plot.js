// @ts-nocheck
// The ground everybody's Georgie plays on: a small floating island, the place it floats over, the border round its rim, the sky and the weather.
import { bake, brass, cap, co, col, cy, G, GL, halo, iron, M, me, PI, R, seed, slab, sp, star, T, to, tube, W } from './kit.js';

import { HIGH, NIGHTS } from './gaze.js';
import { HX, HZ, LOT } from './house-size.js';

export const RADIUS = 6.44;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let k = 0; k < o; k++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; };
/** The island's outline: how far out the edge is in each direction. */
const round = (a) => RADIUS * (1 + .045 * Math.sin(a * 3 + .6) + .028 * Math.sin(a * 5 + 2.1) + .014 * Math.sin(a * 11));
/** Whether there's a house, and how far its porch comes out. With one, the island grows a piece at the back for it to stand on. */
let lot = null;
/** Room to get all the way round the back of it. */
const WIDE = HX + 1.75, DEEP = HZ + 2.15 - LOT.z, p8 = (x) => { x *= x; x *= x; return x * x; };
const spur = (a) => { const s = Math.cos(a), c = -Math.sin(a); return (1 + .012 * Math.sin(a * 23)) * (p8(s / WIDE) + p8(c > 0 ? c / DEEP : c / 3)) ** -.125; };
export const rim = (a) => { const r = round(a); if (!lot) return r; const q = spur(a); if (q < r * .6) return r; const x = r / q; return x > 1 ? r * (1 + (1 / x) ** 12) ** (1 / 12) : q * (1 + x ** 12) ** (1 / 12); };
/** How high the floor is under somebody: the room, the porch, or the ramp down off it. Null on the grass. */
export const deckAt = (x, z) => { if (!lot) return null; const u = Math.abs(x - LOT.x), v = z - LOT.z; if (u < HX && Math.abs(v) < HZ) return LOT.y; const e = HZ + lot.deep; if (v >= HZ && v < e && u < HX + .25) return LOT.y - .015; if (v >= e && v < e + .6 && u < .55) return LOT.y * (1 - (v - e) / .6); return null; };
/** 0 where the ground has to be level for the house, 1 well away from it. */
const level = (x, z) => { if (!lot) return 1; const u = Math.max(0, Math.abs(x - LOT.x) - HX - .2), v = z - LOT.z, w = Math.max(0, v > 0 ? v - HZ - lot.deep - .7 : -v - HZ - .2); return ss(0, 1.1, Math.hypot(u, w)); };
/** Whether a spot's inside the house, or up against it from the outside. */
export const housed = (x, z, r = 0) => Boolean(lot) && Math.abs(x - LOT.x) < HX + r && Math.abs(z - LOT.z) < HZ + r;
export const setLot = (l) => { lot = l; bend = null; };
export const lotNow = () => lot;
/** The rim measured in steps the same length, so a fence keeps its posts evenly spaced out round the spur. */
let bend = null;
const along = (a) => { if (!lot) return a; const T2 = Math.PI * 2, N = 720; if (!bend) { bend = [0]; let px = rim(0), pz = 0; for (let i = 1; i <= N; i++) { const b = i / N * T2, q = rim(b), x = Math.cos(b) * q, z = Math.sin(b) * q; bend.push(bend[i - 1] + Math.hypot(x - px, z - pz)); px = x; pz = z; } } const t = ((a / T2) % 1 + 1) % 1, want = t * bend[N], turn = Math.floor(a / T2) * T2; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (bend[m] <= want) lo = m; else hi = m; } return turn + (lo + (want - bend[lo]) / ((bend[hi] - bend[lo]) || 1)) / N * T2; };
/** Which way is out, at that point along the fence. On a circle it's just the angle. */
const out = (a) => { if (!lot) return a; const p = at(a - .01), q = at(a + .01); return Math.atan2(-(q[0] - p[0]), q[2] - p[2]); };
/** How high the ground is. Flat enough to build on, with a bit of roll towards the edge. */
let hills = .16, craters = null;
export const ground = (x, z) => { const on = deckAt(x, z); return on ?? earth(x, z) + (over ? over(x, z) : 0); };
/** The same without whatever's been laid on it: paths, bridges and ramps. */
export const soil = (x, z) => deckAt(x, z) ?? earth(x, z);
/** Hills somebody's put up, as [x, z, how wide, how high], and how much higher the ground is because of them. Two that meet make a ridge. */
let mounds = [], over = null;
const swell = (x, z, e) => { let q = 0; for (const [a, b, r, h] of mounds) { const d = Math.hypot(x - a, z - b) / r; if (d < 1) q += (h * (1 - ss(.12, 1, d))) ** 3; } return q ? Math.cbrt(q) * level(x, z) * (1 - ss(.86, .99, e)) : 0; };
const earth = (x, z) => flat(x, z) + (mounds.length ? swell(x, z, Math.hypot(x, z) / rim(Math.atan2(z, x))) : 0);
/** How it was before anybody touched it. */
const flat = (x, z) => { const d = Math.hypot(x, z), e = d / rim(Math.atan2(z, x)); const k = level(x, z); let y = (fbm(x * .42 + 3, z * .42) - .5) * hills * 2 * ss(.12, .75, e) * k - ss(.9, 1.02, e) * .22; if (craters && k > .5) for (const [a, b, r] of craters) { const q = Math.hypot(x - a, z - b) / r; if (q < 1.5) y += r * .22 * (q < 1 ? (q * q - 1) * .9 + .22 : .22 * (1 - ss(1, 1.5, q))); } return y; };

const LAND = {
  peaks: { low: '#0f3458', a: '#2f6a58', b: '#1f4a4c', rock: ['#4a4f74', '#2c3056'], tuft: ['#4aa078', '#2a6a5c', 1100], glow: '#7ac8ff', snow: .25 },
  pines: { low: '#b1c4e3', a: '#a3b4d8', b: '#6f86b8', rock: ['#5a6a9a', '#30386a'], tuft: ['#b4c4e4', '#5c78a8', 260], glow: '#8ad0ff', snow: 1 },
  lake: { low: '#112b54', a: '#2f7a62', b: '#1c4c52', rock: ['#4a5a80', '#28345c'], tuft: ['#56b088', '#2a6e64', 1100], glow: '#6ae0ff' },
  village: { low: '#aebee0', a: '#a8b6d8', b: '#7488ba', rock: ['#6a78a8', '#383f72'], tuft: ['#b4c4e4', '#6280b4', 220], glow: '#ffc46a', snow: 1 },
  desert: { low: '#d45f38', a: '#b86c40', b: '#8c4028', rock: ['#a8482e', '#5a1f2c'], tuft: ['#a8a050', '#6a7038', 240], glow: '#ff9a5a', stone: '#8a3a30' },
  beach: { low: '#d0b69a', a: '#c4a478', b: '#a27a50', rock: ['#b88a68', '#5a4460'], tuft: ['#6ab87a', '#3a8a5c', 260], glow: '#5ae8e0', stone: '#fff0e0' },
  farm: { low: '#3c6327', a: '#5a9a3e', b: '#3a6e30', rock: ['#7a5236', '#3e2a2c'], tuft: ['#8ac850', '#4a8a38', 1300], glow: '#ffd86a' },
  city: { low: '#3b1033', a: '#5a4468', b: '#3a2c50', rock: ['#6a4a5a', '#2c2044'], tuft: ['#6a9a6a', '#3e6a58', 200], glow: '#ff6ac8', deck: 'brick' },
  harbour: { low: '#102f5b', a: '#4a8a5a', b: '#2a5a50', rock: ['#5a5a78', '#2a2c4c'], tuft: ['#7ac080', '#3a7a60', 1000], glow: '#ffe08a' },
  falls: { low: '#0e7ab6', a: '#3a8460', b: '#24584e', rock: ['#7c5c6e', '#3c2c4c'], tuft: ['#60b880', '#2e7860', 1200], glow: '#8ae8ff' },
  moon: { low: '#89818b', a: '#8a879c', b: '#605d76', rock: ['#8a86a0', '#46425e'], tuft: ['#9a96b0', '#6a667e', 0], glow: '#a8b4ff', stone: '#8a869e', crater: true },
  station: { low: '#2d355b', a: '#5a6488', b: '#3c456a', rock: ['#7a84a8', '#343c60'], tuft: ['#8a94b8', '#5a648a', 0], glow: '#5ae0ff', deck: 'plate' },
};
/** No air up there: the sky stays black and the stars stay out, whatever time it is. */
const AIRLESS = ['moon', 'station'];
/** What the hour does to the sky, the far country and the weather. One set, shared by all of them, filled in by `daylight()`. */
const V3 = (x, y, z) => ({ value: new T.Vector3(x, y, z) }), C3 = () => ({ value: new T.Color('#fff') });
export const D = { day: { value: 0 }, top: C3(), mid: C3(), low: C3(), gl: C3(), sd: V3(0, 1, 0), md: V3(.62, .46, -.72), su: { value: 0 }, mu: { value: 1 }, st: { value: 1 }, cl: { value: 0 }, gain: C3(), hz: { value: 0 }, amb: C3(), lit: { value: 1 }, sunny: { value: 0 } };
/** The ground and the grass were painted for night. In the sun they're lighter and a touch warmer. */
const SUNNY = (plain) => `\ndiffuseColor.rgb=mix(diffuseColor.rgb,pow(max(diffuseColor.rgb,vec3(0.)),${plain ? 'vec3(.82,.83,.86))*vec3(1.,.98,.94)' : 'vec3(.84,.74,.92))*vec3(1.,1.02,.72)'},sunny);`;
const SKY = { aurora: ['#020512', '#061230', '#0d2844', '#3affb0'], ember: ['#07040e', '#280f22', '#6a2a26', '#ffa04a'], violet: ['#050412', '#180f40', '#38236c', '#b08aff'], neon: ['#06020e', '#280838', '#6a1850', '#ff5ad0'], frost: ['#040a18', '#10244a', '#33588a', '#b8dcff'], dawn: ['#0b0819', '#371b3a', '#98523f', '#ffc88a'], deep: ['#010510', '#051e3a', '#07394e', '#4ad8e8'], storm: ['#040509', '#121524', '#262d46', '#8a9ad0'] };
export const NO = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}';

function dome(sky, place, U) {
  const [a, b, c, d] = (SKY[sky] ?? SKY.aurora).map(col), air = AIRLESS.includes(place) ? 0 : 1;
  const o = new T.Mesh(new T.SphereGeometry(60, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: U.t, a: { value: a }, b: { value: b }, c: { value: c }, d: { value: d }, lo: { value: col(LAND[place].low) }, s: { value: sky === 'storm' ? .25 : 1 }, au: { value: sky === 'aurora' ? 1 : sky === 'violet' || sky === 'neon' ? .5 : sky === 'deep' || sky === 'frost' ? .35 : .12 }, air: { value: air }, day: D.day, top: D.top, mid: D.mid, low: D.low, gl: D.gl, sd: D.sd, md: D.md, su: D.su, mu: D.mu, st: D.st, cl: D.cl, gain: D.gain, hz: D.hz },
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NO + `varying vec3 v;uniform float t,s,au,air,day,su,mu,st,cl,hz;uniform vec3 a,b,c,d,lo,top,mid,low,gl,sd,md,gain;
float fb(vec2 p){return n1(p)*.52+n1(p*2.1+5.)*.28+n1(p*4.3+11.)*.14+n1(p*8.7)*.06;}
${HIGH}${NIGHTS}
void main(){vec3 n=normalize(v);float y=n.y,az=atan(n.x,-n.z),dy=day*air,sw=mix(1.,st,air);
vec3 k=mix(c,b,smoothstep(-.02,.24,y));k=mix(k,a,smoothstep(.12,.72,y));k+=d*(.16-.1*step(.9,au))*exp(-abs(y)*9.);
if(dy>.001){vec3 q=mix(low,mid,smoothstep(-.03,.26,y));q=mix(q,top,smoothstep(.14,.78,y));q+=gl*.26*exp(-abs(y)*8.);q=mix(q,q*(.55+d*1.1),.22);k=mix(k,q,dy);}
if(sw*s>.01)k+=s*sw*nights(n,t)*smoothstep(-.01,.2,y);
float w=n1(vec2(az*2.4+t*.02,1.7))*.5+n1(vec2(az*5.-t*.03,4.))*.25;float bn=y-.06-w*.46;float ray=.3+.7*n1(vec2(az*30.,t*.35))*(.6+.7*n1(vec2(az*7.+t*.05,9.)));float cu=smoothstep(0.,.025,bn)*exp(-max(0.,bn)*7.)*ray*(.25+.75*smoothstep(.2,.6,n1(vec2(az*1.7-t*.015,6.))+.12));k+=mix(d,vec3(.55,.35,1.),smoothstep(0.,.3,bn))*cu*au*1.25*sw*sw*(1.-cl*.8*air);
if(mu>.002||air<.5){vec3 m=normalize(air<.5?vec3(.62,.46,-.72):md);float q=dot(n,m),up=mix(1.,mu,air);float dk=smoothstep(.99795,.99835,q)*up;if(dk>0.){vec3 X=normalize(cross(vec3(0.,1.,0.),m)),Y=cross(m,X);vec2 u2=vec2(dot(n,X),dot(n,Y))/.0605;float ma=fb(u2*1.7+3.)*.62+fb(u2*4.4+9.)*.38,cr=0.;for(int i=0;i<6;i++){float f=float(i);vec2 o=vec2(sin(f*2.4+1.),cos(f*3.7))*.62;float r=.09+.08*h1(vec2(f,2.)),l=length(u2-o)/r;cr+=smoothstep(1.15,1.,l)*smoothstep(.72,1.,l)*.18-smoothstep(1.,.2,l)*.07;}vec3 mc=mix(vec3(.60,.59,.62),vec3(1.14,1.08,.94),smoothstep(.34,.62,ma))+cr;mc*=.74+.42*sqrt(max(0.,1.-dot(u2,u2)));k=mix(k,mix(mc,vec3(.95,.97,1.)*(.9+.2*ma),dy),dk);}k+=vec3(1.,.9,.7)*(pow(max(0.,q),900.)*.45+pow(max(0.,q),60.)*.16)*(1.-dk)*up*(1.-dy*.7);}
if(su>.002){float q=dot(n,normalize(sd));vec3 sc=mix(gl,vec3(1.,.97,.88),smoothstep(.05,.5,sd.y));float dk=smoothstep(.99755,.9982,q);k=mix(k,sc*2.6,dk*su);k+=sc*(pow(max(0.,q),420.)*.9+pow(max(0.,q),28.)*.30+pow(max(0.,q),5.)*.12*air)*su*(1.-dk);}
float cv=cl*air;if(cv>.01&&y>-.02){vec2 p=vec2(az*3.2+t*.008,y*7.);float e=fb(p+fb(p*.7+t*.01)*.9);float th=mix(.66,.30,cv);float m=smoothstep(th,th+.24,e)*smoothstep(0.,.12,y)*smoothstep(1.05,.35,y);vec3 lit=mix(b*1.5+d*.05,mix(mid,vec3(1.),.62)+gl*.12,dy);vec3 un=mix(b*.8,mix(mid,low,.4)*.74,dy);k=mix(k,mix(un,lit,smoothstep(th,th+.5,e)*(.5+.5*smoothstep(.0,.6,y))),m*mix(.55,.93,cv));}
float hc=high(n,t)*air*(1.-cv*.5);k=mix(k,mix(b*1.7+d*.06,mix(vec3(1.),gl,.18)*1.04,dy),hc*.88*dy);
k=mix(k,mix(k,low,dy)*mix(1.,.98,dy),hz*air*exp(-max(0.,y)*7.)*dy);
vec3 dp=mix(lo*gain,low,hz*.6*air);if(y<-.3&&air>.5){vec2 p=n.xz/-y*2.1+vec2(t*.011,t*.004);float e=fb(p+fb(p*.55+3.)*.9);vec3 w=mix(lo*gain*1.5+b*.35,mix(lo*gain,mix(mid,vec3(1.),.7),.62),dy);dp=mix(dp*mix(.86,.94,dy),w,smoothstep(.36,.74,e)*.75*smoothstep(-.3,-.62,y));}
k=mix(k,dp,smoothstep(-.1,-.32,y));gl_FragColor=vec4(k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }));
  o.renderOrder = -10; o.frustumCulled = false; return o;
}
/** The place itself, painted on a big curve behind the island. Its sides are mirror images, faded, so it never ends. */
let loader = null;
function far(place, done) {
  loader ??= new T.TextureLoader();
  /* Four times round, every other one a mirror image, so it meets itself without a seam whichever way you're facing. */ const S = PI / 2, r = 46, top = r * .4, bot = r * .72, arc = PI * 2, g = new T.CylinderGeometry(r, r, top + bot, 96, 1, true, PI - arc / 2, arc);
  const m = new T.MeshBasicMaterial({ transparent: true, side: T.BackSide, depthWrite: false, fog: false, opacity: 0 }), o = new T.Mesh(g, m), air = AIRLESS.includes(place) ? 0 : 1;
  m.onBeforeCompile = (h) => { Object.assign(h.uniforms, { gain: D.gain, low: D.low, hz: D.hz, day: D.day }); h.fragmentShader = 'uniform vec3 gain,low;uniform float hz,day;\n' + h.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n#ifdef USE_MAP\n{vec3 q=mix(diffuseColor.rgb,pow(max(diffuseColor.rgb,vec3(0.)),vec3(.72,.70,.80)),day*.8)*gain;q=mix(q,q*(1.+.18*day)/(1.+q*.34*day),1.);float up=smoothstep(.22,.66,vMapUv.y);diffuseColor.rgb=mix(q,low*mix(.9,1.,up),hz*(.28+.72*up)*${air ? '1.' : '0.'});/* From high up you can see past the bottom of it, so it goes off into the cloud. */diffuseColor.a*=smoothstep(.0,.3,vMapUv.y);}\n#endif`); }; m.customProgramCacheKey = () => 'far' + air;
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, .5 + (uv.getX(i) - .5) * arc / S);
  g.scale(-1, 1, 1); g.index.array.reverse(); // Seen from inside, the right way round.
  m.side = T.DoubleSide; o.position.y = 1.5 + (top - bot) / 2; o.renderOrder = -9; o.frustumCulled = false;
  loader.load(`/far/${place}.webp`, t => { t.colorSpace = T.SRGBColorSpace; t.wrapS = T.MirroredRepeatWrapping; t.anisotropy = 4; m.map = t; m.opacity = 1; m.needsUpdate = true; done?.(); }, undefined, () => done?.());
  return o;
}

function island(place, U) {
  const L = LAND[place], bare = Boolean(L.deck || L.crater || L.snow === 1), g = new T.Group(); hills = L.deck ? .03 : place === 'desert' || place === 'beach' ? .22 : .17; seed(31 + place.length); craters = L.crater ? Array.from({ length: 13 }, () => { const a = R() * 6.28, d = 1.6 + R() * 3.4; return [Math.cos(a) * d, Math.sin(a) * d, .3 + R() * .55]; }) : null;
  const N = 136, K = 52, P = [], C = [], I = [], k = new T.Color(), a = col(L.a), b = col(L.b), s = col('#9fb2d6'), rk = col(L.rock[0]);
  for (let i = 0; i <= K; i++) for (let j = 0; j <= N; j++) { const an = j / N * PI * 2, d = Math.pow(i / K, .82) * rim(an), x = Math.cos(an) * d, z = Math.sin(an) * d; P.push(x, earth(x, z), z); k.copy(b).lerp(a, Math.min(1, fbm(x * .8, z * .8) * 1.35)); if (!L.deck) k.lerp(b, h2(x * 9.1, z * 7.7) * .22); if (L.snow && L.snow < 1) k.lerp(s, ss(.56, .72, fbm(x * .5 + 9, z * .5)) * .8); k.lerp(rk, ss(.955, 1, i / K) * .75); k.toArray(C, C.length); }
  for (let i = 0; i < K; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j; I.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); }
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('color', new T.Float32BufferAttribute(C, 3)); q.setIndex(I); q.computeVertexNormals();
  const top = new T.MeshStandardMaterial({ vertexColors: true, roughness: L.deck === 'plate' ? .45 : L.snow === 1 ? .62 : .95, metalness: L.deck === 'plate' ? .55 : 0 }); top.userData.own = 'top';
  top.onBeforeCompile = (h) => { h.uniforms.sunny = D.sunny; h.vertexShader = 'varying vec3 wP;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;');
    h.fragmentShader = 'varying vec3 wP;uniform float sunny;\n' + NO + '\n' + h.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (L.deck === 'plate' ? 'vec2 q=wP.xz*1.15;q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float e=smoothstep(.47,.495,max(f.x,f.y));float bolt=smoothstep(.045,.03,length(f-vec2(.41)));diffuseColor.rgb*=1.-.55*e+.3*bolt;diffuseColor.rgb*=.86+.28*h1(floor(q));' : L.deck === 'brick' ? 'vec2 q=wP.xz*vec2(1.5,3.);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float e=max(smoothstep(.44,.49,f.x),smoothstep(.42,.49,f.y));diffuseColor.rgb*=(1.-.5*e)*(.78+.5*h1(floor(q)));' : 'float g1=n1(wP.xz*9.)*.5+n1(wP.xz*31.)*.5;diffuseColor.rgb*=.74+.52*g1;' + (L.snow === 1 ? 'diffuseColor.rgb+=vec3(.5,.6,.8)*step(.988,h1(floor(wP.xz*70.)));' : '')) + SUNNY(bare));
  };
  top.customProgramCacheKey = () => 'top' + (L.deck ?? '') + (L.snow === 1) + bare; const lid = new T.Mesh(q, top); lid.receiveShadow = true; lid.name = 'ground'; g.add(lid);
  // The underside: rock that hangs down in points, with something glowing in the cracks.
  { const M2 = 26, p2 = [], c2 = [], i2 = [], c1 = col(L.rock[0]), cc = col(L.rock[1]), gl = col(L.glow); for (let i = 0; i <= M2; i++) { const u = i / M2; for (let j = 0; j <= N; j++) { const an = j / N * PI * 2, ca = Math.cos(an), sa = Math.sin(an), nz = fbm(ca * 2.4 + 5 + u * 1.2, sa * 2.4 + u * 2.4), nn = fbm(ca * 7, sa * 7 + u * 6); const r = rim(an) * Math.pow(1 - u, .62) * (.93 + (nz - .5) * .34 * ss(0, .3, u)) + (nn - .5) * .5 * ss(.02, .3, u); const y = -.22 - Math.pow(u, .9) * (3.5 + 2.2 * fbm(ca * 1.6 + 2, sa * 1.6)) - (nn - .5) * .3 * ss(0, .1, u); p2.push(ca * r * (i ? 1 : 1.003), i ? y : earth(ca * rim(an) * .999, sa * rim(an) * .999), sa * r * (i ? 1 : 1.003)); k.copy(c1).lerp(cc, ss(0, .75, u + (nz - .5) * .3)); const layer = Math.sin(y * 7 + nz * 6); k.multiplyScalar(.86 + .22 * layer); if (u < .05) k.lerp(col(L.b), .5); if (nn > .66 && u > .1) k.lerp(gl, ss(.66, .74, nn) * .8); k.toArray(c2, c2.length); } } for (let i = 0; i < M2; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j; i2.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); } const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(p2, 3)); w.setAttribute('color', new T.Float32BufferAttribute(c2, 3)); w.setIndex(i2); w.computeVertexNormals(); g.add(new T.Mesh(w, M('#fff', .95, 0, { vertexColors: true, flatShading: true }))); }
  const cr = new T.Group(); for (let i = 0; i < 16; i++) { const an = R() * 6.28, u = .2 + R() * .55, r = rim(an) * Math.pow(1 - u, .62) * .97, s1 = .14 + R() * .22; cr.add(me(new T.OctahedronGeometry(1), G(L.glow, 1.3), Math.cos(an) * r, -.5 - u * 3.6, Math.sin(an) * r, [R(), R() * 6, PI + (R() - .5) * .7], [s1 * .42, s1 * 1.5, s1 * .42])); } g.add(bake(cr));
  // Grass, or whatever grows there. One mesh, a thousand blades, and the wind does the rest.
  const [t1, t2, n0] = L.tuft, n = Math.round(n0 * (lot ? 1.64 : 1.3)); if (n) { const bl = new T.BufferGeometry(); const v = []; for (let i = 0; i < 5; i++) { const an = i / 5 * PI * 2 + .3, l = .13 + (i % 3) * .035, lean = .05, w = .013, x = Math.cos(an) * .02, z = Math.sin(an) * .02, sx = -Math.sin(an) * w, sz = Math.cos(an) * w; v.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x + Math.cos(an) * lean, l, z + Math.sin(an) * lean); } bl.setAttribute('position', new T.Float32BufferAttribute(v, 3)); bl.computeVertexNormals(); const nr = bl.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0);
    const mt = new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide }); mt.onBeforeCompile = (h) => { h.uniforms.t = U.t; h.uniforms.gp = U.gp; h.uniforms.sunny = D.sunny; h.vertexShader = 'uniform float t;uniform vec3 gp;varying float bh;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbh=clamp(position.y*6.,0.,1.);vec3 wo=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float wv=sin(t*1.7+wo.x*1.3+wo.z*.9)*.5+sin(t*3.1+wo.x*2.7)*.22;transformed.x+=wv*.05*bh*bh;vec2 aw=wo.xz-gp.xz;float dd=length(aw);transformed.xz+=normalize(aw+.001)*smoothstep(.5,.1,dd)*.09*bh;transformed.y*=1.-.5*smoothstep(.42,.1,dd);'); h.fragmentShader = 'varying float bh;uniform float sunny;\n' + h.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.55+.95*bh;' + SUNNY(bare)).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,.25,0.)).xyz);'); }; mt.customProgramCacheKey = () => 'blade' + bare;
    const im = new T.InstancedMesh(bl, mt, n), d = new T.Object3D(), x1 = col(t1), x2 = col(t2); for (let i = 0; i < n; i++) { const an = R() * 6.28, r = Math.sqrt(R()) * rim(an) * .93, x = Math.cos(an) * r, z = Math.sin(an) * r, dn = fbm(x * .9 + 4, z * .9), s0 = dn < .42 || (lot && (housed(x, z, .12) || deckAt(x, z) !== null)) ? .0 : .55 + R() * .9; d.position.set(x, earth(x, z) - .01, z); d.rotation.y = R() * 6; d.scale.setScalar(s0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, k.lerpColors(x2, x1, R())); } im.receiveShadow = true; im.frustumCulled = false; im.name = 'blades'; im.userData.was = im.instanceMatrix.array.slice(); g.add(im); }
  if (L.stone || L.crater) { const n = 32, st = new T.InstancedMesh(sp(1, 12), M(L.stone, .9), n), d = new T.Object3D(); for (let i = 0; i < n; i++) { const an = R() * 6.28, r = (.35 + R() * .58) * rim(an), x = Math.cos(an) * r, z = Math.sin(an) * r, s0 = .04 + R() * .1; d.position.set(x, earth(x, z) + s0 * .2, z); d.rotation.set(R(), R() * 6, 0); d.scale.set(s0 * 1.3, s0 * .7, s0); d.updateMatrix(); st.setMatrixAt(i, d.matrix); } st.receiveShadow = true; st.frustumCulled = false; st.name = 'pebbles'; st.userData.was = st.instanceMatrix.array.slice(); g.add(st); }
  return g;
}

// ---- borders, in the round ----
const at = (u, h = 0, k = .945) => { const a = along(u), r = rim(a) * k; return [Math.cos(a) * r, ground(Math.cos(a) * r, Math.sin(a) * r) + h, Math.sin(a) * r]; };
const ring = (h, r, k = .945, n = 150, f = () => 0) => { const p = Array.from({ length: n }, (_, i) => new T.Vector3(...at(i / n * PI * 2, h + f(i / n * PI * 2, i), k))); return new T.TubeGeometry(new T.CatmullRomCurve3(p, true), n * 2, r, 8, true); };
/** A rope, chain or string of lights that sags between posts. */
const swag = (n, h, dip, k) => (a) => { const u = ((a / (PI * 2) * n) % 1 + 1) % 1; return h - dip * 4 * u * (1 - u); void k; };
const posts = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f(a, at(a), i); } };
const BORDER = {
  brass(g) { const b = M(brass, .22, .92), d = M('#7a4a1c', .4, .8); g.add(me(ring(.42, .026), b), me(ring(.2, .016), b)); posts(36, (a, p, i) => { const big = i % 6 === 0; g.add(me(cy(.03, .04, big ? .6 : .44), b, p[0], p[1] + (big ? .28 : .2), p[2]), me(cy(.065, .08, .05), d, p[0], p[1] + .02, p[2]), me(sp(big ? .075 : .045), b, p[0], p[1] + (big ? .62 : .45), p[2])); if (big) g.add(me(to(.1, .012), b, p[0], p[1] + .62, p[2], [0, -out(a), 0])); }); },
  wood(g) { const w = W('#a5704a', '#4e2c18'), n = 24; posts(n, (a, p, i) => { const q = at(a + PI * 2 / n), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), ry = Math.atan2(dx, dz); g.add(me(cap(.062, .5, 9), w, p[0], p[1] + .22, p[2], [(h2(i, 1) - .5) * .12, i, (h2(i, 2) - .5) * .12])); for (const [h, t] of [[.16, .03], [.38, -.035]]) g.add(me(cap(.036, l + .05, 8), w, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + h, (p[2] + q[2]) / 2, [PI / 2 + t * (i % 2 ? 1 : -1), 0, 0]).rotateOnWorldAxis(new T.Vector3(0, 1, 0), ry)); if (i % 4 === 0) g.add(me(sp(.1), M('#5a9a52', .95), p[0], p[1] + .02, p[2] + .05, [0, 0, 0], [1.3, .5, 1.1])); }); },
  rope(g) { const w = W('#8a5c38', '#3e2412', true), r = M('#e2bf82', .85), n = 20; for (const s of [0, 1, 2]) g.add(me(ring(0, .03, .945, 200, (a) => swag(n, .4, .17)(a) + Math.sin(a * 190 + s * 2.09) * .017), r)); posts(n, (a, p) => g.add(me(cy(.075, .09, .5, 12), w, p[0], p[1] + .2, p[2]), me(sp(.082), w, p[0], p[1] + .46, p[2], [0, 0, 0], [1, .6, 1]), me(to(.09, .024), r, p[0], p[1] + .38, p[2], [PI / 2, 0, 0]), me(to(.09, .024), r, p[0], p[1] + .33, p[2], [PI / 2, 0, 0]))); },
  iron(g) { const m = M('#2e3246', .35, .85), t = M('#8a94b8', .25, .9); g.add(me(ring(.44, .017), m), me(ring(.1, .014), m)); posts(104, (a, p, i) => { const big = i % 13 === 0; g.add(me(cy(big ? .03 : .011, big ? .036 : .011, big ? .72 : .54, big ? 12 : 6), m, p[0], p[1] + (big ? .33 : .27), p[2])); if (big) g.add(me(sp(.055), t, p[0], p[1] + .74, p[2]), me(cy(.055, .06, .04), t, p[0], p[1] + .69, p[2])); else g.add(me(new T.OctahedronGeometry(.032), t, p[0], p[1] + .58, p[2], [0, 0, 0], [.8, 1.9, .8])); if (i % 2 && !big) g.add(me(to(.036, .007, PI * 2, 14), m, p[0], p[1] + .36, p[2], [0, -out(a) + PI / 2, 0])); }); },
  bulbs(g, U, live) { const w = M('#3a2c24', .8), n = 18, c = ['#ff5a6a', '#ffd23f', '#4aff9a', '#4ac8ff', '#ff7ae0']; g.add(me(ring(0, .009, .945, 220, swag(n, .72, .26)), M('#14101c', .8))); posts(n, (a, p) => g.add(me(cy(.022, .03, .78, 8), w, p[0], p[1] + .36, p[2]), me(sp(.035), M(brass, .3, .8), p[0], p[1] + .76, p[2]))); for (let k = 0; k < 5; k++) { const q = new T.Group(); for (let i = k; i < n * 5; i += 5) { const a = (i + .5) / (n * 5) * PI * 2, p = at(a, swag(n, .72, .26)(a)); q.add(me(sp(.045, 12), G(c[k], 2.2), p[0], p[1] - .055, p[2], [0, 0, 0], [1, 1.25, 1]), me(cy(.018, .02, .03, 8), M('#14101c', .8), p[0], p[1] - .012, p[2])); } const b = bake(q), m = b.children.find(o => o.material.emissiveIntensity > 1).material; g.add(b); b.userData.live = true; live.push(t => { m.emissiveIntensity = 1.5 + 1.3 * Math.max(0, Math.sin(t * 2.2 + k * 1.26)); }); } },
  ice(g) { const m = M('#dff4ff', .06, .1, { transparent: true, opacity: .82, emissive: '#6ac8ff', emissiveIntensity: .28 }), s = M('#ffffff', .7); g.add(me(ring(.02, .1, .955, 150, (a) => Math.sin(a * 23) * .02), s, 0, 0, 0)); posts(120, (a, p, i) => { const h = .12 + h2(i, 5) * .34 + (i % 10 === 0 ? .26 : 0), r = .028 + h * .1; g.add(me(new T.ConeGeometry(r, h, 6), m, p[0], p[1] + h / 2, p[2], [(h2(i, 1) - .5) * .4, i, (h2(i, 2) - .5) * .4])); const q = at(a + .02, 0, 1.0), l = .2 + h2(i, 8) * .7; g.add(me(new T.ConeGeometry(.045, l, 6), m, q[0], q[1] - l / 2 - .02, q[2], [PI, 0, 0])); }); },
  vines(g) { const v = M('#3a7a42', .85), v2 = M('#5aa84a', .8), lf = M('#4aa858', .7, 0, { side: T.DoubleSide }), fl = ['#ff8ac8', '#ffe06a', '#ffffff', '#b48aff'].map(c => M(c, .6)); for (const s of [0, PI]) g.add(me(ring(.2, .026, .945, 220, (a) => Math.sin(a * 26 + s) * .13), s ? v : v2)); posts(150, (a, p, i) => { const y = p[1] + .2 + Math.sin(a * 26 + (i % 2) * PI) * .13, q = new T.Shape(); q.moveTo(0, 0); q.quadraticCurveTo(.06, .05, 0, .15); q.quadraticCurveTo(-.06, .05, 0, 0); g.add(me(new T.ShapeGeometry(q, 5), lf, p[0], y, p[2], [h2(i, 1) - .5, i * 2.4, (h2(i, 2) - .5) * 2.4], .8 + h2(i, 3) * .5)); if (i % 5 === 0) { const f = new T.Group(), m = fl[(i / 5) % 4]; for (let k = 0; k < 5; k++) f.add(me(sp(.036, 8), m, Math.cos(k * 1.257) * .042, 0, Math.sin(k * 1.257) * .042, [0, 0, 0], [1, .5, 1])); f.add(me(sp(.026, 8), M('#ffc93a', .6), 0, .014, 0)); f.position.set(p[0], y + .06, p[2]); f.rotation.set(Math.sin(a) * .7, 0, -Math.cos(a) * .7); g.add(f); } }); },
  neon(g, U, live) { const m = M('#1a1430', .3, .7), A = G('#ff3ab0', 2.4), B = G('#2ae0ff', 2.4); posts(26, (a, p) => g.add(me(cy(.028, .04, .62, 8), m, p[0], p[1] + .28, p[2]))); g.add(me(ring(.56, .02), A), me(ring(.34, .02, .945, 210, (a) => (Math.floor(a / PI / 2 * 104) % 2 ? .07 : -.07)), B), me(ring(.0, .03, 1.004), A)); live.push(t => { A.emissiveIntensity = 2.1 + Math.sin(t * 1.7) * .5 - (Math.sin(t * 31) > .97 ? 1.5 : 0); B.emissiveIntensity = 2.1 + Math.cos(t * 1.3) * .5; }); g.userData.keep = [A, B]; },
  candy(g) { const w = M('#fffaf4', .22), r = M('#f02a40', .22), n = 34; for (const s of [0, 1, 2, 3]) g.add(me(ring(.14, .034, .945, 260, (a) => Math.sin(a * 120 + s * PI / 2) * .026), s % 2 ? w : r)); posts(n, (a, p, i) => { const up = .36, c = [[0, 0, 0], [0, up, 0], [0, up + .1, .02], [0, up + .15, .09], [0, up + .1, .17], [0, up + .03, .18]], q = new T.Group(), cu = new T.CatmullRomCurve3(c.map(v => new T.Vector3(...v))), G1 = new T.TubeGeometry(cu, 30, .034, 9), ps = G1.attributes.position, C = new Float32Array(ps.count * 3), a1 = col('#fffaf4'), b1 = col('#f02a40'); for (let k = 0; k < ps.count; k++) ((Math.floor(k / 10) + (k % 10) * .33) % 6 < 3 ? a1 : b1).toArray(C, k * 3); G1.setAttribute('color', new T.BufferAttribute(C, 3)); q.add(me(G1, g.userData.cc ??= M('#fff', .2, 0, { vertexColors: true }))); q.position.set(...p); q.rotation.y = -out(a) + PI / 2 + (i % 2 ? PI : 0); g.add(q); }); },
  stars(g, U, live) { const m = M('#ffcf4a', .16, .9, { emissive: '#ffa81a', emissiveIntensity: .35 }), d = M('#1c2050', .4, .5); g.add(me(ring(.02, .045), d), me(ring(.09, .018), m)); const n = 30; for (const o of [0, 1]) { const q = []; posts(n, (a, p, i) => { if (i % 2 !== o) return; const s = me(slab(star(i % 6 === 0 ? .17 : .1), .035, .018), m, p[0], p[1] + (i % 6 === 0 ? .46 : .3), p[2], [0, -out(a) + PI / 2, 0]); g.add(me(cy(.009, .009, i % 6 === 0 ? .36 : .22, 6), m, p[0], p[1] + (i % 6 === 0 ? .2 : .14), p[2])); s.userData.live = true; q.push([s, -out(a) + PI / 2, p[1] + (i % 6 === 0 ? .46 : .3), i]); g.add(s); if (i % 6 === 0) { const h = halo('#ffc85a', .8, .5); h.position.set(p[0], p[1] + .46, p[2]); g.add(h); } }); live.push(t => q.forEach(([s, ry, y, i]) => { s.rotation.y = ry + Math.sin(t * .8 + i) * .9; s.position.y = y + Math.sin(t * 1.3 + i * 1.7) * .025; })); } },
  silver(g, U, live) { const m = M('#dfe6f6', .14, .95), b = M('#8a96bc', .3, .9), n = 22; const c = new T.Shape(); c.absarc(0, 0, .15, PI * .28, PI * 1.72, false); c.absarc(.075, 0, .12, PI * 1.63, PI * .37, true); posts(n * 12, (a) => { const p = at(a, swag(n, .42, .15)(a)); g.add(me(new T.TorusGeometry(.026, .008, 6, 12), m, p[0], p[1], p[2], [Math.round(a / (PI * 2) * n * 12) % 2 ? PI / 2 : 0, -out(a), 0], [1.25, 1, 1])); }); posts(n, (a, p, i) => { g.add(me(cy(.028, .05, .5, 12), m, p[0], p[1] + .23, p[2]), me(cy(.075, .09, .05), b, p[0], p[1] + .02, p[2]), me(sp(.045), b, p[0], p[1] + .48, p[2])); if (i % 2 === 0) g.add(me(slab(c, .03, .014), m, p[0], p[1] + .66, p[2], [0, -out(a) + PI / 2, .3])); }); void live; },
  prism(g, U, live) { const mt = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .04, metalness: .2, transparent: true, opacity: .88, envMapIntensity: 2 }); mt.onBeforeCompile = (h) => { h.uniforms.t = U.t; h.uniforms.lit = D.lit; h.vertexShader = 'varying vec3 wP;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=position;'); h.fragmentShader = 'varying vec3 wP;uniform float t,lit;\n' + h.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat an=atan(wP.z,wP.x);vec3 hu=.5+.5*cos(6.2832*(an*.6366+wP.y*.7-t*.12+vec3(0.,.33,.67)));float ru=pow(.5+.5*cos(an*2.-t*1.4),14.);totalEmissiveRadiance+=hu*(.62+1.6*ru)*(.16+1.02*lit);diffuseColor.rgb*=mix(vec3(1.),hu,.6);'); }; mt.customProgramCacheKey = () => 'prism'; mt.userData.own = 'prism'; posts(74, (a, p, i) => { const h = .2 + h2(i, 3) * .34 + (i % 9 === 0 ? .32 : 0), w = .04 + h * .1; g.add(me(new T.CylinderGeometry(w * .8, w, h, 6), mt, p[0], p[1] + h / 2 - .02, p[2], [(h2(i, 1) - .5) * .35, i, (h2(i, 2) - .5) * .35]), me(new T.ConeGeometry(w * .8, w * 1.8, 6), mt, p[0], p[1] + h - .02 + w * .9, p[2])); }); void live; },
};
export const BORDERS = Object.keys(BORDER);
/** Borders that shine, and the light they throw on the ground beside them. Prism throws all of them. */
const SHINE = { neon: '#ff4ac8', stars: '#ffbe4a', silver: '#a8bcff', prism: '', bulbs: '#ffb878', ice: '#7accff' };
function wash(kind, U) {
  const n = lot ? 260 : 180, P = [], A = [], I = []; for (let i = 0; i <= n; i++) { const a = along(i / n * PI * 1.999999); for (const [k, v] of [[.6, 0], [.86, .55], [.945, 1], [1.02, 0]]) { const r0 = lot ? rim(a) * .945 + (k - .945) * RADIUS : rim(a) * k, x = Math.cos(a) * r0, z = Math.sin(a) * r0; P.push(x, earth(x, z) + .05, z); A.push(v); } if (i < n) for (let j = 0; j < 3; j++) { const p = i * 4 + j; I.push(p, p + 1, p + 4, p + 1, p + 5, p + 4); } }
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setAttribute('al', new T.Float32BufferAttribute(A, 1)); q.setIndex(I);
  const o = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -40, uniforms: { t: U.t, lit: D.lit, c: { value: col(SHINE[kind] || '#ffffff') }, all: { value: SHINE[kind] ? 0 : 1 } }, vertexShader: 'attribute float al;varying float k;varying vec3 w;void main(){k=al;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;varying vec3 w;uniform float t,lit,all;uniform vec3 c;void main(){vec3 q=mix(c,.5+.5*cos(6.2832*(atan(w.z,w.x)*.6366-t*.12+vec3(0.,.33,.67))),all);gl_FragColor=vec4(q,k*k*.34*lit);}' }));
  o.renderOrder = 2; o.frustumCulled = false; return o;
}
/** Anything in here that gives off light, and how bright it was made. */
export const shining = (o) => { const mats = new Map(), soft = []; o?.traverse(x => { if (x.isSprite) soft.push([x.material, x.material.opacity]); for (const m of [x.material].flat()) if (m?.emissive && m.emissiveIntensity > .02 && m.emissive.r + m.emissive.g + m.emissive.b > .01) mats.set(m, m.emissiveIntensity); }); return { mats: [...mats], soft }; };
/** Turns them up after dark and down in the sun. `low` is how much is left at noon. */
export const turn = (s, lit, low = .16) => { const k = low + (1.12 - low) * lit; for (const [m, v] of s.mats) m.emissiveIntensity = v * k; for (const [m, v] of s.soft) m.opacity = v * (.1 + .9 * lit); };
function border(kind, U) {
  const g = new T.Group(), live = []; BORDER[kind]?.(g, U, live); const keep = g.children.filter(o => o.isGroup && o.userData.live), o = new T.Group(); for (const k of keep) { g.remove(k); o.add(k); } o.add(bakeWith(g, g.userData.keep)); if (kind in SHINE) o.add(wash(kind, U));
  const s = shining(o);
  // The ones that pulse set themselves first, then the hour has its say.
  o.userData.step = (t, lit) => { for (const [m, v] of s.mats) m.emissiveIntensity = v; live.forEach(f => f(t)); const k = .16 + .96 * lit; for (const [m] of s.mats) m.emissiveIntensity *= k; for (const [m, v] of s.soft) m.opacity = v * (.1 + .9 * lit); }; return o;
}
/** Materials that pulse have to stay themselves, so they get a name of their own before everything's squashed together. */
const bakeWith = (g, keep) => { keep?.forEach((m, i) => { m.userData.own = `pulse${i}`; }); return bake(g); };

// ---- weather ----
const AIR = { snow: ['#ffffff', 420, 0, .05], rain: ['#a8d4ff', 380, 1, .2], fireflies: ['#dcff5a', 70, 2, .16], leaves: ['#ff9a3a', 90, 3, .15], petals: ['#ffb8dc', 110, 3, .12], embers: ['#ff8a2a', 160, 4, .06], confetti: ['#ffffff', 160, 5, .1], mist: ['#c8dcff', 34, 6, 3.4], meteors: ['#dff0ff', 9, 7, 1] };
function weather(kind, U) {
  const [c, n, mode, size] = AIR[kind] ?? []; if (!c) return null;
  if (mode === 7) { const g = new T.Group(), ls = Array.from({ length: n }, (_, i) => { const q = new T.PlaneGeometry(4.5, .05); q.translate(-2.25, 0, 0); const m = new T.Mesh(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k;void main(){float a=pow(u.x,3.)*smoothstep(0.,.5,1.-abs(u.y*2.-1.));gl_FragColor=vec4(vec3(.8,.92,1.)*a*k*1.6,a*k);}' })); m.frustumCulled = false; m.renderOrder = -8; g.add(m); return { m, i }; }); g.userData.step = (t) => ls.forEach(({ m, i }) => { const T0 = 5 + i * 1.7, k = ((t + i * 2.3) % T0) / 1.1, r = Math.floor((t + i * 2.3) / T0); m.visible = k < 1; if (k >= 1) return; const x = -16 + h2(i, r) * 30, y = 12 + h2(r, i) * 9; m.position.set(x + k * 11, y - k * 5.5, -30); m.rotation.z = -.46; m.scale.setScalar(1.1); m.material.uniforms.k.value = Math.sin(k * PI) * D.st.value; }); return g; }
  seed(5); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R(); const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('a', new T.BufferAttribute(a, 4));
  const o = new T.Points(q, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: mode === 2 || mode === 4 ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: U.t, px: U.px, c: { value: col(c) }, m: { value: mode }, s: { value: size }, amb: D.amb, lit: D.lit, gp: U.gp },
    vertexShader: 'attribute vec4 a;uniform float t,px,s,lit;uniform vec3 amb,gp;uniform int m;varying vec4 q;varying float k;varying vec3 lt;void main(){q=a;float r=sqrt(a.x)*7.2,g=a.y*6.2832;vec3 p=vec3(cos(g)*r,0.,sin(g)*r);float y=a.z;k=1.;if(m==0){y=fract(a.z-t*(.045+.04*a.w));p.x+=sin(t*.8+a.y*30.)*.35;}else if(m==1){y=fract(a.z-t*(.95+.3*a.w));}else if(m==2){y=.06+.3*a.z+.04*sin(t*.9+a.x*40.);p.x+=sin(t*.35+a.w*40.)*.9;p.z+=cos(t*.3+a.z*40.)*.9;k=pow(.5+.5*sin(t*1.6+a.w*50.),4.);}else if(m==3||m==5){y=fract(a.z-t*(.05+.05*a.w)*(m==5?1.5:1.));p.x+=sin(t*.9+a.y*30.)*.7;p.z+=cos(t*.7+a.w*30.)*.4;}else if(m==4){y=fract(a.z+t*(.06+.06*a.w));p.x+=sin(t*1.1+a.y*30.)*.3;k=1.-y;}else if(m==6){y=.0+.07*a.z;p.x+=sin(t*.09+a.w*20.)*1.6;p.z+=cos(t*.07+a.y*20.)*1.4;}p.y=y*5.6-(m==6?.1:.0);if(m!=2&&m!=6)k*=smoothstep(0.,.06,y)*smoothstep(1.,.9,y);if(m==2||m==4){lt=vec3(1.);k*=.12+.88*lit;}else{vec2 e=p.xz-gp.xz;lt=amb+vec3(1.,.74,.42)*lit*(m==6?.12:.85)*exp(-dot(e,e)*.45-max(0.,p.y-1.)*.8);}vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(s*(.6+.7*a.w)*px*projectionMatrix[1][1]/-v.z,420.);}',
    fragmentShader: 'uniform vec3 c;uniform int m;uniform float t;varying vec4 q;varying float k;varying vec3 lt;void main(){vec2 u=gl_PointCoord*2.-1.;float r=dot(u,u);if(m==1){float a=smoothstep(.13,.0,abs(u.x))*smoothstep(1.,.2,abs(u.y));gl_FragColor=vec4(c,a*.42*k);}else if(m==3){float s=q.x*6.28+t*(q.y-.4)*2.6;float d=cos(s),e=sin(s);u=mat2(d,e,-e,d)*u;u.x*=1.+.8*abs(sin(s*1.7));float h=smoothstep(.05,-.05,abs(u.x)-.45*(1.-u.y*u.y));if(h<.03)discard;gl_FragColor=vec4(mix(c,c*vec3(.95,.5,.45),q.w)*(1.-.3*smoothstep(.06,.0,abs(u.x))),h*k);}else if(m==5){float s=q.x*6.28+t*(q.y+.4)*3.4;float d=cos(s),e=sin(s);u=mat2(d,e,-e,d)*u;if(abs(u.x)>.6||abs(u.y)>.32*abs(cos(s*1.6))+.05)discard;gl_FragColor=vec4(.55+.45*cos(6.28*(q.z+vec3(0.,.33,.67))),k);}else{if(r>1.)discard;float f=pow(1.-r,m==6?1.6:m==0?.9:2.);gl_FragColor=vec4(c*(m==2||m==4?1.+pow(1.-r,8.):1.),f*k*(m==6?.12:m==0?.92:1.));}gl_FragColor.rgb*=lt;\n#include <colorspace_fragment>\n}' }));
  o.frustumCulled = false; o.renderOrder = mode === 6 ? 6 : 5; return o;
}

let holder = null;
/** Everything but the toys and the animals. Pieces that didn't change are kept when it's told about a new look. */
export function makePlot(scene, U) {
  const now = {}, parts = {}, mine = { lot: null, hills: .16, craters: null, mounds: [], over: null }, me2 = {}; let gems = null;
  const swap = (n, key, make) => { if (now[n] === key) return; now[n] = key; const was = parts[n]; const o = make(); if (o) scene.add(o); parts[n] = o; if (was) { scene.remove(was); wipe(was); } };
  const wipe = (o) => o.traverse(x => { x.geometry?.dispose(); for (const m of [x.material].flat()) if (m && !m.userData.keep) { if (m.map && !m.map.userData?.keep) m.map.dispose(); m.dispose(); } });
  /** The Store shows islands as well. Whoever's drawing says which one the questions above are about. */
  const claim = () => { if (holder === me2) return; holder = me2; ({ lot, hills, craters, mounds, over } = mine); bend = null; };
  return {
    claim,
    /** Hills, the way through under paths, and how high whatever's laid on the ground stands. Cheap enough to do under a finger. */
    mold(list) {
      claim(); mounds = mine.mounds = list; const lid = parts.land?.getObjectByName('ground'); if (!lid) return; const a = lid.geometry.attributes.position, was = (lid.userData.flat ??= Float32Array.from({ length: a.count }, (_, i) => a.getY(i)));
      for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, was[i] + (list.length ? swell(x, z, Math.hypot(x, z) / rim(Math.atan2(z, x))) : 0)); } a.needsUpdate = true; lid.geometry.computeVertexNormals(); this.mow();
    },
    lay(f) { claim(); over = mine.over = f; }, mow(bare = mine.bare) {
      mine.bare = bare; for (const name of ['blades', 'pebbles']) { const im = parts.land?.getObjectByName(name); if (!im) continue; const a = im.instanceMatrix.array, was = im.userData.was;
      for (let i = 0; i < a.length; i += 16) { const x = was[i + 12], z = was[i + 14], k = bare?.(x, z) ? 0 : 1; for (let j = 0; j < 11; j++) a[i + j] = was[i + j] * k; a[i + 13] = was[i + 13] + (mounds.length ? swell(x, z, Math.hypot(x, z) / rim(Math.atan2(z, x))) : 0); } im.instanceMatrix.needsUpdate = true; }
    },
    set({ place, border: b, air, sky, lot: l = null }, done) { const L = l ? `:${l.deep}` : ''; claim(); mounds = []; over = null; if (Boolean(l) !== Boolean(lot) || l?.deep !== lot?.deep) setLot(l); mine.lot = l; swap('sky', `${sky}:${place}`, () => dome(sky, place, U)); swap('far', place, () => far(place, done)); swap('land', place + L, () => { const o = island(place, U); gems = shining(o); mine.hills = hills; mine.craters = craters; return o; }); swap('edge', `${b}:${place}${L}`, () => border(b, U)); swap('air', air, () => weather(air, U)); mounds = mine.mounds; over = mine.over; },
    get kind() { return now.far; }, get ground() { return parts.land?.getObjectByName('ground'); }, glow: () => LAND[now.far]?.glow ?? '#7ac8ff', land: () => LAND[now.far],
    step(t, lit = 1) { parts.edge?.userData.step?.(t, lit); parts.air?.userData.step?.(t); if (gems) turn(gems, lit, .5); },
    /** The hour, as hours.ts worked it out, handed to everything that isn't lit by the lights. */
    daylight(L) {
      const put = (c, v, k = 1) => c.value.setRGB(v[0] * k, v[1] * k, v[2] * k); const air = !AIRLESS.includes(now.far);
      put(D.top, L.top); put(D.mid, L.mid); put(D.low, L.low); put(D.gl, L.glow); put(D.gain, L.far, L.gain); D.day.value = L.day; D.st.value = air ? L.stars : 1; D.cl.value = air ? L.cloud : 0; D.hz.value = air ? L.haze : 0; D.lit.value = L.lamps; D.sunny.value = Math.min(1, Math.max(0, (L.gain - 1) / .78)) * (1 - L.cloud * .25);
      D.sd.value.fromArray(L.sunAt); D.md.value.fromArray(L.moonAt); D.su.value = L.sunUp; D.mu.value = L.moonUp;
      // Snow and leaves are lit by the sky and the sun, never brighter than they are.
      const w = .2 + .16 * L.power; const m = (i) => Math.min(1, L.sky[i] * L.fill * .5 + L.key[i] * w + .12); D.amb.value.setRGB(m(0), m(1), m(2)); return air;
    },
    show(n, on) { if (parts[n]) parts[n].visible = on; },
    dispose() { for (const o of Object.values(parts)) if (o) { scene.remove(o); wipe(o); } },
  };
}
export { cap, co, GL, iron, tube };
