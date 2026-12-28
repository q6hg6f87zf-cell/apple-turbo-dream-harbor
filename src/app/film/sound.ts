/**
 * The band. Tyrone's code only says which notes, when and how loud; everything that makes a sound is in here. No voices, ever.
 */
export type Hit = { at: number; play: string; note?: string | number; for?: number; vol?: number; pan?: number; to?: string | number };
export const BAND = ["pad", "strings", "bass", "pluck", "bell", "keys", "lead", "drone", "kick", "snare", "hat", "clap", "tom", "shaker", "boom", "whoosh", "rise", "sparkle", "rain", "wind", "crackle", "tick"] as const;
const RATE = 48_000;
const NAMES: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function hz(n: string | number | undefined, or = 220): number {
  if (typeof n === "number" && Number.isFinite(n)) return n > 0 && n < 128 && Number.isInteger(n) ? 440 * 2 ** ((n - 69) / 12) : Math.min(16_000, Math.max(20, n));
  const m = /^([a-g])([#b♯♭]?)(-?\d)$/i.exec(String(n ?? "").trim());
  return m ? 440 * 2 ** ((NAMES[m[1].toLowerCase()] + (m[2] === "#" || m[2] === "♯" ? 1 : m[2] ? -1 : 0) + (Number(m[3]) + 1) * 12 - 69) / 12) : or;
}
const num = (v: unknown, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : or);
/** Every note, mixed down. Null if it was meant to be quiet, or this phone can't. */
export async function mixdown(hits: unknown, secs: number): Promise<AudioBuffer | null> {
  const all = (Array.isArray(hits) ? hits : []).filter((h): h is Hit => Boolean(h) && typeof h === "object" && typeof (h as Hit).at === "number" && (h as Hit).at < secs && (h as Hit).at >= 0 && (BAND as readonly string[]).includes((h as Hit).play)).slice(0, 900);
  if (!all.length || typeof OfflineAudioContext === "undefined") return null;
  const a = new OfflineAudioContext(2, Math.ceil(secs * RATE), RATE);
  let seed = 20260101;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hiss = a.createBuffer(1, RATE * 2, RATE);
  { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = rnd() * 2 - 1; }
  const hall = a.createBuffer(2, Math.round(RATE * 2.8), RATE);
  for (const c of [0, 1]) { const d = hall.getChannelData(c); for (let i = 0; i < d.length; i += 1) d[i] = (rnd() * 2 - 1) * (1 - i / d.length) ** 3.2; }
  const out = a.createGain();
  out.gain.value = 0.85;
  const press = a.createDynamicsCompressor();
  press.threshold.value = -14; press.ratio.value = 3.5; press.attack.value = 0.004; press.release.value = 0.22;
  // Everything eases in and out a touch, so a loop never clicks.
  const end = a.createGain();
  end.gain.setValueAtTime(0, 0); end.gain.linearRampToValueAtTime(1, 0.02); end.gain.setValueAtTime(1, Math.max(0.03, secs - 0.35)); end.gain.linearRampToValueAtTime(0, secs);
  out.connect(press).connect(end).connect(a.destination);
  const room = a.createConvolver();
  room.buffer = hall;
  const wet = a.createGain();
  wet.gain.value = 0.5;
  room.connect(wet).connect(out);
  const chan = (pan: number, send: number) => { const g = a.createGain(); g.gain.value = 0; const p = a.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); if (send) { const s = a.createGain(); s.gain.value = send; p.connect(s).connect(room); } return g; };
  const env = (g: GainNode, t: number, up: number, hold: number, down: number, v: number) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + up); g.gain.setValueAtTime(v, t + up + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + up + hold + down); return t + up + hold + down + 0.05; };
  const osc = (type: OscillatorType, f: number, t: number, stop: number, into: AudioNode, cents = 0) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; o.connect(into); o.start(t); o.stop(stop); return o; };
  const noise = (t: number, stop: number, into: AudioNode) => { const s = a.createBufferSource(); s.buffer = hiss; s.loop = true; s.connect(into); s.start(t, rnd() * 1.5); s.stop(stop); };
  const filt = (type: BiquadFilterType, f: number, q: number, into: AudioNode) => { const x = a.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; x.connect(into); return x; };
  for (const h of all) {
    const t = Math.max(0, h.at);
    const f = hz(h.note);
    const long = num(h.for, 0.03, 30, 1);
    const v = num(h.vol, 0, 1.2, 0.5);
    const p = num(h.pan, -1, 1, 0);
    if (!v) continue;
    if (h.play === "pad" || h.play === "strings" || h.play === "drone") {
      const g = chan(p, 0.7);
      const stop = env(g, t, Math.min(long * 0.4, h.play === "strings" ? 0.35 : 1.4), long * 0.5, Math.max(0.6, long * 0.4), v * 0.16);
      const l = filt("lowpass", h.play === "drone" ? 420 : 900, 0.4, g);
      l.frequency.setValueAtTime(h.play === "drone" ? 260 : 500, t); l.frequency.linearRampToValueAtTime(h.play === "strings" ? 2600 : 1500, t + long * 0.6);
      for (const c of [-9, 0, 8]) osc("sawtooth", f, t, stop, l, c);
      osc("sine", f / 2, t, stop, g);
    } else if (h.play === "bass") { const g = chan(p * 0.3, 0.05); const stop = env(g, t, 0.012, long * 0.6, Math.max(0.12, long * 0.4), v * 0.5); const l = filt("lowpass", 520, 1.2, g); l.frequency.setValueAtTime(1100, t); l.frequency.exponentialRampToValueAtTime(260, t + 0.2); osc("sawtooth", f, t, stop, l); osc("sine", f, t, stop, g); }
    else if (h.play === "pluck" || h.play === "keys" || h.play === "lead") {
      const g = chan(p, h.play === "lead" ? 0.35 : 0.5);
      const stop = h.play === "lead" ? env(g, t, 0.03, long * 0.7, 0.25, v * 0.2) : env(g, t, 0.005, 0.01, Math.max(0.3, long), v * 0.34);
      const l = filt("lowpass", 3200, 2, g);
      l.frequency.setValueAtTime(h.play === "keys" ? 2600 : 5200, t); l.frequency.exponentialRampToValueAtTime(700, t + Math.max(0.2, long * 0.7));
      const o = osc(h.play === "lead" ? "square" : "triangle", f, t, stop, l); osc(h.play === "keys" ? "sine" : "sawtooth", f, t, stop, l, 6);
      if (h.to !== undefined) o.frequency.exponentialRampToValueAtTime(hz(h.to), t + long);
    } else if (h.play === "bell" || h.play === "sparkle") {
      const n = h.play === "sparkle" ? 5 : 1;
      for (let i = 0; i < n; i += 1) { const s = t + i * 0.07; if (s >= secs) break; const g = chan(n > 1 ? rnd() * 1.6 - 0.8 : p, 0.9); const b = h.note === undefined && n > 1 ? 1568 : f; const k = b * (n > 1 ? [1, 1.25, 1.5, 2, 2.5][Math.floor(rnd() * 5)] : 1); const stop = env(g, s, 0.003, 0.01, Math.max(0.7, long * 1.4), v * (n > 1 ? 0.1 : 0.24)); osc("sine", k, s, stop, g); const m = a.createGain(); m.gain.value = 0.35; m.connect(g); osc("sine", k * 2.76, s, stop, m); }
    } else if (h.play === "kick" || h.play === "tom" || h.play === "boom") {
      const [top, low, d, w] = h.play === "kick" ? [150, 46, 0.34, 0.95] : h.play === "tom" ? [Math.max(90, f), Math.max(60, f * 0.6), 0.4, 0.6] : [90, 28, Math.max(1.6, long), 1];
      const g = chan(p * 0.3, h.play === "boom" ? 0.8 : 0.06); const stop = env(g, t, 0.003, 0.02, d, v * w); const o = osc("sine", top, t, stop, g); o.frequency.exponentialRampToValueAtTime(low, t + d * 0.35);
      if (h.play === "boom") { const q = chan(p, 0.8); noise(t, env(q, t, 0.004, 0.02, d * 0.7, v * 0.3), filt("lowpass", 300, 0.6, q)); }
    } else if (h.play === "snare" || h.play === "clap") { const g = chan(p, 0.25); const stop = env(g, t, 0.002, 0.015, h.play === "clap" ? 0.16 : 0.2, v * 0.5); noise(t, stop, filt("bandpass", h.play === "clap" ? 1500 : 2300, 0.8, g)); if (h.play === "snare") { const q = chan(p, 0.1); osc("triangle", 190, t, env(q, t, 0.002, 0.01, 0.12, v * 0.35), q); } }
    else if (h.play === "hat" || h.play === "shaker" || h.play === "tick") { const g = chan(p, 0.04); const stop = env(g, t, 0.001, 0.004, h.play === "tick" ? 0.025 : Math.min(0.3, Math.max(0.04, h.for === undefined ? 0.05 : long)), v * 0.22); noise(t, stop, filt("highpass", h.play === "shaker" ? 5200 : 7800, 0.7, g)); }
    else if (h.play === "whoosh" || h.play === "rise") {
      const up = h.play === "rise";
      const g = chan(p, 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.42, t + long * (up ? 0.96 : 0.45)); g.gain.exponentialRampToValueAtTime(0.0001, t + long * (up ? 1.04 : 1));
      const l = filt("bandpass", 400, 1.1, g); l.frequency.setValueAtTime(260, t); l.frequency.exponentialRampToValueAtTime(up ? 7000 : 2600, t + long * (up ? 1 : 0.5)); if (!up) l.frequency.exponentialRampToValueAtTime(240, t + long);
      noise(t, t + long * 1.1, l);
      if (up) { const q = chan(p, 0.4); q.gain.setValueAtTime(0.0001, t); q.gain.exponentialRampToValueAtTime(v * 0.08, t + long); q.gain.linearRampToValueAtTime(0, t + long + 0.05); const o = osc("sawtooth", f, t, t + long + 0.1, q); o.frequency.exponentialRampToValueAtTime(f * 4, t + long); }
    } else { const g = chan(p, 0.3); const stop = env(g, t, Math.min(1, long * 0.2), long * 0.6, Math.max(0.3, long * 0.2), v * (h.play === "crackle" ? 0.12 : 0.1)); const l = filt(h.play === "wind" ? "bandpass" : "highpass", h.play === "wind" ? 420 : 2400, h.play === "wind" ? 1.4 : 0.4, g); if (h.play === "wind") { l.frequency.setValueAtTime(300, t); l.frequency.linearRampToValueAtTime(700, t + long * 0.5); l.frequency.linearRampToValueAtTime(320, t + long); } noise(t, stop, l); if (h.play === "crackle") for (let i = 0; i < long * 9; i += 1) { const s = t + rnd() * long; const q = chan(rnd() - 0.5, 0.2); noise(s, env(q, s, 0.001, 0.002, 0.03, v * 0.5 * rnd()), filt("highpass", 1800, 0.8, q)); } }
  }
  return a.startRendering();
}
