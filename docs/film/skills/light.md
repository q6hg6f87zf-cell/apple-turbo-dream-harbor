# Light
**Reach for it when** it looks cheap. Light fixes that faster than anything else.

**How it works**
- Start dark, then add light on purpose. One main light with a direction, one weak light of the opposite colour, and a thin bright edge on whatever matters.
- Warm against cool. A warm lamp in a blue night beats any amount of extra detail.
- Everything agrees about where the light is: highlights on that side, shadows falling the other way, and longer when the light's low.
- Glow is seasoning. One thing glows a lot, a few glow a little, the rest don't.
- Light that lives: fire flickers in two speeds, screens hum, the moon doesn't move.
- Never pure black or pure white over a big area. Shadows are dark blue or plum, highlights are cream.
- Times of day, as sky top, sky low, light: dawn #2b3a67 #f2a07b #ffd9b0. Noon #3f8fd6 #bfe3f5 #fffbe8. Golden #5a4a8a #ff9d5c #ffc777. Dusk #1c1f4a #a8557a #ff8f6b. Night #050818 #1d2a5c #a9c4ff.

**The parts**
```js
const { W, H, T, TAU, times, range, noise, layer, stamp, glow, rgba, blend, mix, clamp } = s;
// a dark room you cut lights out of. Paint the scene in full light first, then lay this over it.
const dark = layer();
const night = (c, colour, lights) => { dark.globalCompositeOperation = 'source-over'; dark.fillStyle = colour; dark.fillRect(0, 0, W, H); dark.globalCompositeOperation = 'destination-out'; for (const l of lights) { glow(dark, l.x, l.y, l.r, '#ffffff', l.a); glow(dark, l.x, l.y, l.r * .5, '#ffffff', l.a); } c.save(); c.globalCompositeOperation = 'multiply'; stamp(c, dark); c.globalCompositeOperation = 'lighter'; for (const l of lights) glow(c, l.x, l.y, l.r * .8, l.col, l.a * .28); c.restore(); };
const flicker = (t, p = 0) => .86 + .10 * noise(t * 3, p) + .10 * noise(t * 11, p + 7);
// light coming in through a window: slanted, soft and full of dust
const shaft = (c, x, y, w, len, lean, colour, a) => { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i += 1) { const q = w * (1 - i * .065), g = c.createLinearGradient(x, y, x + lean, y + len); g.addColorStop(0, rgba(colour, a * .085)); g.addColorStop(1, rgba(colour, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(x - q / 2, y); c.lineTo(x + q / 2, y); c.lineTo(x + q * .9 + lean, y + len); c.lineTo(x - q * .9 + lean, y + len); c.fill(); } c.restore(); };
// demo: a cabin wall, a lantern and moonlight
const wall = layer(); times(15, (i) => { const y = i * H / 13, col = blend('#a8764a', '#7c5230', range(0, 1)); const g = wall.createLinearGradient(0, y, 0, y + H / 13); g.addColorStop(0, blend(col, '#ffe0b0', .25)); g.addColorStop(.3, col); g.addColorStop(1, blend(col, '#2a1408', .65)); wall.fillStyle = g; wall.fillRect(0, y, W, H / 13); times(9, () => { wall.strokeStyle = rgba('#2a1408', range(.1, .35)); wall.lineWidth = range(.6, 1.8); wall.beginPath(); const yy = y + range(6, H / 13 - 4), x = range(0, W); wall.moveTo(x, yy); wall.bezierCurveTo(x + 80, yy + range(-4, 4), x + 160, yy + range(-4, 4), x + 260, yy); wall.stroke(); }); });
const dust = times(90, () => ({ x: range(0, 1), y: range(0, 1), p: range(0, TAU) }));
return { draw(c, t) {
  stamp(c, wall); const lx = W * .30 + Math.sin(t * 1.3) * 10, ly = H * .52, f = flicker(t);
  c.strokeStyle = '#1a0f0a'; c.lineWidth = 5; c.beginPath(); c.moveTo(W * .30, 0); c.lineTo(lx, ly - 70); c.stroke(); c.fillStyle = '#2a1a12'; c.beginPath(); c.roundRect(lx - 34, ly - 70, 68, 18, 6); c.roundRect(lx - 38, ly + 48, 76, 18, 6); c.fill(); c.fillStyle = rgba('#ffdf9a', .9); c.beginPath(); c.roundRect(lx - 28, ly - 52, 56, 100, 14); c.fill();
  night(c, '#39427e', [{ x: lx, y: ly, r: H * .72 * f, a: 1, col: '#ff9a3c' }, { x: W * .86, y: H * .75, r: H * .42, a: .5, col: '#7fa4ff' }]);
  shaft(c, W * .74, -10, W * .13, H * 1.1, W * .16, '#a9c4ff', 1);
  c.globalCompositeOperation = 'lighter'; glow(c, lx, ly, 130 * f, '#ffd08a', .9); for (const d of dust) { const y = (d.y + t * .02) % 1, x = W * (.70 + d.x * .3); glow(c, x + Math.sin(t + d.p) * 12, y * H, 5, '#cfe0ff', .5 * (.5 + .5 * Math.sin(t * 2 + d.p))); } c.globalCompositeOperation = 'source-over';
  s.bloom(c, .45); s.vignette(c, .55); s.grain(c, .05);
}, sound() { return []; } };
```

**What goes wrong**
- Everything is bright, so nothing is. Turn the rest down instead of turning the hero up.
- The bloom hides the drawing. If you can't read the shape, halve it.
