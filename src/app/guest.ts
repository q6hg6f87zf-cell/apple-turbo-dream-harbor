import type { Deed as Together, Side } from "../lib/home/dash";
import { whichHabit, type Quirk } from "../lib/home/habits";
import type { Perch } from "../lib/home/roam";
import type { Mini } from "../lib/home/shape";
import type { Feeling, Pose, Roamer } from "../scene/roam.js";
import type { Move } from "../scene/mini.js";
import { motes } from "./motes";
import type { Loose } from "./roaming";

/**
 * Somebody else's Georgie, on this phone. He comes in from the side he was thrown, makes himself at home for half a minute, and
 * goes. In the big run there isn't time for that: he's across the apps and out the other side, to the split second, because the
 * next phone's expecting him.
 */
export type Noise = "in" | "land" | "skid" | "hop" | "hello" | "clink" | "eat" | "out" | "wow" | "whoosh";
type Look = { look: Mini; /** What it says over his head. Nothing for none. */ name: string; /** What he does at home, so he can do it here. */ habits: Quirk[]; /** No flying about: he's there, and then he isn't. */ calm: boolean; noise(what: Noise): void; tapped(): void; /** Yours, if he's home, to say hello to. */ home(): Loose | null };
export type Visitor = { arrive(side: Side, high: number): void; do(kind: Together): void; /** Off he goes, out of that side. Says when he's gone. */ leave(side: Side): Promise<void>; /** Straight across. `from` is when, by this phone's clock, and `long` is how long he's got. */ dash(from: number, long: number): Promise<void>; /** He's been got. */ got(): void; at(): { x: number; y: number }; /** Whether there's anybody looking. */ show(on: boolean): void; skip(sec: number): object; dispose(): void };
type Wait = number | (() => boolean);
type Script = Generator<Wait, void, void>;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
const SIDE = 0.96;

export async function callIn(layer: HTMLElement, o: Look, spots: () => Perch[]): Promise<Visitor> {
  const { makeRoamer, ROOM } = await import("../scene/roam.js");
  const haze = document.createElement("canvas");
  haze.className = "roamair";
  const box = document.createElement("canvas");
  box.className = "roamhim";
  const tag = document.createElement("b");
  tag.className = "guesttag";
  tag.hidden = !o.name;
  tag.textContent = o.name;
  const hand = document.createElement("button");
  hand.type = "button";
  hand.className = "rhand guesthand";
  hand.setAttribute("aria-label", o.name || "Georgie");
  layer.append(haze, box, tag, hand);
  const air = motes(haze);
  const stage: Roamer = await makeRoamer(box, o.look);
  stage.dust(0.9, true);
  const tall = clamp(Math.round(Math.min(innerHeight * 0.084, innerWidth * 0.176)), 50, innerWidth >= 900 ? 92 : 76);
  const size = Math.round(tall * ROOM);
  box.style.width = box.style.height = `${size}px`;
  const s = { x: -size, y: innerHeight, rot: 0, want: 0, on: false };
  const pose: Pose = { yaw: 0, tilt: 0, lean: 0, nod: 0, turn: 0, squash: 0, stretch: 0, sit: 0, roll: 0, shade: 0, whip: 0, long: 1, hook: 0, gaze: [0, 0] };
  const aim = { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0 };
  let clock = 0;
  let step = 1 / 60;
  let raf = 0;
  let last = 0;
  let dead = false;
  let doing: { it: Script; wait: Wait } | null = null;
  let done: (() => void) | null = null;
  let ground = true;
  let shown = false;
  const end = { x: 0, y: 0, vx: 0, vy: 0, on: false };
  const face = (f: Feeling) => stage.face(f);
  const say = (g: string) => air.glyph(g, s.x + tall * 0.12, s.y - tall * 1.12, tall);
  const dock = (): Perch => { const all = spots(); return all.find((p) => p.kind === "dock") ?? { id: "floor", kind: "dock", l: 24, r: innerWidth - 24, y: innerHeight - 10 }; };
  const start = (it: Script) => { stage.drop(); Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0 }); s.rot = 0; doing = { it, wait: 0 }; };

  // ---- getting about ----
  function* arc(x: number, y: number, over: number, spin = 0): Script {
    const g = 1700;
    const top = Math.min(s.y, y) - over;
    const up = Math.sqrt(2 * g * Math.max(1, s.y - top));
    const long = up / g + Math.sqrt((2 * Math.max(1, y - top)) / g);
    const [x0, y0] = [s.x, s.y];
    ground = false;
    pose.stretch = 0.15;
    for (let t = 0; t < long; t += step) { s.x = x0 + ((x - x0) * t) / long; s.y = y0 - up * t + (g * t * t) / 2; s.rot = (spin * t) / long; if (Math.random() < 0.5) air.dust(s.x, s.y - tall * 0.8, 5); yield 0; }
    s.x = x; s.y = y; s.rot = 0; ground = true;
    pose.squash = -0.26;
    air.puff(x, y, tall / 62);
    o.noise("land");
    yield 0.2;
  }
  function* hop(x: number, y: number, over = 30): Script { s.want = Math.sign(x - s.x) * SIDE * 0.8; aim.squash = -0.26; yield 0.14; aim.squash = 0; o.noise("hop"); yield* arc(x, y, over); s.want = -0.2; }
  function* roll(x: number, top = 120): Script { while (Math.abs(x - s.x) > 1.5) { const d = x - s.x; const v = Math.sign(d) * Math.min(top, Math.abs(d) * 3.4 + 14); s.want = Math.sign(d) * SIDE; s.x += v * step; pose.roll = Math.abs(v) / (tall * 0.102); aim.lean = clamp(-v / 900, -0.16, 0.16); yield 0; } pose.roll = 0; aim.lean = 0; s.want = -0.2; yield 0.12; }

  // ---- what he does ----
  function* arrive(side: Side, high: number): Script {
    const d = dock();
    s.on = true;
    if (o.calm) {
      const mine = o.home()?.away() ? null : o.home()?.at().x ?? null;
      s.x = clamp(innerWidth / 2, d.l + 26, d.r - 26); s.y = d.y;
      if (mine !== null && Math.abs(s.x - mine) < tall * 1.5) s.x = clamp(mine + (mine > innerWidth / 2 ? -1 : 1) * tall * 1.6, d.l + 20, d.r - 20);
      pose.yaw = s.want = -0.15;
      o.noise("hello"); face("happy"); yield 2.4; face(null);
      return;
    }
    // In the opposite side to the one he left by, still going the same way.
    const from = -side as Side;
    s.x = from < 0 ? -tall : innerWidth + tall;
    s.y = clamp(high * innerHeight + tall * 0.4, tall * 1.4, d.y - 10);
    pose.yaw = s.want = side * SIDE;
    face("wide");
    o.noise("in");
    const mine = o.home()?.away() ? null : o.home()?.at().x ?? null;
    const [l, r] = [d.l + 26, d.r - 26];
    // Somewhere on the dock that isn't on top of yours.
    let to = clamp(innerWidth * (from < 0 ? 0.42 : 0.58), l, r);
    if (mine !== null && Math.abs(to - mine) < tall * 1.5) to = clamp(mine + (mine > innerWidth / 2 ? -1 : 1) * tall * 1.9, l, r);
    const touch = to - (to - s.x) * 0.34;
    ground = false;
    const [x0, y0] = [s.x, s.y];
    const g = 1700;
    const up = 260;
    const long = (up + Math.sqrt(up * up + 2 * g * Math.max(1, d.y - y0))) / g;
    const vx = (touch - x0) / long;
    for (let t = 0; t < long; t += step) { s.x = x0 + vx * t; s.y = y0 - up * t + (g * t * t) / 2; s.rot = side * TAU * (t / long); pose.roll = 28; air.dust(s.x - side * tall * 0.2, s.y - tall * 0.5, 8); yield 0; }
    s.rot = 0; s.y = d.y; ground = true;
    pose.squash = -0.3;
    air.puff(s.x, s.y, 1.3);
    o.noise("land");
    o.noise("skid");
    for (let v = Math.max(200, Math.abs(vx)) * side; (to - s.x) * side > 1 && Math.abs(v) > 14; ) { v = Math.min(Math.abs(v), Math.abs(to - s.x) * 5 + 14) * side; s.x += v * step; aim.lean = clamp(v / 900, -0.34, 0.34); if (Math.random() < step * 40) air.puff(s.x + side * 6, s.y, 0.6); yield 0; }
    aim.lean = 0;
    s.want = -0.15;
    yield 0.25;
    // Hello to whoever's phone it is, and then to whoever lives there.
    face("happy");
    o.noise("hello");
    stage.act("wave");
    say("!");
    yield 1.1;
    face(null);
    o.home()?.greet(s.x, "hello");
    yield 1.3;
    yield* about();
  }
  /** Having a look round. */
  function* about(): Script {
    const TRICKS: Move[] = ["spin", "flip", "dance", "wave"];
    if (o.calm) return;
    // Whatever he's picked up at home, he'll do here. Once, and early on, while they're still looking.
    const q = shown ? null : whichHabit(o.habits, new Date().getHours(), "", Math.random);
    if (q) {
      shown = true;
      const d = dock();
      if (Math.abs(s.y - d.y) > 4) yield* hop(clamp(s.x, d.l + 30, d.r - 30), d.y, 24);
      s.want = 0;
      yield 0.35;
      let st = "wait" as "wait" | "on" | "no";
      void stage.habit(q).then((ok) => { st = ok ? "on" : "no"; }, () => { st = "no"; });
      const late = clock + 6;
      yield () => st !== "wait" || clock > late;
      if (st === "on") { pose.yaw = 0; yield () => !stage.habited; face(null); yield 0.5; } else stage.drop();
    }
    while (true) {
      const all = spots();
      const d = dock();
      const apps = all.filter((p) => p.kind === "app");
      const mine = o.home()?.away() ? null : o.home()?.at() ?? null;
      const free = apps.filter((p) => !mine || Math.hypot((p.l + p.r) / 2 - mine.x, p.y - mine.y) > tall);
      const roll1 = Math.random();
      if (roll1 < 0.4 && free.length) { const p = free[Math.floor(Math.random() * free.length)]; yield* hop((p.l + p.r) / 2, p.y, 34); aim.nod = 0.3; yield 0.5; aim.nod = 0; for (const t of [-0.6, 0.6]) { aim.turn = t; yield 0.6; } aim.turn = 0; }
      else if (roll1 < 0.6) { if (Math.abs(s.y - d.y) > 4) yield* hop(clamp(s.x, d.l, d.r), d.y, 24); let x = d.l + 26 + Math.random() * (d.r - d.l - 52); if (mine && Math.abs(x - mine.x) < tall * 1.2) x = clamp(mine.x + (x < mine.x ? -1 : 1) * tall * 1.4, d.l, d.r); yield* roll(x); }
      else if (roll1 < 0.85) { const m = TRICKS[Math.floor(Math.random() * TRICKS.length)]; face(Math.random() < 0.5 ? "happy" : null); stage.act(m); if (m !== "wave") air.burst(s.x, s.y - tall * 0.5, 8, 60); yield m === "dance" ? 3 : 1.2; face(null); }
      else { aim.sit = 1; yield 2.2; aim.sit = 0; yield 0.4; }
      yield 0.3 + Math.random() * 0.6;
    }
  }
  function* together(kind: Together): Script {
    if (o.calm) { face("happy"); say(kind === "five" ? "★" : kind === "speck" ? "♥" : "♪"); if (kind === "speck") { stage.dust(1); o.noise("eat"); } else o.noise(kind === "five" ? "clink" : "hello"); yield 1.6; face(null); return; }
    const d = dock();
    if (Math.abs(s.y - d.y) > 4) yield* hop(clamp(s.x, d.l + 30, d.r - 30), d.y, 24);
    const theirs = o.home();
    if (kind === "speck") {
      const [a, b] = [s.x + (Math.random() - 0.5) * 60, s.y - tall * 2.6];
      face("wide"); aim.nod = -0.3; yield 0.35;
      air.pull(a, b, () => { const [p, q] = stage.tip(); return [s.x + (p - 0.5) * size, s.y - (stage.foot - q) * size]; });
      o.noise("eat"); aim.nod = 0; yield 0.4;
      stage.dust(1); face("happy"); stage.act("spin"); air.burst(s.x, s.y - tall, 18, 130); say("♥"); yield 1.3; face(null);
      return yield* about();
    }
    if (kind === "dance") { theirs?.greet(s.x, "dance"); yield 0.5; s.want = 0; face("happy"); stage.act("dance"); say("♪"); yield 3; face(null); return yield* about(); }
    // Room for two, side by side.
    const x = clamp(s.x, d.l + tall * 1.1, d.r - tall * 1.1);
    if (Math.abs(x - s.x) > 4) yield* roll(x);
    if (theirs && !theirs.away()) {
      theirs.greet(s.x, "five");
      const side = theirs.at().x < s.x ? -1 : 1;
      s.want = side * 0.8;
      const by = clock + 2.6;
      yield () => clock > by || Math.abs(Math.abs(theirs.at().x - s.x) - tall * 0.86) < 5;
      yield 0.16;
      aim.squash = -0.28; yield 0.2; aim.squash = 0;
      aim.lean = side * -0.34;
      face("happy");
      yield* arc(s.x, d.y, tall * 0.62);
      aim.lean = 0;
      o.noise("clink");
    } else { aim.squash = -0.28; yield 0.2; aim.squash = 0; face("happy"); yield* arc(s.x, d.y, tall * 0.62); air.burst(s.x, s.y - tall, 14, 120); o.noise("clink"); }
    say("★"); yield 0.8; face(null);
    yield* about();
  }
  function* off(side: Side): Script {
    if (o.calm) { o.noise("out"); say("♥"); yield 1; s.on = false; done?.(); return; }
    s.want = -0.1;
    face("wink"); stage.act("wave"); o.noise("out"); say("♥"); yield 0.75; face(null);
    s.want = side * SIDE; aim.lean = side * 0.12; aim.squash = -0.2; yield 0.2; aim.squash = 0;
    o.noise("whoosh");
    let v = 120;
    while (s.x > -tall && s.x < innerWidth + tall) { v += 2600 * step; s.x += side * v * step; pose.roll = v / (tall * 0.102); aim.lean = -side * 0.22; aim.stretch = 0.08; air.dust(s.x - side * tall * 0.3, s.y - tall * Math.random(), 7); yield 0; }
    s.on = false;
    done?.();
  }

  // ---- the big run ----
  /** The way he'll take: in at the side, over whatever apps are in the way, and out. Worked out before he sets off. */
  function route(): { x: number; y: number }[] {
    const d = dock();
    const apps = spots().filter((p) => p.kind === "app").map((p) => ({ x: (p.l + p.r) / 2, y: p.y })).sort((a, b) => a.x - b.x);
    const path = [{ x: -tall * 1.2, y: d.y }, { x: Math.max(d.l + 6, innerWidth * 0.1), y: d.y }];
    // One from each third, a bit of up and down in it.
    for (const [a, b] of [[0.18, 0.42], [0.42, 0.64], [0.64, 0.9]]) { const here = apps.filter((p) => p.x > innerWidth * a && p.x <= innerWidth * b); if (here.length) path.push(here[Math.floor(Math.random() * here.length)]); else path.push({ x: innerWidth * ((a + b) / 2), y: d.y }); }
    path.push({ x: Math.min(d.r - 6, innerWidth * 0.92), y: d.y }, { x: innerWidth + tall * 1.3, y: d.y });
    return path;
  }
  let run: { from: number; long: number; path: { x: number; y: number }[]; cuts: number[]; leg: number } | null = null;
  function dashing(now: number) {
    const r = run!;
    const k = clamp((now - r.from) / r.long, 0, 1);
    if (o.calm) { const d = dock(); s.x = innerWidth / 2; s.y = d.y; s.want = 0; s.on = k > 0 && k < 1; if (k >= 1) { run = null; done?.(); } return; }
    let i = 0;
    while (i < r.cuts.length - 2 && k >= r.cuts[i + 1]) i += 1;
    const [a, b] = [r.path[i], r.path[i + 1]];
    const u = clamp((k - r.cuts[i]) / (r.cuts[i + 1] - r.cuts[i]), 0, 1);
    const flat = Math.abs(a.y - b.y) < 2 && (i === 0 || i === r.path.length - 2);
    const over = flat ? 0 : tall * 0.55 + Math.abs(a.y - b.y) * 0.22;
    if (i !== r.leg) { if (r.leg >= 0) { pose.squash = -0.28; air.puff(a.x, a.y, 1); o.noise("hop"); } r.leg = i; }
    s.x = a.x + (b.x - a.x) * u;
    s.y = a.y + (b.y - a.y) * u - 4 * over * u * (1 - u);
    ground = flat;
    s.on = k > 0 && k < 1;
    // Looks at you once, on his way by.
    s.want = k > 0.42 && k < 0.6 ? 0.25 : SIDE;
    pose.roll = 30;
    aim.lean = -0.2;
    aim.stretch = flat ? 0 : 0.06;
    s.rot = !flat && i === 3 ? TAU * u : 0;
    if (s.on) for (let n = 0; n < 2; n += 1) air.dust(s.x - tall * (0.1 + Math.random() * 0.5), s.y - tall * (0.2 + Math.random() * 0.8), 9);
    if (k >= 1) { run = null; done?.(); }
  }

  // ---- one frame ----
  const toward = (a: number, b: number, k: number) => a + (b - a) * k;
  function tick(dt: number) {
    clock += dt;
    step = dt;
    if (run) dashing(Date.now());
    else if (doing) { const w = doing.wait; if (typeof w === "number" ? clock >= w : w()) { const me = doing; const r = me.it.next(); if (doing === me) { if (r.done) doing = null; else me.wait = typeof r.value === "number" ? clock + r.value : r.value; } } }
    const k = 1 - Math.exp(-dt * 11);
    const d = ((s.want - pose.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
    pose.yaw += d * (1 - Math.exp(-dt * 9));
    for (const q of ["lean", "nod", "turn", "stretch"] as const) pose[q] = toward(pose[q], aim[q], k);
    pose.squash = toward(pose.squash, aim.squash, 1 - Math.exp(-dt * 13));
    pose.sit = toward(pose.sit, aim.sit, 1 - Math.exp(-dt * 7));
    pose.shade = toward(pose.shade, ground && pose.sit < 0.5 ? 1 : 0, k);
    const [tx, ty] = [s.x + Math.sin(s.rot) * tall, s.y - Math.cos(s.rot) * tall];
    if (!end.on || Math.hypot(end.x - tx, end.y - ty) > tall * 1.6) Object.assign(end, { x: tx, y: ty, vx: 0, vy: 0, on: true });
    for (let i = 0; i < 2; i += 1) { const q = dt / 2; end.vx += ((tx - end.x) * 520 - end.vx * 9) * q; end.vy += ((ty - end.y) * 520 - end.vy * 9) * q; end.x += end.vx * q; end.y += end.vy * q; }
    pose.whip = clamp(((end.x - tx) * Math.cos(s.rot) + (end.y - ty) * Math.sin(s.rot)) / (tall * 0.17), -1.7, 1.7);
  }
  function paint(dt: number) {
    box.style.visibility = s.on ? "" : "hidden";
    if (s.on) {
      stage.draw(dt, pose, Math.round(size * Math.min(3, devicePixelRatio || 1)));
      const [ox, oy] = [size / 2, stage.foot * size];
      box.style.transformOrigin = `${ox}px ${oy.toFixed(1)}px`;
      box.style.transform = `translate3d(${(s.x - ox).toFixed(2)}px,${(s.y - oy).toFixed(2)}px,0)${s.rot ? ` rotate(${s.rot.toFixed(3)}rad)` : ""}`;
      const w = tag.offsetWidth;
      tag.style.transform = `translate3d(${clamp(s.x - w / 2, 8, innerWidth - w - 8).toFixed(1)}px,${Math.max(6, s.y - tall * 1.5 - 22).toFixed(1)}px,0)`;
      const big = run ? 1.9 : 0.84;
      hand.style.transform = `translate3d(${(s.x - (tall * big) / 2).toFixed(1)}px,${(s.y - tall * (run ? 1.45 : 1)).toFixed(1)}px,0)`;
      hand.style.width = `${tall * big}px`;
      hand.style.height = `${tall * (run ? 1.9 : 1)}px`;
    }
    tag.style.opacity = hand.style.pointerEvents = "";
    layer.classList.toggle("nobody", !s.on);
    air.draw(dt);
  }
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    tick(dt);
    paint(dt);
  }
  hand.addEventListener("pointerdown", (e) => { if (!run) return; e.preventDefault(); o.tapped(); });
  hand.addEventListener("click", () => { if (!run) o.tapped(); });
  // Built and drawn once where nobody can see, so there's no hitch when he comes in.
  stage.draw(1 / 60, pose, Math.round(size * Math.min(3, devicePixelRatio || 1)));
  s.on = false;
  paint(0);
  raf = requestAnimationFrame(frame);
  const finished = () => new Promise<void>((ok) => { done = () => { done = null; ok(); }; });
  return {
    arrive(side, high) { start(arrive(side, high)); },
    do(kind) { start(together(kind)); },
    leave(side) { const p = finished(); start(off(side)); return p; },
    dash(from, long) {
      const path = route();
      const far = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, (p.y - path[i].y) * 0.5) + 40);
      const all = far.reduce((a, b) => a + b, 0);
      let at = 0;
      run = { from, long, path, cuts: [0, ...far.map((f) => (at += f / all))], leg: -1 };
      doing = null;
      face("wide");
      pose.yaw = s.want = SIDE;
      return finished();
    },
    got() { stage.dust(1); face("happy"); air.burst(s.x, s.y - tall * 0.8, 34, 220); air.twinkle(s.x, s.y - tall, 2.4); say("★"); o.noise("wow"); },
    at: () => ({ x: s.x, y: s.y }),
    show(on) { cancelAnimationFrame(raf); last = 0; if (on && !dead) raf = requestAnimationFrame(frame); },
    skip(sec) { for (let i = 0; i < sec * 60; i += 1) { tick(1 / 60); if (i % 6 === 0) air.draw(1 / 10); } paint(1 / 60); return { x: Math.round(s.x), y: Math.round(s.y), on: s.on }; },
    dispose() { if (dead) return; dead = true; cancelAnimationFrame(raf); stage.dispose(); air.clear(); for (const e of [haze, box, tag, hand]) e.remove(); done?.(); },
  };
}
