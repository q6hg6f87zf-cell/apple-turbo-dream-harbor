// @ts-nocheck
// The mini Tyrone every member gets, from Brent's own model (public/world/mini.bin is his mini-tyronebot.glb, packed small).
// The body is his. Paint, hats, wings and the rest are built here, in code, around it.
import * as T from '../vendor/three.module.min.js';

const PI = Math.PI, col = (h) => new T.Color(h), U = { t: { value: 0 } };
let shapes = null;
/** The nine pieces of his model. Loaded once, shared by every mini on the page. */
const parts = () => shapes ??= fetch('/world/mini.bin').then(r => { if (!r.ok) throw new Error('mini ' + r.status); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n, out = {};
  for (const [k, [v, p, m, i, x]] of Object.entries(head)) {
    const q = new Int16Array(b, at + p, v * 4), w = new Int8Array(b, at + m, v * 4), P = new Float32Array(v * 3), N = new Float32Array(v * 3);
    for (let a = 0; a < v; a++) for (let c = 0; c < 3; c++) { P[a * 3 + c] = q[a * 4 + c] / 32767 * .25; N[a * 3 + c] = w[a * 4 + c] / 127; }
    const g = out[k] = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, at + x, i), 1)); g.userData.keep = true;
  }
  return out;
}).catch(e => { shapes = null; throw e; });

// ---- paint ----
const FIN = { candy: 0, matte: 1, pearl: 2, stripes: 3, camo: 4, steel: 5, carbon: 6, ice: 7, stars: 8, obsidian: 9, aurora: 10, gold: 11, lava: 12, moon: 13 };
const LOOK = { candy: [.32, 0, 1], matte: [.9, 0, 0], pearl: [.22, .15, 1], stripes: [.3, 0, 1], camo: [.75, 0, .1], steel: [.34, 1, 0], carbon: [.4, .3, 1], ice: [.08, 0, 1], stars: [.25, 0, 1], obsidian: [.12, .1, 1], aurora: [.25, 0, 1], gold: [.24, .85, .6], lava: [.7, 0, 0], moon: [.95, 0, 0] };
const NOISE = `float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.55+n3(p*2.1+3.)*.28+n3(p*4.3+7.)*.17;}`;
const COLOR = `#include <color_fragment>
vec3 o=vO*4.35;vec3 glowC=vec3(0.);float rk=1.,mk=1.;vec3 base=diffuseColor.rgb;
if(uF==2){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.6);base=mix(base,mix(base.brg,vec3(1.),.35),f*.85);}
else if(uF==3){float s=smoothstep(.02,0.,abs(abs(o.x)-.26)-.1);base=mix(base,uA,s);}
else if(uF==4){float a=f3(o*2.3),b=f3(o*2.7+9.);base*=.75;base=mix(base,base*.42,step(.52,a));base=mix(base,mix(base,vec3(.86,.82,.62),.55),step(.6,b));base=mix(base,vec3(.05,.06,.05),step(.66,f3(o*3.1+21.)));}
else if(uF==5){base=mix(base,vec3(.72,.75,.8),.62);rk=.75+.7*n3(vec3(o.x*3.,o.y*90.,o.z*3.));}
else if(uF==6){vec2 q=(abs(o.z)>.72?o.xy:abs(o.y)>.78?o.xz:o.zy)*15.;vec2 c=floor(q),f=fract(q);float w=mod(c.x+c.y,2.);float l=w<.5?sin(f.x*3.14159):sin(f.y*3.14159);base=mix(vec3(.012),mix(vec3(.10),base*.34,.6),l*l);}
else if(uF==7){float c=abs(n3(o*2.6)-.5);float k=smoothstep(.035,.0,c)+smoothstep(.02,.0,abs(n3(o*5.+4.)-.5))*.6;float f=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);base=mix(vec3(.42,.78,.96),base,.18);base=mix(base,vec3(1.),k*.7);glowC=vec3(.12,.42,.62)*f+vec3(.25,.5,.6)*k*.25;}
else if(uF==8){base=mix(vec3(.012,.018,.07),vec3(.12,.03,.22),f3(o*1.3));vec3 g=o*9.;vec3 id=floor(g);float r=h3(id);vec3 c=fract(g)-.5;float s=smoothstep(.22,.0,length(c+vec3(h3(id+3.)-.5,h3(id+5.)-.5,h3(id+8.)-.5)*.5))*step(.62,r);glowC=mix(vec3(1.),mix(uA,vec3(1.),.4),h3(id+2.))*s*(1.9+1.1*sin(t*2.+r*50.));glowC+=vec3(.16,.08,.42)*pow(f3(o*1.9+t*.03),3.)*1.6;}
else if(uF==9){float c=smoothstep(.022,.0,abs(f3(o*1.35+2.)-.5));base=mix(vec3(.008,.007,.012),base,c);glowC=diffuseColor.rgb*c*.45;}
else if(uF==10){float w=n3(o*1.1+vec3(0.,t*.12,t*.09));float b=pow(.5+.5*sin(o.y*5.+w*9.+t*.5),2.);vec3 c=mix(vec3(.05,1.,.55),vec3(.25,.35,1.),smoothstep(-.6,.8,o.y+w-.5));c=mix(c,vec3(1.,.2,.75),smoothstep(.6,1.3,o.y+w*.6));base=vec3(.01,.04,.09);glowC=c*b*.85+c*.06;}
else if(uF==11){base=vec3(1.,.66,.20);rk=.8+.6*n3(o*3.);glowC=vec3(.30,.13,.015)*(.6+.5*o.y);}
else if(uF==12){float a=n3(o*2.1+vec3(0.,-t*.06,0.)),b=abs(a-.5);float c=smoothstep(.11,.0,b);base=mix(vec3(.05,.03,.03),vec3(.14,.05,.03),n3(o*9.));glowC=mix(vec3(1.,.16,.01),vec3(1.,.75,.2),c*c)*c*(1.3+.4*sin(t*1.7+a*20.));}
else if(uF==13){float a=f3(o*3.);base=mix(vec3(.42,.42,.46),vec3(.86,.85,.83),a);base*=1.-.45*smoothstep(.16,.10,abs(n3(o*3.6+3.)-.42));}
diffuseColor.rgb=base;`;
function paint(finish, color, trim) {
  const f = LOOK[finish] ? finish : 'candy', [rough, metal, coat] = LOOK[f];
  const m = new T.MeshPhysicalMaterial({ color: col(color), roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: .14 });
  m.onBeforeCompile = s => {
    s.uniforms.uF = { value: FIN[f] }; s.uniforms.uA = { value: col(trim) }; s.uniforms.t = U.t;
    s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
    s.fragmentShader = 'varying vec3 vO;uniform int uF;uniform vec3 uA;uniform float t;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', COLOR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*rk,.04,1.);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glowC;');
  };
  m.customProgramCacheKey = () => 'mini'; m.userData.finish = f; return m;
}
const flat = (c, r = .5, m = 0, e = 0) => new T.MeshStandardMaterial({ color: col(c), roughness: r, metalness: m, ...(e ? { emissive: col(c), emissiveIntensity: e } : {}) });
const glow = (c, k = 1) => { const m = new T.MeshBasicMaterial({ color: col(c), toneMapped: false }); m.color.multiplyScalar(Math.min(k, 1.15)); return m; };

// ---- shapes to build with ----
const put = (g, m, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(...r); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); return o; };
const lathe = (pts, n = 40) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
const ball = (r, n = 24) => new T.SphereGeometry(r, n, Math.round(n * .7));
const tube = (pts, r, n = 24, k = 10) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, k);
const slab = (shape, d, bevel = .006) => { const g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 }); g.translate(0, 0, -d / 2); return g; };
const starS = (R, r = R * .46, n = 5) => { const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = PI / 2 + i * PI / n, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s.closePath(); return s; };
const heartS = (k) => { const s = new T.Shape(); s.moveTo(0, -.95 * k); s.bezierCurveTo(-1.35 * k, -.1 * k, -1.05 * k, .95 * k, -.45 * k, .85 * k); s.bezierCurveTo(-.15 * k, .8 * k, 0, .55 * k, 0, .4 * k); s.bezierCurveTo(0, .55 * k, .15 * k, .8 * k, .45 * k, .85 * k); s.bezierCurveTo(1.05 * k, .95 * k, 1.35 * k, -.1 * k, 0, -.95 * k); return s; };
const moonS = (k) => { const s = new T.Shape(); s.absarc(0, 0, k, PI * .32, PI * 1.68, false); s.absarc(.42 * k, 0, .82 * k, PI * 1.6, PI * .4, true); s.closePath(); return s; };
const boltS = (k) => { const s = new T.Shape(); [[.2, 1], [-.55, -.12], [-.05, -.12], [-.25, -1], [.55, .2], [.05, .2]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * k, y * k)); s.closePath(); return s; };

// ---- things to wear. Each hangs in its own group; `tick` moves it. ----
const HATS = {
  party: (g, c) => { const cone = new T.ConeGeometry(.085, .2, 40, 8), P = cone.attributes.position, a = new Float32Array(P.count * 3), [A, B] = [col(c.trim), col('#fff6e2')]; for (let i = 0; i < P.count; i++) { const k = Math.sin(Math.atan2(P.getZ(i), P.getX(i)) * 3 + P.getY(i) * 40) > 0 ? A : B; a.set([k.r, k.g, k.b], i * 3); } cone.setAttribute('color', new T.BufferAttribute(a, 3)); g.add(put(cone, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55 }), 0, .095), put(ball(.026), flat('#ffd66e', .8), 0, .2)); g.rotation.z = -.1; },
  toque: (g, c) => { const m = flat(c.trim, .95), k = lathe([[0, .165], [.05, .16], [.105, .135], [.145, .085], [.158, .02], [.158, 0]], 64), P = k.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), r = 1 + .03 * Math.sin(a * 22); P.setX(i, P.getX(i) * r); P.setZ(i, P.getZ(i) * r); } k.computeVertexNormals(); g.add(put(k, m), put(new T.TorusGeometry(.155, .027, 14, 64), flat('#fff3da', .95), 0, .014, 0, [PI / 2, 0, 0], [1, 1, 1.35]), put(ball(.045), flat('#fff3da', 1), 0, .19)); g.scale.set(1.12, 1, 1); },
  cowboy: (g, c) => { const m = flat('#8a5228', .72); m.side = T.DoubleSide; const brim = lathe([[.118, 0], [.16, -.006], [.21, .0], [.262, .012], [.264, .018], [.21, .008], [.16, .002], [.118, .008]], 72), P = brim.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, P.getY(i) + x * x * 1.75 - z * z * .55); P.setZ(i, z * 1.08); P.setX(i, x * .97); } brim.computeVertexNormals(); const top = lathe([[0, .13], [.05, .135], [.092, .125], [.108, .09], [.118, .02], [.122, 0]], 64), Q = top.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), z = Q.getZ(i), up = Math.max(0, (y - .06) / .075); Q.setX(i, x * (1 - up * (.16 + .34 * Math.max(0, z / .1)))); Q.setY(i, y - up * .034 * Math.exp(-x * x * 900) + up * Math.max(0, -z) * .08); } top.computeVertexNormals(); g.add(put(brim, m), put(top, m), put(new T.CylinderGeometry(.1215, .1235, .024, 64, 1, true), flat(c.trim, .5), 0, .017), put(slab(starS(.018), .004, .002), flat('#ffd27a', .25, 1), 0, .02, .126)); g.position.y += .012; },
  phones: (g, c) => { const a = flat(c.trim, .35), d = flat('#17121e', .7); g.position.set(0, 0, 0); g.add(put(new T.TorusGeometry(.262, .019, 14, 48, PI), a, 0, .02, 0, [0, 0, 0], [1, .93, 1])); for (const s of [-1, 1]) g.add(put(new T.CylinderGeometry(.082, .082, .05, 36), d, s * .262, 0, 0, [0, 0, PI / 2]), put(new T.CylinderGeometry(.066, .074, .03, 36), a, s * .298, 0, 0, [0, 0, -s * PI / 2]), put(new T.TorusGeometry(.044, .006, 8, 32), glow(c.glow, 1.2), s * .314, 0, 0, [0, PI / 2, 0])); },
  propeller: (g, c, tick) => { const cs = [c.trim, '#ff4f6e', '#3aa0ff', '#ffd23f']; for (let i = 0; i < 8; i++) g.add(put(new T.SphereGeometry(.13, 8, 14, i * PI / 4, PI / 4, 0, PI / 2), flat(cs[i % 4], .6))); g.add(put(new T.TorusGeometry(.13, .009, 8, 48), flat('#fff3da', .7), 0, .002, 0, [PI / 2, 0, 0]), put(new T.CylinderGeometry(.006, .006, .06), flat('#d9a34a', .3, 1), 0, .15)); const b = new T.Group(); b.position.y = .182; for (const s of [0, PI]) { const p = put(ball(.05, 16), flat('#ffd23f', .35), Math.cos(s) * .05, 0, Math.sin(s) * .05, [.5 * (s ? -1 : 1), -s, 0], [1.1, .1, .36]); b.add(p); } b.add(put(ball(.012, 12), flat('#ff4f6e', .4))); g.add(b); g.scale.set(1.12, .92, 1); tick.push((t) => { b.rotation.y = t * 9; }); },
  fox: (g) => { for (const s of [-1, 1]) { const e = new T.Group(), sh = (k) => { const p = new T.Shape(); p.moveTo(-.062 * k, 0); p.quadraticCurveTo(-.045 * k, .08 * k, 0, .135 * k); p.quadraticCurveTo(.05 * k, .08 * k, .062 * k, 0); p.closePath(); return p; }; e.add(put(slab(sh(1), .024, .01), flat('#e8702a', .8)), put(slab(sh(.62), .01, .004), flat('#fff0dc', .9), 0, .008, .02), put(ball(.02, 14), flat('#2a1410', .8), 0, .132, 0, [0, 0, 0], [.8, 1.1, .9])); e.position.set(s * .135, -.012, .02); e.rotation.set(-.08, s * .2, -s * .24); g.add(e); } },
  tophat: (g, c) => { const m = flat('#15111c', .38); g.add(put(lathe([[0, .2], [.105, .2], [.112, .194], [.1, .1], [.104, .01], [.104, 0]], 56), m), put(lathe([[.1, .004], [.165, .0], [.182, .012], [.186, .018], [.165, .008], [.1, .012]], 56), m), put(new T.CylinderGeometry(.103, .1065, .034, 56, 1, true), flat(c.trim, .45), 0, .03)); g.rotation.z = -.09; },
  wizard: (g, c) => { const m = flat('#3a24a8', .7); m.side = T.DoubleSide; const k = lathe([[.128, 0], [.1, .07], [.07, .15], [.042, .22], [.016, .285], [0, .3]].reverse(), 48), P = k.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), b = Math.max(0, y - .1); P.setX(i, P.getX(i) + b * b * 2.1); P.setY(i, y - b * b * .8); } k.computeVertexNormals(); g.add(put(k, m), put(lathe([[.115, .006], [.18, -.004], [.226, .004], [.228, .01], [.18, .006], [.115, .014]], 56), m), put(new T.CylinderGeometry(.121, .13, .026, 48, 1, true), flat(c.trim, .4, .4), 0, .014)); for (const [a, y, r, s] of [[.2, .085, .094, .02], [-.62, .135, .078, .014], [.85, .16, .068, .012], [1.5, .07, .1, .013]]) g.add(put(slab(starS(s), .003, .001), glow('#ffd66e', 1.1), Math.sin(a) * r + Math.max(0, y - .1) ** 2 * 2.1, y, Math.cos(a) * r, [-.35, a, 0])); },
  antlers: (g) => { const m = flat('#a5713e', .75); for (const s of [-1, 1]) { const e = new T.Group(); e.add(put(tube([[0, 0, 0], [.03, .05, 0], [.09, .075, .005], [.15, .12, .01]], .017, 24), m)); const p = new T.Shape(); p.moveTo(.05, .05); p.bezierCurveTo(.1, .05, .17, .07, .2, .12); [[.235, .15], [.212, .175], [.225, .22], [.192, .205], [.18, .25], [.158, .21], [.125, .235], [.12, .18], [.075, .17]].forEach(q => p.lineTo(...q)); p.quadraticCurveTo(.08, .1, .05, .05); e.add(put(slab(p, .008, .009), m)); e.position.set(.075, -.01, 0); e.rotation.set(-.12, -.22, .02); const w = new T.Group(); w.scale.x = s; w.add(e); g.add(w); } },
  halo: (g, c, tick) => { const h = put(new T.TorusGeometry(.12, .013, 16, 64), glow('#ffe08a', 1.7), 0, .15, 0, [PI / 2 - .16, 0, 0]); g.add(h); tick.push((t) => { h.position.y = .15 + Math.sin(t * 1.7) * .012; }); },
  crown: (g) => { const m = flat('#ffb52e', .28, .75, .22); m.side = T.DoubleSide; const n = 80, P = [], I = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, k = Math.abs(((i / n * 8) % 1) - .5) * 2, h = .06 + (1 - k) ** 1.0 * .062; for (const [r, y] of [[.128, 0], [.142 + h * .1, h]]) P.push(Math.sin(a) * r, y, Math.cos(a) * r); if (i < n) { const j = i * 2; I.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(P, 3)); q.setIndex(I); q.computeVertexNormals(); g.add(put(q, m), put(new T.TorusGeometry(.13, .011, 12, 64), m, 0, .006, 0, [PI / 2, 0, 0])); const gems = ['#ff3b5c', '#3aa0ff', '#4dffab']; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; g.add(put(ball(.012, 12), flat('#fff0c4', .2, .6), Math.sin(a) * .158, .128, Math.cos(a) * .158), put(ball(.0135, 12), flat(gems[i % 3], .1, .1, .35), Math.sin(a) * .139, .034, Math.cos(a) * .139, [0, 0, 0], [1, 1.2, 1])); } g.rotation.z = -.05; },
};
const TOPS = {
  ball: (g, c, _, P) => g.add(put(P.ball, paint('candy', c.trim, c.paint))),
  star: (g, c, tick) => { const o = put(slab(starS(.062), .022, .008), flat(c.trim, .25, .2, .25)); g.add(o); tick.push(t => { o.rotation.y = Math.sin(t * .9) * .6; }); },
  heart: (g, c, tick) => { const o = put(slab(heartS(.048), .024, .01), paint('candy', '#ff3d6e', c.paint)); g.add(o); tick.push(t => { o.scale.setScalar(1 + Math.max(0, Math.sin(t * 5)) ** 6 * .13); }); },
  lantern: (g, c) => { const b = flat('#b9813a', .35, 1); g.add(put(new T.CylinderGeometry(.03, .03, .055, 20), glow('#ffb53d', 1.7)), put(new T.CylinderGeometry(.036, .036, .01, 20), b, 0, -.032), put(new T.ConeGeometry(.04, .026, 20), b, 0, .04), put(new T.TorusGeometry(.014, .003, 8, 20), b, 0, .062)); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; g.add(put(new T.CylinderGeometry(.003, .003, .06), b, Math.cos(a) * .033, 0, Math.sin(a) * .033)); } g.scale.setScalar(1.55); g.position.y += .03; },
  bolt: (g) => { const o = put(slab(boltS(.075), .018, .006), flat('#ffe03a', .3, .1, .55)); o.position.y = .02; g.add(o); },
  moon: (g, c, tick) => { const o = put(slab(moonS(.056), .02, .008), flat('#fff0c0', .4, 0, .4), .006, .008, 0, [0, 0, -.3]); g.add(o); tick.push(t => { o.rotation.y = Math.sin(t * .7) * .7; }); },
  flame: (g, c, tick) => { const m = [['#ff4a1a', 1], ['#ffb02a', .68], ['#fff0b0', .38]].map(([k, s]) => put(lathe([[0, -.045], [.032, -.032], [.044, -.004], [.03, .034], [.012, .074], [0, .1]], 24), new T.MeshBasicMaterial({ color: col(k), transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending }), 0, 0, 0, [0, 0, 0], s)); g.add(...m); tick.push(t => m.forEach((o, i) => { o.scale.y = o.userData.s * (1 + .16 * Math.sin(t * 11 + i * 2)); o.rotation.z = .08 * Math.sin(t * 7 + i); })); m.forEach(o => { o.userData.s = o.scale.y; }); },
};
let mothArt = null;
const BACKS = {
  cape: (g, c, tick) => { const s = new T.PlaneGeometry(1, 1, 22, 14), P = s.attributes.position, m = flat(c.trim, .8); m.side = T.DoubleSide; const lay = (t) => { for (let i = 0; i < P.count; i++) { const u = (i % 23) / 22 - .5, v = Math.floor(i / 23) / 14; const w = .33 + v * .3; P.setXYZ(i, u * w, -v * .5, -.03 - v * v * .16 + Math.cos(u * 14) * .016 * (.4 + v) + Math.sin(t * 2.2 + v * 4 + u * 3) * .014 * v); } P.needsUpdate = true; s.computeVertexNormals(); }; lay(0); g.add(put(s, m, 0, .17, 0), put(ball(.02, 14), flat('#ffc65a', .25, 1), -.15, .165, .0), put(ball(.02, 14), flat('#ffc65a', .25, 1), .15, .165, .0)); tick.push(lay); },
  balloon: (g, c, tick) => { const o = new T.Group(), m = paint('moon', '#fff', c.trim); m.emissive = col('#ffe9b0'); m.emissiveIntensity = .22; o.add(put(ball(.12, 32), m, 0, .5, 0, [0, 0, 0], [1, 1.08, 1]), put(new T.ConeGeometry(.02, .025, 12), m, 0, .365), put(tube([[0, 0, 0], [.012, .12, 0], [-.01, .25, 0], [0, .36, 0]], .0022, 20, 6), flat('#fff3da', .8))); o.position.set(.19, .02, -.02); g.add(o); tick.push(t => { o.rotation.z = -.16 + Math.sin(t * 1.1) * .06; o.rotation.x = Math.sin(t * .8) * .05; }); },
  moth: (g, c, tick) => { mothArt ??= new T.TextureLoader().loadAsync('/critters/aurora-moth.webp').then(t => { t.colorSpace = T.SRGBColorSpace; t.userData.keep = true; return t; }); g.userData.wait = mothArt.then(map => { for (const s of [-1, 1]) { const w = new T.PlaneGeometry(.42, .56), uv = w.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * .47 : .53 + uv.getX(i) * .47); w.translate(s * .21, 0, 0); const o = put(w, new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, alphaTest: .05 }), s * .09, .06, -.02, [0, -s * .35, 0]); g.add(o); tick.push(t => { o.rotation.y = -s * (.35 + .32 * Math.sin(t * 2.4)); }); } }).catch(() => { mothArt = null; }); },
  guitar: (g, c) => { const w = flat('#b5652a', .35), k = flat('#2a1610', .5), o = new T.Group(), s = new T.Shape(); s.moveTo(0, .14); s.bezierCurveTo(.075, .15, .085, .06, .06, .03); s.bezierCurveTo(.12, .0, .13, -.14, 0, -.14); s.bezierCurveTo(-.13, -.14, -.12, .0, -.06, .03); s.bezierCurveTo(-.085, .06, -.075, .15, 0, .14); o.add(put(slab(s, .045, .008), w), put(new T.CylinderGeometry(.03, .03, .003, 24), k, 0, .0, .032, [PI / 2, 0, 0]), put(new T.BoxGeometry(.028, .27, .014), k, 0, .25, .02), put(new T.BoxGeometry(.044, .065, .014), w, 0, .41, .02)); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) o.add(put(ball(.007, 8), flat('#ffd98a', .2, 1), x * .03, .39 + i * .02, .02)); o.position.set(.02, .06, -.06); o.rotation.set(0, 0, -.72); g.add(o); },
  jets: (g, c, tick) => { const a = paint('steel', c.trim, c.paint), d = flat('#241d2c', .5, .6); for (const s of [-1, 1]) { const x = s * .152; g.add(put(new T.CapsuleGeometry(.055, .16, 8, 24), a, x, .02, -.05), put(ball(.034, 16), flat('#ff4a3a', .3), x, .13, -.05, [0, 0, 0], [1, .9, 1]), put(new T.CylinderGeometry(.032, .05, .05, 24, 1, true), d, x, -.15, -.05)); const f = put(new T.ConeGeometry(.036, .16, 16, 1, true), new T.MeshBasicMaterial({ color: col('#ffb02a').multiplyScalar(1.5), transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), x, -.24, -.05, [PI, 0, 0]); g.add(f); tick.push(t => { f.scale.y = 1 + .3 * Math.sin(t * 23 + s); }); } g.add(put(new T.BoxGeometry(.16, .04, .03), d, 0, .06, -.03)); g.position.y = .07; g.scale.setScalar(1.3); },
  wings: (g, c, tick) => { const m = flat('#ffc65a', .24, .9), f = ball(.1, 16); for (const s of [-1, 1]) { const w = new T.Group(); for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) { const a = (.98 - i * .3) + r * .04, L = (r ? .8 : 1.32) - i * (r ? .07 : .12); const o = put(f, m, 0, 0, r * .014, [0, 0, 0], [L, .23, .1]); o.geometry = f; const h = new T.Group(); h.rotation.z = a; o.position.x = L * .098 + .02; h.add(o); h.position.z = r * .012 - i * .002; w.add(h); } const k = new T.Group(); k.scale.x = s; k.add(w); k.position.set(s * .13, .08, -.04); k.scale.multiplyScalar(1.7); g.add(k); tick.push(t => { w.rotation.y = .25 + .2 * Math.sin(t * 1.9); }); } },
};
const WHEELS = { rubber: () => {}, whitewall: (g) => { for (const s of [-1, 1]) g.add(put(new T.TorusGeometry(.078, .011, 10, 56), flat('#fff6e6', .6), s * .033, 0, 0, [0, PI / 2, 0], [1, 1, .6])); }, neon: (g, c) => { for (const s of [-1, 1]) g.add(put(new T.TorusGeometry(.082, .007, 10, 56), glow(c.glow, 1.7), s * .036, 0, 0, [0, PI / 2, 0])); }, gold: (g) => { const m = flat('#ffbd3f', .2, 1); for (const s of [-1, 1]) { g.add(put(new T.TorusGeometry(.074, .01, 12, 56), m, s * .034, 0, 0, [0, PI / 2, 0])); for (let i = 0; i < 6; i++) g.add(put(new T.CylinderGeometry(.005, .005, .15), m, s * .036, 0, 0, [i * PI / 6, 0, 0])); } }, moon: () => {} };
function eyes(kind, c, P, tick) {
  const g = new T.Group(), m = glow(c.glow, 1.25), arc = (up) => new T.TorusGeometry(.034, .0095, 10, 28, PI).rotateZ(up ? 0 : PI), dot = (x) => put(P.eye, m, x, 0, 0), each = (f) => [-.07, .07].forEach((x, i) => { const o = f(x, i); o.position.x += o.position.x ? 0 : x; g.add(o); });
  const Z = .006, blink = []; g.position.set(0, .035, .205);
  if (kind === 'happy') each(() => put(arc(true), m, 0, -.012, Z)); else if (kind === 'sleepy') each(() => put(arc(false), m, 0, .008, Z, [0, 0, 0], [1, .55, 1]));
  else if (kind === 'wink') { const d = dot(-.07); blink.push(d); g.add(d, put(arc(true), m, .07, -.008, Z, [0, 0, 0], [1, .7, 1])); }
  else if (kind === 'hearts') each(() => put(slab(heartS(.036), .006, .004), glow('#ff4f7e', 1.4), 0, 0, Z)); else if (kind === 'stars') each(() => put(slab(starS(.044, .021), .006, .004), glow('#ffd23f', 1.4), 0, 0, Z)); else if (kind === 'moons') each((x, i) => put(slab(moonS(.036), .006, .004), m, 0, 0, Z, [0, 0, i ? PI + .4 : -.4]));
  else if (kind === 'pulse') { g.add(put(tube([[-.125, -.01, 0], [-.05, -.01, 0], [-.034, .012, 0], [-.02, -.01, 0], [-.012, .062, 0], [.008, -.07, 0], [.022, -.01, 0], [.05, .008, 0], [.064, -.01, 0], [.125, -.01, 0]], .0058, 110, 8), m, 0, -.012, Z)); const d = put(ball(.012, 14), glow('#eafff4', 2)); d.position.z = Z; g.add(d); tick.push(t => { const u = (t * .16) % .26; d.position.x = u - .13; d.position.y = -.022 + .06 * Math.exp(-(((u - .118) / .012) ** 2)) - .055 * Math.exp(-(((u - .138) / .011) ** 2)); }); }
  else if (kind === 'glitch') { const bits = []; each((x, i) => { const w = new T.Group(); [[0, .03, .05], [.012, .01, .066], [-.01, -.01, .058], [.006, -.03, .04]].forEach(([dx, y, l], k) => { const b = put(new T.BoxGeometry(l, .013, .01), k === 1 ? glow('#ff4f9a', 1.3) : k === 2 ? glow('#5ce1ff', 1.3) : m, dx, y, Z); b.userData.x = dx; bits.push(b); w.add(b); }); return w; }); tick.push(t => bits.forEach((b, i) => { b.position.x = b.userData.x + (Math.sin(Math.floor(t * 9) * 12.9 + i * 78.2) > .82 ? .02 : 0); })); }
  else each((x) => { const d = dot(x); blink.push(d); return d; });
  if (blink.length) tick.push(t => { const k = t % 4.3; blink.forEach(d => { d.scale.y = k < .14 ? .12 + .88 * Math.abs(k / .07 - 1) : 1; }); });
  return g;
}
const AURA = { dust: ['#ffdf8a', 40, 0, .055], snow: ['#ffffff', 46, 1, .05], bubbles: ['#8fe6ff', 18, 2, .1], fireflies: ['#d4ff5a', 20, 3, .1], embers: ['#ff8a2a', 40, 2, .06] };
function aura(kind, tick) {
  const g = new T.Group();
  if (kind === 'orbit') { const m = paint('moon', '#fff', '#fff'); m.emissive = col('#ffe9b0'); m.emissiveIntensity = .35; const os = [0, 1, 2].map(i => put(ball(.045 - i * .009, 18), m)); g.add(...os); tick.push(t => os.forEach((o, i) => { const a = t * (.9 - i * .14) + i * 2.1; o.position.set(Math.cos(a) * .46, .42 + Math.sin(a * 1.0 + i) * .1, Math.sin(a) * .4); })); return g; }
  if (kind === 'aurora') { const s = new T.CylinderGeometry(.46, .5, .62, 72, 1, true), m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;vec3 p=position;p.xz*=1.+.12*sin(uv.x*18.85);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: NOISE + 'uniform float t;varying vec2 u;void main(){float a=u.x*6.2832;float r=n3(vec3(cos(a)*3.,sin(a)*3.,t*.25));float ray=pow(n3(vec3(cos(a)*14.,sin(a)*14.,t*.6)),1.5);float y=u.y;float v=smoothstep(0.,.1,y)*pow(1.-y,1.5)*(.35+r)*(.4+ray);vec3 c=mix(vec3(.1,1.,.5),vec3(.6,.25,1.),y*1.3);gl_FragColor=vec4(c*v*1.25,v);}' }); g.add(put(s, m, 0, .36, 0)); return g; }
  const [c, n, mode, size] = AURA[kind] ?? []; if (!c) return g;
  const a = new Float32Array(n * 4), P = new Float32Array(n * 3); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < a.length; i++) a[i] = R();
  const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(P, 3)); q.setAttribute('a', new T.BufferAttribute(a, 4)); q.boundingSphere = new T.Sphere(new T.Vector3(0, .4, 0), 1.2);
  g.add(new T.Points(q, new T.ShaderMaterial({ uniforms: { t: U.t, c: { value: col(c) }, m: { value: mode }, s: { value: size }, px: PX }, transparent: true, depthWrite: false, blending: mode === 1 ? T.NormalBlending : T.AdditiveBlending,
    vertexShader: 'attribute vec4 a;uniform float t,s,px;uniform int m;varying float k;void main(){float z=a.x*6.2832+t*(.15+.2*a.y)*(m==3?1.6:1.);float d=.34+.16*a.w;float y=a.z;float u=t*(.05+.07*a.y);if(m==1)y=1.-fract(y+u*1.6);else if(m==2)y=fract(y+u*1.8);else y=y+.05*sin(t*1.3+a.x*30.);vec3 p=vec3(cos(z)*d,y*.95-.02,sin(z)*d);k=m==3?.3+.7*pow(.5+.5*sin(t*2.4+a.y*40.),3.):.55+.45*sin(t*2.+a.y*40.);if(m==1||m==2)k*=smoothstep(0.,.12,y)*smoothstep(1.,.8,y);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=s*(.6+.7*a.w)*px*projectionMatrix[1][1]/-v.z;}',
    fragmentShader: 'uniform vec3 c;uniform int m;varying float k;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float e=m==2?0.:0.;float f=pow(1.-r,2.2)+.6*pow(1.-r,9.);if(m==2&&c.b>.8)f=smoothstep(.55,.95,r)*(1.-smoothstep(.95,1.,r))*.8+.8*pow(max(0.,1.-dot(q+.4,q+.4)*7.),1.);gl_FragColor=vec4(c*(1.+pow(1.-r,8.)),f*k);}' })));
  return g;
}
const PX = { value: 300 };

/** One mini, dressed. `look` has every slot by its short name plus paint, trim, metal and glow colours. */
export async function makeMini(look) {
  const P = await parts(), c = { paint: look.paint, trim: look.trim, metal: look.metal, glow: look.glow }, tick = [], root = new T.Group(), rig = new T.Group(), body = new T.Group();
  root.add(rig); rig.scale.setScalar(1.32); const skin = paint(look.finish, c.paint, c.trim), metal = flat(c.metal, .3, .9);
  body.position.y = .37; body.add(put(P.body, skin), put(P.screen, new T.MeshPhysicalMaterial({ color: col('#0a1f14'), roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: col(c.glow), emissiveIntensity: .012 }), 0, .02, .18), put(P.ear, metal, -.245), put(P.ear, metal, .245));
  for (const x of [-.125, .125]) body.add(put(P.cheek, new T.MeshStandardMaterial({ color: col('#ff5a78'), roughness: .6, transparent: true, opacity: .85 }), x, -.02, .2));
  body.add(eyes(look.eyes, c, P, tick));
  const full = look.hat && look.hat !== 'none' && !['phones', 'fox', 'antlers', 'halo'].includes(look.hat), ant = new T.Group(); ant.position.set(full ? -.185 : -.08, .27, full ? -.1 : 0); if (full) ant.rotation.z = .22; ant.add(put(P.antenna, metal));
  const top = new T.Group(); top.position.y = .1; (TOPS[look.top] ?? TOPS.ball)(top, c, tick, P); ant.add(top); body.add(ant);
  const hat = new T.Group(); hat.position.set(0, .196, .01); HATS[look.hat]?.(hat, c, tick); body.add(hat);
  const back = new T.Group(); back.position.z = -.18; BACKS[look.back]?.(back, c, tick); body.add(back);
  const wheel = new T.Group(); wheel.position.y = .11; const tyre = look.wheel === 'moon' ? paint('moon', '#fff', '#fff') : flat('#2b2130', .65); if (look.wheel === 'moon') { tyre.emissive = col('#ffe9b0'); tyre.emissiveIntensity = .25; } wheel.add(put(P.wheel, tyre), put(P.hub, look.wheel === 'gold' ? flat('#ffbd3f', .2, 1) : metal)); WHEELS[look.wheel]?.(wheel, c); rig.add(wheel, body);
  const air = aura(look.aura, tick); rig.add(air); if (back.userData.wait) await back.userData.wait;
  let act = null, at = 0, last = 0, roll = 0;
  return {
    root, rig, body, wheel,
    /** Starts one of his moves: hop, spin, wave or roll. */
    act(name) { act = name; at = 0; },
    /** Rolling speed, for the games. */
    get roll() { return roll; }, set roll(v) { roll = v; },
    step(t) {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t; at += dt; let y = Math.sin(t * 2.1) * .006, rz = Math.sin(t * 1.3) * .025, rx = 0, ry = 0, sq = 0;
      if (act) { const k = Math.min(1, at / (act === 'spin' ? .9 : act === 'hop' ? 1.1 : 1)); if (act === 'spin') ry = PI * 2 * (1 - (1 - k) ** 3); if (act === 'hop') { const h = Math.abs(Math.sin(k * PI * 2)) * (1 - k * .5); y += h * .13; sq = -Math.max(0, .16 - h) * .8 * (1 - k); } if (act === 'wave') { rz += Math.sin(k * PI * 4) * .2 * (1 - k); y += Math.sin(k * PI) * .03; } if (act === 'roll') wheel.rotation.x += dt * 8; if (k >= 1) act = null; }
      wheel.rotation.x += roll * dt; body.position.y = .37 + y; body.rotation.set(rx, 0, rz); body.scale.set(1 - sq * .4, 1 + sq, 1 - sq * .4); rig.rotation.y = ry; tick.forEach(f => f(t));
    },
    dispose() { root.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.material) o.material.dispose(); }); },
  };
}
/** The light he's seen in: a warm window up left, a cool one on the right, a glow from the ground. */
export function light(gl, scene, k = 1) {
  const s = new T.Scene(), box = (c, p, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = col('#10142c'); box('#fff1d8', [-3, 4, 4], 3.4, 2.6, 7); box('#8fb8ff', [5, 1.5, 1], 2, 5, 3.2); box('#ff9ad0', [-5, 0, -2], 2, 4, 2); box('#ffffff', [0, 6, -1], 5, 1.4, 4); box('#6a78a8', [0, -4, 0], 9, 9, 1.1); box('#ffe6c4', [1.5, 1, 6], 3, 3, 1.6);
  const pm = new T.PMREMGenerator(gl), env = pm.fromScene(s, .03).texture; pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  scene.environment = env; scene.environmentIntensity = .85 * k; const sun = new T.DirectionalLight('#fff0dc', 1.7 * k); sun.position.set(-2, 3.5, 4); const rim = new T.DirectionalLight('#7fc4ff', 1.5 * k); rim.position.set(3, 2, -3.5); scene.add(sun, rim, new T.HemisphereLight('#c8d8ff', '#3a2440', .5 * k)); return env;
}
const renderer = (canvas, extra) => { const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', ...extra }); gl.setClearColor(0, 0); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; return gl; };

/** A live mini on a turntable: the workshop and the interview. Drag to turn him, tap and he hops. */
export async function makeStage(canvas, look, { calm = false } = {}) {
  const gl = renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 20); light(gl, scene); let mini = await makeMini(look), dead = false, raf = 0, still = calm, yaw = -.35, spin = 0, drag = null, W = 0, t = 0, last = 0, queue = 0, moves = ['hop', 'spin', 'wave'], n = 0;
  scene.add(mini.root); const shade = new T.Mesh(new T.CircleGeometry(.42, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=1.-length(u);gl_FragColor=vec4(.01,.0,.05,max(0.,d)*max(0.,d)*.85);}' })); shade.rotation.x = -PI / 2; shade.position.y = .002; scene.add(shade);
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { gl.setPixelRatio(d); gl.setSize(w, h, false); } cam.aspect = W = w / h; const need = Math.max(1.42, 1.3 / W); cam.position.set(0, .72, need / (2 * Math.tan(13 * PI / 180))); cam.lookAt(0, .56, 0); cam.updateProjectionMatrix(); PX.value = canvas.height / 2; };
  const draw = (now) => { raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; size(); if (!still) t += dt; if (!drag) { yaw += spin * dt; spin *= Math.exp(-dt * 2.4); if (!still && Math.abs(spin) < .05) yaw += (Math.sin(t * .45) * .5 - yaw % (PI * 2)) * dt * .5; } mini.root.rotation.y = yaw; U.t.value = t; mini.step(t); gl.render(scene, cam); };
  const off = new AbortController(), sig = { signal: off.signal };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: e.timeStamp, moved: 0 }; spin = 0; try { canvas.setPointerCapture(e.pointerId); } catch { /* a test finger */ } }, sig);
  canvas.addEventListener('pointermove', e => { if (!drag) return; const d = (e.clientX - drag.x) * .012; yaw += d; spin = d / Math.max(.004, (e.timeStamp - drag.t) / 1000); drag.moved += Math.abs(e.clientX - drag.x); drag.x = e.clientX; drag.t = e.timeStamp; }, sig);
  const up = e => { if (drag && drag.moved < 6 && e.type === 'pointerup') { mini.act(moves[n++ % 3]); if (still) { still = false; setTimeout(() => { still = calm; }, 1100); } } drag = null; }; canvas.addEventListener('pointerup', up, sig); canvas.addEventListener('pointercancel', up, sig);
  raf = requestAnimationFrame(draw);
  return {
    async wear(next) { const q = ++queue, m = await makeMini(next); if (dead || q !== queue) return m.dispose(); scene.remove(mini.root); mini.dispose(); mini = m; scene.add(m.root); },
    act: (k) => mini.act(k), turn: (y) => { yaw = y; spin = 0; }, setStill(on) { still = on || calm; },
    dispose() { dead = true; cancelAnimationFrame(raf); off.abort(); mini.dispose(); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}

// ---- pictures of minis, for everywhere a face goes ----
let booth = null, line = Promise.resolve();
/** Takes a picture of a mini: 'face' is head and shoulders, 'full' is all of him. One at a time, on one hidden canvas. */
export function shoot(look, kind = 'face', px = 192, wanted = () => true) {
  const job = line.then(async () => {
    if (!wanted()) throw new Error('nobody waiting');
    booth ??= (() => { const gl = renderer(document.createElement('canvas'), { preserveDrawingBuffer: true }), scene = new T.Scene(); light(gl, scene); return { gl, scene, cam: new T.PerspectiveCamera(22, 1, .1, 20) }; })();
    const { gl, scene, cam } = booth, m = await makeMini(look); gl.setSize(px, px, false); scene.add(m.root); PX.value = px / 2;
    const tall = ['wizard', 'crown', 'halo', 'antlers', 'party', 'toque', 'tophat', 'cowboy'].includes(look.hat); const [h, y] = kind === 'full' ? [look.back === 'balloon' ? 1.62 : look.back === 'wings' || look.back === 'moth' || look.back === 'cape' || look.aura !== 'none' ? 1.3 : 1.2, look.back === 'balloon' ? .72 : .57] : [tall ? 1.02 : .9, tall ? .66 : .58];
    m.root.rotation.y = kind === 'full' ? -.38 : -.24; cam.position.set(0, y + .12, h / (2 * Math.tan(11 * PI / 180))); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
    U.t.value = 2.4; m.step(2.4); m.body.rotation.z = 0; gl.render(scene, cam); scene.remove(m.root);
    const url = await new Promise((ok, no) => gl.domElement.toBlob(b => b ? ok(URL.createObjectURL(b)) : no(new Error('blank')), 'image/png')); m.dispose(); return url;
  });
  line = job.catch(() => {}); return job;
}
export { T, U };
