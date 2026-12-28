# Cuts and changes
**Reach for it when** the film goes from one scene to another.

**How it works**
- Most cuts are just cuts. Cut on a movement and nobody notices.
- Use a special change once or twice in a film, when it means something: time passing, a memory, falling asleep, a surprise.
- The best ones match a shape. A round moon becomes a round button. A blink becomes night.
- Quick: .25 to .4 s. Dreamy: .8 to 1.2.
- Sound crosses first. We hear the next place a moment before we see it.

**The parts**
```js
const { W, H, T, TAU, clamp, mix, ease, layer, stamp, glow, rgba, times, range, text } = s;
const A = layer(), B = layer(), hole = layer();
// paints scene a turning into scene b, k from 0 to 1
const change = (c, how, k, a, b) => { a(A); b(B); const e = ease.inOut(k);
  if (how === 'melt') { stamp(c, A); c.globalAlpha = e; stamp(c, B); c.globalAlpha = 1; }
  if (how === 'whip') { const d = W * 1.15, x = -ease.inOut(k) * d, n = 9, fast = Math.sin(k * Math.PI) * 130; c.save(); for (let i = 0; i < n; i += 1) { c.globalAlpha = 1 / (i + 1); const o = (i / (n - 1) - .5) * fast; stamp(c, A, x + o, 0); stamp(c, B, x + d + o, 0); } c.restore(); }
  if (how === 'iris') { stamp(c, A); hole.globalCompositeOperation = 'copy'; stamp(hole, B); hole.globalCompositeOperation = 'destination-in'; hole.beginPath(); hole.arc(W / 2, H / 2, e * Math.hypot(W, H) * .52, 0, TAU); hole.fill(); stamp(c, hole); c.strokeStyle = rgba('#ffe9c0', 1 - k); c.lineWidth = 8; c.beginPath(); c.arc(W / 2, H / 2, e * Math.hypot(W, H) * .52, 0, TAU); c.stroke(); }
  if (how === 'burn') { stamp(c, k < .5 ? A : B); c.globalCompositeOperation = 'lighter'; const v = Math.sin(k * Math.PI); glow(c, W * .8, H * .3, W * .9 * v, '#ff8a3c', v); glow(c, W * .4, H * .6, W * .8 * v, '#ffd08a', v); c.fillStyle = rgba('#fff0d8', v ** 3 * .8); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; } };
const place = (a, b, ball) => (c) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = ball; c.beginPath(); c.arc(W / 2, H / 2, H * .16, 0, TAU); c.fill(); };
const day = place('#5ab4e8', '#ffe0a8', '#ffb52e'), dusk = place('#1c1f4a', '#a8557a', '#fff0d0');
return { draw(c, t) { const i = Math.min(3, Math.floor(t / T * 4)), k = clamp((t / T * 4) % 1), how = ['melt', 'whip', 'iris', 'burn'][i]; change(c, how, k, i % 2 ? dusk : day, i % 2 ? day : dusk); text(c, how, 40, H - 50, { align: 'left', size: 40, color: '#fff' }); }, sound() { return []; } };
```

**What goes wrong**
- A different trick every time. It turns into an advert for the tricks.
- The change is longer than the scene.
