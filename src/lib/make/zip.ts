/** A plain zip, the kind Word and Excel files are inside. Nothing's squeezed: these are small, and this way it can't go wrong. */
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i += 1) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files: [name: string, body: string | Uint8Array][]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const dir: Uint8Array[] = [];
  let at = 0;
  const [day, time] = [((2026 - 1980) << 9) | (1 << 5) | 1, 0];
  for (const [n, b] of files) {
    const [name, body] = [enc.encode(n), typeof b === "string" ? enc.encode(b) : b];
    const sum = crc(body);
    const head = (sig: number, more: number[], long: number) => { const v = new DataView(new ArrayBuffer(long)); v.setUint32(0, sig, true); more.forEach((x, i) => v.setUint16(4 + i * 2, x, true)); return v; };
    const l = head(0x04034b50, [20, 0x0800, 0, time, day], 30);
    l.setUint32(14, sum, true); l.setUint32(18, body.length, true); l.setUint32(22, body.length, true); l.setUint16(26, name.length, true);
    const c = head(0x02014b50, [20, 20, 0x0800, 0, time, day], 46);
    c.setUint32(16, sum, true); c.setUint32(20, body.length, true); c.setUint32(24, body.length, true); c.setUint16(28, name.length, true); c.setUint32(42, at, true);
    parts.push(new Uint8Array(l.buffer), name, body);
    dir.push(new Uint8Array(c.buffer), name);
    at += 30 + name.length + body.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}
export const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); // eslint-disable-line no-control-regex
