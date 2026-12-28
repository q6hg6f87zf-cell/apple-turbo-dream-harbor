import { squeeze, type Face } from "./face";
import { bodyOf, type Block, type Doc, type Run } from "./page";

/**
 * A real PDF, not a picture of one: the words can be selected, searched and read out loud, and links work.
 * Letter size, one column, with the title up top and page numbers at the bottom.
 */
export const PDF = "application/pdf";
export type Faces = { body: Face; bold: Face; title: Face };
const [W, H, LEFT, TOP, FOOT] = [612, 792, 66, 64, 62];
const WIDE = W - LEFT * 2;
const INK = "0.114 0.106 0.18";
const DEEP = "0.078 0.07 0.227";
const AMBER = "0.91 0.627 0.173";
const SOFT = "0.45 0.455 0.56";
type Style = { face: keyof Faces; size: number; ink?: string; lean?: boolean };
type Word = { t: string; s: Style; w: number; href?: string; space: boolean; br?: boolean; code?: boolean };
/** Shapes the typeface doesn't have, said another way. */
const SWAP: Record<string, string> = { "\u2192": "->", "\u2190": "<-", "\u21d2": "=>", "\u2264": "<=", "\u2265": ">=", "\u2260": "!=", "\u2713": "[x]", "\u2714": "[x]", "\u2717": "x", "\u2718": "x", "\u2022": "-", "\u2011": "-", "\u2010": "-", "\u2012": "-", "\u2212": "-", "\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u200a": " ", "\u2002": " ", "\u2003": " ", "\u2026": "...", "\u2032": "'", "\u2033": '"', "\u2019": "'", "\u2018": "'", "\u201c": '"', "\u201d": '"', "\u2014": "-", "\u2013": "-", "\u00d7": "x", "\u2122": "(TM)" };
const DROP = /[\u200b-\u200f\u2060\ufe00-\ufe0f\u{1f3fb}-\u{1f3ff}\u00ad]/u;
const n2 = (v: number) => String(Math.round(v * 100) / 100);

export async function pdf(d: Pick<Doc, "title" | "body">, faces: Faces, lang = "en"): Promise<{ file: Uint8Array<ArrayBuffer>; pages: number; /** Letters this typeface couldn't write. */ lost: number }> {
  let lost = 0;
  const used: Record<keyof Faces, Map<number, number>> = { body: new Map(), bold: new Map(), title: new Map() };
  const tidy = (t: string, f: Face) => { let out = ""; for (const c of t.normalize("NFC")) { if (DROP.test(c)) continue; const cp = c.codePointAt(0)!; if (c === "\t") out += "    "; else if (f.has(cp) || c === "\n") out += c; else if (SWAP[c]) out += SWAP[c]; else { const plain = c.normalize("NFD").replace(/\p{M}/gu, ""); if (plain && plain !== c && [...plain].every((x) => f.has(x.codePointAt(0)!))) out += plain; else if (!/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(c)) { lost += 1; out += "?"; } } } return out; };
  const wideOf = (t: string, s: Style) => { const f = faces[s.face]; let w = 0; for (const c of t) w += f.wide(f.glyph(c.codePointAt(0)!)); return (w * s.size) / 1000; };
  const split = (r: Run[], s: Style): Word[] => r.flatMap((x) => {
    const st: Style = { ...s, face: x.b && s.face === "body" ? "bold" : s.face, lean: x.i || s.lean, ...(x.href && { ink: "0.17 0.31 0.75" }) };
    return tidy(x.t, faces[st.face]).split(/(\n)/).flatMap((line): Word[] => {
      if (line === "\n") return [{ t: "", s: st, w: 0, space: false, br: true }];
      return [...line.matchAll(/(\s*)(\S+)|(\s+)$/g)].flatMap((m): Word[] => {
        if (!m[2]) return [{ t: "", s: st, w: 0, space: true }];
        const out: Word[] = [];
        let rest = m[2];
        // Something too long for any line, a web address say, is cut wherever it has to be.
        while (wideOf(rest, st) > WIDE * 0.96) { let k = rest.length; while (k > 1 && wideOf(rest.slice(0, k), st) > WIDE * 0.96) k -= Math.ceil(k / 12); out.push({ t: rest.slice(0, k), s: st, w: wideOf(rest.slice(0, k), st), href: x.href, space: !out.length && Boolean(m[1]), code: x.code }); rest = rest.slice(k); }
        out.push({ t: rest, s: st, w: wideOf(rest, st), href: x.href, space: !out.length && Boolean(m[1]), code: x.code });
        return out;
      });
    });
  });
  type Line = { words: Word[]; w: number };
  const wrap = (words: Word[], most: number): Line[] => {
    const out: Line[] = [{ words: [], w: 0 }];
    let gap = false;
    for (const w of words) {
      const l = out[out.length - 1];
      if (w.br) { out.push({ words: [], w: 0 }); gap = false; continue; }
      if (!w.t) { gap = true; continue; }
      const sp = l.words.length && (w.space || gap) ? wideOf(" ", w.s) : 0;
      gap = false;
      if (l.words.length && l.w + sp + w.w > most) out.push({ words: [{ ...w, space: false }], w: w.w }); else { l.words.push({ ...w, space: sp > 0 }); l.w += sp + w.w; }
    }
    return out;
  };
  // ---- pages ----
  type Page = { ops: string[]; links: { box: number[]; href: string }[] };
  const pages: Page[] = [];
  let page: Page;
  let y = 0;
  const fresh = () => { page = { ops: [], links: [] }; pages.push(page); y = H - TOP; };
  fresh();
  const box = (x: number, b: number, w: number, h: number, ink: string) => page.ops.push(`${ink} rg ${n2(x)} ${n2(b)} ${n2(w)} ${n2(h)} re f`);
  const put = (t: string, x: number, b: number, s: Style) => {
    const f = faces[s.face];
    let hex = "";
    for (const c of t) { const cp = c.codePointAt(0)!; const g = f.glyph(cp); used[s.face].set(g, cp); hex += g.toString(16).padStart(4, "0"); }
    if (hex) page.ops.push(`BT /${s.face} ${s.size} Tf ${s.ink ?? INK} rg 1 0 ${s.lean ? ".2" : "0"} 1 ${n2(x)} ${n2(b)} Tm <${hex}> Tj ET`);
  };
  const line = (l: Line, x: number, b: number) => { let at = x; for (const w of l.words) { if (w.space) { const g = wideOf(" ", w.s); put(" ", at, b, w.s); at += g; } if (w.code) box(at - 1.5, b - w.s.size * 0.24, w.w + 3, w.s.size * 1.16, "0.94 0.945 0.97"); put(w.t, at, b, w.s); if (w.href) { box(at, b - 1.6, w.w, 0.5, "0.17 0.31 0.75"); page.links.push({ box: [at, b - 3, at + w.w, b + w.s.size * 0.85], href: w.href }); } at += w.w; } };
  const room = (h: number) => { if (y - h < FOOT) { fresh(); return true; } return false; };
  const para = (r: Run[], s: Style, x: number, most: number, lead: number, before = 0, after = 0, side?: () => void) => {
    const L = wrap(split(r, s), most);
    if (y < H - TOP) y -= before;
    const tall = s.size * lead;
    L.forEach((l, i) => {
      // Never one line of a paragraph left by itself at the bottom.
      const need = i === 0 && L.length > 1 ? tall * 2 : tall;
      room(need);
      y -= tall;
      if (i === 0) side?.();
      line(l, x, y + s.size * (lead - 1) * 0.45);
    });
    y -= after;
  };
  const height = (r: Run[], s: Style, most: number, lead: number) => wrap(split(r, s), most).length * s.size * lead;
  const BODY: Style = { face: "body", size: 11 };
  const big: Style = { face: "title", size: 23, ink: DEEP };
  if (wrap(split([{ t: d.title }], big), WIDE).length > 3) big.size = 17;
  para([{ t: d.title }], big, LEFT, WIDE, 1.32, 0, 8);
  box(LEFT, y, 64, 3, AMBER);
  y -= 20;
  const all = bodyOf(d);
  const HEADS: Record<1 | 2 | 3, Style> = { 1: { face: "bold", size: 16.5, ink: DEEP }, 2: { face: "bold", size: 13.5, ink: DEEP }, 3: { face: "bold", size: 11.5, ink: DEEP } };
  const first = (b?: Block) => (!b ? 0 : b.k === "h" ? 40 : b.k === "table" ? 60 : b.k === "p" || b.k === "li" || b.k === "quote" ? 34 : 20);
  all.forEach((b, i) => {
    if (b.k === "h") { const s = HEADS[b.n]; room(height(b.r, s, WIDE, 1.3) + (y < H - TOP ? 16 : 0) + first(all[i + 1])); para(b.r, s, LEFT, WIDE, 1.3, b.n === 1 ? 17 : 13, 4); }
    else if (b.k === "p") para(b.r, BODY, LEFT, WIDE, 1.46, 0, 8);
    else if (b.k === "li") {
      const x = LEFT + 18 + b.depth * 18;
      para(b.r, BODY, x, WIDE - (x - LEFT), 1.42, 0, all[i + 1]?.k === "li" ? 3.5 : 9, () => {
        const mid = y + 11 * 0.42 * 0.45 + 3.6;
        if (b.tick !== undefined) { page.ops.push(`${DEEP} RG 1 w ${n2(x - 16)} ${n2(mid - 5)} 9 9 re S`); if (b.tick) page.ops.push(`${AMBER} RG 1.8 w 1 J ${n2(x - 14)} ${n2(mid - 0.6)} m ${n2(x - 12)} ${n2(mid - 3)} l ${n2(x - 8.4)} ${n2(mid + 2.4)} l S 0 J`); }
        else if (b.n !== undefined) { const t = `${b.n}.`; const s: Style = { face: "bold", size: 10.5, ink: DEEP }; put(t, x - 5 - wideOf(t, s), y + 11 * 0.42 * 0.45, s); }
        else { const r = b.depth ? 1.5 : 2.1; const [cx, cy, k] = [x - 10, mid, r * 0.5523]; page.ops.push(`${AMBER} rg ${n2(cx - r)} ${n2(cy)} m ${n2(cx - r)} ${n2(cy + k)} ${n2(cx - k)} ${n2(cy + r)} ${n2(cx)} ${n2(cy + r)} c ${n2(cx + k)} ${n2(cy + r)} ${n2(cx + r)} ${n2(cy + k)} ${n2(cx + r)} ${n2(cy)} c ${n2(cx + r)} ${n2(cy - k)} ${n2(cx + k)} ${n2(cy - r)} ${n2(cx)} ${n2(cy - r)} c ${n2(cx - k)} ${n2(cy - r)} ${n2(cx - r)} ${n2(cy - k)} ${n2(cx - r)} ${n2(cy)} c f`); }
      });
    } else if (b.k === "quote") {
      const s: Style = { face: "body", size: 11.5, lean: true, ink: DEEP };
      y -= 3;
      for (const l of wrap(split(b.r, s), WIDE - 22)) { room(17); y -= 17; box(LEFT, y - 1, 2.6, 17, AMBER); line(l, LEFT + 16, y + 3.4); }
      y -= 11;
    } else if (b.k === "code") {
      const s: Style = { face: "body", size: 9.5 };
      y -= 4;
      for (const l of b.t.split("\n").flatMap((t) => wrap(split([{ t: t.replace(/^ +/, (q) => "\u00a0".repeat(q.length)) || " " }], s), WIDE - 20))) { room(14); y -= 14; box(LEFT, y, WIDE, 14.2, "0.94 0.945 0.97"); line(l, LEFT + 10, y + 4); }
      y -= 12;
    } else if (b.k === "hr") { room(18); y -= 9; box(LEFT, y, WIDE, 0.7, "0.79 0.796 0.855"); y -= 12; }
    else if (b.k === "break") { if (page.ops.length) fresh(); }
    else {
      // Columns get as much as what's in them needs, and never less than their longest word if it can be helped.
      const cols = b.align.length;
      const size = cols > 6 ? 8 : cols > 4 ? 9 : 10;
      const st = (h: boolean): Style => ({ face: h ? "bold" : "body", size, ink: h ? DEEP : INK });
      const least = b.align.map((_, c) => Math.max(...b.rows.map((r, k) => Math.max(0, ...split(r[c], st(!k)).map((w) => w.w)))) + 14);
      const want = b.align.map((_, c) => Math.max(...b.rows.map((r, k) => Math.max(0, ...wrap(split(r[c], st(!k)), 9999).map((l) => l.w)))) + 14);
      const sum = (a: number[]) => a.reduce((x, z) => x + z, 0);
      let wide = want;
      if (sum(want) > WIDE) { const spare = WIDE - sum(least); wide = spare > 0 ? least.map((l, c) => l + (spare * (want[c] - l)) / Math.max(1, sum(want) - sum(least))) : least.map((l) => (l * WIDE) / sum(least)); } else wide = want.map((w) => (w * WIDE) / sum(want));
      const lay = (r: Run[][], h: boolean) => { const L = r.map((c, k) => wrap(split(c, st(h)), wide[k] - 12)); return { L, tall: Math.max(...L.map((l) => l.length)) * size * 1.34 + 9 }; };
      const draw = (row: ReturnType<typeof lay>, h: boolean) => {
        y -= row.tall;
        if (h) box(LEFT, y, WIDE, row.tall, "0.914 0.918 0.96");
        let x = LEFT;
        row.L.forEach((lines, k) => { lines.forEach((l, q) => line(l, b.align[k] === "r" ? x + wide[k] - 6 - l.w : b.align[k] === "c" ? x + (wide[k] - l.w) / 2 : x + 6, y + row.tall - 4.5 - (q + 1) * size * 1.34 + size * 0.36)); x += wide[k]; });
        box(LEFT, y, WIDE, h ? 1.2 : 0.5, h ? AMBER : "0.84 0.845 0.9");
      };
      y -= 3;
      const head = lay(b.rows[0], true);
      const rest = b.rows.slice(1).map((r) => lay(r, false));
      room(head.tall + (rest[0]?.tall ?? 0));
      draw(head, true);
      for (const r of rest) { if (y - r.tall < FOOT) { fresh(); draw(head, true); } draw(r, false); }
      y -= 14;
    }
  });
  if (pages.length > 1 && !page!.ops.length) pages.pop();
  // ---- the foot of each page ----
  const name = d.title.length > 70 ? `${d.title.slice(0, 68)}...` : d.title;
  pages.forEach((p, i) => { page = p; const s: Style = { face: "body", size: 8.5, ink: SOFT }; const t = `${i + 1} / ${pages.length}`; put(t, W - LEFT - wideOf(t, s), 36, s); if (i) put(tidy(name, faces.body), LEFT, 36, s); });
  // ---- writing it down ----
  const enc = new TextEncoder();
  const objs: (Uint8Array | string)[] = [];
  const add = (o: Uint8Array | string) => objs.push(o);
  const stream = async (dict: string, body: Uint8Array) => { const z = await squeeze(body, "deflate"); const h = enc.encode(`<< ${dict} /Filter /FlateDecode /Length ${z.length} >>\nstream\n`); const t = enc.encode("\nendstream"); const out = new Uint8Array(h.length + z.length + t.length); out.set(h); out.set(z, h.length); out.set(t, h.length + z.length); return out; };
  const utf = (s: string) => `<feff${[...s].map((c) => { const p = c.codePointAt(0)!; return (p > 0xffff ? [0xd800 + ((p - 0x10000) >> 10), 0xdc00 + ((p - 0x10000) & 0x3ff)] : [p]).map((u) => u.toString(16).padStart(4, "0")).join(""); }).join("")}>`;
  // 1 is the catalogue, 2 the page tree, 3 what it's called. The faces follow, five apiece, then two for every page.
  const names = (Object.keys(faces) as (keyof Faces)[]);
  const faceAt = (i: number) => 4 + i * 5;
  const pageAt = (i: number) => faceAt(names.length) + i * 2;
  add(`<< /Type /Catalog /Pages 2 0 R /Lang (${lang.replace(/[^\w-]/g, "")}) /ViewerPreferences << /DisplayDocTitle true >> >>`);
  add(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageAt(i)} 0 R`).join(" ")}] >>`);
  add(`<< /Title ${utf(d.title)} /Creator (Moon Squad) >>`);
  for (const [i, k] of names.entries()) {
    const [f, u, o] = [faces[k], used[k], faceAt(i)];
    const g = [...u.keys()].sort((a, b) => a - b);
    add(`<< /Type /Font /Subtype /Type0 /BaseFont /${f.name} /Encoding /Identity-H /DescendantFonts [${o + 1} 0 R] /ToUnicode ${o + 4} 0 R >>`);
    add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${f.name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${o + 2} 0 R /CIDToGIDMap /Identity /DW 500 /W [${g.map((x) => `${x} [${Math.round(f.wide(x))}]`).join(" ")}] >>`);
    add(`<< /Type /FontDescriptor /FontName /${f.name} /Flags 32 /FontBBox [${f.box.join(" ")}] /ItalicAngle 0 /Ascent ${Math.round(f.up)} /Descent ${Math.round(f.down)} /CapHeight ${Math.round(f.cap)} /StemV 80 /FontFile2 ${o + 3} 0 R >>`);
    add(await stream(`/Length1 ${f.file.length}`, f.file));
    const map: string[] = [];
    for (let q = 0; q < g.length; q += 90) { const part = g.slice(q, q + 90); map.push(`${part.length} beginbfchar\n${part.map((x) => `<${x.toString(16).padStart(4, "0")}> ${utf(String.fromCodePoint(u.get(x)!)).replace("feff", "")}`).join("\n")}\nendbfchar`); }
    add(await stream("", enc.encode(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /U def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${map.join("\n")}\nendcmap end end`)));
  }
  for (const [i, p] of pages.entries()) {
    const links = p.links.map((l) => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.box.map(n2).join(" ")}] /A << /S /URI /URI (${l.href.replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7e]/g, encodeURIComponent)}) >> >>`);
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << ${names.map((k, q) => `/${k} ${faceAt(q)} 0 R`).join(" ")} >> >> /Contents ${pageAt(i) + 1} 0 R${links.length ? ` /Annots [${links.join(" ")}]` : ""} >>`);
    add(await stream("", enc.encode(p.ops.join("\n"))));
  }
  const chunks: Uint8Array[] = [enc.encode("%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n")];
  let at = chunks[0].length;
  const where: number[] = [];
  objs.forEach((o, i) => { where.push(at); for (const c of [enc.encode(`${i + 1} 0 obj\n`), typeof o === "string" ? enc.encode(o) : o, enc.encode("\nendobj\n")]) { chunks.push(c); at += c.length; } });
  chunks.push(enc.encode(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${where.map((w) => `${String(w).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${at}\n%%EOF\n`));
  const file = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
  let q = 0;
  for (const c of chunks) { file.set(c, q); q += c.length; }
  return { file, pages: pages.length, lost };
}
