import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { dropFace, saveFace } from "./api";
import { Icon } from "./bits";
import { Lever } from "./fields";
import { BACKDROPS, cutOut, draw, finish, openArt, openPhoto, RINGS, settle, START, tame, type Frame, type Ring } from "./framing";
import { MOON, pick } from "./voice";

const TOOLS = ["Rings", "Backdrop", "Finish"] as const;
/** Make your picture: pick a photo, frame it with your fingers, choose a ring. */
export function Portrait({ has, onDone, onClose }: { has: boolean; onDone(line: string): void; onClose(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [cut, setCut] = useState<HTMLCanvasElement | null>(null);
  const [lifted, setLifted] = useState(false);
  const [frame, setFrame] = useState<Frame>(START);
  const [ring, setRing] = useState<Ring | null>(RINGS[0]);
  const [art, setArt] = useState<HTMLImageElement | null>(null);
  const [back, setBack] = useState("void");
  const [glass, setGlass] = useState(0.7);
  const [tool, setTool] = useState<(typeof TOOLS)[number]>("Rings");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    box.current?.showModal();
  }, []);
  useEffect(() => {
    let old = false;
    if (!ring) return setArt(null);
    void openArt(ring.id).then((a) => !old && setArt(a)).catch(() => !old && setNote("That ring didn't load. Try another."));
    return () => { old = true; };
  }, [ring]);
  const shot = useCallback(() => (photo ? { photo, cut: lifted ? cut : null, frame, ring, art, back, glass } : null), [photo, cut, lifted, frame, ring, art, back, glass]);
  useEffect(() => {
    const c = view.current;
    if (!c) return;
    const size = Math.round(Math.min(1024, c.clientWidth * Math.min(2, devicePixelRatio || 1)) || 640);
    if (c.width !== size) c.width = c.height = size;
    draw(c.getContext("2d")!, size, shot() ?? { photo: null, ring, art, back, glass });
  }, [shot, ring, art, back, glass]);

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setNote("Opening your photo.");
    try {
      const p = await openPhoto(f);
      setPhoto(p);
      setCut(null);
      setLifted(false);
      setFrame(START);
      setNote("");
    } catch {
      setNote("I couldn't open that one, partner. Try a JPEG or PNG.");
    }
  };
  const lift = async (on: boolean) => {
    if (!on || cut || !photo) return setLifted(on);
    setBusy(true);
    setNote("Lifting you off the background. First time takes a few seconds.");
    const c = await cutOut(photo).catch(() => undefined);
    setBusy(false);
    if (c) {
      setCut(c);
      setLifted(true);
      if (back === "void") setBack("aurora");
      setNote("");
    } else setNote(c === null ? "I couldn't tell you from the background in that one. Try a clearer photo." : "Couldn't load the cut-out tool here. Your photo still works as it is.");
  };

  // One finger moves it. Two pinch and twist.
  const fingers = useRef(new Map<number, [number, number]>());
  const was = useRef<{ d: number; a: number } | null>(null);
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const p = fingers.current.get(e.pointerId);
    if (!p || !photo) return;
    const [dx, dy] = [e.clientX - p[0], e.clientY - p[1]];
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const all = [...fingers.current.values()];
    const r = e.currentTarget.clientWidth * (ring ? 0.33 : 0.5);
    let zoom = 1;
    let turn = 0;
    if (all.length > 1) {
      const [x, y] = [all[1][0] - all[0][0], all[1][1] - all[0][1]];
      const now = { d: Math.hypot(x, y), a: (Math.atan2(y, x) * 180) / Math.PI };
      if (was.current) {
        zoom = now.d / Math.max(20, was.current.d);
        turn = ((now.a - was.current.a + 540) % 360) - 180;
      }
      was.current = now;
    }
    setFrame((f) => tame({ zoom: f.zoom * zoom, x: f.x + dx / r / all.length, y: f.y + dy / r / all.length, turn: f.turn + turn }, photo.width, photo.height));
  };
  const up = (e: PointerEvent) => {
    fingers.current.delete(e.pointerId);
    was.current = null;
    setFrame((f) => ({ ...f, turn: settle(f.turn) }));
  };
  const nudge = (c: Partial<Frame>) => photo && setFrame((f) => tame({ ...f, ...c }, photo.width, photo.height));

  const save = async () => {
    const s = shot();
    if (!s) return;
    setBusy(true);
    setNote("Hanging it up.");
    const r = await saveFace(finish(s, 512));
    setBusy(false);
    if (!r.ok) return setNote(r.error === "slow down" ? "That's plenty of pictures for one day, partner." : "That didn't save. Try again in a moment.");
    onDone(pick("face", MOON.face));
  };
  const download = () => {
    const s = shot();
    if (!s) return;
    const a = document.createElement("a");
    a.href = finish(s, 1254, "image/png");
    a.download = "moon-squad-picture.png";
    a.click();
  };
  return (
    <dialog id="portrait" ref={box} aria-labelledby="pt" onClose={onClose}>
      <header>
        <button className="b sec" onClick={() => box.current?.close()}>Close</button>
        <h2 id="pt">Your picture</h2>
        <button className="b pri" disabled={!photo || busy} onClick={() => void save()}>Use it</button>
      </header>
      <div className="easel">
        <canvas ref={view} role="img" aria-label={photo ? "Your picture. Drag to move it, pinch to zoom, twist to turn." : "An empty ring"} className={photo ? "live" : undefined}
          onPointerDown={(e: PointerEvent<HTMLCanvasElement>) => { if (!photo) return; fingers.current.set(e.pointerId, [e.clientX, e.clientY]); was.current = null; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e: { deltaY: number }) => nudge({ zoom: frame.zoom * Math.exp(-e.deltaY * 0.0015) })} />
        {!photo && <button className="b pri add" onClick={() => file.current?.click()}>Pick a photo</button>}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e: { target: HTMLInputElement }) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <p className="fine mid" role="status">{note || (photo ? "Drag to move, pinch to zoom, twist to turn." : "It stays on your device until you say use it.")}</p>
      {photo && (
        <div className="slide">
          <label><span>Zoom</span><input type="range" min={0.3} max={4} step={0.01} value={frame.zoom} onChange={(e: { target: { value: string } }) => nudge({ zoom: Number(e.target.value) })} /></label>
          <button aria-label="Turn a quarter" onClick={() => nudge({ turn: settle(frame.turn + 90) })}><Icon d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4.4h-4.4" /></button>
        </div>
      )}
      <div className="pick" role="group" aria-label="What to change">{TOOLS.map((t) => <button key={t} aria-pressed={t === tool} onClick={() => setTool(t)}>{t}</button>)}</div>
      {tool === "Rings" && (
        <div className="rings">
          {RINGS.map((r) => <button key={r.id} aria-pressed={ring?.id === r.id} onClick={() => setRing(r)}><img src={`/rings/${r.id}-s.webp`} alt="" loading="lazy" /><span>{r.name}</span></button>)}
          <button aria-pressed={!ring} onClick={() => setRing(null)}><i /><span>No ring</span></button>
        </div>
      )}
      {tool === "Backdrop" && (
        <>
          <div className="rings">{Object.entries(BACKDROPS).map(([k, b]) => <button key={k} aria-pressed={back === k} onClick={() => setBack(k)}><i style={{ background: `radial-gradient(circle at 50% 40%,${b.c},${b.b} 55%,${b.a})` }} /><span>{b.name}</span></button>)}</div>
          <div className="row"><Lever on={lifted} flip={(on) => !busy && void lift(on)}>Lift me off my background</Lever></div>
        </>
      )}
      {tool === "Finish" && (
        <div className="slide tall">
          <label><span>Glass</span><input type="range" min={0} max={1} step={0.01} value={glass} onChange={(e: { target: { value: string } }) => setGlass(Number(e.target.value))} /></label>
          <div className="stack">
            {photo && <button className="b sec" onClick={() => file.current?.click()}>Pick a different photo</button>}
            {photo && <button className="b sec" onClick={download}>Save a copy for TikTok</button>}
            {has && <button className="b sec" disabled={busy} onClick={async () => { setBusy(true); const r = await dropFace(); setBusy(false); if (r.ok) onDone("Down it comes, partner. Back to your critter."); }}>Take my picture down</button>}
          </div>
        </div>
      )}
    </dialog>
  );
}
