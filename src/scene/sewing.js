// @ts-nocheck
// The sewing box. What his hats, antennas and the things on his back are cut from: cloth, leather, knitting, fur, feathers,
// carved wood and brass. `kit(H)` takes the same tools the rest of him is built with and hands back all of these.
const seen = new Map();
export const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;

/** Pictures of a surface. Each is only ever drawn once, whoever's wearing it. */
const GRAIN = {
  leather(x, n, R) { x.fillStyle = '#909090'; x.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { const a = R() * n, b = R() * n, r = 2 + R() * 5; x.fillStyle = `rgba(${R() < .5 ? '40,40,40' : '225,225,225'},.16)`; for (const dx of [0, n, -n]) for (const dy of [0, n, -n]) { x.beginPath(); x.ellipse(a + dx, b + dy, r, r * .7, R() * 3, 0, 7); x.fill(); } } },
  felt(x, n, R) { x.fillStyle = '#808080'; x.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { const a = R() * 6.3, l = 3 + R() * 7, p = R() * n, q = R() * n; x.strokeStyle = `rgba(${R() < .5 ? '20,20,20' : '240,240,240'},.14)`; x.beginPath(); x.moveTo(p, q); x.lineTo(p + Math.cos(a) * l, q + Math.sin(a) * l); x.stroke(); } },
  weave(x, n) { x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, n, n); const s = 8; for (let i = 0; i < n / s; i++) for (let j = 0; j < n / s; j++) { const g = x.createLinearGradient(i * s, j * s, (i + ((i + j) % 2 ? 0 : 1)) * s, (j + ((i + j) % 2 ? 1 : 0)) * s); g.addColorStop(0, '#666'); g.addColorStop(.5, (i + j) % 2 ? '#e8e8e8' : '#c4c4c4'); g.addColorStop(1, '#666'); x.fillStyle = g; x.fillRect(i * s + .5, j * s + .5, s - 1, s - 1); } },
  wood(x, n, R) { x.fillStyle = '#909090'; x.fillRect(0, 0, n, n); for (let i = 0; i < 190; i++) { x.strokeStyle = `rgba(${R() < .6 ? '30,30,30' : '235,235,235'},${.12 + R() * .3})`; x.lineWidth = .5 + R() * 1.7; const y = R() * n, k = (R() - .5) * 12; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(n * .3, y + k, n * .7, y - k, n, y); x.stroke(); } for (let i = 0; i < 3; i++) { const a = R() * n, b = R() * n; for (let r = 11; r > 1; r -= 2) { x.strokeStyle = 'rgba(20,20,20,.45)'; x.beginPath(); x.ellipse(a, b, r * 2, r, 0, 0, 7); x.stroke(); } } },
};
export function kit(H) {
  const { T, PI, put } = H, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
  /** A drawing on canvas, as a picture to wrap something in. With a `key` it's kept and shared; without, it goes when he does. */
  const drawn = (w, h, draw, { key, rx = 1, ry = 1, grey } = {}) => {
    const id = key && `${key}|${rx}|${ry}`; if (id && seen.has(id)) return seen.get(id);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const m = new T.CanvasTexture(cv); if (!grey) m.colorSpace = T.SRGBColorSpace; m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(rx, ry); m.anisotropy = 8; if (id) { m.userData.keep = true; seen.set(id, m); } return m;
  };
  const grain = (k, rx = 1, ry = rx) => drawn(256, 256, (x, n) => GRAIN[k](x, n, dice(7)), { key: `grain:${k}`, rx, ry, grey: true });
  const std = (color, more) => new T.MeshStandardMaterial({ color: H.col(color), roughness: .7, ...more });
  const phys = (color, more) => new T.MeshPhysicalMaterial({ color: H.col(color), roughness: .3, ...more });
  const K = {
    ...H, V, UP, dice, clamp, mix, ease, TAU, drawn, grain, std, phys,
    leather: (c, rx = 3, ry = rx, more) => phys(c, { roughness: .52, clearcoat: .25, clearcoatRoughness: .5, bumpMap: grain('leather', rx, ry), bumpScale: .9, ...more }),
    felt: (c, rx = 4, ry = 2, more) => phys(c, { roughness: .95, sheen: .6, sheenRoughness: .5, sheenColor: H.col(c).lerp(H.col('#ffffff'), .35), bumpMap: grain('felt', rx, ry), bumpScale: .7, ...more }),
    velvet: (c, more) => phys(c, { roughness: .85, sheen: 1, sheenRoughness: .28, sheenColor: H.col(c).lerp(H.col('#ffffff'), .5), ...more }),
    canvas: (c, rx = 6, ry = rx, more) => std(c, { roughness: .92, bumpMap: grain('weave', rx, ry), bumpScale: .8, ...more }),
    metal: (c = '#d9a34a', rough = .22, more) => phys(c, { roughness: rough, metalness: 1, clearcoat: .4, clearcoatRoughness: .1, ...more }),
    gloss: (c, more) => phys(c, { roughness: .16, clearcoat: 1, clearcoatRoughness: .04, ...more }),
    gem: (c, k = .5) => phys(H.col(c).clone().multiplyScalar(.6), { roughness: .03, clearcoat: 1, clearcoatRoughness: .01, flatShading: true, emissive: H.col(c), emissiveIntensity: k }),
    wood: (a = '#b0743c', b = '#6e3c18', rx = 1, ry = 1, more) => std('#ffffff', { roughness: .55, map: drawn(256, 256, (x, n) => { x.fillStyle = a; x.fillRect(0, 0, n, n); const R = dice(9); for (let i = 0; i < 170; i++) { x.strokeStyle = R() < .62 ? b : '#e8b878'; x.globalAlpha = .1 + R() * .3; x.lineWidth = .5 + R() * 2; const y = R() * n, k = (R() - .5) * 14; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(n * .3, y + k, n * .7, y - k, n, y); x.stroke(); } x.globalAlpha = 1; }, { key: `wood:${a}${b}`, rx, ry }), bumpMap: grain('wood', rx, ry), bumpScale: .5, ...more }),
    /** Light, drawn so a picture that's clear behind him stays clear. */
    lit: (vertexShader, frag, uniforms = {}, more = {}) => new T.ShaderMaterial({ uniforms: { t: H.U.t, px: H.PX, ...uniforms }, vertexShader, fragmentShader: frag.replace(/\}\s*$/, 'vec3 on=max(vec3(0.),gl_FragColor.rgb*gl_FragColor.a);gl_FragColor=vec4(on,min(1.,max(on.r,max(on.g,on.b))));}'), transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, ...more }),
    /** Turned on a lathe, about y. `soft` rounds it off. Points run up the outside. */
    turn: (pts, seg = 64, soft = 0, from = 0, far = TAU) => { let p = pts.map(([r, y]) => new T.Vector2(r, y)); if (soft) p = new T.SplineCurve(p).getPoints(soft); return new T.LatheGeometry(p, seg, from, far); },
    /** Moves every point of something. `f(v, i)` changes the vector it's given. */
    bend: (g, f) => { const P = g.attributes.position, v = V(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); f(v, i); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; },
    /** A sheet of cloth, metal or petal from a rule: `f(u, v)` with both 0 to 1. `loop` joins the ends of u without a seam. */
    sheet: (nu, nv, f, loop) => { const g = new T.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position; for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) { const p = f(k / nu, 1 - j / nv); P.setXYZ(i, p[0], p[1], p[2]); } g.computeVertexNormals(); if (loop) { const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, n = V().fromBufferAttribute(N, a).add(V().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z); } } return g; },
    /** Something that follows a line and changes thickness on the way: horns, stems, hats that flop over. `r(v, a)` is how thick. */
    loft: (at, r, nv = 24, na = 14) => { const c = at.getPoint ? at : new T.CatmullRomCurve3(at.map(p => V(...p))), F = [], q = c.getPoint(0).clone(); let N = null; for (let j = 0; j <= nv; j++) { const v = j / nv, p = c.getPoint(v), d = c.getTangent(v); if (!N) N = Math.abs(d.z) < .9 ? V(0, 0, 1) : V(1, 0, 0); N = N.clone().addScaledVector(d, -N.dot(d)).normalize(); F.push([p, N, V().crossVectors(d, N)]); } void q; const w = V(); return K.sheet(na, nv, (u, v) => { const [p, n, b] = F[Math.round(v * nv)], a = -u * TAU, k = typeof r === 'function' ? r(v, a) : r; w.copy(p).addScaledVector(n, Math.cos(a) * k).addScaledVector(b, Math.sin(a) * k); return [w.x, w.y, w.z]; }, true); },
    /** The same thing many times. `each(o, i, R)` places one, and can hand back a colour. */
    many: (g, m, n, each, seed = 5) => { const q = new T.InstancedMesh(g, m, n), o = new T.Object3D(), c = new T.Color(), R = dice(seed); for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); const k = each(o, i, R); o.updateMatrix(); q.setMatrixAt(i, o.matrix); if (k) q.setColorAt(i, c.set(k)); } q.frustumCulled = false; return q; },
    /** Points something that stands up (+y) along `d`. */
    aim: (o, d) => { o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); return o; },
    /** Fur. `at(i, R)` gives where a hair grows from, which way, how long, and its colour. */
    fur: (n, at, { r = .0036, seed = 11, rough = .95 } = {}) => { const g = new T.ConeGeometry(r, 1, 4, 1, true).translate(0, .5, 0), N = g.attributes.normal; /* Lit as if it were the skin underneath, or it looks like cut grass. */ for (let i = 0; i < N.count; i++) { const v = V(N.getX(i) * .32, 1, N.getZ(i) * .32).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return K.many(g, std('#ffffff', { roughness: rough }), n, (o, i, R) => { const [p, d, l, c] = at(i, R); o.position.copy(p); K.aim(o, d); o.rotateY(R() * 3); o.scale.set(1, l, 1); return c; }, seed); },
    /** A flat round badge with a picture on it, facing z. */
    badge: (r, map, rim, more) => { const o = new T.Group(); o.add(put(new T.CylinderGeometry(r, r * 1.02, .006, 48).rotateX(PI / 2), rim), put(new T.CircleGeometry(r, 48), std('#ffffff', { map, bumpMap: map, bumpScale: .6, roughness: .85, ...more }), 0, 0, .0032)); return o; },
    /** A ball of it. */
    pom: (r, n, cs, more) => K.fur(n, (i, R) => { const y = 1 - (i + .5) / n * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), j = V(R() - .5, R() - .5, R() - .5).multiplyScalar(.5).add(d); return [d.clone().multiplyScalar(r * .45), j, r * (.52 + R() * .2), cs[Math.floor(R() * cs.length)]]; }, { r: r * .085, ...more }),
    /** A row of stitches along a path. `at(k)` is a point, `out(k)` which way is off the surface. */
    sewn: (n, at, m = std('#f4e2c0', { roughness: .8 }), { l = .008, r = .0013 } = {}) => K.many(new T.CapsuleGeometry(r, l, 2, 5), m, n, (o, i) => { const a = at((i + .3) / n), b = at((i + .7) / n); o.position.copy(a).lerp(b, .5); K.aim(o, b.clone().sub(a)); }),
    /** One feather, lying along +x from its root, face to +z. `c` is one colour or a run of them from root to tip. */
    vane: (L, W, { c, metal, curl = .1, bow = .12, seg = 14, split = 5, m, stem } = {}) => {
      const cs = [c].flat(), map = drawn(256, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); cs.forEach((q, i) => g.addColorStop(cs.length > 1 ? i / (cs.length - 1) : 0, q)); if (cs.length < 2) g.addColorStop(1, cs[0]); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { const a = i / 150 * w; for (const s of [-1, 1]) { x.strokeStyle = i % 2 ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.2)'; x.lineWidth = 1; x.beginPath(); x.moveTo(a, h / 2); x.lineTo(a + 20, h / 2 + s * h / 2); x.stroke(); } } x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, h / 2 - 1.5, w, 3); }, { key: `feather:${cs.join()}` });
      const mat = m ?? (metal ? K.metal('#ffffff', .24, { map, bumpMap: map, bumpScale: 1.2, side: T.DoubleSide, emissive: H.col(cs[0]), emissiveIntensity: .22 }) : std('#ffffff', { map, roughness: .6, side: T.DoubleSide }));
      const g = K.sheet(seg, 8, (u, v) => { const s = v * 2 - 1, w = W * Math.min(1, (u / .16) ** .6) * Math.sqrt(Math.max(0, 1 - ((u - .3) / .7) ** (u > .3 ? 2.6 : 2) * (u > .3 ? 1 : .25))), nick = split && u > .3 ? 1 - .1 * Math.max(0, Math.sin(u * split * 7 + (s > 0 ? 0 : 1.7))) ** 6 : 1; return [L * u + Math.abs(s) * w * .22 * (1 - u), s * w * .5 * nick + bow * L * (u * u), curl * L * u * u - s * s * w * .16]; });
      return [g, mat, K.loft([[0, 0, 0], [L * .5, bow * L * .25, curl * L * .25 + .001], [L * .97, bow * L * .94, curl * L * .94]], v => Math.max(.0006, W * .032 * (1 - v * .85)), 8, 6), stem ?? mat];
    },
    feather: (L, W, o) => { const [g, m, s, sm] = K.vane(L, W, o), q = new T.Group(); q.add(put(g, m), put(s, sm)); return q; },
    /** A lot of the same feather, each placed by `each`. */
    plume: (n, L, W, o, each, seed) => { const [g, m, s, sm] = K.vane(L, W, o), q = new T.Group(); q.add(K.many(g, m, n, each, seed), K.many(s, sm, n, each, seed)); return q; },
    /** A bead of light with four points on it, that comes and goes. */
    glints: (list, size = .05, color = '#fff6d8') => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(list.flat(), 3)); q.setAttribute('a', new T.Float32BufferAttribute(list.map((_, i) => (i * .618) % 1), 1)); const p = new T.Points(q, K.lit(`attribute float a;uniform float t,px;varying float k;void main(){k=pow(.5+.5*sin(t*(1.3+a)+a*40.),14.);vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.,${size.toFixed(4)}*(.3+.7*k)*px*projectionMatrix[1][1]/-v.z);}`, 'uniform vec3 c;varying float k;void main(){vec2 u=gl_PointCoord*2.-1.;float r=length(u);if(r>1.)discard;float e=pow(1.-r,2.);gl_FragColor=vec4(c*(max(0.,1.-abs(u.x)*12.)*e+max(0.,1.-abs(u.y)*12.)*e+pow(1.-r,7.)*1.2)*k,1.);}', { c: { value: H.col(color) } })); p.frustumCulled = false; return p; },
    /** Loose bits of light round something. `body` sets p, s (size) and k (brightness) from a (four numbers each) and t. */
    motes: (n, body, color, seed = 3) => { const R = dice(seed), q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); q.setAttribute('a', new T.BufferAttribute(new Float32Array(n * 4).map(() => R()), 4)); const p = new T.Points(q, K.lit(`attribute vec4 a;uniform float t,px;varying float k;varying vec3 c;uniform vec3 tint;void main(){vec3 p=vec3(0.);float s=.02;k=1.;c=tint;${body}vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=max(1.,s*px*projectionMatrix[1][1]/-v.z);}`, 'varying float k;varying vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);if(r>1.)discard;gl_FragColor=vec4(mix(c,vec3(1.),pow(1.-r,5.)*.8)*(pow(1.-r,2.2)*.8+pow(1.-r,9.))*k,1.);}', { tint: { value: H.col(color) } })); p.frustumCulled = false; return p; },
  };
  return K;
}
