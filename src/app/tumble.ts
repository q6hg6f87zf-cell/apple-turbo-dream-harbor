import { closest, leap, type Perch } from "../lib/home/roam";
import { between, TURN, type Felt, type Pull, type Side } from "../lib/home/tilt";
import type { Feeling, Pose, Roamer } from "../scene/roam.js";
import type { Move } from "../scene/mini.js";
import type { motes } from "./motes";

/**
 * What the phone does to Georgie. Tip it and he digs in, loses it, goes over the edge of whatever he's on and hangs there by his
 * antenna. Turn it over and the top of the screen's the floor. Shake it and he goes round like something in a snow globe.
 * `app/roaming.ts` has the rest of his life, and lends him to this while it's going on.
 */
export type Wait = number | (() => boolean);
export type Script = Generator<Wait, void, void>;
export type Aim = { lean: number; nod: number; turn: number; squash: number; sit: number; stretch: number; tilt: number };
/** Hanging off something by his antenna: from where, which way it's hooked, and how far it's stretched. */
export type Hang = { x: number; y: number; dir: number; long: number };
/** Where he is. `x` and `y` are where his wheel touches, and `rot` is which way up that is, clockwise. */
export type State = { x: number; y: number; vx: number; vy: number; g: number; up: boolean; want: number; clip: number; at: string; here: Perch | null; rot: number; /** Off whatever he's stood on by this much. */ lift: number; side: Side; hang: Hang | null; /** One of these has got him, so nothing else moves him. */ free: boolean; /** Flat up against the side of the phone. */ flat: number; /** How he was going when he lost it: spinning, and how hard he'd been shaken. */ spun: [spin: number, dazed: number] };
export type Bump = "slip" | "over" | "hook" | "heave" | "bonk" | "stomp" | "grump" | "ceiling" | "wall" | "woozy" | "phew" | "land" | "jump";
export type Holding = Pose & { /** What he's looking at, or null and he'll please himself. */ look: [number, number] | null };
export type Body = {
  s: State; pose: Holding; aim: Aim; stage: Roamer; air: ReturnType<typeof motes>;
  tall(): number; clock(): number; dt(): number; perches(): Perch[]; perch(id: string): Perch | undefined;
  felt(): Felt; jolt(): Pull; face(f: Feeling): void; say(glyph: string): void; noise(what: Bump, hard?: number): void;
  land(): void; act(m: Move): void; /** Where his wheel is, when he's hanging. */ under(): [number, number]; roll(x: number): Script; dusty(): number;
};
export const EDGES: Record<Side, [across: number, down: number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
/** What he weighs, in this many pixels a second faster every second. Heavier than when he's jumping about: this is the real thing. */
const G = 2300;

export function tumbling(b: Body) {
  const { s, pose, aim, stage, air } = b;
  /** The middle of him, and back again. */
  const HALF = 0.42;
  const middle = (): [number, number] => [s.x + Math.sin(s.rot) * b.tall() * HALF, s.y - Math.cos(s.rot) * b.tall() * HALF];
  const put = (x: number, y: number) => { s.x = x - Math.sin(s.rot) * b.tall() * HALF; s.y = y + Math.cos(s.rot) * b.tall() * HALF; };
  /** The inside of the screen. The top's under the clock, and the bottom's the dock if there is one. */
  const room = () => { const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--st")) || 0; return { l: 0, r: innerWidth, t: top, b: b.perch("dock")?.y ?? innerHeight }; };
  /** Which way gravity's going on the glass, as an angle. */
  const pull = () => TURN[b.felt().side] + b.felt().lean;
  const let1 = () => { s.free = false; s.hang = null; s.vx = s.vy = 0; s.lift = s.flat = 0; pose.long = 1; };

  function* slip(): Script {
    const p = b.perch(s.at);
    if (!p) return;
    const [l, r] = p.e ?? [p.l, p.r];
    const tall = b.tall();
    s.here = null;
    aim.sit = 0;
    b.face("wide");
    b.noise("slip");
    let v = s.vx;
    s.vx = 0;
    let dug = 0;
    let t = 0;
    let pressed = false;
    while (b.felt().slip && b.felt().side === "down") {
      const dt = b.dt();
      const lean = b.felt().lean;
      const d = Math.sign(lean) || 1;
      t += dt;
      // He digs in, wheel going like mad the other way, and it holds. For a moment.
      dug = Math.max(0, 1 - t / 0.55);
      v += (Math.sin(lean) * G * 0.7 * (1 - dug * 0.94) - v * 1.2) * dt;
      s.want = d * 0.45;
      pose.roll = -d * (12 + 16 * Math.abs(Math.sin(t * 9)));
      if (Math.random() < dt * 26) air.puff(s.x + d * tall * 0.05, s.y, 0.35 + 0.3 * dug);
      const end = d > 0 ? r : l;
      const wall = d > 0 ? innerWidth - tall * 0.33 : tall * 0.33;
      const gap = d > 0 ? innerWidth - end : end;
      s.x += v * dt;
      if (gap > tall * 0.6 && p.kind !== "name") {
        if ((s.x - end) * d > 1) { yield* dangle(d, end, p, v); return; }
      } else if ((s.x - wall) * d >= 0) {
        // Nothing past here but the side of the phone.
        s.x = wall;
        if (!pressed) { pressed = true; const hard = Math.abs(v); pose.squash = clamp(hard / 1500, 0.06, 0.2); b.noise("bonk", clamp(hard / 700, 0.2, 1)); b.face("squint"); aim.turn = -d * 0.5; }
        v = 0;
        s.flat = 1;
        aim.lean = -d * 0.05;
      } else if (pressed && (s.x - wall) * d < -8) { pressed = false; s.flat = 0; aim.turn = aim.lean = 0; b.face("wide"); }
      yield 0;
    }
    s.flat = 0;
    aim.turn = aim.lean = 0;
    if (b.felt().side !== "down") return;
    s.vx = 0;
    pose.lean = clamp(-v / 700, -0.3, 0.3);
    const q = b.perch(s.at) ?? closest(b.perches(), s.x, s.y);
    if (q) { s.at = q.id; s.here = q; s.y = q.y; if (s.x < q.l || s.x > q.r) { b.face("wide"); yield* b.roll(clamp(s.x, q.l + 8, q.r - 8)); } }
    b.face("happy");
    b.noise("phew");
    yield 0.9;
    b.face(null);
  }

  /** Over the edge, and he only just gets his antenna round the corner of it. */
  function* dangle(d: number, end: number, p: Perch, v: number): Script {
    const tall = b.tall();
    const [u, headY] = stage.build(tall);
    b.noise("over");
    s.free = true;
    s.vx = 0;
    let vx = Math.max(90, Math.abs(v)) * d;
    let vy = 0;
    for (let t = 0; t < 0.2; t += b.dt()) { const dt = b.dt(); vy += G * dt; s.x += vx * dt; s.y += vy * dt; s.rot += d * 2.2 * dt; pose.roll = d * 20; yield 0; }
    // Where the top of his head is from the corner says how he's hanging and how far it's had to stretch.
    const cx = end - d * 3;
    const cy = p.y + 2;
    const hx = s.x + Math.sin(s.rot) * headY - cx;
    const hy = s.y - Math.cos(s.rot) * headY - cy;
    let a = Math.atan2(-hx, hy);
    let long = clamp(Math.hypot(hx, hy) / u - 0.35, 0.4, 6);
    let off = between(a, s.rot);
    let w = (-d * vx * d) / (tall * 1.4);
    let vl = vy / u;
    s.hang = { x: cx, y: cy, dir: -d, long };
    aim.stretch = 0;
    b.noise("hook");
    const born = b.clock();
    let level = 0;
    let looked = 0;
    /** How far it stretches with him on the end of it. */
    const REST = 2.5;
    while (true) {
      const dt = b.dt();
      const f = b.felt();
      const el = b.perch(p.id);
      if (!el || f.side !== "down" || f.tossed) return;
      // Whatever he's hanging off might be on the move.
      s.hang.x += (el.e?.[d > 0 ? 1 : 0] ?? end) - d * 3 - s.hang.x;
      s.hang.y = el.y + 2;
      const swing = tall * 0.55 + long * u;
      w += (-Math.sin(between(-pull(), a)) * (G * 0.62) / swing - w * 1.05) * dt;
      a += w * dt;
      vl += ((REST - long) * 330 - vl * 7.5) * dt;
      long = clamp(long + vl * dt, 0.3, 7);
      off *= Math.exp(-dt * 9);
      s.rot = a + off;
      s.hang.long = long;
      const t = b.clock() - born;
      pose.roll = Math.sin(t * 13) * 11 * Math.exp(-t * 0.35);
      if (t > 1.2 && b.clock() > looked) { looked = b.clock() + 1.1 + Math.random(); pose.look = Math.random() < 0.5 ? [-d * 0.6, 1] : [0, -0.2]; aim.nod = pose.look[1] > 0.5 ? -0.24 : 0.06; if (t > 1.2 && t < 2.6) b.face(null); }
      s.want = Math.sin(t * 0.9) * 0.35;
      level = !f.slip ? level + dt : 0;
      if (level > 0.5 && t > 0.9) break;
      yield 0;
    }
    // Back up. A couple of swings to get going, and then his antenna does the rest.
    b.face("squint");
    b.noise("heave");
    pose.look = [-d * 0.5, 1];
    for (let t = 0; t < 0.75; t += b.dt()) { const dt = b.dt(); w += (-Math.sin(a) * (G * 0.62) / (tall * 0.55 + long * u) + Math.sign(w || d) * 9 - w * 0.6) * dt; a = clamp(a + w * dt, -0.9, 0.9); long += (REST + 0.5 * (t / 0.75) - long) * Math.min(1, dt * 8); s.rot = a; s.hang.long = long; pose.roll = Math.sin(t * 20) * 14; yield 0; }
    for (let t = 0; t < 0.13; t += b.dt()) { long += (0.3 - long) * Math.min(1, b.dt() * 20); s.hang.long = long; yield 0; }
    const [fx, fy] = b.under();
    s.hang = null;
    s.x = fx; s.y = fy;
    pose.long = 1;
    pose.look = null;
    aim.nod = 0;
    const to = b.perch(p.id);
    if (!to) return;
    const j = leap([fx, fy], [(to.l + to.r) / 2 + (to.kind === "app" ? 0 : (d * (to.r - to.l)) / 2 - d * tall * 0.6), to.y], tall * 0.7);
    const from = s.rot;
    const x0 = s.x;
    const y0 = s.y;
    b.noise("jump");
    air.burst(cx, cy, 8, 60);
    b.face("wide");
    for (let t = 0; t < j.long; t += b.dt()) { const k = t / j.long; const e = k * k * (3 - 2 * k); s.x = x0 + j.vx * t; s.y = y0 + j.vy * t + (j.g * t * t) / 2; s.rot = from + (-d * TAU - from) * e; yield 0; }
    s.rot = 0;
    s.at = to.id;
    s.x = x0 + j.vx * j.long;
    s.y = to.y;
    let1();
    b.land();
    pose.squash = -0.3;
    air.puff(s.x, s.y, tall / 58);
    b.noise("land");
    s.want = -0.2;
    yield 0.35;
    b.face("happy");
    b.noise("phew");
    b.say("♪");
    yield 1;
    b.face(null);
  }

  /** Let go of, one way or another. Ends up on whichever edge is the floor. */
  function* fall(spin = 0, dazed = 0): Script {
    if (s.hang) { [s.x, s.y] = b.under(); s.hang = null; }
    const tall = b.tall();
    const body = tall * HALF;
    s.free = true; s.here = null; s.up = false; s.clip = 0; s.lift = 0; s.flat = 0;
    Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0.05, tilt: 0 });
    pose.look = null;
    pose.long = 1;
    b.face("wide");
    if (!spin) b.noise("over");
    let [x, y] = middle();
    let [vx, vy] = [s.vx, s.vy];
    s.vx = s.vy = 0;
    let w = spin || (Math.random() < 0.5 ? -1 : 1) * 3.4;
    let hits = 0;
    let t = 0;
    let fell = 0;
    while (true) {
      const dt = b.dt();
      const f = b.felt();
      if (f.tossed) { s.vx = vx; s.vy = vy; return; }
      t += dt;
      const a = pull();
      const q = room();
      vx += Math.sin(a) * G * dt;
      vy += Math.cos(a) * G * dt;
      vx *= 1 - 0.25 * dt; vy *= 1 - 0.25 * dt;
      // Like a cat: he goes over anyhow at first, and has his wheel under him by the end.
      const right = -TURN[f.side];
      if (t > 0.16) w += (between(s.rot, right) * 95 - w * 14) * dt;
      s.rot += w * dt;
      x += vx * dt;
      y += vy * dt;
      fell = Math.max(fell, Math.hypot(vx, vy));
      pose.roll = 14;
      put(x, y);
      const [ex, ey] = EDGES[f.side];
      // The other sides just turn him round.
      if (f.side !== "left" && x < q.l + body * 0.8 && vx < 0) { x = q.l + body * 0.8; vx *= -0.35; w += 3; b.noise("bonk", 0.3); }
      if (f.side !== "right" && x > q.r - body * 0.8 && vx > 0) { x = q.r - body * 0.8; vx *= -0.35; w -= 3; b.noise("bonk", 0.3); }
      if (f.side !== "up" && y < q.t + body && vy < 0) { y = q.t + body; vy *= -0.3; }
      const speed = vx * ex + vy * ey;
      let floor: number;
      let p: Perch | undefined;
      if (f.side === "down") {
        p = closest(b.perches().filter((o) => o.kind !== "name" && o.y >= y + body * 0.5 - Math.max(0, vy * dt * 2) && x > o.l - 14 && x < o.r + 14), x, y) ?? b.perch("dock") ?? b.perches()[0];
        if (!p) return let1();
        floor = p.y - body;
      } else floor = f.side === "up" ? -(q.t + body) : f.side === "left" ? -(q.l + body) : q.r - body;
      const at = x * ex + y * ey;
      if (at >= floor && speed > 0) {
        const n = f.side === "down" || f.side === "right" ? floor : -floor;
        if (ex) x = n; else y = n;
        hits += 1;
        const hard = clamp(speed / 1400, 0.15, 1);
        pose.squash = -0.14 - 0.26 * hard;
        const [px, py] = [x + ex * body, y + ey * body];
        air.puff(px, py, 0.8 + hard, -TURN[f.side]);
        b.noise(hits === 1 ? "bonk" : "land", hard);
        if (hits < 3 && speed > 420) { const n1 = -speed * (hits === 1 ? 0.3 : 0.18); vx = vx * (ex ? 0 : 0.4) + ex * n1; vy = vy * (ey ? 0 : 0.4) + ey * n1; } else {
          s.side = f.side;
          if (f.side !== "down") b.noise(f.side === "up" ? "ceiling" : "wall");
          // Finish getting upright, whatever's left of it.
          for (let k = 0; k < 0.12; k += b.dt()) { s.rot += between(s.rot, right) * Math.min(1, b.dt() * 26); put(x, y); yield 0; }
          s.rot = right;
          put(x, y);
          if (ex) s.x = n + ex * body; else s.y = n + ey * body;
          aim.stretch = 0;
          let1();
          if (f.side === "down" && p) { s.at = p.id; s.x = clamp(s.x, p.l, p.r); s.y = p.y; b.land(); }
          if (dazed || fell > 1500) yield* daze(dazed || 0.8);
          if (f.side === "down") { b.face(dazed ? null : "happy"); if (!dazed) b.noise("phew"); yield 0.7; b.face(null); return; }
          return yield* over();
        }
      }
      put(x, y);
      yield 0;
    }
  }

  /** Stars going round his head, and he can't find the floor with his wheel. */
  function* daze(k: number): Script {
    b.face("dizzy");
    b.noise("woozy");
    const long = 1 + k * 1.6;
    const born = b.clock();
    let star = 0;
    while (b.clock() - born < long) {
      const t = b.clock() - born;
      const left = 1 - t / long;
      aim.lean = Math.sin(t * 5.2) * 0.26 * left;
      aim.tilt = Math.sin(t * 3.9 + 1) * 0.2 * left;
      pose.roll = Math.sin(t * 5.2) * 6 * left;
      s.want = Math.sin(t * 2.1) * 0.6 * left;
      if (b.clock() > star) { star = b.clock() + 0.09; const w = t * 6; const h = b.tall(); const [ox, oy] = [Math.cos(w) * h * 0.46, -h * 1.02 + Math.sin(w) * h * 0.1]; air.twinkle(s.x + ox * Math.cos(s.rot) - oy * Math.sin(s.rot), s.y + ox * Math.sin(s.rot) + oy * Math.cos(s.rot), 0.62); }
      yield 0;
    }
    aim.lean = aim.tilt = 0;
    // Shakes it off.
    for (let t = 0; t < 0.5; t += b.dt()) { aim.turn = Math.sin(t * 34) * 0.5 * (1 - t / 0.5); yield 0; }
    aim.turn = 0;
    b.face(null);
    yield 0.25;
  }

  /** Living on the ceiling, or up the wall. He makes it very clear whose fault it is. */
  function* over(): Script {
    const tall = b.tall();
    const side = s.side;
    const flat = side === "up";
    const q = room();
    const buttons = document.querySelector(".top .right")?.getBoundingClientRect();
    const [lo, hi] = flat ? [tall * 0.6, (buttons && buttons.width > 0 ? buttons.left : innerWidth) - tall * 0.6] : [q.t + tall * 0.7, q.b - tall * 0.6];
    const along = () => (flat ? s.x : s.y);
    /** Rolls along the edge, facing where he's going. */
    const go = function* (to: number): Script {
      const d = Math.sign(to - along());
      if (Math.abs(to - along()) < 5) return;
      // Which of his own hands that is.
      const mine = d * (flat ? Math.cos(s.rot) : Math.sin(s.rot));
      s.want = Math.sign(mine) * 0.98;
      let v = 0;
      while (Math.abs(to - along()) > 2) { const dt = b.dt(); const far = Math.abs(to - along()); v += (Math.min(90, far * 3 + 12) - v) * Math.min(1, dt * 7); if (flat) s.x += d * v * dt; else s.y += d * v * dt; pose.roll = v / (tall * 0.102); aim.lean = -Math.sign(mine) * v / 900; yield 0; }
      aim.lean = 0;
      pose.roll = 0;
    };
    pose.roll = 0;
    if (b.dusty() <= 0) { aim.sit = 1; aim.lean = 0.2; yield () => false; }
    b.face("wide");
    s.want = 0.7; yield 0.42;
    s.want = -0.7; yield 0.5;
    if (along() < lo || along() > hi) yield* go(clamp(along(), lo, hi));
    // Then he works out who did it.
    s.want = 0;
    pose.look = [0, 0];
    b.face("cross");
    aim.nod = 0.16;
    yield 0.3;
    b.say("…");
    b.noise("grump");
    yield 1.5;
    for (let n = 0; n < 2; n += 1) { for (let t = 0; t < 0.2; t += b.dt()) { s.lift = Math.sin((t / 0.2) * Math.PI) * tall * 0.13; yield 0; } s.lift = 0; pose.squash = -0.2; b.noise("stomp"); air.puff(s.x, s.y, 0.5, s.rot); yield 0.16; }
    yield 1.4;
    aim.nod = 0;
    let sulk = 1;
    while (true) {
      pose.look = null;
      const dice = Math.random();
      if (dice < 0.55) { b.face(sulk > 0 ? "cross" : null); yield* go(lo + Math.random() * (hi - lo)); s.want = 0; yield 0.8; }
      else if (dice < 0.8) { aim.sit = 1; b.face(sulk > 0 ? "cross" : null); s.want = -0.25; yield 3; aim.sit = 0; yield 0.4; }
      else { b.face(null); aim.turn = 0.5; yield 0.7; aim.turn = -0.5; yield 0.8; aim.turn = 0; yield 0.3; }
      sulk -= 0.34;
    }
  }

  /** In a snow globe. */
  function* toss(): Script {
    if (s.hang) { [s.x, s.y] = b.under(); s.hang = null; }
    s.free = true; s.here = null; s.up = false; s.clip = 0; s.lift = 0; s.flat = 0;
    Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 });
    pose.look = null;
    pose.long = 1;
    b.face("wide");
    b.noise("over");
    const body = b.tall() * HALF * 0.86;
    let [x, y] = middle();
    let [vx, vy] = [s.vx, s.vy];
    let w = 5;
    let rang = 0;
    const born = b.clock();
    air.snow(Math.round(34 + 130 * b.dusty()));
    while (b.felt().tossed) {
      const dt = b.dt();
      const j = b.jolt();
      const a = pull();
      const q = { l: 0, r: innerWidth, t: room().t, b: innerHeight };
      vx += (Math.sin(a) * G * 0.7 + clamp(j.x, -40, 40) * 260) * dt;
      vy += (Math.cos(a) * G * 0.7 + clamp(j.y, -40, 40) * 260) * dt;
      const speed = Math.hypot(vx, vy);
      if (speed > 1500) { vx *= 1500 / speed; vy *= 1500 / speed; }
      x += vx * dt;
      y += vy * dt;
      s.rot += w * dt;
      let hit = 0;
      if (x < q.l + body && vx < 0) { x = q.l + body; hit = -vx; vx *= -0.68; w = vy / 90; }
      if (x > q.r - body && vx > 0) { x = q.r - body; hit = vx; vx *= -0.68; w = -vy / 90; }
      if (y < q.t + body && vy < 0) { y = q.t + body; hit = -vy; vy *= -0.68; w = -vx / 90; }
      if (y > q.b - body && vy > 0) { y = q.b - body; hit = vy; vy *= -0.68; w = vx / 90; }
      if (hit > 140) { pose.squash = -clamp(hit / 4200, 0.08, 0.3); if (b.clock() > rang) { rang = b.clock() + 0.09; b.noise("bonk", clamp(hit / 1500, 0.25, 1)); } air.burst(x, y, 5, 130); }
      if (b.clock() - born > 0.7) b.face("dizzy");
      if (Math.random() < dt * 40 * b.dusty()) air.snow(1);
      pose.roll = 26;
      put(x, y);
      yield 0;
    }
    s.vx = vx; s.vy = vy;
    s.spun = [clamp(w, -9, 9) || 4, 1];
  }
  return { slip, fall, toss, over };
}
