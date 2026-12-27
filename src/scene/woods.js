// @ts-nocheck
// The trail to the gate. Tyrone rides through snowy woods at night, and most of what he passes answers when you tap it.
import * as T from '../vendor/three.module.min.js';
import { makeDot, makeFinish, makePuffs, NOISE, roomLight } from './fx.js';
import { makeTyrone } from './tyrone.js';

const TAU = Math.PI * 2, L = 48, STEP = 8.5, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Ground height. Repeats every L along the trail so two pieces can leapfrog for ever. */
const land = (x, z) => { const w = smooth(1.0, 3.2, Math.abs(z)), a = x / L * TAU; return w * (.10 + .16 * Math.sin(a * 3 + z * .8) + .12 * Math.sin(a * 5 - z * 1.3 + 1) + .05 * Math.sin(a * 11 + z * 2.1)) + smooth(5, 20, -z) * 2.6 * (.8 + .3 * Math.sin(a * 2 + z * .3)) - (z > 3 ? (z - 3) * .10 : 0); };

export async function makeWoods(canvas, { calm = false } = {}) {
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const aniso = Math.min(4, gl.capabilities.getMaxAnisotropy()), load = new T.TextureLoader(), PETS = ['alley-fox', 'lynx-kit', 'porcupine', 'bull-moose'];
  const [metal, dust, moonT, ...pets] = await Promise.all(['/world/metal.jpg', '/world/dust-n.jpg', '/world/moon-a2.jpg', ...PETS.map(p => `/critters/${p}.webp`)].map(f => load.loadAsync(f)));
  for (const t of [moonT, ...pets]) t.colorSpace = T.SRGBColorSpace; dust.wrapS = dust.wrapT = T.RepeatWrapping; dust.anisotropy = aniso;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, .1, 400), FOG = new T.Color('#0e2b4a'); scene.fog = new T.Fog(FOG, 13, 46); seed = 7;
  const uT = { value: 0 }, uX = { value: 0 }, uFlash = { value: 0 }, dot = makeDot();

  // ---- sky and mountains, painted on one dome ----
  const dome = new T.Mesh(new T.SphereGeometry(300, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { t: uT, x: uX, fl: uFlash, fog: { value: FOG } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform float t,x,fl;uniform vec3 fog;varying vec3 d;
    float ridge(float a,float s){float v=0.,k=.5;a*=s;for(int i=0;i<6;i++){v+=k*(1.-abs(n2(vec2(a,float(i)*7.3))*2.-1.));a=a*2.1+3.7;k*=.5;}return v;}
    void main(){vec3 p=normalize(d);float az=atan(p.x,-p.z),y=p.y;
    vec3 c=mix(vec3(.035,.15,.24),vec3(.008,.014,.070),smoothstep(.0,.40,y));vec2 g=vec2(az*170.,y*170.);vec2 i=floor(g);float h=h1(i);c+=step(.988,h)*smoothstep(.45,.0,length(fract(g)-.5))*smoothstep(.12,.3,y)*(.5+.5*sin(t*(1.+h*40.)+h*600.))*vec3(.9,.95,1.)*1.2;
    for(int k=0;k<2;k++){float s=float(k);float w=(n2(vec2(az*2.2+t*.03+s*5.,s))-.5)*.20;float q=y-.27-s*.10-w;float r=.25+1.3*pow(n2(vec2(az*24.+t*.10,s*3.)),2.);c+=mix(vec3(.08,.95,.50),vec3(.50,.16,.95),smoothstep(.02,.20,q))*smoothstep(-.012,.02,q)*exp(-max(q,0.)*8.)*r*smoothstep(.30,.65,n2(vec2(az*1.7+t*.02,s+9.)))*(.42+fl);}
    float m1=.045+.115*ridge(az+x*.0016,1.7),e1=smoothstep(.0,-.003,y-m1);float q1=(m1-y)*1.0,rk=n2(vec2((az+x*.0016)*52.+q1*70.,q1*34.))*.6+n2(vec2((az+x*.0016)*120.-q1*150.,q1*90.))*.4;float lt=smoothstep(.30,.72,rk+.10-q1*2.2);c=mix(c,mix(vec3(.020,.045,.105),vec3(.17,.27,.48),lt)*(1.-q1*2.6)+vec3(.02,.05,.08)*q1*4.,e1);
    float m2=.018+.045*ridge(az+4.+x*.0032,3.1);c=mix(c,vec3(.022,.070,.115),smoothstep(.0,-.003,y-m2));c=mix(c,fog,smoothstep(.055,-.01,y)*.9);gl_FragColor=vec4(c,1.);}` }));
  dome.renderOrder = -5; scene.add(dome);
  const moon = new T.Mesh(new T.SphereGeometry(13, 48, 32), new T.MeshBasicMaterial({ map: moonT, color: new T.Color(1.35, 1.28, 1.10), fog: false })); moon.rotation.set(.2, 2.1, 0); scene.add(moon);
  const ring = new T.Sprite(new T.SpriteMaterial({ map: dot, color: '#7fb4ff', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .34, fog: false })); ring.scale.setScalar(80); scene.add(ring);

  // ---- light ----
  const key = new T.DirectionalLight('#a9c6ff', .74); key.position.set(-6, 9, 5); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -5, near: 1, far: 26 }); key.shadow.bias = -.0008; key.shadow.normalBias = .03; key.shadow.radius = 3;
  const back = new T.DirectionalLight('#58c4ff', 1.05); back.position.set(5, 5, -9); scene.add(key, back, new T.HemisphereLight('#4f79c9', '#1a2747', .24)); roomLight(gl, scene);
  const lamp = new T.PointLight('#ff9d44', 0, 11, 1.45); scene.add(lamp); // follows whichever warm thing is nearest

  // ---- ground and trees: one piece of trail, twice ----
  const tiles = [new T.Group(), new T.Group()]; tiles.forEach(g => scene.add(g));
  {
    const g = new T.PlaneGeometry(L, 44, small ? 110 : 160, 90).rotateX(-Math.PI / 2).translate(0, 0, -13), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new T.Color('#a9c2ee'), b = new T.Color('#5f7db4'), c = new T.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, land(x, z)); c.copy(b).lerp(a, smooth(.5, 1.8, Math.abs(z))); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 6, p.getZ(i) / 6); dust.repeat.set(1, 1);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, normalMap: dust, normalScale: new T.Vector2(.42, .42), envMapIntensity: .07 }); for (const t of tiles) { const q = new T.Mesh(g, m); q.receiveShadow = true; t.add(q); }
  }
  const pine = (tiers, seg, dark, mid) => {
    const parts = [], cols = [], A = new T.Color(dark), M = new T.Color(mid), S = new T.Color('#c3d6f7'), c = new T.Color(); let n = 0; const push = (g, f) => { g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { f(c, p.getX(i), p.getY(i), p.getZ(i)); cols.push(c.r, c.g, c.b); } parts.push(g); n += p.count; };
    push(new T.CylinderGeometry(.05, .08, .5, 6).translate(0, .22, 0), q => q.set('#3a2a24'));
    for (let i = 0; i < tiers; i++) { const u = i / tiers, r = (.46 - u * .36), h = 1.25 / tiers + .16, y = .32 + u * 1.25, g = new T.LatheGeometry([[r, 0], [r * .60, h * .40], [r * .18, h * .86], [0, h]].map(q => new T.Vector2(...q)), seg), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), a = Math.round((Math.atan2(z, x) + Math.PI) / TAU * seg), j = a % 2 ? .80 : 1.08, dy = a % 2 ? .05 : -.03; p.setXYZ(k, x * j, p.getY(k) + (p.getY(k) < h * .2 ? dy : 0), z * j); } g.translate(0, y, 0); push(g, (q, x, yy) => { const f = (yy - y) / h; q.copy(f < .12 ? A : M).lerp(S, smooth(.10, .46, f) * .92); }); }
    const out = new T.BufferGeometry(), P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0; for (const g of parts) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('color', new T.BufferAttribute(new Float32Array(cols), 3)); return out;
  };
  const pineM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .07, side: T.DoubleSide }), o = new T.Object3D(), pines = [pine(6, 14, '#0d3440', '#17584f'), pine(5, 12, '#12304a', '#1d4f5a')];
  const put = [[], []]; for (let i = 0, n = small ? 78 : 116; i < n; i++) { const deep = Math.pow(rnd(), .62), z = -4.6 - deep * 19, x = (rnd() - .5) * L, gap = Math.sin(x / L * TAU * 2 + 1) > .35 && deep < .45; if (!gap) put[i % 2].push([x, z, 1.25 + rnd() * rnd() * 1.9]); } for (let i = 0; i < 9; i++) put[i % 2].push([(i + rnd() * .5) / 9 * L - L / 2, -2.7 - rnd() * .9, .5 + rnd() * .35]);
  for (const t of tiles) put.forEach((list, k) => { const im = new T.InstancedMesh(pines[k], pineM, list.length); list.forEach(([x, z, s], i) => { o.position.set(x, land(x, z) - .06 * s, z); o.rotation.set((i % 5 - 2) * .015, i * 2.4, 0); o.scale.set(s, s * (1 + (i % 4) * .07), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; im.receiveShadow = !small; im.frustumCulled = false; t.add(im); });

  // ---- things you can tap ----
  const std = (c, r = .85, m = 0, e = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMapIntensity: .5, ...e }), hot = (c, k) => std('#201008', 1, 0, { emissive: c, emissiveIntensity: k });
  const wood = std('#6b4a35', .95), bark = std('#4a352c', 1), snow = std('#b9cdf0', .95, 0, { envMapIntensity: .15 }), dark = std('#2b2724', .6, .6), brass = std('#c4913f', .45, 1, { envMapIntensity: 1 }), glass = new T.MeshBasicMaterial({ color: '#ffd9a0' });
  const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, cy = (a, b, h, s = 14) => new T.CylinderGeometry(a, b, h, s), ball = (r, s = 16) => new T.SphereGeometry(r, s, s * .7 | 0);
  const glow = (g, x, y, z, s, c, k) => { const m = new T.Sprite(new T.SpriteMaterial({ map: dot, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: k })); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); return m; };
  const puffs = makePuffs(dot, 200); scene.add(puffs.points); const v = new T.Vector3();
  const burst = (g, x, y, z, n, k, kind) => { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = k * (.4 + Math.random()); puffs.emit(v.set(x + (Math.random() - .5) * .8, y + (Math.random() - .5) * .5, z).applyMatrix4(g.matrixWorld), Math.sin(a) * s, Math.random() * s * .8 - .1, Math.cos(a) * s, .34 + Math.random() * .3, 1 + Math.random(), kind); } };
  const items = [];
  const thing = (id, z, r, y, make) => { const g = new T.Group(); scene.add(g); const it = { id, g, z, r, y, t: 9, on: false, light: 0, ...make(g) }; g.position.z = z; items.push(it); return it; };
  const lantern = () => thing('lantern', -1.7, 1.0, 1.6, g => {
    add(g, cy(.05, .07, 2.3), wood, 0, 1.1); add(g, cy(.03, .03, .62), wood, .26, 2.12, 0, 0, 0, Math.PI / 2); add(g, cy(.16, .10, .05, 6), brass, .5, 1.96); const w = add(g, cy(.10, .10, .26, 6), std('#1b1512', .4, .2, { emissive: '#ffae52', emissiveIntensity: 0 }), .5, 1.80); add(g, cy(.11, .13, .04, 6), brass, .5, 1.65); add(g, ball(.13, 10), snow, 0, 2.27).scale.y = .5; const h = glow(g, .5, 1.8, .05, 3.0, '#ffa04a', 0);
    return { tap(it) { it.on = !it.on; it.t = 0; }, step(it, dt) { it.light += ((it.on ? 1 : 0) - it.light) * (1 - Math.exp(-dt * 7)); w.material.emissiveIntensity = it.light * 4; h.material.opacity = it.light * (.62 + Math.sin(uT.value * 9) * .04); }, warm: [.5, 1.8, .5] };
  });
  lantern();
  thing('log', 0, .9, .5, g => { const q = new T.Group(); g.add(q); q.position.y = .27; add(q, cy(.27, .30, 2.9, 16), bark, 0, 0, 0, Math.PI / 2); for (const z of [-1.46, 1.46]) add(q, cy(.24, .24, .03, 16), std('#c79a6b', .9), 0, 0, z, Math.PI / 2); add(q, cy(.29, .29, 2.5, 16, 1), snow, -.0, .035, 0, Math.PI / 2).scale.set(.9, 1, .97); add(q, cy(.04, .06, .5), bark, .1, .35, .7, .3, 0, -.4); return { tap(it) { it.t = 0; burst(g, 0, .6, .4, 12, .8, 0); }, step(it) { const k = it.t < .7 ? Math.sin(it.t / .7 * Math.PI) : 0; q.position.y = .27 + k * .22; q.rotation.x = k * .10; } }; });
  thing('owl', -2.3, 1.1, 1.9, g => {
    add(g, cy(.20, .30, 3.6, 10), bark, 0, 1.6); add(g, cy(.07, .10, 1.7, 8), bark, .72, 1.45, .1, 0, 0, -1.4); add(g, cy(.075, .085, 1.3, 8), snow, .74, 1.51, .1, 0, 0, -1.4).scale.set(.8, 1, .8);
    const b = new T.Group(); b.position.set(.95, 1.62, .12); g.add(b); const f = std('#8a6a52', 1), pale = std('#e6d6bd', 1); add(b, ball(.24), f, 0, .22).scale.set(1, 1.25, .9); add(b, ball(.19), pale, 0, .20, .10).scale.set(.85, 1.1, .7); const hd = new T.Group(); hd.position.y = .56; b.add(hd); add(hd, ball(.22), f).scale.set(1.1, .92, .95); for (const s of [-1, 1]) { add(hd, ball(.105), pale, s * .10, .01, .13).scale.z = .6; add(hd, new T.ConeGeometry(.05, .15, 6), f, s * .15, .19, .02, 0, 0, -s * .35); } add(hd, new T.ConeGeometry(.035, .09, 6), std('#e09a3c', .5), 0, -.045, .22, 1.9); const eyes = [-1, 1].map(s => add(hd, ball(.052, 12), hot('#ffc23a', 2.6), s * .10, .015, .185)); const wing = [-1, 1].map(s => { const w = add(b, ball(.2), f, s * .20, .24, -.03); w.scale.set(.35, 1.1, .8); return w; });
    return { tap(it) { it.t = 0; burst(b, 0, .1, .1, 6, .4, 0); }, step(it) { const k = it.t < 1.6 ? it.t / 1.6 : 1; hd.rotation.y = it.t < 1.6 ? smooth(.1, .85, k) * TAU : Math.sin(uT.value * .5) * .7; const up = it.t < .8 ? Math.sin(it.t / .8 * Math.PI) : 0; b.position.y = 1.62 + up * .16; wing.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * up * 1.3; }); const bl = uT.value % 4.3 < .12 ? .08 : 1; eyes.forEach(e => { e.scale.y = bl; }); } };
  });
  thing('fire', -2.1, 1.0, .6, g => {
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; add(g, ball(.13, 8), std('#59606e', 1), Math.sin(a) * .52, .05, Math.cos(a) * .52).scale.y = .75; } for (let i = 0; i < 4; i++) add(g, cy(.055, .065, .85, 8), bark, 0, .16, 0, 1.25, i * .8, 0); add(g, cy(.17, .19, .5, 12), wood, 1.35, .25, .1); add(g, cy(.18, .18, .05, 12), snow, 1.35, .52, .1);
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: uT, k: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;vec4 c=modelViewMatrix*vec4(0.,position.y,0.,1.);c.x+=position.x;gl_Position=projectionMatrix*c;}', fragmentShader: NOISE + 'uniform float t,k;varying vec2 u;void main(){vec2 p=u;float n=n2(vec2(p.x*4.,p.y*3.-t*2.6))*.6+n2(vec2(p.x*9.+3.,p.y*7.-t*4.6))*.4;float w=abs(p.x-.5+(n-.5)*.36*p.y)*2.;float f=smoothstep(1.,.0,w*(1.05+p.y*1.9)+p.y*(1.25-.45*k)-(n-.5)*.7);float g=smoothstep(.02,.95,f);gl_FragColor=vec4(mix(vec3(1.,.20,.02),vec3(1.,.80,.26),g)*(1.1+g*1.5),smoothstep(.03,.34,f));}' }), fl = new T.Mesh(new T.PlaneGeometry(1.1, 1.7).translate(0, .85, 0), m); g.add(fl); const h = glow(g, 0, .5, .1, 3.6, '#ff8a34', .5);
    return { light: 1, on: true, tap(it) { it.t = 0; burst(g, 0, .8, .1, 10, .9, 0); }, step(it, dt) { const k = it.t < 2.4 ? 1 - it.t / 2.4 : 0; m.uniforms.k.value = 1 + k * 1.4; fl.scale.set(1 + k * .45, 1 + k * .75, 1); h.material.opacity = .48 + k * .4 + Math.sin(uT.value * 11) * .04; it.light = 1 + k * .8; }, warm: [0, .8, .6] };
  });
  thing('bush', -1.9, 1.0, .8, g => {
    const leaf = std('#1c5650', 1); for (const [x, y, z, r] of [[0, .32, 0, .52], [-.5, .24, .05, .38], [.5, .26, .02, .42], [.1, .2, .35, .34]]) { add(g, ball(r, 9), leaf, x, y, z); add(g, ball(r * .84, 9), snow, x, y + r * .56, z).scale.y = .52; }
    const eyes = [-1, 1].map(s => add(g, ball(.05, 10), hot('#ffe07a', 3), s * .10 + .05, .42, .56)), pic = new T.Mesh(new T.PlaneGeometry(1.35, 1.35), new T.MeshBasicMaterial({ map: pets[0], transparent: true, alphaTest: .3, color: '#c9d6f5', fog: false })); pic.position.set(0, .2, -.12); g.add(pic); let n = -1;
    return { tap(it) { if (it.t < 3) return; it.t = 0; n = (n + 1) % pets.length; it.pet = PETS[n]; const p = pets[n], a = p.image.width / p.image.height; pic.material.map = p; pic.scale.set(Math.min(1.25, a), Math.min(1.25, a) / a, 1); burst(g, 0, .7, .4, 12, .8, 0); }, step(it) { const k = it.t < 3 ? smooth(0, .22, it.t) * (1 - smooth(2.6, 3, it.t)) : 0; pic.position.y = -.35 + k * 1.35 + (k > .9 ? Math.abs(Math.sin(it.t * 7)) * .06 : 0); pic.visible = k > .01; const bl = k > 0 || uT.value % 3.1 < .14 ? .001 : 1; eyes.forEach(e => e.scale.setScalar(bl)); } };
  });
  lantern();
  thing('tree', -2.5, 1.2, 1.9, g => { const q = new T.Mesh(pines[0], pineM); q.scale.setScalar(2.1); q.castShadow = q.receiveShadow = true; g.add(q); return { tap(it) { it.t = 0; for (const y of [3.0, 2.2, 1.4]) burst(g, 0, y, .4, 14, .7, 0); }, step(it) { const k = it.t < 1.2 ? (1 - it.t / 1.2) : 0; q.rotation.z = Math.sin(it.t * 26) * k * .09; } }; });
  thing('radio', -1.9, 1.0, .9, g => {
    add(g, cy(.34, .40, .62, 14), bark, 0, .28); add(g, cy(.35, .35, .06, 14), snow, 0, .60); const b = new T.Group(); b.position.y = .86; g.add(b); add(b, new T.BoxGeometry(.72, .46, .26), std('#c2452f', .5)); add(b, new T.CircleGeometry(.15, 24), std('#e8d6b0', .8), -.17, 0, .135); add(b, new T.BoxGeometry(.24, .10, .02), hot('#5cffb0', 2.2), .18, .09, .135); for (const x of [.11, .25]) add(b, cy(.035, .035, .04, 12), brass, x, -.09, .14, Math.PI / 2); add(b, cy(.008, .008, .7, 6), brass, .3, .52, 0, 0, 0, -.35);
    const notes = [0, 1, 2, 3].map(i => glow(g, 0, 1.2, .2, .22, ['#5cffb0', '#ffc23a', '#ff5c8a', '#6fb8ff'][i], 0));
    return { tap(it) { it.t = 0; }, step(it) { const on = it.t < 4; b.scale.setScalar(on ? 1 + Math.abs(Math.sin(it.t * 9)) * .09 : 1); b.rotation.z = on ? Math.sin(it.t * 9) * .05 : 0; notes.forEach((q, i) => { const k = (it.t * .55 + i * .25) % 1; q.material.opacity = on ? Math.sin(k * Math.PI) * .95 : 0; q.position.set(Math.sin(k * 6 + i) * .4 + (i - 1.5) * .22, 1.2 + k * 1.3, .2); }); } };
  });
  const LOOP = items.length * STEP; items.forEach((it, i) => { it.x0 = 5.5 + i * STEP; });

  // ---- falling snow ----
  { const n = small ? 260 : 480, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([Math.random() * 22, Math.random() * 10, Math.random() * 16], i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const f = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: uT, x: uX, px: puffs.scale }, vertexShader: 'uniform float t,x,px;varying float a;void main(){vec3 p=position;float s=.5+fract(p.x*7.3)*.7;p.x=mod(p.x-x*.9+sin(t*.8+p.z*3.)*.4,22.)-11.;p.y=mod(p.y-t*s,10.)-1.;p.z=p.z-9.;vec4 v=modelViewMatrix*vec4(p,1.);a=smoothstep(28.,8.,-v.z)*.85;gl_PointSize=clamp(.055*px/-v.z,1.2,14.);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.92,.96,1.),smoothstep(1.,.15,d)*a);}' })); f.frustumCulled = false; scene.add(f); }

  // ---- Tyrone, riding to the right and a little towards you ----
  const ty = makeTyrone({ metal, aniso }), rider = new T.Group(); rider.rotation.y = .74; rider.add(ty.root); scene.add(rider);

  let W = 1, H = 1, scale = 1, t = 0, x = 0, vel = 1.5, boost = 0, fade = 0, still = false, steam = 0, shake = 0, high = 0, idle = 0, free = [0, 0, 1, 1]; const cur = [14, .5, .5], look = { x: 0, y: 0 }, orb = { az: 0, el: 0 }, want = { az: 0, el: 0 };
  const aim = () => { // fit him into the part of the screen that's free
    const [x0, y0, x1, y1] = free, T34 = 2 * Math.tan(cam.fov * Math.PI / 360), ppu = Math.min((y1 - y0) / 5.3, (x1 - x0) * .215); const d = H / (T34 * ppu);
    return [d, (x0 + (x1 - x0) * .44) / W, (y1 - ppu * .62 - ppu * 1.7) / H];
  };
  function resize(w, h, rect) { W = w; H = h; free = rect; const dpr = Math.min(devicePixelRatio || 1, 2) * scale; gl.setPixelRatio(1); gl.setSize(Math.round(W * dpr), Math.round(H * dpr), false); finish.resize(Math.round(W * dpr), Math.round(H * dpr)); puffs.scale.value = H * dpr / (2 * Math.tan(cam.fov * Math.PI / 360)); if (fade < .05 || calm) aim().forEach((q, i) => { cur[i] = q; }); }
  const finish = makeFinish(gl);
  function step(dt) {
    fade = Math.min(1, fade + dt * .9); if (still) dt = 0; t += dt; uT.value = t; uFlash.value *= Math.exp(-dt * .8); const k = 1 - Math.exp(-dt * 3.5); aim().forEach((q, i) => { cur[i] += (q - cur[i]) * (still ? 1 : k); });
    boost = Math.max(0, boost - dt * .5); const busy = { juggle: .4, lasso: .5, bow: .0, wave: .7, burnout: .25, dance: .6 }[ty.state.act] ?? 1, go = calm ? 0 : (1.45 + boost * 3.4) * busy;
    const r = ty.update(dt, go, calm); vel = ty.state.v; x += vel * dt; uX.value = x; idle += dt; if (idle > 3) { look.x = Math.sin(t * .4) * .5; look.y = Math.sin(t * .6) * .2; } ty.state.lookX = look.x; ty.state.lookY = look.y;
    const off = x % L; tiles[0].position.x = -off; tiles[1].position.x = L - off;
    let near = null, best = 99; for (const it of items) { let q = (it.x0 - x) % LOOP; if (q < -13) q += LOOP; if (q > LOOP - 13) q -= LOOP; it.g.position.x = q; it.g.position.y = land(((q + x) % L + L * 1.5) % L - L / 2, it.z) - .02; it.g.visible = q > -13 && q < 15; it.t += dt; if (it.g.visible) it.step(it, dt); if (it.warm && it.light > .05 && Math.abs(q) < best) { best = Math.abs(q); near = it; }
      if (it.id === 'log' && !calm && !ty.state.act && q > 0 && q < Math.max(.5, vel * .56)) { ty.act('hop'); } }
    const lit = near ? near.light * smooth(9, 3, best) : 0; lamp.intensity += (lit * 30 - lamp.intensity) * k; if (near) lamp.position.set(near.g.position.x + near.warm[0], near.g.position.y + near.warm[1], near.z + near.warm[2] + .5);
    if (!calm) {
      steam += dt * (4 + boost * 14); while (steam > 1) { steam--; const p = ty.vents[Math.random() < .5 ? 0 : 1].clone(); ty.body.localToWorld(p); puffs.emit(p, -.5 - vel * .3, .5 + Math.random() * .3, 0, .22, 1.5 + Math.random(), 0); }
      if (r.air <= .001 && vel > .5 && Math.random() < dt * 9 * vel) puffs.emit(v.set(-.35, .08, (Math.random() - .5) * .3), -.5 - vel * .4, .4 + Math.random() * .5, (Math.random() - .5) * .5, .24, .8, 0);
      if (r.jets) for (const q of ty.vents) for (let i = 0; i < 2; i++) { const p = q.clone(); p.y -= 1.15; ty.body.localToWorld(p); puffs.emit(p, (Math.random() - .5) * .5, -2.4 - Math.random(), (Math.random() - .5) * .5, .26, .5, 0); }
      if (r.burn > .4) for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, s = 1 + Math.random() * 1.6; puffs.emit(v.set(Math.sin(a) * .4, .1, Math.cos(a) * .4), Math.sin(a) * s, .4 + Math.random() * .6, Math.cos(a) * s, .36, .8, 0); }
      if (r.air <= .001 && high > .3) { shake = high > .8 ? 1 : .4; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; puffs.emit(v.set(Math.sin(a) * .3, .08, Math.cos(a) * .3), Math.sin(a) * 1.5, .5 + Math.random() * .5, Math.cos(a) * 1.5, .36, 1, 0); } } high = r.air > .001 ? Math.max(high, r.air) : 0; puffs.step(dt);
    }
    shake = Math.max(0, shake - dt * 2.4); for (const a of ['az', 'el']) { orb[a] += (want[a] - orb[a]) * (1 - Math.exp(-dt * 5)); if (!want.down) want[a] *= Math.exp(-dt * .9); }
    const [d, sx, sy] = cur, a = orb.az, e = .10 + orb.el, q = shake * shake * .08; cam.position.set(Math.sin(a) * Math.cos(e) * d + Math.sin(t * 71) * q, 1.7 + Math.sin(e) * d + Math.sin(t * 93) * q, Math.cos(a) * Math.cos(e) * d); cam.lookAt(0, 1.7, 0); cam.aspect = W / H; cam.setViewOffset(W, H, (.5 - sx) * W, (.5 - sy) * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); dome.position.copy(cam.position);
    const u = 2 * Math.tan(cam.fov * Math.PI / 360) * 150 / H; moon.position.set((W * .80 + (.5 - sx) * W - W / 2) * u, -((free[1] + (free[3] - free[1]) * .15) + (.5 - sy) * H - H / 2) * u, -150).applyMatrix4(cam.matrixWorld); ring.position.copy(moon.position); moon.scale.setScalar(clamp((free[3] - free[1]) / H * 1.1, .45, 1)); scene.fog.near = d + 2; scene.fog.far = d + 30;
  }
  const px = p => { p.project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  let slow = 0, n = 0;
  return {
    resize, step, draw: () => finish.draw(scene, cam, t, fade), ty,
    act(m) { if (m === 'go') boost = 1; else ty.act(m); },
    /** What's under the finger, after it has answered: a thing on the trail, Tyrone, the moon, or nothing. */
    tap(X, Y) {
      let hit = null, far = 1e9; for (const it of items) { if (!it.g.visible) continue; const a = px(new T.Vector3(0, it.y, 0).applyMatrix4(it.g.matrixWorld)), b = px(new T.Vector3(0, it.y + it.r, 0).applyMatrix4(it.g.matrixWorld)), R = Math.max(34, Math.hypot(a[0] - b[0], a[1] - b[1])), q = Math.hypot(X - a[0], Y - a[1]); if (q < R && q < far) { far = q; hit = it; } }
      const f = px(new T.Vector3(0, .1, 0)), c = px(new T.Vector3(0, 3.5, 0)), h = f[1] - c[1]; if (Math.abs(X - f[0]) < h * .34 && Y > c[1] && Y < f[1] && far > h * .12) return { id: 'tyrone' };
      if (hit) { hit.tap(hit); return { id: hit.id, on: hit.on, pet: hit.pet }; } const m = px(moon.position.clone()); if (Math.hypot(X - m[0], Y - m[1]) < 60) { uFlash.value = 1.1; return { id: 'moon' }; } return null;
    },
    /** Lights the next lantern up the trail and gives him a push. One for every answer. */
    ride() { boost = Math.max(boost, .75); const next = items.filter(i => i.id === 'lantern').sort((a, b) => Math.abs(a.g.position.x - 3) - Math.abs(b.g.position.x - 3))[0]; if (next) next.on = true; },
    lightAll() { for (const i of items) if (i.id === 'lantern') i.on = true; uFlash.value = 1.3; },
    headAt() { ty.head.getWorldPosition(v); v.y += 1.36; return px(v); }, look(a, b) { look.x = a; look.y = b; idle = 0; }, orbit(a, b) { want.az = clamp(want.az - a, -.6, .6); want.el = clamp(want.el + b, -.06, .35); }, hold(b) { want.down = b; }, setStill(b) { still = b; },
    tune(ms) { if (ms > 200) return false; slow += ms; if (++n < 50) return false; const a = slow / n; slow = n = 0; if (a > 23 && scale > .55) { scale *= .84; return true; } return false; },
    dispose() { gl.dispose(); gl.forceContextLoss?.(); }
  };
}
