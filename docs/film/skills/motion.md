# Motion
**Reach for it when** something moves like a slide in a presentation.

**How it works**
- Before a big move, a small one the other way. After it, a little overshoot, then settle.
- Fast things stretch along the way they're going, and squash when they land. Keep the volume: wider means shorter.
- Parts arrive late. The body stops, then the arm, then the antenna.
- Never start two things on the same frame. Stagger by .05 to .12 seconds.
- Arcs, not straight lines.
- Hold still sometimes. Half a second of nothing makes the next move twice as big.
- Quick is .15 to .3 s, normal .4 to .7, grand 1 to 2.

**The parts**
```js
const { W, H, T, TAU, clamp, mix, ease, smooth, times, range, layer, stamp, glow, rgba } = s;
// a spring you can ask about any moment: 0 to 1, overshooting and settling
const spring = (k, bounce = 5, speed = 3) => (k <= 0 ? 0 : 1 - Math.exp(-bounce * k) * Math.cos(speed * TAU * k * .5));
// the same move, a little later, for whatever trails behind
const late = (f, t, by) => f(Math.max(0, t - by));
const squash = (c, x, y, q, paint) => { c.save(); c.translate(x, y); c.scale(1 + q * .5, 1 - q); paint(c); c.restore(); }; // y is the ground it stands on
// demo: crouch, leap, land, settle
const jump = (t) => { const u = t % 2.2; if (u < .45) return { h: 0, q: .30 * ease.out(u / .45) }; if (u < 1.15) { const k = (u - .45) / .7; return { h: 4 * k * (1 - k), q: -.24 * Math.abs(1 - 2 * k) }; } const k = (u - 1.15) / .8; return { h: 0, q: .42 * Math.exp(-5 * k) * Math.cos(k * 14) }; };
const puffs = times(16, () => ({ a: range(-1, 1), v: range(.5, 1), r: range(10, 26) }));
return { draw(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff9e6b'); g.addColorStop(1, '#ffd7a0'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#b8543f'; c.fillRect(0, H * .76, W, H);
  const j = jump(t), y0 = H * .78, R = H * .13, y = y0 - j.h * H * .42, trail = late((q) => jump(q).h, t, .09);
  c.fillStyle = rgba('#5a1f28', .45 * (1 - j.h * .7)); c.beginPath(); c.ellipse(W / 2, y0 + 6, R * (1.15 - j.h * .5), R * .16, 0, 0, TAU); c.fill();
  const u = t % 2.2 - 1.15; if (u > 0 && u < .7) for (const p of puffs) { const k = u / .7; c.fillStyle = rgba('#ffe9cc', .7 * (1 - k)); c.beginPath(); c.arc(W / 2 + p.a * R * 2.4 * ease.out(k), y0 - p.v * 34 * ease.out(k), p.r * (.5 + k), 0, TAU); c.fill(); }
  squash(c, W / 2, y, j.q, () => { const b = c.createRadialGradient(-R * .35, -R * 1.4, R * .1, 0, -R, R * 1.15); b.addColorStop(0, '#ffb3c8'); b.addColorStop(.5, '#ff4f7a'); b.addColorStop(1, '#a81f52'); c.fillStyle = b; c.beginPath(); c.arc(0, -R, R, 0, TAU); c.fill(); c.strokeStyle = '#7a1740'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -R * 1.95); const bend = (j.h - trail) * 260; c.quadraticCurveTo(4, -R * 2.4, bend * .6 + 10, -R * 2.75 + Math.abs(bend) * .2); c.stroke(); c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(bend * .6 + 10, -R * 2.85 + Math.abs(bend) * .2, 15, 0, TAU); c.fill(); c.fillStyle = '#2a0818'; for (const e of [-1, 1]) { c.beginPath(); c.ellipse(e * R * .3 + 6, -R * 1.08 - j.h * 8, 9, 15, 0, 0, TAU); c.fill(); } });
  s.vignette(c, .25); s.grain(c, .04);
}, sound() { return []; } };
```

**A ball, a stone, anything that falls**
- Work the path out once in setup as a list of pieces: roll along the flat at a steady speed until its middle is past the edge, then fall with h = .5 * g * u * u while it keeps the speed it had sideways, until its bottom touches the next surface. Then a bounce a third as high, then a smaller one, then roll again. Write down the time of every landing: the squash, the dust, the camera's bump and the sound all use the same list.
- Turn it by how far it's gone: angle = distance / radius. Paint the marks on it turning, and the shine on top of that, not turning.
- Check the numbers: is its bottom ever below the surface under it? Then it's cutting through.

**What goes wrong**
- Everything eases in and out the same way. Mix them: snap in, drift out.
- It never stops wobbling. A spring has to die down.
