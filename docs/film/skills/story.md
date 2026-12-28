# Story
**Reach for it when** there's more than one shot, a character, or anything over 15 seconds. That's most films.

**How it works**
- One film, one idea. Say it in a sentence with a "but" in it: "He guards the snowman all night, but it won't wake up."
- Hook in the first second and a half. Start with something already moving, or a question. Never a slow fade up from nothing.
- Every scene changes something: a fact, a mood, or how close we are. If nothing changed, cut it.
- Three is the magic number. Do it, do it again bigger, then break the pattern.
- The best moment sits at about 70%, with a beat of quiet right before it. Then let it land for a full second and a half.
- End on a feeling, not on information. A look, one line of words, one last small sound.
- No talking, so everything has to read with the sound off.

**The parts**
```js
// A scene list that keeps its own time. Change one number and everything after it moves.
const SCENES = [{ is: 'arrive', for: 1.2 }, { is: 'notice', for: 1.0 }, { is: 'land', for: 1.4 }];
{ let from = 0; for (const q of SCENES) { q.from = from; from += q.for; } const fit = s.T / from; for (const q of SCENES) { q.from *= fit; q.for *= fit; } }
const scene = (t) => { let q = SCENES[0]; for (const x of SCENES) if (t >= x.from) q = x; return { is: q.is, u: t - q.from, k: s.clamp((t - q.from) / q.for) }; };
// demo: a dot arrives, notices the light, and lands in it
const { W, H, ease, mix, glow, clamp, smooth } = s;
return { draw(c, t) {
  const { is, k } = scene(t); c.fillStyle = '#0c0f2a'; c.fillRect(0, 0, W, H);
  const x = is === 'arrive' ? mix(-.05, .3, ease.out(k)) : is === 'notice' ? .3 : mix(.3, .68, ease.inOut(k)), y = is === 'land' ? .62 - Math.sin(k * Math.PI) * .3 : .62;
  const on = is === 'arrive' ? 0 : is === 'notice' ? smooth(.2, .8, k) : 1;
  c.globalCompositeOperation = 'lighter'; glow(c, W * .68, H * .62, H * .55, '#ff9a3c', .5 * on); glow(c, W * .68, H * .62, H * .16, '#fff0c8', .8 * on); c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#1b2050'; c.fillRect(0, H * .69, W, H); c.fillStyle = '#ff5a86'; c.beginPath(); c.arc(W * x, H * y, H * .06, 0, s.TAU); c.fill();
  s.vignette(c, .5); s.grain(c, .04);
}, sound() { return []; } };
```

**What goes wrong**
- Everything happens at the same speed. Follow something fast with something still.
- The ending is the title card and nothing else. Give the last picture its own little event.
- Too many ideas. Keep the best one, and offer the others as the next video.
