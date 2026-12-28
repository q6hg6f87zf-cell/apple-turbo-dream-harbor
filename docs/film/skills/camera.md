# Camera
**Reach for it when** the picture feels flat, or like a slideshow. Nearly always.

**How it works**
- Pick the size of the shot by what matters. Wide for where, middle for what, close for feeling.
- One move a shot, with a reason: push in to feel more, pull out to show more, slide to find something. Ease it at both ends.
- Things far away barely move. Things close go fast. That difference is what makes depth, so give every layer a distance.
- Eyes sit on the upper third line. Leave room in front of whoever's moving or looking.
- On a phone, stack people front to back instead of side by side. Two characters side by side will always get cut off.
- Something soft and dark in a near corner makes any shot deeper.

**The parts**
```js
const { W, H, T, mix, clamp, ease, noise, layer, stamp, times, range, rand, blend, rgba, glow } = s;
// far: 0 is the horizon and never moves, 1 is where the action is, 2 is right by the lens
const view = { x: 0, y: 0, zoom: 1, roll: 0 };
const through = (c, far, paint) => { c.save(); const z = 1 + (view.zoom - 1) * far; c.translate(W / 2, H / 2); c.rotate(view.roll); c.scale(z, z); c.translate(-W / 2 - view.x * far, -H / 2 - view.y * far); paint(c); c.restore(); };
const handheld = (t, k = 1) => { view.x += noise(t * .7, 1) * 10 * k; view.y += noise(t * .8, 9) * 8 * k; view.roll = noise(t * .5, 5) * .008 * k; };
// out of focus: shrink it, then stretch it back
const blurred = (l, by = 10) => { const m = layer(l.w / by, l.h / by); m.imageSmoothingQuality = 'high'; m.drawImage(l.canvas, 0, 0, l.w / by, l.h / by); return { canvas: m.canvas, w: l.w, h: l.h }; };
// demo: a forest you slide through, with a soft branch by the lens
const wood = times(5, (k) => { const l = layer(W * 1.8, H); times(k === 4 ? 3 : 26 - k * 5, () => { const x = range(0, W * 1.8), w = H * range(.004, .010) * (1 + k * 1.3); const g = l.createLinearGradient(x - w, 0, x + w, 0); const col = blend('#8a7f9e', '#0b1020', Math.sqrt(k / 4)); g.addColorStop(0, blend(col, '#ffd9a0', .25 * (1 - k / 5))); g.addColorStop(.4, col); g.addColorStop(1, blend(col, '#000008', .4)); l.fillStyle = g; l.beginPath(); l.moveTo(x - w * 1.3, H); l.lineTo(x - w * .7, 0); l.lineTo(x + w * .7, 0); l.lineTo(x + w * 1.3, H); l.fill(); if (k < 4) times(5, () => { const y = range(H * .05, H * .7), d = rand() < .5 ? -1 : 1; l.strokeStyle = col; l.lineWidth = w * range(.2, .5); l.beginPath(); l.moveTo(x, y); l.quadraticCurveTo(x + d * w * 6, y - w * 2, x + d * w * range(8, 18), y - w * range(5, 12)); l.stroke(); }); }); return k === 4 ? blurred(l, 14) : l; });
return { draw(c, t) {
  const k = ease.inOut(t / T); view.x = mix(-160, 160, k); view.y = 0; view.zoom = mix(1, 1.12, k); handheld(t);
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#24385f'); g.addColorStop(.7, '#c08a72'); g.addColorStop(1, '#2a2540'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter'; glow(c, W * .6 - view.x * .1, H * .5, H * .7, '#ffcf8a', .7); c.globalCompositeOperation = 'source-over';
  wood.forEach((l, i) => { through(c, .3 + i * .5, () => stamp(c, l, -W * .4, 0, l.w, l.h)); if (i < 4) { c.fillStyle = rgba('#e8b48c', .10); c.fillRect(0, 0, W, H); } });
  s.bloom(c, .5); s.vignette(c, .5); s.grain(c, .05);
}, sound() { return []; } };
```

**What goes wrong**
- The camera and the subject both move all the time. Let one of them hold still.
- A layer runs out and its edge shows. Paint it 1.4 to 1.8 times as wide as the picture, and check both ends of the move.
