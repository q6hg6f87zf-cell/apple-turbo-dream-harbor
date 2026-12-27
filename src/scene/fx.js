// @ts-nocheck
// What the moon and the woods share: soft dots, puffs of dust and steam, light for metal, and the final picture (bloom, tone, grain).
import * as T from '../vendor/three.module.min.js';

export const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}`;

export function makeDot() {  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); for (let i = 1; i <= 12; i++) { const q = i / 12; g.addColorStop(q, `rgba(255,255,255,${Math.pow(1 - q, 3.4) * .7})`); }; x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }

export function roomLight(gl, scene) {
   // reflections for the metal: soft panels in a dark room
    const s = new T.Scene(); s.background = new T.Color('#05080d');
    const panel = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel('#fff0dc', 10, 5, 5, 6, 6, 6); panel('#8fb6ff', 4.5, 3, 9, -9, 3, -3); panel('#ffffff', 5, 7, 1.2, 0, 9, 1); panel('#ffc48c', 1.6, 3, 5, 8, 0, -5); panel('#57ff9d', 1.4, 7, 2, -2, 1, -10); panel('#8a8580', .75, 26, 26, 0, -7, 0); panel('#cfe0ff', 2.4, 2, 6, -5, 2, 8);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .035).texture; scene.environmentIntensity = 1.15; pm.dispose();
  }

export function makePuffs(dot, NP) {
  const pp = new Float32Array(NP * 3), pa = new Float32Array(NP * 4), vel = [], life = new Float32Array(NP).fill(1), dur = new Float32Array(NP).fill(1); for (let i = 0; i < NP; i++) vel.push(new T.Vector3());
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('a', new T.BufferAttribute(pa, 4));
  const puffs = new T.Points(pg, new T.ShaderMaterial({ uniforms: { map: { value: dot }, sc: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 a;uniform float sc;varying vec4 v;void main(){v=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=a.x*sc/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: NOISE + 'varying vec4 v;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;float n=n2(c*7.+v.z*31.);float al=smoothstep(1.,.05,d+(n-.5)*.7)*v.y;vec3 col=v.w>.5?vec3(.62,.59,.55):mix(vec3(.55,.62,.70),vec3(.95,.93,.90),n);gl_FragColor=vec4(col*.85,al);}' })); puffs.frustumCulled = false;
  let pi = 0; const emit = (p, vx, vy, vz, s, d, kind) => { const i = pi++ % NP; p.toArray(pp, i * 3); vel[i].set(vx, vy, vz); life[i] = 0; dur[i] = d; pa[i * 4] = s; pa[i * 4 + 2] = Math.random(); pa[i * 4 + 3] = kind; };
  return {
    points: puffs, emit, scale: puffs.material.uniforms.sc,
    step(dt) {
      for (let i = 0; i < NP; i++) { if (life[i] >= 1) { pa[i * 4 + 1] = 0; continue; } life[i] += dt / dur[i]; const k = pa[i * 4 + 3]; vel[i].y -= dt * (k ? .62 : -.04); vel[i].multiplyScalar(Math.exp(-dt * (k ? .5 : .75))); pp[i * 3] += vel[i].x * dt; pp[i * 3 + 1] += vel[i].y * dt; pp[i * 3 + 2] += vel[i].z * dt; pa[i * 4] += dt * (k ? .35 : .42); pa[i * 4 + 1] = Math.sin(Math.min(1, life[i] * 5) * 1.57) * Math.pow(1 - Math.min(1, life[i]), 1.4) * (k ? .34 : .36); }
      pg.attributes.position.needsUpdate = pg.attributes.a.needsUpdate = true;
    }
  };
}

export function makeFinish(gl) {
  const rtO = { type: T.HalfFloatType, samples: 4 }, full = new T.WebGLRenderTarget(4, 4, rtO), lo = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', Q = (uniforms, f) => new T.ShaderMaterial({ uniforms, vertexShader: QV, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
  const bright = Q({ m: { value: null }, p: { value: new T.Vector2() } }, 'uniform sampler2D m;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);c+=min(texture2D(m,u+o*p).rgb,vec3(8.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.);}');
  const blur = Q({ m: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D m;uniform vec2 d;void main(){vec3 c=texture2D(m,u).rgb*.2270270;c+=(texture2D(m,u+d*1.3846).rgb+texture2D(m,u-d*1.3846).rgb)*.3162162;c+=(texture2D(m,u+d*3.2308).rgb+texture2D(m,u-d*3.2308).rgb)*.0702703;gl_FragColor=vec4(c,1.);}');
  const fin = Q({ m: { value: null }, b: { value: null }, c: { value: null }, t: { value: 0 }, asp: { value: 1 }, fade: { value: 0 } }, `uniform sampler2D m,b,c;uniform float t,asp,fade;vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.70)return c;float d=.30,n=1.-d*d/(p+d-.70);c*=n/p;float g=1.-1./(.18*(p-n)+1.);return mix(c,vec3(n),g);}
    void main(){vec3 k=texture2D(m,u).rgb+texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.75;vec2 q=u-.5;k*=1.-dot(q,q)*.62;k=neutral(k*1.42);k=mix(vec3(dot(k,vec3(.2126,.7152,.0722))),k,.94);k=mix(k*12.92,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k));
    float n=fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453);k+=(n-.5)*.018;gl_FragColor=vec4(k*fade,1.);}`);
  const pass = (mat, to) => { quad.material = mat; gl.setRenderTarget(to); gl.render(qs, qc); };
  return {
    resize(a, b) { full.setSize(a, b); lo[0].setSize(a >> 2, b >> 2); lo[1].setSize(a >> 2, b >> 2); lo[2].setSize(a >> 4, b >> 4); lo[3].setSize(a >> 4, b >> 4); },
    draw(scene, cam, t, fade) {
    gl.setRenderTarget(full); gl.render(scene, cam);
    bright.uniforms.m.value = full.texture; bright.uniforms.p.value.set(1 / full.width, 1 / full.height); pass(bright, lo[0]);
    const bl = (a, b, k) => { blur.uniforms.m.value = a.texture; blur.uniforms.d.value.set(k / a.width, 0); pass(blur, b); blur.uniforms.m.value = b.texture; blur.uniforms.d.value.set(0, k / a.height); pass(blur, a); };
    bl(lo[0], lo[1], 1); blur.uniforms.m.value = lo[0].texture; blur.uniforms.d.value.set(0, 0); pass(blur, lo[2]); bl(lo[2], lo[3], 1); bl(lo[2], lo[3], 2);
    fin.uniforms.m.value = full.texture; fin.uniforms.b.value = lo[0].texture; fin.uniforms.c.value = lo[2].texture; fin.uniforms.t.value = t % 7; fin.uniforms.fade.value = fade; pass(fin, null);
  }
  };
}
