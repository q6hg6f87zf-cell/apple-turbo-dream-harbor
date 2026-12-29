// @ts-nocheck
// Tyrone pouring Moon Dust over Georgie's antenna, the way it goes in the series. It starts cold and dark. The more he's had,
// the warmer it gets, and by the time he's full there's a morning coming up behind them.
import { fitter } from './fit.js';
import { bench, makeMini, T, U as MT } from './mini.js';
import { makeTyrone } from './tyrone.js';

const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a);
const col = (h) => new T.Color(h), DOWN = V(0, -1, 0);
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float f1(vec2 p){return n1(p)*.52+n1(p*2.03+7.)*.28+n1(p*4.1+13.)*.2;}`;

/** The jar. Real glass shape, and what's in it stays level however it's tipped. */
function makeJar(own) {
  const g = new T.Group(), P = [[0, -.2], [.105, -.2], [.142, -.188], [.156, -.16], [.158, .03], [.15, .082], [.118, .118], [.094, .138], [.09, .168], [.108, .176], [.11, .196], [.1, .204]];
  const glass = new T.MeshPhysicalMaterial({ color: '#dfeaff', transparent: true, opacity: .09, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.6, side: T.DoubleSide, depthWrite: false });
  const line = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying float f;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=pow(1.-abs(dot(n,normalize(-v.xyz))),2.6);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float f;void main(){gl_FragColor=vec4(vec3(.72,.84,1.)*f*.75,1.);}' });
  const shell = bench.lathe(P, 56), inner = bench.lathe(P.slice(0, 9).map(([x, y]) => [Math.max(0, x - .012), y + (y < -.15 ? .012 : 0)]), 48), a = new T.Mesh(shell, glass), b = new T.Mesh(shell, line); a.renderOrder = 3; b.renderOrder = 4;
  const fill = { level: { value: 0 }, t: MT.t, hot: { value: 1 } };
  const dust = new T.Mesh(inner, new T.ShaderMaterial({ uniforms: fill, side: T.DoubleSide, vertexShader: 'varying vec3 w,o;varying vec3 n;void main(){o=position;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `${NOISE}uniform float level,t,hot;varying vec3 w,o,n;void main(){float top=level+.006*sin(o.x*40.+o.z*31.);if(w.y>top)discard;if(!gl_FrontFacing){vec2 k=w.xz*46.;gl_FragColor=vec4((mix(vec3(.9,.5,.13),vec3(1.,.72,.3),f1(k*.5))+vec3(1.,.9,.6)*pow(n1(k),10.)*2.)*hot,1.);
      #include <colorspace_fragment>
      return;}vec2 q=vec2(atan(o.z,o.x)*3.,o.y*16.);float g=f1(q*3.);float sp=pow(n1(q*26.+vec2(0.,t*.4)),14.)*2.2+pow(n1(q*17.+4.),11.);float edge=smoothstep(.05,.0,top-w.y);vec3 c=mix(vec3(.52,.17,.02),vec3(.95,.5,.1),smoothstep(.25,.75,g))+vec3(1.,.86,.5)*sp*1.6+vec3(1.,.6,.2)*edge*.45;c*=.62+.5*abs(n.z);gl_FragColor=vec4(c*hot,1.);
      #include <colorspace_fragment>
      }` })); dust.renderOrder = 1;
  g.add(dust, a, b);
  const rope = bench.flat('#c79a5c', .9); for (let i = 0; i < 3; i++) g.add(bench.put(new T.TorusGeometry(.097, .0075, 8, 40), rope, 0, .144 + i * .011, 0, [PI / 2, 0, 0]));
  // The paper label, with a moon on it. Tyrone's own has his mark: one flat line and one beat.
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const x = cv.getContext('2d'); x.fillStyle = '#efdcb4'; x.fillRect(0, 0, 256, 160); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(120,70,20,${Math.random() * .1})`; x.fillRect(Math.random() * 256, Math.random() * 160, 2, 2); } x.strokeStyle = '#8a4f1e'; x.lineWidth = 5; x.strokeRect(10, 10, 236, 140); x.fillStyle = x.strokeStyle = '#5a2c0e';
  if (own) { x.beginPath(); x.arc(128, 80, 44, 0, 7); x.fill(); x.fillStyle = '#efdcb4'; x.beginPath(); x.arc(148, 70, 37, 0, 7); x.fill(); } else { x.lineWidth = 9; x.lineJoin = 'round'; x.beginPath(); [[30, 84], [92, 84], [106, 60], [122, 124], [142, 34], [158, 98], [170, 84], [226, 84]].forEach(([a2, b2], i) => x[i ? 'lineTo' : 'moveTo'](a2, b2)); x.stroke(); }
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; const tag = new T.Mesh(new T.CylinderGeometry(.1595, .1595, .15, 28, 1, true, -.62, 1.24), new T.MeshStandardMaterial({ map, roughness: .9 })); tag.position.y = -.065; tag.renderOrder = 2; g.add(tag);
  const lamp = new T.PointLight('#ffc873', .5, 1.6, 1.8); g.add(lamp);
  const lip = V(0, .2, 0), tmp = V(0, 0, 0);
  return { g, fill, lamp, /** `f` is how full, 0 to 1. The top of it stays flat. */ set(f) { let lo = 9, hi = -9; for (const [r, y] of [[.13, -.18], [.145, .08], [.08, .16]]) for (const s of [-1, 1]) { tmp.set(r * s, y, 0); g.localToWorld(tmp); lo = Math.min(lo, tmp.y); hi = Math.max(hi, tmp.y); } fill.level.value = f <= .004 ? -99 : mix(lo, hi, .06 + f * .72); lamp.intensity = f * .55; }, mouth: (o) => g.localToWorld(o.copy(lip)) };
}

export async function makePour(canvas, look, { calm = false, tyrones = false, easy = false } = {}) {
  const [mini, metal, ground] = await Promise.all([makeMini({ ...look, aura: 'none' }), new T.TextureLoader().loadAsync('/world/metal.jpg'), new T.TextureLoader().loadAsync('/world/moon-a2.jpg')]);
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), fit = fitter(gl, canvas), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 90);
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  // ---- the night, and the morning it turns into ----
  const env = (() => { const s = new T.Scene(), box = (c, p, w, h, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); }; s.background = col('#0a1028'); box('#9fc0ff', [-4, 4, 3], 3, 3, 4); box('#ffd9a0', [4, 1.5, 3], 1.6, 4, 3.4); box('#7a90d8', [0, 6, -2], 6, 2, 2.4); box('#ff9a5a', [0, .6, -6], 9, 1.6, 2.2); const pm = new T.PMREMGenerator(gl), t = pm.fromScene(s, .03).texture; pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return t; })();
  scene.environment = env; scene.environmentIntensity = .3;
  const W = { value: 0 }, S = { t: MT.t, w: W, asp: { value: 1 }, seen: { value: 0 } };
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: S, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader: `${NOISE}uniform float t,w,asp,seen;varying vec2 u;void main(){float y=(u.y-.34)/.66;vec2 p=vec2(u.x*asp,u.y);
      vec3 a=mix(vec3(.028,.052,.15),vec3(.004,.008,.034),smoothstep(0.,.8,y)),b=mix(vec3(.95,.44,.2),vec3(.055,.06,.2),smoothstep(-.02,.72,y));b=mix(b,vec3(.42,.16,.3),smoothstep(0.,.3,y)*smoothstep(.62,.3,y)*.7);
      vec3 c=mix(a,b,w);vec2 q=p*46.;vec2 id=floor(q);float r=h1(id);vec2 o=fract(q)-.5-(vec2(h1(id+3.),h1(id+8.))-.5)*.7;float s=step(.9,r)*smoothstep(.09*(.4+r*.6),.0,length(o))*(.55+.45*sin(t*(1.+r*3.)+r*90.));c+=vec3(.8,.88,1.)*s*smoothstep(.02,.4,y)*(1.-w*.8);
      float band=f1(vec2(p.x*2.2+t*.015,p.y*6.));c+=mix(vec3(.03,.1,.14),vec3(.6,.24,.2),w)*smoothstep(.45,.85,band)*smoothstep(-.05,.15,y)*smoothstep(.7,.2,y)*(.35+.5*w);
      float d=length(vec2((u.x-.5)*asp,(u.y-.35)*1.5));c+=vec3(1.,.62,.3)*exp(-d*3.6)*w*.75;
      float ridge=.352+.05*f1(vec2(p.x*3.1+2.,1.))+.014*f1(vec2(p.x*14.,4.));float far=smoothstep(.0015,-.0015,u.y-ridge);c=mix(c,mix(vec3(.012,.02,.06),vec3(.17,.08,.13),w),far*.92);
      gl_FragColor=vec4(c*seen,1.);
      #include <colorspace_fragment>
      }` })); sky.frustumCulled = false; sky.renderOrder = -9; scene.add(sky);
  ground.wrapS = ground.wrapT = T.RepeatWrapping; ground.repeat.set(3, 3); ground.colorSpace = T.SRGBColorSpace; ground.anisotropy = 4;
  const soil = new T.PlaneGeometry(34, 34, 90, 90), Q = soil.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), d = Math.hypot(x, y); Q.setZ(i, (Math.sin(x * .9 + 1) * Math.cos(y * .8) * .16 + Math.sin(x * 2.3) * Math.sin(y * 2.1 + 2) * .05) * ease(clamp((d - 1.3) / 3, 0, 1)) - d * d * .006); } soil.computeVertexNormals();
  const earth = new T.MeshStandardMaterial({ map: ground, bumpMap: ground, bumpScale: 2.4, roughness: .96, color: col('#8f97b4') }); earth.onBeforeCompile = s => { s.uniforms.w = W; s.fragmentShader = 'uniform float w;\n' + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat far=smoothstep(3.,13.,vViewPosition.z);gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.012,.022,.062),vec3(.42,.19,.15),w),far);'); };
  const floor = new T.Mesh(soil, earth); floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);
  const cold = new T.DirectionalLight('#a9c4ff', 1.7); cold.position.set(-3, 5, 3.4); cold.castShadow = true; cold.shadow.mapSize.set(easy ? 512 : 1024, easy ? 512 : 1024); Object.assign(cold.shadow.camera, { left: -2.4, right: 2.4, top: 3.6, bottom: -1, near: .5, far: 14 }); cold.shadow.normalBias = .03; cold.shadow.radius = 4;
  const dawn = new T.DirectionalLight('#ff9a52', 0); dawn.position.set(2.6, 1.5, -5); const rim = new T.DirectionalLight('#6f94ff', 1.2); rim.position.set(-2.5, 2.6, -4); const hemi = new T.HemisphereLight('#6c86d0', '#1a1630', .5), fire = new T.PointLight('#ffb552', 0, 4.4, 1.5); scene.add(cold, dawn, rim, hemi, fire);

  // ---- who's here ----
  const g = new T.Group(); g.add(mini.root); g.position.set(0, 0, .82); mini.root.rotation.y = -.16; scene.add(g);
  const ty = makeTyrone({ metal, aniso: 4 }); ty.root.position.set(-.5, 0, -.62); const face = new T.Group(); face.add(ty.root); scene.add(face); ty.root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); mini.root.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  const jar = makeJar(!tyrones); scene.add(jar.g);
  const cork = bench.put(new T.CylinderGeometry(.092, .078, .11, 24), bench.flat('#b07a45', .95), .47, .078, 1.16, [PI / 2 - .05, 0, 1.1]); cork.castShadow = true; scene.add(cork);

  // ---- dust ----
  const N = easy ? 700 : 1400, pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), vel = new Float32Array(N * 3), born = new Float32Array(N).fill(-9), long = new Float32Array(N).fill(1), kind = new Uint8Array(N), pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('d', new T.BufferAttribute(dat, 2));
  const px = { value: 400 }, grains = new T.Points(pg, new T.ShaderMaterial({ uniforms: { px }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'attribute vec2 d;uniform float px;varying float k;void main(){k=d.x;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.,d.y*px*projectionMatrix[1][1]/-v.z);}', fragmentShader: 'varying float k;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.||k<=0.)discard;float f=pow(1.-r,2.4)*.7+pow(1.-r,9.)*1.3;gl_FragColor=vec4(mix(vec3(1.,.62,.2),vec3(1.,.96,.82),pow(1.-r,2.2)),f*k);}' })); grains.frustumCulled = false; grains.renderOrder = 8; scene.add(grains);
  let at = 0; const emit = (p, v, l, size, k) => { const i = at = (at + 1) % N; pos.set([p.x, p.y, p.z], i * 3); vel.set(v, i * 3); born[i] = t; long[i] = l; dat[i * 2 + 1] = size; kind[i] = k; };
  // A little always hanging in the air.
  const M = 70, air = new Float32Array(M * 3), ag = new T.BufferGeometry(); for (let i = 0; i < M * 3; i++) air[i] = Math.random(); ag.setAttribute('position', new T.BufferAttribute(air, 3)); const drift = new T.Points(ag, new T.ShaderMaterial({ uniforms: { t: MT.t, px, w: W }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'uniform float t,px;varying float k;void main(){vec3 a=position;vec3 p=vec3((a.x-.5)*5.+sin(t*.3+a.y*20.)*.2,fract(a.y-t*(.012+.02*a.z))*3.6,(a.z-.5)*4.);k=.35+.65*pow(.5+.5*sin(t*(1.+a.x*2.)+a.z*40.),2.);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(.012+.014*a.x)*px*projectionMatrix[1][1]/-v.z;}', fragmentShader: 'uniform float w;varying float k;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(mix(vec3(.6,.75,1.),vec3(1.,.78,.44),w),pow(1.-r,2.)*k*.6);}' })); drift.frustumCulled = false; scene.add(drift);

  // ---- his arm ----
  const A = ty.arms.L, was = { up: new T.Quaternion(), lo: new T.Quaternion(), hand: new T.Quaternion() }, q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), qb = new T.Quaternion();
  /** Shoulder to elbow to wrist, so the wrist ends up where it's wanted. */
  function reach(wrist, turn, k) {
    was.up.copy(A.up.quaternion); was.lo.copy(A.lo.quaternion); was.hand.copy(A.hand.quaternion);
    ty.body.updateWorldMatrix(true, false); const sh = V(.9, 1.27, -.02), d = ty.body.worldToLocal(wrist.clone()).sub(sh), L = clamp(d.length(), .2, 1.02), dir = d.normalize(), a = .53, b = .5, ca = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), pole = V(1, -.55, -.5), out = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const el = dir.clone().multiplyScalar(a * ca).addScaledVector(out, a * Math.sqrt(1 - ca * ca)), fore = dir.clone().multiplyScalar(L).sub(el).normalize();
    q1.setFromUnitVectors(DOWN, el.clone().normalize()); q2.setFromUnitVectors(DOWN, fore.applyQuaternion(q1.clone().invert())); ty.body.getWorldQuaternion(qb); q3.copy(qb).multiply(q1).multiply(q2).invert().multiply(turn);
    A.up.quaternion.copy(was.up).slerp(q1, k); A.lo.quaternion.copy(was.lo).slerp(q2, k); A.hand.quaternion.copy(was.hand).slerp(q3, k);
  }

  let dead = false, raf = 0, t = 0, last = 0, tilt = 0, on = false, level = 0, from = 0, full = 1, sway = 0, swayTo = 0, woke = false, up = 0, flick = 0, cheer = 0, stream = 0, seen = 0, blink = 0, debt = 0, feel = 'x', beat = 0, near = 0, hum = 0;
  let rest = 0; const now1 = V(0, 0, 0), home = V(-.12, 1.52, .82), tip = V(-.12, 1.52, .82), mouth = V(0, 0, 0), hold = V(0, 0, 0), dirH = V(-.16, -.2, 1).normalize(), qh = new T.Quaternion(), roll = new T.Quaternion(), Z = V(0, 0, 1);
  const base = new T.Quaternion().setFromUnitVectors(DOWN, dirH);
  const mood = (f) => { if (f !== feel) { feel = f; mini.face(f); } };
  mini.dust(0, true);
  function pose(dt) {
    const w = clamp(level, 0, 1);
    // Out cold until some of it's gone in. A flicker, a heartbeat, and then there he is.
    if (!woke && w > .002 && from <= 0) { flick += dt * (on ? 1 : .4); if (flick < .55) mood(Math.sin(flick * 60) > .3 ? 'pulse' : 'off'); else if (flick < 1.7 || w < .2) mood('pulse'); else { woke = true; mood('wide'); up = 1; hum = 1.1; cheer = 0; stagey('wake'); } }
    else if (w <= .002) mood('off');
    else if (woke) { hum = Math.max(0, hum - dt); if (!hum && cheer <= 0) mood(w > .97 ? 'happy' : null); }
    const live = woke ? 1 : 0; near += (live - near) * (1 - Math.exp(-dt * 5));
    const p = mini.pose; p.lean = mix(.2, Math.sin(t * 1.9) * .03 * (on ? 2 : 1), near); p.nod = mix(.16, on ? -.2 : -.12, near); p.squash = mix(-.05, on ? Math.sin(t * 13) * .02 : 0, near); p.turn = mix(-.1, Math.sin(t * .7) * .12, near); g.position.y = 0; mini.wheel.position.y = .11;
    mini.root.rotation.y = mix(-.3, -.14 + Math.sin(t * .5) * .08, near); mini.dust(clamp(w * 1.05 + stream * .12, 0, 1), true);
  }
  const heard = new Set(), stagey = (k) => heard.forEach(f => f(k));
  function frame(now) {
    raf = requestAnimationFrame(frame); if (document.hidden) { last = now; return; } step(Math.min(.05, (now - (last || now)) / 1000)); last = now;
  }
  function step(dt, draw = true) {
    const s = fit(Math.min(easy ? 1.4 : 2, devicePixelRatio || 1)); if (!s) return; if (s.fresh) { aim(s.w, s.h); px.value = canvas.height / 2; bench.PX.value = canvas.height / 2; }
    t += dt; MT.t.value = t; seen = Math.min(1, seen + dt * 1.6); S.seen.value = ease(seen);
    const want = on && level < full - .0005 ? 1 : 0; tilt += (want - tilt) * (1 - Math.exp(-dt * (want ? 4.6 : 5.5))); sway += (swayTo - sway) * (1 - Math.exp(-dt * 6));
    ty.state.lookX = .5; ty.state.lookY = -.7; ty.update(calm ? 0 : dt, 0, calm); ty.body.rotation.x += .16; ty.head.rotation.x += .3; ty.head.rotation.z = -.07; pose(dt); mini.step(calm ? 2 : t); scene.updateMatrixWorld(true);
    mini.tip.getWorldPosition(now1); if (!mini.busy && rest <= 0) tip.copy(now1); else { rest = mini.busy ? .4 : rest - dt; tip.lerp(home, 1 - Math.exp(-dt * 6)); } if (!mini.busy && on) home.copy(tip);
    // He holds it over the antenna, and the wrist does the pouring.
    const a = -tilt * (1.86 + .3 * (1 - jarFull())), lipX = Math.sin(-a) * -.2, lipY = Math.cos(a) * .2; hold.set(tip.x - Math.sin(-a) * .2 * 1 + sway * .16 + mix(.26, .02, tilt), tip.y + mix(.62, .5, tilt) - Math.min(0, lipY) * .4 + (calm ? 0 : Math.sin(t * 1.3) * .012), tip.z + .02);
    roll.setFromAxisAngle(Z, a); jar.g.position.copy(hold); jar.g.quaternion.copy(roll); if (on && !calm) { jar.g.position.x += Math.sin(t * 31) * .004 * tilt; } jar.g.updateMatrixWorld(true);
    qh.copy(roll).multiply(base); reach(hold.clone().addScaledVector(V(dirH.x, dirH.y, dirH.z).applyQuaternion(roll), -.4), qh, 1);
    jar.set(jarFull()); jar.mouth(mouth);
    stream += ((tilt > .72 && want ? 1 : 0) - stream) * (1 - Math.exp(-dt * 12));
    if (stream > .1) { debt += dt * (easy ? 320 : 620) * stream; while (debt > 1) { debt--; const r = .028; const v0 = rnd(.2, .4), h = Math.max(.05, mouth.y - tip.y), s1 = (-v0 + Math.sqrt(v0 * v0 + 9.2 * h)) / 4.6, e = .02; emit(V(mouth.x + rnd(-r, r), mouth.y + rnd(-.03, .01), mouth.z + rnd(-r, r)), [(tip.x - mouth.x + rnd(-e, e)) / s1, -v0, (tip.z - mouth.z + rnd(-e, e)) / s1], 1.6, Math.random() < .12 ? rnd(.04, .06) : rnd(.012, .034), 0); } }
    fly(dt); warm(dt); if (cheer > 0) cheer = Math.max(0, cheer - dt);
    if (draw) gl.render(scene, cam);
  }
  /** What's left in it. It doesn't go down to nothing: there's always some in Tyrone's jar. */
  const jarFull = () => clamp(.94 - (level - from) / Math.max(.2, full - from) * .62, .12, 1);
  function fly(dt) {
    for (let i = 0; i < N; i++) {
      const u = (t - born[i]) / long[i]; if (u >= 1 || u < 0) { dat[i * 2] = 0; continue; } const j = i * 3;
      if (kind[i] !== 2) { vel[j + 1] -= dt * (kind[i] ? 2.2 : 4.6); if (kind[i] === 1) { vel[j] *= 1 - dt * 1.4; vel[j + 2] *= 1 - dt * 1.4; } pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; }
      // Lands on the tip: some of it goes in, and the rest goes everywhere.
      if (kind[i] === 0 && pos[j + 1] < tip.y + .06 && Math.hypot(pos[j] - tip.x, pos[j + 2] - tip.z) < .13) { if (Math.random() < .5) { born[i] = -9; continue; } kind[i] = 1; born[i] = t; long[i] = rnd(.7, 1.5); const a = rnd(0, 6.3), v = rnd(.12, .62); vel[j] = Math.cos(a) * v; vel[j + 1] = rnd(.1, .75); vel[j + 2] = Math.sin(a) * v; dat[i * 2 + 1] *= .8; }
      if (pos[j + 1] < .015) { pos[j + 1] = .015; if (kind[i] !== 2) { kind[i] = 2; born[i] = t - long[i] * .2; long[i] = rnd(1.4, 2.6); } }
      dat[i * 2] = (kind[i] === 0 ? 1 : Math.pow(1 - u, .8)) * (kind[i] ? .6 + .4 * Math.sin(t * 22 + i) : 1);
    }
    pg.attributes.position.needsUpdate = pg.attributes.d.needsUpdate = true;
  }
  let W1 = 0;
  function warm(dt) {
    const w = clamp(level, 0, 1); W1 += (w - W1) * (1 - Math.exp(-dt * 1.8)); const m = ease(clamp((W1 - .1) / .9, 0, 1)); W.value = m; dawn.intensity = 5.2 * m; cold.intensity = mix(1.7, 1.15, m); cold.color.set('#a9c4ff').lerp(col('#ffe2c0'), m * .75); rim.intensity = 1.2 * (1 - m * .6); hemi.intensity = mix(.5, .95, m); hemi.color.set('#6c86d0').lerp(col('#ffb48c'), m * .6); scene.environmentIntensity = mix(.3, .62, m); earth.color.set('#8f97b4').lerp(col('#d8b4a4'), m * .7);
    fire.position.set(now1.x, now1.y + .05, now1.z + .3); fire.intensity = .15 + 2.6 * W1 + stream * 2.4 + (calm ? 0 : Math.sin(t * 9) * .12 * stream); }
  function aim(w, h) { cam.aspect = w / h; const tall = clamp((1.1 - cam.aspect) / .6, 0, 1), z = mix(4.9, 6.9, tall); cam.fov = mix(33, 31, tall); cam.position.set(mix(.5, .34, tall), mix(1.25, 1.18, tall), z); cam.lookAt(mix(.1, -.06, tall), mix(1.02, 1.08, tall), 0); cam.updateProjectionMatrix(); S.asp.value = cam.aspect; }
  raf = requestAnimationFrame(frame);
  return {
    /** One picture, right now. For the tests. */ snap() { cancelAnimationFrame(raf); step(.001); return canvas.toDataURL('image/jpeg', .92); },
    /** Where he's starting from and the most this can get him to, 0 to 1. */
    start(a, b) { from = level = a; full = b; woke = a > 0; W1 = a; if (woke) { feel = 'x'; mood(a < .25 ? 'sleepy' : null); near = 1; } },
    pour(v) { on = v; }, /** How full he looks. */ level(v) { level = v; }, sway(v) { swayTo = clamp(v, -1, 1); }, get flowing() { return tilt > .72 && on; },
    /** Full, or as good as it's getting. */
    done() { cheer = 2.2; mood('happy'); if (!calm) { mini.act('flip'); setTimeout(() => !dead && ty.act('nod'), 500); } for (let i = 0; i < 90; i++) { const a = rnd(0, 6.3), v = rnd(.3, 1.5); emit(now1, [Math.cos(a) * v, rnd(.4, 2), Math.sin(a) * v], rnd(.9, 1.8), rnd(.014, .04), 1); } },
    act: (k) => mini.act(k), face: (f) => { cheer = 1.4; mood(f); }, on(f) { heard.add(f); return () => heard.delete(f); }, /** For the tests. */ skip(sec) { for (let i = 0; i < sec * 30; i++) step(1 / 30, false); },
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); mini.dispose(); scene.traverse(o => { if (!o.geometry?.userData.keep) o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } }); env.dispose(); metal.dispose(); ground.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
