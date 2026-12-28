# Places
**Reach for it when** the film happens somewhere: hills, a city, a street, a room, a forest, the moon.

**How it works**
- Five layers: sky, far, middle, where it happens, and something near the lens. Paint each once, wide, and slide them.
- Air gets in the way. Far things are paler, bluer and softer, and a little fog between layers separates them.
- Break every straight line. Roofs sag, hills have two sizes of bumps, trees lean.
- Put signs of life in it: a lit window, smoke, footprints, a sign, one crooked fence post.
- The ground has a texture, and it's brighter where the light lands.
- Weather is free atmosphere: rain means reflections, snow means quiet, wind means everything leans the same way.

**The parts**
```js
const { W, H, T, TAU, times, range, rand, pick, noise, layer, stamp, glow, rgba, blend, mix, clamp } = s;
const wide = W * 1.5, street = H * .74;
// demo: a wet street at night. Each row of buildings is closer, darker and has bigger windows.
const rows = times(3, (k) => { const l = layer(wide, street); let x = -20; while (x < wide) { const w = W * range(.05, .10) * (1 + k * .5), h = street * range(.35, .72) * (1 - k * .12), col = blend('#34407c', '#0b0d22', k / 2 * .9 + .1); l.fillStyle = col; l.fillRect(x, street - h, w + 1, h); if (rand() < .4) l.fillRect(x + w * .3, street - h - 30, 5, 30); const u = 9 + k * 7; for (let yy = street - h + u; yy < street - u * 2; yy += u * 1.9) for (let xx = x + u * .7; xx < x + w - u; xx += u * 1.6) if (rand() < .34) { l.fillStyle = rgba(pick(['#ffd08a', '#ffb45e', '#ffe9c0', '#9fd0ff']), range(.35, .95)); l.fillRect(xx, yy, u * .8, u * 1.05); } x += w + range(-4, 14); } const g = l.createLinearGradient(0, street * .4, 0, street); g.addColorStop(0, 'rgba(120,90,170,0)'); g.addColorStop(1, rgba('#c0608a', .34 - k * .12)); l.globalCompositeOperation = 'source-atop'; l.fillStyle = g; l.fillRect(0, 0, wide, street); return l; });
const signs = times(5, (i) => ({ x: W * (.12 + i * .2), y: street * range(.50, .70), w: range(50, 110), h: range(24, 60), col: ['#ff4f8a', '#4fe0ff', '#ffb52e', '#8a6bff', '#5cffb0'][i], p: range(0, 9) }));
const rain = times(170, () => ({ x: range(0, W), y: range(0, H), z: range(.4, 1) })), top = layer(W, street);
return { draw(c, t) {
  // everything above the street goes on one layer, so the wet road can show it again upside down
  const g = top.createLinearGradient(0, 0, 0, street); g.addColorStop(0, '#0b0f30'); g.addColorStop(1, '#7a3f78'); top.fillStyle = g; top.fillRect(0, 0, W, street);
  rows.forEach((l, k) => stamp(top, l, -W * .2 - (t / T - .5) * W * .05 * (k + 1), 0));
  top.globalCompositeOperation = 'lighter'; for (const q of signs) { const on = noise(t * 6, q.p) > -.42 ? 1 : .25; glow(top, q.x, q.y, 170, q.col, .55 * on); top.strokeStyle = q.col; top.globalAlpha = on; top.lineWidth = 5; top.strokeRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h); top.globalAlpha = 1; } top.globalCompositeOperation = 'source-over';
  stamp(c, top); c.fillStyle = '#0a0b1e'; c.fillRect(0, street, W, H - street);
  c.save(); c.globalAlpha = .62; for (let y = 0; y < H - street; y += 4) { const off = Math.sin(y * .22 + t * 3) * (1 + y * .035) + noise(y * .1, t * 1.4) * 9; c.drawImage(top.canvas, 0, (street - 4 - y * 1.7) * top.canvas.height / street, top.canvas.width, 5 * top.canvas.height / street, off, street + y, W, 4.6); } c.restore();
  const f = c.createLinearGradient(0, street, 0, H); f.addColorStop(0, 'rgba(8,8,26,.05)'); f.addColorStop(1, 'rgba(6,6,20,.88)'); c.fillStyle = f; c.fillRect(0, street, W, H);
  for (const q of rain) { const y = (q.y + t * 1500 * q.z) % (H + 60) - 30, x = (q.x - t * 160 * q.z % W + W) % W; c.strokeStyle = rgba('#cfe0ff', .10 + .26 * q.z); c.lineWidth = 1 + q.z; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 * q.z, y - 46 * q.z); c.stroke(); }
  s.bloom(c, .55); s.vignette(c, .45); s.grain(c, .05);
}, sound() { return []; } };
```

**What goes wrong**
- Layers all the same darkness, so they melt together. Squint: you should still see each one.
- Stars showing through a hill. Paint back to front, always.
