// @ts-nocheck
// Tyrone, modelled on Brent's reference picture. His screen only ever shows the heartbeat line: no face, no expressions.
import * as T from '../vendor/three.module.min.js';

const V = (x, y, z) => new T.Vector3(x, y, z);

function merge(list) {
  const parts = list.map(g => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new T.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const a = new Float32Array(n * size);
    let o = 0;
    for (const g of parts) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new T.BufferAttribute(a, size));
  }
  return out;
}

class Joint {
  constructor(parent, x = 0, y = 0, z = 0) {
    this.g = new T.Group(); this.g.position.set(x, y, z); parent.add(this.g); this.m = new Map();
  }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    geo.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)));
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push(geo); return this;
  }
  rod(mat, a, b, r, r2 = r, seg = 14) {
    const d = b.clone().sub(a), g = new T.CylinderGeometry(r2, r, d.length(), seg);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    const c = a.clone().add(b).multiplyScalar(.5); return this.add(mat, g, c.x, c.y, c.z);
  }
  hose(mat, pts, r, seg = 28) { return this.add(mat, new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, 8)); }
  bake() {
    for (const [mat, list] of this.m) {
      const mesh = new T.Mesh(merge(list), mat); mesh.castShadow = mesh.receiveShadow = true; this.g.add(mesh);
    }
  }
}

function rrect(w, h, r, S = T.Shape) {
  const s = new S(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const slab = (shape, d, b = .02) => new T.ExtrudeGeometry(shape, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -(d - 2 * b) / 2);
const box = (w, h, d, r = .03, b = .015) => slab(rrect(w - 2 * b, h - 2 * b, r), d, b);
const cyl = (a, b, h, s = 24) => new T.CylinderGeometry(a, b, h, s);
const ball = (r, s = 14) => new T.SphereGeometry(r, s, Math.ceil(s * .7));
const ring = (R, r, s = 40) => new T.TorusGeometry(R, r, 10, s);

function gear(R, teeth, d, hole) {
  const s = new T.Shape(), n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, r = (i % 4 < 2) ? R : R * .87;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const h = new T.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h);
  return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -d / 2);
}


// worn metal: a base colour with flaked patches and grime
function worn(base, patch, light, n, aniso) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  const blob = (cx, cy, r, col, a) => { x.globalAlpha = a; x.fillStyle = col; x.beginPath(); const k = 11, ph = Math.random() * 6; for (let i = 0; i <= k; i++) { const t = i / k * Math.PI * 2, q = r * (.62 + .38 * Math.abs(Math.sin(t * 1.5 + ph)) + Math.random() * .22); x.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q * .75); } x.fill(); };
  for (let i = 0; i < 260; i++) blob(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 60, Math.random() < .5 ? light : patch, .035);
  for (let i = 0; i < n; i++) { const cx = Math.random() * 512, cy = Math.random() * 512, r = 5 + Math.pow(Math.random(), 2) * 34; for (let j = 0; j < 5; j++) blob(cx + (Math.random() - .5) * r * 1.6, cy + (Math.random() - .5) * r * 1.3, r * (.25 + Math.random() * .6), patch, .62); }
  x.globalAlpha = 1; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.anisotropy = aniso; return t;
}
function dialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#e8dcc6'; x.fillRect(0, 0, 128, 128); x.translate(64, 64); x.strokeStyle = '#2a211a'; x.lineWidth = 4;
  for (let i = 0; i < 12; i++) { const a = i * .5236; x.beginPath(); x.moveTo(Math.cos(a) * 45, Math.sin(a) * 45); x.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); x.stroke(); }
  x.lineWidth = 7; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(28, -26); x.stroke(); x.fillStyle = '#2a211a'; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export function makeTyrone({ metal, aniso }) {
  metal.wrapS = metal.wrapT = T.RepeatWrapping;
  const M = (color, rough, metalness = 1, extra = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness, roughnessMap: metal, bumpMap: metal, bumpScale: .55, ...extra });
  const brassMap = worn('#bb8f55', '#66492f', '#d3a873', 17, aniso), copperMap = worn('#93573a', '#5c3e30', '#b87450', 24, aniso);
  const brass = M('#bd8f55', .62), copper = M('#93583a', .62), plate = M('#ffffff', .72, .82, { map: brassMap }), skin = M('#ffffff', .66, .85, { map: copperMap }),
    bronze = M('#5a463a', .74, .8), steel = M('#6d625b', .64, .92), dark = M('#2c2521', .8, .6), panel = M('#7a4c33', .8, .55), rubber = M('#322e2c', 1, 0, { bumpScale: 1.1 }),
    hose = new T.MeshStandardMaterial({ color: '#2b2420', roughness: .6, metalness: .4 }), amber = new T.MeshStandardMaterial({ color: '#7a3303', emissive: '#ff8408', emissiveIntensity: .34, roughness: .3 }),
    fender = skin.clone(); fender.side = T.DoubleSide;
  const root = new T.Group(), flip = new T.Group(); flip.position.y = 1.5; root.add(flip);
  const inner = new T.Group(); inner.position.y = -1.5; flip.add(inner);
  const X = Math.PI / 2, disc = (j, m, r, w, x, y = 0, z = 0, r2 = r) => j.add(m, cyl(r, r2, w, 36), x, y, z, 0, 0, X);
  const rivets = (j, m, pts, r = .02) => pts.forEach(p => j.add(m, ball(r, 8), ...p));

  // ---- wheel: one fat road tyre, brass-ringed hub ----
  const A = .66, wheel = new Joint(inner, 0, A, 0);
  const prof = [[.40, -.20], [.47, -.255], [.545, -.265], [.605, -.225], [.642, -.13], [.655, 0], [.642, .13], [.605, .225], [.545, .265], [.47, .255], [.40, .20]].map(p => new T.Vector2(...p));
  wheel.add(rubber, new T.LatheGeometry(new T.SplineCurve(prof).getPoints(30), 72).rotateZ(X));
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    for (const s of [-1, 1]) {
      const o = a + (s > 0 ? .12 : 0), l1 = new T.BoxGeometry(.13, .026, .115); l1.rotateY(s * .5).rotateZ(s * -.07).translate(s * .075, .648, 0).rotateX(o); wheel.add(rubber, l1);
      const l2 = new T.BoxGeometry(.095, .026, .12); l2.rotateY(s * .28).rotateZ(s * -.62).translate(s * .185, .618, .03).rotateX(o); wheel.add(rubber, l2);
    }
  }
  for (const s of [-1, 1]) {
    disc(wheel, bronze, .42, .05, s * .20); wheel.add(brass, ring(.405, .026, 56), s * .235, 0, 0, 0, X, 0); disc(wheel, dark, .33, .03, s * .235); wheel.add(brass, ring(.265, .02, 48), s * .25, 0, 0, 0, X, 0);
    disc(wheel, bronze, .215, .05, s * .25); wheel.add(copper, ring(.165, .02, 36), s * .28, 0, 0, 0, X, 0); disc(wheel, brass, .10, .06, s * .28);
    for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; wheel.add(brass, ball(.017, 8), s * .252, Math.cos(q) * .335, Math.sin(q) * .335); }
  }

  // ---- body ----
  const body = new Joint(inner, 0, A, 0);
  // fender: a front lip, a crown and two side cheeks
  const arc = (r, w, from, len) => new T.LatheGeometry([[r - .035, -w], [r - .006, -w * .93], [r + .012, -w * .5], [r + .016, 0], [r + .012, w * .5], [r - .006, w * .93], [r - .035, w]].map(p => new T.Vector2(...p)), 26, from, len).rotateZ(X);
  body.add(fender, arc(.735, .30, .72, 1.55)); body.add(fender, arc(.755, .315, .46, .42)); body.add(brass, arc(.762, .32, .455, .035)); body.add(brass, arc(.752, .306, 1.36, .05));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) { const q = .55 + i * .21; body.add(brass, ball(.017, 8), s * .24, Math.sin(q) * (i < 2 ? .775 : .752), Math.cos(q) * (i < 2 ? .775 : .752)); }
    const cheek = new T.Shape([[-.30, .50], [.30, .56], [.36, .40], [.17, .27], [.10, .10], [-.16, .12], [-.24, .30]].map(p => new T.Vector2(...p)));
    body.add(skin, slab(cheek, .05, .014), s * .315, 0, 0, 0, -X, 0); rivets(body, brass, [[s * .35, .46, -.2], [s * .35, .48, .2], [s * .35, .2, -.06]], .022); disc(body, steel, .06, .05, s * .345, .33, .02); disc(body, brass, .034, .07, s * .35, .33, .02);
    // axle hub
    disc(body, steel, .165, .22, s * .44); disc(body, bronze, .18, .04, s * .36); disc(body, copper, .125, .08, s * .58); disc(body, bronze, .085, .07, s * .64); disc(body, copper, .05, .06, s * .69);
    // coil spring legs
    const a = V(s * .44, .12, .0), b = V(s * .42, .98, -.02); body.rod(steel, a, b, .058); body.rod(bronze, V(s * .44, .12, 0), V(s * .438, .2, 0), .13); body.rod(steel, V(s * .422, .86, -.02), V(s * .42, 1.0, -.02), .125, .14);
    const pts = []; for (let i = 0; i <= 160; i++) { const u = i / 160, w = u * Math.PI * 2 * 8.5; pts.push(V(s * .438, .21, 0).lerp(V(s * .423, .86, -.018), u).add(V(Math.cos(w) * .10, 0, Math.sin(w) * .10))); }
    body.add(copper, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 260, .031, 8));
  }
  // torso
  const hull = new T.Shape(); hull.moveTo(-.36, 0); hull.lineTo(.36, 0); hull.quadraticCurveTo(.47, .01, .49, .12); hull.lineTo(.535, .44); hull.quadraticCurveTo(.54, .54, .45, .54); hull.lineTo(-.45, .54); hull.quadraticCurveTo(-.54, .54, -.535, .44); hull.lineTo(-.49, .12); hull.quadraticCurveTo(-.47, .01, -.36, 0);
  body.add(plate, slab(hull, .78, .035), 0, .93, 0); body.add(dark, box(.62, .16, .5), 0, .9, 0); body.add(steel, cyl(.05, .05, .7, 16), 0, .84, .1, 0, 0, X);
  for (const x of [-.18, 0, .18]) body.add(bronze, cyl(.04, .05, .14, 14), x, .85, .12);
  body.add(panel, box(.34, .29, .03, .045, .012), -.01, 1.20, .405); rivets(body, brass, [[-.14, 1.31, .425], [.12, 1.31, .425], [-.14, 1.09, .425], [.12, 1.09, .425]], .015);
  for (let i = 0; i < 9; i++) body.add(brass, ball(.021, 10), -.44 + i * .11, 1.425, .39); for (let i = 0; i < 7; i++) body.add(brass, ball(.021, 10), -.36 + i * .12, .985, .39);
  for (const s of [-1, 1]) for (const y of [1.12, 1.27]) body.add(brass, ball(.021, 10), s * (.44 + (y - .93) * .12), y, .39);
  body.add(brass, box(1.02, .03, .8, .05, .01), 0, 1.475, 0);
  // shoulders, tanks, hoses
  const ribbed = pts => { const c = new T.CatmullRomCurve3(pts); body.add(hose, new T.TubeGeometry(c, 36, .036, 8)); const n = 22; for (let i = 1; i < n; i++) { const g = ring(.043, .014, 14), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), c.getTangentAt(i / n)); g.applyQuaternion(q); const p = c.getPointAt(i / n); body.add(hose, g, p.x, p.y, p.z); } };
  for (const s of [-1, 1]) {
    disc(body, bronze, .26, .07, s * .55, 1.27, -.02); body.add(steel, ring(.225, .022, 40), s * .59, 1.27, -.02, 0, X, 0); disc(body, bronze, .20, .06, s * .60, 1.27, -.02); body.add(brass, ring(.15, .022, 36), s * .635, 1.27, -.02, 0, X, 0); disc(body, steel, .115, .08, s * .65, 1.27, -.02); disc(body, steel, .06, .16, s * .74, 1.27, -.02);
    const tx = s * .80, tz = -.20;
    body.add(skin, cyl(.195, .195, .44, 36), tx, 1.90, tz); body.add(brass, ring(.196, .018, 40), tx, 2.12, tz, X); body.add(brass, ring(.196, .018, 40), tx, 1.69, tz, X); body.add(skin, cyl(.165, .195, .08, 36), tx, 2.16, tz); body.add(bronze, cyl(.17, .17, .2, 36), tx, 2.29, tz); body.add(steel, ring(.172, .016, 36), tx, 2.21, tz, X); body.add(bronze, cyl(.15, .185, .05, 36), tx, 2.41, tz); body.add(steel, ring(.165, .016, 36), tx, 2.39, tz, X);
    body.add(bronze, cyl(.195, .15, .12, 36), tx, 1.62, tz); body.add(steel, cyl(.13, .06, .12, 28), tx, 1.51, tz); body.rod(steel, V(tx, 1.46, tz), V(s * .70, 1.33, tz + .06), .035); rivets(body, brass, [[tx + s * .14, 2.29, tz + .1], [tx + s * .02, 2.29, tz + .172]], .017);
    body.hose(brass, [V(tx - .06, 2.42, tz), V(tx - .06, 2.52, tz), V(tx - .02, 2.575, tz), V(tx + .04, 2.575, tz), V(tx + .08, 2.52, tz), V(tx + .08, 2.42, tz)], .023, 30); body.add(brass, cyl(.036, .036, .05, 16), tx - .06, 2.45, tz); body.add(brass, cyl(.036, .036, .05, 16), tx + .08, 2.45, tz);
    body.rod(copper, V(s * .69, 2.2, tz + .22), V(s * .69, 1.62, tz + .22), .02); for (const y of [2.05, 1.8, 1.66]) body.add(brass, cyl(.034, .034, .05, 16), s * .69, y, tz + .22); body.hose(copper, [V(s * .69, 1.64, tz + .22), V(s * .70, 1.52, tz + .2), V(tx, 1.44, tz + .08)], .018);
    body.hose(brass, [V(tx + s * .15, 2.32, tz), V(tx + s * .24, 2.30, tz), V(tx + s * .25, 2.16, tz), V(tx + s * .25, 2.0, tz)], .017); body.add(steel, cyl(.055, .055, .2, 20), tx + s * .25, 1.93, tz); body.add(brass, cyl(.06, .06, .03, 20), tx + s * .25, 2.03, tz); body.hose(brass, [V(tx + s * .25, 1.84, tz), V(tx + s * .25, 1.68, tz), V(tx + s * .17, 1.56, tz), V(tx + s * .05, 1.48, tz)], .017);
    ribbed([V(s * .50, 1.05, -.24), V(s * .68, 1.0, -.27), V(s * .70, .80, -.25), V(s * .56, .72, -.2), V(s * .36, .84, -.18)]);
  }
  body.bake();
  const dials = new T.MeshStandardMaterial({ map: dialTexture(), color: '#a39c90', roughness: .5 });
  const dial = (x, y, z, r) => { for (const [g, m, dz] of [[cyl(r * 1.02, r * .96, .07, 28).rotateX(X), bronze, -.036], [ring(r, .02, 32), copper, 0], [new T.CircleGeometry(r, 30), dials, .003]]) { const q = new T.Mesh(g, m); q.position.set(x, y, z + dz); q.castShadow = true; body.g.add(q); } };
  dial(.70, 2.27, .06, .095); dial(-.70, 2.27, .06, .095); dial(-.70, 1.83, .06, .085);

  // ---- the set ----
  const head = new Joint(body.g, 0, 1.49, .0), hy = .53;
  head.add(bronze, box(1.08, 1.02, .74, .15, .05), 0, hy, -.09);
  const frame = (w, h, r, hw, hh, hr, dy) => { const f = rrect(w, h, r), q = rrect(hw, hh, hr, T.Path); q.curves.forEach(c => { for (const k of ['v0', 'v1', 'v2']) if (c[k]) c[k].y += dy; }); f.holes.push(q); return f; };
  const ex = (s, d, b) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 14 });
  head.add(plate, ex(frame(1.06, 1.02, .15, .97, .93, .12, 0), .05, .022), 0, hy, .345);
  head.add(dark, ex(frame(.985, .945, .12, .80, .655, .13, .095), .045, .02), 0, hy, .335);
  for (let i = 0; i < 6; i++) head.add(brass, ball(.017, 8), -.40 + i * .16, hy + .488, .425); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) head.add(brass, ball(.015, 8), s * .507, hy + .28 - i * .2, .42);
  for (const s of [-1, 1]) {
    head.add(brass, cyl(.078, .09, .045, 30), s * .35, hy - .365, .41, X); head.add(brass, ring(.072, .014, 30), s * .35, hy - .365, .435); head.add(amber, new T.SphereGeometry(.06, 22, 12).scale(1, 1, .6), s * .35, hy - .365, .435);
    for (const y of [-.34, -.385]) head.add(brass, box(.095, .024, .02, .01, .005), s * .19, hy + y, .405);
    for (let i = 0; i < 3; i++) { const y = hy + .16 - i * .21; disc(head, brass, .062, .05, s * .565, y, -.02); disc(head, bronze, .045, .05, s * .595, y, -.02); disc(head, brass, .024, .05, s * .61, y, -.02); }
    head.add(bronze, box(.02, .16, .2, .02, .006), s * .555, hy + .30, -.26); head.add(bronze, box(.02, .16, .2, .02, .006), s * .555, hy - .2, -.26); rivets(head, brass, [[s * .57, hy + .35, -.19], [s * .57, hy + .35, -.33], [s * .57, hy - .15, -.19], [s * .57, hy - .15, -.33]], .013);
    head.add(brass, cyl(.06, .068, .035, 26), s * .36, hy + .535, .22); head.add(brass, cyl(.036, .045, .03, 22), s * .36, hy + .56, .22);
    head.add(bronze, box(.05, .02, .74, .01, .006), s * .27, hy + .52, -.06);
  }
  head.add(steel, box(.24, .12, .02, .015, .006), 0, hy - .365, .396); for (let i = 0; i < 8; i++) head.add(dark, box(.012, .10, .02, .004, .003), -.0875 + i * .025, hy - .365, .408);
  for (let i = -1; i < 2; i++) { const x = i * .2, z = -.03; head.add(bronze, cyl(.085, .1, .05, 28), x, hy + .535, z); head.add(steel, cyl(.062, .075, .08, 24), x, hy + .59, z); head.add(brass, ring(.064, .012, 26), x, hy + .60, z, X); head.add(brass, cyl(.052, .058, .11, 24), x, hy + .67, z); head.add(brass, cyl(.058, .058, .02, 24), x, hy + .70, z); head.add(brass, cyl(.032, .046, .045, 22), x, hy + .75, z); }
  head.bake();

  const sg = new T.PlaneGeometry(.86, .72, 18, 14), p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .06 * (1 - (p.getX(i) / .43) ** 2) * (1 - (p.getY(i) / .36) ** 2) - .012);
  sg.computeVertexNormals();
  const screen = new T.Mesh(sg, new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, amp: { value: 1 }, beat: { value: 0 } },
    vertexShader: 'varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalMatrix*normal;vec4 p=modelViewMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform float t,amp,beat;varying vec2 u;varying vec3 n,v;
    float g(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
    float ecg(float x){float q=fract(x*3.1+beat);float y=.05*g(q,.24,.030)-.05*g(q,.29,.022)+.07*g(q,.345,.022)-.10*g(q,.395,.020)+.92*g(q,.47,.022)-.66*g(q,.535,.022)+.12*g(q,.605,.024)-.08*g(q,.66,.024)+.05*g(q,.72,.03);return y*.27*amp;}
    void main(){vec2 c=u-.5;vec2 q=c*(1.+.10*dot(c,c));float x=q.x;float e=smoothstep(.49,.40,abs(x));
    float d=1e3;for(int i=-7;i<=7;i++){float a=x+float(i)*.0042,b=a+.0042;vec2 A=vec2(a*1.19,ecg(a)*e),B=vec2(b*1.19,ecg(b)*e),P=vec2(x*1.19,q.y),ab=B-A;float h=clamp(dot(P-A,ab)/dot(ab,ab),0.,1.);d=min(d,length(P-A-ab*h));}
    float vig=1.-1.7*dot(c,c);float line=.88+.12*sin(u.y*420.);vec2 gr=abs(fract(q*vec2(14.,12.)+.5)-.5);float grid=smoothstep(.045,.0,min(gr.x,gr.y));
    vec3 col=mix(vec3(.004,.022,.010),vec3(.012,.085,.036),smoothstep(.55,-.35,q.y+.2)*.8+.2)*vig;col+=vec3(.01,.07,.028)*grid*vig;
    col+=vec3(.04,.62,.17)*exp(-d*26.)*.30*e+vec3(.10,1.1,.30)*exp(-d*85.)*.9*e+vec3(.75,1.9,.95)*smoothstep(.0085,.003,d)*e;col*=line;
    vec3 N=normalize(n),V=normalize(v),R=reflect(V,N);float sh=smoothstep(.25,.95,R.y+.25*R.x)*.05+pow(1.-abs(dot(N,V)),3.)*.20;sh+=smoothstep(.10,.0,abs(u.y-.93))*smoothstep(.5,.1,abs(c.x))*.07;
    gl_FragColor=vec4(col+vec3(.72,.85,.95)*sh,1.);}`
  }));
  screen.position.set(0, hy + .095, .335); head.g.add(screen);

  // ---- arms ----
  const arm = s => {
    const up = new Joint(body.g, s * .90, 1.27, -.02);
    disc(up, steel, .118, .2, 0); disc(up, bronze, .125, .03, s * .09); disc(up, copper, .075, .05, s * .125); disc(up, bronze, .045, .05, s * .15);
    up.rod(steel, V(0, -.08, 0), V(0, -.52, 0), .07); up.rod(bronze, V(0, -.11, 0), V(0, -.2, 0), .092); up.rod(brass, V(0, -.21, 0), V(0, -.37, 0), .082, .088); up.add(brass, ring(.092, .02, 28), 0, -.24, 0, X); up.add(brass, box(.05, .07, .05, .01, .006), s * .09, -.24, .02);
    disc(up, steel, .085, .2, 0, -.53); disc(up, brass, .05, .22, 0, -.53); disc(up, bronze, .03, .24, 0, -.53); up.bake();
    const lo = new Joint(up.g, 0, -.53, 0);
    lo.rod(steel, V(0, 0, 0), V(0, -.50, 0), .062); lo.rod(brass, V(0, -.09, 0), V(0, -.34, 0), .135, .128); lo.add(brass, ring(.137, .016, 36), 0, -.10, 0, X); lo.add(brass, ring(.137, .016, 36), 0, -.33, 0, X); lo.add(steel, cyl(.09, .11, .06, 28), 0, -.06, 0); lo.add(steel, cyl(.11, .085, .07, 28), 0, -.38, 0);
    for (let i = 0; i < 8; i++) { const a = i * .785; for (const y of [-.14, -.29]) lo.add(bronze, ball(.014, 8), Math.cos(a) * .136, y, Math.sin(a) * .136); }
    lo.rod(steel, V(s * .155, -.12, 0), V(s * .15, -.36, 0), .016); lo.add(bronze, ball(.036, 12), s * .155, -.12, 0); lo.add(bronze, ball(.036, 12), s * .15, -.36, 0); disc(lo, steel, .075, .15, 0, -.5); disc(lo, brass, .035, .17, 0, -.5); lo.bake();
    const ha = new Joint(lo.g, 0, -.5, 0); ha.add(steel, box(.15, .2, .16, .04, .02), 0, -.13, 0); ha.add(bronze, box(.17, .09, .1, .03, .012), 0, -.13, .0); rivets(ha, brass, [[s * .085, -.1, .05], [s * .085, -.16, .05]], .014);
    const finger = (x, z, dx, dz, k) => { // three segments curling into a brass tip
      const a = V(x, -.2, z), b = V(x + dx * .09, -.30, z + dz * .09), c = V(x + dx * .10, -.41 * k - .01, z + dz * .11), d = V(x + dx * .03, -.50 * k - .02, z + dz * .05);
      ha.add(steel, ball(.045, 14), a.x, a.y, a.z); ha.rod(steel, a, b, .036, .034); ha.add(bronze, ball(.041, 14), b.x, b.y, b.z); ha.rod(bronze, b, c, .034, .032); ha.add(brass, ring(.033, .010, 16), c.x, c.y, c.z, X);
      ha.add(brass, new T.TubeGeometry(new T.QuadraticBezierCurve3(c, c.clone().add(V(dx * .005, -.055, dz * .005)), d), 10, .029, 12)); ha.add(brass, ball(.029, 12), d.x, d.y, d.z); ha.add(brass, ball(.032, 12), c.x, c.y, c.z);
    };
    finger(-s * .0 + .0, .075, .15, 1, 1); finger(-.055, -.03, -.75, -.55, 1); finger(.055, -.03, .75, -.55, 1); ha.bake(); return { up: up.g, lo: lo.g, hand: ha.g };
  };
  const R = arm(-1), L = arm(1); wheel.bake();
  const glow = new T.PointLight('#3dff86', .32, 2.6, 1.7); glow.position.set(0, hy + .05, .95); head.g.add(glow);
  // things he pulls out of nowhere
  const props = new T.Group(); flip.add(props); props.position.y = -1.5;
  const loop = new T.Mesh(new T.TorusGeometry(.62, .028, 8, 56).rotateX(X), new T.MeshStandardMaterial({ color: '#e8b768', emissive: '#c06a1c', emissiveIntensity: .5, roughness: .8 }));
  const rope = new T.Mesh(new T.CylinderGeometry(.018, .018, 1, 6).translate(0, .5, 0), loop.material); props.add(loop, rope);
  const balls = ['#5cffb0', '#ffc23a', '#ff5c8a'].map(c => { const m = new T.Mesh(ball(.13, 20), new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, roughness: .3 })); props.add(m); return m; });
  const vents = [V(.80, 2.62, -.20), V(-.80, 2.62, -.20)];

  // ---- movement (body language only) ----
  const st = { t: 0, act: null, at: 0, lean: 0, v: 0, lookX: 0, lookY: 0, hx: 0, hy: 0, talk: 0, amp: 1, beat: 0 };
  const ease = x => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const DUR = { hop: 1.1, spin: 1.3, flip: 1.9, wave: 2.4, nod: .9, cheer: 2.6, dance: 3.8, jets: 3.6, lasso: 3.4, juggle: 4.4, burnout: 2.6, bow: 2.1 };
  function act(name) { if (DUR[name]) { st.act = name; st.at = 0; } }
  function update(dt, speed, calm) {
    st.t += dt; const t = st.t, k = 1 - Math.exp(-dt * 5), kk = 1 - Math.exp(-dt * 7);
    const accel = clamp((speed - st.v) * .5, -1, 1); st.v += (speed - st.v) * k; wheel.g.rotation.x += st.v * dt / A;
    st.lean += ((st.v * .045 + accel * .14) - st.lean) * k; st.hx += (st.lookX - st.hx) * kk; st.hy += (st.lookY - st.hy) * kk;
    const amp = calm ? 0 : 1; let y = 0, fx = 0, yaw = 0, lift = 0, wave = 0, sq = 0, nod = 0, cheer = 0, rz = 0, lz = 0, rx = 0, lx = 0, fore = 0, pitch = 0, roll = 0, jets = 0, burn = 0; loop.visible = rope.visible = false; for (const b of balls) b.visible = false;
    if (st.act) {
      st.at += dt; const u = st.at / DUR[st.act], air = clamp((u - .16) / .68, 0, 1), arc = 4 * air * (1 - air);
      if (u >= 1) st.act = null; else {
        const crouch = u < .16 ? Math.sin(u / .16 * Math.PI) : u > .84 ? Math.sin((u - .84) / .16 * Math.PI) : 0;
        if (st.act === 'hop') { y = arc * .5; sq = crouch * .8; lift = arc * .6; }
        if (st.act === 'spin') { yaw = ease(u) * Math.PI * 2; lift = Math.sin(u * Math.PI) * .9; }
        if (st.act === 'flip') { y = arc * 1.25; sq = crouch * 1.3; fx = -ease(air) * Math.PI * 2; lift = arc * 1.0; }
        if (st.act === 'wave') wave = Math.min(1, Math.sin(u * Math.PI) * 2.4);
        if (st.act === 'nod') nod = Math.sin(u * Math.PI * 4) * .11 * (1 - u);
        const env = Math.min(1, Math.sin(u * Math.PI) * 3);
        if (st.act === 'dance') { const p = u * Math.PI * 14; y = Math.abs(Math.sin(p)) * .17 * env; yaw = Math.sin(p * .5) * .6 * env; roll = Math.sin(p) * .13 * env; rz = -(1.25 + Math.sin(p)) * env; lz = (1.25 - Math.sin(p)) * env; fore = -.5 * env; }
        if (st.act === 'jets') { const k = ease(clamp(u / .3, 0, 1)) * ease(clamp((1 - u) / .26, 0, 1)); y = k * 1.55 + Math.sin(st.t * 5) * .07 * k; lift = k * .8; pitch = -.10 * k; roll = Math.sin(st.t * 2.6) * .10 * k; yaw = Math.sin(u * Math.PI * 2) * .5 * k; jets = u > .06 && u < .9 ? 1 : .0; }
        if (st.act === 'lasso') {
          const go = ease(clamp((u - .62) / .2, 0, 1)), a = st.t * 11; rz = -2.35 * env; fore = Math.sin(a) * .16; roll = .06 * env; const hx = -1.32, hy = 3.05; loop.visible = rope.visible = u > .1 && u < .93;
          loop.position.set(hx + Math.sin(a) * .16 * (1 - go) + go * 1.0, hy + .42 + go * .5 - go * go * 1.1, Math.cos(a) * .16 * (1 - go) + go * 3.2); loop.rotation.set(Math.sin(a) * .16, a, Math.cos(a) * .16 + go * .35); loop.scale.setScalar(Math.min(1, u * 5) * (1 + go * .25));
          const from = V(hx, hy, 0), to = loop.position.clone(), d = to.clone().sub(from); rope.position.copy(from); rope.scale.y = d.length(); rope.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
        }
        if (st.act === 'juggle') { rx = lx = -.55 * env; fore = (-1.0 + Math.sin(st.t * 9) * .16) * env; nod = -.10 * env; balls.forEach((b, i) => { const q = st.t * 1.15 + i / 3, k = q % 1, s = Math.floor(q) % 2 ? 1 : -1; b.visible = u > .12 && u < .88; b.position.set(s * (.62 - 1.24 * k), 1.78 + 4 * k * (1 - k) * 1.75, .86); b.scale.setScalar(env); }); }
        if (st.act === 'burnout') { yaw = ease(u) * Math.PI * 6; pitch = .16 * env; roll = .13 * env; lift = env * .7; burn = env; wheel.g.rotation.x += dt * 24 * env; }
        if (st.act === 'bow') { const k = Math.min(1, Math.sin(u * Math.PI) * 1.7); pitch = .62 * k; rx = -1.15 * k; rz = .5 * k; lz = .95 * k; }
        if (st.act === 'cheer') { cheer = Math.min(1, Math.sin(u * Math.PI) * 2.2); y = Math.abs(Math.sin(u * Math.PI * 3)) * .3; }
      }
    }
    st.talk = Math.max(0, st.talk - dt); const want = st.talk > 0 ? 1 + .22 * Math.sin(t * 11) + .10 * Math.sin(t * 23) : 1; st.amp += (want - st.amp) * (1 - Math.exp(-dt * 14)); if (!calm) st.beat = (st.beat + dt * .30) % 1;
    const un = screen.material.uniforms; un.t.value = t; un.amp.value = st.amp; un.beat.value = st.beat;
    root.rotation.y = yaw; flip.position.y = 1.5 + y; flip.rotation.x = fx;
    body.g.rotation.set(st.lean + Math.sin(t * 1.7) * .022 * amp + nod + pitch, st.hx * .30 + Math.sin(t * .9) * .04 * amp, Math.sin(t * 1.23) * .036 * amp + roll); body.g.scale.y = 1 - sq * .05 + Math.sin(t * 2.4) * .003 * amp;
    head.g.rotation.set(-st.lean * .5 - st.hy * .09, st.hx * .10, 0);
    const bal = Math.sin(t * 1.23) * .10 * amp;
    R.up.rotation.set(-.08 + Math.sin(t * 1.1) * .06 * amp + rx, 0, -.24 - lift * .9 + bal - cheer * 2.2 + rz); R.lo.rotation.set(fore - .24 - lift * .3 + Math.sin(t * 1.5) * .05 * amp, 0, -.10 + cheer * .25);
    L.up.rotation.set(-.04 + Math.sin(t * 1.3) * .06 * amp + lx, 0, .14 + lift * .9 + bal + wave * 2.25 + cheer * 2.25 + lz); L.lo.rotation.set(fore + (-.26 - lift * .3) * (1 - wave), 0, .02 + wave * (.30 + Math.sin(t * 9) * .34) - cheer * .25); L.hand.rotation.y = -.25 + Math.sin(t * .8) * .25 * amp; R.hand.rotation.y = .25 + Math.sin(t * .7) * .25 * amp;
    return { air: y, jets, burn };
  }
  return { root, update, act, state: st, head: head.g, body: body.g, vents, /** Shoulder, elbow and wrist, for anything he has to hold. */ arms: { R, L } };
}
