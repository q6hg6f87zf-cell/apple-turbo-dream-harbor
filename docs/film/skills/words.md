# Words on screen
**Reach for it when** there's a title, a name, a quote, a caption, lyrics they wrote, or an invitation.

**How it works**
- Few and big. Seven words at once is the most. A second and a half on screen, plus a third of a second for each word.
- Spelled exactly as they gave it. Check it letter by letter.
- Always use max, at 88% of the width. On a phone, put a long title on two lines.
- One font for the big words and one for the small. title or fun to shout, serif for a feeling, hand for a whisper, type for a memory.
- They need something quiet behind them. If it's busy, darken it or give the letters a shadow.
- Letters arrive one after another, .04 to .09 s apart. They leave faster than they came, or all at once.
- Words belong to the scene: lit by its light, landing on its beat.

**The parts**
```js
const { W, H, T, TAU, clamp, mix, ease, smooth, text, layer, stamp, blend, rgba, glow, times, range, noise } = s;
// letter by letter, spaced by their real widths, and never wider than the picture lets them be
const letters = (c, str, x, y, o, each) => { let size = o.size; const probe = layer(8, 8); const wide = (z) => [...str].map((ch) => (ch === ' ' ? z * .34 : text(probe, ch, -999, -999, { ...o, size: z, max: 0 }) + z * (o.gap ?? .02))); let w = wide(size), all = w.reduce((a, b) => a + b, 0); if (all > (o.max ?? W * .88)) { size *= (o.max ?? W * .88) / all; w = wide(size); all = w.reduce((a, b) => a + b, 0); } let at = x - all / 2; [...str].forEach((ch, i) => { if (ch !== ' ') each(ch, at + w[i] / 2, y, i, size); at += w[i]; }); };
// demo: three ways in. Drop, wipe, and written by hand.
const back = layer(); { const g = back.createRadialGradient(W * .5, H * .4, 20, W * .5, H * .5, W * .7); g.addColorStop(0, '#6a2f5e'); g.addColorStop(1, '#150a26'); back.fillStyle = g; back.fillRect(0, 0, W, H); } const line = layer(W, H);
return { draw(c, t) {
  stamp(c, back);
  letters(c, 'STAY A WHILE', W / 2, H * .36, { size: H * .22, font: 'title' }, (ch, x, y, i, z) => { const k = clamp((t - .1 - i * .06) / .6); if (!k) return; const e = ease.back(k); text(c, ch, x, y + z * .05 - (1 - e) * 80, { font: 'title', size: z, color: '#12061e', alpha: k * .6 }); text(c, ch, x, y - (1 - e) * 80, { font: 'title', size: z, color: blend('#fff4dc', '#ffb25a', i / 11), alpha: k }); });
  // a wipe: draw it on its own layer, then rub out what hasn't arrived yet, with a soft edge
  line.clearRect(0, 0, W, H); text(line, 'the fire is still going', W / 2, H * .62, { font: 'serif', size: H * .085, color: '#ffd9e6', max: W * .8 }); const k = ease.inOut(clamp((t - .7) / .9)), ex = mix(-W * .1, W * 1.1, k), m = line.createLinearGradient(ex - W * .12, 0, ex, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)'); line.globalCompositeOperation = 'destination-out'; line.fillStyle = m; line.fillRect(ex - W * .12, 0, W * 2, H); line.globalCompositeOperation = 'source-over'; stamp(c, line);
  const say = 'come as you are'; text(c, say.slice(0, Math.floor(clamp((t - 1.1) / .8) * say.length)), W * .5, H * .78, { font: 'hand', size: H * .075, color: '#ffb0c8' });
  c.globalCompositeOperation = 'lighter'; const gx = mix(-W * .2, W * 1.2, clamp((t - 1.3) / .7)); c.globalAlpha = .5; glow(c, gx, H * .36, H * .3, '#ffffff', .35); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  s.bloom(c, .3); s.vignette(c, .4); s.grain(c, .05);
}, sound() { return []; } };
```

**What goes wrong**
- Glow on everything until it can't be read. Dark edge first, glow second.
- Words across somebody's face. Move the camera, not the words.
