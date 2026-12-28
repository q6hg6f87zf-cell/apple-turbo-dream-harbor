# Shapes, charts and logos
**Reach for it when** they want an intro, a logo, a countdown, a chart, stats, an announcement, or a looping background.

**How it works**
- A grid nobody sees. Pick margins and line everything up to them.
- Two colours and one loud one. The loud one means "look here", so only one thing wears it at a time.
- Numbers count up fast, then slow into the real one. Hold it for a second at least.
- Charts tell the truth. Bars start at zero, sizes match the numbers, and every number is one they gave you. Never make one up.
- Shapes come from somewhere: out of a line, from behind another shape, or grown from a point.
- To loop, everything has to finish a whole number of turns, and the last frame has to lead into the first.

**The parts**
```js
const { W, H, T, TAU, clamp, mix, ease, smooth, text, times, rgba, blend, glow } = s;
const count = (t, at, over, to) => Math.round(to * ease.out(clamp((t - at) / over)));
const ring = (c, x, y, r, w, k, col) => { c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = rgba(col, .16); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); if (k > 0) { c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * k); c.stroke(); } };
// a line that draws itself. pts are [x, y], k is how much of it so far. Hands back the tip.
const trace = (c, pts, k) => { const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), all = len.reduce((a, b) => a + b, 0) * k; let left = all, tip = pts[0]; c.beginPath(); c.moveTo(...pts[0]); for (let i = 0; i < len.length; i += 1) { const q = Math.min(1, left / len[i]); if (q <= 0) break; tip = [mix(pts[i][0], pts[i + 1][0], q), mix(pts[i][1], pts[i + 1][1], q)]; c.lineTo(...tip); left -= len[i]; } c.stroke(); return tip; };
// demo: made-up practice numbers, standing in for theirs
const DATA = [['Mon', 32], ['Tue', 48], ['Wed', 41], ['Thu', 66], ['Fri', 90]], most = 100, L = W * .08, base = H * .80, tall = H * .46;
return { draw(c, t) {
  c.fillStyle = '#12142e'; c.fillRect(0, 0, W, H); c.strokeStyle = rgba('#8f9fe0', .14); c.lineWidth = 1; for (let i = 0; i <= 4; i += 1) { c.beginPath(); c.moveTo(L, base - tall * i / 4); c.lineTo(L + (W * .52) * ease.out(clamp(t * 2 - i * .12)), base - tall * i / 4); c.stroke(); }
  text(c, 'This week', L, H * .16, { align: 'left', font: 'title', size: H * .085, color: '#fff4dc', alpha: smooth(0, .4, t) });
  const step = W * .52 / DATA.length, tops = DATA.map(([, v], i) => [L + step * (i + .5), base - tall * v / most]);
  DATA.forEach(([name, v], i) => { const k = ease.back(clamp((t - .25 - i * .09) / .6)), w = step * .56, h = tall * v / most * k, best = i === 4; c.fillStyle = best ? '#ffb52e' : '#4a57b0'; c.beginPath(); c.roundRect(tops[i][0] - w / 2, base - h, w, Math.max(0, h), [10, 10, 0, 0]); c.fill(); text(c, name, tops[i][0], base + 30, { size: 24, color: '#b9c2ee', alpha: k }); text(c, String(count(t, .25 + i * .09, .7, v)), tops[i][0], base - h - 24, { size: 28, color: best ? '#ffd66e' : '#dfe4ff', alpha: clamp(k) }); });
  c.strokeStyle = '#5cffb0'; c.lineWidth = 5; c.lineJoin = 'round'; const tip = trace(c, tops.map(([x, y]) => [x, y - 62]), ease.inOut(clamp((t - .9) / .7))); if (t > .9) { glow(c, tip[0], tip[1], 40, '#5cffb0', .8); c.fillStyle = '#fff'; c.beginPath(); c.arc(tip[0], tip[1], 7, 0, TAU); c.fill(); }
  const k = ease.inOut(clamp((t - .4) / 1.1)); ring(c, W * .80, H * .5, H * .20, H * .05, .72 * k, '#ff5a86'); text(c, `${count(t, .4, 1.1, 72)}%`, W * .80, H * .5, { font: 'title', size: H * .11, color: '#fff4dc' }); text(c, 'came back', W * .80, H * .80, { size: 28, color: '#b9c2ee', alpha: smooth(1, 1.4, t) });
  s.vignette(c, .3); s.grain(c, .03);
}, sound() { return []; } };
```

**What goes wrong**
- Decoration that looks like data. If it isn't a number, don't draw it like one.
- Everything bounces. Let the hero bounce and the rest slide.
