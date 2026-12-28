# Making somebody new
**Reach for it when** they want their own character: a pet, a monster, a mascot, a blob with feelings.

**How it works**
- Start from one shape you'd know in silhouette. Round is friendly, square is steady, pointy is trouble.
- Two or three colours. One odd detail people will remember.
- Feelings live in the eyes: how open, where they look, how the lids tilt. Blink every three seconds or so, and before a big look.
- Weight sells it. The body dips when a foot lands and rises when it passes.
- Legs and arms bend at a joint. Work out the knee from the hip and the foot, and it always looks right.
- They notice before they act: eyes first, then the head, then the body.

**The parts**
```js
const { W, H, T, TAU, clamp, mix, ease, smooth, noise, glow, rgba, blend, times, range } = s;
// where the knee goes, given the hip, the foot and two bone lengths
const bend = (ax, ay, bx, by, l1, l2, way = 1) => { const d = Math.min(l1 + l2 - .01, Math.hypot(bx - ax, by - ay)), a = Math.atan2(by - ay, bx - ax), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [ax + Math.cos(a + k * way) * l1, ay + Math.sin(a + k * way) * l1]; };
const limb = (c, a, k, b, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...a); c.lineTo(...k); c.lineTo(...b); c.stroke(); };
const blink = (t, p = 0) => { const u = (t + p) % 3.1; return u < .16 ? Math.abs(u - .08) / .08 : 1; };
// an eye: open 0 to 1, looking -1 to 1 each way, lid tilts for cross (+) or sad (-)
const eye = (c, x, y, r, open, lx, ly, lid = 0, skin = '#fff') => { c.save(); c.beginPath(); c.ellipse(x, y, r, r * Math.max(.06, open) * 1.12, 0, 0, TAU); c.clip(); c.fillStyle = '#fffdf6'; c.fillRect(x - r, y - r * 1.2, r * 2, r * 2.4); c.fillStyle = '#1c1430'; c.beginPath(); c.arc(x + lx * r * .42, y + ly * r * .42, r * .52, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + lx * r * .42 - r * .18, y + ly * r * .42 - r * .2, r * .16, 0, TAU); c.fill(); if (lid) { c.fillStyle = skin; c.translate(x, y - r * 1.12); c.rotate(lid * .45); c.fillRect(-r * 1.6, -r, r * 3.2, r * (1 + Math.abs(lid) * .55)); } c.restore(); };
// demo: a mossy little somebody out for a walk, who notices a firefly
const tufts = times(46, () => ({ a: range(-2.9, -.24), r: range(.9, 1.06), l: range(10, 30) }));
return { draw(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b3a4a'); g.addColorStop(1, '#4f8a6a'); c.fillStyle = g; c.fillRect(0, 0, W, H); const gy = H * .84; c.fillStyle = '#1c3a30'; c.fillRect(0, gy, W, H); times(60, () => 0); for (let i = 0; i < 70; i += 1) { const x = ((i * 97 - t * 190) % (W + 80) + W + 80) % (W + 80) - 40, h = 14 + (i * 53) % 30; c.fillStyle = i % 2 ? '#2c5a42' : '#234a38'; c.beginPath(); c.moveTo(x - 5, gy + 4); c.lineTo(x + 6, gy - h); c.lineTo(x + 9, gy + 4); c.fill(); }
  const R = H * .17, p = t * 7.5, bob = Math.abs(Math.sin(p)) * 14, x = W * .44, y = gy - R * 1.75 - bob, col = '#7fb84a', dark = '#3f6e2a', fx = x + R * 2.5 + Math.sin(t * 2.3) * 40, fy = y - R * .9 + Math.sin(t * 3.7) * 34, see = smooth(.3, .9, t);
  c.fillStyle = rgba('#0c1f18', .4); c.beginPath(); c.ellipse(x, gy + 6, R * 1.1, 12, 0, 0, TAU); c.fill();
  const leg = (side, ph, shade) => { const hx = x + side * R * .3, hy = y + R * .72, k = (p + ph) % TAU, swing = Math.cos(k), up = Math.max(0, Math.sin(k)); const f = [hx + swing * R * .55, gy - up * 34]; limb(c, [hx, hy], bend(hx, hy, f[0], f[1], R * .56, R * .56, -1), f, R * .19, shade); c.fillStyle = shade; c.beginPath(); c.ellipse(f[0] + 10, f[1], R * .2, R * .11, 0, 0, TAU); c.fill(); };
  leg(.6, Math.PI, dark);
  c.save(); c.translate(x, y); c.rotate(Math.sin(p) * .035 + see * -.06); c.scale(1 + Math.sin(p * 2) * .02, 1 - Math.sin(p * 2) * .02); c.strokeStyle = dark; c.lineWidth = 6; c.lineCap = 'round'; for (const q of tufts) { c.beginPath(); c.moveTo(Math.cos(q.a) * R * .95, Math.sin(q.a) * R * .95); c.lineTo(Math.cos(q.a) * (R * q.r + q.l) + Math.sin(t * 5 + q.a * 4) * 4 - 6, Math.sin(q.a) * (R * q.r + q.l)); c.stroke(); }
  const b = c.createRadialGradient(-R * .3, -R * .45, R * .1, 0, 0, R * 1.1); b.addColorStop(0, '#c4ea7a'); b.addColorStop(.55, col); b.addColorStop(1, dark); c.fillStyle = b; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
  const lx = clamp((fx - x) / 300) * see + .2, ly = clamp((fy - y) / 200, -1, 1) * see, o = blink(t, 1.4) * (.8 + .35 * see); eye(c, R * .12, -R * .16, R * .23, o, lx, ly, 0, col); eye(c, R * .64, -R * .16, R * .20, o, lx, ly, 0, col);
  c.strokeStyle = '#2a4a1c'; c.lineWidth = 5; c.beginPath(); c.arc(R * .4, R * .22, R * .17, .15, Math.PI - .15); c.stroke(); c.fillStyle = rgba('#ff8f8a', .5); c.beginPath(); c.ellipse(R * -.1, R * .2, 15, 9, 0, 0, TAU); c.fill(); c.restore();
  leg(-.1, 0, '#5a9436');
  c.globalCompositeOperation = 'lighter'; glow(c, fx, fy, 95, '#ffe06a', .6); glow(c, fx, fy, 20, '#ffffff', 1); c.globalCompositeOperation = 'source-over'; s.bloom(c, .3); s.vignette(c, .4); s.grain(c, .04);
}, sound() { return []; } };
```

**What goes wrong**
- The feet slide. Match the ground speed to the stride.
- It copies somebody famous. Change the shape, the colours and the odd detail until it's clearly theirs.
