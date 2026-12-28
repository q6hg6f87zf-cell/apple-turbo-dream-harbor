/**
 * Puts encoded pictures and sound into an MP4 that phones, TikTok and everything else will take. The index goes at the
 * front, so it starts playing straight away.
 */
export type Shot = { data: Uint8Array; key: boolean; /** When it's shown, in microseconds. */ at: number };
export type Reel = {
  video: { w: number; h: number; fps: number; kind: "avc1" | "vp09"; /** What the decoder needs first: the avcC or vpcC. */ setup: Uint8Array; shots: Shot[]; /** The colours use the whole range, black to white, instead of the television kind. */ full?: boolean };
  audio?: { rate: number; kind: "mp4a" | "Opus"; setup: Uint8Array; /** Samples in each packet. */ each: number; packets: Uint8Array[]; bits: number };
};
const enc = new TextEncoder();
const join = (l: Uint8Array[]) => { const out = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of l) { out.set(x, at); at += x.length; } return out; };
const u8 = (...v: number[]) => new Uint8Array(v);
const u16 = (...v: number[]) => { const d = new DataView(new ArrayBuffer(v.length * 2)); v.forEach((x, i) => d.setUint16(i * 2, x)); return new Uint8Array(d.buffer); };
const u32 = (...v: number[]) => { const d = new DataView(new ArrayBuffer(v.length * 4)); v.forEach((x, i) => d.setUint32(i * 4, x >>> 0)); return new Uint8Array(d.buffer); };
const box = (name: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), enc.encode(name), body]); };
const full = (name: string, v: number, flags: number, ...parts: Uint8Array[]) => box(name, u32((v << 24) | flags), ...parts);
const SQUARE = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
/** Runs of the same number, the way MP4 likes them. */
const packed = (l: number[]) => { const out: [number, number][] = []; for (const x of l) { const last = out[out.length - 1]; if (last && last[1] === x) last[0] += 1; else out.push([1, x]); } return out; };
const esds = (setup: Uint8Array, bits: number) => { const tag = (t: number, b: Uint8Array) => join([u8(t, 0x80, 0x80, 0x80, b.length), b]); return full("esds", 0, 0, tag(3, join([u16(1), u8(0), tag(4, join([u8(0x40, 0x15, 0, 0, 0), u32(bits, bits), tag(5, setup)])), tag(6, u8(2))]))); };

export function mp4(r: Reel): Uint8Array<ArrayBuffer> {
  const { video: v, audio: a } = r;
  const SCALE = 90_000;
  const step = Math.round(SCALE / v.fps);
  const n = v.shots.length;
  // Encoders may hand frames over out of order. They're stored as they came, each with how far it is from its turn.
  const show = v.shots.map((s) => Math.round((s.at * v.fps) / 1e6) * step);
  const off = show.map((s, i) => s - i * step);
  const early = Math.max(0, ...off.map((x) => -x));
  // Half a second of each at a time, so a player never has to look far for the sound that goes with a picture.
  const run = Math.max(1, Math.round(v.fps / 2));
  type Piece = { who: 0 | 1; from: number; to: number; size: number };
  const plan: Piece[] = [];
  const size = (l: Uint8Array[], x: number, y: number) => { let s = 0; for (let i = x; i < y; i += 1) s += l[i].length; return s; };
  const pics = v.shots.map((s) => s.data);
  let heard = 0;
  for (let i = 0; i < n; i += run) {
    const to = Math.min(n, i + run);
    plan.push({ who: 0, from: i, to, size: size(pics, i, to) });
    if (a) { const until = to === n ? a.packets.length : Math.min(a.packets.length, Math.ceil(((to / v.fps) * a.rate) / a.each)); if (until > heard) { plan.push({ who: 1, from: heard, to: until, size: size(a.packets, heard, until) }); heard = until; } }
  }
  const table = (who: 0 | 1, start: number) => { const out: { at: number; n: number }[] = []; let at = start; for (const p of plan) { if (p.who === who) out.push({ at, n: p.to - p.from }); at += p.size; } return out; };
  const LONG = Math.round((n / v.fps) * 1000);
  const track = (id: number, long: number, sound: boolean, scale: number, dur: number, media: Uint8Array[]) => box("trak",
    full("tkhd", 0, 3, u32(0, 0, id, 0, long, 0, 0), u16(0, sound ? 1 : 0, sound ? 0x0100 : 0, 0), SQUARE, u32(sound ? 0 : v.w << 16, sound ? 0 : v.h << 16)),
    ...(early && !sound ? [box("edts", full("elst", 0, 0, u32(1, long, early, 0x10000)))] : []),
    box("mdia", full("mdhd", 0, 0, u32(0, 0, scale, dur), u16(0x55c4, 0)), full("hdlr", 0, 0, u32(0), enc.encode(sound ? "soun" : "vide"), u32(0, 0, 0), enc.encode("Moon Squad\0")),
      box("minf", sound ? full("smhd", 0, 0, u32(0)) : full("vmhd", 0, 1, u32(0, 0)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))), box("stbl", ...media))));
  const chunks = (t: { at: number; n: number }[]) => { const s: number[] = []; t.forEach((c, i) => { if (!i || c.n !== t[i - 1].n) s.push(i + 1, c.n, 1); }); return [full("stsc", 0, 0, u32(s.length / 3, ...s)), full("stco", 0, 0, u32(t.length, ...t.map((c) => c.at)))]; };
  const moov = (start: number) => {
    const look = v.kind === "avc1" ? box("avcC", v.setup) : full("vpcC", 1, 0, v.setup);
    const entry = box(v.kind, u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(v.w, v.h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(0x18, 0xffff), look, box("colr", enc.encode("nclx"), u16(1, 1, 1), u8(v.full ? 0x80 : 0)));
    const pic = [full("stsd", 0, 0, u32(1), entry), full("stts", 0, 0, u32(1, n, step)), ...(off.some((x) => x + early) ? [full("ctts", 0, 0, ((p) => u32(p.length, ...p.flat()))(packed(off.map((x) => x + early))))] : []), full("stss", 0, 0, ((k) => u32(k.length, ...k))(v.shots.flatMap((s, i) => (s.key ? [i + 1] : [])))), full("stsz", 0, 0, u32(0, n, ...pics.map((s) => s.length))), ...chunks(table(0, start))];
    const tracks = [track(1, LONG, false, SCALE, n * step, pic)];
    if (a) {
      const m = a.packets.length;
      const what = box(a.kind, u32(0), u16(0, 1), u32(0, 0), u16(2, 16, 0, 0), u32((a.rate << 16) >>> 0), a.kind === "mp4a" ? esds(a.setup, a.bits) : box("dOps", a.setup));
      tracks.push(track(2, Math.min(LONG, Math.round((m * a.each * 1000) / a.rate)), true, a.rate, m * a.each, [full("stsd", 0, 0, u32(1), what), full("stts", 0, 0, u32(1, m, a.each)), full("stsz", 0, 0, u32(0, m, ...a.packets.map((p) => p.length))), ...chunks(table(1, start))]));
    }
    return box("moov", full("mvhd", 0, 0, u32(0, 0, 1000, LONG, 0x10000), u16(0x0100, 0), u32(0, 0), SQUARE, u32(0, 0, 0, 0, 0, 0, a ? 3 : 2)), ...tracks);
  };
  const type = box("ftyp", enc.encode("isom"), u32(0x200), enc.encode(`isomiso2${v.kind === "avc1" ? "avc1" : "iso6"}mp41`));
  // The index says where everything is, and where everything is depends on how long the index is. It's the same length either way.
  const long = moov(0).length;
  const head = moov(type.length + long + 8);
  const body = plan.flatMap((p) => (p.who ? a!.packets : pics).slice(p.from, p.to));
  return join([type, head, u32(plan.reduce((s, p) => s + p.size, 0) + 8), enc.encode("mdat"), ...body]);
}
/** The two bytes a phone needs to play AAC, if the encoder didn't say. */
export const aac = (rate: number, channels: number) => { const i = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000].indexOf(rate); const v = (2 << 11) | ((i < 0 ? 3 : i) << 7) | (channels << 3); return u8(v >> 8, v & 255); };
