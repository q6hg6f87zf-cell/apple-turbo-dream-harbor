import { aac, mp4, type Reel, type Shot } from "../../lib/make/mp4";
import { mixdown } from "./sound";

/**
 * Films a video Tyrone wrote. His code draws in a sealed room (see /film/kit.js) and hands out one finished picture at a
 * time; this side turns them into a real MP4. All of it happens on this phone, so it costs nothing and can be done again.
 */
export const FPS = 30;
/** One scene's code and how long it runs. */
export type Part = { code: string; secs: number };
export type Script = { parts: Part[]; /** The music for the whole thing, if it was written by itself. */ score?: string; shape: "16:9" | "9:16" | "1:1"; seed: number; /** How their own Georgie's dressed. */ mine?: object };
export type Filmed = { blob: Blob; w: number; h: number; /** It had music, and this phone could put it in. */ sound: boolean; /** It had music, and this phone couldn't. */ mute: boolean };
/** The code fell over. `said` and `line` are what he needs to fix it. */
export class Broke extends Error { constructor(readonly said: string, readonly line = 0, readonly at = -1, /** Which scene. -1 is the music. */ public scene = 0) { super(said); this.name = "Broke"; } }
/** This phone's too old, or the browser stopped it. Nothing wrong with the code. */
export class Stuck extends Error { constructor(readonly why: "old" | "stopped", /** What the browser said, in small print on the card, so a screenshot is enough to go on. */ readonly said = "") { super(why); this.name = "Stuck"; } }
export const SIZES: Record<Script["shape"], [w: number, h: number]> = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960] };
export const canFilm = () => typeof VideoEncoder !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof VideoFrame !== "undefined";

let kit: Promise<string> | null = null;
let cast: Promise<{ code: string; mini: ArrayBuffer; metal: ArrayBuffer }> | null = null;
let faces: Promise<Record<string, ArrayBuffer>> | null = null;
const FACES: Record<string, string> = { title: "boldonse", body: "nationalpark-bold", hand: "caveat", script: "pacifico", type: "elite", fun: "bungee", serif: "playfair", retro: "righteous" };
const getKit = () => (kit ??= fetch("/film/kit.js").then((r) => { if (!r.ok) throw new Stuck("stopped", `kit ${r.status}`); return r.text(); }).catch((e) => { kit = null; throw e; }));
const getFaces = () => (faces ??= Promise.all(Object.entries(FACES).map(async ([k, f]) => [k, await fetch(`/fonts/${f}.woff`).then((r) => r.arrayBuffer())] as const)).then(Object.fromEntries).catch(() => { faces = null; return {}; }) as Promise<Record<string, ArrayBuffer>>);
const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Stuck("stopped", `${u} ${r.status}`); return r; };
/** Tyrone, Georgie and the critters. Nearly a megabyte, so only for a scene that asks for them. */
const getCast = () => (cast ??= Promise.all([get("/film/cast.js").then((r) => r.text()), get("/world/mini.bin").then((r) => r.arrayBuffer()), get("/world/metal.jpg").then((r) => r.arrayBuffer())]).then(([code, mini, metal]) => ({ code, mini, metal })).catch((e) => { cast = null; throw e; }));
const usesCast = (code: string) => /\bstage3d\b/.test(code);
/** What's inside the sealed frame: a policy that shuts every door, and just enough to start a worker and pass its messages on. */
const ROOM = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; font-src data: blob:; img-src data: blob:"><script>addEventListener("message",function(e){if(e.source!==parent||!e.ports[0])return;var p=e.ports[0];try{var w=new Worker(URL.createObjectURL(new Blob([e.data.kit],{type:"text/javascript"})));w.onmessage=function(m){p.postMessage(m.data,m.data&&m.data.b?[m.data.b]:[])};w.onerror=function(x){x.preventDefault&&x.preventDefault();p.postMessage({broke:x.message||"the worker wouldn't start",line:0,at:-1,early:!0})};p.onmessage=function(m){w.postMessage(m.data)}}catch(x){p.postMessage({shut:String(x)})}},{once:true});parent.postMessage("room","*")</`+`script>`;
type Note = { up?: true; ready?: true; notes?: unknown; i?: number; b?: ImageBitmap; broke?: string; line?: number; at?: number; early?: true; shut?: string; hum?: string };

async function openRoom(): Promise<{ send(m: object): void; next(ms: number): Promise<Note>; shut(): void }> {
  const code = await getKit();
  const f = document.createElement("iframe");
  f.setAttribute("sandbox", "allow-scripts");
  f.setAttribute("aria-hidden", "true");
  f.tabIndex = -1;
  f.style.cssText = "position:fixed;width:1px;height:1px;left:-9px;top:0;border:0;opacity:0;pointer-events:none";
  f.srcdoc = ROOM;
  const c = new MessageChannel();
  const box: Note[] = [];
  let ear: ((n: Note) => void) | null = null;
  c.port1.onmessage = (e: MessageEvent<Note>) => { if (ear) { const go = ear; ear = null; go(e.data); } else box.push(e.data); };
  await new Promise<void>((ok, no) => {
    const t = setTimeout(() => no(new Stuck("stopped", "the frame never opened")), 9000);
    const up = (e: MessageEvent) => { if (e.source !== f.contentWindow || e.data !== "room") return; removeEventListener("message", up); clearTimeout(t); f.contentWindow!.postMessage({ kit: code }, "*", [c.port2]); ok(); };
    addEventListener("message", up);
    document.body.append(f);
  }).catch((e) => { f.remove(); throw e; });
  return {
    send: (m) => c.port1.postMessage(m),
    next: (ms) => { const had = box.shift(); if (had) return Promise.resolve(had); return new Promise((ok, no) => { const t = setTimeout(() => { ear = null; no(new Broke("It got stuck: one frame took too long to draw, or a loop never ended.")); }, ms); ear = (n) => { clearTimeout(t); ok(n); }; }); },
    // Taking the frame away ends everything in it, even something that would have gone round for ever.
    shut: () => { c.port1.close(); f.remove(); },
  };
}
const heard = (n: Note, scene = 0) => { if (n.shut) throw new Stuck("stopped", n.shut); if (n.broke) throw n.early ? new Stuck("stopped", n.broke) : new Broke(n.broke, n.line, n.at, scene); return n; };
type Room = Awaited<ReturnType<typeof openRoom>>;
/** A sealed room with one scene set up in it, ready to draw. Every scene gets a new one. */
async function setUp(s: Script, scene: number, scale: number): Promise<{ room: Room; frames: number; notes: unknown; wait(i: number): number }> {
  const [W, H] = SIZES[s.shape];
  const whole = s.parts.reduce((n, p) => n + p.secs, 0);
  const music = scene < 0;
  const { code, secs } = music ? { code: s.score ?? "", secs: whole } : s.parts[scene];
  const room = await openRoom();
  try {
    if (!heard(await room.next(12_000).catch(() => { throw new Stuck("stopped", "the worker never answered"); })).up) throw new Stuck("stopped", "no hello");
    const people = usesCast(code);
    room.send({ open: { code, W, H, T: secs, FPS, scale: music ? 0.1 : scale, seed: (s.seed + Math.max(0, scene) * 7919) >>> 0, faces: music ? {} : await getFaces(), from: music ? 0 : s.parts.slice(0, scene).reduce((n, p) => n + p.secs, 0), whole, mine: s.mine, cast: people ? await getCast() : undefined } });
    let ready: Note;
    do ready = heard(await room.next(people ? 90_000 : 25_000).catch((e) => { if (e instanceof Broke) e.scene = scene; throw e; }), scene); while (!ready.ready);
    return { room, frames: Math.max(1, Math.round(secs * FPS)), notes: ready.notes, wait: (i) => (people ? 60_000 : i < 3 ? 25_000 : 12_000) };
  } catch (e) { room.shut(); throw e; }
}
const PICKS = (hd: boolean): VideoEncoderConfig["codec"][] => [hd ? "avc1.640028" : "avc1.640020", hd ? "avc1.4d0028" : "avc1.4d0020", hd ? "avc1.42e028" : "avc1.42e020", "avc1.42001f", "vp09.00.40.08"];
async function pickCodec(width: number, height: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  for (const codec of PICKS(width * height > 1_000_000)) {
    const c: VideoEncoderConfig = { codec, width, height, bitrate, framerate: FPS, latencyMode: "quality", ...(codec.startsWith("avc1") && { avc: { format: "avc" as const } }) };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* Not that one. */ }
  }
  return null;
}
const bytes = (b: AllowSharedBufferSource | undefined) => (b ? new Uint8Array(ArrayBuffer.isView(b) ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer : (b as ArrayBuffer).slice(0)) : null);

async function encodeSound(a: AudioBuffer, opus: boolean): Promise<Reel["audio"] | null> {
  if (typeof AudioEncoder === "undefined") return null;
  const bits = 160_000;
  for (const codec of opus ? ["mp4a.40.2", "opus"] : ["mp4a.40.2"]) {
    const conf: AudioEncoderConfig = { codec, sampleRate: a.sampleRate, numberOfChannels: 2, bitrate: bits };
    try { if (!(await AudioEncoder.isConfigSupported(conf)).supported) continue; } catch { continue; }
    const packets: Uint8Array[] = [];
    let setup: Uint8Array | null = null;
    let bad = false;
    const e = new AudioEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); packets.push(b); setup ??= bytes(m?.decoderConfig?.description); }, error: () => { bad = true; } });
    e.configure(conf);
    const [l, r] = [a.getChannelData(0), a.getChannelData(1)];
    const each = codec === "opus" ? 960 : 1024;
    for (let i = 0; i < a.length && !bad; i += each * 8) { const n = Math.min(each * 8, a.length - i); const d = new Float32Array(n * 2); d.set(l.subarray(i, i + n)); d.set(r.subarray(i, i + n), n); const x = new AudioData({ format: "f32-planar", sampleRate: a.sampleRate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / a.sampleRate) * 1e6), data: d }); e.encode(x); x.close(); }
    try { await e.flush(); } catch { bad = true; }
    if (e.state !== "closed") e.close();
    if (bad || !packets.length) continue;
    const said = setup as Uint8Array | null;
    return codec === "opus" ? { rate: 48_000, kind: "Opus", each, bits, packets, setup: new Uint8Array([0, 2, 0x01, 0x38, 0, 0, 0xbb, 0x80, 0, 0, 0]) } : { rate: a.sampleRate, kind: "mp4a", each, bits, packets, setup: said && said.length >= 2 && said.length <= 8 ? said : aac(a.sampleRate, 2) };
  }
  return null;
}

/** `watch` gets each picture as it's made, `far` how much is done, 0 to 1. `most` keeps the file under that many bytes. */
export async function shoot(s: Script, o: { hd?: boolean; most?: number; watch?: HTMLCanvasElement | null; /** Only this many seconds from the start. */ first?: number; /** Say so if the music falls over, instead of carrying on without. */ strict?: boolean; far?(k: number): void; signal?: AbortSignal } = {}): Promise<Filmed> {
  if (!canFilm()) throw new Stuck("old", "no video encoder");
  const [W, H] = SIZES[s.shape];
  // Small enough to send means a smaller picture too, once it's more than a few seconds long.
  const long = s.parts.reduce((n, p) => n + p.secs, 0);
  const scale = o.hd ? 1.5 : o.most && Math.min(o.first ?? long, long) > 25 ? 0.5 : 1;
  const [w, h] = [Math.round((W * scale) / 2) * 2, Math.round((H * scale) / 2) * 2];
  const secs = Math.min(o.first ?? 1e9, s.parts.reduce((n, p) => n + p.secs, 0));
  // Long ones are packed a little tighter, so two minutes is still something a phone can hold and send.
  const plenty = o.hd ? 16_000_000 : secs > 70 ? 4_500_000 : secs > 35 ? 6_000_000 : 9_000_000;
  const bitrate = o.most ? Math.max(180_000, Math.min(plenty, Math.floor(((o.most * 0.9 * 8) / secs) - 170_000))) : plenty;
  const conf = await pickCodec(w, h, bitrate);
  if (!conf) throw new Stuck("old", "no codec it can use");
  const total = Math.max(1, Math.round(secs * FPS));
  const shots: Shot[] = [];
  let setup: Uint8Array | null = null;
  let whole = false;
  let bad: unknown = null;
  let enc: VideoEncoder | null = null;
  let room: Room | null = null;
  const notes: { at: number }[] = [];
  const add = (l: unknown, from: number, until: number) => { for (const n of Array.isArray(l) ? l : []) if (n && typeof n === "object" && typeof n.at === "number" && n.at >= 0 && n.at < until) notes.push({ ...n, at: n.at + from }); };
  try {
    enc = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); shots.push({ data: b, key: c.type === "key", at: c.timestamp }); if (m?.decoderConfig && !setup) { setup = bytes(m.decoderConfig.description); whole = Boolean(m.decoderConfig.colorSpace?.fullRange); } }, error: (e) => { bad = e; } });
    enc.configure(conf);
    const view = o.watch?.getContext("2d");
    if (o.watch) { o.watch.width = Math.round(W / 2); o.watch.height = Math.round(H / 2); }
    let done = 0;
    for (let scene = 0; scene < s.parts.length && done < total; scene += 1) {
      const from = done / FPS;
      const set = await setUp(s, scene, scale);
      room = set.room;
      add(set.notes, from, s.parts[scene].secs);
      const frames = Math.min(set.frames, total - done);
      // Two on the go at once: one being drawn while the last is being put on film.
      room.send({ shoot: 0 });
      if (frames > 1) room.send({ shoot: 1 });
      for (let i = 0; i < frames; i += 1) {
        const n = heard(await room.next(set.wait(i)).catch((e) => { if (e instanceof Broke) e.scene = scene; throw e; }), scene);
        if (o.signal?.aborted) throw new DOMException("stopped", "AbortError");
        if (i + 2 < frames) room.send({ shoot: i + 2 });
        const b = n.b!;
        if (view && done % 2 === 0) view.drawImage(b, 0, 0, o.watch!.width, o.watch!.height);
        const f = new VideoFrame(b, { timestamp: Math.round((done * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(f, { keyFrame: done % 60 === 0 || i === 0 });
        f.close();
        b.close();
        while (enc.encodeQueueSize > 6 && !bad) await new Promise((ok) => setTimeout(ok, 6));
        if (bad) throw new Stuck("stopped", `encoder: ${String(bad)}`);
        done += 1;
        o.far?.(done / total);
      }
      room.shut();
      room = null;
    }
    // The music's worked out last. If it won't play, the film's still worth having.
    if (s.score) try { const m = await setUp(s, -1, 1); m.room.shut(); add(m.notes, 0, secs); } catch (e) { if (o.strict && e instanceof Broke) throw e; console.error("[film] music", e); }
    const music = await mixdown(notes, secs).catch(() => null);
    await enc.flush().catch((e) => { bad = e; });
    if (bad || shots.length !== total) throw new Stuck("stopped", bad ? `encoder: ${String(bad)}` : `${shots.length} of ${total} frames`);
    const avc = conf.codec.startsWith("avc1");
    if (avc && !setup) throw new Stuck("stopped", "no avcC");
    const sound = music ? await encodeSound(music, !avc || !/iPhone|iPad|Macintosh/.test(navigator.userAgent)).catch(() => null) : null;
    const file = mp4({ video: { w, h, fps: FPS, kind: avc ? "avc1" : "vp09", setup: setup ?? new Uint8Array([0, 40, 0x82, 1, 1, 1, 0, 0]), shots, full: whole }, ...(sound && { audio: sound }) });
    return { blob: new Blob([file], { type: "video/mp4" }), w, h, sound: Boolean(sound), mute: Boolean(music) && !sound };
  } finally {
    room?.shut();
    if (enc && enc.state !== "closed") enc.close();
  }
}

// ---- stills, so he can look at his own work before anybody else does ----
export type Stills = { /** Six from start to finish. */ wide: string; /** Six in a row from the middle, a tenth of a second apart: how things move. */ close: string; facts: string };
const luma = (d: Uint8ClampedArray) => { let [n, dark, bright] = [0, 0, 0]; const all: number[] = []; for (let i = 0; i < d.length; i += 4) { const v = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 2.55; all.push(v); n += v; if (v < 12) dark += 1; if (v > 92) bright += 1; } all.sort((a, b) => a - b); return { mean: n / all.length, dark: dark / all.length, bright: bright / all.length, spread: all[Math.floor(all.length * 0.95)] - all[Math.floor(all.length * 0.05)], all: d }; };
export async function peek(s: Script, scene: number, far?: (k: number) => void): Promise<Stills> {
  if (typeof OffscreenCanvas === "undefined") throw new Stuck("old", "no canvas to draw on");
  const [W, H] = SIZES[s.shape];
  const set = await setUp(s, scene, 0.5);
  try {
    const last = set.frames - 1;
    const wide = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98].map((k) => Math.round(k * last));
    const mid = Math.max(0, Math.min(last - 15, Math.round(last * 0.55)));
    const close = [0, 3, 6, 9, 12, 15].map((n) => Math.min(last, mid + n));
    const cols = W > H ? 2 : W === H ? 3 : 6;
    const cw = W > H ? 480 : W === H ? 320 : 216;
    const ch = Math.round((cw * H) / W);
    const sheet = () => { const c = document.createElement("canvas"); c.width = cols * cw; c.height = (6 / cols) * ch; return c; };
    const [a, b] = [sheet(), sheet()];
    const tiny = document.createElement("canvas"); tiny.width = 48; tiny.height = Math.round((48 * H) / W);
    const eye = tiny.getContext("2d", { willReadFrequently: true })!;
    const seen: ReturnType<typeof luma>[] = [];
    const put = (c: HTMLCanvasElement, k: number, m: ImageBitmap, i: number) => { const x = c.getContext("2d")!; const [px, py] = [(k % cols) * cw, Math.floor(k / cols) * ch]; x.drawImage(m, px, py, cw, ch); x.fillStyle = "rgba(0,0,0,.7)"; x.fillRect(px, py, 62, 22); x.fillStyle = "#fff"; x.font = "bold 14px sans-serif"; x.fillText(`${(i / FPS).toFixed(2)} s`, px + 6, py + 16); };
    for (let i = 0; i <= last; i += 1) {
      const want = wide.includes(i) || close.includes(i);
      set.room.send(want ? { shoot: i } : { pass: i });
      const n = heard(await set.room.next(set.wait(i)).catch((e) => { if (e instanceof Broke) e.scene = scene; throw e; }), scene);
      if (n.b) {
        wide.forEach((x, k) => { if (x === i) { put(a, k, n.b!, i); eye.drawImage(n.b!, 0, 0, tiny.width, tiny.height); seen.push(luma(eye.getImageData(0, 0, tiny.width, tiny.height).data)); } });
        close.forEach((x, k) => { if (x === i) put(b, k, n.b!, i); });
        n.b.close();
      }
      if (i % 5 === 0) far?.(i / set.frames);
    }
    const avg = (f: (x: (typeof seen)[number]) => number) => seen.reduce((n, x) => n + f(x), 0) / Math.max(1, seen.length);
    let moved = 0;
    for (let k = 1; k < seen.length; k += 1) { let d = 0; for (let i = 0; i < seen[k].all.length; i += 4) if (Math.abs(seen[k].all[i] - seen[k - 1].all[i]) + Math.abs(seen[k].all[i + 1] - seen[k - 1].all[i + 1]) + Math.abs(seen[k].all[i + 2] - seen[k - 1].all[i + 2]) > 36) d += 1; moved += d / (seen[k].all.length / 4); }
    moved /= Math.max(1, seen.length - 1);
    const pc = (v: number) => `${Math.round(v)}%`;
    const mean = avg((x) => x.mean);
    const facts = [`Average brightness ${pc(mean)}. ${pc(avg((x) => x.dark) * 100)} of the picture is close to black, ${pc(avg((x) => x.bright) * 100)} close to white. Contrast ${pc(avg((x) => x.spread))}.`, mean < 17 ? "That's too dark to see on a phone in daylight." : mean > 80 ? "That's washed out." : "", `${pc(moved * 100)} of the picture changes from one still to the next.`, moved < 0.04 ? "Hardly anything moves, and the camera's as good as still." : ""].filter(Boolean).join(" ");
    return { wide: a.toDataURL("image/jpeg", 0.72), close: b.toDataURL("image/jpeg", 0.72), facts };
  } finally { set.room.shut(); }
}

// ---- kept on this phone, so opening a conversation again doesn't mean filming it again ----
const SHELF = "moon-films";
export async function keepReel(id: string, b: Blob) { try { const c = await caches.open(SHELF); await c.put(`/film/kept/${id}`, new Response(b, { headers: { "Content-Type": "video/mp4", "Content-Length": String(b.size) } })); const all = await c.keys(); for (const k of all.slice(0, Math.max(0, all.length - 12))) await c.delete(k); } catch { /* It films it again next time. */ } }
export async function keptReel(id: string): Promise<Blob | null> { try { const r = await (await caches.open(SHELF)).match(`/film/kept/${id}`); return r ? await r.blob() : null; } catch { return null; } }
