import { closest, decide, leap, type Deed, type Perch, type Plan } from "../lib/home/roam";
import { spiritOf } from "../lib/home/dust";
import { whichHabit, type Quirk } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import type { Feeling, Pose, Roamer } from "../scene/roam.js";
import type { Move } from "../scene/mini.js";
import { motes } from "./motes";

/**
 * Georgie loose on the Home Screen: where he is, how he gets about, and what happens when somebody touches him or a speck of
 * Moon Dust. What he decides to do is lib/home/roam.ts and he's drawn by scene/roam.js. Nothing in here ever stops an app
 * from opening: his handle is trimmed back wherever there's an icon behind it.
 */
export type Truth = { /** 0 to 1. */ glow: number; live: boolean; calls: string[]; /** Specks still to come today. */ specks: number; /** They're moving their apps about. */ edit: boolean; calm: boolean; /** What he's picked up. */ habits: Quirk[] };
export type Hooks = {
  look: Mini; read(): Truth;
  /** Somebody tapped him. Says how he takes it. */
  tapped(): { move: Move; puff: string } | null;
  lifted(): void; dropped(): void;
  /** He's got one. True if it counted. */
  caught(): Promise<boolean>;
  /** He's seen one coming, or missed it. */
  noise(what: "notice" | "miss" | "land" | "jump" | "live" | "eat"): void;
};
export type Loose = { show(on: boolean): void; wear(m: Mini): void; at(): { x: number; y: number; tall: number }; changed(): void; act(m: Move, puff?: string): void; /** For the tests: straight to something. */ go(d: Deed, to?: string): void; speck(x?: number): void; skip(sec: number): object; dispose(): void };
type Wait = number | (() => boolean);
type Script = Generator<Wait, void, void>;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
/** Facing one way or the other, but never quite side on, so you always see some of his face. */
const SIDE = 0.98;

export async function letLoose(layer: HTMLElement, h: Hooks): Promise<Loose> {
  const { makeRoamer, ROOM } = await import("../scene/roam.js");
  const air = motes(layer.querySelector<HTMLCanvasElement>("canvas.roamair")!);
  const hand = layer.querySelector<HTMLElement>(".rhand")!;
  const bit = layer.querySelector<HTMLElement>(".rspeck")!;
  const box = document.createElement("canvas");
  box.className = "roamhim";
  layer.querySelector(".himbox")!.append(box);
  const stage: Roamer = await makeRoamer(box, h.look);
  let tall = 62;
  let size = 0;
  const s = { x: 0, y: 0, vx: 0, vy: 0, g: 0, up: false, want: -0.3, clip: 0, hidden: false, puff: "", at: "dock", here: null as Perch | null };
  const pose: Pose = { yaw: -0.3, tilt: 0, lean: 0, nod: 0, turn: 0, squash: 0, stretch: 0, sit: 0, roll: 0, shade: 1 };
  /** Where each of those is headed. They ease there by themselves. */
  const aim = { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 };
  let perches: Perch[] = [];
  let icons: DOMRect[] = [];
  let shown = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let measured = -9;
  let doing: { it: Script; wait: Wait; name: Deed | "chase" | "held" | "poke" } | null = null;
  const lately: Deed[] = [];
  let truth = h.read();
  let glow = truth.glow;
  stage.dust(glow, true);
  let feel: Feeling = null;
  const face = (f: Feeling) => { const g = glow <= 0 ? "off" : f; if (g !== feel) { feel = g; stage.face(g); } };
  const mood = () => spiritOf(glow);

  // ---- somewhere to stand ----
  // The next page of apps is there all along, just off the side. On a wide screen that's still on the screen, but nobody can see it.
  const inView = (el: Element, r: DOMRect) => { const c = el.closest(".strip,.widgets")?.getBoundingClientRect(); return !c || (r.left >= c.left - 4 && r.left + r.width * 0.5 <= c.right); };
  const seen = (r: DOMRect) => r.width > 8 && r.left >= -4 && r.right <= innerWidth + 4 && r.top > 0 && r.bottom < innerHeight + 40;
  const SPOTS: [string, Perch["kind"], (r: DOMRect) => [number, number, number]][] = [
    ["#dock", "dock", (r) => [r.left + 22, r.right - 22, r.top + 1]],
    [".widgets>*:first-child", "card", (r) => [r.left + 24, r.left + r.width * 0.5, r.top + 1]],
    ["#hero h1 svg", "name", (r) => [r.left + r.width * 0.05, r.left + r.width * 0.62, r.top + 2]],
  ];
  function look() {
    measured = clock;
    icons = [];
    const list: Perch[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("#hero .strip .tile[data-id]>span,#dock .dk[data-id]>span")) {
      const r = el.getBoundingClientRect();
      if (!seen(r) || !inView(el, r)) continue;
      icons.push(r);
      if (!el.closest("#dock")) list.push({ id: el.parentElement!.dataset.id!, kind: "app", l: r.left + 6, r: r.right - 6, y: r.top + 1 });
    }
    for (const [q, kind, f] of SPOTS) { const el = document.querySelector(q), r = el?.getBoundingClientRect(); if (el && r && seen(r) && inView(el, r)) { const [l, right, y] = f(r); if (y > tall * 1.15) list.push({ id: kind, kind, l, r: right, y }); } }
    perches = list;
    const t = clamp(Math.round(Math.min(innerHeight * 0.084, innerWidth * 0.176)), 50, innerWidth >= 900 ? 92 : 76);
    if (t !== tall || !size) { tall = t; size = Math.round(tall * ROOM); box.style.width = box.style.height = `${size}px`; }
  }
  const perch = (id: string) => perches.find((p) => p.id === id);
  const land = () => { s.up = false; s.vx = s.vy = 0; s.here = perch(s.at) ?? null; };

  // ---- getting about ----
  function* roll(x: number, quick = 1): Script {
    const top = { out: 0, low: 34, fine: 84, bright: 138 }[mood()] * quick * (tall / 62);
    if (!top) return;
    const x0 = s.x;
    while (Math.abs(x - s.x) > 1.5) {
      const d = x - s.x;
      const v = Math.sign(d) * Math.min(top, Math.abs(d) * 3.2 + 14, Math.abs(s.x - x0) * 5 + 26);
      s.want = Math.sign(d) * SIDE;
      s.vx = v;
      aim.lean = clamp(-v / 900, -0.16, 0.16);
      yield 0;
    }
    s.vx = 0;
    aim.lean = 0;
    pose.lean = clamp(pose.lean * -1.4, -0.12, 0.12);
    s.want = clamp((x - x0) / 400, -0.4, 0.4) || -0.3;
    yield 0.18;
  }
  /** One jump, from wherever he is to a spot on a perch. */
  function* jump(id: string, x: number, over = 30, lift: Move | null = null): Script {
    const p = perch(id);
    if (!p) return;
    aim.sit = 0;
    s.want = Math.abs(x - s.x) < 12 ? -0.25 : Math.sign(x - s.x) * SIDE * 0.8;
    aim.squash = -0.28;
    yield mood() === "low" ? 0.3 : 0.15;
    aim.squash = 0;
    const j = leap([s.x, s.y], [clamp(x, p.l, p.r), p.y], over);
    s.up = true; s.here = null; s.at = id; s.vx = j.vx; s.vy = j.vy; s.g = j.g;
    pose.stretch = 0.16;
    if (lift && j.long > 0.55) stage.act(lift);
    if (mood() === "bright") air.burst(s.x, s.y, 7, 46);
    h.noise("jump");
    const end = clock + j.long;
    yield () => clock >= end;
    const q = perch(id) ?? closest(perches, s.x, s.y);
    if (q) { s.at = q.id; s.y = q.y; s.x = clamp(s.x, q.l, q.r); }
    land();
    pose.squash = -0.26;
    pose.stretch = -0.06;
    air.puff(s.x, s.y, tall / 62);
    h.noise("land");
    yield 0.24;
    s.want = -0.28;
  }
  function* to(id: string, x: number, trick = false): Script {
    if (id !== s.at) yield* jump(id, x, trick ? 44 : 30, trick && mood() === "bright" && Math.random() < 0.4 ? "flip" : null);
    if (Math.abs(x - s.x) > 6) yield* roll(x);
  }
  const say = (glyph: string) => air.glyph(glyph, s.x + tall * 0.12, s.y - tall * 1.12, tall);

  // ---- everything he does ----
  function* look1(long: number): Script {
    for (let t = 0; t < long; ) { const n = 0.7 + Math.random(); aim.turn = (Math.random() - 0.5) * 0.9; aim.nod = (Math.random() - 0.6) * 0.22; yield n; t += n; }
    aim.turn = aim.nod = 0;
    yield 0.3;
  }
  function* sit(long: number, view: "out" | "up"): Script {
    aim.sit = 1;
    s.want = view === "up" ? Math.PI * 0.86 : -0.3;
    if (view === "up") aim.nod = -0.26;
    const end = clock + long;
    while (clock < end) { pose.roll = Math.sin(clock * 3.1) * 2.2; if (view === "out" && Math.random() < 0.006) { aim.turn = (Math.random() - 0.5) * 0.8; } yield 0; }
    aim.nod = aim.turn = 0;
    aim.sit = 0;
    s.want = -0.28;
    yield 0.4;
  }
  function* nap(long: number): Script {
    if (mood() !== "out") { face("sleepy"); aim.nod = 0.1; yield 0.9; }
    aim.sit = 1;
    s.want = -0.42;
    aim.lean = 0.2;
    const end = clock + long;
    let z = clock + 1.4;
    while (clock < end || mood() === "out") {
      aim.squash = Math.sin(clock * 1.5) * 0.028;
      if (mood() !== "out" && clock > z) { air.glyph("z", s.x + tall * 0.34, s.y - tall * 0.98, tall * 0.9); z = clock + 1.9; }
      yield 0;
    }
    aim.lean = aim.nod = aim.squash = aim.sit = 0;
    face("wide");
    pose.squash = 0.1;
    yield 0.7;
    face(null);
  }
  /** Down behind an icon, then just his eyes over the top of it. */
  function* peek(p: Perch, x: number, long: number): Script {
    if (s.at !== p.id) yield* jump(p.id, x);
    const hide = tall * 1.5;
    s.clip = p.y;
    s.here = null;
    const drop = function* (from: number, dest: number, sec: number): Script { for (let t = 0; t < sec; t += 1 / 60) { const k = Math.min(1, t / sec); s.y = p.y + from + (dest - from) * k * k * (3 - 2 * k); yield 0; } s.y = p.y + dest; };
    aim.squash = -0.1;
    yield* drop(0, hide, 0.26);
    aim.squash = 0;
    yield 0.8;
    s.want = -0.05;
    face("wide");
    yield* drop(hide, tall * 0.4, 0.5);
    for (let t = 0; t < long; t += 0.8) { aim.turn = Math.random() < 0.5 ? 0.6 : -0.6; yield 0.8; }
    aim.turn = 0;
    yield* drop(tall * 0.4, hide, 0.13);
    yield 0.5;
    face("happy");
    s.clip = 0;
    s.y = p.y;
    s.at = p.id;
    // And out he comes.
    const j = leap([s.x, p.y + 2], [s.x, p.y], 26);
    s.up = true; s.vx = 0; s.vy = j.vy; s.g = j.g;
    pose.stretch = 0.2;
    air.burst(s.x, s.y - 6, 9, 60);
    const end = clock + j.long;
    yield () => clock >= end;
    s.y = perch(p.id)?.y ?? s.y;
    land();
    pose.squash = -0.2;
    yield 0.8;
    face(null);
  }
  function* polish(long: number): Script {
    s.want = 0.2;
    aim.nod = 0.3;
    const end = clock + long;
    while (clock < end) { aim.lean = Math.sin(clock * 11) * 0.16; if (Math.random() < 0.16) air.twinkle(s.x + (Math.random() - 0.5) * tall * 0.8, s.y + Math.random() * tall * 0.5); yield 0; }
    aim.lean = aim.nod = 0;
    face("happy");
    yield 1;
    face(null);
  }
  /** Something's waiting in this one. He's not subtle about it. */
  function* show(long: number, live: boolean): Script {
    face(live ? "stars" : "wide");
    if (live) h.noise("live");
    say("!");
    const end = clock + long;
    while (clock < end) {
      aim.nod = 0.34;
      yield 0.22;
      aim.nod = 0;
      const p = perch(s.at);
      if (!p) break;
      const j = leap([s.x, p.y], [s.x, p.y], live ? 22 : 13);
      s.here = null; s.up = true; s.vx = 0; s.vy = j.vy; s.g = j.g; pose.stretch = 0.12;
      const down = clock + j.long;
      yield () => clock >= down;
      s.y = p.y;
      land();
      pose.squash = -0.2;
      if (live) air.burst(s.x, s.y - tall * 1.1, 6, 70);
      yield 0.1;
    }
    aim.nod = 0;
    face(null);
    yield 0.4;
  }
  /** One of his habits, on whatever he's stood on. He's drawn a good bit wider than he is, so there's room for all of it. */
  let did = "";
  function* habit(id?: string): Script {
    const q = (id ? truth.habits.find((h2) => h2.id === id) : undefined) ?? whichHabit(truth.habits, new Date().getHours(), did, Math.random);
    if (!q) return;
    did = q.id;
    s.want = 0;
    yield 0.35;
    let st = "wait" as "wait" | "on" | "no";
    void stage.habit(q).then((ok) => { st = ok ? "on" : "no"; }, () => { st = "no"; });
    const late = clock + 6;
    yield () => st !== "wait" || clock > late;
    if (st !== "on") return stage.drop();
    pose.yaw = 0;
    yield () => !stage.habited;
    feel = "wide";
    face(null);
    yield 0.5;
  }
  const TRICKS: [Move, number][] = [["spin", 1], ["flip", 1.2], ["dance", 3.1], ["zoom", 2.3], ["wave", 1.1]];
  function* carry(p: Plan): Script {
    const at = perch(p.to);
    if (!at) return;
    if (p.do !== "nap" || mood() !== "out") yield* to(p.to, p.x, p.do === "hop");
    switch (p.do) {
      case "look": yield* look1(p.long); break;
      case "sit": yield* sit(p.long, "out"); break;
      case "gaze": yield* sit(p.long, "up"); break;
      case "nap": yield* nap(p.long); break;
      case "yawn": face("sleepy"); aim.nod = -0.2; aim.squash = 0.07; yield 0.9; aim.nod = 0.12; aim.squash = -0.05; yield 0.6; aim.nod = aim.squash = 0; face(null); yield 0.3; break;
      case "peek": yield* peek(at, p.x, p.long); break;
      case "habit": yield* habit(); break;
      case "polish": yield* polish(p.long); break;
      case "show": case "live": yield* show(p.long, p.do === "live"); break;
      case "trick": { const [m, t] = TRICKS[Math.floor(Math.random() * TRICKS.length)]; face(Math.random() < 0.5 ? "happy" : null); stage.act(m); if (m !== "wave") air.burst(s.x, s.y - tall * 0.5, 10, 60); yield t; face(null); break; }
      default: yield p.long * 0.5;
    }
  }

  // ---- a speck of dust ----
  const mote = { on: false, x: 0, y: 0, vx: 0, vy: 0, held: 0, thrown: false, born: 0, rest: 0, tries: 0 };
  let nextMote = 7 + Math.random() * 6;
  function drift(x = 40 + Math.random() * (innerWidth - 80)) { Object.assign(mote, { on: true, x, y: -14, vx: 0, vy: 26, held: 0, thrown: false, born: clock, rest: 0, tries: 0 }); bit.hidden = false; }
  function gone(why: "eaten" | "faded") {
    mote.on = false;
    bit.hidden = true;
    nextMote = clock + 26 + Math.random() * 34;
    if (why === "faded") return air.burst(mote.x, mote.y, 6, 20);
    air.pull(mote.x, mote.y, () => { const [a, b] = stage.tip(); return [s.x + (a - 0.5) * size, s.y - (stage.foot - b) * size]; });
    h.noise("eat");
    face("happy");
    if (!s.up) stage.act("spin");
    glow = Math.min(1, glow + 0.06);
    stage.dust(glow);
    void h.caught().then(() => setTimeout(() => { if (!doing || doing.name !== "nap") face(null); }, 900));
  }
  const tip = (): [number, number] => { const [a, b] = stage.tip(); return [s.x + (a - 0.5) * size, s.y - (stage.foot - b) * size]; };
  function* chase(): Script {
    aim.sit = 0;
    face("wide");
    s.want = clamp((mote.x - s.x) / 200, -0.7, 0.7);
    aim.nod = -0.28;
    if (!mote.tries) { say("!"); h.noise("notice"); }
    yield 0.5;
    while (mote.on && mote.tries < 5) {
      // Get under it.
      const below = perches.filter((p) => p.y > mote.y + 30 && p.kind !== "name");
      const p = closest(below.filter((q) => q.kind === "dock" || q.kind === "card" || Math.abs((q.l + q.r) / 2 - mote.x) < 90), mote.x, mote.y + 90) ?? perch("dock") ?? perches[0];
      if (!p) return;
      const x = clamp(mote.x + mote.vx * 0.4, p.l, p.r);
      if (p.id !== s.at) yield* jump(p.id, x);
      if (!mote.on) break;
      s.want = clamp((mote.x - s.x) / 200, -0.8, 0.8);
      if (Math.abs(mote.x - s.x) > tall * 1.1 && Math.abs(clamp(mote.x, p.l, p.r) - s.x) > 8) { yield* roll(clamp(mote.x + mote.vx * 0.5, p.l, p.r), 1.7); continue; }
      const up = s.y - tall * 1.1 - mote.y;
      if (up > tall * 2.6 || mote.held) { aim.nod = -0.3; aim.lean = Math.sin(clock * 9) * 0.06; yield 0.12; continue; }
      if (up < -tall * 1.2) { yield 0.3; if (mote.rest) break; continue; }
      // Go for it. He doesn't always get it first time, unless it was sent his way.
      mote.tries += 1;
      const off = mote.thrown || mote.tries > 2 ? 0 : (Math.random() < 0.5 ? 1 : -1) * tall * (0.55 + Math.random() * 0.5) * (Math.random() < 0.55 ? 1 : 0);
      aim.nod = 0;
      aim.squash = -0.26;
      yield 0.16;
      aim.squash = 0;
      const at = perch(s.at);
      if (!at) break;
      const land1 = clamp(mote.x + mote.vx * 0.5 + (mote.x - s.x) * 0.7 + off, at.l, at.r);
      const j = leap([s.x, s.y], [land1, at.y], Math.max(18, up + tall * 0.2));
      s.here = null; s.up = true; s.vx = j.vx; s.vy = j.vy; s.g = j.g; pose.stretch = 0.2;
      h.noise("jump");
      const end = clock + j.long;
      yield () => clock >= end;
      s.y = at.y;
      land();
      pose.squash = -0.28;
      air.puff(s.x, s.y, tall / 62);
      if (!mote.on) break;
      h.noise("miss");
      face("sleepy");
      aim.lean = 0.24;
      yield 0.35;
      aim.lean = 0;
      face("wide");
      yield 0.3;
    }
    aim.nod = aim.lean = 0;
    yield 0.9;
    if (glow > 0) face(null);
  }
  function float(dt: number) {
    if (!mote.on) { if (shown && !truth.calm && !truth.edit && truth.specks > 0 && clock > nextMote) drift(); return; }
    if (!mote.held) {
      const slow = Math.exp(-dt * 1.7);
      mote.vx = mote.vx * slow + Math.sin((clock - mote.born) * 1.3) * 16 * dt * 1.7;
      mote.vy = mote.vy * slow + 27 * (1 - slow);
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.x < 14 || mote.x > innerWidth - 14) { mote.vx *= -0.6; mote.x = clamp(mote.x, 14, innerWidth - 14); }
      if (mote.y < 14 && mote.vy < 0) { mote.y = 14; mote.vy *= -0.4; }
      const floor = (perch("dock")?.y ?? innerHeight) - 5;
      if (mote.y > floor) { mote.y = floor; mote.vx *= 0.9; mote.rest += dt; }
      if (mote.rest > 14) return gone("faded");
    }
    const [tx, ty] = tip();
    const near = Math.min(Math.hypot(tx - mote.x, ty - mote.y), Math.hypot(s.x - mote.x, s.y - tall * 0.5 - mote.y) * 1.1);
    if (!s.clip && near < tall * (mote.held || mote.thrown ? 0.62 : 0.42)) return gone("eaten");
    if (!truth.calm && Math.random() < dt * 14) air.dust(mote.x, mote.y, 3);
    const over = icons.some((r) => mote.x > r.left - 4 && mote.x < r.right + 4 && mote.y > r.top - 4 && mote.y < r.bottom + 4);
    bit.style.transform = `translate3d(${mote.x}px,${mote.y}px,0)`;
    bit.style.pointerEvents = over && !mote.held ? "none" : "auto";
    if (mood() !== "out" && !s.up && doing?.name !== "chase" && doing?.name !== "held" && !s.clip && mote.y > innerHeight * 0.16 && mote.tries < 5 && !mote.rest) start("chase", chase());
  }

  // ---- fingers ----
  const off = new AbortController();
  const sig = { signal: off.signal };
  let grip: { id: number; x: number; y: number; dx: number; dy: number; t: number; vx: number; vy: number; far: boolean } | null = null;
  hand.addEventListener("pointerdown", (e) => {
    if (grip || (e.pointerType === "mouse" && e.button)) return;
    grip = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - s.x, dy: e.clientY - s.y, t: e.timeStamp, vx: 0, vy: 0, far: false };
    try { hand.setPointerCapture(e.pointerId); } catch { /* A test's finger. */ }
  }, sig);
  hand.addEventListener("pointermove", (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    if (!grip.far && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 9 && glow > 0 && !truth.calm) { grip.far = true; h.lifted(); start("held", held()); }
    if (!grip.far) return;
    const dt = Math.max(0.004, (e.timeStamp - grip.t) / 1000);
    grip.vx = grip.vx * 0.6 + ((e.clientX - grip.x) / dt) * 0.4;
    grip.vy = grip.vy * 0.6 + ((e.clientY - grip.y) / dt) * 0.4;
    grip.x = e.clientX; grip.y = e.clientY; grip.t = e.timeStamp;
  }, sig);
  const letGo = (e: PointerEvent) => {
    if (!grip || grip.id !== e.pointerId) return;
    const was = grip;
    grip = null;
    if (was.far) return;
    if (e.type === "pointerup") poked();
  };
  hand.addEventListener("pointerup", letGo, sig);
  hand.addEventListener("pointercancel", letGo, sig);
  hand.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poked(); } }, sig);
  function poked() {
    const p = h.tapped();
    if (!p || glow <= 0) return;
    start("poke", (function* (): Script { aim.sit = aim.lean = aim.nod = 0; s.want = -0.15; face("happy"); if (!truth.calm) stage.act(p.move); say(p.puff); yield p.move === "dance" ? 3 : 1.4; face(null); })());
  }
  /** Picked up. He dangles, and he can't decide whether he likes it. */
  function* held(): Script {
    s.here = null; s.up = false; s.clip = 0;
    face("wide");
    aim.sit = 0;
    s.want = -0.1;
    let lx = s.x;
    while (grip) {
      s.x = grip.x - grip.dx;
      s.y = grip.y - grip.dy;
      const v = (s.x - lx) * 60;
      lx = s.x;
      aim.tilt = clamp(-v / 1100, -0.55, 0.55);
      aim.stretch = 0.08;
      pose.roll = Math.sin(clock * 16) * 9;
      yield 0;
    }
    aim.stretch = 0;
    aim.tilt = 0;
    h.dropped();
    // Whatever's under him when he's let go.
    const p = closest(perches.filter((q) => q.y >= s.y - 10 && s.x > q.l - 26 && s.x < q.r + 26), s.x, s.y) ?? closest(perches, s.x, s.y);
    if (!p) return;
    s.at = p.id;
    const x = clamp(s.x, p.l, p.r);
    const far = Math.max(1, p.y - s.y);
    if (far > 6 && s.y < p.y) { const g = 1500; const long = Math.sqrt((2 * far) / g); s.up = true; s.g = g; s.vy = 0; s.vx = (x - s.x) / long; const end = clock + long; yield () => clock >= end; }
    s.x = x; s.y = p.y;
    land();
    pose.squash = -clamp(far / 500, 0.16, 0.42);
    air.puff(s.x, s.y, 1 + far / 300);
    h.noise("land");
    if (far > 180) { face("wink"); aim.lean = 0.2; yield 0.5; aim.lean = -0.16; yield 0.4; aim.lean = 0; yield 0.3; } else { face("happy"); yield 0.8; }
    face(null);
  }
  let hold: { id: number; x: number; y: number; t: number } | null = null;
  bit.addEventListener("pointerdown", (e) => { if (!mote.on) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; mote.held = 1; mote.vx = mote.vy = 0; mote.rest = 0; try { bit.setPointerCapture(e.pointerId); } catch { /* A test's finger. */ } }, sig);
  bit.addEventListener("pointermove", (e) => {
    if (!hold || hold.id !== e.pointerId) return;
    const dt = Math.max(0.004, (e.timeStamp - hold.t) / 1000);
    mote.vx = mote.vx * 0.5 + ((e.clientX - hold.x) / dt) * 0.5;
    mote.vy = mote.vy * 0.5 + ((e.clientY - hold.y) / dt) * 0.5;
    mote.x = e.clientX; mote.y = e.clientY;
    hold = { id: hold.id, x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, sig);
  const flick = (e: PointerEvent) => { if (!hold || hold.id !== e.pointerId) return; hold = null; mote.held = 0; mote.thrown = true; mote.tries = Math.min(mote.tries, 3); mote.vx = clamp(mote.vx, -1300, 1300); mote.vy = clamp(mote.vy, -1300, 1300); };
  bit.addEventListener("pointerup", flick, sig);
  bit.addEventListener("pointercancel", flick, sig);

  // ---- one frame ----
  function start(name: NonNullable<typeof doing>["name"], it: Script) {
    stage.drop();
    if (s.clip && name !== "chase") { s.clip = 0; const p = perch(s.at); if (p) { s.y = p.y; land(); } }
    Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 });
    if (name !== "poke") s.vx = s.up ? s.vx : 0;
    // Told something new in mid air, he still has to come down first.
    doing = { name, wait: 0, it: s.up && name !== "held" ? (function* (): Script { yield* down(); yield* it; })() : it };
  }
  function* down(): Script { const p = closest(perches.filter((q) => q.y >= s.y - 4 && s.x > q.l - 30 && s.x < q.r + 30), s.x, s.y) ?? perch("dock"); if (!p) return; s.at = p.id; yield () => s.y >= p.y && s.vy >= 0; s.y = p.y; s.x = clamp(s.x, p.l, p.r); land(); pose.squash = -0.2; }
  function think() {
    if (!perches.length) return;
    if (truth.edit) return start("look", (function* (): Script { const d = perch("dock"); if (d && s.at !== "dock") yield* jump("dock", d.l + (d.r - d.l) * 0.12); face("wide"); yield* look1(2); })());
    const p = decide({ perches, at: s.at, x: s.x, spirit: mood(), hour: new Date().getHours(), live: truth.live, calls: truth.calls, habits: truth.habits.length > 0 && truth.glow > 0, last: lately }, Math.random);
    lately.push(p.do);
    lately.splice(0, lately.length - 5);
    start(p.do, carry(p));
  }
  function run() {
    if (!doing) return think();
    const w = doing.wait;
    if (typeof w === "number" ? clock < w : !w()) return;
    const r = doing.it.next();
    if (r.done) { doing = null; return; }
    doing.wait = typeof r.value === "number" ? clock + r.value : r.value;
  }
  const toward = (a: number, b: number, k: number) => a + (b - a) * k;
  function settle(dt: number) {
    const k = 1 - Math.exp(-dt * 11);
    let d = s.want - pose.yaw;
    d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
    pose.yaw += d * (1 - Math.exp(-dt * 8));
    for (const q of ["lean", "nod", "turn", "stretch", "tilt"] as const) pose[q] = toward(pose[q], aim[q], k);
    pose.squash = toward(pose.squash, aim.squash, 1 - Math.exp(-dt * 13));
    pose.sit = toward(pose.sit, aim.sit, 1 - Math.exp(-dt * 7));
    if (doing?.name !== "sit" && doing?.name !== "gaze" && doing?.name !== "held") pose.roll = (s.vx / (tall * 0.102)) * (Math.cos(pose.yaw) < 0 ? -1 : 1) * (s.vx < 0 ? -1 : 1);
    pose.shade = toward(pose.shade, s.up || s.clip || !s.here || pose.sit > 0.5 ? 0 : 1, k);
  }
  function paint(dt: number) {
    const px = Math.round(size * Math.min(3, devicePixelRatio || 1));
    stage.draw(dt, pose, px);
    const [x, y] = [s.x - size / 2, s.y - stage.foot * size];
    box.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
    box.style.clipPath = s.clip ? `inset(0 0 ${Math.max(0, y + size - s.clip).toFixed(1)}px 0)` : "";
    // His handle: his body, less any icon that's behind it. Nothing at all in the air, or while they're moving their apps.
    const idle = !s.up && !s.clip && !truth.edit;
    let top = s.y - tall * 1.02;
    for (const r of icons) if (r.right > s.x - tall * 0.42 && r.left < s.x + tall * 0.42 && r.top < s.y - 6 && r.bottom > top) top = r.bottom + 1;
    const high = s.y - top;
    hand.style.pointerEvents = (idle && high > 16) || grip ? "auto" : "none";
    hand.style.transform = `translate3d(${(s.x - tall * 0.42).toFixed(1)}px,${top.toFixed(1)}px,0)`;
    hand.style.width = `${(tall * 0.84).toFixed(1)}px`;
    hand.style.height = `${Math.max(0, high).toFixed(1)}px`;
  }
  let odd = 0;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (document.hidden || stage.lost.on) { last = now; return; }
    // Flat out while he's going somewhere, half as often while he isn't.
    const lazy = !s.up && !s.vx && !mote.on && !grip && !air.busy() && doing?.name !== "chase" && !stage.habited;
    if (lazy && (odd ^= 1)) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (document.querySelector("dialog[open]")) return;
    tick(dt);
    paint(dt);
    air.draw(dt);
  }
  function tick(dt: number) {
    clock += dt;
    truth = h.read();
    if (Math.abs(truth.glow - glow) > 0.004) { const woke = glow <= 0 && truth.glow > 0; glow = truth.glow; stage.dust(glow); if (woke || glow <= 0) { stage.drop(); feel = "wide"; face(null); doing = null; } }
    if (clock - measured > 0.5) look();
    // What he's on might be moving: a page swiped away, a card that just grew.
    if (s.here && !s.up && !grip) {
      const el = s.here.kind === "app" ? document.querySelector(`#hero .strip .tile[data-id="${CSS.escape(s.here.id)}"]>span`) : null;
      const r = el?.getBoundingClientRect();
      if (r && (Math.abs(r.left + 6 - s.here.l) > 0.4 || Math.abs(r.top + 1 - s.here.y) > 0.4)) { s.x += r.left + 6 - s.here.l; s.y = r.top + 1; s.here = { ...s.here, l: r.left + 6, r: r.right - 6, y: r.top + 1 }; look(); }
      const p = perch(s.at);
      if (!p) { const d = perch("dock") ?? perches[0]; if (d) { s.x = clamp(s.x, 10, innerWidth - 10); start("hop", jump(d.id, clamp(s.x, d.l, d.r))); } }
      else if (s.here.kind !== "app") { s.y = p.y; s.here = p; s.x = clamp(s.x, p.l, p.r); }
    }
    if (!truth.calm) run();
    else if (mood() === "out") Object.assign(aim, { sit: 1, lean: 0.2 });
    if (s.up) { s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (mood() === "bright") air.dust(s.x, s.y - tall * 0.95, 5); } else if (!grip) s.x += s.vx * dt;
    if (!s.up && mood() === "bright" && Math.abs(s.vx) > 40 && Math.random() < dt * 40) air.dust(s.x - Math.sign(s.vx) * tall * 0.2, s.y - tall * (0.9 + Math.random() * 0.2), 4);
    float(dt);
    settle(dt);
  }
  look();
  const first = perch("dock") ?? perches[0];
  if (first) { s.at = first.id; s.here = first; s.x = first.l + (first.r - first.l) * 0.84; s.y = first.y; }
  if (glow <= 0) { feel = null; face("off"); pose.sit = aim.sit = 1; pose.lean = aim.lean = 0.2; }
  addEventListener("resize", () => { measured = -9; air.size(); }, sig);
  return {
    show(on) {
      if (on === shown) return;
      shown = on;
      cancelAnimationFrame(raf);
      layer.classList.toggle("away", !on);
      if (!on) { grip = null; if (doing?.name === "habit") doing = null; stage.drop(); if (mote.on && !mote.held) { mote.on = false; bit.hidden = true; nextMote = clock + 6; } return; }
      last = 0;
      look();
      const p = perch(s.at) ?? perch("dock");
      if (p && !s.up) { s.at = p.id; s.here = p; s.y = p.y; s.x = clamp(s.x, p.l, p.r); s.clip = 0; }
      raf = requestAnimationFrame(frame);
    },
    wear: (m) => void stage.wear(m).then(() => { const f = feel; feel = "wide"; face(f); }),
    at: () => ({ x: s.x, y: s.y, tall }),
    changed() { measured = -9; },
    act(m, puff) { stage.act(m); if (puff) say(puff); },
    go(d, id) { const p = perch(id ?? s.at) ?? perches[0]; start(d, carry({ do: d, to: p.id, x: p.kind === "app" ? (p.l + p.r) / 2 : p.l + (p.r - p.l) * 0.3, long: 4 })); },
    speck: (x) => drift(x),
    skip(sec) { for (let i = 0; i < sec * 60; i += 1) { tick(1 / 60); if (stage.habited && i % 2) paint(1 / 30); if (i % 6 === 0) air.draw(1 / 10); } return { do: doing?.name ?? "", at: s.at, x: s.x, y: s.y, up: s.up, mote: mote.on }; },
    dispose() { cancelAnimationFrame(raf); off.abort(); stage.dispose(); box.remove(); air.clear(); },
  };
}
