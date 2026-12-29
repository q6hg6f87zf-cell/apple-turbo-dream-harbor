// @ts-nocheck
// What the arcade's games share: a sky worth looking at, light trails, and a way of keeping up whatever the phone.
import * as T from '../vendor/three.module.min.js';
import { fitter } from './fit.js';
import { NOISE } from './fx.js';

export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
/** These shaders paint straight to the screen, so their colours mustn't be converted on the way. */
export const raw = (h) => new T.Color(h).convertLinearToSRGB();
export const GLSL = NOISE + `
float star(vec3 d,float n,float cut,float t){vec3 a=abs(d);vec2 p=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.zy/a.x+7.:d.xy/a.z+3.;p*=n;vec2 k=floor(p);float h=h1(k+11.);if(h<cut)return 0.;vec2 o=vec2(h1(k+3.1),h1(k+8.7))*.6+.2;float r=length(fract(p)-o),m=(h-cut)/(1.-cut);return smoothstep(.05+.08*m*m,0.,r)*(.35+.95*m)*(.72+.28*sin(t*(1.+h1(k+1.)*2.5)+h*90.));}`;

/**
 * Keeps it smooth. It watches how long each picture really takes and draws a little softer when the phone can't keep up, a little sharper
 * again when it can. A phone saving its battery runs at half speed whatever it's given, so if softer didn't help it's put back and left.
 */
export function steady(gl, canvas, cap) {
  const fit = fitter(gl, canvas); let k = 1, sum = 0, n = 0, was = 0, done = false, good = 0, warmup = 12; const top = Math.min(cap, devicePixelRatio || 1);
  return {
    get k() { return k; }, size() { return fit(top * k); },
    tick(ms) {
      if (window.photo || warmup-- > 0 || ms > 400) return; sum += ms; if (++n < 40 && !(n > 6 && sum > 900)) return; const each = sum / n; sum = n = 0;
      if (each > 24 && !done) { if (was && each > was * .93 && each < 40) { k = Math.min(1, k / .82); done = true; } else if (k > .52) { was = each; k = Math.max(.52, k * .82); warmup = 6; good = 0; } }
      else if (each < 14 && k < 1 && !done) { if (++good > 8) { k = Math.min(1, k * 1.1); good = 0; was = 0; } }
    },
  };
}

/** A sky for running under: thousands of stars, a cloud of gas, northern lights, two rows of far hills, and a glow where it meets the ground. */
export function skyDome(U) {
  const o = new T.Mesh(new T.SphereGeometry(300, 40, 26), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: GLSL + `varying vec3 d;uniform vec3 hi,lo,rim,au,hill;uniform float t,turn;
float ridge(float a,float s){float v=0.,k=.5;a*=s;for(int i=0;i<5;i++){v+=k*(1.-abs(n2(vec2(a,float(i)*7.3))*2.-1.));a=a*2.07+3.7;k*=.5;}return v;}
void main(){vec3 n=normalize(d);float y=n.y,az=atan(n.x,-n.z)+turn;vec3 r=vec3(sin(az),0.,-cos(az))*sqrt(max(0.,1.-y*y));r.y=y;
vec3 c=mix(lo,hi,smoothstep(0.,.62,y));c+=rim*(exp(-abs(y)*7.)*.62+exp(-abs(y)*24.)*.35);
float band=exp(-pow(dot(r,normalize(vec3(.62,.50,.60)))*2.5,2.));float g=f2(r.xy*3.6+r.z*2.4),g2=f2(r.zy*6.2-r.x*3.1+4.);c+=(rim*.65+au*.4)*band*smoothstep(.34,.85,g)*(.35+g2)*.62*smoothstep(0.,.2,y);
float s=star(r,24.,.955,t)+star(r,46.,.94,t)*.7+star(r,90.,.91,t)*.45*(.4+band*1.5);c+=vec3(.93,.95,1.)*s*smoothstep(.02,.22,y);
for(int i=0;i<2;i++){float f=float(i),w=az*2.1+f*2.3+.5*sin(az*2.+t*.07+f*2.);float cu=.15+.045*sin(w)+f*.10+.03*n2(vec2(az*7.,t*.14+f*4.));float a=smoothstep(cu,cu+.016,y)*exp(-(y-cu)*(7.5-f*2.));float ra=.4+.85*pow(n2(vec2(az*(32.+f*12.)+t*.2,y*1.3+f*7.)),1.7);c+=mix(au,rim.brg*1.3,clamp((y-cu)*4.2,0.,1.))*a*ra*smoothstep(.18,.66,n2(vec2(az*1.5+t*.03,f*5.)))*.85;}
float m1=.028+.150*ridge(az*1.,1.9),q=m1-y;if(q>0.){float rk=n2(vec2(az*46.+q*60.,q*40.))*.6+n2(vec2(az*110.-q*140.,q*90.))*.4;float lt=smoothstep(.30,.74,rk+.14-q*2.);c=mix(hill,hill*2.7+rim*.12,lt*.62)+rim*.22*exp(-y*16.);}
float m2=.002+.036*ridge(az+4.,3.4);c=mix(c,hill*.8+rim*.24*exp(-max(y,0.)*22.),smoothstep(.0,-.004,y-m2));c=mix(c,mix(lo,rim,.34),smoothstep(.055,-.005,y));c+=rim*.20*exp(-abs(y)*26.);
gl_FragColor=vec4(c,1.);}` }));
  o.frustumCulled = false; o.renderOrder = -10; return o;
}
/** A world with air round it. */
export function planet(map, R, air) {
  const g = new T.Group(), sun = new T.Vector3(.35, .5, .72).normalize(), v = 'varying vec3 n,v;varying vec2 q;void main(){q=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}';
  const ball = new T.Mesh(new T.SphereGeometry(R, 56, 40), new T.ShaderMaterial({ fog: false, uniforms: { m: { value: map }, a: { value: raw(air) }, s: { value: sun } }, vertexShader: v, fragmentShader: 'varying vec3 n,v;varying vec2 q;uniform sampler2D m;uniform vec3 a,s;void main(){vec3 N=normalize(n);float l=dot(N,s),f=pow(1.-max(0.,dot(N,normalize(v))),2.6);vec3 c=pow(texture2D(m,q).rgb,vec3(.4545));c*=.05+1.18*smoothstep(-.12,.75,l);c+=a*f*(.25+1.1*smoothstep(-.3,.6,l));gl_FragColor=vec4(c,1.);}' }));
  const shell = new T.Mesh(new T.SphereGeometry(R * 1.16, 48, 32), new T.ShaderMaterial({ fog: false, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { a: { value: raw(air) }, s: { value: sun } }, vertexShader: v, fragmentShader: 'varying vec3 n,v;uniform vec3 a,s;void main(){vec3 N=normalize(n);float f=pow(max(0.,-dot(N,normalize(v))),3.4)*3.2;gl_FragColor=vec4(a*f*(.18+.9*smoothstep(-.5,.6,dot(-N,s)*-1.)),1.);}' }));
  ball.renderOrder = -8; shell.renderOrder = -9; g.add(shell, ball); g.userData.ball = ball; return g;
}
/** A tail of light that follows a point. Give it where that is each frame. */
export function trail(n, wide, color, { flat = false, gain = 1 } = {}) {
  const P = new Float32Array(n * 6), A = new Float32Array(n * 4), I = []; for (let i = 0; i < n; i++) { A.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); if (i < n - 1) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('a', new T.BufferAttribute(A, 2)); g.setIndex(I);
  const c = { value: raw(color) }, k = { value: 1 }, o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, blending: T.AdditiveBlending, uniforms: { c, k }, vertexShader: 'attribute vec2 a;varying vec2 u;void main(){u=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform vec3 c;uniform float k;void main(){float w=abs(u.y-.5)*2.;float f=pow(1.-u.x,1.6)*k*${gain.toFixed(2)};gl_FragColor=vec4((mix(c,vec3(1.),smoothstep(.5,0.,w)*.75)*smoothstep(1.,.1,w))*f,1.);}` })); o.frustumCulled = false; o.renderOrder = 3;
  const pts = Array.from({ length: n }, () => [0, 0, 0]);
  return { o, c, k, reset(x, y, z) { for (const p of pts) { p[0] = x; p[1] = y; p[2] = z; } }, slide(dz) { for (const p of pts) p[2] += dz; }, add(x, y, z) { const p = pts.pop(); p[0] = x; p[1] = y; p[2] = z; pts.unshift(p); },
    draw() { for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], r = pts[Math.max(0, i - 1)], w = wide * (1 - i / n * .7); let nx, ny; if (flat) { nx = 1; ny = 0; } else { const dx = r[0] - q[0], dy = r[1] - q[1], l = Math.hypot(dx, dy) || 1; nx = -dy / l; ny = dx / l; } P[i * 6] = p[0] + nx * w; P[i * 6 + 1] = p[1] + ny * w; P[i * 6 + 2] = p[2]; P[i * 6 + 3] = p[0] - nx * w; P[i * 6 + 4] = p[1] - ny * w; P[i * 6 + 5] = p[2]; } g.attributes.position.needsUpdate = true; } };
}
/** Several shapes in one, each with its own colour and how much it glows, so a whole thing is drawn in a single go. */
export function fuse(list) {
  const P = [], N = [], C = [], L = [], I = [], m4 = new T.Matrix4(), v = new T.Vector3(), n3 = new T.Matrix3(), k = new T.Color(); let at = 0;
  for (const [g, c, x = 0, y = 0, z = 0, r = [0, 0, 0], s = 1, glow = 0] of list) {
    m4.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(...r)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)); n3.getNormalMatrix(m4); const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); const w = v.clone(); v.fromBufferAttribute(q, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); if (typeof c === 'function') k.set(c(w, v)); else k.set(c); C.push(k.r, k.g, k.b); L.push(glow); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + at); else for (let i = 0; i < p.count; i++) I.push(i + at); at += p.count; g.dispose();
  }
  const o = new T.BufferGeometry(); for (const [n, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['lit', L, 1]]) o.setAttribute(n, new T.Float32BufferAttribute(a, w)); o.setIndex(I); return o;
}
/** Paint for fused things: their own colours, lit from inside wherever they said, with a cold edge so they stand out from the dark. */
export function paint(more, o = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, ...o }), rim = { value: raw('#8ab0ff') }; m.userData.rim = rim;
  m.onBeforeCompile = (s) => { s.uniforms.rimc = rim; s.vertexShader = 'attribute float lit;varying float vLit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=lit;'); s.fragmentShader = 'varying float vLit;uniform vec3 rimc;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fz=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),3.);totalEmissiveRadiance+=vColor*vLit*2.2+rimc*rimc*fz*.55;'); more?.(s); };
  m.customProgramCacheKey = () => 'arcade' + (more ? more.name || 'x' : ''); return m;
}
/** A fat little star. */
export function starShape(R = .26, r = .13, deep = .07) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: .045, bevelThickness: .045, bevelSegments: 4 }); g.center(); return g; }
/** Soft lights wherever they're wanted, all in one go: `put(i, x, y, z, size, colour, strength)`, then `draw(how many)`. */
export function glows(n, px, bend = '') {
  const P = new Float32Array(n * 3), S = new Float32Array(n * 2), C = new Float32Array(n * 3), g = new T.BufferGeometry(), k = new T.Color(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('s', new T.BufferAttribute(S, 2)); g.setAttribute('c', new T.BufferAttribute(C, 3));
  const u = { px }, o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: `attribute vec2 s;attribute vec3 c;uniform float px;${bend ? 'uniform vec2 bd;' : ''}varying vec3 q;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);${bend}q=c*s.y;gl_Position=projectionMatrix*mvPosition;gl_PointSize=s.x*px*projectionMatrix[1][1]/max(.4,-mvPosition.z);}`, fragmentShader: 'varying vec3 q;void main(){vec2 u=gl_PointCoord*2.-1.;float d=dot(u,u);if(d>1.)discard;float f=pow(1.-d,3.);gl_FragColor=vec4(q*f+vec3(1.)*pow(1.-d,14.)*max(q.r,max(q.g,q.b))*.5,1.);}' })); o.frustumCulled = false; o.renderOrder = 4;
  return { o, u, put(i, x, y, z, size, color, f = 1) { if (i >= n) return; P.set([x, y, z], i * 3); S.set([size, f], i * 2); if (color) { k.set(color).convertLinearToSRGB(); k.toArray(C, i * 3); } }, draw(m) { g.setDrawRange(0, Math.min(n, m)); g.attributes.position.needsUpdate = g.attributes.s.needsUpdate = g.attributes.c.needsUpdate = true; } };
}
