/** A typeface out of one of the site's own font files, ready to be put inside a PDF. */
export type Face = { file: Uint8Array; per: number; up: number; down: number; cap: number; box: number[]; name: string; has(cp: number): boolean; glyph(cp: number): number; wide(g: number): number; glyphs: number };
export const squeeze = async (b: Uint8Array, how: "deflate" | "inflate"): Promise<Uint8Array> => {
  const s = new Blob([b as BlobPart]).stream().pipeThrough(how === "deflate" ? new CompressionStream("deflate") : new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(s).arrayBuffer());
};
/** Unpacks a WOFF back into the plain font it was made from, and reads the parts a page needs. */
export async function readFace(woff: Uint8Array, name: string): Promise<Face> {
  const v = new DataView(woff.buffer, woff.byteOffset, woff.byteLength);
  const n = v.getUint16(12);
  const tables = await Promise.all(Array.from({ length: n }, async (_, i) => {
    const o = 44 + i * 20;
    const [tag, at, packed, size, sum] = [String.fromCharCode(...woff.subarray(o, o + 4)), v.getUint32(o + 4), v.getUint32(o + 8), v.getUint32(o + 12), v.getUint32(o + 16)];
    const raw = woff.subarray(at, at + packed);
    return { tag, sum, body: packed < size ? await squeeze(raw, "inflate") : raw };
  }));
  // Back together as a TrueType file: a list of tables, then the tables, each starting on a multiple of four.
  const keep = tables.filter((t) => ["cmap", "cvt ", "fpgm", "glyf", "head", "hhea", "hmtx", "loca", "maxp", "prep", "post", "OS/2", "name"].includes(t.tag)).sort((a, b) => (a.tag < b.tag ? -1 : 1));
  const file = new Uint8Array(12 + keep.length * 16 + keep.reduce((s, t) => s + ((t.body.length + 3) & ~3), 0));
  const f = new DataView(file.buffer);
  const pow = Math.floor(Math.log2(keep.length));
  f.setUint32(0, 0x00010000); f.setUint16(4, keep.length); f.setUint16(6, 16 << pow); f.setUint16(8, pow); f.setUint16(10, keep.length * 16 - (16 << pow));
  let at = 12 + keep.length * 16;
  keep.forEach((t, i) => { const o = 12 + i * 16; for (let k = 0; k < 4; k += 1) file[o + k] = t.tag.charCodeAt(k); f.setUint32(o + 4, t.sum); f.setUint32(o + 8, at); f.setUint32(o + 12, t.body.length); file.set(t.body, at); at += (t.body.length + 3) & ~3; });
  const get = (tag: string) => { const b = tables.find((t) => t.tag === tag)!.body; return new DataView(b.buffer, b.byteOffset, b.byteLength); };
  const [head, hhea, hmtx, maxp, cmap] = [get("head"), get("hhea"), get("hmtx"), get("maxp"), get("cmap")];
  const per = head.getUint16(18);
  const long = hhea.getUint16(34);
  const map = new Map<number, number>();
  for (let i = 0; i < cmap.getUint16(2); i += 1) {
    const o = cmap.getUint32(4 + i * 8 + 4);
    const kind = cmap.getUint16(o);
    if (kind === 4) {
      const seg = cmap.getUint16(o + 6) / 2;
      for (let s = 0; s < seg; s += 1) {
        const [end, start, delta, ro] = [cmap.getUint16(o + 14 + s * 2), cmap.getUint16(o + 16 + seg * 2 + s * 2), cmap.getInt16(o + 16 + seg * 4 + s * 2), cmap.getUint16(o + 16 + seg * 6 + s * 2)];
        for (let c = start; c <= end && c < 0xffff; c += 1) { const g = ro ? cmap.getUint16(o + 16 + seg * 6 + s * 2 + ro + (c - start) * 2) : c; if (g) map.set(c, ro ? (g + delta) & 0xffff : (c + delta) & 0xffff); }
      }
    } else if (kind === 12) for (let g = 0; g < cmap.getUint32(o + 12); g += 1) { const q = o + 16 + g * 12; for (let c = cmap.getUint32(q); c <= cmap.getUint32(q + 4); c += 1) map.set(c, cmap.getUint32(q + 8) + c - cmap.getUint32(q)); }
  }
  const k = 1000 / per;
  const os2 = tables.some((t) => t.tag === "OS/2") ? get("OS/2") : null;
  const cap = os2 && os2.getUint16(0) >= 2 && os2.byteLength >= 90 ? os2.getInt16(88) : 0;
  return {
    file, per, name, glyphs: maxp.getUint16(4), up: hhea.getInt16(4) * k, down: hhea.getInt16(6) * k, cap: (cap || per * 0.7) * k, box: [36, 38, 40, 42].map((o) => Math.round(head.getInt16(o) * k)),
    has: (c) => map.has(c), glyph: (c) => map.get(c) ?? 0, wide: (g) => hmtx.getUint16(Math.min(g, long - 1) * 4) * k,
  };
}
