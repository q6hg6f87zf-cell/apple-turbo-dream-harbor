import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { critter } from "../lib/home/goods";
import type { Mini } from "../lib/home/shape";
import { PLACES } from "../lib/home/trips";
import type { Sticker } from "../lib/home/fire";
import { shoot } from "../scene/mini.js";
import { getStickers, mediaUrl } from "./api";
import { Icon, MiniPic, Sheet } from "./bits";
import { big, corner, FONTS, H, ink, inside, keepPage, keptPage, loadFont, paintPage, pinch, pull, SHAPES, shift, sizeOf, told, under, W, type Layer, type Line, type Page, type Pic, type Shape, type Thing, type Way, type Words } from "./collage";
import { cutOut, giveFile, openPhoto } from "./framing";
import { tr } from "./lang";
import { buzz } from "./sound";

const COLOURS = ["#1c0f1e", "#ffffff", "#e0182f", "#ff7a2a", "#ffc13a", "#2fae5a", "#18a8c8", "#2f5cff", "#8a4bf0", "#ff6ab0", "#8a5230"];
const PAPERS = ["#fffaf0", "#0b1030", "#cfe8ff", "#d8f0c8", "#ffd9e4", "#f5c451"];
const DOT = 1.4; // The page is painted a bit bigger than it's measured, so it's still sharp when somebody opens it up.
type Tool = "move" | "pen" | "rub";
type Tray = "" | "pics" | "shapes" | "paper";
/** Kept while the site's open. The device's own copy is only read once. */
const pad: { page: Page; files: Map<string, Blob>; pics: Map<string, CanvasImageSource>; next: number; read: boolean } = { page: { all: [], paper: PAPERS[0] }, files: new Map(), pics: new Map(), next: 1, read: false };
const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const link = (src: string) => (src.startsWith("mine:") ? URL.createObjectURL(pad.files.get(src)!) : src.startsWith("place:") ? `/places/${src.slice(6)}.webp` : src);
const blobOf = (c: HTMLCanvasElement, solid: boolean) => new Promise<Blob | null>((ok) => c.toBlob(ok, solid ? "image/jpeg" : "image/png", 0.92));

/** Draw it, write it, cut it out and stick it down. He has eyes, so he'll say what he thinks it is. */
export function Sketch({ close, show, post, pin, finish, mini, critters }: { /** Has it made into a finished picture. False if it couldn't be sent. */ finish?(b: Blob): Promise<boolean>; close(): void; show(b: Blob, words: string): void; post(b: Blob): Promise<boolean>; /** Up on their bulletin board. */ pin(b: Blob): Promise<"ok" | "full" | "stuck">; mini: Mini; critters: string[] }) {
  const c = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState(pad.page);
  const [past, setPast] = useState<Page[]>([]);
  const [ahead, setAhead] = useState<Page[]>([]);
  const [on, setOn] = useState(0);
  const [tool, setTool] = useState<Tool>(pad.page.all.length ? "move" : "pen");
  const [tray, setTray] = useState<Tray>("");
  const [col, setCol] = useState(COLOURS[0]);
  const [w, setW] = useState(12);
  const [note, setNote] = useState("");
  const [stk, setStk] = useState<Sticker[] | null>(null);
  const [ready, setReady] = useState(0);
  const now = useRef(page);
  const stroke = useRef<Line | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const spare = useRef<CanvasRenderingContext2D | null>(null);
  const fingers = useRef(new Map<number, [number, number]>());
  const hold = useRef<{ t: Thing; from: [number, number][]; page: Page; pull: boolean; moved: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const typing = useRef<HTMLTextAreaElement>(null);
  const chosen = page.all.find((l): l is Thing => l.k !== "line" && l.id === on) ?? null;

  /** Everything that changes the page comes through here. `keep` puts the page before it on the undo pile. */
  const set = useCallback((next: Page, keep: Page | null = now.current) => {
    if (keep && keep !== next) { setPast((p) => [...p.slice(-79), keep]); setAhead([]); }
    now.current = next; pad.page = next; setPage(next);
  }, []);
  useEffect(() => { const t = setTimeout(() => { if (pad.read) { const used = new Set(now.current.all.map((l) => (l.k === "pic" ? l.src : ""))); void keepPage({ page, files: [...pad.files].filter(([k]) => used.has(k)) }); } }, 500); return () => clearTimeout(t); }, [page]);
  useEffect(() => {
    if (pad.read) return;
    void keptPage().then((k) => {
      pad.read = true;
      if (!k || now.current.all.length) return;
      for (const [id, b] of k.files) pad.files.set(id, b);
      pad.next = Math.max(1, ...k.page.all.map((l) => l.id + 1), ...k.files.map(([id]) => Number(id.slice(5)) + 1));
      set(k.page, null);
      if (k.page.all.length) setTool("move");
    });
  }, [set]);
  // Pictures and lettering turn up when they turn up. The page is painted again each time.
  const need = useMemo(() => [...new Set([...page.all.flatMap((l) => (l.k === "pic" ? [l.src] : [])), ...(page.paper.startsWith("place:") ? [page.paper] : [])])].join("|"), [page]);
  const fonts = useMemo(() => [...new Set(page.all.flatMap((l) => (l.k === "words" ? [l.font] : [])))].join("|"), [page]);
  useEffect(() => { for (const src of need.split("|").filter((s) => s && !pad.pics.has(s) && (!s.startsWith("mine:") || pad.files.has(s)))) void picture(link(src)).then((i) => { pad.pics.set(src, i); setReady((n) => n + 1); }).catch(() => {}); }, [need]);
  useEffect(() => { for (const f of fonts.split("|").filter(Boolean)) void loadFont(f).then(() => setReady((n) => n + 1)); }, [fonts]);

  const sheet = () => { if (!spare.current) { const k = document.createElement("canvas"); k.width = W * DOT; k.height = H * DOT; spare.current = k.getContext("2d")!; spare.current.scale(DOT, DOT); } return spare.current; };
  const draw = useCallback(() => {
    const x = c.current?.getContext("2d");
    if (!x) return;
    x.setTransform(DOT, 0, 0, DOT, 0, 0);
    paintPage(x, now.current, pad.pics, sheet);
    const t = now.current.all.find((l): l is Thing => l.k !== "line" && l.id === on);
    if (!t) return;
    const [bw, bh] = sizeOf(t);
    x.save(); x.translate(t.x, t.y); x.rotate(t.r);
    x.lineWidth = 9; x.strokeStyle = "rgba(10,8,30,.65)"; x.strokeRect((-bw / 2) * t.s, (-bh / 2) * t.s, bw * t.s, bh * t.s);
    x.lineWidth = 4; x.strokeStyle = "#ffc13a"; x.strokeRect((-bw / 2) * t.s, (-bh / 2) * t.s, bw * t.s, bh * t.s); x.restore();
    const [hx, hy] = corner(t);
    x.fillStyle = "#ffc13a"; x.strokeStyle = "#1c0f1e"; x.lineWidth = 5; x.beginPath(); x.arc(hx, hy, 25, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(hx - 9, hy - 9); x.lineTo(hx + 9, hy + 9); x.moveTo(hx + 1, hy + 10); x.lineTo(hx + 10, hy + 10); x.lineTo(hx + 10, hy + 1); x.moveTo(hx - 1, hy - 10); x.lineTo(hx - 10, hy - 10); x.lineTo(hx - 10, hy - 1); x.stroke();
  }, [on]);
  useEffect(draw, [draw, page, ready]);

  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const b = c.current!.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H]; };
  const swap = (all: Layer[], t: Thing) => all.map((l) => (l.id === t.id ? t : l));
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    fingers.current.set(e.pointerId, p);
    setTray("");
    if (tool !== "move") {
      if (stroke.current) return;
      stroke.current = { id: pad.next++, k: "line", c: col, w, pts: [p], ...(tool === "rub" && { rub: true }) };
      // The page as it was goes to one side, so only the new line has to be drawn as they go.
      if (tool === "pen") { base.current ??= document.createElement("canvas"); base.current.width = c.current!.width; base.current.height = c.current!.height; base.current.getContext("2d")!.drawImage(c.current!, 0, 0); }
      return follow();
    }
    if (hold.current && fingers.current.size === 2) { // A second finger, anywhere, takes hold of the same thing.
      const t = now.current.all.find((l): l is Thing => l.k !== "line" && l.id === hold.current!.t.id)!;
      hold.current = { ...hold.current, t, from: [...fingers.current.values()], pull: false };
      return;
    }
    const mine = chosen && Math.hypot(...(corner(chosen).map((v, i) => v - p[i]) as [number, number])) < 52;
    // Whatever's picked already keeps being picked if they touch it, even with something on top.
    const [bw, bh] = chosen ? sizeOf(chosen) : [0, 0];
    const still = chosen && inside(chosen, p).every((v, i) => Math.abs(v) <= [bw, bh][i] / 2 + 20 / chosen.s);
    const t = mine || still ? chosen : under(now.current.all, p);
    setOn(t?.id ?? 0);
    hold.current = t ? { t, from: [p], page: now.current, pull: Boolean(mine), moved: false } : null;
  };
  const follow = () => {
    const s = stroke.current;
    const x = c.current?.getContext("2d");
    if (!s || !x) return;
    if (s.rub) { const was = now.current; now.current = { ...was, all: [...was.all, s] }; draw(); now.current = was; return; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base.current!, 0, 0); x.setTransform(DOT, 0, 0, DOT, 0, 0); ink(x, s);
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!fingers.current.has(e.pointerId)) return;
    const p = spot(e);
    const s = stroke.current;
    if (s) { if (fingers.current.keys().next().value !== e.pointerId) return; const q = s.pts[s.pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 3) { s.pts.push(p); follow(); } return; }
    fingers.current.set(e.pointerId, p);
    const h = hold.current;
    if (!h) return;
    const to = [...fingers.current.values()];
    if (!h.moved && to.length < 2 && Math.hypot(p[0] - h.from[0][0], p[1] - h.from[0][1]) < 8) return;
    h.moved = true;
    const next = h.pull ? pull(h.t, p) : pinch(h.t, h.from, to);
    const was = now.current.all.find((l): l is Thing => l.id === h.t.id && l.k !== "line");
    if (was && was.r !== next.r && next.r % (Math.PI / 2) === 0) buzz(6);
    set({ ...now.current, all: swap(now.current.all, next) }, null);
  };
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    fingers.current.delete(e.pointerId);
    const s = stroke.current;
    if (s) { if (fingers.current.size) return; stroke.current = null; set({ ...now.current, all: [...now.current.all, s] }); return; }
    const h = hold.current;
    if (!h) return;
    if (fingers.current.size) { // One finger left: carry on from here with that one.
      hold.current = { ...h, t: now.current.all.find((l): l is Thing => l.k !== "line" && l.id === h.t.id)!, from: [...fingers.current.values()], pull: false };
      return;
    }
    hold.current = null;
    if (h.moved) { setPast((p) => [...p.slice(-79), h.page]); setAhead([]); }
  };
  const wheel = (e: { deltaY: number; shiftKey: boolean }) => { if (chosen) set({ ...page, all: swap(page.all, e.shiftKey ? { ...chosen, r: chosen.r + e.deltaY * 0.002 } : { ...chosen, s: big(chosen, chosen.s * Math.exp(-e.deltaY * 0.0014)) }) }, null); };

  // ---- putting things on ----
  const mid = () => ({ id: pad.next++, x: W / 2 + ((pad.next * 37) % 120) - 60, y: H / 2 + ((pad.next * 53) % 160) - 80, r: 0 });
  const put = (t: Thing) => { set({ ...now.current, all: [...now.current.all, t] }); setTool("move"); setOn(t.id); setTray(""); buzz(8); };
  const words = () => { put({ ...mid(), k: "words", s: 1, text: "", font: chosen?.k === "words" ? chosen.font : FONTS[0][0], c: page.paper === PAPERS[1] && col === COLOURS[0] ? "#ffffff" : col, look: "plain" } satisfies Words); setTimeout(() => typing.current?.focus(), 60); };
  const pic = (src: string, pw: number, ph: number, wide = 420, look: Pic["look"] = "plain") => put({ ...mid(), k: "pic", src, w: pw, h: ph, s: wide / Math.max(pw, ph), look });
  const own = (b: Blob) => { const id = `mine:${pad.next++}`; pad.files.set(id, b); return id; };
  const photos = async (l: FileList | null) => {
    for (const f of [...(l ?? [])].slice(0, 12)) {
      const p = await openPhoto(f).catch(() => null);
      if (!p) { setNote("One of those wouldn't open. Try a JPEG or a PNG."); continue; }
      const k = Math.min(1, 1100 / Math.max(p.width, p.height));
      const d = document.createElement("canvas"); d.width = Math.round(p.width * k); d.height = Math.round(p.height * k);
      d.getContext("2d")!.drawImage(p, 0, 0, d.width, d.height);
      const b = await blobOf(d, true);
      if (b) pic(own(b), d.width, d.height, 520, "soft");
    }
  };
  const site = (src: string, wide = 360) => void picture(src).then((i) => { pad.pics.set(src, i); pic(src, i.width, i.height, wide); }).catch(() => setNote("That one wouldn't open. Try again."));
  const georgie = async () => { const url = await shoot(mini, "full", 640).catch(() => ""); if (url) { const b = await (await fetch(url)).blob(); URL.revokeObjectURL(url); pic(own(b), 640, 640, 460); } };
  const cut = async (t: Pic) => {
    setNote("Cutting it out. The first time takes a few seconds.");
    const src = pad.pics.get(t.src) as HTMLImageElement;
    const d = document.createElement("canvas"); d.width = src.width; d.height = src.height; d.getContext("2d")!.drawImage(src, 0, 0);
    const k = await cutOut(d).catch(() => null);
    const b = k && (await blobOf(k, false));
    if (!k || !b) return setNote("I can only cut out people, and I couldn't find one there.");
    setNote("");
    set({ ...now.current, all: swap(now.current.all, { ...t, src: own(b), w: k.width, h: k.height, s: (t.s * t.w) / k.width, look: "plain" }) });
  };
  const change = (t: Thing) => set({ ...page, all: swap(page.all, t) }, t.k === "words" && chosen?.k === "words" && t.text !== chosen.text ? null : page);
  const paintIt = (k: string) => { setCol(k); if (chosen && chosen.k !== "pic") change({ ...chosen, c: k }); else if (tool !== "pen") { setTool("pen"); setOn(0); } };
  const pick = (t: Tool) => { setTool(t); setTray(""); if (t !== "move") setOn(0); };
  const leave = () => { if (chosen?.k === "words" && !chosen.text.trim()) set({ ...now.current, all: now.current.all.filter((l) => l.id !== chosen.id) }, null); setOn(0); };
  useEffect(() => { const t = now.current.all.filter((l) => l.k === "words" && l.id !== on && !l.text.trim()); if (t.length) set({ ...now.current, all: now.current.all.filter((l) => !t.includes(l)) }, null); }, [on, set]);
  const back = (one: Page[], two: Page[], a: typeof setPast, b: typeof setAhead) => { const p = one[one.length - 1]; if (!p) return; b([...two, page]); a(one.slice(0, -1)); setOn(0); now.current = pad.page = p; setPage(p); };

  const give = async (to: "tyrone" | "fire" | "save" | "kiln" | "board") => {
    leave();
    const d = document.createElement("canvas"); d.width = W * DOT; d.height = H * DOT;
    const x = d.getContext("2d")!; x.scale(DOT, DOT);
    paintPage(x, now.current, pad.pics, sheet);
    const b = await blobOf(d, true);
    if (!b) return;
    if (to === "tyrone") { const t = told(now.current); return show(b, t ? `${tr("I made you something. What do you see?")} (${tr("The words on it say:")} ${t})` : tr("I made you something. What do you see?")); }
    if (to === "kiln") { setNote("Carrying it to the kiln."); return setNote((await finish?.(b)) ? "" : "That didn't send. Try again."); }
    if (to === "board") { setNote("Hanging it up."); return setNote({ ok: "It's on your bulletin board.", full: "Your board's full. Take something down first.", stuck: "That didn't go up. Try again." }[await pin(b)]); }
    if (to === "save") return void giveFile(b, "sketch.jpg");
    setNote("Hanging it by the fire.");
    setNote((await post(b)) ? "It's up at the campfire." : "That didn't send. Try again.");
  };
  const empty = !page.all.length;
  const key = (name: string, d: string, go: () => void, down2?: boolean, off = false): ReactNode => <button key={name} type="button" aria-label={name} title={tr(name)} aria-pressed={down2} disabled={off} onClick={go}><Icon d={d} /></button>;
  const order = (way: Way) => () => { set({ ...page, all: shift(page.all, on, way) }); buzz(6); };
  return (
    <Sheet title="Sketch pad" close={close} className="pock sketch">
      <div className="skpage">
        <canvas ref={c} width={W * DOT} height={H * DOT} role="img" aria-label="Your page" className={`sk-${tool}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} />
        <div className="skkit">
          <div className="tools">
            {key("Move", "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3", () => pick("move"), tool === "move" && !tray)}
            {key("Pen", "M4 20l4-1L19 8l-3-3L5 16z", () => pick("pen"), tool === "pen" && !tray)}
            {key("Eraser", "M8 19l-4-4 10-10 6 6-8 8zM10 9l6 6M12 19h8", () => pick("rub"), tool === "rub" && !tray)}
            {key("Words", "M5 7V5h14v2M12 5v14M9 19h6", words)}
            {key("Pictures", "M4 6h16v13H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9.5h.01", () => { setTray(tray === "pics" ? "" : "pics"); if (!stk) void getStickers().then(setStk); }, tray === "pics")}
            {key("Shapes", "M12 20C3 14 4 6 8.5 6c2 0 3 1.4 3.5 2.6C12.5 7.4 13.5 6 15.5 6 20 6 21 14 12 20z", () => setTray(tray === "shapes" ? "" : "shapes"), tray === "shapes")}
            {key("Paper", "M6 3h8l4 4v14H6zM14 3v4h4", () => setTray(tray === "paper" ? "" : "paper"), tray === "paper")}
          </div>
          {!tray && chosen && (
            <div className="tools two">
              {key("One step forward", "M12 19V7M7 12l5-5 5 5M6 4h12", order("up"))}{key("One step back", "M12 5v12M7 12l5 5 5-5M6 20h12", order("down"))}
              {key("Make a copy", "M9 9h10v10H9zM5 15V5h10", () => put({ ...chosen, id: pad.next++, x: Math.min(W, chosen.x + 60), y: Math.min(H, chosen.y + 60) }))}
              {key("Take it off", "M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7", () => { set({ ...page, all: page.all.filter((l) => l.id !== on) }); setOn(0); })}
              <i /><button type="button" className="b sec" onClick={leave}>Done</button>
            </div>
          )}
          {tray === "pics" && (
            <div className="bits3">
              <button className="b sec" onClick={() => file.current?.click()}><Icon d="M12 5v14M5 12h14" />Your photos</button>
              <div><button aria-label="Georgie" onClick={() => void georgie()}><MiniPic mini={mini} px={128} /></button>
                {critters.map((id) => <button key={id} aria-label={critter(id)?.name} onClick={() => site(`/critters/${id}.webp`)}><img src={`/critters/face/${id}.webp`} alt="" loading="lazy" /></button>)}
                {(stk ?? []).map((s) => <button key={s.id} aria-label={s.name} translate="no" onClick={() => site(mediaUrl(s.media), 320)}><img src={mediaUrl(s.media)} alt="" loading="lazy" /></button>)}</div>
            </div>
          )}
          {tray === "shapes" && <div className="bits3"><div>{Object.entries(SHAPES).map(([k, s]) => <button key={k} aria-label={s.name} onClick={() => put({ ...mid(), k: "shape", shape: k, s: 1.4, c: col === "#ffffff" || col === COLOURS[0] ? "#ffc13a" : col } satisfies Shape)}><svg viewBox="-110 -110 220 220" aria-hidden="true"><path d={s.d} fill="currentColor" /></svg></button>)}</div></div>}
          {tray === "paper" && <div className="bits3"><div>{PAPERS.map((k) => <button key={k} aria-label="Paper" aria-pressed={page.paper === k} style={{ background: k }} onClick={() => set({ ...page, paper: k })} />)}{PLACES.map((p) => <button key={p.id} aria-label={p.name} aria-pressed={page.paper === `place:${p.id}`} onClick={() => set({ ...page, paper: `place:${p.id}` })}><img className="full" src={`/far/s/${p.id}.webp`} alt="" loading="lazy" /></button>)}</div></div>}
          {!tray && chosen?.k === "words" && (
            <div className="skwords">
              <textarea ref={typing} rows={chosen.text.split("\n").length > 1 ? 3 : 1} value={chosen.text} maxLength={300} aria-label="Your words" placeholder="Your words" onChange={(e: { target: { value: string } }) => change({ ...chosen, text: e.target.value })} />
              <div className="faces2">{FONTS.map(([f, wt]) => <button key={f} aria-label={f} translate="no" aria-pressed={chosen.font === f} style={{ fontFamily: `"${f}"`, fontWeight: wt }} onClick={() => change({ ...chosen, font: f })}>Aa</button>)}</div>
              <div className="chips">{([["plain", "Plain"], ["edge", "Outlined"], ["card", "On a card"]] as const).map(([k, n]) => <button key={k} aria-pressed={chosen.look === k} onClick={() => change({ ...chosen, look: k })}>{n}</button>)}</div>
            </div>
          )}
          {!tray && chosen?.k === "pic" && <div className="chips">{([["plain", "Plain"], ["soft", "Soft corners"], ["round", "Round"], ["print", "Snapshot"]] as const).map(([k, n]) => <button key={k} aria-pressed={chosen.look === k} onClick={() => change({ ...chosen, look: k })}>{n}</button>)}{chosen.src.startsWith("mine:") && <button onClick={() => void cut(chosen)}>Cut out the person</button>}</div>}
          {!tray && (tool === "pen" || (chosen && chosen.k !== "pic")) && <div className="inks2" role="group" aria-label="Colour">{COLOURS.map((k) => <button key={k} aria-label={k} aria-pressed={(chosen && chosen.k !== "pic" ? chosen.c : col) === k} style={{ background: k }} onClick={() => paintIt(k)} />)}<label aria-label="Any colour" style={{ background: "conic-gradient(#ff4f7a,#ffb52e,#5cffb0,#3a86ff,#a04bff,#ff4f7a)" }}><input type="color" value={col} onChange={(e: { target: { value: string } }) => paintIt(e.target.value)} /></label></div>}
          {!tray && tool !== "move" && <div className="slide"><label><span>Size</span><input type="range" min={3} max={70} value={w} onChange={(e: { target: { value: string } }) => setW(Number(e.target.value))} /></label></div>}
          {!tray && !chosen && tool === "move" && <p className="fine">{empty ? "Draw something, write something, or stick a picture down." : "Drag anything to move it. Pinch to size it or turn it, or pull its corner."}</p>}
          {!chosen && (
            <div className="tools two">
              {key("Undo", "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6", () => back(past, ahead, setPast, setAhead), undefined, !past.length)}
              {key("Put it back", "M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6", () => back(ahead, past, setAhead, setPast), undefined, !ahead.length)}
              {key("Clear the page", "M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7", () => { set({ ...page, all: [] }); setTool("pen"); }, undefined, empty)}
              <p className="sksaid" role="status">{note}</p>
            </div>
          )}
          {!chosen && (
            <div className="skgive">
              <button type="button" className="b sec" disabled={empty} onClick={() => void give("save")}>Save it</button><button type="button" className="b sec" disabled={empty} onClick={() => void give("fire")}>Campfire</button><button type="button" className="b sec" disabled={empty} onClick={() => void give("board")}>Pin it up</button>
            </div>
          )}
          {!chosen && <div className="row2 kilnrow">{finish && <button className="b pri" disabled={empty} onClick={() => void give("kiln")}>Bring it to life</button>}<button className={finish ? "b sec" : "b pri"} disabled={empty} onClick={() => void give("tyrone")}>Show Tyrone</button></div>}
          {chosen && note && <p className="fine" role="status">{note}</p>}
        </div>
      </div>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e: { target: HTMLInputElement }) => { void photos(e.target.files); e.target.value = ""; }} />
    </Sheet>
  );
}
