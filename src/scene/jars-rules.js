// @ts-nocheck
// Firefly Jars, without any of the drawing: what lifts, what tips, and who gets caught. No clock and no picture of its own, so the
// tests can play it a few thousand times and the scene only has to draw what this says. One unit is one metre, and Georgie's about
// three quarters of one. Up's up, and `tilt` above nothing means the right side's higher.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;

/** The quickest he can ever go up, in metres a second. GAME_TIME in lib/home/bag.ts goes by this, so if it changes, that has to. */
export const TOP = 6;
/** From the middle of the plank to where there isn't any more of it, and to where a jar hangs. */
export const END = 1.12, JAR = 1.5;
/** How long a shooting star holds him steady, and how long a moth sits about. */
export const STEADY = 6, SITS = 4.5;
/** What he goes past, and how high each one starts. */
export const PLACES = [[0, 'porch'], [22, 'trees'], [62, 'clouds'], [125, 'lights'], [205, 'stars'], [300, 'moon'], [360, 'past']];
export const placeAt = (y) => PLACES.reduce((n, p, i) => (y >= p[0] ? i : n), 0);
/** How hard it is by now, 0 to 1, and how new he is to it: for the first stretch the plank forgives nearly anything. */
const hard = (y) => clamp(y / 260, 0, 1), fresh = (y) => clamp(1 - y / 45, 0, 1);

export function begin({ wide = 3.1, up = 7.4, down = 5, rand = Math.random } = {}) {
  const w = { t: 0, y: 0, v: 0, top: 0, L: 2.4, R: 2.4, tilt: 0, turn: 0, x: 0, go: 0, flies: [], moths: [], star: null, nextStar: 48, gust: null, nextGust: 16, steady: 0, level: 0, sat: [], state: 'on', begun: false, id: 0, side: 1, run: 0, caught: 0, loops: 0, wide, up, down, rand, air: 0, spawn: 0, mothIn: 4 };
  // The first few are waiting for him, some each side, near enough to reach.
  for (const s of [1, -1]) group(w, s, 3, s * Math.min(2, wide - .9), 2.3 + (s > 0 ? 0 : .5), true);
  group(w, 1, 3, Math.min(1.7, wide - 1), 5, true); group(w, -1, 3, -Math.min(1.9, wide - 1), 5.6, true);
  return w;
}
/** A few fireflies that keep together. They come in from the edge, or from up above, and settle round a spot. */
function group(w, s, n, hx, hy, here = false) {
  const r = w.rand, from = here ? 0 : r() < .6 ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r() * .8, d = n < 2 ? 0 : .26 + r() * .36, x = clamp(hx + Math.cos(a) * d, -w.wide + .15, w.wide - .15), y = hy + Math.sin(a) * d;
    w.flies.push({ id: w.id++, hx: x, hy: y, x: from === 1 ? s * (w.wide + .6 + r()) : x, y: from === 2 ? w.y + w.up + .6 + r() : y, p: r() * TAU, q: r() * TAU, far: .1 + r() * .16, old: 0, side: s, vx: 0, vy: 0 });
  }
}
const inside = (poly, x, y) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) on = !on; } return on; };
/** Whose jar: whichever side of him they were on. */
const sideOf = (x) => (x < 0 ? -1 : 1);
/** More at once is worth more each: that's what makes a big loop worth the bother. */
export const worth = (n) => 1 + Math.min(.6, Math.max(0, n - 1) * .1);

/** A loop's been closed. Everything in it is caught, whatever it is. They're handed over to fly to their jars, and `arrive` counts each in. */
export function scoop(w, poly) {
  if (w.state !== 'on') return { flies: [], moths: [], star: false, both: false };
  const got = w.flies.filter((f) => inside(poly, f.x, f.y)), bad = w.moths.filter((m) => !m.left && inside(poly, m.x, m.y)), star = Boolean(w.star && inside(poly, w.star.x, w.star.y));
  w.flies = w.flies.filter((f) => !got.includes(f)); w.moths = w.moths.filter((m) => !bad.includes(m));
  const n = got.length, each = worth(n), sides = new Set(got.map((f) => sideOf(f.x)));
  for (const f of got) { f.side = sideOf(f.x); f.worth = each; } for (const m of bad) m.side = sideOf(m.x);
  if (star) { w.star = null; w.steady = STEADY; }
  if (n || bad.length || star) { w.begun = true; w.loops++; } w.caught += n;
  return { flies: got, moths: bad, star, both: sides.size === 2 };
}
/** One's reached its jar. */
export function arrive(w, side, much = 1) { if (w.state !== 'on') return; if (side < 0) w.L = Math.min(26, w.L + much); else w.R = Math.min(26, w.R + much); }
/** And a moth's landed on one. They're heavier than they look. */
export function perch(w, side) { if (w.state === 'on') w.sat.push({ side, t: SITS }); }

/** A bit of time goes by. Gives back what happened in it, by name. */
export function step(w, dt) {
  const out = [], r = w.rand, h = hard(w.y); w.t += dt;
  if (w.state !== 'on') return out;
  // ---- what's in the jars ----
  // They doze off, quicker the higher it is. Nothing starts till he's caught his first.
  if (w.begun) { const k = .066 + .052 * h, c = .05 + .05 * h; w.L = Math.max(0, w.L - (w.L * k + c) * dt); w.R = Math.max(0, w.R - (w.R * k + c) * dt); }
  for (const s of w.sat) s.t -= dt; if (w.sat.some((s) => s.t <= 0)) { w.sat = w.sat.filter((s) => s.t > 0); out.push('off'); }
  const all = w.L + w.R, heavy = (s) => w.sat.reduce((n, m) => n + (m.side === s ? 3.2 : 0), 0);
  // ---- up ----
  const was = w.y, flat = Math.abs(w.tilt) < .1 && w.begun && all > 3; w.level = flat ? Math.min(1, w.level + dt / 5) : Math.max(0, w.level - dt * 1.6);
  const dim = w.begun ? clamp(1 - all / 2.4, 0, 1) : 0, want = !w.begun ? 0 : clamp((4 * all / (all + 9) - .5 - 1.5 * dim) * (1 + .45 * w.level) * (1 - .35 * Math.min(1, Math.abs(w.tilt) * 2)), -2, TOP);
  w.v += (want - w.v) * (1 - Math.exp(-dt * 1.7)); w.y = Math.max(0, w.y + w.v * dt); w.top = Math.max(w.top, w.y);
  if (placeAt(w.y) > placeAt(was) && w.y >= w.top) out.push('place');
  // ---- and over ----
  const lift = (w.R - heavy(1)) - (w.L - heavy(-1)), pull = lift / (1 + all * .055);
  if (w.y > 62 && !w.gust && (w.nextGust -= dt) <= 0) { w.gust = { s: r() < .5 ? -1 : 1, t: 0, big: .5 + .5 * h }; out.push('wind'); }
  let blow = 0; if (w.gust) { w.gust.t += dt; const g = w.gust.t; blow = g > 1.1 ? w.gust.s * w.gust.big * Math.sin(Math.min(1, (g - 1.1) / 1.7) * Math.PI) : 0; if (g > 2.8) { w.gust = null; w.nextGust = 11 + r() * 8 - 4 * h; } }
  // In the dark there's nothing holding it up, so it starts to wander about.
  w.air += dt * (1.5 + dim * 1.4); const wander = Math.sin(w.air * 1.3) * .05 + Math.sin(w.air * 2.9 + 1) * .03 + dim * dim * (1.6 * Math.sin(w.air * .8) + 1.5 * Math.sign(w.x || w.tilt || 1));
  if (w.steady > 0) { w.steady = Math.max(0, w.steady - dt); if (!w.steady) out.push('loose'); w.turn += (-w.tilt * 26 - w.turn * 8) * dt; }
  else w.turn += (pull * (.56 - .18 * fresh(w.y)) + blow * 2.1 + wander * 1.2 - w.x * (1.4 + .6 * h) - Math.sin(w.tilt) * (7.6 - .6 * h + 2.4 * fresh(w.y)) * (1 - .45 * dim) - w.turn * 2.2) * dt;
  w.tilt = clamp(w.tilt + w.turn * dt, -1.1, 1.1);
  // He's on one wheel. He pedals for the middle as hard as he can, and past a certain slope that isn't hard enough.
  const own = clamp(-w.x * 5.2 - w.go * 3.1, -1.95, 1.95); w.go += (-Math.sin(w.tilt) * 6.4 + own) * dt; w.go *= Math.exp(-dt * .5); w.x += w.go * dt;
  if (w.steady > 0) { w.x *= Math.exp(-dt * 3); w.go *= Math.exp(-dt * 4); }
  // Both jars out and back where he started: that's the end of that one, too.
  if (w.begun && all < .6 && w.y < .05) { w.state = 'over'; w.home = true; out.push('over'); return out; }
  if (Math.abs(w.x) > END) { w.state = 'over'; out.push('over'); return out; }
  // ---- who's about ----
  const quick = .55 + .6 * h;
  for (const f of w.flies) {
    f.p += dt * (1.1 + f.far * 3) * quick * 1.5; f.q += dt * .83 * quick * 1.5; f.old += dt; const tx = f.hx + Math.cos(f.p) * f.far * 1.6 + Math.sin(f.q * 2.3) * .1, ty = f.hy + Math.sin(f.p * 1.27 + f.q) * f.far * 1.5; const k = 1 - Math.exp(-dt * (f.old < 1.6 ? 2.6 : 5)), ox = f.x, oy = f.y;
    f.x += (tx - f.x) * k + blow * dt * .9; f.y += (ty - f.y) * k; f.vx = (f.x - ox) / dt; f.vy = (f.y - oy) / dt; f.hx = clamp(f.hx + blow * dt * .5, -w.wide + .1, w.wide - .1); if (f.hy < w.y + w.up) f.hy -= dt * .1;
  }
  const low = w.y - w.down; w.flies = w.flies.filter((f) => f.y > low && f.old < 40); w.moths = w.moths.filter((m) => m.y > low && m.old < 26);
  // There's always somebody to catch. Mostly it takes turns which side, and the higher he is the less it can be trusted to.
  w.spawn -= dt; const seen = w.flies.filter((f) => f.hy < w.y + w.up).length, ahead = w.flies.length;
  if (w.spawn <= 0 && (seen < 10 || ahead < 13) && ahead < 20) {
    const left = w.flies.filter((f) => f.hx < 0).length, lean = left / Math.max(1, ahead); w.side = r() < .68 - .2 * h ? (lean > .5 ? 1 : -1) : r() < .5 ? 1 : -1;
    const n = 1 + Math.floor(r() * 3.4) + (r() < .22 ? 2 : 0), soon = seen < 7, hy = w.y + (soon ? -1 + r() * 5.5 : w.up * .7 + r() * 4.5);
    group(w, w.side, n, w.side * (.75 + r() * Math.max(.3, w.wide - 1.35)), hy); w.spawn = soon ? .25 : .5;
  }
  if (w.y > 24) { w.mothIn -= dt; if (w.mothIn <= 0 && w.moths.length < 1 + Math.round(h * 2.4)) { const s = r() < .5 ? -1 : 1, near = w.flies.filter((f) => f.hy > w.y && f.hy < w.y + w.up), at = near.length && r() < .55 ? near[Math.floor(r() * near.length)] : null; w.moths.push({ id: w.id++, x: s * (w.wide + .9), y: w.y + 1 + r() * 5, hx: at ? at.hx : s * (.6 + r() * (w.wide - 1)), hy: at ? at.hy + .3 : w.y + 1.5 + r() * 5, p: r() * TAU, old: 0 }); w.mothIn = 3.4 + r() * 4 - 1.6 * h; if (w.moths.length === 1 && !w.metMoth) { w.metMoth = true; out.push('moth'); } } }
  for (const m of w.moths) { m.old += dt; m.p += dt * 1.25; const k = 1 - Math.exp(-dt * 1.3); m.x += (m.hx + Math.sin(m.p * .9) * .6 - m.x) * k + blow * dt * .5; m.y += (m.hy + Math.sin(m.p * 1.9) * .32 - m.y) * k; }
  if (!w.star && w.y > 30 && (w.nextStar -= dt * (w.y > 45 ? 1.9 : 3)) <= 0) { const s = r() < .5 ? -1 : 1; w.star = { s, k: 0, x0: -s * (w.wide + 1.2), y0: w.up * (.62 + r() * .25), x: -s * (w.wide + 1), y: w.y + 5 }; w.nextStar = 46 + r() * 16; out.push('star'); }
  if (w.star) { const s = w.star; s.k += dt / (4.4 - .8 * h); s.x = s.x0 + s.s * (w.wide + 1.2) * 2 * s.k; s.y = w.y + s.y0 - 2.6 * s.k * s.k; if (s.k > 1) w.star = null; }
  return out;
}
/** How far along the plank he is before it's worth worrying, 0 to 1. */
export const danger = (w) => clamp((Math.abs(w.x) / END - .32) / .5, 0, 1);
