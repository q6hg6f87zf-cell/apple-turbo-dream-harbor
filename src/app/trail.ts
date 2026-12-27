import type { Move } from "../scene/world.js";
import type { Found, Woods } from "../scene/woods.js";
import { pick, TRAIL } from "./voice";

/** Runs the woods outside the gate: size, taps, drags, and the words over his head. */
export class Trail {
  private woods: Woods | null = null;
  private off = new AbortController();
  private raf = 0;
  private last = 0;
  private words = 0;
  private wide = 0;
  private tall = 0;
  private dead = false;
  private calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  private poked = 0;

  constructor(private sky: HTMLCanvasElement, private bubble: HTMLElement, private panel: HTMLElement) {
    void this.start();
  }
  private async start() {
    try {
      const { makeWoods } = await import("../scene/woods.js");
      const w = await makeWoods(this.sky, { calm: this.calm });
      if (this.dead) return w.dispose();
      this.woods = w;
      this.size();
      const sig = { signal: this.off.signal };
      addEventListener("resize", () => this.size(), sig);
      new ResizeObserver(() => !this.dead && this.size()).observe(this.panel);
      this.listen(sig);
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
      setTimeout(() => !this.words && this.say(pick("hello", TRAIL.hello), "wave"), 1400);
    } catch (e) {
      console.error("[woods]", e);
      this.sky.classList.add("flat");
    }
  }
  destroy() {
    this.dead = true;
    this.off.abort();
    cancelAnimationFrame(this.raf);
    this.woods?.dispose();
    this.woods = null;
  }
  private size() {
    const r = this.panel.getBoundingClientRect();
    const [W, H] = [innerWidth, innerHeight];
    const beside = r.width < W * 0.7 && r.height > H * 0.5 && W > 700;
    this.woods?.resize(W, H, beside ? [0, 0, r.left, H] : [0, Math.min(96, H * 0.12), W, Math.max(H * 0.3, r.top + 10)]);
  }
  private listen(sig: { signal: AbortSignal }) {
    const el = this.sky;
    let p: null | { x: number; y: number; moved: number } = null;
    el.addEventListener("pointerdown", (e) => {
      p = { x: e.clientX, y: e.clientY, moved: 0 };
      el.setPointerCapture(e.pointerId);
      this.woods?.hold(true);
    }, sig);
    el.addEventListener("pointermove", (e) => {
      this.woods?.look((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
      if (!p) return;
      p.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
      if (p.moved > 6) this.woods?.orbit((e.clientX - p.x) * 0.006, (e.clientY - p.y) * 0.003);
      p.x = e.clientX;
      p.y = e.clientY;
    }, sig);
    const up = (e: PointerEvent) => {
      this.woods?.hold(false);
      if (p && p.moved <= 6 && e.type === "pointerup") this.answer(this.woods?.tap(e.clientX, e.clientY) ?? null);
      p = null;
    };
    el.addEventListener("pointerup", up, sig);
    el.addEventListener("pointercancel", up, sig);
  }
  private answer(hit: Found | null) {
    if (!hit) return;
    const key = hit.pet ?? (hit.id === "lantern" && !hit.on ? "dark" : hit.id);
    const tricks: Move[] = ["flip", "bow", "jets", "burnout", "juggle", "spin"];
    const move: Partial<Record<Found["id"], Move>> = { radio: "dance", owl: "wave", fire: "cheer", log: "hop", tree: "spin", moon: "bow", tyrone: tricks[this.poked++ % tricks.length] };
    this.say(pick(key, TRAIL[key] ?? TRAIL.hello), move[hit.id]);
  }
  private mark = document.querySelector<HTMLElement>("#gate h1");
  say(line: string, move?: Move) {
    (this.bubble.firstElementChild as HTMLElement).textContent = line;
    this.wide = this.bubble.offsetWidth;
    this.tall = this.bubble.offsetHeight;
    this.words = 2.4 + line.length * 0.05;
    if (move) this.woods?.act(move);
  }
  hush() {
    this.words = 0.01;
  }
  /** One question answered: he rides on and the next lantern lights. */
  ride(move?: Move) {
    this.woods?.ride();
    if (move) this.woods?.act(move);
  }
  arrive() {
    this.woods?.lightAll();
    this.woods?.act("cheer");
  }
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    this.last = now;
    const w = this.woods;
    if (!w || document.hidden) return;
    const dt = Math.min(0.05, ms / 1000);
    w.step(dt);
    w.draw();
    this.words = Math.max(0, this.words - dt);
    const s = this.bubble.style;
    s.opacity = this.words > 0.15 ? "1" : "0";
    if (this.words) {
      const [x, y] = w.headAt();
      const top = Math.max(8, y - this.tall - 16);
      let left = Math.min(innerWidth - this.wide - 12, Math.max(12, x - this.wide / 2));
      // The name and the bubble want the same corner: slide past it when there's room, or let the name step back.
      const name = this.mark?.getBoundingClientRect();
      const bump = !!name && this.words > 0.15 && top < name.bottom + 6 && left < name.right + 10 && left + this.wide > name.left;
      const past = bump && name.right + 12 < x - 26 && name.left < 60;
      if (past) left = name.right + 12;
      this.mark?.classList.toggle("hush", bump && !past);
      s.setProperty("--tail", `${Math.min(this.wide - 26, Math.max(26, x - left))}px`);
      s.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
    } else this.mark?.classList.remove("hush");
    if (w.tune(ms)) this.size();
  };
}
