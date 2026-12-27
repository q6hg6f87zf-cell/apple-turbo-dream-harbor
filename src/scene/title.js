// @ts-nocheck
// MOON SQUAD as solid letters standing in the scene, behind Tyrone. The page says where; this keeps them there.
import * as T from '../vendor/three.module.min.js';
import { LETTERS, TITLE_H } from './title-letters';

function shapesOf(d) {
  const n = d.match(/[MLQCHVZ]|-?[\d.]+/g), paths = []; let i = 0, p, x = 0, y = 0, op = 'M';
  const v = () => parseFloat(n[i++]);
  while (i < n.length) {
    if (/[A-Z]/.test(n[i])) op = n[i++];
    if (op === 'M') { x = v(); y = v(); p = new T.Path(); p.moveTo(x, y); paths.push(p); op = 'L'; }
    else if (op === 'L') { x = v(); y = v(); p.lineTo(x, y); }
    else if (op === 'H') { x = v(); p.lineTo(x, y); }
    else if (op === 'V') { y = v(); p.lineTo(x, y); }
    else if (op === 'Q') { const a = v(), b = v(); x = v(); y = v(); p.quadraticCurveTo(a, b, x, y); }
    else if (op === 'C') { const a = v(), b = v(), c = v(), e = v(); x = v(); y = v(); p.bezierCurveTo(a, b, c, e, x, y); }
    else p.closePath();
  }
  const area = q => T.ShapeUtils.area(q.getPoints(6)), big = paths.reduce((a, b) => (Math.abs(area(a)) > Math.abs(area(b)) ? a : b)), way = Math.sign(area(big));
  const out = paths.filter(q => Math.sign(area(q)) === way).map(q => { const s = new T.Shape(); s.curves = q.curves; return s; });
  for (const h of paths.filter(q => Math.sign(area(q)) !== way)) out[0].holes.push(h);
  return out;
}

export function makeTitle() {
  const root = new T.Group(); root.visible = false;
  // Painted by hand rather than lit, so it reads the same in every sky: ivory faces, a bright edge, fiery sides, and a gleam that crosses now and then.
  const mat = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, turn: { value: 0 } },
    vertexShader: 'varying vec3 n,p,q;void main(){n=normal;p=position;vec4 w=modelMatrix*vec4(position,1.);q=(viewMatrix*w).xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float t,turn;varying vec3 n,p,q;void main(){vec3 N=normalize(n);float h=clamp(p.y/290.,0.,1.),f=smoothstep(.965,.995,N.z),e=smoothstep(.25,.75,N.z)*(1.-f);
    vec3 face=mix(vec3(.70,.40,.15),vec3(.70,.63,.47),smoothstep(-.05,.62,h));float s=fract((q.x*.9+q.y*.35)/9.-t*.09+turn*.2);face+=vec3(.42,.36,.24)*smoothstep(.10,.0,abs(s-.5))*.9;
    float back=clamp(1.+p.z/205.,0.,1.);vec3 side=mix(vec3(.30,.015,.05),mix(vec3(.62,.09,.015),vec3(.95,.38,.05),N.y*.5+.5),back);
    gl_FragColor=vec4(mix(mix(side,vec3(1.05,.80,.42),e),face,f),1.);}`
  });
  const all = LETTERS.map((l, i) => {
    const g = new T.ExtrudeGeometry(shapesOf(l.d), { depth: 190, bevelEnabled: true, bevelSize: 6, bevelThickness: 9, bevelOffset: -5, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -190);
    const m = new T.Mesh(g, mat); m.frustumCulled = false; root.add(m);
    return { l, m, i, y: 900 + i * 90, vy: 0, r: (i % 2 ? -.6 : .6), vr: 0 };
  });
  const box = { x: 0, y: 0, w: 300, h: 180 }; let shown = false, t = 0;
  return {
    root, box,
    kick(k) { for (const a of all) { a.vy += k * (240 + Math.random() * 260); a.vr += k * (Math.random() - .5) * 5; } },
    tap(px, py) {
      const x = (px - box.x) / box.w * 1000, y = TITLE_H - (py - box.y) / box.w * 1000;
      const a = all.find(({ l }) => Math.abs(x - l.x) < l.w / 2 + 12 && y > l.y - 12 && y < l.y + l.h + 12);
      if (a) { a.vy += 1100; a.vr += (Math.random() < .5 ? -1 : 1) * 6; } return Boolean(a);
    },
    step(dt, on, calm, look) {
      t += dt; mat.uniforms.t.value = t; mat.uniforms.turn.value = look.x; if (on && !shown) { root.visible = true; for (const a of all) if (a.y > 850) a.vy = 0; } shown = on;
      let busy = false;
      for (const a of all) {
        const goal = on ? (calm ? 0 : Math.sin(t * 1.1 + a.i * .8) * 5) : 1300 + a.i * 60, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
        if (calm || dt === 0) { a.y = on ? 0 : goal; a.r = 0; a.vy = a.vr = 0; }
        else for (let j = 0; j < n; j++) { const k = on ? 95 - a.i * 4 : 26; a.vy += ((goal - a.y) * k - a.vy * (on ? 10.5 : 9)) * h; a.y += a.vy * h; a.vr += (-a.r * 60 - a.vr * 6) * h; a.r += a.vr * h; }
        a.m.position.set(a.l.x - 500, a.l.y + a.y, 0); a.m.rotation.set(-.30 - look.y * .10, look.x * .16 + a.r * .6, a.r * .25); if (a.y < 1250) busy = true;
      }
      root.visible = on || busy;
    },
    // Hold the letters over the same spot on the page, `depth` in front of the camera.
    pin(cam, W, H, sx, sy, depth, turn) {
      if (!root.visible) return;
      const u = 2 * Math.tan(cam.fov * Math.PI / 360) * depth / H, x = box.x + box.w / 2 + (.5 - sx) * W - W / 2, y = box.y + box.h + (.5 - sy) * H - H / 2;
      root.position.set(x * u, -y * u, -depth).applyMatrix4(cam.matrixWorld); root.quaternion.copy(cam.quaternion); root.rotateY(turn); root.scale.setScalar(box.w * u / 1000);
    }
  };
}
