import { blocks, said, type Doc } from "./page";
import { lookOf, work } from "./sums";
import { xml, zip } from "./zip";

/** A real spreadsheet. Numbers are numbers, sums add up, the top row stays put, and money looks like money. */
export const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export type Grid = { name: string; rows: string[][] };
/** Every table he wrote, each on a sheet named by the heading over it. */
export function grids(d: Pick<Doc, "title" | "body">): Grid[] {
  const out: Grid[] = [];
  let head = "";
  const loose: string[][] = [];
  for (const b of blocks(d.body)) {
    if (b.k === "h") head = said(b.r);
    else if (b.k === "table") { out.push({ name: head || `Sheet ${out.length + 1}`, rows: b.rows.map((r) => r.map(said)) }); head = ""; } else if ("r" in b) loose.push([said(b.r)]);
  }
  if (!out.length) out.push({ name: d.title, rows: loose.length ? loose : [[d.title]] });
  const used = new Set<string>();
  return out.map((g) => { let n = g.name.replace(/[\\/?*[\]:']/g, " ").replace(/\s+/g, " ").trim().slice(0, 28) || "Sheet"; while (used.has(n.toLowerCase())) n = `${n.slice(0, 26)} ${used.size + 1}`; used.add(n.toLowerCase()); return { ...g, name: n }; });
}
const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
/** Sums and the like. Nothing that reaches outside the sheet. */
const FORMULA = /^=(?!.*(WEBSERVICE|HYPERLINK|IMPORT|FILTERXML|CALL|REGISTER|EXEC|DDE|\[|!.*!|\|))[\w\s+\-*/^&(),.:$<>="%']{2,240}$/i;
/** What a cell really is: a number and how to show it, a sum, or words. */
export function cellOf(s: string): { v?: number; f?: string; t?: string; style: number } {
  const t = s.trim();
  if (FORMULA.test(t)) return { f: t.slice(1), style: 0 };
  const m = /^(-)?\s*(?:(US|CA|C)?([$€£]))?\s*(-)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(%)?$/.exec(t);
  // A zero in front means it's a code or a phone number, not an amount.
  if (m && !(/^0\d/.test(m[5]) && !m[6]) && m[5].replace(/,/g, "").length < 16) {
    const n = Number(m[5].replace(/,/g, "") + (m[6] ?? "")) * (m[1] || m[4] ? -1 : 1);
    return { v: m[7] ? n / 100 : n, style: m[3] ? 2 : m[7] ? 3 : m[5].includes(",") ? 4 : 0 };
  }
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (day) { const at = Date.UTC(+day[1], +day[2] - 1, +day[3]); if (Number.isFinite(at)) return { v: Math.round(at / 86_400_000) + 25_569, style: 5 }; }
  return { t: s, style: 0 };
}
export function excel(d: Pick<Doc, "title" | "body">): Uint8Array<ArrayBuffer> {
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const N = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const g = grids(d);
  const sheet = (x: Grid) => {
    const wide = x.rows[0]?.map((_, c) => Math.min(60, Math.max(9, ...x.rows.map((r) => Math.max(...(r[c] ?? "").split("\n").map((l) => (l.startsWith("=") ? 10 : l.length))) + 3)))) ?? [];
    const sums = work(x.rows);
    const answer = (v: ReturnType<typeof work>[number][number]) => (v === null ? "" : `<v>${xml(typeof v === "boolean" ? String(Number(v)) : String(v))}</v>`);
    const kind = (v: ReturnType<typeof work>[number][number]) => (typeof v === "string" ? ' t="str"' : typeof v === "boolean" ? ' t="b"' : "");
    const rows = x.rows.map((r, i) => `<row r="${i + 1}">${r.map((s, c) => { const at = `${colName(c)}${i + 1}`; if (!s) return ""; if (!i && x.rows.length > 1) return `<c r="${at}" t="inlineStr" s="1"><is><t xml:space="preserve">${xml(s)}</t></is></c>`; const v = cellOf(s); return v.f !== undefined ? `<c r="${at}" s="${lookOf(x.rows, i, c)}"${kind(sums[i][c])}><f>${xml(v.f)}</f>${answer(sums[i][c])}</c>` : v.v !== undefined ? `<c r="${at}" s="${v.style}"><v>${v.v}</v></c>` : `<c r="${at}" t="inlineStr" s="6"><is><t xml:space="preserve">${xml(v.t!)}</t></is></c>`; }).join("")}</row>`).join("");
    return `${HEAD}<worksheet xmlns="${N}"><sheetViews><sheetView workbookViewId="0">${x.rows.length > 1 ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ""}</sheetView></sheetViews><cols>${wide.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData></worksheet>`;
  };
  return zip([
    ["[Content_Types].xml", `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${EXCEL}.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${g.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${HEAD}<workbook xmlns="${N}" xmlns:r="${R}"><sheets>${g.map((x, i) => `<sheet name="${xml(x.name)}" sheetId="${i + 1}" r:id="s${i + 1}"/>`).join("")}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${g.map((_, i) => `<Relationship Id="s${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="st" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${HEAD}<styleSheet xmlns="${N}"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00;[Red]\\-&quot;$&quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF14123A"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9EAF5"/></patternFill></fill></fills><borders count="2"><border/><border><bottom style="medium"><color rgb="FFE8A02C"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/><xf numFmtId="3" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...g.map((x, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheet(x)]),
  ]);
}
/** The first table on its own, for anything that only wants the numbers. */
export function csv(d: Pick<Doc, "title" | "body">): string {
  const cell = (s: string) => { const t = /^[=+@\t]|^-(?!\d)/.test(s) ? `'${s}` : s; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  return `\ufeff${grids(d)[0].rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
