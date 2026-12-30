// @ts-nocheck
// The mini Tyrone every member gets, from Brent's own model (public/world/mini.bin is his mini-tyronebot.glb, packed small).
// The body is his. Paint, hats, wings and the rest are built here, in code, around it.
import { fitter } from './fit.js';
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
const FIN = { candy: 0, matte: 1, pearl: 2, stripes: 3, camo: 4, steel: 5, carbon: 6, ice: 7, stars: 8, obsidian: 9, aurora: 10, gold: 11, lava: 12, moon: 13, denim: 14, plaid: 15, galaxy: 16, bark: 17 };
const LOOK = { candy: [.32, 0, 1], matte: [.9, 0, 0], pearl: [.22, .15, 1], stripes: [.3, 0, 1], camo: [.75, 0, .1], steel: [.34, 1, 0], carbon: [.4, .3, 1], ice: [.08, 0, 1], stars: [.25, 0, 1], obsidian: [.12, .1, 1], aurora: [.25, 0, 1], gold: [.24, .85, .6], lava: [.7, 0, 0], moon: [.95, 0, 0], denim: [.92, 0, 0], plaid: [.88, 0, 0], galaxy: [.2, 0, 1], bark: [.95, 0, 0] };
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
else if(uF==14){float w=sin((o.x+o.y+o.z)*95.)*.5+.5;base=mix(vec3(.05,.13,.33),vec3(.17,.33,.62),w*.55+.45*f3(o*5.));base=mix(base,vec3(.95,.62,.22),step(abs(abs(o.x)-.62),.014)*step(.45,fract(o.y*9.)));}
else if(uF==15){vec2 q=abs(o.z)>.72?o.xy:abs(o.y)>.78?o.xz:o.zy;vec2 a=step(vec2(.5),fract(q*2.2+.25));vec3 d=vec3(.07,.02,.03);base=mix(base,mix(base,d,.62),a.x*.75);base=mix(base,mix(base,d,.62),a.y*.75);vec2 l=step(abs(fract(q*2.2)-.5),vec2(.035));base=mix(base,uA,max(l.x,l.y)*.75);base*=.9+.12*sin((q.x+q.y)*140.);}
else if(uF==16){float a=atan(o.y,o.x),r=length(o.xy);float s=pow(.5+.5*sin(a*2.+log(r+.25)*6.-t*.35+f3(o*2.)*3.),2.)*smoothstep(1.5,.1,r);base=vec3(.015,.01,.05);glowC=mix(vec3(.25,.12,.9),vec3(1.,.35,.75),f3(o*1.6+t*.03))*s*1.0+vec3(1.,.85,.65)*exp(-r*r*7.)*.8;vec3 g=o*13.;float h=h3(floor(g));glowC+=vec3(1.)*smoothstep(.28,.0,length(fract(g)-.5))*step(.86,h)*(1.+sin(t*3.+h*60.));}
else if(uF==17){float a=n3(vec3(o.x*2.,o.y*16.,o.z*2.));base=mix(vec3(.93,.91,.86),vec3(.76,.72,.66),f3(o*4.));base=mix(base,vec3(.09,.07,.07),smoothstep(.72,.78,a)*smoothstep(.35,.6,n3(o*3.+5.)));base=mix(base,vec3(.55,.36,.22),smoothstep(.66,.7,f3(o*1.7+3.)));}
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
/** What he's built with, for the files that build what he wears. */
const TOOLS = { T, PI, U, PX: null, col, put, flat, glow, ball, lathe, tube, slab, paint, starS, heartS, moonS };
/** Hats. In a file of their own, for whoever's got one on. */
const hatOn = async (g, kind, c, tick) => { if (kind && kind !== 'none') await (await import('./hats.js')).makeHat(TOOLS, kind, c, tick, g); };
/** What's on his back. */
const backOn = async (g, kind, c, tick) => { if (kind && kind !== 'none') await (await import('./backs.js')).makeBack(TOOLS, kind, c, tick, g); };
/** What's on the end of his antenna. */
const topOn = async (g, kind, c, tick) => (await import('./tops.js')).makeTop(TOOLS, kind, c, tick, g);
/** What he rolls on. They're in a file of their own. */
const wheelOf = async (kind, c, tick) => (await import('./wheels.js')).makeWheel({ T, U, PX, slab, starS, moonS, glow }, kind, c, tick);
function eyes(kind, c, P, tick) {
  const g = new T.Group(), m = glow(c.glow, 1.25), arc = (up) => new T.TorusGeometry(.034, .0095, 10, 28, PI).rotateZ(up ? 0 : PI), dot = (x) => put(P.eye, m, x, 0, 0), each = (f) => [-.07, .07].forEach((x, i) => { const o = f(x, i); o.position.x += o.position.x ? 0 : x; g.add(o); });
  const Z = .006, blink = []; g.position.set(0, .035, .205); g.userData.stays = kind === 'shades' || kind === 'pulse' || kind === 'off';
  if (kind === 'off') return g; // Nothing on it at all.
  if (kind === 'shades') { const m2 = flat('#0c0a14', .08, .3), s = new T.Shape(); s.moveTo(-.062, .036); s.lineTo(.062, .036); s.quadraticCurveTo(.066, -.045, 0, -.046); s.quadraticCurveTo(-.066, -.045, -.062, .036); for (const x of [-1, 1]) g.add(put(slab(s, .012, .005), m2, x * .078, 0, .012), put(new T.BoxGeometry(.05, .008, .002), glow('#8fe0ff', .9), x * .078 - .012, .014, .026, [0, 0, .5])); g.add(put(new T.BoxGeometry(.05, .012, .012), m2, 0, .03, .012)); return g; }
  // Not amused: the lids come down towards the middle.
  if (kind === 'cross') each((x, i) => { const s = new T.Shape(), k = i ? 1 : -1, n = 30, lid = (q) => .004 + .024 * q / .035; let on = false; for (let j = 0; j <= n; j++) { const a = PI * 2 * j / n, u = Math.cos(a) * .035, y = Math.min(Math.sin(a) * .043, lid(u)); s[on ? 'lineTo' : 'moveTo'](u * k, y); on = true; } return put(slab(s, .007, .004), m, 0, -.004, Z); });
  else if (kind === 'squint') each(() => put(P.eye, m, 0, -.002, 0, [0, 0, 0], [1.2, .34, 1]));
  // Round and round.
  else if (kind === 'dizzy') each((x, i) => { const o = put(tube(Array.from({ length: 34 }, (_, j) => { const a = j * .46, r = .003 + j * .00112; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), .0052, 120, 8), m, 0, 0, Z); tick.push(t => { o.rotation.z = -t * (i ? 7 : 6.2) + i * 2; }); return o; });
  else if (kind === 'cat') each((x, i) => put(slab((() => { const s = new T.Shape(); s.moveTo(-.042, -.012); s.quadraticCurveTo(0, .055, .046, .024); s.quadraticCurveTo(.02, -.045, -.042, -.012); return s; })(), .005, .004), m, 0, 0, Z, [0, i ? 0 : PI, 0])), each((x) => put(ball(.012, 12), flat('#04100a', .3), x, .004, Z + .008, [0, 0, 0], [.45, 2.1, .6]));
  else if (kind === 'wide') each((x) => { const w = new T.Group(); w.add(put(P.eye, m, 0, 0, 0, [0, 0, 0], 1.5), put(ball(.013, 12), glow('#ffffff', 1.1), .014, .018, .014)); w.position.x = x; blink.push(w); return w; });
  else if (kind === 'happy') each(() => put(arc(true), m, 0, -.012, Z)); else if (kind === 'sleepy') each(() => put(arc(false), m, 0, .008, Z, [0, 0, 0], [1, .55, 1]));
  else if (kind === 'wink') { const d = dot(-.07); blink.push(d); g.add(d, put(arc(true), m, .07, -.008, Z, [0, 0, 0], [1, .7, 1])); }
  else if (kind === 'hearts') each(() => put(slab(heartS(.036), .006, .004), glow('#ff4f7e', 1.4), 0, 0, Z)); else if (kind === 'stars') each(() => put(slab(starS(.044, .021), .006, .004), glow('#ffd23f', 1.4), 0, 0, Z)); else if (kind === 'moons') each((x, i) => put(slab(moonS(.036), .006, .004), m, 0, 0, Z, [0, 0, i ? PI + .4 : -.4]));
  else if (kind === 'pulse') { g.add(put(tube([[-.125, -.01, 0], [-.05, -.01, 0], [-.034, .012, 0], [-.02, -.01, 0], [-.012, .062, 0], [.008, -.07, 0], [.022, -.01, 0], [.05, .008, 0], [.064, -.01, 0], [.125, -.01, 0]], .0058, 110, 8), m, 0, -.012, Z)); const d = put(ball(.012, 14), glow('#eafff4', 2)); d.position.z = Z; g.add(d); tick.push(t => { const u = (t * .16) % .26; d.position.x = u - .13; d.position.y = -.022 + .06 * Math.exp(-(((u - .118) / .012) ** 2)) - .055 * Math.exp(-(((u - .138) / .011) ** 2)); }); }
  else if (kind === 'glitch') { const bits = []; each((x, i) => { const w = new T.Group(); [[0, .03, .05], [.012, .01, .066], [-.01, -.01, .058], [.006, -.03, .04]].forEach(([dx, y, l], k) => { const b = put(new T.BoxGeometry(l, .013, .01), k === 1 ? glow('#ff4f9a', 1.3) : k === 2 ? glow('#5ce1ff', 1.3) : m, dx, y, Z); b.userData.x = dx; bits.push(b); w.add(b); }); return w; }); tick.push(t => bits.forEach((b, i) => { b.position.x = b.userData.x + (Math.sin(Math.floor(t * 9) * 12.9 + i * 78.2) > .82 ? .02 : 0); })); }
  else each((x) => { const d = dot(x); blink.push(d); return d; });
  if (blink.length) tick.push(t => { const k = t % 4.3; blink.forEach(d => { d.scale.y = k < .14 ? .12 + .88 * Math.abs(k / .07 - 1) : 1; }); });
  return g;
}
/** Whatever's going on in the air round him. Each is a small world of its own, so they're only fetched when somebody's wearing one. */
const aura = async (kind, tick) => !kind || kind === 'none' ? new T.Group() : (await import('./auras.js')).makeAura({ T, U, PX, slab, heartS, lathe, paint, body: (await parts()).body }, kind, tick);
const PX = { value: 300 }; TOOLS.PX = PX;

/** His antenna, by how much Moon Dust there is on it: dull with none, a soft light with some, and with plenty it's got its own little weather. */
function shining(top, tick) {
  let k = 1, seen = 1, set = null; const G = { value: 0 }, mats = new Map(), lit = [];
  const start = () => {
    top.traverse(o => { if (o.isMesh && o.material.color && !mats.has(o.material)) mats.set(o.material, { c: o.material.color.clone(), e: o.material.emissive?.clone(), i: o.material.emissiveIntensity ?? 0 }); else if (o.material?.isShaderMaterial && o.material.blending === T.CustomBlending) lit.push(o); });
    const q = new T.BufferGeometry(), n = 26, a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = (Math.sin(i * 91.7 + 3.1) * 43758.5) % 1; for (let i = 0; i < a.length; i++) a[i] = Math.abs(a[i]);
    q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('a', new T.BufferAttribute(a, 4)); q.boundingSphere = new T.Sphere(new T.Vector3(), .4);
    const air = new T.Points(q, new T.ShaderMaterial({ uniforms: { t: U.t, g: G, px: PX }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec4 a;uniform float t,g,px;varying float k;void main(){float u=fract(a.z+t*(.09+.1*a.y)),z=a.x*6.2832+t*(.5+a.y);float d=.05+.075*a.w;vec3 p=vec3(cos(z)*d,mix(.1,-.13,u),sin(z)*d);k=smoothstep(0.,.18,u)*smoothstep(1.,.6,u)*(.5+.5*sin(t*5.+a.y*40.))*smoothstep(a.w*.8,a.w*.8+.2,g*1.15);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(.018+.02*a.y)*px*projectionMatrix[1][1]/-v.z;}',
      fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;float f=pow(1.-r,2.)+.8*pow(1.-r,9.);gl_FragColor=vec4(mix(vec3(1.,.78,.36),vec3(1.,.97,.85),pow(1.-r,3.)),f*k);}' }));
    const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { g: G, t: U.t }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'uniform float g;varying vec2 u;void main(){u=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0.,0.,.01,1.);v.xy+=position.xy*(.34+.6*g);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform float g,t;varying vec2 u;void main(){float d=length(u);if(d>1.)discard;float f=pow(1.-d,3.2)*.7+pow(max(0.,1.-d*2.8),2.)*.5;gl_FragColor=vec4(1.,.8,.42,f*g*(.92+.08*sin(t*2.3)));}' }));
    const glow = new T.PointLight('#ffd27a', 0, .9, 1.7); glow.position.set(0, .02, .07); top.add(halo, air, glow); return { halo, air, glow };
  };
  const show = () => { G.value = seen; const dim = .24 + .76 * Math.min(1, seen * 2.6); for (const [m, w] of mats) { m.color.copy(w.c).multiplyScalar(dim); if (w.e) { m.emissive.copy(w.e.r + w.e.g + w.e.b > .02 ? w.e : w.c); m.emissiveIntensity = w.i * dim + seen * .4; } } for (const o of lit) o.visible = seen > .03; set.glow.intensity = seen * .5; set.air.visible = set.halo.visible = seen > .004; };
  tick.push(() => { if (set && Math.abs(k - seen) > .002) { seen += (k - seen) * .09; show(); } });
  return (to, now) => { k = Math.min(1, Math.max(0, to)); if (!set) { set = start(); now = true; } if (now) { seen = k; show(); } };
}
/** One mini, dressed. `look` has every slot by its short name plus paint, trim, metal and glow colours. */
export async function makeMini(look) {
  const P = await parts(), c = { paint: look.paint, trim: look.trim, metal: look.metal, glow: look.glow }, tick = [], root = new T.Group(), rig = new T.Group(), body = new T.Group();
  root.add(rig); rig.scale.setScalar(1.32); const skin = paint(look.finish, c.paint, c.trim), metal = flat(c.metal, .3, .9);
  body.position.y = .37; body.add(put(P.body, skin), put(P.screen, new T.MeshPhysicalMaterial({ color: col('#0a1f14'), roughness: .16, clearcoat: 1, clearcoatRoughness: .05, emissive: col(c.glow), emissiveIntensity: .012 }), 0, .02, .18), put(P.ear, metal, -.245), put(P.ear, metal, .245));
  for (const x of [-.125, .125]) body.add(put(P.cheek, new T.MeshStandardMaterial({ color: col('#ff5a78'), roughness: .6, transparent: true, opacity: .85 }), x, -.02, .2));
  // Whatever's on his screen. A feeling can take over for a moment, then it goes back to the eyes he's wearing.
  const own = eyes(look.eyes, c, P, tick), moods = {}; let shown = own; body.add(own);
  const full = look.hat && look.hat !== 'none' && !['phones', 'fox', 'antlers', 'halo', 'flowers'].includes(look.hat), ant = new T.Group(); ant.position.set(full ? -.185 : -.08, .27, full ? -.1 : 0); if (full) ant.rotation.z = .22; ant.add(put(P.antenna, metal));
  const top = new T.Group(); top.position.y = .1; await topOn(top, look.top, c, tick); ant.add(top); body.add(ant); const lamp = shining(top, tick);
  const hat = new T.Group(); hat.position.set(0, .196, .01); await hatOn(hat, look.hat, c, tick); body.add(hat);
  const back = new T.Group(); back.position.z = -.18; const packed = Boolean(look.kit); body.add(back);
  // Only loaded for somebody who's wearing one.
  if (packed) { const pack = await (await import('./packs.js')).makePack({ T, PI, col, put, flat, glow, ball, lathe, tube, slab, paint, body: P.body }, look.kit, look.rider, tick, look.grown); back.add(pack); c.pack = pack.userData.size; }
  const worn = new T.Group(); back.add(worn); if (!(packed && look.back === 'backpack')) await backOn(worn, look.back, c, tick);
  const wheel = await wheelOf(look.wheel, c, tick); wheel.position.y = .112; rig.add(wheel, body);
  const air = await aura(look.aura, tick); rig.add(air);
  let act = null, at = 0, last = 0, roll = 0;
  return {
    root, rig, body, wheel, hat, back,
    /** Starts one of his moves. LONG has them all. */
    act(name) { act = name; at = 0; },
    /** Shows a feeling: happy, wide, hearts, stars, sleepy, wink. Nothing puts his own eyes back. */
    face(kind) { const next = kind ? moods[kind] ??= eyes(kind, c, P, tick) : own; if (next === shown) return; body.remove(shown); body.add(next); shown = next; },
    /** Leaning, looking and squashing on top of whatever he's doing. */
    pose: { lean: 0, nod: 0, turn: 0, squash: 0 }, /** What he's looking at, across and up his screen, -1 to 1. Only the eyes move. */ gaze: { x: 0, y: 0 }, get busy() { return Boolean(act); }, ant,
    /** Rolling speed, for the games. */
    /** The very tip of his antenna, for anybody pouring dust on it. */
    tip: top,
    /** How much Moon Dust he's got in him, 0 to 1. It shows on his antenna, and nowhere until this is called. */
    dust: lamp,
    get roll() { return roll; }, set roll(v) { roll = v; },
    step(t) {
      const dt = Math.min(.05, Math.max(0, t - last)); last = t; at += dt; let y = Math.sin(t * 2.1) * .006, rz = Math.sin(t * 1.3) * .025, rx = 0, ry = 0, sq = 0;
      let gx = 0, gy = 0, gz = 0, tip = 0;
      if (act) {
        const k = Math.min(1, at / LONG[act]), up = Math.sin(k * PI), ease = Math.min(1, k * 6, (1 - k) * 6);
        if (act === 'spin') ry = PI * 2 * (1 - (1 - k) ** 3);
        if (act === 'hop') { const h = Math.abs(Math.sin(k * PI * 2)) * (1 - k * .5); y += h * .13; sq = -Math.max(0, .16 - h) * .8 * (1 - k); }
        if (act === 'wave') { rz += Math.sin(k * PI * 4) * .2 * (1 - k); y += up * .03; }
        if (act === 'roll') wheel.rotation.x += dt * 8;
        // All of him goes over, round his own middle.
        if (act === 'flip') { const a = -PI * 2 * k * k * (3 - 2 * k); tip = a; gy = up * .3 + .32 * (1 - Math.cos(a)); gz = -.32 * Math.sin(a); }
        if (act === 'dance') { const b = Math.sin(k * PI * 8); rz += b * .24 * ease; gy = Math.abs(b) * .05 * ease; ry = Math.sin(k * PI * 2) * .7; gx = b * .05 * ease; }
        if (act === 'zoom') { gx = Math.sin(k * PI * 4) * .2 * ease; rz -= Math.cos(k * PI * 4) * .2 * ease; wheel.rotation.x += dt * 26; }
        if (act === 'nod') rx = Math.max(0, Math.sin(k * PI * 4)) * .3 * ease;
        if (act === 'nap') { rz += .34 * ease; y -= .035 * ease; sq = -(.05 + .04 * Math.sin(at * 3.2)) * ease; }
        if (k >= 1) act = null;
      }
      if (!shown.userData.stays) { shown.position.x = this.gaze.x * .034; shown.position.y = .035 + this.gaze.y * .024; }
      rig.position.set(gx, gy, gz); rig.rotation.x = tip;
      wheel.rotation.x += roll * dt; body.position.y = .37 + y; const q = this.pose; sq += q.squash; body.rotation.set(rx + q.nod, q.turn, rz + q.lean); body.scale.set(1 - sq * .4, 1 + sq, 1 - sq * .4); rig.rotation.y = ry; tick.forEach(f => f(t));
    },
    dispose() { root.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) if (m) { for (const k of ['map', 'emissiveMap', 'bumpMap', 'alphaMap']) if (m[k] && !m[k].userData.keep) m[k].dispose(); m.dispose(); } }); },
  };
}
/** Each of his moves and how long it takes, in seconds. */
const LONG = { spin: .9, hop: 1.1, wave: 1, roll: 1, flip: 1.05, dance: 3, zoom: 2.2, nod: 1.1, nap: 4.2 };
/** The light he's seen in: a warm window up left, a cool one on the right, a glow from the ground. */
export function light(gl, scene, k = 1) {
  const s = new T.Scene(), box = (c, p, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = col('#10142c'); box('#fff1d8', [-3, 4, 4], 3.4, 2.6, 7); box('#8fb8ff', [5, 1.5, 1], 2, 5, 3.2); box('#ff9ad0', [-5, 0, -2], 2, 4, 2); box('#ffffff', [0, 6, -1], 5, 1.4, 4); box('#6a78a8', [0, -4, 0], 9, 9, 1.1); box('#ffe6c4', [1.5, 1, 6], 3, 3, 1.6);
  const pm = new T.PMREMGenerator(gl), env = pm.fromScene(s, .03).texture; pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  scene.environment = env; scene.environmentIntensity = .85 * k; const sun = new T.DirectionalLight('#fff0dc', 1.7 * k); sun.position.set(-2, 3.5, 4); const rim = new T.DirectionalLight('#7fc4ff', 1.5 * k); rim.position.set(3, 2, -3.5); scene.add(sun, rim, new T.HemisphereLight('#c8d8ff', '#3a2440', .5 * k)); return env;
}
const renderer = (canvas, extra) => { const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', ...extra }); gl.setClearColor(0, 0); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; return gl; };

/** A live mini on a turntable: the workshop and the interview. Drag to turn him, tap and he hops. */
export async function makeStage(canvas, look, { calm = false, tapped, rest = -.32 } = {}) {
  const gl = renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 20); light(gl, scene); let mini = await makeMini(look), dead = false, raf = 0, still = calm, yaw = rest - .03, spin = 0, drag = null, W = 0, t = 0, last = 0, queue = 0, moves = ['hop', 'spin', 'wave'], n = 0, turn = 0, tall = 1.42;
  const reach = (l) => { const k = l.kit; tall = !k ? 1.42 : l.rider ? 1.72 : ['lamp', 'radio', 'booster', 'birdhouse', 'crater', 'shell', 'mailbag'].includes(k.pack) || k.lv > 1 ? 1.56 : 1.46; tall = Math.max(tall, (WIDE[l.back] ?? 0) + (k ? .12 : .02), l.aura && l.aura !== 'none' ? 1.54 : 0); }; reach(look); scene.add(mini.root); const shade = new T.Mesh(new T.CircleGeometry(.42, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=1.-length(u);gl_FragColor=vec4(.01,.0,.05,max(0.,d)*max(0.,d)*.85);}' })); shade.rotation.x = -PI / 2; shade.position.y = .002; scene.add(shade);
  const fit = fitter(gl, canvas), size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1); fit(d); cam.aspect = W = w / h; const need = Math.max(tall, 1.3 * tall / 1.42 / W); cam.position.set(0, .72, need / (2 * Math.tan(13 * PI / 180))); cam.lookAt(0, .56 + (tall - 1.42) * .3, 0); cam.updateProjectionMatrix(); PX.value = canvas.height / 2; };
  const draw = (now) => { raf = requestAnimationFrame(draw); if (document.hidden) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; size(); if (!still) t += dt; if (!drag) { yaw += spin * dt; spin *= Math.exp(-dt * 2.4); if (Math.abs(spin) < .05) yaw += near(yaw, still ? rest : facing(turn) + rest + .32) * Math.min(1, dt * 1.8); } if (!still && !drag) turn += dt; mini.root.rotation.y = yaw; U.t.value = t; mini.step(t); gl.render(scene, cam); };
  const off = new AbortController(), sig = { signal: off.signal };
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: 0 }; spin = 0; try { canvas.setPointerCapture(e.pointerId); } catch { /* a test finger */ } }, sig);
  canvas.addEventListener('pointermove', e => { if (!drag) return; const d = (e.clientX - drag.x) * .012; yaw += d; spin = d / Math.max(.004, (e.timeStamp - drag.t) / 1000); drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0)); drag.x = e.clientX; drag.t = e.timeStamp; }, sig);
  const up = e => { if (drag && drag.moved < 11 && e.type === 'pointerup') { mini.act(tapped?.() ?? moves[n++ % 3]); if (still) { still = false; setTimeout(() => { still = calm; }, 1100); } } drag = null; }; canvas.addEventListener('pointerup', up, sig); canvas.addEventListener('pointercancel', up, sig);
  raf = requestAnimationFrame(draw);
  return {
    async wear(next) { const q = ++queue, m = await makeMini(next); if (dead || q !== queue) return m.dispose(); scene.remove(mini.root); mini.dispose(); mini = m; scene.add(m.root); reach(next); },
    /** Shows him from all round, once, and ends up facing you. */
    round() { turn = 6.5; },
    /** Which way he stands from now on, so there's something to see of what's on his back. */
    stand(y) { rest = y; turn = 0; }, act: (k) => mini.act(k), turn: (y) => { yaw = y; spin = 0; }, setStill(on) { still = on || calm; },
    dispose() { dead = true; cancelAnimationFrame(raf); off.abort(); mini.dispose(); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}

// ---- pictures of minis, for everywhere a face goes ----
let booth = null, line = Promise.resolve();
/** Takes a picture of a mini: 'face' is head and shoulders, 'full' is all of him, and 'stand' is all of him from the same spot every time, so two of them side by side are stood on the same floor. One at a time, on one hidden canvas. */
const open = () => booth ??= (() => { const gl = renderer(document.createElement('canvas'), { preserveDrawingBuffer: true }), scene = new T.Scene(); light(gl, scene); return { gl, scene, cam: new T.PerspectiveCamera(22, 1, .1, 20) }; })();
const develop = (gl) => new Promise((ok, no) => gl.domElement.toBlob(b => b ? ok(URL.createObjectURL(b)) : no(new Error('blank')), 'image/png'));
const next = (wanted, f) => { const job = line.then(async () => { if (!wanted()) throw new Error('nobody waiting'); return f(open()); }); line = job.catch(() => {}); return job; };
/** A picture of a critter, as grown as it is. Same booth, same queue. */
export const shootPet = (id, level, px = 160, wanted = () => true) => next(wanted, async ({ gl, scene, cam }) => {
  const { critter3d } = await import('./critters3d.js'), o = critter3d(id, level, 14); if (!o) throw new Error('nobody');
  gl.setSize(px, px, false); scene.add(o.root); o.root.rotation.y = -.5; for (let i = 0; i < 12; i++) o.step(2 + i / 12, 1 / 12, 0);
  frame(cam, o, 1.04); gl.render(scene, cam); scene.remove(o.root); const url = await develop(gl); o.root.traverse(x => x.geometry?.dispose()); return url;
});
/** A pack by itself, stood where you can see the front of it. */
export const shootBag = (kit, px = 200, wanted = () => true) => next(wanted, async ({ gl, scene, cam }) => {
  const tick = [], { makePack } = await import('./packs.js'), g = await makePack({ T, PI, col, put, flat, glow, ball, lathe, tube, slab, paint, body: (await parts()).body }, kit, '', tick), o = new T.Group(); o.add(g); gl.setSize(px, px, false); scene.add(o); o.rotation.y = PI - .42; tick.forEach(f => f(2.4));
  frame(cam, { root: o }, kit.lv > 1 ? 1.34 : 1.12); PX.value = px / 2; gl.render(scene, cam); scene.remove(o); const url = await develop(gl); o.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); return url;
});
/** Him in the middle of one of his habits, wearing what he wears. Wider than it's tall. */
export const shootHabit = (q, look, px = 400, wanted = () => true) => next(wanted, async ({ gl, scene, cam }) => {
  const { moment } = await import('./habits.js'), h = px * .8, was = U.t.value; PX.value = h / 2; const m = await moment(q.id, q.k, look, q.pal, PX, makeMini); gl.setSize(px, h, false); scene.add(m.root); const pool = new T.Mesh(new T.CircleGeometry(1.5, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(.0,.0,.05,d*d*.62);}' })); pool.rotation.x = -PI / 2; pool.position.y = -.004; m.root.add(pool);
  const d = m.tall / (2 * Math.tan(cam.fov * PI / 360)); cam.aspect = 1.25; cam.position.set(m.x, m.y + d * .16, d); cam.lookAt(m.x, m.y, 0); cam.updateProjectionMatrix(); U.t.value = 3; gl.render(scene, cam); scene.remove(m.root); const url = await develop(gl); m.drop(); pool.geometry.dispose(); pool.material.dispose(); cam.aspect = 1; cam.updateProjectionMatrix(); U.t.value = was; return url;
});
/** Where to stand to see all of one, ears and antlers too, but not the moon it's grown overhead. */
export const frame = (cam, o, room = 1.15) => { const box = new T.Box3(), v = new T.Vector3(), b = new T.Box3(); o.root.updateWorldMatrix(true, true); o.root.traverse(x => { if (!x.isMesh || x.userData.strands || !(x.material.isMeshStandardMaterial || (o.lit && x.material.userData.own === 'lit'))) return; x.geometry.computeBoundingBox(); box.union(b.copy(x.geometry.boundingBox).applyMatrix4(x.matrixWorld)); }); box.getCenter(v); const h = Math.max(box.max.y - box.min.y, (box.max.x - box.min.x) * .92, .3) * room, k = Math.tan(cam.fov * PI / 360); cam.position.set(0, v.y + h * .16, h / (2 * k) + (box.max.z - box.min.z) * .4); cam.lookAt(0, v.y, 0); cam.updateProjectionMatrix(); return h; };
/** One critter on a slow turntable. Drag to turn it, tap and it hops. It always comes back round to face you. */
export async function makePetStage(canvas, id, level, { calm = false } = {}) {
  const { critter3d } = await import('./critters3d.js'), gl = renderer(canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 20), fit = fitter(gl, canvas); light(gl, scene);
  const roomy = (l) => l >= 10 ? 1.44 : 1.2; let lv = level, o = null, dead = false, raf = 0, last = 0, t = 0, yaw = -.45, spin = 0, drag = null, hop = 9; const pool = new T.Mesh(new T.CircleGeometry(1, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(.0,.0,.05,d*d*.8);}' })); pool.rotation.x = -PI / 2; pool.position.y = .003; scene.add(pool);
  const wear = (k, l) => { if (o) { scene.remove(o.root); o.root.traverse(x => x.geometry?.dispose()); } o = critter3d(k, l, 14); if (!o) return; o.root.rotation.y = -.45; for (let i = 0; i < 8; i++) o.step(t + i / 12, 1 / 12, 0); scene.add(o.root); pool.scale.setScalar(o.r * 1.5); pool.visible = !o.fly; frame(cam, o, roomy(l)); lv = l; hop = 0; }; wear(id, level);
  const draw = (now) => { raf = requestAnimationFrame(draw); if (document.hidden || !o) return; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; const s = fit(Math.min(2, devicePixelRatio || 1)); if (!s) return; if (s.fresh) { cam.aspect = s.w / s.h; frame(cam, o, roomy(lv) / Math.min(1, cam.aspect)); } if (!calm) t += dt; hop += dt; if (!drag) { yaw += spin * dt; spin *= Math.exp(-dt * 2.2); if (Math.abs(spin) < .06) { const home = calm ? -.45 : facing(t); yaw += near(yaw, home) * Math.min(1, dt * 1.8); } } o.root.rotation.y = yaw; o.root.position.y = hop < .5 && !calm ? Math.sin(hop / .5 * PI) * o.h * .22 : 0; o.step(t, dt, 0); gl.render(scene, cam); };
  const off = spinner(canvas, { down: () => { drag = true; spin = 0; }, turn: (d, v) => { yaw += d; spin = v; }, up: (tap) => { drag = null; if (tap) hop = 0; } }); raf = requestAnimationFrame(draw);
  return { wear, dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); off(); o?.root.traverse(x => x.geometry?.dispose()); scene.environment?.dispose(); gl.dispose(); gl.forceContextLoss(); } };
}
const near = (a, b) => ((b - a + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI;
/** Turns to be looked at from all round, then faces you again for a good while. Forward is where he starts, and where he always ends up. */
const facing = (t) => { const u = t % 11, k = Math.min(1, Math.max(0, (u - 6.5) / 4)); return -.32 + Math.sin(t * .6) * .16 + PI * 2 * k * k * (3 - 2 * k); };
/** A finger on a turntable. */
function spinner(canvas, { down, turn, up }) {
  const off = new AbortController(), sig = { signal: off.signal }; let g = null;
  canvas.addEventListener('pointerdown', e => { g = { x: e.clientX, t: e.timeStamp, moved: 0 }; down(); try { canvas.setPointerCapture(e.pointerId); } catch { /* a test finger */ } }, sig);
  canvas.addEventListener('pointermove', e => { if (!g) return; const d = (e.clientX - g.x) * .012; turn(d, d / Math.max(.004, (e.timeStamp - g.t) / 1000)); g.moved += Math.abs(e.clientX - g.x); g.x = e.clientX; g.t = e.timeStamp; }, sig);
  const end = e => { const tap = g && g.moved < 8 && e.type === 'pointerup'; if (g) up(tap); g = null; }; canvas.addEventListener('pointerup', end, sig); canvas.addEventListener('pointercancel', end, sig); return () => off.abort();
}
/** How far back to stand for what's on his back. */
const WIDE = { wings: 1.66, moth: 1.5, butterfly: 1.42, balloon: 1.72, flag: 1.86, cape: 1.34, surf: 1.42, sword: 1.3, guitar: 1.3, jets: 1.36, backpack: 1.26 };
export function shoot(look, kind = 'face', px = 192, wanted = () => true) {
  return next(wanted, async () => {
    const { gl, scene, cam } = booth, m = await makeMini(look); gl.setSize(px, px, false); scene.add(m.root); PX.value = px / 2;
    const tall = ['wizard', 'crown', 'halo', 'antlers', 'party', 'toque', 'tophat', 'cowboy', 'chef', 'santa', 'pirate', 'frog', 'astro', 'miner', 'beanie', 'ushanka'].includes(look.hat) || ['note', 'snowflake', 'satellite', 'planet', 'neon'].includes(look.top); const carrying = look.kit && kind !== 'face' && kind !== 'wheel' && kind !== 'back'; const [h, y] = kind === 'stand' ? [1.5, .73] : kind === 'wheel' ? [.5, .19] : kind === 'pack' ? look.rider ? [1.62, .72] : ['lamp', 'radio'].includes(look.kit?.pack) || look.kit?.lv > 1 ? [1.42, .68] : [1.2, .56] : carrying ? [Math.max(look.rider ? 1.5 : 1.24, WIDE[look.back] ?? 0), look.rider || look.back === 'balloon' || look.back === 'flag' ? .7 : .6] : kind === 'full' || kind === 'back' ? [Math.max(1.2, WIDE[look.back] ?? 0, look.aura !== 'none' ? 1.4 : 0), look.back === 'flag' ? .84 : look.back === 'balloon' ? .76 : look.back === 'wings' ? .66 : .57] : look.hat === 'astro' ? [1.2, .6] : [tall ? 1.02 : .9, tall ? .66 : .58];
    m.root.rotation.y = kind === 'pack' ? Math.PI - .4 : kind === 'wheel' ? -.98 : kind === 'back' ? PI - .42 : kind === 'stand' ? -.3 : carrying ? -.62 : kind === 'full' ? -.38 : -.24; cam.position.set(0, y + .12, h / (2 * Math.tan(11 * PI / 180))); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
    U.t.value = 2.4; m.step(2.4); m.body.rotation.z = 0; gl.render(scene, cam); scene.remove(m.root);
    const url = await develop(gl); m.dispose(); return url;
  });
}
/** For the Store's display (shelf.js), which shows one thing by itself. */
export const bench = { moonS: TOOLS.moonS, starS: TOOLS.starS, hatOn, topOn, backOn, wheelOf, PX, parts, paint, flat, put, glow, ball, lathe, tube, slab, col, eyes, aura, renderer, spinner, next, develop, near };
export { T, U };
