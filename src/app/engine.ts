import { rest } from "./rest";
import type { Move, World } from "../scene/world.js";
import { MOON, pick, TRICKS } from "./voice";

type Parts = { sky: HTMLCanvasElement; hero: HTMLElement; say: HTMLElement };
type Opts = { onNote(text: string): void; onMoon(): void; hello: string; /** False when their wallpaper is something else, so none of the 3D has to load. */ awake: boolean };
/** Where Tyrone is needed: on the home screen, or standing over his own chat. */
type Spot = "home" | "tyrone";

/**
 * Everything behind the apps that moves every frame: the 3D world and Tyrone's
 * speech bubble. It stops drawing while an app covers it.
 */
export class Engine {
  private world: World | null = null;
  private view: Spot = "home";
  private W = 1;
  private H = 1;
  private wide = false;
  private panel = 0;
  private sayFor = 0;
  private sayShown = 0;
  private sayW = 0;
  private sayH = 0;
  private heroEnd = 0;
  /** Where the first card starts at home. Between that and heroEnd is Tyrone's. */
  private cards = 0;
  private live = false;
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
    this.listenSky(sig);
    this.raf = requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
    if (o.awake) this.need();
  }

  private called = false;
  /** Tyrone's moon is wanted after all. */
  need() {
    if (this.called) return;
    this.called = true;
    void this.wake();
  }

  private async wake() {
    try {
      const { makeWorld } = await import("../scene/world.js");
      const w = await makeWorld(this.p.sky, { calm: this.calm, onProgress: (n) => !this.dead && this.o.onNote(n < 1 ? `Waking Tyrone, ${Math.round(n * 100)}%` : "") });
      if (this.dead) return w.dispose();
      this.world = w;
      w.setView(this.view);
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
    this.root.classList.remove("wide", "lit");
  }

  /** Call when what's on the home screen changes height. */
  layout() {
    this.W = innerWidth;
    this.H = innerHeight;
    this.wide = this.W >= 840 || (this.W > this.H * 1.25 && this.W >= 640);
    this.panel = this.wide ? 8 * Math.round(Math.min(440, Math.max(304, this.W * 0.36)) / 8) : 0;
    this.root.classList.toggle("wide", this.wide);
    this.root.style.setProperty("--pw", `${this.panel}px`);
    this.size3d();
  }

  private size3d() {
    const top = this.p.hero.querySelector<HTMLElement>(".head");
    const h1 = this.p.hero.querySelector<HTMLElement>("h1");
    const cta = this.p.hero.querySelector<HTMLElement>("#cta");
    if (!this.world || !top || !h1 || !cta) return;
    const y = this.p.hero.offsetTop;
    this.heroEnd = y + top.offsetTop + top.offsetHeight;
    this.cards = y + cta.offsetTop;
    this.world.resize(this.W, this.H, this.wide, this.wide ? this.panel + 24 : 0, [this.heroEnd + 8, y + cta.offsetTop - 14], this.H * 0.44, this.H * 0.4,
      { x: this.p.hero.offsetLeft + h1.offsetLeft, y: y + h1.offsetTop, w: h1.offsetWidth, h: h1.offsetHeight }, this.H * 0.4);
  }

  // ---- what React asks for ----
  show(v: Spot) {
    if (v === this.view) return;
    this.view = v;
    this.world?.setView(v);
    this.sayFor = 0;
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
  /** The crescent in the title does something different every time. */
  moon(what: string) {
    if (!this.still) this.world?.moon(what);
  }
  mumble(seconds: number) {
    this.world?.say(seconds);
  }
  /** An app fills the screen, so this scene can stop drawing. */
  cover(on: boolean) {
    this.covered = on;
  }
  setStill(on: boolean) {
    this.still = on;
    this.root.classList.toggle("still", on);
    this.world?.setStill(on);
  }
  setLive(on: boolean) {
    if (on === this.live) return;
    this.live = on;
    this.world?.setLive(on);
  }

  // ---- the sky ----
  private listenSky(sig: { signal: AbortSignal }) {
    const { sky } = this.p;
    let pt: null | { x: number; y: number; x0: number; y0: number; t: number; vx: number; vy: number; moved: number } = null;
    sky.addEventListener("pointerdown", (e) => {
      pt = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: 0 };
      sky.setPointerCapture(e.pointerId);
      this.world?.hold(true);
    }, sig);
    sky.addEventListener("pointermove", (e) => {
      if (!pt) return;
      const k = 5 / Math.max(this.W, 500);
      const dx = (e.clientX - pt.x) * k;
      const dy = (e.clientY - pt.y) * k * 0.5;
      const dt = Math.max(4, e.timeStamp - pt.t) / 1000;
      pt.moved = Math.max(pt.moved, Math.hypot(e.clientX - pt.x0, e.clientY - pt.y0));
      if (pt.moved > 8) {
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
      if (p.moved <= 12 && e.type === "pointerup" && !this.world?.hit(e.clientX, e.clientY)) {
        const what = this.world?.tapTitle(e.clientX, e.clientY);
        if (what === "moon") this.o.onMoon();
        // So nobody else thinks it was for them.
        if (what) return e.preventDefault();
      }
      if (p.moved <= 12 && e.type === "pointerup" && !this.world?.hit(e.clientX, e.clientY) && this.world?.tapEarth(e.clientX, e.clientY)) { e.preventDefault(); return this.say(pick("earth", MOON.earth), "bow"); }
      if (p.moved <= 12 && e.type === "pointerup" && this.world?.hit(e.clientX, e.clientY)) {
        e.preventDefault();
        // Every other tap gets one of his tricks, and he works through them all.
        const n = this.taps;
        this.taps += 1;
        const moves: Move[] = ["hop", "wave", "spin", "bow", "flip"];
        const [trick, lines] = TRICKS[(n >> 1) % TRICKS.length];
        if (n % 2) this.say(pick(`trick-${trick}`, lines), trick as Move);
        else this.say(pick("tap", MOON.tap), moves[(n >> 1) % moves.length]);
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
    // With big letters and a card or two there can be no room left for him, and then he'd be talking all over the cards.
    if (low && this.cards - this.heroEnd < this.sayH + 40) { s.opacity = "0"; return; }
    const [hx, hy] = this.world.headAt(low ? -1.42 : 0);
    const right = (this.wide && this.view !== "home" ? this.W - this.panel - 40 : this.W) - this.sayW - 16;
    const x = Math.min(right, Math.max(this.wide ? 136 : 16, hx - this.sayW / 2));
    const y = low ? Math.min(hy + 6, this.cards - this.sayH - 12) : Math.max(this.H < 480 ? 8 : 72, hy - this.sayH - 14);
    this.p.say.classList.toggle("low", low);
    s.setProperty("--tail", `${Math.min(this.sayW - 26, Math.max(26, hx - x))}px`);
    s.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${0.86 + 0.14 * this.sayShown})`;
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    if (rest.hidden || (rest.on && ms < 160)) return;
    this.last = now;
    if (document.hidden) return;
    const dt = Math.min(rest.on ? 0.2 : 0.05, ms / 1000);
    if (!this.world || this.covered) return;
    this.world.step(dt);
    this.world.draw();
    this.bubble(dt);
    if (!rest.on && this.world.tune(ms)) this.size3d();
  };
}
