import type { Move, World } from "../scene/world.js";
import type { View } from "./content";
import { MOON, pick } from "./voice";

type Parts = { sky: HTMLCanvasElement; hero: HTMLElement; sheet: HTMLElement; grab: HTMLElement; body: HTMLElement; say: HTMLElement };
type Opts = { onView(v: View): void; onNote(text: string): void; hello: string };

/**
 * Everything that moves every frame: the 3D world, the card you can throw, and
 * Tyrone's speech bubble. React decides what is on screen; this decides where.
 */
export class Engine {
  private world: World | null = null;
  private view: View = "home";
  private W = 1;
  private H = 1;
  private wide = false;
  private panel = 0;
  private sheetH = 0;
  private mid = 0;
  private y = 9999;
  private v = 0;
  private target: number | null = null;
  private big = false;
  private drag: null | { y: number; from: number; on: boolean; id: number; lastY: number; lastT: number; v: number; el: HTMLElement } = null;
  private threw = 0;
  private sayFor = 0;
  private sayShown = 0;
  private sayW = 0;
  private sayH = 0;
  private heroEnd = 0;
  private live = false;
  private tint = "";
  private still = false;
  private covered = false;
  private taps = 0;
  private raf = 0;
  private last = 0;
  private dead = false;
  private off = new AbortController();
  private calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  private root = document.documentElement;

  constructor(private p: Parts, private o: Opts) {
    const sig = { signal: this.off.signal };
    this.layout();
    addEventListener("resize", () => this.layout(), sig);
    void document.fonts?.ready.then(() => !this.dead && this.layout());
    this.listenCard(sig);
    this.listenSky(sig);
    this.raf = requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
    void this.wake();
  }

  private async wake() {
    try {
      const { makeWorld } = await import("../scene/world.js");
      const w = await makeWorld(this.p.sky, { calm: this.calm, onProgress: (n) => !this.dead && this.o.onNote(n < 1 ? `Waking Tyrone, ${Math.round(n * 100)}%` : "") });
      if (this.dead) return w.dispose();
      this.world = w;
      w.setView(this.view === "world" ? "home" : this.view);
      w.setSky(this.tint);
      this.size3d();
      this.root.classList.add("lit");
      if (this.live) w.setLive(true);
      w.setStill(this.still);
      setTimeout(() => !this.dead && this.view === "home" && !this.live && this.say(this.o.hello, "wave"), 1500);
    } catch (e) {
      console.error("[scene]", e);
      this.p.sky.classList.add("flat");
      this.o.onNote("");
    }
  }

  destroy() {
    this.dead = true;
    this.off.abort();
    cancelAnimationFrame(this.raf);
    this.world?.dispose();
    this.root.classList.remove("wide", "away", "mid", "lit");
    delete this.root.dataset.view;
    delete this.root.dataset.sky;
  }

  /** Call when what's on the home screen changes height. */
  layout() {
    this.W = innerWidth;
    this.H = innerHeight;
    this.wide = this.W >= 840 || (this.W > this.H * 1.25 && this.W >= 640);
    this.panel = this.wide ? 8 * Math.round(Math.min(440, Math.max(304, this.W * 0.36)) / 8) : 0;
    this.root.classList.toggle("wide", this.wide);
    this.root.style.setProperty("--pw", `${this.panel}px`);
    this.sheetH = this.p.sheet.offsetHeight;
    this.mid = this.midOf(this.view);
    this.y = this.rest();
    this.v = 0;
    this.target = null;
    this.setBig(this.big);
    this.paint();
    this.size3d();
  }

  /** How far down the card rests. */
  private midOf(v: View) {
    const show =
      v === "tyrone" ? this.H * 0.6 // he stands in the top two fifths, over the chat
      : v === "you" || v === "stories" ? Math.min(this.H * 0.7, 600) // room for a whole card
      : Math.min(this.H * 0.56, 520);
    return Math.max(0, this.sheetH - show);
  }

  private size3d() {
    const top = this.p.hero.querySelector<HTMLElement>(".head");
    const h1 = this.p.hero.querySelector<HTMLElement>("h1");
    const cta = this.p.hero.querySelector<HTMLElement>("#cta");
    if (!this.world || !top || !h1 || !cta) return;
    const y = this.p.hero.offsetTop;
    this.heroEnd = y + top.offsetTop + top.offsetHeight;
    this.world.resize(this.W, this.H, this.wide, this.wide ? this.panel + 24 : 0, [this.heroEnd + 8, y + cta.offsetTop - 14],
      this.H - (this.sheetH - this.midOf("squad")), this.H - (this.sheetH - this.midOf("tyrone")),
      { x: this.p.hero.offsetLeft + h1.offsetLeft, y: y + h1.offsetTop, w: h1.offsetWidth, h: h1.offsetHeight },
      this.H - (this.sheetH - this.midOf("you")));
  }

  // ---- what React asks for ----
  /** Go to a tab, or start again at the top if it's already the one showing. */
  open(v: View) {
    if (v !== this.view) return this.show(v);
    this.p.body.scrollTop = 0;
  }
  /** The sky a member picked, for their page: the scene and the card both wear it. */
  setSky(s: string) {
    this.tint = s;
    this.world?.setSky(s);
    if (s && this.view === "page") this.root.dataset.sky = s;
    else delete this.root.dataset.sky;
  }
  show(v: View) {
    if (v === this.view) {
      if (!this.bare && !this.wide) this.expand(!this.big);
      return;
    }
    if (this.bare) this.y = Math.min(this.y, this.closed());
    this.view = v;
    this.mid = this.midOf(v);
    this.root.classList.toggle("away", v !== "home");
    this.root.dataset.view = v;
    if (v !== "page") delete this.root.dataset.sky;
    this.p.body.scrollTop = 0;
    this.expand(!this.wide && (v === "page" || (v === "you" && this.H < 760)));
    this.paint(); // visible now, so its title can take focus
    if (v !== "world") this.world?.setView(v);
    if (v === "home") this.sayFor = 0;
  }
  expand(big: boolean) {
    this.setBig(big);
    this.target = this.rest();
  }
  toggle() {
    this.expand(!this.big);
  }
  say(line: string, move?: Move | "go" | null) {
    const b = this.p.say.firstElementChild;
    if (b) b.textContent = line;
    this.sayW = this.p.say.offsetWidth;
    this.sayH = this.p.say.offsetHeight;
    this.sayFor = line ? 2.6 + line.length * 0.055 : 0;
    if (line) this.world?.say(Math.min(2.4, line.length * 0.045));
    if (this.still) return;
    if (move === "go") this.world?.go();
    else if (move) this.world?.ty.act(move);
  }
  /** His screen runs while he's talking in the chat. */
  mumble(seconds: number) {
    this.world?.say(seconds);
  }
  /** Something else fills the screen, so this scene can stop drawing. */
  cover(on: boolean) {
    this.covered = on;
  }
  /** The globe and the chat have the screen to themselves. The card stays away. */
  private get bare() {
    return this.view === "home" || this.view === "world" || this.view === "tyrone";
  }
  setStill(on: boolean) {
    this.still = on;
    this.root.classList.toggle("still", on);
    this.world?.setStill(on);
  }
  /** Bring one part of the open card into view. */
  spot(id: string) {
    const el = this.p.body.querySelector<HTMLElement>(`#${id}`);
    if (!el) return;
    if (!this.wide) this.expand(true);
    this.p.body.scrollTop = el.offsetTop - 12;
  }
  setLive(on: boolean) {
    if (on === this.live) return;
    this.live = on;
    this.world?.setLive(on);
  }

  // ---- the card ----
  private closed() {
    return this.wide ? this.panel + 64 : this.sheetH + 30;
  }
  private rest() {
    return this.bare ? this.closed() : this.wide || this.big ? 0 : this.mid;
  }
  private setBig(b: boolean) {
    this.big = b;
    this.root.classList.toggle("mid", !b && !this.wide);
    if (!b) this.p.body.scrollTop = 0;
  }
  private paint() {
    const s = this.p.sheet.style;
    s.transform = this.wide ? `translateX(${this.y}px)` : `translateY(${Math.max(this.y, -14)}px)`;
    s.visibility = this.y >= this.closed() - 1 && this.target === null ? "hidden" : "visible";
  }
  private spring(dt: number) {
    if (this.target === null || this.drag?.on) return;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      this.v += ((this.target - this.y) * 260 - this.v * 28) * h;
      this.y += this.v * h;
    }
    if (this.calm || (Math.abs(this.target - this.y) < 0.4 && Math.abs(this.v) < 6)) {
      this.y = this.target;
      this.v = 0;
      this.target = null;
    }
    this.paint();
  }
  private listenCard(sig: { signal: AbortSignal }) {
    const { grab, body, sheet } = this.p;
    const down = (e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement;
      if (this.wide || e.button || (e.target as Element).closest("[data-nodrag]") || (el === body && this.big)) return;
      this.drag = { y: e.clientY, from: this.y, on: false, id: e.pointerId, lastY: e.clientY, lastT: e.timeStamp, v: 0, el };
    };
    const move = (e: PointerEvent) => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.abs(dy) < 7) return;
        d.on = true;
        d.el.setPointerCapture(e.pointerId);
      }
      d.v = d.v * 0.5 + ((e.clientY - d.lastY) / Math.max(1, e.timeStamp - d.lastT)) * 500;
      d.lastY = e.clientY;
      d.lastT = e.timeStamp;
      this.y = d.from + dy;
      if (this.y < 0) this.y *= 0.25;
      this.target = this.y;
      this.paint();
    };
    const up = () => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      if (!d.on) {
        this.target = this.rest();
        return;
      }
      this.v = d.v;
      this.threw = performance.now();
      const end = this.y + d.v * 0.18;
      const stops: [number, "big" | "mid" | "shut"][] = [[0, "big"], [this.mid, "mid"], [this.closed(), "shut"]];
      const stop = stops.sort((a, b) => Math.abs(a[0] - end) - Math.abs(b[0] - end))[0][1];
      if (stop === "shut") {
        const v = this.v;
        this.o.onView("home");
        this.v = v;
      } else this.expand(stop === "big");
    };
    for (const el of [grab, body]) {
      el.addEventListener("pointerdown", down, sig);
      el.addEventListener("pointermove", move, sig);
      el.addEventListener("pointerup", up, sig);
      el.addEventListener("pointercancel", up, sig);
    }
    // A throw that ends on a button is not a tap.
    addEventListener("click", (e) => {
      if (performance.now() - this.threw < 60 && sheet.contains(e.target as Node)) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, { capture: true, ...sig });
    body.addEventListener("wheel", (e) => {
      if (!this.wide && !this.big && e.deltaY > 0 && Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.expand(true);
    }, { passive: true, ...sig });
    body.addEventListener("focusin", (e) => {
      const t = e.target as Element;
      if (!this.wide && !this.big && t.matches(":focus-visible") && t.getBoundingClientRect().bottom > this.H - 100) this.expand(true);
    }, sig);
  }

  // ---- the sky ----
  private listenSky(sig: { signal: AbortSignal }) {
    const { sky } = this.p;
    let pt: null | { x: number; y: number; t: number; vx: number; vy: number; moved: number } = null;
    sky.addEventListener("pointerdown", (e) => {
      pt = { x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: 0 };
      sky.setPointerCapture(e.pointerId);
      this.world?.hold(true);
    }, sig);
    sky.addEventListener("pointermove", (e) => {
      if (!pt) return;
      const k = 5 / Math.max(this.W, 500);
      const dx = (e.clientX - pt.x) * k;
      const dy = (e.clientY - pt.y) * k * 0.5;
      const dt = Math.max(4, e.timeStamp - pt.t) / 1000;
      pt.moved += Math.abs(e.clientX - pt.x) + Math.abs(e.clientY - pt.y);
      if (pt.moved > 6) {
        this.world?.orbit(dx, dy);
        pt.vx = pt.vx * 0.6 + (dx / dt) * 0.4;
        pt.vy = pt.vy * 0.6 + (dy / dt) * 0.4;
      }
      pt.x = e.clientX;
      pt.y = e.clientY;
      pt.t = e.timeStamp;
    }, sig);
    const up = (e: PointerEvent) => {
      if (!pt) return;
      const p = pt;
      pt = null;
      const still = e.timeStamp - p.t > 90;
      this.world?.hold(false, still ? 0 : p.vx, still ? 0 : p.vy);
      if (p.moved <= 6 && e.type === "pointerup" && !this.world?.hit(e.clientX, e.clientY) && this.world?.tapTitle(e.clientX, e.clientY)) return;
      if (p.moved <= 6 && e.type === "pointerup" && !this.world?.hit(e.clientX, e.clientY) && this.world?.tapEarth(e.clientX, e.clientY)) return this.say(pick("earth", MOON.earth), "bow");
      if (p.moved <= 6 && e.type === "pointerup" && this.world?.hit(e.clientX, e.clientY)) {
        const moves: Move[] = ["hop", "wave", "spin", "bow", "flip"];
        this.say(pick("tap", MOON.tap), moves[this.taps % moves.length]);
        this.taps += 1;
      }
    };
    sky.addEventListener("pointerup", up, sig);
    sky.addEventListener("pointercancel", up, sig);
    sky.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.world = null;
      this.root.classList.remove("lit");
      sky.classList.add("flat");
    }, sig);
    addEventListener("pointermove", (e) => {
      if (!this.world) return;
      const [hx, hy] = this.world.headAt();
      const clamp = (n: number) => Math.max(-1, Math.min(1, n));
      this.world.look(clamp((e.clientX - hx) / (this.W * 0.4)), clamp((hy + 60 - e.clientY) / (this.H * 0.5)));
    }, { passive: true, ...sig });
  }

  private bubble(dt: number) {
    const s = this.p.say.style;
    this.sayFor -= dt;
    this.sayShown += ((this.sayFor > 0 && this.world ? 1 : 0) - this.sayShown) * (1 - Math.exp(-dt * 14));
    s.opacity = String(this.sayShown < 0.02 ? 0 : this.sayShown);
    if (this.sayShown < 0.02 || !this.world) return;
    // At home on a phone he speaks from his chest, so the big title stays clear.
    const low = this.view === "home" && !this.wide;
    const [hx, hy] = this.world.headAt(low ? -1.42 : 0);
    const right = (this.wide && this.view !== "home" ? this.W - this.panel - 40 : this.W) - this.sayW - 16;
    const x = Math.min(right, Math.max(this.wide ? 136 : 16, hx - this.sayW / 2));
    const y = low ? hy + 6 : Math.max(this.H < 480 ? 8 : 72, hy - this.sayH - 14);
    this.p.say.classList.toggle("low", low);
    s.setProperty("--tail", `${Math.min(this.sayW - 26, Math.max(26, hx - x))}px`);
    s.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${0.86 + 0.14 * this.sayShown})`;
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    this.last = now;
    if (document.hidden) return;
    const dt = Math.min(0.05, ms / 1000);
    this.spring(dt);
    if (!this.world || this.covered) return;
    this.world.step(dt);
    this.world.draw();
    this.bubble(dt);
    if (this.world.tune(ms)) this.size3d();
  };
}
