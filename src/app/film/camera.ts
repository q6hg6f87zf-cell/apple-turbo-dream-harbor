import { aac, mp4, type Reel, type Shot } from "../../lib/make/mp4";
import { mixdown } from "./sound";

/**
 * Films a video Tyrone wrote. His code draws in a sealed room (see /film/kit.js) and hands out one finished picture at a
 * time; this side turns them into a real MP4. All of it happens on this phone, so it costs nothing and can be done again.
 */
export const FPS = 30;
export type Script = { code: string; shape: "16:9" | "9:16" | "1:1"; secs: number; seed: number };
export type Filmed = { blob: Blob; w: number; h: number; /** It had music, and this phone could put it in. */ sound: boolean; /** It had music, and this phone couldn't. */ mute: boolean };
/** The code fell over. `said` and `line` are what he needs to fix it. */
export class Broke extends Error { constructor(readonly said: string, readonly line = 0, readonly at = -1) { super(said); this.name = "Broke"; } }
/** This phone's too old, or the browser stopped it. Nothing wrong with the code. */
export class Stuck extends Error { constructor(readonly why: "old" | "stopped", /** What the browser said, in small print on the card, so a screenshot is enough to go on. */ readonly said = "") { super(why); this.name = "Stuck"; } }
export const SIZES: Record<Script["shape"], [w: number, h: number]> = { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [960, 960] };
export const canFilm = () => typeof VideoEncoder !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof VideoFrame !== "undefined";

let kit: Promise<string> | null = null;
let faces: Promise<Record<string, ArrayBuffer>> | null = null;
const FACES: Record<string, string> = { title: "boldonse", body: "nationalpark-bold", hand: "caveat", script: "pacifico", type: "elite", fun: "bungee", serif: "playfair", retro: "righteous" };
const getKit = () => (kit ??= fetch("/film/kit.js").then((r) => { if (!r.ok) throw new Stuck("stopped", `kit ${r.status}`); return r.text(); }).catch((e) => { kit = null; throw e; }));
const getFaces = () => (faces ??= Promise.all(Object.entries(FACES).map(async ([k, f]) => [k, await fetch(`/fonts/${f}.woff`).then((r) => r.arrayBuffer())] as const)).then(Object.fromEntries).catch(() => { faces = null; return {}; }) as Promise<Record<string, ArrayBuffer>>);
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
export async function shoot(s: Script, o: { hd?: boolean; most?: number; watch?: HTMLCanvasElement | null; far?(k: number): void; signal?: AbortSignal } = {}): Promise<Filmed> {
  if (!canFilm()) throw new Stuck("old", "no video encoder");
  const [W, H] = SIZES[s.shape];
  const scale = o.hd ? 1.5 : 1;
  const [w, h] = [Math.round((W * scale) / 2) * 2, Math.round((H * scale) / 2) * 2];
  const total = Math.max(1, Math.round(s.secs * FPS));
  const plenty = o.hd ? 16_000_000 : 9_000_000;
  const bitrate = o.most ? Math.max(400_000, Math.min(plenty, Math.floor(((o.most * 0.9 * 8) / s.secs) - 170_000))) : plenty;
  const conf = await pickCodec(w, h, bitrate);
  if (!conf) throw new Stuck("old", "no codec it can use");
  const room = await openRoom();
  const shots: Shot[] = [];
  let setup: Uint8Array | null = null;
  let whole = false;
  let bad: unknown = null;
  let enc: VideoEncoder | null = null;
  const heard = (n: Note) => { if (n.shut) throw new Stuck("stopped", n.shut); if (n.broke) throw n.early ? new Stuck("stopped", n.broke) : new Broke(n.broke, n.line, n.at); return n; };
  try {
    if (!heard(await room.next(12_000).catch(() => { throw new Stuck("stopped", "the worker never answered"); })).up) throw new Stuck("stopped", "no hello");
    room.send({ open: { code: s.code, W, H, T: s.secs, FPS, scale, seed: s.seed, faces: await getFaces() } });
    let ready: Note;
    do ready = heard(await room.next(25_000)); while (!ready.ready);
    const music = await mixdown(ready.notes, s.secs).catch(() => null);
    enc = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); shots.push({ data: b, key: c.type === "key", at: c.timestamp }); if (m?.decoderConfig && !setup) { setup = bytes(m.decoderConfig.description); whole = Boolean(m.decoderConfig.colorSpace?.fullRange); } }, error: (e) => { bad = e; } });
    enc.configure(conf);
    const view = o.watch?.getContext("2d");
    if (o.watch) { o.watch.width = Math.round(W / 2); o.watch.height = Math.round(H / 2); }
    // Two on the go at once: one being drawn while the last is being put on film.
    room.send({ shoot: 0 });
    if (total > 1) room.send({ shoot: 1 });
    for (let i = 0; i < total; i += 1) {
      const n = heard(await room.next(i < 3 ? 25_000 : 12_000));
      if (o.signal?.aborted) throw new DOMException("stopped", "AbortError");
      if (i + 2 < total) room.send({ shoot: i + 2 });
      const b = n.b!;
      if (view && i % 2 === 0) view.drawImage(b, 0, 0, o.watch!.width, o.watch!.height);
      const f = new VideoFrame(b, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(f, { keyFrame: i % 60 === 0 });
      f.close();
      b.close();
      while (enc.encodeQueueSize > 6 && !bad) await new Promise((ok) => setTimeout(ok, 6));
      if (bad) throw new Stuck("stopped", `encoder: ${String(bad)}`);
      o.far?.((i + 1) / total);
    }
    await enc.flush().catch((e) => { bad = e; });
    if (bad || shots.length !== total) throw new Stuck("stopped", bad ? `encoder: ${String(bad)}` : `${shots.length} of ${total} frames`);
    const avc = conf.codec.startsWith("avc1");
    if (avc && !setup) throw new Stuck("stopped", "no avcC");
    const sound = music ? await encodeSound(music, !avc || !/iPhone|iPad|Macintosh/.test(navigator.userAgent)).catch(() => null) : null;
    const file = mp4({ video: { w, h, fps: FPS, kind: avc ? "avc1" : "vp09", setup: setup ?? new Uint8Array([0, 40, 0x82, 1, 1, 1, 0, 0]), shots, full: whole }, ...(sound && { audio: sound }) });
    return { blob: new Blob([file], { type: "video/mp4" }), w, h, sound: Boolean(sound), mute: Boolean(music) && !sound };
  } finally {
    room.shut();
    if (enc && enc.state !== "closed") enc.close();
  }
}

// ---- kept on this phone, so opening a conversation again doesn't mean filming it again ----
const SHELF = "moon-films";
export async function keepReel(id: string, b: Blob) { try { const c = await caches.open(SHELF); await c.put(`/film/kept/${id}`, new Response(b, { headers: { "Content-Type": "video/mp4", "Content-Length": String(b.size) } })); const all = await c.keys(); for (const k of all.slice(0, Math.max(0, all.length - 12))) await c.delete(k); } catch { /* It films it again next time. */ } }
export async function keptReel(id: string): Promise<Blob | null> { try { const r = await (await caches.open(SHELF)).match(`/film/kept/${id}`); return r ? await r.blob() : null; } catch { return null; } }
