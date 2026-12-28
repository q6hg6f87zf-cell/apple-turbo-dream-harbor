import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { BH, BW, drawerOf, hasBit, LIVE_BITS, MOST_PINS, MOST_WORDS, NOTE_FONTS, PIC_LOOKS, STAMPS, type Bit, type Board, type Ink, type Note, type Photo, type Pin, type Stamp, type Stroke, type Up } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import { craft, CRAFTS, type Made } from "../lib/home/crafts";
import { critter, CRITTERS, inSlot, item, owns, type Slot, type Stats } from "../lib/home/goods";
import { LETTERS } from "../lib/home/letters";
import { CARDS, placeName, PLACES } from "../lib/home/trips";
import { fire, mediaUrl, onBoard, sendMedia } from "./api";
import { Icon, num } from "./bits";
import { keptPage, loadFont, paintPage, W as SW, H as SH } from "./collage";
import type { Engine } from "./engine";
import { giveFile, openPhoto } from "./framing";
import { thin } from "./hands";
import { tr } from "./lang";
import { buzz } from "./sound";
import { useSpot } from "./spot";
import { FH, FW, isDark, OFF, paintLights, paintMade, paintPin, paintStamp, paintWall, paperColour, paperHasColour, sizeOf, space, stroke, table, under, using } from "./wallpaint";
import { asBlob, boardPicture, forTyrone, nextId, poolOf, saveBoard, useArt, useWall, fetchWall, putWall } from "./walls";
import { useWorks } from "./works";
import { Price } from "./Workshop";

export type Mine = { bag: Bag; stats: Stats; dust: number; act(a: Act): Promise<Gave | null>; buy(id: string): Promise<boolean> };
type P = { who?: string; mine?: Mine; owner?: boolean; say: Engine["say"]; go(p: string): void; close(): void };
const DOT = 1.4;

/** A canvas that paints itself again whenever `on` changes. */
function Paint({ w, h, on, draw, label = "" }: { w: number; h: number; on: string; draw(x: CanvasRenderingContext2D): void; label?: string }) {
  const c = useRef<HTMLCanvasElement>(null);
  const now = useRef(draw);
  now.current = draw;
  useEffect(() => { const x = c.current?.getContext("2d"); if (!x) return; const k = Math.min(2, devicePixelRatio || 1); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(k, 0, 0, k, 0, 0); now.current(x); }, [on, w, h]);
  const k = typeof devicePixelRatio === "number" ? Math.min(2, devicePixelRatio || 1) : 1;
  return <canvas ref={c} width={w * k} height={h * k} role={label ? "img" : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true} />;
}
const StampPic = ({ k }: { k: Stamp }) => <Paint w={48} h={48} on={k} draw={(x) => { x.translate(24, 24); void loadFont("Bungee"); paintStamp(x, k, 19); }} />;
const STAMP_NAME: Record<Stamp, string> = { heart: "Heart", star: "Star", moon: "Moon", paw: "Paw", wow: "Wow", fire: "Fire", maple: "Maple leaf", boot: "Cowboy boot" };

/** What a thing is, in words, for when it's picked up and looked at. */
function told(p: Pin, wall: Wall): { name: string; about: string; mine?: boolean } {
  if (p.k === "note") return { name: "", about: "" };
  if (p.k === "pic") return { name: p.cap, about: "", mine: true };
  const [kind, id] = p.g.split(":");
  if (kind === "made") { const m = wall.made.find((q) => String(q.id) === id); const c = craft(m?.k ?? ""); return { name: c?.name ?? "", about: c?.about ?? "" }; }
  if (kind === "keep") { const l = LETTERS.find((q) => q.place === id); return { name: l?.keep.name ?? "", about: l?.keep.about ?? "" }; }
  if (kind === "card") { const c = CARDS.find((q) => q.id === id); return { name: placeName(c?.place ?? ""), about: c?.text ?? "" }; }
  if (kind === "patch") return { name: placeName(id), about: "He's been here twice, and he'd go again." };
  if (kind === "critter") { const c = critter(id); return { name: c?.name ?? "", about: c?.line ?? "" }; }
  if (kind === "live") return { name: LIVE_BITS[id] ?? "", about: "This keeps itself up to date." };
  return { name: "Georgie", about: "He picked the pose himself." };
}
/** One thing off the board, held up close. */
function Lift({ p, wall, hold, art, close, down }: { p: Pin; wall: Wall; hold: string; art: number; close(): void; down?(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  using(wall);
  const [w, h] = sizeOf(p);
  const [mw, mh] = [Math.min(innerWidth * 0.86, 560), innerHeight * 0.6];
  const k = Math.min(mw / (w + 60), mh / (h + 90), 2.4);
  const [cw, ch] = [(w + 60) * k, (h + 90) * k];
  const t = told(p, wall);
  return (
    <dialog ref={box} className="wblift" aria-label="Up close" onClose={close} onClick={() => box.current?.close()}>
      <div className="up"><Paint w={cw} h={ch} on={`${p.id}${art}`} label={p.k === "note" ? tr(p.text) : p.k === "pic" ? p.cap || tr("A picture") : tr(t.name)} draw={(x) => { const q = Math.min(2, devicePixelRatio || 1); x.setTransform(q * k, 0, 0, q * k, 0, 0); paintPin(x, { ...p, x: (w + 60) / 2, y: (h + 90) / 2 + 12, s: 1, r: p.r * 0.35 }, { wall, pics: poolOf(wall), say: tr }, hold); }} /></div>
      {(t.name || t.about) && !(t.mine && p.k === "pic" && p.look === "print") && <p><b translate={t.mine ? "no" : undefined}>{t.name}</b>{t.about && <span>{t.about}</span>}</p>}
      <div className="row2" onClick={(e: { stopPropagation(): void }) => e.stopPropagation()}>{down && <button className="b sec" onClick={() => { down(); box.current?.close(); }}>Take it down</button>}<button className="b pri" onClick={() => box.current?.close()}>Back on the board</button></div>
    </dialog>
  );
}

/** Somebody's bulletin board, the size of the screen. Their own can be changed. Anybody else's can have a sticker left on it. */
export function WallScreen({ who = "", mine, owner = false, say, go, close }: P) {
  const wall = useWall(who);
  const box = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState(false);
  useSpot(edit ? "play.wallkit" : "play.wall");
  useEffect(() => { box.current?.showModal(); }, []);
  const good = wall && wall !== "stuck" ? wall : null;
  return (
    <dialog ref={box} className={`wb${edit ? " making" : ""}`} aria-label="Bulletin board" onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) close(); }} onCancel={(e: { target: unknown; currentTarget: unknown; preventDefault(): void }) => { if (edit && e.target === e.currentTarget) { e.preventDefault(); setEdit(false); } }}>
      <header><h2>{!good || good.me ? "Your board" : `${good.name}'s board`}</h2>{edit ? <button className="b pri" onClick={() => setEdit(false)}>Done</button> : <button className="x" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button>}</header>
      {!good ? <p className="wait" role="status">{wall === "stuck" ? "It wouldn't come loose from the wall. Close this and try again." : wall === null ? "Nobody by that name has a board." : "Straightening the pins."}</p>
        : edit && mine ? <Kit wall={good} mine={mine} say={say} go={(p) => { box.current?.close(); go(p); }} />
          : <Look wall={good} owner={owner} say={say} go={(p) => { box.current?.close(); go(p); }} change={mine ? () => setEdit(true) : undefined} />}
    </dialog>
  );
}
function Look({ wall, owner, say, go, change }: { wall: Wall; owner: boolean; say: Engine["say"]; go(p: string): void; change?(): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const shine = useRef<HTMLCanvasElement>(null);
  const [up, setUp] = useState<Pin | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [names, setNames] = useState(false);
  const art = useArt(wall, wall.board);
  useEffect(() => {
    const x = c.current?.getContext("2d");
    if (!x || !art) return;
    paintWall(x, { wall, board: wall.board, pics: poolOf(wall), say: tr, shine: false });
    // The light the bulbs give off is on a sheet of its own, so it can breathe without the board being painted again.
    const y = shine.current?.getContext("2d");
    if (y) { y.canvas.width = FW / 2; y.setTransform(0.5, 0, 0, 0.5, 0, 0); paintLights(y, wall.board.lights, wall.mini, true); }
  }, [wall, art]);
  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const b = c.current!.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * FW - OFF, ((e.clientY - b.top) / b.height) * FH - OFF]; };
  const open = (e: { clientX: number; clientY: number }) => { using(wall); const p = under(wall.board.all, spot(e)); if (p) { setUp(p); buzz(6); } };
  const give = async (to: "save" | "fire" | "tyrone") => {
    setBusy(true);
    const b = await asBlob(await boardPicture(wall, wall.board, 1400));
    if (!b) { setBusy(false); return setNote("That didn't come out. Try again."); }
    if (to === "save") await giveFile(b, "board.jpg");
    if (to === "tyrone") { forTyrone.pic = { blob: b, words: tr(wall.me ? "Here's my bulletin board. What do you think?" : "Look at this board. What do you see?") }; return go("tyrone"); }
    if (to === "fire") { const m = await sendMedia(b, { w: 1400, h: Math.round((1400 * FH) / FW) }); setNote(m.ok && (await fire({ do: "say", text: tr("Come and see my board."), to: null, media: m.id })).ok ? "It's up at the campfire." : "That didn't send. Try again."); }
    setBusy(false);
  };
  const stick = async (k: Stamp) => { const same = wall.mine === k; putWall({ ...wall, mine: same ? "" : k }); buzz([8, 30, 8]); const r = await onBoard({ do: "stick", who: wall.u, stamp: same ? "" : k }); await fetchWall(wall.u); if (r.ok) { if (!same) say("That'll make their day, partner.", "nod"); } else setNote(r.error === "slow down" ? "That's plenty of stickers for now." : "That didn't stick. Try again in a moment."); };
  const wash = async (u: string) => { await onBoard({ do: "unstick", who: u }); await fetchWall(); };
  const words = wall.board.all.flatMap((u) => (u.k === "note" && u.text.trim() ? [tr(u.text)] : u.k === "pic" && u.cap ? [u.cap] : []));
  return (
    <>
      <div className="wbstage"><div className={`wbpaper l-${wall.board.lights}`}>
        <canvas ref={c} width={FW * DOT} height={FH * DOT} role="img" aria-label={words.length ? `${tr("A bulletin board. The words on it say:")} ${words.join(". ")}` : tr("A bulletin board")} onClick={open} />
        {wall.board.lights !== "none" && wall.board.lights !== "bunting" && <canvas ref={shine} className="shine" width={FW / 2} height={FH / 2} aria-hidden="true" />}
      </div></div>
      <footer>
        {note && <p role="status">{note}</p>}
        {change ? <div className="row4"><button className="b pri" onClick={change}>Change it</button><button className="b sec" disabled={busy} onClick={() => void give("save")}>Save</button><button className="b sec" disabled={busy} onClick={() => void give("fire")}>Campfire</button><button className="b sec" disabled={busy} onClick={() => void give("tyrone")}>Show Tyrone</button></div>
          : <div className="stamps" role="group" aria-label="Leave a sticker"><b>Leave a sticker</b><div>{STAMPS.map((k) => <button key={k} aria-label={STAMP_NAME[k]} aria-pressed={wall.mine === k} onClick={() => void stick(k)}><StampPic k={k} /></button>)}</div></div>}
        {wall.stuck.length > 0 && <button className="link" aria-expanded={names} onClick={() => setNames(!names)}>{wall.stuck.length === 1 ? "One visitor left a sticker" : `${wall.stuck.length} visitors left stickers`}</button>}
        {names && <ul className="stuck">{wall.stuck.map((s) => <li key={s.u}><StampPic k={s.k} /><button translate="no" onClick={() => go(`@${s.u}`)}>{s.name}</button>{wall.me && <button className="x" aria-label={`Peel off ${s.name}'s sticker`} onClick={() => void wash(s.u)}><Icon d="M5 5l14 14M19 5L5 19" /></button>}</li>)}</ul>}
      </footer>
      {up && <Lift p={up} wall={wall} hold={wall.board.hold} art={art} close={() => setUp(null)} down={owner && !wall.me ? () => { void onBoard({ do: "down", who: wall.u, id: up.id }).then(() => fetchWall(wall.u)); } : undefined} />}
    </>
  );
}

// ---- changing it ----
type Tool = "move" | "pen" | "rub";
type Tray = "" | "pics" | "things" | "make" | "look";
const NOTE_COLOURS = ["#ffd95a", "#ff9a9a", "#9ae8b4", "#9ad0ff", "#d8b4ff", "#ffb46a", "#fff6e4", "#e0582e"];
const INK_COLOURS = ["#2b2230", "#ffffff", "#e0283a", "#ff8a2a", "#ffc83a", "#2fae5a", "#39d8ff", "#2f6bff", "#9a4bff", "#ff5ab8", "#8a5230"];
/** Where a dark pencil wouldn't show. */
const DARK: Record<string, true> = { chalk: true, sky: true, barn: true, brick: true };
const TABS: [string, string, string][] = [["move", "Move", "M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"], ["note", "Note", "M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12.500h5"], ["pics", "Pictures", "M4 6h16v13H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9.500h.01"], ["things", "Things", "M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"], ["make", "Georgie", "M6 8h12v9H6zM9 12h.01M15 12h.01M10 8V5M12 17v3M12 21h.01"], ["pen", "Draw", "M4 20l4-1L19 8l-3-3L5 16z"], ["rub", "Rub out", "M8 19l-4-4 10-10 6 6-8 8zM10 9l6 6M12 19h8"], ["look", "Style", "M4 4h16v16H4zM8 8h8v8H8z"]];
/** Turning, sizing, saving and every drawer there is. */
function Kit({ wall, mine, say, go }: { wall: Wall; mine: Mine; say: Engine["say"]; go(p: string): void }) {
  const { bag, stats, dust, act, buy } = mine;
  const c = useRef<HTMLCanvasElement>(null);
  const [board, setBoard] = useState<Board>(wall.board);
  const [past, setPast] = useState<Board[]>([]);
  const [ahead, setAhead] = useState<Board[]>([]);
  const [on, setOn] = useState(0);
  const [tool, setTool] = useState<Tool>("move");
  const [tray, setTray] = useState<Tray>("");
  const [ink, setInk] = useState<Ink>("pencil");
  const [col, setCol] = useState(DARK[wall.board.base] ? "#ffffff" : INK_COLOURS[0]);
  const [w, setW] = useState(14);
  const [want, setWant] = useState("");
  const [buying, setBuying] = useState(false);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"" | "saving" | "saved" | "stuck">("");
  const now = useRef(board);
  const line = useRef<Stroke | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const spare = useRef<CanvasRenderingContext2D | null>(null);
  const fingers = useRef(new Map<number, [number, number]>());
  const hold = useRef<{ t: Pin; from: [number, number][]; board: Board; pull: boolean; moved: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const typing = useRef<HTMLTextAreaElement>(null);
  const live = useRef(wall);
  live.current = { ...wall, made: bag.made };
  const see = live.current;
  using(see);
  const chosen = board.all.find((u): u is Pin => u.k !== "line" && u.id === on) ?? null;
  // Something they're trying out and don't own shows here and nowhere else.
  const [wantSlot, wantId] = want.split(":") as [Slot, string];
  const shown: Board = want && ["base", "edge", "hold", "lights"].includes(wantSlot) ? { ...board, [wantSlot]: wantId } : want && chosen?.k === "note" && (wantSlot === "paper" || wantSlot === "ink") ? { ...board, all: board.all.map((u) => (u.id === chosen.id ? { ...chosen, [wantSlot]: wantId } as Note : u)) } : board;
  const art = useArt(see, shown);

  // ---- saving, a moment after they stop ----
  const waiting = useRef(false);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flush = useCallback(() => {
    if (!waiting.current) return;
    waiting.current = false;
    // One at a time, each from where the last one left off.
    saving.current = saving.current.then(async () => {
      const r = await saveBoard(rev.current, now.current);
      if (r === "ok") { rev.current = { ...rev.current, rev: rev.current.rev + 1, fresh: false }; return setState(waiting.current ? "saving" : "saved"); }
      if (r === "old") { const w = await fetchWall(); if (w) { rev.current = w; const s = await saveBoard(w, now.current); if (s === "ok") { rev.current = { ...w, rev: w.rev + 1 }; return setState("saved"); } } }
      waiting.current = true; setState("stuck");
    });
  }, []);
  const rev = useRef(wall);
  useEffect(() => () => { clearTimeout(timer.current); flush(); }, [flush]);
  const later = () => { waiting.current = true; setState("saving"); clearTimeout(timer.current); timer.current = setTimeout(flush, 900); };
  /** Everything that changes the board comes through here. `keep` puts the one before it on the undo pile. */
  const set = (next: Board, keep: Board | null = now.current) => { if (keep && keep !== next) { setPast((p) => [...p.slice(-60), keep]); setAhead([]); } now.current = next; setBoard(next); later(); };
  const back = (one: Board[], two: Board[], a: typeof setPast, b: typeof setAhead) => { const p = one[one.length - 1]; if (!p) return; b([...two, now.current]); a(one.slice(0, -1)); setOn(0); now.current = p; setBoard(p); later(); };

  // ---- painting ----
  const sheet = () => { if (!spare.current) { const k = document.createElement("canvas"); k.width = FW * DOT; k.height = FH * DOT; spare.current = k.getContext("2d")!; } return spare.current; };
  const painted = useRef(shown);
  painted.current = shown;
  const draw = useCallback((b: Board = painted.current) => {
    const x = c.current?.getContext("2d");
    if (!x) return;
    paintWall(x, { wall: live.current, board: b, pics: poolOf(live.current), say: tr, stamps: false, spare: sheet() });
    const t = b.all.find((u): u is Pin => u.k !== "line" && u.id === on);
    if (!t) return;
    const [bw, bh] = sizeOf(t);
    x.save(); x.translate(OFF, OFF); x.save(); x.translate(t.x, t.y); x.rotate(t.r);
    x.lineWidth = 9; x.strokeStyle = "rgba(10,8,30,.65)"; x.strokeRect((-bw / 2) * t.s, (-bh / 2) * t.s, bw * t.s, bh * t.s);
    x.lineWidth = 4; x.strokeStyle = "#ffc13a"; x.strokeRect((-bw / 2) * t.s, (-bh / 2) * t.s, bw * t.s, bh * t.s); x.restore();
    const [hx, hy] = table.corner(t);
    x.fillStyle = "#ffc13a"; x.strokeStyle = "#1c0f1e"; x.lineWidth = 5; x.beginPath(); x.arc(hx, hy, 26, 0, Math.PI * 2); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(hx - 9, hy - 9); x.lineTo(hx + 9, hy + 9); x.moveTo(hx + 1, hy + 10); x.lineTo(hx + 10, hy + 10); x.lineTo(hx + 10, hy + 1); x.moveTo(hx - 1, hy - 10); x.lineTo(hx - 10, hy - 10); x.lineTo(hx - 10, hy - 1); x.stroke(); x.restore();
  }, [on]);
  const frame = useRef(0);
  useLayoutEffect(() => { if (!art) return; cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => draw()); return () => cancelAnimationFrame(frame.current); }, [draw, board, art, want, bag.made]);

  // ---- fingers ----
  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const b = c.current!.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * FW - OFF, ((e.clientY - b.top) / b.height) * FH - OFF]; };
  const swap = (t: Pin) => now.current.all.map((u) => (u.id === t.id ? t : u));
  const follow = () => {
    const s = line.current; const x = c.current?.getContext("2d");
    if (!s || !x) return;
    if (s.rub) return draw({ ...now.current, all: [...now.current.all, s] });
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base.current!, 0, 0); x.setTransform(DOT, 0, 0, DOT, OFF * DOT, OFF * DOT); x.save(); x.beginPath(); x.rect(0, 0, BW, BH); x.clip(); stroke(x, s); x.restore();
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = spot(e);
    fingers.current.set(e.pointerId, p);
    setTray("");
    if (tool !== "move") {
      if (line.current) return;
      line.current = { id: nextId(now.current), k: "line", ink, c: col, w, p: [...p], ...(tool === "rub" && { rub: true as const }) };
      if (tool === "pen") { base.current ??= document.createElement("canvas"); base.current.width = c.current!.width; base.current.height = c.current!.height; base.current.getContext("2d")!.drawImage(c.current!, 0, 0); }
      return follow();
    }
    if (hold.current && fingers.current.size === 2) { const t = now.current.all.find((u): u is Pin => u.k !== "line" && u.id === hold.current!.t.id)!; hold.current = { ...hold.current, t, from: [...fingers.current.values()], pull: false }; return; }
    const grab = chosen && Math.hypot(...(table.corner(chosen).map((v, i) => v - p[i]) as [number, number])) < 54;
    const t = grab || (chosen && table.on(chosen, p, 20)) ? chosen : under(now.current.all, p);
    if (t?.id !== on) { setWant(""); setOn(t?.id ?? 0); if (t) buzz(5); }
    hold.current = t ? { t, from: [p], board: now.current, pull: Boolean(grab), moved: false } : null;
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!fingers.current.has(e.pointerId)) return;
    const p = spot(e);
    const s = line.current;
    if (s) { if (fingers.current.keys().next().value !== e.pointerId) return; const n = s.p.length; if (Math.hypot(p[0] - s.p[n - 2], p[1] - s.p[n - 1]) >= 3) { s.p.push(...p); follow(); } return; }
    fingers.current.set(e.pointerId, p);
    const h = hold.current;
    if (!h) return;
    const to = [...fingers.current.values()];
    if (!h.moved && to.length < 2 && Math.hypot(p[0] - h.from[0][0], p[1] - h.from[0][1]) < 8) return;
    h.moved = true;
    const next = h.pull ? table.pull(h.t, p) : table.pinch(h.t, h.from, to);
    set({ ...now.current, all: swap(next) }, null);
  };
  const lift = (e: PointerEvent<HTMLCanvasElement>) => {
    fingers.current.delete(e.pointerId);
    const s = line.current;
    if (s) { if (fingers.current.size) return; line.current = null; set({ ...now.current, all: [...now.current.all, { ...s, p: thin(s.p) }] }); return; }
    const h = hold.current;
    if (!h) return;
    if (fingers.current.size) { hold.current = { ...h, t: now.current.all.find((u): u is Pin => u.k !== "line" && u.id === h.t.id)!, from: [...fingers.current.values()], pull: false }; return; }
    hold.current = null;
    if (h.moved) { setPast((p) => [...p.slice(-60), h.board]); setAhead([]); }
  };
  const roll = (e: { deltaY: number; shiftKey: boolean }) => { if (chosen) set({ ...board, all: swap(e.shiftKey ? { ...chosen, r: chosen.r + e.deltaY * 0.002 } : { ...chosen, s: table.big(chosen, chosen.s * Math.exp(-e.deltaY * 0.0014)) }) }, null); };
  const nudge = (e: { key: string; preventDefault(): void }) => {
    if (!chosen) return;
    const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
    if (d) { e.preventDefault(); set({ ...board, all: swap({ ...chosen, x: Math.min(BW, Math.max(0, chosen.x + d[0])), y: Math.min(BH, Math.max(0, chosen.y + d[1])) }) }); }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); drop(); }
  };

  // ---- putting things up ----
  const full = () => { if (now.current.all.filter((u) => u.k !== "line").length < MOST_PINS) return false; setNote("That's a full board, partner. Take something down first."); return true; };
  const put = (t: Omit<Pin, "id" | "x" | "y" | "r"> & Partial<Pin>) => {
    if (full()) return;
    const id = nextId(now.current);
    const p = { x: BW / 2, y: BH / 2, r: ((id % 7) - 3) * 0.022, ...t, id } as Pin;
    if (t.x === undefined) { const [bw, bh] = sizeOf(p); [p.x, p.y] = space(now.current.all, [bw * p.s, bh * p.s]); }
    set({ ...now.current, all: [...now.current.all, p] }); setTool("move"); setOn(id); setTray(""); setNote(""); buzz(8);
  };
  const last = useRef<Partial<Note>>({});
  const write = () => { put({ k: "note", s: 1, text: "", paper: last.current.paper ?? "sticky", c: last.current.c ?? NOTE_COLOURS[nextId(now.current) % 5], font: last.current.font ?? "Caveat", ink: last.current.ink ?? "pencil", ic: last.current.ic ?? INK_COLOURS[0] } as Omit<Note, "id" | "x" | "y" | "r">); setTimeout(() => typing.current?.focus(), 60); };
  const drop = () => { set({ ...now.current, all: now.current.all.filter((u) => u.id !== on) }); setOn(0); setWant(""); };
  const change = (t: Pin, quiet = false) => { if (t.k === "note") last.current = { paper: t.paper, c: t.c, font: t.font, ink: t.ink, ic: t.ic }; set({ ...board, all: swap(t) }, quiet ? null : board); };
  const order = (up: boolean) => { const all = [...board.all]; const i = all.findIndex((u) => u.id === on); const j = up ? all.findIndex((u, n) => n > i && u.k !== "line") : all.findLastIndex((u, n) => n < i && u.k !== "line"); if (j < 0) return; const [t] = all.splice(i, 1); all.splice(j, 0, t); set({ ...board, all }); buzz(6); };
  // Notes nobody wrote on come down by themselves.
  useEffect(() => { const bare = now.current.all.filter((u) => u.k === "note" && u.id !== on && !u.text.trim()); if (bare.length) set({ ...now.current, all: now.current.all.filter((u) => !bare.includes(u)) }, null); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  const hang = async (b: Blob, pw: number, ph: number, look: Photo["look"]) => { setNote("Hanging it up."); const m = await sendMedia(b, { w: pw, h: ph }); if (!m.ok) return setNote(m.error === "slow down" ? "That's a lot of pictures for one day. Try again tomorrow." : "That one didn't go up. Try again."); setNote(""); put({ k: "pic", m: m.id, w: pw, h: ph, look, cap: "", s: 0.95 } as Omit<Photo, "id" | "x" | "y" | "r">); };
  const photos = async (l: FileList | null) => { for (const f of [...(l ?? [])].slice(0, 8)) { const p = await openPhoto(f).catch(() => null); if (!p) { setNote("One of those wouldn't open. Try a JPEG or a PNG."); continue; } const k = Math.min(1, 1300 / Math.max(p.width, p.height)); const d = document.createElement("canvas"); d.width = Math.round(p.width * k); d.height = Math.round(p.height * k); d.getContext("2d")!.drawImage(p, 0, 0, d.width, d.height); const b = await asBlob(d); if (b) await hang(b, d.width, d.height, "print"); } };
  const { all: works } = useWorks();
  const kiln = [...works.values()].filter((x) => x.state === "done" && x.photo).sort((a, b) => b.at - a.at).slice(0, 24);
  const shape = (r: string) => { const [a, b] = r.split(":").map(Number); const k = 1024 / Math.max(a || 1, b || 1); return [Math.round((a || 1) * k), Math.round((b || 1) * k)]; };
  const [pad, setPad] = useState<Awaited<ReturnType<typeof keptPage>>>(null);
  useEffect(() => { if (tray === "pics") void keptPage().then((k) => setPad(k?.page.all.length ? k : null)); }, [tray]);
  const sketch = async () => {
    if (!pad) return;
    const pics = new Map<string, CanvasImageSource>();
    for (const u of pad.page.all) { if (u.k === "words") await loadFont(u.font); if (u.k === "pic" && !pics.has(u.src)) { const f = pad.files.find(([k]) => k === u.src)?.[1]; const src = f ? URL.createObjectURL(f) : u.src; await new Promise<void>((ok) => { const i = new Image(); i.onload = () => { pics.set(u.src, i); ok(); }; i.onerror = () => ok(); i.src = src; }); } }
    if (pad.page.paper.startsWith("place:")) await new Promise<void>((ok) => { const i = new Image(); i.onload = () => { pics.set(pad.page.paper, i); ok(); }; i.onerror = () => ok(); i.src = `/places/${pad.page.paper.slice(6)}.webp`; });
    const d = document.createElement("canvas"); d.width = SW; d.height = SH;
    paintPage(d.getContext("2d")!, pad.page, pics, () => { const k = document.createElement("canvas"); k.width = SW; k.height = SH; return k.getContext("2d")!; });
    const b = await asBlob(d); if (b) await hang(b, SW, SH, "plain");
  };

  // ---- things he makes ----
  const [clock, setClock] = useState(Date.now());
  useEffect(() => { if (!bag.making) return; const t = setInterval(() => setClock(Date.now()), 1000); return () => clearInterval(t); }, [bag.making]);
  const done = Boolean(bag.making && bag.making.back <= clock);
  const [of, setOf] = useState("");
  const start = async (k: string, who = "") => { setOf(""); if (await act({ do: "make", k, of: who })) { say(pickOne(["He's got his tongue out. He hasn't got a tongue.", "He says don't look.", "He's shut the door and there's sawdust coming under it."]), "nod"); setClock(Date.now()); } };
  const collect = async () => { const g = await act({ do: "made" }); if (g?.made) { const made = [...bag.made, g.made]; live.current = { ...live.current, made }; using(live.current); putWall({ ...wall, board: now.current, made }); buzz([10, 40, 10]); put({ k: "bit", g: `made:${g.made.id}`, s: 0.95 } as Omit<Bit, "id" | "x" | "y" | "r">); say(craft(g.made.k)?.about ?? "", "cheer"); } };
  const up = new Set(board.all.flatMap((u) => (u.k === "bit" ? [u.g] : [])));
  const drawer = useMemo(() => drawerOf(bag, stats), [bag, stats]);
  const pay = async (id: string) => { setBuying(true); const ok = await buy(id); setBuying(false); if (!ok) return; setWant(""); wear(id); };
  /** Uses something they own. What they don't, they get to try. */
  const wear = (id: string) => { const [slot, k] = id.split(":"); if (["base", "edge", "hold", "lights"].includes(slot)) { set({ ...now.current, [slot]: k }); if (slot === "base" && (col === "#ffffff" || col === INK_COLOURS[0])) setCol(DARK[k] ? "#ffffff" : INK_COLOURS[0]); } else if (slot === "ink") { if (chosen?.k === "note") change({ ...chosen, ink: k as Ink }); else setInk(k as Ink); } else if (slot === "paper" && chosen?.k === "note") change({ ...chosen, paper: k, ...(k === "moon" && !(chosen.ic === "#ffffff") ? { ic: "#ffe9b8" } : chosen.paper === "moon" ? { ic: INK_COLOURS[0] } : {}) }); };
  const rack = (slot: Slot, picked: string, art2: (k: string) => ReactNode, kind = "") => <div className={`wbrack ${kind}`}>{inSlot(slot).map((g) => { const k = g.id.split(":")[1]; const got = owns(g.id, stats); return <button key={k} className={got ? undefined : "locked"} aria-pressed={(want === g.id ? k : picked) === k} onClick={() => { if (got) { setWant(""); wear(g.id); } else setWant(g.id); }}>{art2(k)}<b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : "Locked"}</small>}</button>; })}</div>;
  const swatch = (b: Partial<Board>) => <Paint w={96} h={96 * (FH / FW)} on={JSON.stringify(b) + wall.mini.trim + wall.mini.paint} draw={(x) => { const s = document.createElement("canvas"); s.width = 192; s.height = Math.round(192 * (FH / FW)); paintWall(s.getContext("2d")!, { wall: { ...live.current, stuck: [] }, board: { ...board, ...b, all: [] }, pics: new Map(), say: tr }); x.drawImage(s, 0, 0, 96, 96 * (FH / FW)); }} />;
  const sample = (n: Partial<Note>, h = 74) => <Paint w={96} h={h} on={JSON.stringify(n) + art} draw={(x) => { const p: Note = { id: 3, k: "note", text: n.paper === "none" || n.ink ? "Aa" : "", paper: "sticky", c: "#ffd95a", font: "Caveat", ink: "pencil", ic: INK_COLOURS[0], x: 48, y: h / 2, s: 1, r: -0.04, ...n }; const [a, b] = sizeOf(p); paintPin(x, { ...p, s: Math.min(84 / a, (h - 14) / b), y: h / 2 + 3 }, { wall: live.current, pics: new Map(), say: (s) => s }, "tacks"); }} />;
  const dots = (list: string[], now2: string, pick: (k: string) => void, label: string) => <div className="inks2" role="group" aria-label={label}>{list.map((k) => <button key={k} aria-label={k} aria-pressed={now2 === k} style={{ background: k }} onClick={() => pick(k)} />)}<label aria-label="Any colour" style={{ background: "conic-gradient(#ff4f7a,#ffb52e,#5cffb0,#3a86ff,#a04bff,#ff4f7a)" }}><input type="color" value={now2} onChange={(e: { target: { value: string } }) => pick(e.target.value)} /></label></div>;
  const act2 = (name: string, d: string, f: () => void, off = false) => <button type="button" aria-label={name} title={tr(name)} disabled={off} onClick={f}><Icon d={d} /></button>;
  const tab = (k: string) => { setWant(""); setNote(""); if (k === "note") return write(); if (k === "move" || k === "pen" || k === "rub") { setTool(k); setTray(""); if (k !== "move") setOn(0); return; } setOn(0); setTool("move"); setTray(tray === k ? "" : (k as Tray)); };
  const lit = tray || (chosen ? (chosen.k === "note" ? "note" : "move") : tool);
  const [part, setPart] = useState<"base" | "edge" | "lights" | "hold">("base");
  const bitName = (g: string) => { const [kind, id] = g.split(":"); return kind === "me" ? "Georgie" : kind === "live" ? LIVE_BITS[id] : kind === "critter" ? critter(id)!.name : kind === "keep" ? LETTERS.find((l) => l.place === id)!.keep.name : placeName(kind === "card" ? CARDS.find((q) => q.id === id)!.place : id); };
  const shelf = (title: string, list: string[]) => list.length > 0 && <section><h3>{title}</h3><div className="wbthings">{list.map((g) => <button key={g} aria-label={bitName(g)} className={up.has(g) ? "up" : undefined} onClick={() => put({ k: "bit", g, s: g === "me" ? 1.1 : 0.9 } as Omit<Bit, "id" | "x" | "y" | "r">)}><Thumb g={g} wall={see} /></button>)}</div></section>;
  return (
    <div className="wbkit">
      <div className="wbstage"><div className="wbpaper"><canvas ref={c} width={FW * DOT} height={FH * DOT} tabIndex={0} role="img" aria-label="Your board. Drag anything to move it." className={`sk-${tool}`} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onWheel={roll} onKeyDown={nudge} /></div></div>
      <div className="wbtools">
        <div className="wbtabs" role="group" aria-label="What to do">{TABS.map(([k, name, d]) => <button key={k} aria-pressed={lit === k} onClick={() => tab(k)}><Icon d={d} /><span>{name}</span>{k === "make" && done && <i aria-label="Something's ready" />}</button>)}</div>
        <div className="wbtray" key={tray || (chosen ? `on${chosen.id}` : tool)}>
          {chosen && !tray ? (
            <>
              <div className="wbacts">
                {act2("Bring it forward", "M12 19V7M7 12l5-5 5 5M6 4h12", () => order(true))}{act2("Send it back", "M12 5v12M7 12l5 5 5-5M6 20h12", () => order(false))}
                {act2("Turn it", "M4 9h9a6 6 0 0 1 0 12H9M8 5L4 9l4 4", () => change({ ...chosen, r: chosen.r - Math.PI / 12 }))}
                {act2("Smaller", "M5 12h14", () => change({ ...chosen, s: table.big(chosen, chosen.s * 0.87) }))}{act2("Bigger", "M12 5v14M5 12h14", () => change({ ...chosen, s: table.big(chosen, chosen.s * 1.15) }))}
                {act2("Make a copy", "M9 9h10v10H9zM5 15V5h10", () => put({ ...chosen, x: Math.min(BW - 40, chosen.x + 60), y: Math.min(BH - 40, chosen.y + 60) }))}{act2("Take it down", "M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7", drop)}
              </div>
              {chosen.k === "note" && <>
                <textarea ref={typing} rows={2} value={chosen.text} maxLength={MOST_WORDS} aria-label="What it says" placeholder="Write something" onChange={(e: { target: { value: string } }) => change({ ...chosen, text: e.target.value }, true)} />
                <h3>Paper</h3>{rack("paper", chosen.paper, (k) => sample({ paper: k, ic: k === "moon" ? "#ffe9b8" : INK_COLOURS[0], c: chosen.c }), "wide")}
                {paperHasColour(chosen.paper) && dots(NOTE_COLOURS, chosen.c, (k) => change({ ...chosen, c: k }), "Paper colour")}
                <h3>Written in</h3>{rack("ink", chosen.ink, (k) => sample({ paper: chosen.paper === "none" ? "none" : chosen.paper, c: chosen.c, ink: k as Ink, ic: chosen.ic, font: chosen.font }), "wide")}
                {dots(isDark(paperColour(chosen)) || chosen.paper === "none" ? INK_COLOURS : INK_COLOURS.filter((k) => k !== "#ffffff"), chosen.ic, (k) => change({ ...chosen, ic: k }), "Ink colour")}
                <div className="faces2">{NOTE_FONTS.map((f) => <button key={f} aria-label={f} translate="no" aria-pressed={chosen.font === f} style={{ fontFamily: `"${f}"` }} onClick={() => change({ ...chosen, font: f })}>Aa</button>)}</div>
              </>}
              {chosen.k === "pic" && <><div className="chips">{PIC_LOOKS.map((k) => <button key={k} aria-pressed={chosen.look === k} onClick={() => change({ ...chosen, look: k })}>{{ print: "Snapshot", plain: "Plain", round: "Round", stamp: "Stamp" }[k]}</button>)}</div>{chosen.look === "print" && <input value={chosen.cap} maxLength={60} aria-label="Write under it" placeholder="Write under it" onChange={(e: { target: { value: string } }) => change({ ...chosen, cap: e.target.value }, true)} />}</>}
            </>
          ) : tray === "pics" ? (
            <>
              <button className="b pri" onClick={() => file.current?.click()}><Icon d="M12 5v14M5 12h14" />Your photos</button>
              {pad && <button className="b sec" onClick={() => void sketch()}>Your last sketch</button>}
              {kiln.length > 0 && <section><h3>From the Nightkiln</h3><div className="wbthings">{kiln.map((x) => { const [pw, ph] = shape(x.ratio); return <button key={x.key} aria-label={x.prompt.slice(0, 80)} translate="no" onClick={() => put({ k: "pic", m: x.photo!, w: pw, h: ph, look: "print", cap: "", s: 0.95 } as Omit<Photo, "id" | "x" | "y" | "r">)}><img className="full" src={mediaUrl(x.photo!, true)} alt="" loading="lazy" /></button>; })}</div></section>}
              <p className="fine">{kiln.length ? "Draw something new with Tyrone's sketch pad, or make a picture in the Nightkiln, and it'll be here." : "Sketches from Tyrone's pad and pictures from the Nightkiln show up here too."}</p>
              <button className="b sec" onClick={() => go("tyrone")}>Open Tyrone</button>
            </>
          ) : tray === "things" ? (
            <>
              {shelf("Him, and how you're doing", ["me", ...Object.keys(LIVE_BITS).map((k) => `live:${k}`)])}
              {shelf("What he's brought home", [...LETTERS.map((l) => `keep:${l.place}`), ...PLACES.map((p) => `patch:${p.id}`), ...CARDS.map((q) => `card:${q.id}`)].filter((g) => hasBit(g, drawer)))}
              {shelf("Critters you've found", CRITTERS.map((q) => `critter:${q.id}`).filter((g) => hasBit(g, drawer)))}
            </>
          ) : tray === "make" ? (
            <>
              {bag.making ? <div className="wbbusy"><b>{craft(bag.making.k)?.name}</b><i className="meter"><u style={{ width: `${Math.min(100, Math.max(4, ((clock - bag.making.at) / (bag.making.back - bag.making.at)) * 100))}%` }} /></i>{done ? <button className="b pri" onClick={() => void collect()}>See what he made</button> : <p>{left(bag.making.back - clock)}</p>}</div>
                : <p>Give him something to make. He'll be a while, and it'll never come out the same twice.</p>}
              {bag.made.length > 0 && <section><h3>Made by Georgie</h3><div className="wbthings">{[...bag.made].reverse().map((m) => <button key={m.id} aria-label={craft(m.k)?.name} className={up.has(`made:${m.id}`) ? "up" : undefined} onClick={() => put({ k: "bit", g: `made:${m.id}`, s: 0.95 } as Omit<Bit, "id" | "x" | "y" | "r">)}><MadePic m={m} wall={see} /></button>)}</div></section>}
              {!bag.making && (of ? <section><h3>A portrait of who?</h3><div className="wbthings">{CRITTERS.filter((q) => stats.owner || bag.critters[q.id]).map((q) => <button key={q.id} aria-label={q.name} onClick={() => void start("portrait", q.id)}><img src={`/critters/face/${q.id}.webp`} alt="" loading="lazy" /></button>)}</div><button className="link" onClick={() => setOf("")}>Never mind</button></section>
                : <ul className="wbcrafts">{CRAFTS.map((k) => { const no = k.id === "portrait" ? !stats.owner && !Object.keys(bag.critters).length : k.id === "map" && !Object.keys(bag.been).length; return <li key={k.id}><MadePic m={{ id: 0, k: k.id, seed: 7331, at: 0, e: k.id === "portrait" ? Object.keys(bag.critters)[0] ?? "porch-cat" : k.id === "map" ? Object.keys(bag.been).join(",") || "peaks,pines,lake" : "" }} wall={see} /><div><b>{k.name}</b><small>{k.mins >= 60 ? `${Math.floor(k.mins / 60)} h ${k.mins % 60} min` : `${k.mins} min`}</small></div><button className="b sec" disabled={no || dust < k.dust} onClick={() => (k.id === "portrait" ? setOf("portrait") : void start(k.id))}>{no ? (k.id === "map" ? "After a trip" : "Find a critter") : k.dust ? `${k.dust} dust` : "Free"}</button></li>; })}</ul>)}
            </>
          ) : tray === "look" ? (
            <>
              <div className="chips">{([["base", "Board"], ["edge", "Frame"], ["lights", "Lights"], ["hold", "Pins"]] as const).map(([k, n]) => <button key={k} aria-pressed={part === k} onClick={() => { setPart(k); setWant(""); }}>{n}</button>)}</div>
              {part === "hold" ? rack("hold", board.hold, (k) => <Paint w={96} h={74} on={k} draw={(x) => paintPin(x, { id: 2, k: "note", text: "", paper: "lined", c: "#fff", font: "Caveat", ink: "pencil", ic: "#000000", x: 48, y: 74, s: 0.3, r: 0 }, { wall: live.current, pics: new Map(), say: (s) => s }, k)} />, "wide") : rack(part, board[part], (k) => swatch({ [part]: k }))}
              <p className="fine">You have <b translate="no">{num(dust)}</b> Moon Dust.</p>
            </>
          ) : tool !== "move" ? (
            <>
              {tool === "pen" && <>{rack("ink", ink, (k) => <Paint w={96} h={60} on={k + col} draw={(x) => { x.fillStyle = isDark(col) ? "#f4efe2" : "#2a3a34"; x.fillRect(0, 0, 96, 60); stroke(x, { ink: k as Ink, c: col, w: 11, p: [12, 40, 26, 16, 42, 40, 56, 18, 72, 42, 86, 22] }); }} />, "wide")}{dots(INK_COLOURS, col, setCol, "Colour")}</>}
              <div className="slide"><label><span>Size</span><input type="range" min={4} max={tool === "pen" ? 60 : 80} value={w} onChange={(e: { target: { value: string } }) => setW(Number(e.target.value))} /></label></div>
              {tool === "rub" && <p className="fine">This only takes off what you've drawn. Photos and notes are safe.</p>}
            </>
          ) : <p>{board.all.length ? "Tap anything to pick it up. Drag it, pinch it, or pull its corner." : "It's all yours. Start with a note."}</p>}
          {want && <div className="wanted"><Price g={item(want)!} stats={stats} dust={dust} busy={buying} buy={(id) => void pay(id)} /><button className="link" onClick={() => setWant("")}>Never mind</button></div>}
        </div>
        <div className="wbfoot"><div>{act2("Undo", "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6", () => back(past, ahead, setPast, setAhead), !past.length)}{act2("Put it back", "M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6", () => back(ahead, past, setAhead, setPast), !ahead.length)}</div><p role="status">{note || { "": "", saving: "Saving.", saved: "Saved.", stuck: "That didn't save. Change anything to try again." }[state]}</p>{chosen && <button className="b sec" onClick={() => { setOn(0); setWant(""); }}>Put it down</button>}</div>
      </div>
      <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e: { target: HTMLInputElement }) => { void photos(e.target.files); e.target.value = ""; }} />
    </div>
  );
}
const pickOne = (l: string[]) => l[Math.floor(Math.random() * l.length)];
const left = (ms: number) => { const m = Math.ceil(ms / 60_000); return ms < 60_000 ? "Nearly done." : m >= 60 ? `Done in ${Math.floor(m / 60)} h ${m % 60} min` : `Done in ${m} min`; };
/** A small picture of one of their things, the way it'll look on the board. */
function Thumb({ g, wall }: { g: string; wall: Wall }) {
  const board = useMemo<Board>(() => ({ base: "cork", edge: "pine", hold: "tacks", lights: "none", all: [{ id: 1, k: "bit", g, x: 0, y: 0, s: 1, r: 0 }] as Up[] }), [g]);
  const art = useArt(wall, board);
  return <Paint w={76} h={76} on={`${g}${art}${wall.mini.paint}${wall.mini.trim}`} draw={(x) => { if (!art) return; const p = board.all[0] as Bit; const [w, h] = sizeOf(p); const s = 66 / Math.max(w, h); paintPin(x, { ...p, x: 38, y: 39, s }, { wall, pics: poolOf(wall), say: tr }, "none2"); }} />;
}
function MadePic({ m, wall }: { m: Made; wall: Wall }) {
  const own = useMemo<Wall>(() => ({ ...wall, made: [{ ...m, id: 1 }] }), [m.k, m.seed, m.e, wall.mini]); // eslint-disable-line react-hooks/exhaustive-deps
  const board = useMemo<Board>(() => ({ base: "cork", edge: "pine", hold: "tacks", lights: "none", all: [{ id: 1, k: "bit", g: "made:1", x: 0, y: 0, s: 1, r: 0 }] as Up[] }), []);
  const art = useArt(own, board);
  return <Paint w={76} h={76} on={`${m.k}${m.seed}${m.e}${art}${wall.mini.paint}${wall.mini.trim}`} draw={(x) => { if (art) paintMade(x, m, wall.mini, poolOf(own), tr, 76, 76); }} />;
}
