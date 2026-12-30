// @ts-nocheck
// The real Earth: NASA's Blue Marble with the mountains shaded in, lit by where the sun is this minute.
// Draws the world and the lines between people. The faces and place names are ordinary page elements that follow it (see World.tsx).
import * as T from '../vendor/three.module.min.js';
import { makeFinish, NOISE } from './fx.js';

const RAD = Math.PI / 180, FOV = 36, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const spot = (lat, lon, r = 1, to = new T.Vector3()) => to.set(Math.cos(lat * RAD) * Math.sin(lon * RAD) * r, Math.sin(lat * RAD) * r, Math.cos(lat * RAD) * Math.cos(lon * RAD) * r);
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
/** Where the sun is straight overhead right now. Good to about half a degree, which is plenty for a sunrise. */
export function sunAt(ms) {
  const day = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * day) * RAD, q = 280.459 + .98564736 * day, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD, gst = (18.697374558 + 24.06570982441908 * day) * 15;
  return [Math.asin(Math.sin(e) * Math.sin(l)) / RAD, wrap(ra - gst)];
}

export async function makeGlobe(canvas, { calm = false, onMove = () => {}, onTouch = () => {} } = {}) {
  const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches;
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const load = new T.TextureLoader(), aniso = Math.min(small ? 4 : 8, gl.capabilities.getMaxAnisotropy());
  const get = async (f, srgb) => { const t = await load.loadAsync(`/earth/${f}.webp`); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const [day, air] = await Promise.all([get('day', true), get('air')]); air.wrapS = day.wrapS = T.RepeatWrapping;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, .02, 60), finish = makeFinish(gl), blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const U = { t: { value: 0 }, sun: { value: new T.Vector3(1, 0, 0) }, base: { value: day }, air: { value: air }, lights: { value: blank }, near: { value: 0 }, drift: { value: 0 }, live: { value: 0 } };

  // ---- the ground: eight pieces, each sharper once you're close ----
  const VS = 'varying vec3 p,w;varying vec2 g,q;uniform vec2 at;void main(){q=uv;g=vec2((at.x+uv.x)/4.,1.-(at.y+1.-uv.y)/2.);p=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
  const FS = NOISE + `uniform sampler2D base,tile,air,lights;uniform float t,has,near,drift,live;uniform vec3 sun;varying vec3 p,w;varying vec2 g,q;
  void main(){vec3 n=normalize(p),v=normalize(cameraPosition-w);vec3 c=texture2D(base,g).rgb;if(has>0.)c=mix(c,texture2D(tile,q).rgb,has);
    vec3 a=texture2D(air,g).rgb;float water=smoothstep(.35,.65,a.g);float s=dot(n,sun);float d=smoothstep(-.10,.30,s);
    float grain=n2(g*vec2(16000.,8000.))*.6+n2(g*vec2(42000.,21000.))*.4;c*=mix(1.,.78+.44*grain,near*(1.-water)*.75);
    float cs=texture2D(air,g+vec2(drift+.0016,.0012)).r;c*=1.-smoothstep(.25,.9,cs)*.42*d*(1.-near);
    vec3 col=c*(vec3(1.02,.98,.92)*d*1.05+vec3(.085,.125,.215)*(1.05-d*.7)*(1.+near*.9));
    float dusk=smoothstep(.0,.10,s+.06)*smoothstep(.30,.05,s);col*=mix(vec3(1.),vec3(1.35,.86,.62),dusk*.8);
    float r1=n2(g*vec2(5200.,2600.)+t*.18),r2=n2(g*vec2(7400.,3700.)-t*.14);vec3 wn=normalize(n+(vec3(r1,r2,r1*r2*2.)-.5)*mix(.012,.14,near));vec3 h=normalize(sun+v);
    col+=water*vec3(1.,.90,.74)*(pow(max(dot(wn,h),0.),90.)*.75+pow(max(dot(wn,h),0.),14.)*.07)*d;
    float li=max(texture2D(lights,g).r,a.b*.6);li=pow(li,1.35);col+=li*vec3(1.,.58,.23)*(1.-smoothstep(-.16,.06,s))*mix(2.6,.95,near);
    float rim=pow(1.-max(dot(n,v),0.),3.2);col=mix(col,mix(vec3(.02,.06,.16),vec3(.20,.50,.95),d),rim*.72);
    gl_FragColor=vec4(col,1.);}`;
  const tiles = [], earth = new T.Group(); scene.add(earth);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
    const N = 48, pos = [], uv = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const v = spot(90 - (y + j / N) * 90, -180 + (x + i / N) * 90); pos.push(v.x, v.y, v.z); uv.push(i / N, 1 - j / N); if (i < N && j < N) { const k = j * (N + 1) + i; ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const m = new T.ShaderMaterial({ uniforms: { ...U, tile: { value: blank }, has: { value: 0 }, at: { value: new T.Vector2(x, y) } }, vertexShader: VS, fragmentShader: FS });
    earth.add(new T.Mesh(geo, m)); tiles.push({ x, y, m, mid: spot(45 - y * 90, -135 + x * 90), tex: null, state: 0, used: 0 });
  }
  // ---- clouds, northern lights, the thin blue air, and stars ----
  const shell = (r, side, fs, blend = T.NormalBlending) => { const m = new T.Mesh(new T.SphereGeometry(r, 96, 64), new T.ShaderMaterial({ uniforms: U, side, transparent: true, depthWrite: false, blending: blend, vertexShader: 'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: NOISE + 'uniform sampler2D air;uniform float t,near,drift,live;uniform vec3 sun;varying vec3 n,w;const float PI=3.14159265;vec2 ll(vec3 q){return vec2(atan(q.x,q.z)/(2.*PI)+.5,asin(clamp(q.y,-1.,1.))/PI+.5);}' + fs })); scene.add(m); return m; };
  const clouds = shell(1.0065, T.FrontSide, 'void main(){vec3 q=normalize(n);vec2 u=ll(q);u.x+=drift;float c=textureLod(air,u,0.).r;c=smoothstep(.16,.95,c);float s=dot(q,sun),d=smoothstep(-.12,.32,s);vec3 v=normalize(cameraPosition-w);float e=smoothstep(.0,.22,dot(q,v));vec3 k=mix(vec3(.045,.065,.115),mix(vec3(1.15,.72,.5),vec3(1.),smoothstep(.05,.35,s)),d);gl_FragColor=vec4(k,c*.86*e*(1.-near));}');
  const lights = shell(1.022, T.FrontSide, `void main(){vec3 q=normalize(n);vec3 pole=normalize(vec3(-.155,.985,-.05));float m=asin(abs(dot(q,pole)))*57.3;float a=atan(q.x,q.z);float wob=(n2(vec2(a*3.+t*.05,t*.03))-.5)*7.;float b=exp(-pow((m-67.-wob)/2.4,2.));float ray=.35+1.1*pow(n2(vec2(a*40.+t*.25,m*.12)),2.);float night=1.-smoothstep(-.20,.05,dot(q,sun));vec3 c=mix(vec3(.10,1.,.52),vec3(.55,.20,1.),smoothstep(66.,72.,m-wob*.6));gl_FragColor=vec4(c*b*ray*night*(.75+live*.9)*(1.-near*.6),1.);}`, T.AdditiveBlending);
  const haze = shell(1.13, T.BackSide, 'void main(){vec3 v=normalize(cameraPosition-w);vec3 o=cameraPosition;float b=dot(o,v);float m=sqrt(max(dot(o,o)-b*b,0.));float h=clamp((m-1.)/.13,0.,1.);vec3 c0=normalize(o-v*b);float s=smoothstep(-.35,.45,dot(c0,sun));float k=pow(1.-h,4.5);gl_FragColor=vec4(mix(vec3(.03,.10,.30),vec3(.26,.62,1.25),s)*k*(.35+s*.95),1.);}', T.AdditiveBlending);
  const sky = new T.Mesh(new T.SphereGeometry(40, 32, 24), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + 'uniform float t;varying vec3 d;void main(){vec3 p=normalize(d);vec3 c=vec3(.006,.010,.030);float band=exp(-pow(dot(p,normalize(vec3(.35,.72,-.6)))*3.6,2.));vec2 q=vec2(dot(p,vec3(.8,.1,.6)),dot(p,vec3(-.5,.7,.5)))*5.+11.;c+=band*(f2(q*2.+3.)*vec3(.050,.045,.090)+pow(f2(q*4.),3.)*vec3(.10,.07,.12));for(int k=0;k<2;k++){vec3 a=abs(p);vec2 g=(a.x>a.y&&a.x>a.z)?p.yz/a.x:(a.y>a.z?p.xz/a.y:p.xy/a.z);g*=k==0?70.:150.;vec2 i=floor(g);float h=h1(i+float(k)*37.+floor(p.x+3.)*11.);vec2 o=vec2(h1(i+3.),h1(i+9.))*.6+.2;c+=step(k==0?.972:.965,h)*smoothstep(k==0?.13:.17,.0,length(fract(g)-o))*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h1(i+5.))*(k==0?1.6:.55)*(.75+.25*sin(t*(1.+h1(i)*2.)+h*50.));}gl_FragColor=vec4(c,1.);}' })); scene.add(sky);

  // ---- borders ----
  const lineU = { a: { value: 0 }, c: { value: new T.Color('#ffe9bf') } }, regionU = { a: { value: 0 }, c: { value: new T.Color('#d8ecff') } };
  const borders = async (f, u) => {
    const b = await (await fetch(`/earth/${f}.bin`)).arrayBuffer(), v = new DataView(b), n = v.getUint32(0, true); let o = 4 + n * 2, pts = []; if (o % 2) o++;
    for (let i = 0; i < n; i++) { const len = v.getUint16(4 + i * 2, true); let last = null; for (let j = 0; j < len; j++, o += 4) { const p = spot(v.getInt16(o + 2, true) / 32767 * 90, v.getInt16(o, true) / 32767 * 180, 1.0009); if (last) pts.push(last.x, last.y, last.z, p.x, p.y, p.z); last = p; } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    scene.add(new T.LineSegments(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying float f;void main(){vec4 w=modelMatrix*vec4(position,1.);f=dot(normalize(w.xyz),normalize(cameraPosition-w.xyz));gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'uniform float a;uniform vec3 c;varying float f;void main(){gl_FragColor=vec4(c,a*smoothstep(.02,.35,f));}' })));
  };

  // ---- the lines between people ----
  const SEG = 56, strip = []; for (let i = 0; i <= SEG; i++) strip.push(i / SEG, -1, 0, i / SEG, 1, 0); const si = []; for (let i = 0; i < SEG; i++) { const k = i * 2; si.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
  const MAXA = 400, arcG = new T.InstancedBufferGeometry(); arcG.setAttribute('position', new T.Float32BufferAttribute(strip, 3)); arcG.setIndex(si);
  const at = {}; for (const [k, n] of [['a', 3], ['b', 3], ['col', 3], ['f', 3]]) arcG.setAttribute(k, at[k] = new T.InstancedBufferAttribute(new Float32Array(MAXA * n), n)); arcG.instanceCount = 0;
  const arcU = { t: U.t, res: { value: new T.Vector2(1, 1) }, px: { value: 1 }, near: U.near }, arcs = new T.Mesh(arcG, new T.ShaderMaterial({ uniforms: arcU, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: `attribute vec3 a,b,col,f;uniform vec2 res;uniform float px;varying float s,u;varying vec3 c;varying vec2 k;
    vec3 on(float t){float w=acos(clamp(dot(a,b),-1.,1.));vec3 q=w<.0005?normalize(mix(a,b,t)):(sin((1.-t)*w)*a+sin(t*w)*b)/sin(w);return q*(1.002+(.012+w*.23)*sin(t*3.14159265));}
    void main(){float t=position.x;vec4 p=projectionMatrix*viewMatrix*vec4(on(t),1.);vec4 o=projectionMatrix*viewMatrix*vec4(on(min(t+.012,1.)),1.);vec4 m=projectionMatrix*viewMatrix*vec4(on(max(t-.012,0.)),1.);vec2 d=(o.xy/o.w-m.xy/m.w)*res;d=length(d)<1e-5?vec2(1,0):normalize(d);float wd=(3.+f.x*4.5)*px;p.xy+=vec2(-d.y,d.x)*position.y*wd/res*p.w*2.;s=position.y;u=t;c=col;k=f.yz;gl_Position=p;}`,
    fragmentShader: 'uniform float t;varying float s,u;varying vec3 c;varying vec2 k;void main(){float e=clamp(1.-abs(s),0.,1.);float core=e*e*e*e*.75,halo=e*e*.10;float run=fract(u*1.6-t*.22-k.x);float pulse=exp(-pow((run-.5)*9.,2.));float ends=smoothstep(0.,.04,u)*smoothstep(1.,.96,u);gl_FragColor=vec4(c*(core*(.8+pulse*2.6)+halo*(1.+pulse))*k.y*ends,1.);}' })); arcs.frustumCulled = false; arcs.renderOrder = 5; scene.add(arcs);

  // ---- where you're looking from ----
  let W = 1, H = 1, S = 1, fit = 4, lat = 38, lon = -98, alt = 4, fly = null, vx = 0, vy = 0, vz = 0, idle = 0, touched = false, still = false, sx = 0, sy = 0, tx = 0, ty = 0, T0 = 0, seen = 0, dead = false, noon = false, noonK = 0;
  const F = new T.Vector3(), Nn = new T.Vector3(), up = new T.Vector3(), tmp = new T.Vector3(), M = new T.Matrix4();
  const ppd = () => H / (2 * Math.tan(FOV / 2 * RAD) * alt) * RAD, MIN = .12, far = () => fit * 1.12;
  const place = () => {
    lat = clamp(lat, -80, 80); lon = wrap(lon); alt = clamp(alt, MIN, far()); spot(lat, lon, 1, F); Nn.set(-Math.sin(lat * RAD) * Math.sin(lon * RAD), Math.cos(lat * RAD), -Math.sin(lat * RAD) * Math.cos(lon * RAD));
    const p = smooth(1.1, .16, alt) * .66; cam.position.copy(F).multiplyScalar(1 + alt * Math.cos(p)).addScaledVector(Nn, -alt * Math.sin(p)); up.copy(Nn).multiplyScalar(Math.cos(p)).addScaledVector(F, Math.sin(p)); cam.up.copy(up); cam.lookAt(F);
    cam.near = Math.max(.01, alt * .2); cam.far = 60; cam.setViewOffset(W, H, -sx, -sy, W, H); cam.updateMatrixWorld(); M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.near.value = smooth(1.15, .28, alt); lineU.a.value = .16 + .42 * smooth(3.5, .7, alt); regionU.a.value = .42 * smooth(1.2, .45, alt);
  };
  const sharpen = () => {
    if (ppd() * S < 5) return; const want = tiles.map(t => ({ t, k: t.mid.dot(F) })).filter(o => o.k > .32 - alt * .1).sort((a, b) => b.k - a.k).slice(0, small ? 4 : 8);
    for (const { t } of want) { t.used = seen; if (!t.state) { t.state = 1; get(`d${t.x}${t.y}`, true).then(x => { if (dead) return x.dispose(); t.tex = x; t.m.uniforms.tile.value = x; t.state = 2; }).catch(() => { t.state = 0; t.used = 0; }); } }
    const have = tiles.filter(t => t.state === 2).sort((a, b) => a.used - b.used); while (have.length > (small ? 5 : 8)) { const t = have.shift(); if (t.used === seen) break; t.tex.dispose(); t.m.uniforms.tile.value = blank; t.m.uniforms.has.value = 0; t.state = 0; }
  };
  // Fingers: drag to turn, pinch or wheel to come closer, double tap to jump in.
  const off = new AbortController(), sig = { signal: off.signal }, fingers = new Map(); let moved = 0, lastTap = 0, spread = 0, stamp = 0;
  const grab = () => { touched = true; idle = 0; fly = null; vx = vy = vz = 0; };
  canvas.addEventListener('pointerdown', e => { grab(); fingers.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { /* a test finger */ } moved = fingers.size > 1 ? 99 : 0; spread = 0; stamp = e.timeStamp; }, sig);
  canvas.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; const n = fingers.size, k = 1 / ppd() / n, c = Math.max(.3, Math.cos(lat * RAD)); moved += Math.abs(dx) + Math.abs(dy);
    lon -= dx * k / c; lat += dy * k; const dt = Math.max(4, e.timeStamp - stamp) / 1000; stamp = e.timeStamp; vx = vx * .6 - dx * k / c / dt * .4; vy = vy * .6 + dy * k / dt * .4;
    if (n > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (spread) alt = clamp(alt * spread / Math.max(20, d), MIN, far()); spread = d; vx = vy = 0; } place();
  }, sig);
  const up_ = e => { if (!fingers.delete(e.pointerId)) return; spread = 0; if (e.timeStamp - stamp > 90 || calm) vx = vy = 0; if (moved < 8 && e.type === 'pointerup') { if (e.timeStamp - lastTap < 320) { zoom(.45, e.clientX, e.clientY); lastTap = 0; } else { lastTap = e.timeStamp; onTouch(); } } };
  canvas.addEventListener('pointerup', up_, sig); canvas.addEventListener('pointercancel', up_, sig);
  canvas.addEventListener('wheel', e => { e.preventDefault(); touched = true; idle = 0; fly = null; if (calm) { alt = clamp(alt * Math.exp(e.deltaY * .0016), MIN, far()); place(); } else vz = clamp(vz + e.deltaY * .010, -5, 5); }, { passive: false, ...sig });
  const under = (x, y) => { const v = tmp.set(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(cam).sub(cam.position).normalize(), b = cam.position.dot(v), q = b * b - cam.position.lengthSq() + 1; if (q < 0) return null; const h = v.multiplyScalar(-b - Math.sqrt(q)).add(cam.position); return [Math.asin(clamp(h.y, -1, 1)) / RAD, Math.atan2(h.x, h.z) / RAD]; };
  const flyTo = (la, lo, al = alt, secs) => { touched = true; vx = vy = vz = 0; al = clamp(al, MIN, far()); const dl = wrap(lo - lon), far_ = Math.hypot(dl * Math.cos(lat * RAD), la - lat); if (calm || still) { lat = la; lon = wrap(lo); alt = al; return place(); } fly = { la, lo: lon + dl, al, la0: lat, lo0: lon, al0: alt, hop: Math.max(0, Math.min(far(), far_ / 60) - Math.max(alt, al)), t: 0, d: secs ?? clamp(.7 + far_ / 70 + Math.abs(Math.log(al / alt)) * .22, .7, 2.6) }; };
  const zoom = (k, x, y) => { const p = x == null ? null : under(x, y); flyTo(p ? lat + (p[0] - lat) * (1 - k) : lat, p ? lon + wrap(p[1] - lon) * (1 - k) : lon, alt * k, .55); };

  void get('lights').then(t => { t.wrapS = T.RepeatWrapping; U.lights.value = t; }).catch(() => {}); void borders('borders', lineU).catch(() => {}); void borders('regions', regionU).catch(() => {});
  let slow = 0, ease = small ? .9 : 1;
  const size = () => { S = Math.min(devicePixelRatio || 1, small ? 2 : 1.75) * ease; gl.setPixelRatio(S); gl.setSize(W, H, false); finish.resize(Math.round(W * S), Math.round(H * S)); arcU.res.value.set(W, H); };
  return {
    resize(w, h) { const was = alt / fit; W = w; H = h; cam.aspect = w / h; cam.updateProjectionMatrix(); const half = Math.tan(FOV / 2 * RAD) * Math.min(w / h * .93, .80); fit = 1 / Math.sin(Math.atan(half)) - 1; if (!touched) alt = fit; else if (was > .95) alt = fit; size(); place(); },
    /** Slide the picture so a card doesn't cover what you picked. */
    shift(x, y) { tx = x; ty = y; if (calm) { sx = x; sy = y; place(); } },
    flyTo, zoom: k => zoom(k), home() { flyTo(lat, lon, fit); }, get alt() { return alt; }, get fit() { return fit; },
    /** The map level people know from web maps: 1 is the whole world, 7 is a county. */
    level: () => Math.log2(ppd() * 360 / 256),
    /** Screen x and y, and how clearly it faces you (0 behind the edge). */
    at(la, lo, r = 1) { spot(la, lo, r, tmp); const f = smooth(0, .16, tmp.dot(cam.position) / cam.position.length() - 1 / cam.position.length() * r); const w = M.elements[3] * tmp.x + M.elements[7] * tmp.y + M.elements[11] * tmp.z + M.elements[15]; tmp.applyMatrix4(M); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H, w > 0 ? f : 0]; },
    /** Each line: from, to, how strong (0 to 1), its colour, and how bright. */
    setArcs(list) { list.slice(0, MAXA).forEach((l, i) => { spot(...l.a, 1, tmp).toArray(at.a.array, i * 3); spot(...l.b, 1, tmp).toArray(at.b.array, i * 3); new T.Color(l.color).toArray(at.col.array, i * 3); at.f.array.set([l.w, (i * .37) % 1, l.glow ?? 1], i * 3); }); for (const k in at) at[k].needsUpdate = true; arcG.instanceCount = Math.min(MAXA, list.length); },
    setLive(on) { U.live.value = on ? 1 : 0; }, setStill(on) { still = on; }, /** Daylight wherever you're looking, for finding a place on it. */ setNoon(on) { noon = on; }, /** What's dead centre. */ get aim() { return [lat, wrap(lon)]; }, look(la, lo) { lat = la; lon = lo; place(); },
    step(dt, ms = 16) {
      T0 += dt; seen++; if (!still) U.t.value += dt; const s = sunAt(Date.now()); spot(s[0], s[1], 1, U.sun.value);
      noonK += ((noon ? 1 : 0) - noonK) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (noonK > .001) { spot(clamp(lat + (lat > 0 ? -24 : 24), -80, 80), lon + 22, 1, tmp); U.sun.value.lerp(tmp, noonK).normalize(); }
      if (!still) U.drift.value += dt * .000035;
      if (fly) { fly.t = Math.min(1, fly.t + dt / fly.d); const k = fly.t < .5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2; lat = fly.la0 + (fly.la - fly.la0) * k; lon = fly.lo0 + (fly.lo - fly.lo0) * k; alt = Math.exp(Math.log(fly.al0) + Math.log(fly.al / fly.al0) * k) + fly.hop * Math.sin(k * Math.PI); if (fly.t === 1) fly = null; }
      else if (!fingers.size) { const c = Math.exp(-dt * 3.4); lon += vx * dt; lat += vy * dt; vx *= c; vy *= c; if (Math.abs(vz) > .01) { alt *= Math.exp(vz * dt); vz *= Math.exp(-dt * 7); } if (!touched && !still && !calm) lon -= dt * 1.4; }
      const k = 1 - Math.exp(-dt * 9); sx += (tx - sx) * k; sy += (ty - sy) * k; for (const t of tiles) if (t.state === 2) t.m.uniforms.has.value = Math.min(1, t.m.uniforms.has.value + dt * 2.5);
      place(); if (seen % 12 === 0) sharpen(); clouds.visible = U.near.value < .98; onMove();
      slow = slow * .97 + (ms > 30 ? .03 : 0); if (slow > .6 && ease > .55 && T0 > 3) { ease *= .82; slow = 0; size(); }
    },
    draw() { finish.draw(scene, cam, still ? 0 : T0, Math.min(1, T0 * 1.4)); },
    dispose() { dead = true; off.abort(); scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); for (const t of [day, air, U.lights.value, ...tiles.map(t => t.tex)]) t?.dispose(); gl.dispose(); gl.forceContextLoss(); }
  };
}
