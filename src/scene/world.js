// @ts-nocheck
// The little moon, the sky, the camera and the light. One scene for the whole app; tabs only move the camera.
import * as T from '../vendor/three.module.min.js';
import { makeTyrone } from './tyrone.js';
import { makeTitle } from './title.js';

// Every tab is its own place in the sky. a, b, c: the aurora from its foot to its top. low, high: the glow at the horizon and overhead.
const MOODS = {
  home: { a: '#1dff8c', b: '#0fa8ff', c: '#a13cff', low: '#0d6f78', high: '#14286e', rim: '#9fc4ff', k: .36 },
  join: { a: '#ffd25e', b: '#ff7a34', c: '#ff3f7a', low: '#b3571a', high: '#43164f', rim: '#ffc48a', k: .34 },
  squad: { a: '#58c8ff', b: '#6a45ff', c: '#ff56e6', low: '#5a22b4', high: '#1a1270', rim: '#b79bff', k: .36 },
  tyrone: { a: '#ffc04a', b: '#ff5a2a', c: '#c8246e', low: '#ac4218', high: '#3b0f42', rim: '#ffa060', k: .34 },
  stories: { a: '#ff7ab8', b: '#ff2a6e', c: '#7a2cff', low: '#a8185e', high: '#2c0a56', rim: '#ff78b4', k: .36 },
  you: { a: '#6ff0ff', b: '#3672ff', c: '#ffcf7a', low: '#155c9e', high: '#141a6a', rim: '#93e4ff', k: .36 }
};

const R = 20, H0 = -.449982, H1 = .414584, TAU = Math.PI * 2;
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;

export async function makeWorld(canvas, { onProgress = () => {}, calm = false } = {}) {
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const aniso = Math.min(small ? 4 : 8, gl.capabilities.getMaxAnisotropy());
  const L = new T.TextureLoader(), files = ['moon-a2.jpg', 'moon-n2.jpg', 'dust-n.jpg', 'metal.jpg', 'moon-h.png', 'earth-day.jpg', 'earth-night.jpg', 'earth-clouds.jpg'];
  let done = 0;
  const [albedo, normal, dust, metal, height, day, night, clouds] = await Promise.all(files.map(f => L.loadAsync('/world/' + f).then(t => { onProgress(++done / files.length); return t; })));
  for (const t of [albedo, day, night]) t.colorSpace = T.SRGBColorSpace;
  for (const t of [albedo, normal, dust]) { t.wrapS = T.RepeatWrapping; t.anisotropy = aniso; }
  dust.wrapT = T.RepeatWrapping;

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .1, 900), sunDir = new T.Vector3(.74, .46, .46).normalize();

  // ---- height lookup, shared by the ground mesh, the rocks and the wheel ----
  const hc = document.createElement('canvas'); hc.width = 1024; hc.height = 512; const hx = hc.getContext('2d', { willReadFrequently: true }); hx.drawImage(height.image, 0, 0);
  let hd; try { hd = hx.getImageData(0, 0, 1024, 512).data; } catch { hd = new Uint8Array(1024 * 512 * 4).fill(133); }
  const hAt = (u, v) => { // u around, v 0 top..1 bottom
    let x = ((u % 1 + 1) % 1) * 1024 - .5, y = clamp(v * 512 - .5, 0, 510.99); if (x < 0) x += 1024;
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, g = (a, b) => hd[(b * 1024 + (a % 1024)) * 4];
    return H0 + (H1 - H0) / 255 * lerp(lerp(g(i, j), g(i + 1, j), fx), lerp(g(i, j + 1), g(i + 1, j + 1), fx), fy);
  };
  const ground = (phi, lam) => R + hAt(phi / TAU, .5 + lam / Math.PI);
  const place = (phi, lam, up = 0) => new T.Vector3(Math.sin(lam), -Math.cos(phi) * Math.cos(lam), Math.sin(phi) * Math.cos(lam)).multiplyScalar(ground(phi, lam) + up);

  // ---- sky, painted once into a cube ----
  const cube = new T.WebGLCubeRenderTarget(small ? 512 : 1024, { type: T.HalfFloatType });
  {
    const s = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({
      side: T.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: NOISE + `varying vec3 d;float f3(vec3 p){return (f2(p.xy+p.z*.7)+f2(p.yz+3.1+p.x*.6)+f2(p.zx+7.7+p.y*.8))/3.;}
      void main(){vec3 p=normalize(d);vec3 ax=normalize(vec3(.75,.42,-.52));float b=dot(p,ax);float w=f3(p*2.6)-.47;float band=exp(-pow((b+w*.55)*3.2,2.));
      float cl=f3(p*5.+2.),fine=f3(p*13.);float lane=smoothstep(.44,.60,f3(p*4.2+11.))*exp(-pow((b+w*.4)*6.5,2.));
      vec3 c=vec3(.0035,.0065,.013)+vec3(.004,.008,.014)*(p.y*.5+.5);
      c+=mix(vec3(.010,.024,.050),vec3(.058,.052,.066),smoothstep(.40,.60,cl))*band*(.12+2.1*pow(fine*1.38,4.))*(1.-.86*lane);
      c+=vec3(.0,.012,.015)*smoothstep(.5,.72,f3(p*1.9+21.))+vec3(.010,.005,.016)*smoothstep(.52,.74,f3(p*1.7+41.));gl_FragColor=vec4(c,1.);}`
    }));
    s.add(m); new T.CubeCamera(.1, 50, cube).update(gl, s); scene.background = cube.texture;
  }
  // the colour of the place: tints the painted sky and lights the horizon
  const C = c => ({ value: new T.Color(c) }), M0 = MOODS.home, mood = { a: C(M0.a), b: C(M0.b), c: C(M0.c), low: C(M0.low), high: C(M0.high), rim: C(M0.rim), k: { value: M0.k } };
  const want = Object.fromEntries(Object.entries(MOODS).map(([n, m]) => [n, Object.fromEntries(Object.entries(m).map(([k, q]) => [k, k === 'k' ? q : new T.Color(q)]))]));
  const dome = new T.Mesh(new T.SphereGeometry(500, 32, 24), new T.ShaderMaterial({
    uniforms: { sky: { value: cube.texture }, low: mood.low, high: mood.high }, side: T.BackSide, depthWrite: false, transparent: true, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform samplerCube sky;uniform vec3 low,high;varying vec3 d;void main(){vec3 p=normalize(d);float n=dot(textureCube(sky,vec3(-p.x,p.yz)).rgb,vec3(14.));float n2=dot(textureCube(sky,vec3(p.z,p.y,p.x)).rgb,vec3(11.));
    float h=exp(-max(p.y+.10,0.)*4.2);vec3 c=low*h*(.26+.9*min(n2,1.4))+high*(.10+1.15*min(n,1.6))*(1.-h*.55);gl_FragColor=vec4(c*.80,1.);}`
  })); dome.renderOrder = -3; dome.frustumCulled = false; scene.add(dome);
  // stars
  const skyG = new T.Group(); scene.add(skyG);
  const NS = small ? 2200 : 4200, sp = new Float32Array(NS * 3), sa = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) {
    const v = new T.Vector3().randomDirection().multiplyScalar(400); v.toArray(sp, i * 3);
    sa[i * 3] = .35 + Math.pow(Math.random(), 8) * 2.3; sa[i * 3 + 1] = Math.random() * TAU; sa[i * 3 + 2] = Math.random();
  }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('a', new T.BufferAttribute(sa, 3));
  const starU = { t: { value: 0 }, px: { value: 1 }, live: { value: 0 }, crew: { value: 0 } };
  const ptFrag = 'varying vec3 c;varying float al;void main(){float d=length(gl_PointCoord-.5)*2.;float g=.55*exp(-d*d*7.)+1.25*exp(-d*d*48.);gl_FragColor=vec4(c*g*al*smoothstep(1.,.75,d),1.);}';
  skyG.add(new T.Points(sg, new T.ShaderMaterial({
    uniforms: starU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 a;uniform float t,px,live;varying vec3 c;varying float al;void main(){float tw=.72+.28*sin(t*(1.+a.z*2.2)+a.y);al=tw*(.55+.45*min(a.x,2.))*(1.+live*.8);
    c=mix(vec3(1.,.82,.62),vec3(.66,.82,1.),a.z)*1.25;gl_PointSize=(a.x*2.3+1.3)*px*(1.+live*.35);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: ptFrag
  })));
  // the crew: warm unnamed stars that gather into a crescent on the Squad tab
  const NC = 170, cp = new Float32Array(NC * 3), cs = new Float32Array(NC * 2);
  for (let i = 0; i < NC; i++) {
    let x, y, tries = 0; do { const a = Math.random() * TAU, r = Math.sqrt(Math.random()); x = Math.cos(a) * r; y = Math.sin(a) * r; } while (Math.hypot(x - .42, y - .10) < .80 || (i % 3 && Math.hypot(x, y) < .86 && tries++ < 40));
    cp[i * 3] = -x; cp[i * 3 + 1] = y; cp[i * 3 + 2] = (Math.random() - .5) * .1; cs[i * 2] = .5 + Math.pow(Math.random(), 2.2) * 2.6; cs[i * 2 + 1] = Math.random();
  }
  const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(cp, 3)); cg.setAttribute('s', new T.BufferAttribute(cs, 2));
  const crew = new T.Points(cg, new T.ShaderMaterial({
    uniforms: starU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec2 s;uniform float t,px,crew;varying vec3 c;varying float al;void main(){float k=smoothstep(s.y*.6,s.y*.6+.4,crew);vec3 p=mix(position*vec3(3.2,2.4,1.)+vec3(sin(s.y*91.),cos(s.y*57.),0.)*2.2,position,k);
    p.y+=sin(t*.6+s.y*20.)*.012;al=k*(.7+.3*sin(t*1.7+s.y*40.));c=mix(vec3(1.,.80,.50),vec3(.82,.92,1.),step(.72,s.y))*2.1;gl_PointSize=(s.x*4.6+4.)*px;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: ptFrag
  })); crew.frustumCulled = false; scene.add(crew);

  // ---- aurora ----
  const auU = { t: starU.t, live: starU.live, ca: mood.a, cb: mood.b, cc: mood.c, k: mood.k };
  const aur = new T.Mesh(new T.CylinderGeometry(150, 150, 120, 96, 1, true, Math.PI * .5, Math.PI * 1.35), new T.ShaderMaterial({
    uniforms: auU, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform float t,live,k;uniform vec3 ca,cb,cc;varying vec2 u;vec3 rib(float sd,float yb,float sp){float x=u.x*7.+sd;float w=(n2(vec2(x*.7+t*.03*sp,sd))-.5)*.36+(n2(vec2(x*2.1-t*.05*sp,sd+4.))-.5)*.10;float y=u.y-yb-w;
    float ray=.16+1.5*pow(n2(vec2(x*8.+t*.12*sp,sd*3.)),2.2)*(.35+.9*n2(vec2(x*27.-t*.22,sd)));float up=mix(.17,.30,live);float s=smoothstep(-.012,.02,y)*exp(-max(y,0.)/up*2.6);float mask=smoothstep(.30,.66,n2(vec2(x*.55+t*.015,sd+9.))+live*.3);
    return mix(ca,mix(cb,cc,smoothstep(.05,.26,y)),smoothstep(.01,.13,y))*s*ray*mask*1.15;}
    void main(){vec3 c=rib(1.3,.40,1.)+rib(6.1,.50,-.8)*.75;c+=rib(12.7,.60,1.4)*.65*live;float e=smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(c*e*mix(k,.56,live),1.);}`
  })); aur.position.y = 18; aur.renderOrder = -1; scene.add(aur);

  // ---- earth ----
  const earth = new T.Group(); scene.add(earth);
  const eU = { day: { value: day }, night: { value: night }, clouds: { value: clouds }, sun: { value: new T.Vector3(.80, .42, .18).normalize() }, t: starU.t };
  const vs = 'varying vec2 u;varying vec3 n,w;varying vec3 o;void main(){u=uv;o=normalize(position);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}';
  const globe = new T.Mesh(new T.SphereGeometry(1, 64, 48), new T.ShaderMaterial({
    uniforms: eU, vertexShader: vs, fragmentShader: NOISE + `uniform sampler2D day,night,clouds;uniform vec3 sun;uniform float t;varying vec2 u;varying vec3 n,w,o;
    void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float l=dot(N,sun),d=smoothstep(-.12,.35,l);vec3 a=texture2D(day,u).rgb;float cl=texture2D(clouds,u+vec2(t*.0006,0.)).r;
    float sea=smoothstep(.02,.10,a.b-a.r);vec3 c=mix(a*1.15,vec3(.92,.95,1.),smoothstep(.12,.8,cl))*(.015+1.25*d*max(l+.2,0.));c+=sea*pow(max(dot(reflect(-sun,N),V),0.),40.)*vec3(1.,.85,.6)*.9*d*(1.-cl);
    c+=texture2D(night,u).rgb*vec3(1.6,1.15,.7)*(1.-d)*1.3*(1.-cl*.8);float f=pow(1.-max(dot(N,V),0.),2.6);c+=vec3(.20,.50,1.)*f*(.12+1.2*d);
    float la=o.y+(n2(o.xz*7.+t*.05)-.5)*.05;float oval=exp(-pow((la-.90)*20.,2.));c+=vec3(.10,1.,.42)*oval*(.35+.9*n2(o.xz*22.+t*.2))*(1.-d*.7)*1.1;gl_FragColor=vec4(c,1.);}`
  })); globe.rotation.set(.42, 2.75, -.28); earth.add(globe);
  earth.add(new T.Mesh(new T.SphereGeometry(1.13, 48, 32), new T.ShaderMaterial({
    uniforms: eU, vertexShader: vs, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    fragmentShader: 'uniform vec3 sun;varying vec3 n,w;varying vec2 u;varying vec3 o;void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w);float f=pow(clamp(-dot(N,V)*2.05,0.,1.),3.2);float l=smoothstep(-.35,.6,dot(N,sun));gl_FragColor=vec4(vec3(.22,.52,1.)*f*l*.95,1.);}'
  })));

  // ---- light ----
  const sun = new T.DirectionalLight('#fff3e2', 3.9); sun.position.copy(sunDir).multiplyScalar(14); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 34 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 2.5;
  scene.add(sun, new T.HemisphereLight('#7c93b5', '#2a2623', .30));
  const rim = new T.DirectionalLight('#9dbbe6', 2.1); rim.color = mood.rim.value; rim.position.set(-8, 5, -9); scene.add(rim);
  const auroraLight = new T.DirectionalLight('#48ff9a', 0); auroraLight.position.set(-2, 8, -8); scene.add(auroraLight);
  { // reflections for the metal: soft panels in a dark room
    const s = new T.Scene(); s.background = new T.Color('#05080d');
    const panel = (c, i, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel('#fff0dc', 10, 5, 5, 6, 6, 6); panel('#8fb6ff', 4.5, 3, 9, -9, 3, -3); panel('#ffffff', 5, 7, 1.2, 0, 9, 1); panel('#ffc48c', 1.6, 3, 5, 8, 0, -5); panel('#57ff9d', 1.4, 7, 2, -2, 1, -10); panel('#8a8580', .75, 26, 26, 0, -7, 0); panel('#cfe0ff', 2.4, 2, 6, -5, 2, 8);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .035).texture; scene.environmentIntensity = 1.15; pm.dispose();
  }

  // ---- moon ----
  const spin = new T.Group(); spin.position.y = -R; scene.add(spin);
  const seg = small ? 320 : 512, mg = new T.SphereGeometry(R, seg, seg / 2), mp = mg.attributes.position, mu = mg.attributes.uv, v = new T.Vector3();
  for (let i = 0; i < mp.count; i++) { v.fromBufferAttribute(mp, i).normalize().multiplyScalar(R + hAt(mu.getX(i), 1 - mu.getY(i))); mp.setXYZ(i, v.x, v.y, v.z); }
  mg.computeBoundingSphere();
  const mm = new T.MeshStandardMaterial({ map: albedo, normalMap: normal, normalScale: new T.Vector2(1.9, 1.9), roughness: .96, metalness: 0, envMapIntensity: .11, color: '#ffffff' });
  mm.onBeforeCompile = s => {
    s.uniforms.dust = { value: dust };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D dust;').replace('#include <normal_fragment_maps>',
      `vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;mapN.xy*=normalScale;float nearK=smoothstep(26.,5.,length(vViewPosition));
      vec3 dA=texture2D(dust,vNormalMapUv*vec2(52.,26.)).xyz*2.-1.,dB=texture2D(dust,vNormalMapUv.yx*vec2(8.5,17.)).xyz*2.-1.;mapN.xy+=dA.xy*.62*nearK+dB.yx*.42;normal=normalize(tbn*mapN);`)
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat gr=texture2D(dust,vMapUv*vec2(31.,15.5)).x;diffuseColor.rgb*=(.90+.22*gr)*vec3(1.,.985,.965)*1.02;');
  };
  const moon = new T.Mesh(mg, mm); moon.rotation.z = Math.PI / 2; moon.receiveShadow = true; spin.add(moon);
  if (!small) Promise.all([L.loadAsync('/world/moon-a4.jpg'), L.loadAsync('/world/moon-n4.jpg')]).then(([a, n]) => { for (const t of [a, n]) { t.wrapS = T.RepeatWrapping; t.anisotropy = aniso; } a.colorSpace = T.SRGBColorSpace; mm.map = a; mm.normalMap = n; }).catch(() => {});

  // the track he has worn into it
  {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
    const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(8,7,6,0)'); g.addColorStop(.18, 'rgba(8,7,6,.5)'); g.addColorStop(.82, 'rgba(8,7,6,.5)'); g.addColorStop(1, 'rgba(8,7,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(210,200,186,.30)'; x.lineWidth = 13; for (let i = -1; i < 4; i++) { const y = i * 64; x.beginPath(); x.moveTo(20, y); x.lineTo(62, y + 26); x.moveTo(108, y + 32); x.lineTo(66, y + 58); x.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
    const n = seg, pos = [], uv = [], idx = [], nor = [], w = .20 / R;
    for (let i = 0; i <= n; i++) { const phi = i / n * TAU; for (const s of [-1, 1]) { const p = place(phi, s * w, .012); pos.push(p.x, p.y, p.z); p.normalize(); nor.push(p.x, p.y, p.z); uv.push((s + 1) / 2, i / n * 420); } if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); b.setIndex(idx);
    const m = new T.Mesh(b, new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: .1 })); m.receiveShadow = true; spin.add(m);
  }
  // rocks
  {
    const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, seen = new Map();
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(3)).join(); if (!seen.has(k)) seen.set(k, .74 + Math.random() * .42); const s = seen.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .72, p.getZ(i) * s); }
    g.computeVertexNormals(); const N = small ? 260 : 420, im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#7d7974', roughness: 1, bumpMap: metal, bumpScale: 3, flatShading: true, envMapIntensity: .2 }), N), o = new T.Object3D();
    for (let i = 0; i < N; i++) {
      const side = Math.random() < .5 ? -1 : 1, lam = side * (.045 + Math.pow(Math.random(), 1.5) * .8), s = .025 + Math.pow(Math.random(), 6) * (lam < -.12 ? .42 : .1), phi = Math.random() * TAU;
      o.position.copy(place(phi, lam, s * .18)); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), o.position.clone().normalize()); o.rotateY(Math.random() * 6); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    }
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; spin.add(im);
  }

  // ---- things along the road ----
  const halos = []; const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); for (let i = 1; i <= 12; i++) { const q = i / 12; g.addColorStop(q, `rgba(255,255,255,${Math.pow(1 - q, 3.4) * .7})`); }; x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const halo = (g, x, y, z, s, c, k = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: dot, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: k })); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); halos.push([m, k]); };
  const pool = (g, x, z, s) => { const m = new T.Mesh(new T.PlaneGeometry(s, s), new T.MeshBasicMaterial({ map: dot, color: '#ff9d42', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .42 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .07, z); g.add(m); halos.push([m, .42]); };
  const std = (c, r = .85, m = 0, e = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: .5, ...e });
  const wood = std('#6b4a30', .9, 0, { bumpMap: metal, bumpScale: 2 }), dark = std('#2b2724', .6, .6), roof = std('#3d4a52', .7, .3), lit = std('#201004', 1, 0, { emissive: '#ffae52', emissiveIntensity: 3.2 }), pine = std('#2f6b4a', .95), pine2 = std('#3d8058', .95), snow = std('#dfe8ee', .9), brass = std('#c4913f', .45, 1, { envMapIntensity: 1 });
  const mesh = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const at = (phi, lam, yaw = 0, sink = 0) => { const g = new T.Group(); g.position.copy(place(phi, lam, -sink)); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), g.position.clone().normalize()); g.rotateY(yaw); spin.add(g); return g; };
  const cy = (a, b, h, s = 12) => new T.CylinderGeometry(a, b, h, s);
  const lantern = phi => { const g = at(phi, -.17, 0, .04); mesh(g, cy(.03, .045, 1.75), dark, 0, .87); mesh(g, cy(.018, .018, .42), dark, .19, 1.7, 0, 0, 0, Math.PI / 2); mesh(g, cy(.10, .07, .03, 6), brass, .36, 1.62); mesh(g, cy(.062, .062, .16, 6), lit, .36, 1.53); mesh(g, cy(.07, .08, .025, 6), brass, .36, 1.44); halo(g, .36, 1.53, 0, 2.0, '#ffa858', .55); pool(g, .36, 0, 3.6); };
  const cabin = (phi, lam) => {
    const g = at(phi, lam, 1.15, .12); g.scale.setScalar(1.15);
    for (let i = 0; i < 9; i++) for (const z of [-.85, .85]) mesh(g, cy(.085, .085, 2.5, 10), wood, 0, .1 + i * .155, z, 0, 0, Math.PI / 2);
    for (let i = 0; i < 9; i++) for (const x of [-1.1, 1.1]) mesh(g, cy(.085, .085, 2.0, 10), wood, x, .18 + i * .155, 0, Math.PI / 2);
    const gable = new T.Shape([[-.98, 0], [.98, 0], [0, .78]].map(p => new T.Vector2(...p))); for (const x of [-1.12, 1.04]) mesh(g, new T.ExtrudeGeometry(gable, { depth: .08, bevelEnabled: false }), wood, x, 1.42, 0, 0, Math.PI / 2, 0);
    const a = Math.atan2(.78, .98), len = 1.42; for (const s of [-1, 1]) mesh(g, new T.BoxGeometry(2.75, .07, len), roof, 0, 1.79, s * .545, s * a);
    mesh(g, new T.BoxGeometry(.52, 1.02, .1), dark, -.35, .56, .93); mesh(g, new T.PlaneGeometry(.52, .46), lit, .48, .86, .945); mesh(g, new T.BoxGeometry(.6, .05, .06), wood, .48, .86, .96); mesh(g, new T.BoxGeometry(.05, .54, .06), wood, .48, .86, .96); mesh(g, new T.PlaneGeometry(.5, .4), lit, 1.2, .86, 0, 0, Math.PI / 2);
    mesh(g, new T.BoxGeometry(2.7, .1, .9), wood, 0, .06, 1.35); for (const x of [-1.25, 1.25]) mesh(g, cy(.05, .05, 1.35), wood, x, .7, 1.72); mesh(g, new T.BoxGeometry(2.75, .06, 1.0), roof, 0, 1.42, 1.38, .16);
    mesh(g, cy(.13, .15, .8), dark, .7, 2.2, -.4); mesh(g, ballG(.06), lit, -.35, 1.24, 1.1); halo(g, -.35, 1.24, 1.12, 2.1, '#ff9d42', .75); halo(g, .48, .86, 1.05, 1.7, '#ffae52', .45); pool(g, 0, 1.9, 5.5);
    const N = 13; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = -1.25 + u * 2.5, y = 1.3 - Math.sin(u * Math.PI) * .16; mesh(g, ballG(.026), lit, x, y, 1.76).castShadow = false; if (i % 3 === 0) halo(g, x, y, 1.78, .5, '#ffb765', .5); }
  };
  function ballG(r) { return new T.SphereGeometry(r, 12, 8); }
  const domeM = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec3 n,v;void main(){n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;void main(){vec3 N=normalize(n),V=normalize(-v);float f=pow(1.-abs(dot(N,V)),2.6);vec3 r=reflect(-V,N);float s=smoothstep(.955,1.,dot(r,normalize(vec3(.35,.75,.55))));gl_FragColor=vec4(vec3(.62,.85,1.)*(f*.95+s*.45),f*.55+s*.25+.03);}' });
  const grove = (phi, lam, k = 1) => {
    const g = at(phi, lam, phi * 7, .1); g.scale.setScalar(k); mesh(g, cy(1.32, 1.4, .2, 40), dark, 0, .1); mesh(g, new T.TorusGeometry(1.33, .045, 10, 60), brass, 0, .22, 0, Math.PI / 2); mesh(g, cy(1.27, 1.27, .06, 40), snow, 0, .2);
    for (const [x, z, h] of [[0, -.2, 1.75], [-.6, .25, 1.15], [.58, .32, 1.35], [.4, -.7, 1.05], [-.55, -.6, 1.3]]) { mesh(g, cy(.035, .05, .3), wood, x, .34, z); for (let i = 0; i < 4; i++) { const u = i / 4; mesh(g, new T.ConeGeometry((.34 - u * .22) * h * .8, h * .38, 9), i % 2 ? pine2 : pine, x, .3 + h * (.17 + u * .62), z, 0, i); } }
    const d = new T.Mesh(new T.SphereGeometry(1.3, 40, 20, 0, TAU, 0, Math.PI / 2), domeM); d.scale.y = 1.62; d.position.y = .22; g.add(d); halo(g, 0, .6, 0, 2.6, '#ffc27a', .28);
  };
  const flag = phi => {
    const g = at(phi, -.13, .5, .03); mesh(g, cy(.022, .028, 2.3), brass, 0, 1.15); const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#10263b'; x.fillRect(0, 0, 256, 160);
    x.fillStyle = '#f3e9d2'; x.beginPath(); x.arc(122, 80, 52, 0, 7); x.fill(); x.fillStyle = '#10263b'; x.beginPath(); x.arc(144, 72, 45, 0, 7); x.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const f = new T.PlaneGeometry(1.05, .66, 18, 1), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 1.05 + .5; p.setZ(i, Math.sin(u * 8) * .055 * u); } f.computeVertexNormals(); mesh(g, f, std('#ffffff', .8, 0, { map: t, side: T.DoubleSide }), .55, 1.93);
  };
  const dish = (phi, lam) => { const g = at(phi, lam, 2.2, .05); mesh(g, cy(.1, .32, 1.1, 6), dark, 0, .55); const d = new T.SphereGeometry(1, 32, 10, 0, TAU, 0, .75); const m = mesh(g, d, std('#b8bcc2', .5, .6, { side: T.DoubleSide }), 0, .72, -.35, 2.45); m.position.y = 1.9; mesh(g, cy(.02, .02, .8), dark, 0, 1.75, .3, .9); mesh(g, ballG(.05), std('#300', 1, 0, { emissive: '#ff4a36', emissiveIntensity: 4 }), 0, 2.02, .62); };
  for (let i = 0; i < 9; i++) lantern(i / 9 * TAU + .1);
  cabin(.46, -.26); cabin(3.5, -.3); grove(1.05, -.27); grove(2.25, -.24, 1.15); grove(4.35, -.3); grove(5.5, -.25, .9); flag(.72); flag(3.85); dish(1.62, -.3); dish(4.95, -.29);
  spin.updateMatrixWorld(true);

  // ---- Tyrone ----
  const ty = makeTyrone({ metal, aniso }); scene.add(ty.root);
  // steam and dust
  const NP = 230, pp = new Float32Array(NP * 3), pa = new Float32Array(NP * 4), vel = [], life = new Float32Array(NP).fill(1), dur = new Float32Array(NP).fill(1); for (let i = 0; i < NP; i++) vel.push(new T.Vector3());
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('a', new T.BufferAttribute(pa, 4));
  const puffs = new T.Points(pg, new T.ShaderMaterial({ uniforms: { map: { value: dot }, sc: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 a;uniform float sc;varying vec4 v;void main(){v=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=a.x*sc/-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: NOISE + 'varying vec4 v;void main(){vec2 c=gl_PointCoord-.5;float d=length(c)*2.;float n=n2(c*7.+v.z*31.);float al=smoothstep(1.,.05,d+(n-.5)*.7)*v.y;vec3 col=v.w>.5?vec3(.62,.59,.55):mix(vec3(.55,.62,.70),vec3(.95,.93,.90),n);gl_FragColor=vec4(col*.85,al);}' })); puffs.frustumCulled = false; scene.add(puffs);
  let pi = 0; const emit = (p, vx, vy, vz, s, d, kind) => { const i = pi++ % NP; p.toArray(pp, i * 3); vel[i].set(vx, vy, vz); life[i] = 0; dur[i] = d; pa[i * 4] = s; pa[i * 4 + 2] = Math.random(); pa[i * 4 + 3] = kind; };
  // embers: slow sparks in the colour of the place
  const NE = small ? 60 : 110, ep = new Float32Array(NE * 3), es = new Float32Array(NE * 2); for (let i = 0; i < NE; i++) { ep[i * 3] = (Math.random() - .5) * 13; ep[i * 3 + 1] = Math.random() * 7; ep[i * 3 + 2] = -5 + Math.random() * 9; es[i * 2] = Math.random(); es[i * 2 + 1] = .5 + Math.random(); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3)); eg.setAttribute('s', new T.BufferAttribute(es, 2));
  const embers = new T.Points(eg, new T.ShaderMaterial({ uniforms: { t: starU.t, px: starU.px, col: mood.a }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec2 s;uniform float t,px;uniform vec3 col;varying vec3 c;varying float al;void main(){vec3 p=position;p.y=mod(p.y+t*.16*s.y,7.);p.x+=sin(t*.35*s.y+s.x*40.)*.5;p.z=mod(p.z+5.-t*.5*s.y,9.)-5.;al=smoothstep(0.,1.,p.y)*smoothstep(7.,5.,p.y)*(.35+.65*sin(t*1.8+s.x*60.)*sin(t*1.8+s.x*60.));c=mix(col,vec3(1.,.9,.7),s.x*.5)*1.3;vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(46.*s.y/-v.z,1.5,9.)*px;gl_Position=projectionMatrix*v;}', fragmentShader: ptFrag })); embers.frustumCulled = false; if (!calm) scene.add(embers);
  // the ring that runs out when he lands
  const wave = new T.Mesh(new T.RingGeometry(.2, 1, 64, 1), new T.ShaderMaterial({ uniforms: { k: { value: 1 }, col: mood.a }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying float r;void main(){r=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;uniform vec3 col;varying float r;void main(){float a=pow(smoothstep(.55,1.,r),2.)*smoothstep(1.,.97,r)*(1.-k)*(1.-k);gl_FragColor=vec4((col+.25)*a*2.6,1.);}' }));
  wave.rotation.x = -Math.PI / 2; wave.visible = false; scene.add(wave);
  const title = makeTitle(); scene.add(title.root);
  // shooting star
  const sh = new T.Mesh(new T.PlaneGeometry(26, .32), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;varying vec2 u;void main(){float a=pow(u.x,3.)*(1.-abs(u.y-.5)*2.);gl_FragColor=vec4(vec3(.85,.95,1.)*a*k*2.4,1.);}' })); sh.visible = false; scene.add(sh); let shT = 5, shA = 0;

  // ---- picture finishing: bloom, tone, grain ----
  const rtO = { type: T.HalfFloatType, samples: 4 }, full = new T.WebGLRenderTarget(4, 4, rtO), lo = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const QV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', Q = (uniforms, f) => new T.ShaderMaterial({ uniforms, vertexShader: QV, fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
  const bright = Q({ m: { value: null }, p: { value: new T.Vector2() } }, 'uniform sampler2D m;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);c+=min(texture2D(m,u+o*p).rgb,vec3(8.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.7,l),1.);}');
  const blur = Q({ m: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D m;uniform vec2 d;void main(){vec3 c=texture2D(m,u).rgb*.2270270;c+=(texture2D(m,u+d*1.3846).rgb+texture2D(m,u-d*1.3846).rgb)*.3162162;c+=(texture2D(m,u+d*3.2308).rgb+texture2D(m,u-d*3.2308).rgb)*.0702703;gl_FragColor=vec4(c,1.);}');
  const fin = Q({ m: { value: null }, b: { value: null }, c: { value: null }, t: { value: 0 }, asp: { value: 1 }, fade: { value: 0 } }, `uniform sampler2D m,b,c;uniform float t,asp,fade;vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.70)return c;float d=.30,n=1.-d*d/(p+d-.70);c*=n/p;float g=1.-1./(.18*(p-n)+1.);return mix(c,vec3(n),g);}
    void main(){vec3 k=texture2D(m,u).rgb+texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.75;vec2 q=u-.5;k*=1.-dot(q,q)*.62;k=neutral(k*1.42);k=mix(vec3(dot(k,vec3(.2126,.7152,.0722))),k,.94);k=mix(k*12.92,1.055*pow(max(k,0.),vec3(1./2.4))-.055,step(.0031308,k));
    float n=fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453);k+=(n-.5)*.018;gl_FragColor=vec4(k*fade,1.);}`);
  const pass = (mat, to) => { quad.material = mat; gl.setRenderTarget(to); gl.render(qs, qc); };

  // ---- camera ----
  const VIEWS = {
    tall: { home: [12.4, .05, .52, 1.42, .47, .53], squad: [17.5, -.09, .62, 1.2, .27, .452], tyrone: [8.0, .05, .42, 2.2, .48, .392], stories: [10.6, .07, -.50, 1.5, .5, .452], you: [10.2, .10, .85, 1.5, .47, .455], join: [9.6, .03, .42, 1.6, .48, .462] },
    wide: { home: [9.2, .05, .50, 1.65, .68, .53], squad: [12.5, -.06, .50, 1.5, .76, .67], tyrone: [8.0, .03, .42, 1.78, .5, .53], stories: [8.8, .07, -.50, 1.55, .5, .53], you: [8.2, .12, .85, 1.5, .5, .53], join: [7.2, .03, .40, 1.6, .5, .54] }
  };
  let room = [56, 500], trick = 0, shake = 0;
  let W = 1, Hh = 1, view = 'home', wide = false, panel = 0, scale = 1, first = true;
  const cur = [15, .22, 1.5, 1.4, .5, .5], vv = [0, 0, 0, 0, 0, 0], orb = { az: 0, el: 0, vz: 0, ve: 0, down: false };
  // fit Tyrone between two lines on screen: y0 = top of his head, units = how much of him shows above y1
  function frameTall(h, home, card, desk, top) {
    const T34 = 2 * Math.tan(cam.fov * Math.PI / 360), set = (v, y0, ppu, top = 3.46) => { const q = VIEWS.tall[v]; q[0] = h / (T34 * ppu); q[5] = (y0 + (top - q[3]) * ppu) / h; };
    set('home', home[0], Math.min((home[1] - home[0]) / 3.46, W * .315)); const s = card - 150;
    const y0 = h < 640 ? 64 : 92; set('tyrone', y0, Math.min((desk - y0 - 10) / 3.5, W * .34)); room = [h < 640 ? 24 : 56, desk]; set('join', 150, Math.min(s / 1.5, W * .42)); const yt = Math.min(132, top * .5), st = top - yt; set('stories', yt, Math.min(st / 1.12, W * .36)); set('you', yt, Math.min(st / 1.12, W * .36)); set('squad', 150 + s * .3, Math.min(s / 2.85, W * .22));
  }
  const between = (x) => { const rail = Hh < 480 ? 96 : 120; return (rail + x * (W - panel - rail)) / W; }; // the sky left between the menu and the card
  const goal = () => { const g = VIEWS[wide ? 'wide' : 'tall'][view].slice(); if (wide && Hh < 480) { g[0] *= 1.16; g[5] += .05; } if (wide && view !== 'home') g[4] = between(g[4]);
    if (trick > 0 && view !== 'home') { // step back so the whole jump fits above the card
      const [y0, y1] = wide ? [24, Hh - 24] : room, ppu = Math.min((y1 - y0) / 5.5, W * .34), T34 = 2 * Math.tan(cam.fov * Math.PI / 360);
      const d = Math.max(g[0], Hh / (T34 * ppu)), p = Hh / (T34 * d); if (!wide) g[4] = .5; g[0] = d; g[3] = 2.4; g[2] += .22; g[5] = ((y0 + y1) / 2 - .1 * p) / Hh;
    }
    return g; };
  function aim(shift) {
    const [d, el, az, ty0, sx, sy] = cur, e = clamp(el + orb.el, -.16, 1.1), a = az + orb.az;
    const q = shake * shake * .10; cam.position.set(Math.sin(a) * Math.cos(e) * d + Math.sin(t * 71) * q, ty0 + Math.sin(e) * d + Math.sin(t * 93) * q, Math.cos(a) * Math.cos(e) * d); cam.lookAt(0, ty0 + Math.sin(t * 83) * q * .6, 0);
    cam.aspect = W / Hh; if (shift) cam.setViewOffset(W, Hh, (.5 - sx) * W, (.5 - sy) * Hh, W, Hh); else cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function placeSky() { // put earth and the crew where they read well on this screen
    const keep = cur.slice(), oz = orb.az, oe = orb.el; orb.az = orb.el = 0;
    const put = (vw, x, y, dist) => { VIEWS[wide ? 'wide' : 'tall'][vw].forEach((q, i) => cur[i] = q); if (wide && vw === 'squad') cur[4] = between(cur[4]); aim(true); return new T.Vector3(x * 2 - 1, 1 - y * 2, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(dist).add(cam.position); };
    const e = wide ? put('home', .885, .20, 200) : put('home', .945, .635, 200); earth.position.copy(e); earth.scale.setScalar(wide ? 13.5 : 10.5);
    const c = wide ? put('squad', between(.37), .40, 60) : put('squad', .67, VIEWS.tall.squad[5] * .58, 60); crew.position.copy(c); crew.lookAt(cam.position); crew.scale.setScalar(wide ? 11.5 : 4.3);
    keep.forEach((q, i) => cur[i] = q); orb.az = oz; orb.el = oe;
  }
  function resize(w, h, isWide, pw = 0, home = null, card = 0, desk = card, box = null, tallCard = card) {
    if (box) Object.assign(title.box, box);
    if (home && !isWide) { W = w; frameTall(h, home, card, desk, tallCard); }
    W = Math.max(1, w); Hh = Math.max(1, h); wide = isWide; panel = pw; const dpr = Math.min(devicePixelRatio || 1, small ? 2 : 2) * scale;
    gl.setPixelRatio(1); gl.setSize(Math.round(W * dpr), Math.round(Hh * dpr), false); const a = Math.round(W * dpr), b = Math.round(Hh * dpr); full.setSize(a, b);
    lo[0].setSize(a >> 2, b >> 2); lo[1].setSize(a >> 2, b >> 2); lo[2].setSize(a >> 4, b >> 4); lo[3].setSize(a >> 4, b >> 4);
    starU.px.value = dpr * (small ? 1 : 1.05); puffs.material.uniforms.sc.value = b / (2 * Math.tan(cam.fov * Math.PI / 360)); placeSky(); if (first || calm) { goal().forEach((q, i) => cur[i] = q); if (first && !calm) { cur[0] += 5; cur[1] += .16; cur[2] += .7; } first = false; }
  }

  // ---- frame ----
  let dist = R * (TAU - Math.PI + .40) , boost = 0, stop = 0, liveT = 0, crewT = 0, fade = 0, t = 0; const tmp = new T.Vector3(), lookAt = { x: 0, y: 0, on: 0 };
  dist = (Math.PI + .02) * -R + R * TAU;
  let sinceIdle = 0, steam = 0, dustAcc = 0, high = 0;
  const land = k => { // he comes down hard and the place answers
    if (calm) return; shake = Math.min(1, k); wave.visible = true; wave.material.uniforms.k.value = 0; title.kick(k);
    for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, v = .8 + Math.random() * 1.3; emit(tmp.set(Math.sin(a) * .35, .08, Math.cos(a) * .35), Math.sin(a) * v, .25 + Math.random() * .5, Math.cos(a) * v, .34, .8 + Math.random() * .6, 1); }
  };
  function step(dt) {
    fade = Math.min(1, fade + dt * 1.4); if (still) dt = 0; // paused: time stops, tabs still work
    t += dt; starU.t.value = t;
    { const m = want[view], k = still || calm ? 1 : 1 - Math.exp(-dt * 2.6); for (const n of ['a', 'b', 'c', 'low', 'high', 'rim']) mood[n].value.lerp(m[n], k); mood.k.value = lerp(mood.k.value, m.k, k); }
    trick = { flip: 1, hop: 1, cheer: 1 }[ty.state.act] ? .7 : Math.max(0, trick - dt); shake = Math.max(0, shake - dt * 2.2);
    if (wave.visible) { const w = wave.material.uniforms.k; w.value += dt * 1.5; wave.scale.setScalar(.6 + 5.4 * (1 - (1 - Math.min(1, w.value)) ** 2)); wave.position.y = .1; if (w.value >= 1) wave.visible = false; }
    const g = goal();
    for (let i = 0; i < 6; i++) { if (calm || still) { cur[i] = g[i]; vv[i] = 0; continue; } const k = i === 4 || i === 5 ? 62 : 34, c = 2 * Math.sqrt(k) * .94; const n = Math.max(1, Math.ceil(dt / .016)); for (let j = 0; j < n; j++) { const h = dt / n; vv[i] += (-(cur[i] - g[i]) * k - vv[i] * c) * h; cur[i] += vv[i] * h; } }
    if (!orb.down) { orb.az += orb.vz * dt; orb.el += orb.ve * dt; const f = Math.exp(-dt * 3.2); orb.vz *= f; orb.ve *= f; const back = 1 - Math.exp(-dt * (view === 'home' ? .5 : 1.4)); orb.az -= orb.az * back; orb.el -= orb.el * back; }
    // riding
    boost = Math.max(0, boost - dt * .55); stop = Math.max(0, stop - dt); const cruise = calm ? 0 : view === 'tyrone' ? .9 : view === 'home' ? 1.35 : 1.15, speed = stop > 0 ? .0 : cruise + boost * 4.2; const r = ty.update(dt * (ty.state.act === 'flip' && high > .75 ? .5 : 1), speed, calm); /* hangs at the top */ if (r.air <= .001 && high > .3) land(high > .8 ? 1 : .5); high = r.air > .001 ? Math.max(high > .75 && r.air < .75 ? .76 : 0, r.air) : 0; dist += ty.state.v * dt;
    const a = -dist / R; spin.rotation.x = a; const u = ((a + Math.PI) / TAU % 1 + 1) % 1, gh = hAt(u, .5), gf = hAt(u + .35 / (TAU * R), .5), gb = hAt(u - .35 / (TAU * R), .5); ty.root.position.y = gh + .008; ty.root.rotation.x = -Math.atan2(gb - gf, .7) * .5; skyG.rotation.x = a * .12;
    liveT += ((live ? 1 : 0) - liveT) * (still ? 1 : 1 - Math.exp(-dt * 1.7)); starU.live.value = liveT; auroraLight.intensity = .25 + liveT * 1.7; crewT += ((view === 'squad' ? 1 : 0) - crewT) * (still ? 1 : 1 - Math.exp(-dt * 1.9)); starU.crew.value = crewT; crew.visible = crewT > .01;
    globe.rotation.y += dt * .012; const fl = 1 + Math.sin(t * 9.1) * .03 + Math.sin(t * 5.3) * .03; for (const [m, k] of halos) m.material.opacity = k * fl * (1 + liveT * .5);
    // his eyes follow you, then wander
    sinceIdle += dt; if (sinceIdle > 3.5) { lookAt.x = Math.sin(t * .37) * .5 + (view === 'home' && wide ? .15 : .25); lookAt.y = Math.sin(t * .53) * .25; } ty.state.lookX = lookAt.x; ty.state.lookY = lookAt.y;
    if (!calm) {
      steam += dt * (4.5 + boost * 18); while (steam > 1) { steam--; const p = ty.vents[Math.random() < .5 ? 0 : 1].clone(); ty.body.localToWorld(p); emit(p, (Math.random() - .5) * .10, .50 + Math.random() * .3, -.16 - ty.state.v * .28, .22, 1.7 + Math.random(), 0); }
      dustAcc += dt * Math.max(0, ty.state.v - .6) * 7; if (r.air > .05) dustAcc = 0; while (dustAcc > 1) { dustAcc--; emit(tmp.set((Math.random() - .5) * .3, gh + .05, -.35), (Math.random() - .5) * .5, .3 + Math.random() * .4 + boost * .5, -.5 - ty.state.v * .4, .26, .9 + Math.random() * .7, 1); }
      for (let i = 0; i < NP; i++) { if (life[i] >= 1) { pa[i * 4 + 1] = 0; continue; } life[i] += dt / dur[i]; const k = pa[i * 4 + 3]; vel[i].y -= dt * (k ? .62 : -.04); vel[i].multiplyScalar(Math.exp(-dt * (k ? .5 : .75))); pp[i * 3] += vel[i].x * dt; pp[i * 3 + 1] += vel[i].y * dt; pp[i * 3 + 2] += vel[i].z * dt; pa[i * 4] += dt * (k ? .35 : .42); pa[i * 4 + 1] = Math.sin(Math.min(1, life[i] * 5) * 1.57) * Math.pow(1 - Math.min(1, life[i]), 1.4) * (k ? .34 : .36); }
      pg.attributes.position.needsUpdate = pg.attributes.a.needsUpdate = true;
      shT -= dt * (1 + liveT * 3); if (shT < 0) { shT = 6 + Math.random() * 9; shA = 1; sh.position.set(-60 + Math.random() * 60, 42 + Math.random() * 30, -120); sh.rotation.z = -.35 - Math.random() * .4; } if (shA > 0) { shA -= dt * 1.5; sh.translateX(dt * 95); sh.material.uniforms.k.value = Math.sin(Math.max(0, shA) * Math.PI); sh.visible = shA > 0; }
    }
    aim(true); title.step(dt, view === 'home', calm || still, { x: ty.state.hx, y: ty.state.hy }); title.pin(cam, W, Hh, cur[4], cur[5], cur[0] + 2.6, wide ? .20 : 0);
  }
  function draw() {
    gl.setRenderTarget(full); gl.render(scene, cam);
    bright.uniforms.m.value = full.texture; bright.uniforms.p.value.set(1 / full.width, 1 / full.height); pass(bright, lo[0]);
    const bl = (a, b, k) => { blur.uniforms.m.value = a.texture; blur.uniforms.d.value.set(k / a.width, 0); pass(blur, b); blur.uniforms.m.value = b.texture; blur.uniforms.d.value.set(0, k / a.height); pass(blur, a); };
    bl(lo[0], lo[1], 1); blur.uniforms.m.value = lo[0].texture; blur.uniforms.d.value.set(0, 0); pass(blur, lo[2]); bl(lo[2], lo[3], 1); bl(lo[2], lo[3], 2);
    fin.uniforms.m.value = full.texture; fin.uniforms.b.value = lo[0].texture; fin.uniforms.c.value = lo[2].texture; fin.uniforms.t.value = t % 7; fin.uniforms.fade.value = fade; pass(fin, null);
  }
  let live = false, still = false, slow = 0, n = 0;
  return {
    resize, step, draw, ty,
    tune(ms) { // drop resolution a little if the device is struggling
      if (ms > 200) return false; slow += ms; if (++n < 50) return false; const avg = slow / n; slow = n = 0; if (avg > 23 && scale > .55) { scale *= .84; return true; } return false;
    },
    setView(v) { if (v !== view) { view = v; boost = Math.max(boost, v === 'home' ? .35 : .55); orb.vz = orb.ve = 0; } },
    tapTitle(x, y) { return view === 'home' && title.tap(x, y); },
    setLive(b) { live = b; if (b) { boost = 1; ty.act('cheer'); } },
    look(x, y) { lookAt.x = x; lookAt.y = y; sinceIdle = 0; },
    orbit(dx, dy) { orb.az -= dx; orb.el += dy; }, hold(b, vx = 0, vy = 0) { orb.down = b; if (!b) { orb.vz = -vx; orb.ve = vy; } },
    setStill(b) { still = b; }, go() { boost = 1.3; }, rest(s) { stop = s; }, say(s) { ty.state.talk = s; },
    headAt(up = 0) { ty.head.getWorldPosition(tmp); tmp.y += 1.36 + up; tmp.project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * Hh]; },
    hit(x, y) { ty.root.getWorldPosition(tmp); const p = (yy) => { const q = new T.Vector3(tmp.x, tmp.y + yy, tmp.z).project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * Hh]; }; const a = p(0), b = p(3.4), h = a[1] - b[1]; return Math.abs(x - (a[0] + b[0]) / 2) < h * .36 && y > b[1] && y < a[1]; },
    dispose() { gl.setAnimationLoop(null); gl.dispose(); },
    info: () => gl.info.render
  };
}
