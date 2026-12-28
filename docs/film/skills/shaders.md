# Shaders
**Reach for it when** you want sky, cloud, water, fire, aurora, lava, silk, liquid, or anything that flows and fills the screen.

**How it works**
- A shader answers one question for every point: what colour is it here, now? Think in soft shapes, never in lines.
- Noise pushed through more noise is what makes smoke, marble and water look alive. Push it with time and it flows.
- Build it in steps: a shape between 0 and 1, sharpened with smoothstep, then coloured with mix.
- Paint it at half size. Nobody can tell, and it's four times as fast.
- Every number needs a decimal point. No loops over 60 steps.

**The parts**
```js
const { W, H, T, shader, stamp, mix, ease, smooth } = s;
// one shader, three things worth keeping: flow() for anything liquid, a sea that recedes, and a sun that lights both
const sea = shader(`
  float hz = .50; vec3 sun = vec3(1.0, .62, .30); vec2 sp = vec2(.18, u_sun);
  float y = uv.y - hz; float d = length(vec2(p.x - sp.x, p.y - sp.y));
  // sky: two colours, then clouds that catch the light underneath
  vec3 sky = mix(vec3(.98, .50, .34), vec3(.16, .20, .46), smoothstep(0., .48, y));
  vec2 q = vec2(p.x * 1.4 + t * .03, y * 5.2); float cl = smoothstep(.42, .88, fbm(q + fbm(q * 1.7 - t * .04) * 1.3));
  sky = mix(sky, mix(vec3(.36, .20, .42), vec3(1.0, .68, .46), exp(-2.4 * d)), cl * .85);
  sky += sun * exp(-7. * d) * .9 + vec3(1., .9, .7) * smoothstep(.105, .098, d);
  // sea: the closer to the line, the smaller the waves
  float z = 1. / max(.004, -y); vec2 w = vec2(p.x * z * .55, z * .9 + t * .9);
  float wave = fbm(w) * .6 + noise(w * 3.1 + t) * .3; float tilt = (wave - .45) * (.10 + .25 * -y);
  vec3 water = mix(vec3(.05, .12, .26), vec3(.72, .36, .34), exp(5. * y) * .9) * (.72 + .5 * wave);
  float path = exp(-pow((p.x - sp.x + tilt * 1.6) / (.05 + .42 * -y), 2.)); water += sun * path * smoothstep(.46, .80, wave) * 1.7;
  col = y > 0. ? sky : water; col = mix(col, vec3(.98, .58, .40), .55 * exp(-70. * abs(y)));
  col = pow(col, vec3(.95));`, W / 2, H / 2);
return { draw(c, t) { stamp(c, sea(t, { u_sun: mix(.10, .16, ease.inOut(t / T)) }), 0, 0, W, H); s.bloom(c, .4); s.vignette(c, .4); s.grain(c, .05); }, sound() { return []; } };
```

**What goes wrong**
- Rainbow soup. Mix between two or three chosen colours.
- It crawls or flickers. Slow time right down: t * .03, not t.
