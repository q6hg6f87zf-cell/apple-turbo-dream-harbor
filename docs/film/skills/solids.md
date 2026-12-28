# Solid things
**Reach for it when** they want something real-looking and solid that isn't one of the cast: a crystal, a ring, a trophy, a planet, a rocket, liquid metal, glass.

**How it works**
- A shader can hold a solid object. Say how far any point is from the surface, and step along until you touch it.
- Build with simple shapes: ball, box, ring, pill. Join them softly with blend() and they look moulded, not glued.
- What it's made of is how it answers light. Matte: soft shading only. Metal: mostly reflection, tinted. Glass and gems: bright edges, a sharp shine, and colour from inside.
- Turn it slowly and light it from the side and behind. A bright edge against a dark background sells it.
- Half size, and 60 steps at most.

**The parts**
```js
const { W, H, T, TAU, shader, layer, stamp, glow, times, range, mix, ease, clamp } = s;
// only what's between the braces of thing() needs to change. p3 is a point, and it hands back how far away the surface is.
const solid = (thing, look) => { const one = thing.replace(/\s*\n\s*/g, ' '); return shader(`
  vec3 ro = vec3(0., .10, 4.3), rd = normalize(vec3(p, -1.75)); float a = 0., d = 0.; vec3 q = ro; float hit = 0.; mat2 ry = rot(t * .55 + .4), rx = rot(.35 + .12 * sin(t * .7));
  #define THING(P, OUT) { vec3 P3 = P; P3.yz = rx * P3.yz; P3.xz = ry * P3.xz; vec3 p3 = P3; ${one} OUT = dist; }
  for (int i = 0; i < 60; i++) { q = ro + rd * a; THING(q, d) if (d < .0012) { hit = 1.; break; } a += d * .85; if (a > 7.) break; }
  alpha = 0.;
  if (hit > .5) { alpha = 1.; float dx, dy, dz, d0; THING(q, d0) THING(q + vec3(.0015, 0., 0.), dx) THING(q + vec3(0., .0015, 0.), dy) THING(q + vec3(0., 0., .0015), dz) vec3 n = normalize(vec3(dx, dy, dz) - d0);
    vec3 sun = normalize(vec3(-.55, .65, .55)); float lit = max(dot(n, sun), 0.), edge = pow(1. - max(dot(n, -rd), 0.), 3.), shine = pow(max(dot(reflect(rd, n), sun), 0.), 60.); vec3 r = reflect(rd, n);
    float ao; THING(q + n * .12, ao) ao = clamp(ao / .12, .25, 1.);
    vec3 room = mix(vec3(.05, .06, .16), vec3(.55, .62, 1.), smoothstep(-.2, .9, r.y)); room += vec3(1.7, 1.25, .8) * smoothstep(.75, .95, dot(r, sun)); room += vec3(.9, .25, .6) * smoothstep(.55, 1., -r.x) * .7;
    ${look} }`, W / 2, H / 2); };
// demo: a gem held in a gold ring
const gem = solid(`
  vec3 g = abs(p3); float crystal = max(dot(g, normalize(vec3(1., .72, 0.))), max(dot(g, normalize(vec3(.5, .72, .866))), g.y * .8)) - .52; 
  float band = length(vec2(length(p3.xy) - 1.02, p3.z)) - .075; float claw = length(vec2(length(p3.yz) - .80, p3.x)) - .035;
  float dist = min(crystal, min(band, claw));`, `
  vec3 o = q; o.yz = rx * o.yz; o.xz = ry * o.xz; float isGold = step(.775, length(o)) ;
  vec3 gold = vec3(1., .66, .24) * (room * 1.15 + lit * .5) * ao + shine * 1.2; vec3 deep = pal(dot(n, vec3(.6, .3, .8)) + o.y * .5, vec3(.30, .12, .48), vec3(.30, .16, .38), vec3(1.), vec3(.0, .25, .45));
  vec3 jewel = deep * (.55 + lit * .7) + room * (.20 + edge * .9) + shine * 1.8 + vec3(.6, .3, 1.) * edge * .5; col = mix(jewel, gold, isGold);`);
const dust = times(70, () => ({ x: range(0, W), y: range(0, H), z: range(.2, 1), p: range(0, TAU) }));
return { draw(c, t) {
  const g = c.createRadialGradient(W * .5, H * .5, 10, W * .5, H * .5, W * .6); g.addColorStop(0, '#3a2468'); g.addColorStop(1, '#080616'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; glow(c, W * .5, H * .5, H * .62, '#7a4cff', .45); c.globalCompositeOperation = 'source-over';
  stamp(c, gem(t), 0, 0, W, H); c.globalCompositeOperation = 'lighter'; for (const q of dust) glow(c, q.x + Math.sin(t * .6 + q.p) * 20, (q.y - t * 24 * q.z + H) % H, 3 + q.z * 6, '#d8c0ff', .5 * (.5 + .5 * Math.sin(t * 3 + q.p))); c.globalCompositeOperation = 'source-over';
  s.bloom(c, .6); s.vignette(c, .45); s.grain(c, .04);
}, sound() { return []; } };
```

**What goes wrong**
- Lit from the front, so it looks like a sticker. Move the light round to the side.
- Too many shapes, and the phone gives up. Six at most.
