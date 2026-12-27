// @ts-nocheck
// Moon Run: your own mini on an endless bit of moon. Three lanes, rocks to dodge, logs to jump, stars to grab.
import * as T from '../vendor/three.module.min.js';
import { light, makeMini, U } from './mini.js';
import { makeDot } from './fx.js';

const LANE = 1.15, FAR = 120, TOP = 26, START = 9;
export async function makeRun(canvas, look, { calm = false, onScore, onStar, onEnd }) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .1, 400), fog = new T.Color('#141a44'); scene.fog = new T.Fog(fog, 26, FAR); scene.background = fog; light(gl, scene, .9);
  const mini = await makeMini({ ...look, aura: 'none' }), rider = new T.Group(); rider.add(mini.root); mini.root.rotation.y = Math.PI; scene.add(rider);
  // sky
  const dome = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.10,.13,.34),vec3(.02,.02,.09),smoothstep(0.,.55,n.y));c=mix(c,vec3(.42,.20,.45),smoothstep(.16,.0,n.y)*.55);vec2 u=vec2(atan(n.x,n.z)*26.,n.y*60.);vec2 i=floor(u);float s=step(.93,h(i))*smoothstep(.32,.0,length(fract(u)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.5));c+=s*(.4+h(i+2.));gl_FragColor=vec4(c,1.);}' })); scene.add(dome);
  const load = (f) => new T.TextureLoader().loadAsync(f).then(t => { t.colorSpace = T.SRGBColorSpace; return t; });
  const [ground, day] = await Promise.all([load('/world/moon-a2.jpg'), load('/world/earth-day.jpg')]);
  const earth = new T.Mesh(new T.SphereGeometry(20, 40, 28), new T.MeshStandardMaterial({ map: day, roughness: .8, fog: false, emissive: '#3a78ff', emissiveIntensity: .12 })); earth.position.set(-34, 60, -190); scene.add(earth);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: makeDot(), color: '#6ab4ff', transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, fog: false })); halo.scale.setScalar(80); halo.position.copy(earth.position); scene.add(halo);
  // ground: one strip that slides under him, bent down at the far end so the moon feels small
  ground.wrapS = ground.wrapT = T.MirroredRepeatWrapping; ground.repeat.set(1.4, 3); ground.anisotropy = 4;
  const bend = (m) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmvPosition=modelViewMatrix*instanceMatrix*vec4(transformed,1.);\n#endif\nfloat bz=max(0.,-mvPosition.z-8.);mvPosition.y-=bz*bz*.0016;gl_Position=projectionMatrix*mvPosition;'); }; m.customProgramCacheKey = () => 'bend'; return m; };
  const floor = new T.Mesh(new T.PlaneGeometry(70, FAR + 30, 40, 60).rotateX(-Math.PI / 2), bend(new T.MeshStandardMaterial({ map: ground, color: '#c9c4d8', roughness: .95 }))); floor.position.z = -FAR / 2 + 12;
  { const p = floor.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = Math.abs(p.getX(i)); p.setY(i, x < 3 ? 0 : (x - 3) * (x - 3) * .018 + Math.sin(p.getX(i) * 1.7 + p.getZ(i) * .5) * .3 * Math.min(1, (x - 3) / 3)); } floor.geometry.computeVertexNormals(); } scene.add(floor);
  const marks = new T.InstancedMesh(new T.PlaneGeometry(.07, 1.3).rotateX(-Math.PI / 2), bend(new T.MeshBasicMaterial({ color: '#7fdcff' })), 60); scene.add(marks); const M = new T.Matrix4();
  // things on the trail
  const rockG = new T.IcosahedronGeometry(.46, 2), rp = rockG.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 1 + .16 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 - y * 4); rp.setXYZ(i, x * k * 1.05, y * k, z * k); } rockG.computeVertexNormals();
  const s5 = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? .12 : .26; s5[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } s5.closePath(); const starG = new T.ExtrudeGeometry(s5, { depth: .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }); starG.center();
  const kinds = { rock: [rockG, bend(new T.MeshStandardMaterial({ color: '#8d86a8', roughness: .85, flatShading: true }))], log: [new T.CylinderGeometry(.2, .2, LANE * 3.1, 18).rotateZ(Math.PI / 2), bend(new T.MeshStandardMaterial({ color: '#a86434', roughness: .7 }))], star: [starG, bend(new T.MeshStandardMaterial({ color: '#ffc93a', emissive: '#ff9a1a', emissiveIntensity: .7, metalness: .3, roughness: .3 }))] };
  const things = []; const spawn = (kind, lane, z) => { let o = things.find(t => t.kind === kind && !t.on); if (!o) { const m = new T.Mesh(...kinds[kind]); o = { kind, m, on: false }; things.push(o); scene.add(m); } o.on = true; o.lane = lane; o.m.visible = true; o.m.position.set(kind === 'log' ? 0 : lane * LANE, kind === 'star' ? .55 : kind === 'log' ? .26 : .32, z); o.m.rotation.set(0, kind === 'rock' ? Math.random() * 6 : 0, 0); o.m.scale.setScalar(kind === 'rock' ? 1 + Math.random() * .25 : 1); };
  const dust = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: makeDot(), color: '#d8d0ea', size: .5, transparent: true, opacity: .5, depthWrite: false })), DN = 40, dp = new Float32Array(DN * 3).fill(-99), dv = Array.from({ length: DN }, () => [0, 0, 0, 0]); dust.geometry.setAttribute('position', new T.BufferAttribute(dp, 3)); dust.frustumCulled = false; scene.add(dust); let di = 0;
  let state = 'ready', dist = 0, bonus = 0, v = 0, lane = 0, x = 0, y = 0, vy = 0, next = 0, t = 0, last = 0, raf = 0, dead = false, crash = 0, down = false, shown = -1;
  const row = (z) => { const hard = Math.min(1, dist / 900), r = Math.random(); if (r < .22 + hard * .12) { spawn('log', 0, z); if (Math.random() < .6) for (let i = 0; i < 3; i++) spawn('star', Math.floor(Math.random() * 3) - 1, z - 5 - i * 1.6); }
    else { const free = Math.floor(Math.random() * 3) - 1; for (const l of [-1, 0, 1]) if (l !== free && (Math.random() < .45 + hard * .5 || l === free + 1)) spawn('rock', l, z + (Math.random() - .5)); if (Math.random() < .7) for (let i = 0; i < 4; i++) spawn('star', free, z + 3 - i * 1.7); } };
  const jump = () => { if (state === 'run' && y < .02) { vy = 6.4; down = false; } }, move = (d) => { if (state === 'run') lane = Math.max(-1, Math.min(1, lane + d)); }, duck = () => { if (state === 'run' && y > .1) down = true; };
  const puff = (n, px, pz, up) => { for (let i = 0; i < n; i++) { di = (di + 1) % DN; dp.set([px + (Math.random() - .5) * .3, .1, pz], di * 3); dv[di] = [(Math.random() - .5) * 2, Math.random() * up, 2 + Math.random() * 3, .7]; } };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(1.6, devicePixelRatio || 1); if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { gl.setPixelRatio(d); gl.setSize(w, h, false); } cam.aspect = w / h; cam.fov = w < h ? 64 : 50; cam.updateProjectionMatrix(); };
  const frame = (now) => {
    raf = requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const dt = Math.min(.04, (now - (last || now)) / 1000); last = now; t += dt; U.t.value = t; size();
    if (state === 'run') { v = Math.min(TOP, START + dist * .0125); dist += v * dt; next -= v * dt; if (next <= 0) { row(-FAR + 10); next = Math.max(10, 9 + v * .52); } } else if (state === 'over') { crash += dt; v *= Math.exp(-dt * 5); } else v = 2.2;
    const step = v * dt; ground.offset.y += step / (FAR + 30) * 3; if (ground.offset.y > 2) ground.offset.y -= 2;
    vy -= (down ? 44 : 17) * dt; y = Math.max(0, y + vy * dt); if (!y && vy < -1) { puff(6, x, .2, 1.4); down = false; } if (!y) vy = 0;
    const was = x; x += (lane * LANE - x) * (1 - Math.exp(-dt * 13)); const lean = (x - was) / Math.max(dt, .001) * -.07;
    for (const o of things) { if (!o.on) continue; o.m.position.z += step; if (o.kind === 'star') o.m.rotation.y = t * 3; if (o.kind === 'log') o.m.rotation.x = -t; const z = o.m.position.z; if (z > 6) { o.on = false; o.m.visible = false; continue; }
      if (state !== 'run' || Math.abs(z) > .62) continue; const near = Math.abs(o.m.position.x - x);
      if (o.kind === 'star') { if (near < .6 && Math.abs(y + .5 - .55) < .8) { o.on = false; o.m.visible = false; bonus += 3; onStar?.(); } }
      else if (Math.abs(z) < (o.kind === 'log' ? .34 : .5) && (o.kind === 'log' ? y < .34 : near < .62 && y < .62)) { state = 'over'; vy = 4; v = -5; puff(20, x, 0, 3); mini.act('spin'); setTimeout(() => !dead && onEnd(Math.floor(dist + bonus)), calm ? 200 : 900); } }
    if (state === 'run' && Math.random() < dt * v * .7 && !y) puff(1, x, .3, .8);
    for (let i = 0; i < DN; i++) { const d = dv[i]; if (d[3] <= 0) { dp[i * 3 + 1] = -99; continue; } d[3] -= dt; dp[i * 3] += d[0] * dt; dp[i * 3 + 1] += d[1] * dt; dp[i * 3 + 2] += (d[2] + v * .4) * dt; } dust.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < 60; i++) { const z = 6 - ((i >> 1) * 4 - (dist + (state === 'ready' ? t * 2.2 : 0)) % 4); M.setPosition(i % 2 ? LANE / 2 : -LANE / 2, .015, z); marks.setMatrixAt(i, M); } marks.instanceMatrix.needsUpdate = true;
    rider.position.set(x, y, 0); rider.rotation.z = lean; mini.roll = -v / .145; mini.step(t); if (state === 'over') rider.rotation.x = Math.min(1.2, crash * 3) * -.6;
    cam.position.set(x * .55, 2.05 + y * .25, 4.3); cam.lookAt(x * .72, .95 + y * .2, -5); earth.rotation.y = t * .03; dome.position.copy(cam.position); gl.render(scene, cam);
    const s = Math.floor(dist + bonus); if (state === 'run' && s !== shown) { shown = s; onScore(s); }
  };
  const off = new AbortController(), sig = { signal: off.signal }; let p = null;
  canvas.addEventListener('pointerdown', e => { p = [e.clientX, e.clientY]; e.preventDefault(); }, sig);
  canvas.addEventListener('pointermove', e => { if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; if (Math.abs(dx) > Math.abs(dy)) move(Math.sign(dx)); else if (dy < 0) jump(); else duck(); p = null; }, sig);
  addEventListener('pointerup', () => { if (p) jump(); p = null; }, sig); addEventListener('pointercancel', () => { p = null; }, sig);
  addEventListener('keydown', e => { const f = { ArrowLeft: () => move(-1), a: () => move(-1), ArrowRight: () => move(1), d: () => move(1), ArrowUp: jump, w: jump, ' ': jump, ArrowDown: duck, s: duck }[e.key]; if (f && state === 'run') { e.preventDefault(); if (!e.repeat) f(); } }, sig);
  raf = requestAnimationFrame(frame);
  return {
    start() { things.forEach(o => { o.on = false; o.m.visible = false; }); dist = bonus = crash = 0; lane = x = y = vy = 0; next = 0; shown = -1; rider.rotation.set(0, 0, 0); state = 'run'; for (let z = -34; z > -FAR; z -= 15) row(z); next = 14; },
    get state() { return state; }, peek: () => ({ lane, y, things: things.filter(o => o.on).map(o => [o.kind, o.lane, o.m.position.z]) }), jump, move,
    dispose() { dead = true; cancelAnimationFrame(raf); off.abort(); mini.dispose(); scene.environment?.dispose(); scene.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); ground.dispose(); day.dispose(); gl.dispose(); gl.forceContextLoss(); },
  };
}
