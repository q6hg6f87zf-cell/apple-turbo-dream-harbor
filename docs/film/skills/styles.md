# Looks
**Reach for it when** they name a style, or when the plain version's a bit dull. Pick one and keep it for the whole film.

**How it works**
- A look is three rules: how edges are, how colour's laid down, and how things move.
- **Paper cut-out:** flat shapes, slightly wobbly edges, a real shadow under each layer, paper texture. Moves in small steps, 12 a second.
- **Ink:** one dark line that changes width and wobbles a little every few frames, on cream, with one spot colour.
- **Neon:** black glass, tubes with a white core and a coloured halo, a buzz now and then.
- **Pixels:** draw it tiny, blow it up with hard edges, 12 to 24 colours, moves on whole pixels.
- **Clay:** rounded, thumbprints, soft light, 12 a second.
- **Blueprint:** white lines on blue that draw themselves, with measurements.
- **Old film:** warm, a little shake, dust, corners rounded and dark.
- Never "in the style of" a living artist or a studio. Describe the look itself.

**The parts**
```js
const { W, H, T, TAU, times, range, rand, noise, layer, stamp, rgba, blend, mix, ease, clamp, glow } = s;
const steps = (t, n = 12) => Math.floor(t * n) / n; // moves like something made by hand
// paper: a wobbly shape with a shadow under it, and a sheet of fibres laid over everything
const paper = (c, pts, col, lift = 10, seed = 0) => { const go = () => { c.beginPath(); pts.forEach(([x, y], i) => { const q = pts[(i + 1) % pts.length]; for (let k = 0; k < 6; k += 1) { const u = k / 6, a = mix(x, q[0], u) + noise(i * 3 + u * 4, seed) * 5, b = mix(y, q[1], u) + noise(i * 3 + u * 4, seed + 9) * 5; if (i + k) c.lineTo(a, b); else c.moveTo(a, b); } }); c.closePath(); }; c.save(); c.shadowColor = 'rgba(30,10,30,.42)'; c.shadowBlur = lift * 1.4; c.shadowOffsetY = lift * .8; c.shadowOffsetX = lift * .4; c.fillStyle = col; go(); c.fill(); c.restore(); c.strokeStyle = rgba('#ffffff', .22); c.lineWidth = 2; go(); c.stroke(); };
const fibres = layer(); times(5200, () => { fibres.strokeStyle = rgba(rand() < .5 ? '#ffffff' : '#3a2030', range(.02, .09)); fibres.lineWidth = range(.4, 1.1); const x = range(0, W), y = range(0, H), a = range(0, TAU); fibres.beginPath(); fibres.moveTo(x, y); fibres.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); fibres.stroke(); });
const tiny = layer(W / 6, H / 6); const pixels = (c, paint) => { tiny.save(); tiny.scale(1 / 6, 1 / 6); paint(tiny); tiny.restore(); c.imageSmoothingEnabled = false; c.drawImage(tiny.canvas, 0, 0, W, H); c.imageSmoothingEnabled = true; };
const round = (x, y, r, n = 22) => times(n, (i) => [x + Math.cos(i / n * TAU) * r, y + Math.sin(i / n * TAU) * r]);
const hill = (y, amp, f, p) => [[-40, H + 60], ...times(15, (i) => [i / 14 * (W + 80) - 40, y + Math.sin(i * f + p) * amp]), [W + 40, H + 60]];
return { draw(c, t0) {
  const t = steps(t0); c.fillStyle = '#f7c98a'; c.fillRect(0, 0, W, H);
  paper(c, round(W * .68, mix(H * .62, H * .34, ease.out(t / T)), H * .20), '#ff7a5a', 8, 1); paper(c, round(W * .68, mix(H * .62, H * .34, ease.out(t / T)), H * .15), '#ffb06a', 4, 2);
  paper(c, hill(H * .58, 34, .8, 1), '#c86a86', 12, 3); paper(c, hill(H * .68, 28, 1.1, 3), '#8a4a86', 14, 4);
  const boat = [W * mix(.16, .44, t / T), H * .75 + Math.sin(t * 3) * 9]; c.save(); c.translate(...boat); c.rotate(Math.sin(t * 3 + 1) * .06); paper(c, [[-8, -150], [8, -150], [8, 0], [-8, 0]], '#5a2a3a', 5, 5); paper(c, [[14, -146], [96, -34], [14, -28]], '#fff0d0', 9, 6); paper(c, [[-14, -126], [-74, -34], [-14, -28]], '#ffe0b0', 9, 7); paper(c, [[-104, -8], [110, -8], [74, 46], [-70, 46]], '#e0486a', 12, 8); c.restore();
  paper(c, hill(H * .82 + Math.sin(t * 2) * 5, 15, 1.9, t * 1.6), '#3f4a9a', 16, 9); paper(c, hill(H * .92 - Math.sin(t * 2) * 5, 13, 2.2, -t * 1.3), '#26306e', 18, 10);
  times(3, (i) => { const x = W * (.12 + i * .13) + t * 16, y = H * (.17 + i * .06); paper(c, [[x - 70, y + 16], [x - 46, y - 14], [x - 12, y - 24], [x + 26, y - 18], [x + 64, y + 16]], '#fff4e0', 10, 20 + i); });
  stamp(c, fibres); s.vignette(c, .22);
}, sound() { return []; } };
```

**What goes wrong**
- Half of one look and half of another.
- Texture so strong the picture disappears. Turn it down until you only miss it when it's gone.
