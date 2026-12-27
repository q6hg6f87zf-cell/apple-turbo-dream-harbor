// @ts-nocheck
// MOON SQUAD as solid letters standing in the scene, behind Tyrone. The page says where; this keeps them there.
import * as T from '../vendor/three.module.min.js';
import { LETTERS, MOON, TITLE_H, TITLE_W } from './title-letters';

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
  // The crescent, hung off the last letter. Same metal, but it glows.
  const moonMat = mat.clone(); moonMat.uniforms = { ...mat.uniforms, glow: { value: 0 } };
  moonMat.fragmentShader = `uniform float t,turn,glow;varying vec3 n,p,q;void main(){vec3 N=normalize(n);float f=smoothstep(.965,.995,N.z),e=smoothstep(.25,.75,N.z)*(1.-f);float s=fract((q.x*.9+q.y*.35)/9.-t*.09+turn*.2);
    vec3 face=mix(vec3(.86,.56,.14),vec3(.98,.84,.46),smoothstep(-160.,160.,p.y+p.x*.4));face+=vec3(.42,.36,.24)*smoothstep(.10,.0,abs(s-.5))*.9;float k=.5+.5*sin(p.x*.045)*sin(p.y*.05+1.);face*=1.-.16*smoothstep(.72,.95,k);
    vec3 side=mix(vec3(.46,.12,.02),vec3(.98,.52,.08),N.y*.5+.5);gl_FragColor=vec4(mix(mix(side,vec3(1.2,.95,.5),e),face,f)*(1.+glow*1.2),1.);}`;
  { const g = new T.ExtrudeGeometry(shapesOf(MOON.d), { depth: 150, bevelEnabled: true, bevelSize: 8, bevelThickness: 12, bevelOffset: -6, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, -150); const m = new T.Mesh(g, moonMat); m.frustumCulled = false; root.add(m); all.push({ l: MOON, m, i: all.length, y: 1500, vy: 0, r: .9, vr: 0, moon: true }); }
  let glow = 0, floaty = 0;
  const box = { x: 0, y: 0, w: 300, h: 180 }; let shown = false, t = 0;
  return {
    root, box,
    /** The crescent lights up. With `up`, every letter forgets about gravity for a few seconds. */
    shine(up) { glow = 1.4; if (up) { floaty = 5; for (const a of all) { a.vy += 200 + Math.random() * 500; a.vr += (Math.random() - .5) * 7; } } },
    kick(k) { for (const a of all) { a.vy += k * (240 + Math.random() * 260); a.vr += k * (Math.random() - .5) * 5; } },
    tap(px, py) {
      const x = (px - box.x) / box.w * TITLE_W, y = TITLE_H - (py - box.y) / box.w * TITLE_W;
      const a = all.find(({ l }) => Math.abs(x - l.x) < l.w / 2 + 12 && y > l.y - 12 && y < l.y + l.h + 12);
      if (a) { a.vy += 1100; a.vr += (Math.random() < .5 ? -1 : 1) * 6; if (a.moon) glow = 1; } return a?.moon ? 'moon' : Boolean(a);
    },
    step(dt, on, calm, look) {
      t += dt; floaty = Math.max(0, floaty - dt); glow *= Math.exp(-dt * 1.6); moonMat.uniforms.glow.value = glow + (calm ? 0 : .06 * Math.sin(t * 1.3)); mat.uniforms.t.value = t; mat.uniforms.turn.value = look.x; if (on && !shown) { root.visible = true; for (const a of all) if (a.y > 850) a.vy = 0; } shown = on;
      let busy = false;
      for (const a of all) {
        const goal = on ? (calm ? 0 : Math.sin(t * 1.1 + a.i * .8) * 5 + (floaty > .4 ? 70 + Math.sin(t * 1.7 + a.i * 1.9) * 60 : 0)) : 1300 + a.i * 60, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
        if (calm || dt === 0) { a.y = on ? 0 : goal; a.r = 0; a.vy = a.vr = 0; }
        else for (let j = 0; j < n; j++) { const k = on ? 95 - a.i * 4 : 26; a.vy += ((goal - a.y) * k - a.vy * (on ? 10.5 : 9)) * h; a.y += a.vy * h; a.vr += (-a.r * 60 - a.vr * 6) * h; a.r += a.vr * h; }
        a.m.position.set(a.l.x - TITLE_W / 2, a.l.y + a.y, 0); a.m.rotation.set(-.30 - look.y * .10, look.x * .16 + a.r * .6 + (a.moon && !calm ? Math.sin(t * .8) * .22 : 0), a.r * .25); if (a.y < 1250) busy = true;
      }
      root.visible = on || busy;
    },
    // Hold the letters over the same spot on the page, `depth` in front of the camera.
    pin(cam, W, H, sx, sy, depth, turn) {
      if (!root.visible) return;
      const u = 2 * Math.tan(cam.fov * Math.PI / 360) * depth / H, x = box.x + box.w / 2 + (.5 - sx) * W - W / 2, y = box.y + box.h + (.5 - sy) * H - H / 2;
      root.position.set(x * u, -y * u, -depth).applyMatrix4(cam.matrixWorld); root.quaternion.copy(cam.quaternion); root.rotateY(turn); root.scale.setScalar(box.w * u / TITLE_W);
    }
  };
}
