# Particles
**Reach for it when** you need snow, embers, sparks, dust, confetti, fireworks, magic, smoke, a swarm, or just air.

**How it works**
- Know why they're there. Air (20 to 60, slow, barely seen), weather (150 to 400), or an event (a burst that lasts a second).
- Work out where each one is from the time, not from the last frame. Then nothing drifts and everything can be placed.
- Sizes vary a lot: many small, a few medium, one or two big and blurred right by the lens.
- They slow down in air, fall in curves, and fade before they vanish. Give each its own life, from 0 to 1.
- Three kinds of depth: small sharp and slow far away, normal in the middle, big soft and fast up close.
- The light in the scene lights them too.

**The parts**
```js
const { W, H, T, TAU, times, range, pick, noise, clamp, mix, glow, rgba, hsl, ease } = s;
// one bang: made once, then asked where everything is at any moment after it
const burst = (n, o = {}) => times(n, () => { const a = range(o.from ?? 0, o.to ?? TAU), v = range(.35, 1) * (o.speed ?? 420); return { x: Math.cos(a) * v, y: Math.sin(a) * v, life: range(.6, 1) * (o.life ?? 1.4), r: range(.6, 1) * (o.size ?? 5), p: range(0, 9) }; });
const each = (list, u, o, paint) => { for (const q of list) { const k = u / q.life; if (k <= 0 || k >= 1) continue; const d = o.drag ?? 2.2, go = (1 - Math.exp(-d * u)) / d; paint(q.x * go + noise(u * 2, q.p) * (o.stir ?? 0), q.y * go + .5 * (o.fall ?? 300) * u * u, k, q); } };
// a steady stream of the same thing: smoke, embers, bubbles
const stream = (n, life) => times(n, (i) => ({ i, off: i / n * life, life, a: range(-1, 1), p: range(0, 99), r: range(.6, 1.2) }));
const flow = (list, t, paint) => { for (const q of list) { const k = ((t + q.off) % q.life) / q.life; paint(k, q); } };
// demo: fireworks over a fire
const shots = [[.1, .30, .30, 38], [.75, .70, .24, 330], [1.25, .47, .32, 190]].map(([at, x, y, h]) => ({ at, x, y, h, bits: burst(130, { speed: 560, life: 1.7, size: 4 }) }));
const embers = stream(60, 3.2), smoke = stream(18, 4);
return { draw(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#060920'); g.addColorStop(1, '#2a1838'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  for (const q of shots) { const u = t - q.at; if (u < 0) continue; glow(c, W * q.x, H * q.y, H * .8, hsl(q.h, 90, 60), .5 * Math.exp(-u * 4)); each(q.bits, u, { fall: 120, drag: 2.6 }, (x, y, k, b) => { const px = W * q.x + x, py = H * q.y + y, a = (1 - k * k) * (k > .6 ? .5 + .5 * Math.sin(u * 60 + b.p) : 1), l = .05 * (1 - k); c.strokeStyle = hsl(q.h + b.p * 5, 95, 70, a); c.lineWidth = 2.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px - b.x * l, py - b.y * l); c.stroke(); glow(c, px, py, b.r * 3.4, hsl(q.h, 95, 65), a * .8); }); }
  const fx = W * .5, fy = H * .93; glow(c, fx, fy, H * .5, '#ff6a1f', .55 + .1 * noise(t * 7));
  flow(smoke, t, (k, q) => { c.globalCompositeOperation = 'source-over'; glow(c, fx + q.a * 30 + noise(k * 2, q.p) * 160 * k, fy - 60 - k * H * .7, 50 + k * 190, '#4a3a5e', .16 * Math.sin(k * Math.PI)); }); c.globalCompositeOperation = 'lighter';
  flow(embers, t, (k, q) => glow(c, fx + q.a * 60 + noise(k * 3, q.p, t * .2) * 260 * k, fy - ease.out(k) * H * .75, 7 * q.r * (1 - k * .6), k < .3 ? '#ffe9a0' : '#ff7a2a', (1 - k) * (.6 + .4 * Math.sin(t * 20 + q.p))));
  c.globalCompositeOperation = 'source-over'; s.bloom(c, .6); s.vignette(c, .4); s.grain(c, .04);
}, sound() { return []; } };
```

**What goes wrong**
- Evenly spread dots, all one size. Nature clumps.
- Thousands of them, and a slow phone. 400 with good sizes beats 4,000.
