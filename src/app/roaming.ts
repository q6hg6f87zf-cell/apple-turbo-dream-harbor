import { closest, decide, leap, onRounds, type Deed, type Perch, type Plan } from "../lib/home/roam";
import { spiritOf } from "../lib/home/dust";
import { whichHabit, type Quirk } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import type { AtGlass, Feeling, Near, Roamer } from "../scene/roam.js";
import type { Move } from "../scene/mini.js";
import { answer, between, TURN, type Felt, type Pull } from "../lib/home/tilt";
import { motes } from "./motes";
import type { Pane } from "./pane";
import { tumbling, type Bump, type Holding, type Script, type State } from "./tumble";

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
  noise(what: "notice" | "miss" | "live" | "eat" | Bump, /** 0 to 1, how hard. */ hard?: number): void;
  /** Somebody's knocked and he's on his way over, or he's gone home again. */
  atGlass(up: boolean): void;
  /** Flung at the edge of the screen. Whether there's anywhere for him to go, and if so he's just gone. */
  edge(side: -1 | 1): boolean;
  left(side: -1 | 1, high: number): void;
  /** How it sounds while he's there. */
  glass(what: AtGlass | "knock", a?: number, b?: number): void;
  /** They've tapped bare glass: a proper tap, the sort a phone will take an answer from. */
  bare(): void;
  /** What it's all called, for anybody listening instead of looking. */
  words: { leave: string; pane: string };
  /** How the phone's being held, this frame. */
  feel(dt: number): Felt;
  /** The last push it was given. */
  jolt(): Pull;
};
export type Loose = { show(on: boolean): void; wear(m: Mini): void; at(): { x: number; y: number; tall: number }; changed(): void; act(m: Move, puff?: string): void; call(): void; leave(side: -1 | 1): void; out(on: boolean, side?: -1 | 1, high?: number, proud?: boolean): void; away(): boolean; greet(x: number, kind: "hello" | "five" | "dance"): void; spots(): Perch[]; /** Straight to something. */ go(d: Deed, to?: string, long?: number): void; speck(x?: number): void; knock(x: number, y: number): Promise<void>; skip(sec: number): object; dispose(): void };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
/** Facing one way or the other, but never quite side on, so you always see some of his face. */
const SIDE = 0.98;
/** What the phone does to him. Nothing he'd sooner be doing gets in the way of these. */
const THROWN = new Set(["slip", "fall", "toss", "leave", "enter"]);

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
  const s: State = { x: 0, y: 0, vx: 0, vy: 0, g: 0, up: false, want: -0.3, clip: 0, at: "dock", here: null, rot: 0, lift: 0, side: "down", hang: null, free: false, flat: 0, spun: [0, 0] };
  const pose: Holding = { yaw: -0.3, tilt: 0, lean: 0, nod: 0, turn: 0, squash: 0, stretch: 0, sit: 0, roll: 0, shade: 1, whip: 0, long: 1, hook: 0, gaze: [0, 0], look: null };
  /** Where each of those is headed. They ease there by themselves. */
  const aim = { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 };
  let perches: Perch[] = [];
  let icons: DOMRect[] = [];
  let shown = false;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let measured = -9;
  let doing: { it: Script; wait: number | (() => boolean); name: Deed | "chase" | "held" | "poke" | "slip" | "fall" | "toss" | "leave" | "enter" | "greet" } | null = null;
  let step = 1 / 60;
  /** Stood as straight as he's going to be. */
  let steady = true;
  let felt: Felt = { side: "down", lean: 0, slip: false, shake: 0, tossed: false };
  const lately: Deed[] = [];
  /** He isn't on this phone at all. */
  let off1 = false;
  /** How fast he was going when they let go of him. */
  let flung = { vx: 0, vy: 0 };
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
      if (!el.closest("#dock")) list.push({ id: el.parentElement!.dataset.id!, kind: "app", l: r.left + 6, r: r.right - 6, y: r.top + 1, e: [r.left, r.right] });
    }
    for (const [q, kind, f] of SPOTS) { const el = document.querySelector(q), r = el?.getBoundingClientRect(); if (el && r && seen(r) && inView(el, r)) { const [l, right, y] = f(r); if (y > tall * 1.15) list.push({ id: kind, kind, l, r: right, y, e: [r.left, r.right] }); } }
    perches = list;
    const t = clamp(Math.round(Math.min(innerHeight * 0.084, innerWidth * 0.176)), 50, innerWidth >= 900 ? 92 : 76);
    if (t !== tall || !size) { tall = t; size = Math.round(tall * ROOM); box.style.width = box.style.height = `${size}px`; }
  }
  const perch = (id: string) => perches.find((p) => p.id === id);
  /** Somewhere in his picture (0 to 1 each way), as somewhere on the page. */
  const place = (a: number, b: number): [number, number] => {
    const [oa, ob] = s.hang ? stage.hook() : [0.5, stage.foot];
    const [dx, dy] = [(a - oa) * size, (b - ob) * size];
    const [c, n] = [Math.cos(s.rot), Math.sin(s.rot)];
    return [(s.hang?.x ?? s.x + n * s.lift) + dx * c - dy * n, (s.hang?.y ?? s.y - c * s.lift) + dx * n + dy * c];
  };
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
  const say = (glyph: string) => { const [x, y] = place(0.5 + (tall * 0.12) / size, stage.foot - (tall * 1.12) / size); air.glyph(glyph, x, y, tall); };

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
  // ---- his rounds ----
  const dark = layer.querySelector<HTMLCanvasElement>("canvas.roamdark")!;
  /** Lit in the middle, where his antenna is, and night everywhere else. It's drawn small once and stretched, so moving it costs nothing. */
  const DARK = 256;
  { dark.width = dark.height = DARK; const x = dark.getContext("2d")!; const img = x.createImageData(DARK, DARK); for (let j = 0; j < DARK; j += 1) for (let i = 0; i < DARK; i += 1) { const r = Math.hypot(i - DARK / 2 + 0.5, j - DARK / 2 + 0.5) / DARK; const k = Math.min(1, Math.max(0, (r - 0.012) / 0.15)); const e = k * k * (3 - 2 * k); const q = (j * DARK + i) * 4; const warm = 1 - Math.min(1, e * 1.6); img.data[q] = 5 + 250 * warm; img.data[q + 1] = 6 + 186 * warm; img.data[q + 2] = 24 + 72 * warm; img.data[q + 3] = 255 * (0.13 * warm + 0.86 * e) + (Math.random() - 0.5) * 3; } x.putImageData(img, 0, 0); }
  let lights = 0;
  let lastRounds = -999;
  function lamp(dt: number) {
    const on = doing?.name === "rounds" && !truth.edit ? 1 : 0;
    lights += (on - lights) * (1 - Math.exp(-dt * (on ? 1.5 : 7)));
    layer.closest(".os")?.classList.toggle("lampout", lights > 0.25);
    if (lights < 0.004 && !on) { if (lights) { lights = 0; dark.style.opacity = "0"; dark.hidden = true; } return; }
    dark.hidden = false;
    const wide = Math.max(innerWidth, innerHeight) * 2.3;
    const [x, y] = tip();
    // A flame's never quite the same twice running.
    const k = 1 + 0.018 * Math.sin(clock * 9.1) + 0.012 * Math.sin(clock * 23.7);
    dark.style.opacity = lights.toFixed(3);
    dark.style.width = dark.style.height = `${wide}px`;
    dark.style.transform = `translate3d(${(x - wide / 2).toFixed(1)}px,${(y - wide / 2).toFixed(1)}px,0) scale(${k.toFixed(4)})`;
  }
  /** Round the lot with a light, making sure everything's where it was. */
  function* rounds(): Script {
    lastRounds = clock;
    const d = perch("dock");
    if (!d) return;
    const left = s.x < (d.l + d.r) / 2;
    if (s.at !== "dock") yield* jump("dock", clamp(s.x, d.l, d.r));
    face("wide");
    yield 1.4;
    face(null);
    const slow = function* (x: number): Script { const top = 46 * (tall / 62); while (Math.abs(x - s.x) > 2) { const v = clamp((x - s.x) * 2, -top, top); s.want = Math.sign(v) * SIDE; s.vx = v; aim.lean = -v / 1200; pose.look = [Math.sin(clock * 1.3) * 0.7, Math.sin(clock * 0.9) * 0.5]; yield 0; } s.vx = 0; aim.lean = 0; pose.look = null; yield 0.25; };
    const [from, over] = left ? [d.l + 10, d.r - 10] : [d.r - 10, d.l + 10];
    yield* slow(from + (over - from) * 0.42);
    aim.nod = 0.2; s.want = -0.2; yield 0.9; aim.nod = 0;
    // Up among them, for a look at one or two.
    const apps = perches.filter((p) => p.kind === "app").sort((p, q) => q.y - p.y || Math.abs(p.l - s.x) - Math.abs(q.l - s.x));
    for (const p of [apps[Math.floor(Math.random() * Math.min(3, apps.length))], apps[Math.min(apps.length - 1, 3 + Math.floor(Math.random() * 3))]]) {
      if (!perch(p.id)) continue;
      yield* jump(p.id, (p.l + p.r) / 2);
      for (const side of [-0.6, 0.6]) { s.want = side; aim.nod = 0.14; yield 0.85; }
      aim.nod = 0;
    }
    const e = perch("dock");
    if (e) { yield* jump("dock", clamp(s.x, e.l, e.r)); yield* slow(over); }
    s.want = -0.25; face("happy"); yield 0.8; face(null);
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
      case "rounds": yield* rounds(); break;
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
    air.pull(mote.x, mote.y, tip);
    h.noise("eat");
    face("happy");
    if (!s.up) stage.act("spin");
    glow = Math.min(1, glow + 0.06);
    stage.dust(glow);
    void h.caught().then(() => setTimeout(() => { if (!doing || doing.name !== "nap") face(null); }, 900));
  }
  const tip = (): [number, number] => place(...stage.tip());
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
    if (!mote.on) { if (shown && !truth.calm && !truth.edit && doing?.name !== "rounds" && truth.specks > 0 && clock > nextMote) drift(); return; }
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
    if (mood() !== "out" && !s.up && doing?.name !== "chase" && doing?.name !== "held" && !(doing && THROWN.has(doing.name)) && s.side === "down" && !s.clip && mote.y > innerHeight * 0.16 && mote.tries < 5 && !mote.rest) start("chase", chase());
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
    flung = e.timeStamp - was.t < 90 ? { vx: was.vx, vy: was.vy } : { vx: 0, vy: 0 };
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
    s.side = "down"; s.hang = null; s.free = false; s.lift = s.flat = 0; pose.long = 1; pose.look = null;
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
    // Thrown at the side of the phone, or let go right on the edge of it. If there's anybody to see, that's him off.
    const on1 = s.x + flung.vx * 0.13;
    const lip = tall * 0.3;
    const side = on1 < lip ? -1 : on1 > innerWidth - lip ? 1 : 0;
    if (side && (Math.abs(flung.vx) > 560 || s.x < lip || s.x > innerWidth - lip)) {
      if (h.edge(side)) return yield* leave(side, Math.max(700, Math.abs(flung.vx)), flung.vy);
      // Nobody about. The glass is as far as he gets.
      const x = side < 0 ? tall * 0.4 : innerWidth - tall * 0.4;
      for (let i = 0; i < 12 && (x - s.x) * side > 2; i += 1) { s.x += side * Math.min((x - s.x) * side, Math.max(500, Math.abs(flung.vx)) * step); yield 0; }
      s.x = x; pose.squash = 0.2; h.noise("bonk", 0.8); air.burst(x + side * tall * 0.3, s.y - tall * 0.5, 7, 90); face("squint"); yield 0.16;
    }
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
  /** Off the side of the screen, and out of this phone. */
  function* leave(side: number, v = 900, vy = 0): Script {
    s.free = true; s.here = null; s.up = false; s.clip = 0;
    face("wide");
    h.noise("jump");
    aim.sit = 0;
    s.want = side * SIDE;
    const high = clamp((s.y - tall * 0.4) / innerHeight, 0.08, 0.92);
    let puff = 0;
    let [vx, dy] = [side * Math.min(2200, v), clamp(vy, -900, 500)];
    while (s.x > -size * 0.5 && s.x < innerWidth + size * 0.5) { const dt = step; vx += side * 1800 * dt; dy += 700 * dt; s.x += vx * dt; s.y += dy * dt; s.rot += side * 5 * dt; pose.roll = side * 30; aim.stretch = 0.12; if (clock > puff) { puff = clock + 0.02; air.dust(s.x - side * tall * 0.3, s.y - tall * (0.2 + Math.random() * 0.7), 7); } yield 0; }
    vanish(true);
    h.left(side < 0 ? -1 : 1, high);
  }
  function vanish(on: boolean) {
    off1 = on;
    box.style.visibility = on ? "hidden" : "";
    if (on) { doing = null; s.free = false; s.hang = null; s.up = false; s.rot = s.lift = s.flat = s.clip = 0; s.vx = s.vy = 0; hand.style.pointerEvents = "none"; if (mote.on) { mote.on = false; bit.hidden = true; } }
    end.on = false;
  }
  /** In from the side, the way he went out, with a skid at the end of it. */
  function* enter(side: number, high: number, proud: boolean): Script {
    const d = perch("dock") ?? perches[0];
    if (!d) return;
    s.free = true; s.here = null; s.up = false; s.rot = side * 0.5;
    s.x = side < 0 ? -tall : innerWidth + tall;
    s.y = clamp(high * innerHeight + tall * 0.4, tall, d.y - 20);
    pose.yaw = s.want = -side * SIDE;
    face("wide");
    h.noise("jump");
    const to = clamp(side < 0 ? innerWidth * 0.4 : innerWidth * 0.6, d.l + 20, d.r - 20);
    const j = leap([s.x, s.y], [to - (to - s.x) * 0.3, d.y], 40);
    const [x0, y0] = [s.x, s.y];
    for (let t = 0; t < j.long; t += step) { const k = t / j.long; s.x = x0 + j.vx * t; s.y = y0 + j.vy * t + (j.g * t * t) / 2; s.rot = side * 0.5 * (1 - k) - side * TAU * (proud ? 0 : k); pose.roll = -side * 26; if (Math.random() < 0.6) air.dust(s.x + side * tall * 0.2, s.y - tall * 0.5, 7); yield 0; }
    s.rot = 0; s.y = d.y; s.at = d.id; s.x = x0 + j.vx * j.long;
    pose.squash = -0.3;
    air.puff(s.x, s.y, 1.3);
    h.noise("land");
    // Brakes on, and leaning right back against it.
    h.noise("slip");
    for (let v = j.vx; Math.abs(v) > 24; ) { v *= Math.exp(-step * 5.2); s.x = clamp(s.x + v * step, d.l, d.r); aim.lean = clamp(v / 900, -0.34, 0.34); pose.roll = 0; if (Math.random() < step * 40) air.puff(s.x + Math.sign(v) * 6, s.y, 0.6); yield 0; }
    s.free = false;
    land();
    aim.lean = 0;
    s.want = -0.2;
    yield 0.2;
    face("happy");
    if (proud) { stage.act("spin"); air.burst(s.x, s.y - tall, 16, 120); say("★"); } else say("♪");
    yield 1.2;
    face(null);
  }
  /** Company. He goes over and looks pleased about it. */
  function* greet(x: number, kind: "hello" | "five" | "dance"): Script {
    const d = perch("dock");
    if (!d) return;
    const side = s.x < x ? -1 : 1;
    const gap = tall * (kind === "hello" ? 1.5 : 0.86);
    const at = clamp(x + side * gap, d.l, d.r);
    if (s.at !== "dock") yield* jump("dock", at);
    if (Math.abs(at - s.x) > 6) yield* roll(at, 2.2);
    s.want = -side * 0.8;
    yield 0.16;
    if (kind === "dance") { s.want = 0; face("happy"); stage.act("dance"); say("♪"); yield 3.1; face(null); return; }
    if (kind === "hello") { face("happy"); stage.act("wave"); say("!"); yield 1; stage.act("hop"); yield 1.1; face(null); return; }
    // Up together, and their antennas meet at the top.
    aim.squash = -0.28; yield 0.2; aim.squash = 0;
    const j = leap([s.x, d.y], [s.x, d.y], tall * 0.62);
    s.here = null; s.up = true; s.vx = 0; s.vy = j.vy; s.g = j.g; pose.stretch = 0.16; aim.lean = -side * 0.34; face("happy");
    const [mid, down1] = [clock + j.long / 2, clock + j.long];
    yield () => clock >= mid;
    air.burst(x + side * tall * 0.42, s.y - tall * 1.05, 18, 150);
    air.twinkle(x + side * tall * 0.42, s.y - tall * 1.05, 2);
    yield () => clock >= down1;
    s.y = d.y; land(); pose.squash = -0.26; aim.lean = 0; air.puff(s.x, s.y, 1);
    say("★");
    yield 0.8;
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

  // ---- somebody's knocking ----
  let near: { it: Near; pane: Pane; /** By a button, so whatever had the keyboard's attention gets it back after. */ called: boolean } | null = null;
  let coming = false;
  let tapped: { x: number; y: number; t: number } | null = null;
  let down1: { x: number; y: number; t: number } | null = null;
  /** Bare glass: nothing under the finger that does anything. */
  const bare = (e: Event) => { const el = e.target as Element | null; return Boolean(el?.closest?.(".os")) && !el!.closest("button,a,input,textarea,select,label,summary,dialog,[role=dialog],[role=button],.roam>*,.widgets,.win") && !document.querySelector("dialog[open]"); };
  document.addEventListener("pointerdown", (e) => { down1 = !near && shown && !truth.edit && e.isPrimary && bare(e) ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, { passive: true, ...sig });
  document.addEventListener("pointerup", (e) => {
    const d = down1;
    down1 = null;
    // Something's already answered it, if it was Tyrone they tapped, or the moon.
    if (!d || e.defaultPrevented || near || coming || !shown || off1 || glow <= 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || e.timeStamp - d.t > 320) return;
    const two = tapped && e.timeStamp - tapped.t < 460 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 80 ? tapped : null;
    tapped = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    h.glass("knock", two ? 1 : 0.55);
    if (two) { tapped = null; return void approach([[two.x, two.y, two.t / 1000], [e.clientX, e.clientY, e.timeStamp / 1000]]); }
    // Once, and he only looks up.
    if (!truth.calm && !s.up && !s.free && !s.clip && !grip && s.side === "down" && !stage.habited && doing && !["nap", "chase", "poke", "slip", "fall", "toss", "held", "leave", "enter", "greet"].includes(doing.name)) {
      const side = clamp((e.clientX - s.x) / 160, -1, 1);
      start("look", (function* (): Script { s.want = side * 0.7; aim.nod = e.clientY < s.y ? -0.2 : 0.1; face("wide"); say("?"); yield 1.1; aim.nod = 0; face(null); yield 0.2; })());
    }
  }, { passive: true, ...sig });
  document.addEventListener("click", (e) => { if (shown && !near && bare(e)) h.bare(); }, { passive: true, ...sig });
  async function approach(knocks: [number, number, number][], called = false) {
    coming = true;
    if (s.hang) [s.x, s.y] = place(0.5, stage.foot);
    const from = { x: s.x, y: s.y, tall, yaw: pose.yaw };
    let pane: Pane | null = null;
    const last = { x: 0, y: 0, far: 0 };
    const finger = (x: number, y: number, on: boolean) => near?.it.touch(x, y, on);
    const tell = (what: AtGlass, a = 0, b = 0) => {
      if (what === "home") { pane?.on(false); return { x: s.x, y: s.y, tall, yaw: pose.yaw }; }
      if (!pane) return;
      if (what === "wipe") pane.wipe(a, b);
      else if (what === "huff") pane.huff(a, b);
      else if (what === "clean") { pane.clean(a, b); pane.glint(); }
      else if (what === "tink") pane.ring(a, b, 0.6);
      else if (what === "bonk") pane.ring(a, b, 2.4);
      h.glass(what, a, b);
    };
    const it = await stage.near(from, tell, { still: truth.calm, sleepy: mood() === "low" });
    coming = false;
    if (!it) return;
    if (!shown) return it.dispose();
    const { makePane } = await import("./pane");
    if (!shown || near) return it.dispose();
    pane = makePane(box.parentElement!, {
      words: h.words,
      down(x, y) { Object.assign(last, { x, y, far: 0 }); finger(x, y, true); pane!.ring(x, y); pane!.print(x, y); it.mark(x, y); it.knock(performance.now() / 1000); h.glass("knock", 1); },
      move(x, y) { finger(x, y, true); const d = Math.hypot(x - last.x, y - last.y); if (d < 7) return; last.far += d; for (let k = 7; k <= d; k += 7) pane!.smudge(last.x + ((x - last.x) * k) / d, last.y + ((y - last.y) * k) / d); last.x = x; last.y = y; if (last.far > 44) { last.far = 0; it.mark(x, y); } },
      up: (x, y) => finger(x, y, false),
      leave: () => it.leave(),
    });
    doing = null;
    s.hang = null; s.free = s.up = false; s.clip = s.lift = s.flat = s.rot = 0; s.vx = s.vy = 0; s.side = "down"; pose.long = 1; pose.look = null;
    Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 });
    { const p = perch(s.at) ?? perch("dock") ?? perches[0]; if (p) { s.at = p.id; s.here = p; s.y = p.y; s.x = clamp(s.x, p.l, p.r); } }
    stage.drop();
    near = { it, pane, called };
    if (called) pane.focus();
    layer.classList.add("glassy");
    Object.assign(box.style, { width: "100%", height: "100%", transform: "", transformOrigin: "", clipPath: "" });
    hand.style.pointerEvents = "none";
    // Where they knocked, as near as makes no odds in one place, so it's one print and not two on top of each other.
    const [x, y] = knocks[1];
    pane.print(x, y);
    it.mark(x, y);
    for (const k of knocks) it.knock(k[2]);
    pane.on(true);
    it.begin(answer);
    h.atGlass(true);
  }
  function goneHome() {
    if (!near) return;
    const { it, pane, called } = near;
    near = null;
    if (called) hand.focus({ preventScroll: true });
    it.dispose();
    pane.dispose();
    layer.classList.remove("glassy");
    box.style.width = box.style.height = `${size}px`;
    feel = "wide"; face(null);
    stage.dust(glow, true);
    end.on = false;
    pose.yaw = -0.28; pose.squash = -0.22;
    stirred = clock;
    measured = -9;
    h.atGlass(false);
  }

  // ---- one frame ----
  function start(name: NonNullable<typeof doing>["name"], it: Script) {
    stage.drop();
    const thrown = THROWN.has(name);
    if (thrown || name === "held") stirred = clock;
    if (s.clip && name !== "chase") { s.clip = 0; const p = perch(s.at); if (p) { s.y = p.y; land(); } }
    Object.assign(aim, { lean: 0, nod: 0, turn: 0, squash: 0, sit: 0, stretch: 0, tilt: 0 });
    if (!thrown) { s.hang = null; s.free = false; s.lift = s.flat = 0; pose.long = 1; pose.look = null; }
    if (name !== "poke" && !thrown) s.vx = s.up ? s.vx : 0;
    // Told something new in mid air, he still has to come down first.
    doing = { name, wait: 0, it: s.up && name !== "held" && !thrown ? (function* (): Script { yield* down(); yield* it; })() : it };
  }
  function* down(): Script { const p = closest(perches.filter((q) => q.y >= s.y - 4 && s.x > q.l - 30 && s.x < q.r + 30), s.x, s.y) ?? perch("dock"); if (!p) return; s.at = p.id; yield () => s.y >= p.y && s.vy >= 0; s.y = p.y; s.x = clamp(s.x, p.l, p.r); land(); pose.squash = -0.2; }
  function think() {
    if (!perches.length) return;
    if (truth.edit) return start("look", (function* (): Script { const d = perch("dock"); if (d && s.at !== "dock") yield* jump("dock", d.l + (d.r - d.l) * 0.12); face("wide"); yield* look1(2); })());
    if (!mote.on && onRounds({ hour: new Date().getHours(), idle: clock - stirred, since: clock - lastRounds, spirit: mood(), live: truth.live, perches })) return start("rounds", rounds());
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
    if (r.done) {
      doing = null;
      // He's not holding on to anything any more.
      if (s.free && !off1) { const [spin, dazed] = s.spun; s.spun = [0, 0]; start("fall", thrown.fall(spin, dazed)); }
      return;
    }
    doing.wait = typeof r.value === "number" ? clock + r.value : r.value;
  }
  const toward = (a: number, b: number, k: number) => a + (b - a) * k;
  // ---- his antenna, and his eyes ----
  /** The end of his antenna's a little behind the rest of him, always. */
  const end = { x: 0, y: 0, vx: 0, vy: 0, on: false };
  function lash(dt: number) {
    if (s.hang || truth.calm) { end.on = false; pose.whip = 0; return; }
    const a = s.rot - pose.tilt;
    const [ux, uy] = [Math.sin(a), -Math.cos(a)];
    const [tx, ty] = [s.x + ux * (tall + s.lift), s.y + uy * (tall + s.lift)];
    if (!end.on || Math.hypot(end.x - tx, end.y - ty) > tall * 1.6) Object.assign(end, { x: tx, y: ty, vx: 0, vy: 0, on: true });
    for (let i = 0; i < 2; i += 1) { const q = dt / 2; end.vx += ((tx - end.x) * 520 - end.vx * 9) * q; end.vy += ((ty - end.y) * 520 - end.vy * 9) * q; end.x += end.vx * q; end.y += end.vy * q; }
    pose.whip = clamp(((end.x - tx) * Math.cos(a) + (end.y - ty) * Math.sin(a)) / (tall * 0.17), -1.7, 1.7);
  }
  /** Where somebody last had a finger, and when. He can't help looking. */
  const touch = { x: 0, y: 0, t: -9 };
  /** When anybody last did anything at all, to the screen or the phone. */
  let stirred = 0;
  let dart = 0;
  let idle: [number, number] = [0, 0];
  function glance(dt: number) {
    let to = pose.look;
    if (!to && clock - touch.t < 1.3 && !truth.calm) { const [x, y] = place(0.5, stage.foot - (tall * 0.6) / size); const [dx, dy] = [touch.x - x, touch.y - y]; const [c, n] = [Math.cos(s.rot), Math.sin(s.rot)]; const m = Math.max(tall * 1.4, Math.hypot(dx, dy)); to = [(dx * c + dy * n) / m, (dx * n - dy * c) / m]; }
    if (!to) { if (clock > dart) { dart = clock + 0.7 + Math.random() * 2.4; idle = Math.random() < 0.45 ? [0, 0] : [(Math.random() - 0.5) * 1.3, (Math.random() - 0.5) * 0.9]; } to = truth.calm ? [0, 0] : idle; }
    const k = 1 - Math.exp(-dt * 22);
    pose.gaze = [toward(pose.gaze[0], clamp(to[0], -1, 1), k), toward(pose.gaze[1], clamp(to[1], -1, 1), k)];
  }
  for (const n of ["pointerdown", "pointermove"] as const) document.addEventListener(n, (e) => { if (!shown || (n === "pointermove" && !e.buttons)) return; touch.x = e.clientX; touch.y = e.clientY; touch.t = stirred = clock; /* Lights. */ if (doing?.name === "rounds") { doing = null; aim.nod = 0; pose.look = null; s.vx = s.up ? s.vx : 0; if (s.up) start("look", look1(0.6)); } }, { passive: true, capture: true, ...sig });

  // ---- the phone's got other ideas ----
  const thrown = tumbling({ s, pose, aim, stage, air, face, say, land, roll, perch, tall: () => tall, clock: () => clock, dt: () => step, perches: () => perches, felt: () => felt, jolt: h.jolt, noise: h.noise, act: (m) => stage.act(m), dusty: () => glow, under: () => place(0.5, stage.foot) });
  function sway() {
    if (truth.calm || truth.edit || grip) return;
    const now = doing?.name ?? "";
    if (now === "toss" || now === "leave" || now === "enter") return;
    if (felt.tossed) return start("toss", thrown.toss());
    if (felt.side !== s.side && !(now === "fall" && s.free)) return start("fall", thrown.fall());
    if (felt.slip && s.side === "down" && s.here && !s.up && !s.clip && glow > 0 && !THROWN.has(now)) start("slip", thrown.slip());
  }
  function settle(dt: number) {
    const k = 1 - Math.exp(-dt * 11);
    let d = s.want - pose.yaw;
    d = ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
    pose.yaw += d * (1 - Math.exp(-dt * 8));
    for (const q of ["lean", "nod", "turn", "stretch"] as const) pose[q] = toward(pose[q], aim[q], k);
    // He's got one wheel and he's never fallen over. However the phone's tipped, he stands up straight.
    const upright = grip || s.free || s.flat || s.side !== felt.side ? 0 : clamp(felt.lean, -0.62, 0.62) * (1 - pose.sit * 0.45);
    pose.tilt = toward(pose.tilt, aim.tilt + upright, 1 - Math.exp(-dt * 15));
    steady = Math.abs(aim.tilt + upright - pose.tilt) < 0.02;
    if (!s.free && !(doing && THROWN.has(doing.name))) s.rot += between(s.rot, 0) * k;
    pose.hook = s.hang?.dir ?? 0;
    if (s.hang) pose.long = s.hang.long;
    lash(dt);
    glance(dt);
    pose.squash = toward(pose.squash, aim.squash, 1 - Math.exp(-dt * 13));
    pose.sit = toward(pose.sit, aim.sit, 1 - Math.exp(-dt * 7));
    if (doing?.name !== "sit" && doing?.name !== "gaze" && doing?.name !== "held" && !(doing && THROWN.has(doing.name))) pose.roll = (s.vx / (tall * 0.102)) * (Math.cos(pose.yaw) < 0 ? -1 : 1) * (s.vx < 0 ? -1 : 1);
    pose.shade = toward(pose.shade, s.up || s.clip || s.free || s.lift > 3 || (!s.here && s.side === "down" && doing?.name !== "slip") || pose.sit > 0.5 ? 0 : 1, k);
  }
  function paint(dt: number) {
    if (off1) return;
    const px = Math.round(size * Math.min(3, devicePixelRatio || 1));
    stage.draw(dt, pose, px);
    // Held by his wheel, or by the bend in his antenna, and turned round that.
    const [oa, ob] = s.hang ? stage.hook() : [0.5, stage.foot];
    const [ox, oy] = [oa * size, ob * size];
    const x = (s.hang?.x ?? s.x + Math.sin(s.rot) * s.lift) - ox;
    const y = (s.hang?.y ?? s.y - Math.cos(s.rot) * s.lift) - oy;
    const turned = Math.abs(s.rot) > 0.0015;
    box.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)${turned ? ` rotate(${s.rot.toFixed(4)}rad)` : ""}`;
    box.style.transformOrigin = turned ? `${ox.toFixed(2)}px ${oy.toFixed(2)}px` : "";
    box.style.clipPath = s.clip ? `inset(0 0 ${Math.max(0, y + size - s.clip).toFixed(1)}px 0)` : "";
    // His handle: his body, less any icon that's behind it. Nothing at all in the air, or while they're moving their apps.
    const idle = !s.up && !s.clip && !truth.edit && !s.free && (s.side === "down" || s.side === "up");
    if (s.side === "up") { Object.assign(hand.style, { pointerEvents: idle || grip ? "auto" : "none", transform: `translate3d(${(s.x - tall * 0.42).toFixed(1)}px,${s.y.toFixed(1)}px,0)`, width: `${(tall * 0.84).toFixed(1)}px`, height: `${tall.toFixed(1)}px` }); return; }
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
    if (stage.lost.on && near) goneHome();
    if (document.hidden || stage.lost.on) { last = now; return; }
    // Flat out while he's going somewhere, half as often while he isn't.
    if (off1) { const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; tick(dt); lamp(dt); air.draw(dt); return; }
    const lazy = !lights && !s.up && !s.vx && !mote.on && !grip && !air.busy() && doing?.name !== "chase" && !stage.habited && !s.free && !(doing && THROWN.has(doing.name)) && Math.abs(pose.whip) < 0.05 && steady;
    if (lazy && !near && (odd ^= 1)) return;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (document.querySelector("dialog[open]")) return;
    if (near) {
      clock += dt;
      felt = h.feel(dt);
      // It's gone over, or it's being shaken: he can't stop here.
      if (felt.side !== "down" || felt.tossed) { goneHome(); look(); return paint(dt); }
      near.pane.draw(dt);
      if (!near.it.frame(dt, felt)) { goneHome(); look(); tick(0); paint(dt); }
      return;
    }
    tick(dt);
    paint(dt);
    lamp(dt);
    air.draw(dt);
  }
  function tick(dt: number) {
    clock += dt;
    truth = h.read();
    if (felt.side !== "down" || felt.slip) stirred = clock;
    if (Math.abs(truth.glow - glow) > 0.004) { const woke = glow <= 0 && truth.glow > 0; glow = truth.glow; stage.dust(glow); if (woke || glow <= 0) { stage.drop(); feel = "wide"; face(null); doing = null; } }
    step = dt;
    felt = h.feel(dt);
    const a = TURN[felt.side] + felt.lean;
    air.down.x = Math.sin(a);
    air.down.y = Math.cos(a);
    if (clock - measured > 0.5) look();
    if (off1) return;
    // What he's on might be moving: a page swiped away, a card that just grew.
    if (s.here && !s.up && !grip) {
      const el = s.here.kind === "app" ? document.querySelector(`#hero .strip .tile[data-id="${CSS.escape(s.here.id)}"]>span`) : null;
      const r = el?.getBoundingClientRect();
      if (r && (Math.abs(r.left + 6 - s.here.l) > 0.4 || Math.abs(r.top + 1 - s.here.y) > 0.4)) { s.x += r.left + 6 - s.here.l; s.y = r.top + 1; s.here = { ...s.here, l: r.left + 6, r: r.right - 6, y: r.top + 1 }; look(); }
      const p = perch(s.at);
      if (!p) { const d = perch("dock") ?? perches[0]; if (d) { s.x = clamp(s.x, 10, innerWidth - 10); start("hop", jump(d.id, clamp(s.x, d.l, d.r))); } }
      else if (s.here.kind !== "app") { s.y = p.y; s.here = p; s.x = clamp(s.x, p.l, p.r); }
    }
    sway();
    if (!truth.calm) run();
    else if (mood() === "out") Object.assign(aim, { sit: 1, lean: 0.2 });
    if (s.free) { /* It's all being seen to. */ } else if (s.up) { s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (mood() === "bright") air.dust(s.x, s.y - tall * 0.95, 5); } else if (!grip) s.x += s.vx * dt;
    if (!s.up && mood() === "bright" && Math.abs(s.vx) > 40 && Math.random() < dt * 40) air.dust(s.x - Math.sign(s.vx) * tall * 0.2, s.y - tall * (0.9 + Math.random() * 0.2), 4);
    float(dt);
    settle(dt);
  }
  // Fetched before anybody knocks, so he comes at once.
  const early = setTimeout(() => { void import("../scene/glass.js").catch(() => undefined); void import("./pane").catch(() => undefined); }, 5000);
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
      if (!on) { lights = 0; dark.hidden = true; layer.closest(".os")?.classList.remove("lampout"); if (doing?.name === "rounds") doing = null; goneHome(); tapped = down1 = null; grip = null; if (doing && (doing.name === "habit" || THROWN.has(doing.name))) doing = null; s.side = "down"; s.hang = null; s.free = false; s.rot = s.lift = s.flat = 0; pose.long = 1; pose.look = null; face(null); stage.drop(); if (mote.on && !mote.held) { mote.on = false; bit.hidden = true; nextMote = clock + 6; } return; }
      last = 0;
      stirred = clock;
      look();
      const p = perch(s.at) ?? perch("dock");
      if (p && !off1) { s.up = false; s.vx = s.vy = 0; s.at = p.id; s.here = p; s.y = p.y; s.x = clamp(s.x, p.l, p.r); s.clip = 0; }
      raf = requestAnimationFrame(frame);
    },
    wear: (m) => void stage.wear(m).then(() => { const f = feel; feel = "wide"; face(f); }),
    at: () => ({ x: s.x, y: s.y, tall }),
    changed() { measured = -9; },
    act(m, puff) { stage.act(m); if (puff) say(puff); },
    /** Off he goes, out of the side. */
    leave(side) { if (off1) return h.left(side, 0.8); goneHome(); if (h.read().calm) { vanish(true); return h.left(side, 0.8); } start("leave", leave(side, 500)); },
    /** He's somewhere else, or he's not any more. `side` brings him in from there. */
    out(on, side, high = 0.8, proud = false) { if (on) { goneHome(); vanish(true); } else if (off1) { vanish(false); look(); if (side && shown && !truth.calm) start("enter", enter(side, high, proud)); else { const p = perch("dock") ?? perches[0]; if (p) { s.at = p.id; s.here = p; s.x = clamp(p.l + (p.r - p.l) * 0.6, p.l, p.r); s.y = p.y; } } } },
    away: () => off1,
    greet(x, kind) { if (!off1 && !near && !truth.calm && glow > 0 && !(doing && THROWN.has(doing.name)) && s.side === "down") start("greet", greet(x, kind)); },
    /** Where there is to stand. */
    spots: () => { look(); return perches; },
    /** Calls him up, as if they'd knocked in the middle. */
    call() { if (!near && !coming && !off1 && glow > 0) void approach([[innerWidth / 2, innerHeight * 0.36, 1], [innerWidth / 2, innerHeight * 0.36, 1.24]], true); },
    go(d, id, long = 4) { const p = perch(id ?? s.at) ?? perches[0]; start(d, carry({ do: d, to: p.id, x: p.kind === "app" ? (p.l + p.r) / 2 : clamp(s.x, p.l, p.r), long })); },
    speck: (x) => drift(x),
    knock: (x, y) => approach([[x, y, 1], [x, y, 1.24]]),
    skip(sec) {
      if (near) { let on = true; for (let i = 0; on && i < sec * 60; i += 1) { clock += 1 / 60; near.pane.draw(1 / 60); on = near.it.frame(1 / 60, felt); } if (!on) goneHome(); return { near: on }; } for (let i = 0; i < sec * 60; i += 1) { tick(1 / 60); if (stage.habited && i % 2) paint(1 / 30); lamp(1 / 60); if (i % 6 === 0) air.draw(1 / 10); } paint(1 / 60); return { side: s.side, rot: Number(s.rot.toFixed(3)), hang: s.hang?.long ?? 0, lean: Number(felt.lean.toFixed(2)), do: doing?.name ?? "", at: s.at, x: s.x, y: s.y, up: s.up, mote: mote.on }; },
    dispose() { clearTimeout(early); goneHome(); layer.closest(".os")?.classList.remove("lampout"); cancelAnimationFrame(raf); off.abort(); stage.dispose(); box.remove(); air.clear(); },
  };
}
