// @ts-nocheck
// The ball machine. A glass drum on a brass stand, sixteen balls going round in the wind, and a pair of rails that carry whichever one's
// picked all the way round the outside and down to its cup. Which balls come out was settled before it started: this only acts it out,
// and it goes by the clock, so everybody watching sees the same ball at the same moment and somebody who's late lands in the right place.
import * as T from '../vendor/three.module.min.js';
import { clamp, ease, GLSL, glows, mix, raw, rnd, steady, TAU } from './arcade-kit.js';
import { warm } from './warm.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = .192, C = V(0, 1.78, 0);
const HUES = ['#ff3d6e', '#ff9d1e', '#12b886', '#2f7dff', '#9b45ff', '#ff6a2b', '#ff5fc0', '#0fa3c9', '#7cc22e', '#d92438', '#ffc81e', '#4a5cff', '#00a86b', '#c23bd8', '#ff7f6b', '#2bc4c4'];
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, out = (k) => 1 - (1 - k) ** 3;
export const hue = (n) => HUES[(n - 1) % HUES.length];

/** A ball's skin: its colour, two white faces with the number on, and a little gold line round each. */
function skin(n, size) {
  const c = document.createElement('canvas'); c.width = size * 2; c.height = size; const x = c.getContext('2d'), S = size;
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#ffffff'); g.addColorStop(.16, hue(n)); g.addColorStop(.86, hue(n)); g.addColorStop(1, '#20082a'); x.fillStyle = hue(n); x.fillRect(0, 0, S * 2, S); x.globalAlpha = .22; x.fillStyle = g; x.fillRect(0, 0, S * 2, S); x.globalAlpha = 1;
  for (const u of [.25, .75]) {
    const X = u * S * 2, Y = S / 2, r = S * .2; x.fillStyle = 'rgba(255,214,120,.95)'; x.beginPath(); x.ellipse(X, Y, r * 1.14, r * 1.14, 0, 0, TAU); x.fill(); x.fillStyle = '#fffdf6'; x.beginPath(); x.ellipse(X, Y, r, r, 0, 0, TAU); x.fill();
    x.fillStyle = '#1b0d22'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${r * (n > 9 ? 1.16 : 1.42)}px "National Park","Avenir Next",system-ui,sans-serif`; x.fillText(String(n), X, Y + r * .06); if (n === 6 || n === 9) x.fillRect(X - r * .3, Y + r * .62, r * .6, r * .09);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Night over the stage: gas, stars, slow light, and the moon it all happens in front of. */
const night = (S) => new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: S, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: GLSL + `varying vec2 u;uniform float t,asp,dim,win;uniform vec2 pan,moon;uniform float mr;
float dots(vec2 p,float cut){vec2 i=floor(p);float r=h1(i);if(r<cut)return 0.;vec2 o=vec2(h1(i+3.),h1(i+7.))*.6+.2;float m=(r-cut)/(1.-cut),d=length(fract(p)-o);return smoothstep(.05+.1*m*m,0.,d)*(.4+.9*m)*(.65+.35*sin(t*(1.+r*2.)+r*70.));}
void main(){vec2 p=vec2((u.x-.5)*asp,u.y-.5);vec3 c=mix(vec3(.20,.045,.17),vec3(.03,.012,.07),smoothstep(-.35,.6,p.y+.08*sin(p.x*3.)));
vec2 q=p*2.1+pan*.6;float w=f2(q+t*.012),g=f2(q*1.9+w*1.6);c+=vec3(.62,.12,.36)*smoothstep(.42,.9,g)*.42+vec3(.24,.16,.62)*smoothstep(.45,.95,f2(q*2.6-w))*.34;
float s=dots((p+pan*.35)*13.,.9)+dots((p+pan*.25)*24.,.9)*.7+dots((p+pan*.15)*44.,.9)*.45;c+=vec3(1.,.95,.97)*s*(.5+.5*smoothstep(-.3,.2,p.y));
for(int i=0;i<4;i++){float f=float(i);float a=.42*sin(t*.23+f*1.9)+(f-1.5)*.30;vec2 o=p-vec2((f-1.5)*.32,-.62);float k=o.x*cos(a)-o.y*sin(a),l=o.x*sin(a)+o.y*cos(a);float b=smoothstep(.020+l*.15,0.,abs(k))*smoothstep(0.,.12,l)*exp(-l*1.5);c+=mix(vec3(1.,.55,.75),vec3(.6,.7,1.),mod(f,2.))*b*(.20+.38*win)*(1.-dim*.8);}
vec2 m=(p-moon)/mr;float d=length(m);if(d<1.){vec2 z=m*(1.+.22*d*d);float k=f2(z*1.7+3.)*.65+f2(z*4.3+9.)*.35,cr=0.;for(int i=0;i<2;i++){float f=float(i);vec2 cc=z*(2.1+f*2.9)+f*7.1+2.3,id=floor(cc);if(h1(id+f*3.)<.52)continue;vec2 oo=vec2(h1(id+f),h1(id+5.+f))*.3+.35;float rr=.10+.20*h1(id+9.);vec2 dd=fract(cc)-oo;float e=length(dd)/rr;cr+=(smoothstep(1.25,1.,e)*smoothstep(.72,1.,e)*.5*(.6+dot(dd/rr,vec2(-.5,.5)))-smoothstep(1.,.2,e)*.22)*(1.-f*.35);}
float lit=.50+.46*dot(vec3(m,sqrt(1.-d*d)),normalize(vec3(-.45,.5,.75)));vec3 mc=mix(vec3(1.,.90,.70),vec3(.86,.62,.56),smoothstep(.36,.66,k))*(lit+cr*.26);c+=vec3(1.,.72,.56)*.34*(1.-dim*.55);c=mix(c,mc*vec3(1.06,.98,.90)*(1.-dim*.5),smoothstep(1.,.988,d));}
else c+=vec3(1.,.72,.56)*exp(-(d-1.)*3.2)*(.34+.3*win)*(1.-dim*.55);
c*=1.-dim*.45;float v=length((u-.5)*vec2(.85,1.));c*=1.1-.75*v*v;c+=(h1(u*917.+t)-.5)*.012;gl_FragColor=vec4(c,1.);}` }));

/** Soft boxes round it, so there's something for the brass and the glass to show. */
function lighting(gl, scene) {
  const s = new T.Scene(), box = (c, k, p, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color('#1a0820'); box('#fff0d6', 9, [-4, 4, 4], 3.2, 2.4); box('#ff7ab4', 4, [6, 1, 1], 2, 6); box('#7a9cff', 4, [-6, 1, -2], 2, 6); box('#ffffff', 5, [0, 7, 0], 5, 1.6); box('#ffd9a0', 3, [2, .6, 7], 4, 1.2); box('#5a1c48', 1.4, [0, -4, 0], 12, 12); for (let i = 0; i < 9; i++) box('#ffd28a', 14, [Math.sin(i / 9 * TAU) * 6, 3.4, Math.cos(i / 9 * TAU) * 6], .5, .5);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .02).texture; pm.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); scene.environmentIntensity = .8;
}
const tubeOf = (pts, r, n, k = 7) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), n, r, k);

/** Null when they'd gone before it was ready. `hear(kind, n)` is a sound, `step` how far along it is. */
export async function makeBalls(canvas, { n = 16, k = 5, easy = false, hear = () => {}, step, stop } = {}) {
  const gl = new T.WebGLRenderer({ canvas, antialias: !easy, powerPreference: 'high-performance' }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = !easy; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(33, 1, .1, 60), px = { value: 300 }, S = { t: { value: 0 }, asp: { value: 1 }, dim: { value: 0 }, win: { value: 0 }, pan: { value: new T.Vector2() }, moon: { value: new T.Vector2(0, .1) }, mr: { value: .3 } }; const keep = steady(gl, canvas, easy ? 1.25 : 2);
  const sky = night(S); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky); lighting(gl, scene);
  const key = new T.SpotLight('#ffe9c8', 95, 16, .5, .6, 1.6); key.position.set(-2.6, 6.4, 4.6); key.target.position.set(0, 1, .4); key.castShadow = !easy; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 5; const rim = new T.DirectionalLight('#ff8ac0', 1.5), rim2 = new T.DirectionalLight('#8aa8ff', 1.3); rim.position.set(4, 3, -4); rim2.position.set(-4, 2, -4); const inside = new T.PointLight('#ffd9a0', 2.4, 3.4, 1.6); inside.position.copy(C).y -= .75; const cupLight = new T.PointLight('#ffd98a', 0, 2.4, 1.6); scene.add(key, key.target, rim, rim2, inside, cupLight);
  const brass = new T.MeshStandardMaterial({ color: '#f0b048', roughness: .2, metalness: 1 }), dark = new T.MeshStandardMaterial({ color: '#5a0f2c', roughness: .22, metalness: .25 }), deep = new T.MeshStandardMaterial({ color: '#2a0a24', roughness: .3, metalness: .4 }), steel = new T.MeshStandardMaterial({ color: '#e6dcea', roughness: .16, metalness: 1 }), rail = new T.MeshStandardMaterial({ color: '#ffc866', roughness: .16, metalness: 1, emissive: '#ff9a2a', emissiveIntensity: .12 });
  const add = (g, m, x = 0, y = 0, z = 0, o = scene, s = true) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = s; q.receiveShadow = true; o.add(q); return q; }, lathe = (p, m, seg = 64) => add(new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), seg), m);

  // ---- the stand ----
  add(new T.CircleGeometry(5.4, 72), new T.MeshStandardMaterial({ color: '#24081e', roughness: .2, metalness: .55 }), 0, 0, 0, scene, false).rotation.x = -PI / 2; const edge = add(new T.TorusGeometry(2.62, .028, 8, 96), brass, 0, .012, .35, scene, false); edge.rotation.x = -PI / 2;
  lathe([[0, .02], [1.12, .02], [1.16, .05], [1.16, .16], [1.1, .2], [1.02, .22], [.98, .3], [.94, .52], [.7, .6], [.62, .66], [0, .66]], dark); for (const [r, y, t] of [[1.165, .105, .03], [1.0, .235, .022], [.955, .5, .02], [.66, .63, .03]]) add(new T.TorusGeometry(r, t, 10, 72), brass, 0, y, 0).rotation.x = PI / 2;
  lathe([[.62, .64], [.56, .72], [.44, .8], [.4, .88], [.46, .94]], brass); const grill = add(new T.CylinderGeometry(.4, .36, .05, 32), deep, 0, .86, 0); void grill; for (let i = -3; i <= 3; i++) add(new T.BoxGeometry(.02, .02, .66), steel, i * .09, .9, 0, scene, false);
  // Bulbs round the base, chasing.
  const BN = 26, bulbAt = Array.from({ length: BN }, (_, i) => { const a = i / BN * TAU; return V(Math.sin(a) * 1.175, .105, Math.cos(a) * 1.175); }), bulbM = Array.from({ length: BN }, () => new T.Color()), bulbs = new T.InstancedMesh(new T.SphereGeometry(.036, 10, 8), new T.MeshBasicMaterial({ toneMapped: false }), BN); { const m = new T.Matrix4(); bulbAt.forEach((p, i) => { m.makeTranslation(p.x * 1.015, p.y, p.z * 1.015); bulbs.setMatrixAt(i, m); bulbs.setColorAt(i, bulbM[i].set('#ffd98a')); }); } scene.add(bulbs);

  // ---- the drum ----
  const shell = (side, k2) => new T.ShaderMaterial({ side, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { g: { value: 1 }, hot: { value: 0 } }, vertexShader: 'varying vec3 n,v,w;void main(){n=normalize(normalMatrix*normal);w=normal;vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: `varying vec3 n,v,w;uniform float g,hot;void main(){vec3 N=normalize(n)*${side === T.BackSide ? '-1.' : '1.'},V=normalize(v);float f=pow(1.-max(0.,dot(N,V)),2.7);vec3 r=reflect(-V,N);float a=smoothstep(.90,.985,dot(r,normalize(vec3(-.55,.62,.55)))),b=smoothstep(.955,.99,dot(r,normalize(vec3(.72,.2,.62))))*.5,s=smoothstep(.02,.0,abs(r.x*.9+r.y*.35-.62))*smoothstep(.1,.5,r.y)*.22;vec3 c=mix(vec3(1.,.72,.82),vec3(.72,.82,1.),smoothstep(-.6,.6,w.x))*f*.5+vec3(1.,.97,.92)*(a*.62+b+s);c+=vec3(1.,.66,.3)*hot*(f*.7+.03);gl_FragColor=vec4(c*${k2.toFixed(2)}*g,1.);}` });
  const inner = new T.Mesh(new T.SphereGeometry(1.02, 56, 40), shell(T.BackSide, .32)), outer = new T.Mesh(new T.SphereGeometry(1.035, 64, 48), shell(T.FrontSide, 1)); inner.position.copy(C); outer.position.copy(C); inner.renderOrder = 1; outer.renderOrder = 6; scene.add(inner, outer);
  const hoop = add(new T.TorusGeometry(1.06, .026, 10, 96), brass, C.x, C.y, C.z); hoop.rotation.y = PI / 2 + .5; for (const [y, r] of [[-.86, .56], [.86, .56]]) add(new T.TorusGeometry(r, .034, 10, 64), brass, 0, C.y + y, 0).rotation.x = PI / 2;
  // What stirs them: two brass loops, turning.
  const stir = new T.Group(); stir.position.copy(C); for (const a of [0, PI / 2]) { const l = add(new T.TorusGeometry(.88, .012, 6, 64), brass, 0, 0, 0, stir); l.rotation.y = a; } scene.add(stir);
  // The way out: a collar, and a glass tube with rings round it.
  add(new T.CylinderGeometry(.3, .4, .12, 40, 1, true), brass, 0, 2.77, 0); add(new T.TorusGeometry(.27, .03, 10, 40), brass, 0, 2.84, 0).rotation.x = PI / 2; const tubeM = shell(T.FrontSide, .9), pipe = new T.Mesh(new T.CylinderGeometry(.235, .235, .56, 36, 1, true), tubeM); pipe.position.set(0, 3.1, 0); pipe.renderOrder = 6; scene.add(pipe); for (const y of [2.98, 3.2, 3.38]) add(new T.TorusGeometry(.245, .016, 8, 40), brass, 0, y, 0).rotation.x = PI / 2;
  // ---- the crescent on top of it all ----
  { const s = new T.Shape(); s.absarc(0, 0, .3, PI * .32, PI * 1.68, false); s.absarc(.13, 0, .235, PI * 1.62, PI * .38, true); const g = new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 4, curveSegments: 40 }); g.center(); const q = add(g, new T.MeshStandardMaterial({ color: '#ffd76a', roughness: .24, metalness: .9, emissive: '#ffb02a', emissiveIntensity: .5 }), 0, 4.08, -.32); q.rotation.z = .3; q.userData.crest = true; scene.userData.crest = q; add(new T.CylinderGeometry(.018, .026, .36, 10), brass, 0, 3.72, -.32); add(new T.CylinderGeometry(.03, .045, 3.5, 14), brass, 0, 1.85, -1.62).rotation.x = 0; }

  // ---- the rails ----
  const gapX = Math.min(.5, 2.3 / k), cupY = .5, cupZ = 1.92, slotX = (j) => (j - (k - 1) / 2) * gapX, TURNS = 1.62, helix = []; helix.push(V(0, 2.95, 0), V(0, 3.24, 0), V(0, 3.46, -.1), V(0, 3.56, -.42)); const H0 = PI, H1 = PI + TAU * TURNS; for (let i = 1; i <= 26; i++) { const u = i / 26, a = H0 + (H1 - H0) * u, r = mix(.72, 1.5, out(Math.min(1, u * 3.2))); helix.push(V(Math.sin(a) * r, mix(3.5, 1.02, u ** .96), Math.cos(a) * r)); } const last = helix.at(-1); helix.push(V(1.62, .82, mix(last.z, cupZ, .62)), V(1.42, .74, cupZ - .02), V(1.14, .705, cupZ));
  const way = new T.CatmullRomCurve3(helix, false, 'centripetal'), LONG = 220, FR = Array.from({ length: LONG + 1 }, (_, i) => { const p = way.getPointAt(i / LONG), d = way.getTangentAt(i / LONG); return { p, d }; });
  { const L = [], Rr = [], up = V(0, 1, 0), side = V(); for (let i = Math.round(LONG * .115); i <= LONG; i++) { const { p, d } = FR[i]; side.crossVectors(d, up); if (side.lengthSq() < .05) side.set(1, 0, 0); side.normalize(); const low = p.clone().addScaledVector(up, -R * .72); L.push(low.clone().addScaledVector(side, R * .7)); Rr.push(low.clone().addScaledVector(side, -R * .7)); if (i % 11 === 0) { const g = add(new T.CylinderGeometry(.011, .011, R * 1.4, 6), brass, low.x, low.y - .012, low.z); g.quaternion.setFromUnitVectors(up, side); } } add(tubeOf(L, .02, 260), rail); add(tubeOf(Rr, .02, 260), rail);
    // Along the front to the far cup.
    const e = 1.14, w = slotX(0) - .24; for (const z of [-1, 1]) add(tubeOf([V(e, .705 - R * .72, cupZ + z * R * .7), V(0, .69 - R * .72, cupZ + z * R * .7), V(w, .675 - R * .72, cupZ + z * R * .7)], .02, 40), rail);
    for (const a of [.62, 2.52, 3.76, 5.66]) { const x = Math.sin(a) * 1.72, z = Math.cos(a) * 1.72; add(new T.CylinderGeometry(.022, .032, 2.55, 10), brass, x, 1.27, z); add(new T.SphereGeometry(.055, 16, 12), brass, x, 2.58, z); } }
  // ---- the cups ----
  const bar = new T.Shape(); { const w = gapX * k / 2 + .2, h = .2; bar.moveTo(-w + .1, -h); bar.lineTo(w - .1, -h); bar.quadraticCurveTo(w, -h, w, -h + .1); bar.lineTo(w, h - .1); bar.quadraticCurveTo(w, h, w - .1, h); bar.lineTo(-w + .1, h); bar.quadraticCurveTo(-w, h, -w, h - .1); bar.lineTo(-w, -h + .1); bar.quadraticCurveTo(-w, -h, -w + .1, -h); } const plinth = add(new T.ExtrudeGeometry(bar, { depth: .4, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 4 }), dark, 0, .21, cupZ - .2); void plinth; { const w = gapX * k / 2 + .17; for (const y of [.075, .345]) add(new T.CylinderGeometry(.011, .011, w * 2, 6), brass, 0, y, cupZ + .238).rotation.z = PI / 2; }
  const rings = Array.from({ length: k }, (_, j) => { add(new T.CylinderGeometry(.17, .12, .1, 30), brass, slotX(j), .45, cupZ); const m = new T.MeshStandardMaterial({ color: '#3a1420', roughness: .3, metalness: .6, emissive: '#ffb52e', emissiveIntensity: .1 }), q = add(new T.TorusGeometry(.18, .022, 10, 40), m, slotX(j), .5, cupZ, scene, false); q.rotation.x = PI / 2; const face = add(new T.CircleGeometry(.075, 24), new T.MeshStandardMaterial({ color: '#2a0a1c', emissive: '#ffb52e', emissiveIntensity: .1, roughness: .4 }), slotX(j), .21, cupZ + .24, scene, false); return { m, f: face.material, k: 0, c: new T.Color('#ffb52e') }; });

  // ---- the balls ----
  const geo = new T.SphereGeometry(R, easy ? 26 : 34, easy ? 18 : 24), balls = Array.from({ length: n }, (_, i) => { const m = new T.MeshPhysicalMaterial({ map: skin(i + 1, easy ? 256 : 384), roughness: .28, clearcoat: easy ? 0 : 1, clearcoatRoughness: .06, envMapIntensity: .9 }), o = new T.Mesh(geo, m); o.castShadow = o.receiveShadow = true; scene.add(o); return { n: i + 1, o, v: V(), w: V(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), p: V(), free: false, ride: null, from: V(), q: new T.Quaternion(), pull: 0 }; });
  const spot = (i) => { const a = i * 2.4, r = .52 * Math.sqrt((i + .5) / n); return V(Math.sin(a) * r, 0, Math.cos(a) * r); };
  // ---- light in the air ----
  const L = glows(520, px), bits = []; scene.add(L.o); const spark = (p, c, m, { v = 1, up = 0, life = 1, size = .07, g = 1.6 } = {}) => { for (let i = 0; i < m && bits.length < 420; i++) { const a = rnd(0, TAU), y = rnd(-1, 1), q = Math.sqrt(1 - y * y), s = v * rnd(.35, 1); bits.push({ x: p.x, y: p.y, z: p.z, a: Math.cos(a) * q * s, b: y * s + up, c: Math.sin(a) * q * s, t: 0, l: life * rnd(.6, 1.2), k: Array.isArray(c) ? c[i % c.length] : c, s: size * rnd(.6, 1.3), g }); } };
  const PN = easy ? 90 : 190, paper = new T.InstancedMesh(new T.PlaneGeometry(.075, .11), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .55, metalness: .1 }), PN), fl = Array.from({ length: PN }, () => ({ p: V(0, -9, 0), v: V(), r: V(), s: V(), on: 0 })); for (let i = 0; i < PN; i++) paper.setColorAt(i, new T.Color(HUES[i % HUES.length])); paper.frustumCulled = false; scene.add(paper); const pm4 = new T.Matrix4(), pq = new T.Quaternion(), pe = new T.Euler(), one3 = V(1, 1, 1);
  const party = () => fl.forEach((f, i) => { const s = i % 2 ? 1 : -1; f.on = 1; f.p.set(s * 2.3, .4, .9); f.v.set(-s * rnd(.5, 3.1), rnd(3.6, 7.2), rnd(-1.2, 1.4)); f.r.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); f.s.set(rnd(-9, 9), rnd(-9, 9), rnd(-6, 6)); });
  const dust = Array.from({ length: 46 }, () => ({ x: rnd(-2.6, 2.6), y: rnd(0, 4), z: rnd(-2, 2.6), s: rnd(.4, 1), h: rnd(0, TAU) }));
  const flash = add(new T.RingGeometry(.86, 1, 60), new T.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), 0, 0, 0, scene, false); let fk = 1; const pulse = (p, c, flat) => { flash.position.copy(p); flash.rotation.x = flat ? -PI / 2 : 0; flash.material.color.set(c); fk = 0; };

  // ---- going round ----
  let t = 0, air = .5, airTo = .5, slow = 1, slowTo = 1, clack = 0, nextClatter = 0; const tmp = V(), tmp2 = V(), qa = new T.Quaternion(), axis = V();
  const toss = (dt) => {
    const live = balls.filter((b) => b.free), wind = air, G = 7.2;
    for (const b of live) {
      const x = b.p.x - C.x, y = b.p.y - C.y, z = b.p.z - C.z, d = Math.hypot(x, z); b.v.y -= G * dt;
      if (wind > .02) {
        // Up the middle in a rush, over the top, down the sides and back in along the bottom, with a bit of a turn to it.
        const e = d || .001, jet = Math.max(0, 1 - d / .6) * Math.max(0, .8 - y) * wind, low = clamp((-y - .05) * 2.4), high = clamp((y - .1) * 2.2), way = (high * 9 - low * 17) * wind;
        b.v.y += jet * 62 * dt * rnd(.3, 1.7); b.v.x += (x / e * way - z * 1.7 * wind + rnd(-1, 1) * 13 * wind) * dt; b.v.z += (z / e * way + x * 1.7 * wind + rnd(-1, 1) * 13 * wind) * dt; if (y > .45) b.v.y -= 6 * wind * dt;
      }
      if (b.pull) { b.v.x += (-x * 26 - b.v.x * 5) * dt * b.pull; b.v.z += (-z * 26 - b.v.z * 5) * dt * b.pull; b.v.y += (24 * (1.0 - y)) * dt * b.pull; }
      const f = Math.exp(-.42 * dt); b.v.multiplyScalar(f); const s = b.v.length(); if (s > 5.2) b.v.multiplyScalar(5.2 / s); b.p.addScaledVector(b.v, dt); b.w.multiplyScalar(Math.exp(-.7 * dt)); if (b.w.lengthSq() > 1e-4) { const wl = b.w.length(); qa.setFromAxisAngle(axis.copy(b.w).divideScalar(wl), Math.min(.6, wl * dt)); b.q.premultiply(qa); }
      tmp.copy(b.p).sub(C); const r = tmp.length(), lim = 1.01 - R; if (r > lim) { tmp.divideScalar(r); b.p.copy(C).addScaledVector(tmp, lim); const vn = b.v.dot(tmp); if (vn > 0) { b.v.addScaledVector(tmp, -1.62 * vn); clack = Math.max(clack, vn); tmp2.crossVectors(tmp, b.v).divideScalar(R); b.w.lerp(tmp2.negate(), .3); } }
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; tmp.subVectors(b.p, a.p); const d = tmp.length() || .001, o = R * 2 - d; if (o <= 0) continue; tmp.divideScalar(d); a.p.addScaledVector(tmp, -o / 2); b.p.addScaledVector(tmp, o / 2); const vn = tmp2.subVectors(b.v, a.v).dot(tmp); if (vn < 0) { a.v.addScaledVector(tmp, vn * .93); b.v.addScaledVector(tmp, -vn * .93); clack = Math.max(clack, -vn); } }
  };
  // ---- a ball on its way ----
  const faceUs = new T.Quaternion(); // One of the two numbers, towards whoever's watching.
  const ride = (b, u, dt) => {
    const r = b.ride, j = r.j; let to;
    if (u < .13) { const e = ease(u / .13); to = tmp.lerpVectors(b.from, FR[0].p, e); }
    else if (u < .8) { const s = (u - .13) / .67, q = s < .2 ? .115 * (s / .2) ** .9 : .115 + .885 * (((s - .2) / .8) ** 1.22), f = q * LONG, i = Math.min(LONG - 1, Math.floor(f)); to = tmp.lerpVectors(FR[i].p, FR[i + 1].p, f - i); }
    else if (u < .92) { const s = out((u - .8) / .12), x0 = 1.14; to = tmp.set(mix(x0, slotX(j), s), .705 - .03 * s, cupZ); }
    else { const s = (u - .92) / .08, h = cupY + .13; to = tmp.set(slotX(j), mix(.675, h, out(Math.min(1, s))) + Math.sin(Math.min(1, s) * PI) * .09, cupZ); }
    const go = tmp2.subVectors(to, b.p), far = go.length(); if (far > .0005 && u < .92) { axis.crossVectors(V(0, 1, 0), go); if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0); qa.setFromAxisAngle(axis.normalize(), Math.min(1.2, far / R)); b.q.premultiply(qa); } b.p.copy(to);
    const k2 = clamp((u - .8) / .2); if (k2 > 0) b.q.slerp(faceUs, u >= 1 ? 1 : 1 - (1 - k2) ** (dt * 40)); b.o.scale.setScalar(mix(1, 1.16, out(k2)));
    if (u > .1 && u < .92) spark(b.p, [hue(b.n), '#fff0c0'], 1, { v: .16, life: .55, size: .075, g: .3 });
  };
  const free = (b, p, v) => { b.free = true; b.ride = null; b.o.scale.setScalar(1); if (p) b.p.copy(p); if (v) b.v.copy(v); };
  /** Everybody in, from wherever they are: dropped in at the top, one behind another. */
  const pour = { at: -1, list: [] }; const fill = (list, secs) => { pour.at = t; pour.list = list.map((b, i) => ({ b, t: i / Math.max(1, list.length) * secs, from: b.p.clone(), done: false })); };
  const filling = () => { if (pour.at < 0) return; let left = 0; for (const q of pour.list) { if (q.done) continue; const u = (t - pour.at - q.t) / .55; if (u < 0) { left++; if (!q.b.o.visible) continue; continue; } q.b.o.visible = true; if (u >= 1) { q.done = true; free(q.b, V(rnd(-.12, .12), C.y + .62, rnd(-.12, .12)), V(rnd(-.4, .4), -2.2, rnd(-.4, .4))); continue; } left++; const p = q.b.p; p.lerpVectors(q.from, V(0, C.y + .7, 0), ease(u)); p.y += Math.sin(u * PI) * (q.from.y > 3 ? .1 : 1.7); q.b.w.set(5, 3, 0); qa.setFromAxisAngle(axis.set(.8, .6, 0), .14); q.b.q.premultiply(qa); q.b.o.scale.setScalar(mix(q.b.o.scale.x, 1, .2)); } if (!left) pour.at = -1; };

  // ---- where it's watched from ----
  const SHOT = { idle: [0, 2.05, 9.4, 0, 1.92, 0], drum: [.5, 2.1, 7.5, 0, 1.66, 0], ride: [.4, 2.5, 8.6, 0, 1.85, .2], cup: [0, 1.75, 7.0, 0, 1.06, 1.2], tense: [-.3, 1.65, 7.9, 0, 1.6, 0], win: [0, 1.9, 8.8, 0, 1.8, .3] }; let shot = 'idle', sway = 1; const eye = V(0, 2, 8), look = V(0, 1.9, 0), ev = V(), lv = V(), wantE = V(), wantL = V();
  const frame = (dt, hard) => {
    const s = SHOT[shot], a = cam.aspect, wide = Math.max(1, .8 / a), hit = Math.sin(t * .31) * .22 * sway; wantL.set(s[3], s[4], s[5]); const on = balls.find((b) => b.ride && b.ride.u < .97); if (shot === 'ride' && on) wantL.lerp(on.p, .34);
    wantE.set(s[0], s[1], s[2]).sub(wantL); const d = wantE.length() * wide * (a > 1.15 ? .92 : 1); wantE.normalize().applyAxisAngle(axis.set(0, 1, 0), hit + (shot === 'ride' && on ? clamp(on.p.x * .1, -.2, .2) : 0)).multiplyScalar(d).add(wantL); wantE.y += Math.sin(t * .47) * .05;
    if (hard) { eye.copy(wantE); look.copy(wantL); ev.set(0, 0, 0); lv.set(0, 0, 0); } else { const K = shot === 'win' ? 5 : 9; for (const [p, v, w] of [[eye, ev, wantE], [look, lv, wantL]]) { tmp.subVectors(w, p).multiplyScalar(K); v.addScaledVector(tmp, dt).multiplyScalar(Math.exp(-2 * Math.sqrt(K) * dt)); p.addScaledVector(v, dt); } }
    cam.position.copy(eye); cam.lookAt(look); const m = tmp.set(0, 2.55, -7).project(cam); S.moon.value.set(m.x * .5 * a, m.y * .5); S.mr.value = .5 * 3.0 / (Math.tan(cam.fov * PI / 360) * eye.distanceTo(tmp2.set(0, 2.55, -7))) * 1; S.pan.value.set(eye.x * .05, eye.y * .05);
  };

  // ---- the show ----
  let show = null; const D = { dim: 0, win: 0, hot: 0 };
  /** Everything that happens, with when. A late one catches up on them all without a sound. */
  const plan = ({ draws, beats, onCall, onSay, onDone }) => { const E = [];
    const at = (s, f) => E.push([s, f]);
    draws.forEach((d, g) => { const b = beats[g], nums = d.nums;
      at(b.start, (q) => { onCall?.(g, []); if (g) { onSay?.(''); const list = balls.filter((x) => !x.free || x.ride); list.forEach((x) => { x.ride = null; x.free = false; }); fill(list, Math.min(.5, b.picks[0] - b.start - .6)); if (!q) hear('clatter', 1); } D.win = 0; D.dim = 0; rings.forEach((r) => { r.to = 0; }); airTo = 1; slowTo = 1; shot = 'drum'; });
      nums.forEach((x, j) => { const lastOne = j === nums.length - 1 && j > 0, s = b.ride / 2.7;
        if (lastOne) { at(b.picks[j] - 3.0 * s, (q) => { shot = 'tense'; D.dim = 1; slowTo = .42; onSay?.('One ball to go'); if (!q) hear('heartbeat', 3 * s); });
          // One thinks about it, and doesn't.
          at(b.picks[j] - 1.7 * s, () => { const c = balls.filter((o) => o.free && o.n !== x).sort((o, p) => p.p.y - o.p.y)[0]; if (c) { c.pull = 1.5; show.tease = c; } }); at(b.picks[j] - .95 * s, (q) => { if (show.tease) { show.tease.pull = 0; show.tease.v.y = -1.4; show.tease = null; if (!q) hear('peg', .2); } }); }
        at(b.picks[j] - .38 * s, () => { const o = balls[x - 1]; if (o.free) o.pull = 1.9; });
        at(b.picks[j], (q) => { const o = balls[x - 1]; o.pull = 0; o.free = false; if (pour.at >= 0) for (const w of pour.list) if (w.b === o) w.done = true; o.o.visible = true; o.from.copy(o.p); o.ride = { j, at: b.picks[j], long: b.ride, u: 0 }; slowTo = 1; if (!lastOne) shot = 'ride'; else { shot = 'ride'; D.dim = .75; } D.hot = 1; pulse(V(0, 2.86, 0), hue(x), true); if (!q) { hear('suck'); hear('rolling', b.ride * .8); } });
        at(b.picks[j] + b.ride * .78, () => { shot = 'cup'; });
        at(b.picks[j] + b.ride, (q) => { const r = rings[j]; r.to = 1; r.c.set(hue(x)); cupLight.color.set(hue(x)); cupLight.position.set(slotX(j), .95, cupZ + .4); cupLight.userData.k = 1; const p = V(slotX(j), cupY + .13, cupZ); pulse(p, hue(x)); if (!q) { spark(p, [hue(x), '#fff3c8', '#ffd23f'], 34, { v: 1.3, up: .8, life: .8, size: .08 }); hear('cup', j); } onCall?.(g, nums.slice(0, j + 1)); onSay?.(nums.slice(0, j + 1).join('  ')); if (!lastOne) setBack = b.picks[j] + b.ride + .55 * s; }); });
      at(b.named, (q) => { onSay?.(d.name ? 'Winner' : 'Nobody left holds those', d.name ?? undefined); D.dim = 0; if (d.name) { D.win = 1; shot = 'win'; airTo = .9; if (!q) { party(); hear('win'); hear('popper'); hear('claps', 3.2); for (let j = 0; j < nums.length; j++) spark(V(slotX(j), cupY + .2, cupZ), [hue(nums[j]), '#ffe28a'], 24, { v: 1.8, up: 1.6, life: 1.4, size: .1 }); } } else if (!q) hear('thud'); }); });
    at(beats.at(-1).end, () => onDone?.()); return E.sort((a, b) => a[0] - b[0]);
  }; let setBack = Infinity;
  const tick = (dt) => {
    if (show) { const c = show.clock(); if (c < 0 && c > -4 && !show.woke) { show.woke = true; airTo = .85; shot = 'drum'; hear('clatter', 3.2); } while (show.i < show.plan.length && show.plan[show.i][0] <= c) { const [at, f] = show.plan[show.i++]; const w = show; f(c - at > .5); if (show !== w) break; } if (c > setBack) { setBack = Infinity; shot = 'drum'; } show && balls.forEach((b) => { if (b.ride) { b.ride.u = clamp((c - b.ride.at) / b.ride.long); ride(b, b.ride.u, dt); } }); }
    t += dt; S.t.value = t; air += (airTo - air) * (1 - Math.exp(-dt * 2)); slow += (slowTo - slow) * (1 - Math.exp(-dt * 4)); filling(); clack = 0; const pd = Math.min(.05, dt) * slow; for (let i = 0; i < 3; i++) toss(pd / 3);
    if (show && show.clock() > 0 && t > nextClatter && air > .6 && slow > .7 && clack > .6) { nextClatter = t + 2.1; hear('clatter', 2.4); }
    for (const b of balls) { b.o.position.copy(b.p); b.o.quaternion.copy(b.q); } stir.rotation.y += dt * (.3 + air * 2.2) * slow; stir.rotation.x = Math.sin(t * .5) * .2;
    const S1 = 1 - Math.exp(-dt * 3); S.dim.value += (D.dim - S.dim.value) * S1; S.win.value += (D.win - S.win.value) * S1; D.hot *= Math.exp(-dt * 2.2); const dk = S.dim.value; key.intensity = 95 * (1 - dk * .45); inside.intensity = 2.4 + dk * 3.4 + D.hot * 4; scene.environmentIntensity = .8 * (1 - dk * .42); outer.material.uniforms.hot.value = D.hot * .6 + dk * .2 * (1 + Math.sin(t * 6.4)); tubeM.uniforms.hot.value = D.hot + dk * .25; cupLight.userData.k = (cupLight.userData.k ?? 0) * Math.exp(-dt * 1.1); cupLight.intensity = cupLight.userData.k * 5;
    rings.forEach((r) => { r.k += ((r.to ?? 0) - r.k) * (1 - Math.exp(-dt * 7)); r.m.emissive.copy(r.c); r.f.emissive.copy(r.c); r.m.emissiveIntensity = .12 + r.k * (1.5 + .5 * Math.sin(t * 5) * S.win.value); r.f.emissiveIntensity = .15 + r.k * 1.6; if (!r.to && r.k < .05) r.c.set('#ffb52e'); });
    const chase = S.win.value > .3 ? 9 : 3 + air * 4; for (let i = 0; i < BN; i++) { const k2 = S.win.value > .3 ? ((i + Math.floor(t * 6)) % 2 ? 1 : .2) : .25 + .75 * Math.max(0, Math.sin(i / BN * TAU * 4 - t * chase)) ** 3; bulbs.setColorAt(i, bulbM[i].set('#ffdb8a').multiplyScalar((.25 + k2 * 1.5) * (1 - dk * .5))); bulbAt[i].k = k2 * (1 - dk * .5); } bulbs.instanceColor.needsUpdate = true;
    const crest = scene.userData.crest; crest.rotation.y = Math.sin(t * .7) * .5; crest.material.emissiveIntensity = .45 + S.win.value * .9;
    // Everything soft and bright, in one go.
    let g = 0; for (let i = 0; i < BN; i++) { const p = bulbAt[i]; if (p.z > -.5) L.put(g++, p.x * 1.03, p.y, p.z * 1.03, .3, '#ffb84a', p.k * .55); } for (const q of dust) L.put(g++, q.x + Math.sin(t * .2 + q.h) * .3, (q.y + t * .05 * q.s) % 4.2, q.z, .035 * q.s, '#ffd9b0', .35 + .35 * Math.sin(t * q.s + q.h)); L.put(g++, crest.position.x, crest.position.y, crest.position.z - .1, 1.5, '#ffb84a', .3 + S.win.value * .3); for (const b of balls) if (b.ride && b.ride.u < .95 && b.ride.u > .05) L.put(g++, b.p.x, b.p.y, b.p.z, .95, hue(b.n), .5);
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; if (b.t > b.l) { bits.splice(i, 1); continue; } b.b -= b.g * dt; b.x += b.a * dt; b.y += b.b * dt; b.z += b.c * dt; if (b.y < .03) { b.y = .03; b.b *= -.4; } const k2 = 1 - b.t / b.l; L.put(g++, b.x, b.y, b.z, b.s * (.5 + k2 * .5), b.k, k2 * 1.2); } L.draw(g);
    if (fk < 1) { fk = Math.min(1, fk + dt * 1.9); flash.scale.setScalar(.2 + out(fk) * .75); flash.material.opacity = (1 - fk) ** 2 * .9; } flash.visible = fk < 1;
    let any = false; for (let i = 0; i < PN; i++) { const f = fl[i]; if (!f.on) continue; any = true; f.v.y -= 3.4 * dt; f.v.multiplyScalar(Math.exp(-1.15 * dt)); f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(t * 2 + i) * .25 * dt; f.r.addScaledVector(f.s, dt); if (f.p.y < .02) { f.p.y = .02; f.v.set(0, 0, 0); f.s.multiplyScalar(0); f.r.x = PI / 2; f.r.y = 0; } pe.set(f.r.x, f.r.y, f.r.z); pm4.compose(f.p, pq.setFromEuler(pe), one3); paper.setMatrixAt(i, pm4); } paper.visible = any; if (any) paper.instanceMatrix.needsUpdate = true;
  };
  faceUs.setFromEuler(new T.Euler(-.12, 0, 0));
  const size = () => { const q = keep.size(); if (q && (q.fresh || cam.aspect !== q.w / q.h)) { cam.aspect = q.w / q.h; cam.updateProjectionMatrix(); px.value = canvas.height / 2; S.asp.value = cam.aspect; } return q; };

  // They're all in to begin with, lying where they'd settle.
  balls.forEach((b, i) => { const s = spot(i); b.p.set(s.x, C.y - .45 + (i % 4) * .16, s.z); b.q.setFromEuler(new T.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))); free(b); }); paper.visible = true; size(); frame(0, true); tick(0);
  let dead = false, raf = 0, was = 0; const quit = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose?.(); } }); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); };
  if (!await warm(gl, scene, cam, { stop: () => dead || stop?.(), step })) { quit(); return null; }
  const loop = (now) => { if (dead) return; raf = requestAnimationFrame(loop); if (document.hidden || gl.getContext().isContextLost()) { was = 0; if (show && document.hidden) return; return; } const ms = was ? now - was : 16; was = now; keep.tick(ms); if (!size()) return; const dt = Math.min(.05, ms / 1000); tick(dt); frame(dt); gl.render(scene, cam); };
  raf = requestAnimationFrame(loop);
  return {
    /** `draws` and `beats` are the result and its timing, `clock` seconds since it starts (less than nothing while it counts down). */
    play(o) { show = { ...o, i: 0, plan: null }; show.plan = plan(o); setBack = Infinity; },
    /** Straight to the end. */ skip() { const o = show; show = null; o?.onDone?.(); },
    /** For tests: moves time along without waiting for it, and draws. */ run(secs, fps = 30) { cancelAnimationFrame(raf); size(); for (let i = 0; i < secs * fps; i++) { tick(1 / fps); frame(1 / fps); } gl.render(scene, cam); },
    peek: () => ({ shot, calls: gl.info.render.calls, tris: gl.info.render.triangles, k: keep.k, in: balls.filter((b) => b.free).length, lost: balls.filter((b) => b.free && b.p.distanceTo(C) > 1.05).length, nan: balls.some((b) => !Number.isFinite(b.p.x + b.p.y + b.p.z)), ys: balls.filter((b) => b.free).map((b) => +(b.p.y - C.y).toFixed(2)), cups: balls.filter((b) => b.ride?.u >= 1).map((b) => [b.ride.j, b.n]).sort((a, b) => a[0] - b[0]).map((q) => q[1]) }),
    dispose: quit,
  };
}
