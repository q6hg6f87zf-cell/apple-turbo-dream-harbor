/** Two finished films. They play in practice, where nobody's thinking, and the first one shows Grok how good is good. */
export const CONSTELLATION = String.raw`const { W, H, T, TAU, rand, range, times, noise, clamp, mix, smooth, ease, hsl, rgba, glow, layer, stamp, shader } = s;
const cx = W / 2, cy = H / 2, R = Math.min(W, H);
const BEAT = 60 / 96;
// far away: slow clouds of colour, painted by a shader
const sky = shader(${"`"}
  vec2 q = p * 1.5 + vec2(t * .03, -t * .02);
  float a = fbm(q + fbm(q * 1.7 + t * .05));
  float b = fbm(q * 2.3 - t * .04 + 9.);
  col = mix(vec3(.012, .014, .05), vec3(.10, .05, .30), smoothstep(.25, .85, a));
  col += vec3(.02, .20, .34) * smoothstep(.45, .95, b) * .8;
  col += vec3(.55, .16, .34) * pow(smoothstep(.55, 1., a * b * 2.3), 2.);
  col *= 1. - .55 * dot(p, p) + u_kick * .10;
${"`"}, W / 2, H / 2);
const stars = times(520, () => ({ x: range(0, W), y: range(0, H), r: range(.4, 1.5), p: range(0, TAU), d: range(.15, 1) }));
// three shells of points round a shared middle, each tilted its own way
const HUES = [190, 268, 328, 38];
const dots = times(300, (i) => {
  const k = i % 3, u = range(-1, 1), a = range(0, TAU), rr = [.23, .35, .47][k] * R * range(.88, 1.1);
  const f = Math.sqrt(1 - u * u);
  return { x: Math.cos(a) * f * rr, y: u * rr, z: Math.sin(a) * f * rr, k, h: HUES[(k + (rand() < .22 ? 1 : 0)) % 4] + range(-14, 14), r: range(1.1, 3.4), p: range(0, TAU), born: .1 + (rr / R) * 2.1 + range(0, .5) };
});
// who's joined to whom never changes, so the lines hold steady while everything turns
const ties = [];
dots.forEach((a, i) => dots.map((b, j) => [j, (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2]).filter(([j]) => j > i).sort((m, n) => m[1] - n[1]).slice(0, 3).forEach(([j, d]) => { if (d < (R * .17) ** 2) ties.push({ i, j, p: range(0, 1), v: range(.25, .7), on: rand() < .34 }); }));
const trail = layer();
const core = times(4, (i) => ({ r: R * (.052 + i * .026), a: range(0, TAU), v: (i % 2 ? -1 : 1) * range(.5, 1.2), n: 2 + i }));
return {
  draw(c, t) {
    const beat = t / BEAT, kick = Math.exp(-((beat % 2) * BEAT) * 5) * smooth(1.2, 2, t);
    const open = ease.expo(clamp((t - .1) / 2.6)), out = 1 - smooth(T - .9, T, t);
    c.globalCompositeOperation = 'source-over';
    stamp(c, sky(t, { u_kick: kick }), 0, 0, W, H);
    for (const q of stars) { const tw = .5 + .5 * Math.sin(t * (1 + q.d * 2) + q.p); c.fillStyle = rgba('#dfe8ff', (.12 + .6 * tw * q.d) * open); const x = (q.x + t * 7 * q.d) % W; c.fillRect(x, q.y, q.r, q.r); }
    // the camera drifts, and leans in on the beat
    const ay = t * .34 + .5 * Math.sin(t * .21), ax = .34 + .2 * Math.sin(t * .27), zoom = (.72 + .28 * open) * (1 + kick * .035);
    const [sy, ky, sx, kx] = [Math.sin(ay), Math.cos(ay), Math.sin(ax), Math.cos(ax)];
    const at = dots.map((d) => {
      const g = ease.back(clamp((t - d.born) / .9)), br = 1 + .05 * Math.sin(t * 1.3 + d.p) + kick * .05 * (d.k + 1);
      const x0 = d.x * g * br, y0 = d.y * g * br, z0 = d.z * g * br;
      const x1 = x0 * ky + z0 * sy, z1 = z0 * ky - x0 * sy, y1 = y0 * kx - z1 * sx, z2 = z1 * kx + y0 * sx;
      const f = 1 / (1.55 - z2 / R);
      return { x: cx + x1 * f * zoom * 1.5, y: cy + y1 * f * zoom * 1.5, f, g: clamp(g), near: clamp((z2 / R + .5)) };
    });
    // long exposures: the last frame fades instead of being wiped
    trail.globalCompositeOperation = 'destination-out'; trail.fillStyle = 'rgba(0,0,0,.11)'; trail.fillRect(0, 0, W, H);
    trail.globalCompositeOperation = 'lighter';
    dots.forEach((d, i) => { const q = at[i]; if (q.g > .02) { trail.fillStyle = hsl(d.h, 95, 62, .30 * q.near); trail.beginPath(); trail.arc(q.x, q.y, d.r * q.f * .8, 0, TAU); trail.fill(); } });
    c.globalCompositeOperation = 'lighter';
    stamp(c, trail);
    for (const l of ties) {
      const a = at[l.i], b = at[l.j], v = Math.min(a.g, b.g) * (.05 + .3 * a.near * b.near) * out;
      if (v < .012) continue;
      const g = c.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, hsl(dots[l.i].h, 90, 66, v)); g.addColorStop(1, hsl(dots[l.j].h, 90, 66, v));
      c.strokeStyle = g; c.lineWidth = .7 + a.near * .8; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      if (l.on) { const k = (l.p + t * l.v) % 1; glow(c, mix(a.x, b.x, k), mix(a.y, b.y, k), 7 * a.f, '#ffffff', v * 2.4 * Math.sin(k * Math.PI)); }
    }
    dots.map((d, i) => [d, at[i]]).sort((m, n) => m[1].near - n[1].near).forEach(([d, q]) => {
      if (q.g < .02) return;
      const col = hsl(Math.round(d.h / 6) * 6, 95, 62), pulse = .75 + .25 * Math.sin(t * 2.2 + d.p) + kick * .6;
      glow(c, q.x, q.y, d.r * q.f * 9 * pulse, col, (.16 + .5 * q.near) * out);
      c.fillStyle = rgba('#ffffff', (.35 + .65 * q.near) * out); c.beginPath(); c.arc(q.x, q.y, d.r * q.f * .85, 0, TAU); c.fill();
    });
    // rings going out on every other beat
    for (let k = 0; k < 4; k += 1) { const age = t - 1.25 - (Math.floor((t - 1.25) / (BEAT * 2)) - k) * BEAT * 2; if (t < 1.25 || age < 0 || age > 3 || age > t - 1.2) continue; const e = ease.out(age / 3); c.strokeStyle = hsl(200 + k * 30, 90, 70, .34 * (1 - e) * out); c.lineWidth = 2.4 * (1 - e) + .3; c.beginPath(); c.ellipse(cx, cy, e * R * .72, e * R * .72 * (.55 + .25 * Math.sin(ax)), ay * .2, 0, TAU); c.stroke(); }
    // the heart of it
    const hot = open * (1 + kick * .55);
    glow(c, cx, cy, R * .30 * hot, '#3b66ff', .34 * out); glow(c, cx, cy, R * .15 * hot, '#ff7ad8', .5 * out); glow(c, cx, cy, R * .062 * hot, '#ffffff', out);
    for (const r of core) { c.strokeStyle = rgba('#dfe9ff', (.26 + kick * .5) * open * out); c.lineWidth = 1.3; for (let k = 0; k < r.n; k += 1) { const a = r.a + t * r.v + (k * TAU) / r.n; c.beginPath(); c.arc(cx, cy, r.r * hot, a, a + (TAU / r.n) * .62); c.stroke(); } }
    c.globalCompositeOperation = 'source-over';
    s.bloom(c, .7 + kick * .5); s.vignette(c, .55); s.grain(c, .05);
    if (out < 1) { c.fillStyle = rgba('#02030a', 1 - out); c.fillRect(0, 0, W, H); }
  },
  sound() {
    const n = [{ at: 0, play: 'rise', for: 1.25, vol: .5, note: 'A2' }, { at: 1.25, play: 'boom', vol: .8, for: 2.4 }, { at: 1.25, play: 'sparkle', vol: .7 }];
    const CH = [['A2', 'E3', 'A3', 'C4', 'B4'], ['F2', 'C3', 'A3', 'C4', 'E4'], ['C3', 'G3', 'E4', 'B4', 'D4'], ['G2', 'D3', 'B3', 'D4', 'A4']];
    for (let b = 0; b * BEAT < T; b += 1) {
      const at = 1.25 + b * BEAT; if (at > T - .3) break; const ch = CH[Math.floor(b / 4) % 4];
      if (b % 4 === 0) { n.push({ at, play: 'pad', note: ch[1], for: BEAT * 4.4, vol: .6, pan: -.3 }, { at, play: 'pad', note: ch[3], for: BEAT * 4.4, vol: .5, pan: .3 }, { at, play: 'bass', note: ch[0], for: BEAT * 2, vol: .6 }); }
      if (b % 2 === 0) n.push({ at, play: 'kick', vol: .8 }); else n.push({ at, play: 'clap', vol: .3 });
      for (const o of [0, .5]) n.push({ at: at + o * BEAT, play: 'hat', vol: o ? .5 : .25, pan: .3 });
      for (let q = 0; q < 4; q += 1) n.push({ at: at + (q * BEAT) / 4, play: 'pluck', note: ch[1 + ((b * 3 + q * 2) % 4)], for: .4, vol: .26 + .1 * (q === 0), pan: Math.sin(b + q) * .7 });
    }
    return n;
  },
};`;
export const MOONRISE = String.raw`const { W, H, T, TAU, range, times, noise, fbm, clamp, mix, smooth, ease, blend, rgba, glow, layer, stamp, shader, text } = s;
const R = Math.min(W, H), sea = H * .74;
const sky = shader(${"`"}
  float y = uv.y;
  col = mix(vec3(.36, .13, .22), vec3(.05, .05, .19), smoothstep(.24, .62, y));
  col = mix(col, vec3(.008, .012, .055), smoothstep(.5, 1., y));
  // curtains of aurora
  for (int i = 0; i < 3; i++) {
    float f = float(i), x = p.x * (1.3 + f * .5) + f * 3.1;
    float w = fbm(vec2(x + t * .07, f + t * .05)) * .5 + .5 * sin(x * 1.7 + t * .23 + f * 2.);
    float base = .56 + .09 * f + .10 * w;
    float band = smoothstep(base - .02, base + .015, y) * exp(-(y - base) * (6.5 - f));
    float ray = .55 + .45 * noise(vec2(x * 13. + w * 4., t * .5 + f));
    vec3 k = mix(vec3(.10, .95, .62), vec3(.52, .26, .98), clamp((y - base) * 4.2, 0., 1.));
    col += k * band * ray * (.50 - f * .10) * u_on;
  }
${"`"}, W / 2, H / 2);
const stars = times(380, () => ({ x: range(0, W), y: range(0, H * .66), r: range(.5, 1.8), p: range(0, TAU), v: range(1, 4) }));
// the moon, painted once: seas, craters, and light falling off to one side
const mr = R * .2, moon = layer(mr * 2.2, mr * 2.2);
{ const m = mr * 1.1; moon.beginPath(); moon.arc(m, m, mr, 0, TAU); moon.clip(); const g = moon.createRadialGradient(m - mr * .35, m - mr * .35, mr * .1, m, m, mr * 1.25); g.addColorStop(0, '#f6e8cf'); g.addColorStop(.55, '#dcc3a0'); g.addColorStop(1, '#6f5560'); moon.fillStyle = g; moon.fillRect(0, 0, m * 2, m * 2);
  const step = Math.max(1.5, mr / 120); for (let y = 0; y < m * 2; y += step) for (let x = 0; x < m * 2; x += step) { const v = fbm(x / mr * 1.8 + 4, y / mr * 1.8, 2, 5); if (v > .02) { moon.fillStyle = rgba('#54424f', clamp(v * 1.9, 0, .5)); moon.fillRect(x, y, step + .5, step + .5); } }
  times(46, () => { const a = range(0, TAU), d = Math.sqrt(range(0, .9)) * mr, r = mr * range(.012, .085), x = m + Math.cos(a) * d, y = m + Math.sin(a) * d; moon.fillStyle = 'rgba(90,70,72,.26)'; moon.beginPath(); moon.arc(x, y, r, 0, TAU); moon.fill(); moon.strokeStyle = 'rgba(255,250,235,.5)'; moon.lineWidth = r * .16; moon.beginPath(); moon.arc(x + r * .08, y + r * .08, r, .2, 2.6); moon.stroke(); }); }
// ridges, each a little darker and a little closer, with trees on the near ones
const ridges = times(5, (k) => { const l = layer(W * 1.3, H * .5), base = H * (.12 + k * .035), amp = H * (.12 - k * .012), col = blend('#3a2a5e', '#04050f', Math.pow(k / 4, .7));
  const y = (x) => base + noise(x / W * (2.2 + k * .9) + k * 9.3, k) * amp + noise(x / W * 9 + k, k * 3) * amp * .22;
  l.fillStyle = col; l.beginPath(); l.moveTo(0, H); for (let x = 0; x <= W * 1.3; x += 4) l.lineTo(x, y(x)); l.lineTo(W * 1.3, H); l.fill();
  if (k > 1) times(60 + k * 45, () => { const x = range(0, W * 1.3), h = H * range(.02, .045) * (.45 + k * .22), b = y(x) + 4; l.fillStyle = blend(col, '#000005', range(0, .5)); for (let q = 0; q < 4; q += 1) { const w = h * .34 * (1 - q * .2), yy = b - h * q * .23; l.beginPath(); l.moveTo(x - w, yy); l.lineTo(x, yy - h * .44); l.lineTo(x + w, yy); l.fill(); } });
  return { l, k }; });
const snow = times(190, () => ({ x: range(0, W), y: range(0, H), z: range(.25, 1), p: range(0, TAU) }));
const words = ['MOON', 'SQUAD'];
return {
  draw(c, t) {
    const rise = ease.out(clamp((t - .2) / 5.4)), my = mix(sea + mr * 1.15, H * .3, rise), mx = W * .5 + Math.sin(t * .1) * 6, on = smooth(1.4, 4.5, t);
    stamp(c, sky(t, { u_on: on }), 0, 0, W, H);
    for (const q of stars) { const v = .25 + .75 * Math.pow(.5 + .5 * Math.sin(t * q.v + q.p), 2); c.fillStyle = rgba('#fff6e6', v * .85); c.beginPath(); c.arc(q.x, q.y, q.r * .6, 0, TAU); c.fill(); if (q.r > 1.6) glow(c, q.x, q.y, q.r * 7, '#bcd4ff', v * .5); }
    // one falls
    { const a = (t - 3.4) / .8; if (a > 0 && a < 1) { const x = mix(W * .84, W * .3, a), y = mix(H * .06, H * .24, a), g = c.createLinearGradient(x, y, x + W * .16, y - H * .053); g.addColorStop(0, rgba('#ffffff', Math.sin(a * Math.PI))); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + W * .16, y - H * .053); c.stroke(); glow(c, x, y, 20, '#ffffff', Math.sin(a * Math.PI)); } }
    c.globalCompositeOperation = 'lighter'; glow(c, mx, my, mr * 4.2, '#ff9a5a', .30); glow(c, mx, my, mr * 2.3, '#ffe2b0', .42); c.globalCompositeOperation = 'source-over';
    stamp(c, moon, mx - mr * 1.1, my - mr * 1.1);
    for (const { l, k } of ridges) { const drift = (t / T - .5) * W * .035 * (k + 1), y = sea - H * .2 + k * H * .012 + (1 - ease.out(clamp(t / 2.4))) * (30 + k * 26); stamp(c, l, -W * .15 + drift, y); if (k < 4) { const g = c.createLinearGradient(0, y + H * .12, 0, y + H * .3); g.addColorStop(0, 'rgba(120,90,150,0)'); g.addColorStop(1, rgba('#8a6aa8', .17)); c.fillStyle = g; c.fillRect(0, y + H * .12, W, H * .2); } }
    // light on the water
    c.fillStyle = '#04050f'; c.fillRect(0, sea + H * .06, W, H); c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i += 1) { const k = i / 70, y = sea + H * .065 + k * k * H * .2, w = R * (.05 + k * .3) * (.55 + .45 * Math.sin(i * 1.7 + t * (2.6 - k))), a = (.42 * (1 - k)) * rise; c.fillStyle = rgba('#ffd9a0', a); c.fillRect(mx - w / 2 + Math.sin(i * 2.3 + t * 1.4) * 14 * k, y, w, 1.2 + k * 2.2); }
    c.fillStyle = rgba('#37f0a8', .045 * on); c.fillRect(0, sea + H * .06, W, H); c.restore();
    for (const q of snow) { const x = ((q.x + Math.sin(t * .8 + q.p) * 22 * q.z - t * 16 * q.z) % W + W) % W, y = (q.y + t * 58 * q.z) % H; glow(c, x, y, 2.2 + q.z * 5, '#ffffff', .28 + .5 * q.z); }
    words.forEach((w, i) => [...w].forEach((ch, j) => { const k = clamp((t - 3 - i * .32 - j * .085) / .8), e = ease.back(k), sz = R * .175; if (k <= 0) return; const gap = sz * .82, x = W / 2 + (j - (w.length - 1) / 2) * gap, y = H * .53 + i * sz * 1.02 + (1 - e) * 60; text(c, ch, x, y + sz * .05, { font: 'fun', size: sz, color: '#1a0a22', alpha: k * .7 }); text(c, ch, x, y, { font: 'fun', size: sz, color: blend('#fff3d6', '#ffb347', j / w.length), alpha: k, glow: 22 * (1 - k) + 6, glowColor: '#ff9a3a' }); }));
    text(c, 'the porch light is on', W / 2, H * .53 + R * .335, { font: 'hand', size: R * .072, color: '#ffe9c4', alpha: smooth(5, 6, t) });
    s.bloom(c, .5); s.vignette(c, .5); s.grain(c, .05);
    const f = Math.max(1 - smooth(0, .7, t), smooth(T - .7, T, t)); if (f > 0) { c.fillStyle = rgba('#02030a', f); c.fillRect(0, 0, W, H); }
  },
  sound() {
    const n = [{ at: 0, play: 'wind', for: T, vol: .5 }, { at: 0, play: 'drone', note: 'D2', for: T, vol: .6 }, { at: 3, play: 'boom', vol: .55, for: 2.6 }, { at: 3.4, play: 'sparkle', vol: .8 }, { at: 1.7, play: 'rise', note: 'D3', for: 1.3, vol: .3 }];
    [['D3', 'A3', 'F4'], ['A#2', 'F3', 'D4'], ['F3', 'C4', 'A4'], ['C3', 'G3', 'E4']].forEach((ch, i) => ch.forEach((note, k) => n.push({ at: i * 2.5, play: k ? 'strings' : 'pad', note, for: 2.9, vol: .5, pan: (k - 1) * .5 })));
    ['A4', 'D5', 'F5', 'E5', 'D5', 'A4', 'C5', 'D5', 'A5', 'G5', 'F5', 'D5'].forEach((note, i) => n.push({ at: .6 + i * .78, play: i % 3 ? 'keys' : 'bell', note, for: 1.2, vol: .42, pan: Math.sin(i) * .5 }));
    return n;
  },
};`;
