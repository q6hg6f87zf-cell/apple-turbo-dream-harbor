import { bodyOf, type Doc, type Run } from "./page";
import { xml, zip } from "./zip";

/** A real Word file: proper headings, lists, tables and page numbers, so it opens clean in Word, Pages and Google Docs. */
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
export const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export function word(d: Pick<Doc, "title" | "body">): Uint8Array<ArrayBuffer> {
  const links: string[] = [];
  const bit = (r: Run) => {
    const pr = `${r.href ? '<w:rStyle w:val="Hyperlink"/>' : ""}${r.code ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>' : ""}${r.b ? "<w:b/>" : ""}${r.i ? "<w:i/>" : ""}`;
    const body = r.t.split("\n").map((t, i) => `${i ? "<w:br/>" : ""}${t.split("\t").map((u, k) => `${k ? "<w:tab/>" : ""}<w:t xml:space="preserve">${xml(u)}</w:t>`).join("")}`).join("");
    const run = `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}${body}</w:r>`;
    if (!r.href) return run;
    links.push(r.href);
    return `<w:hyperlink r:id="l${links.length}">${run}</w:hyperlink>`;
  };
  const p = (r: Run[], pr = "") => `<w:p>${pr ? `<w:pPr>${pr}</w:pPr>` : ""}${r.map(bit).join("")}</w:p>`;
  const out: string[] = [p([{ t: d.title }], '<w:pStyle w:val="Title"/>')];
  let list = 0; // Each numbered list starts over, so each gets a number of its own.
  let inList = false;
  for (const b of bodyOf(d)) {
    if (b.k !== "li" || b.n === undefined) { if (b.k !== "li") inList = false; } else if (!inList || (b.n === 1 && b.depth === 0)) { list += 1; inList = true; }
    if (b.k === "h") out.push(p(b.r, `<w:pStyle w:val="Heading${b.n}"/>`));
    else if (b.k === "p") out.push(p(b.r));
    else if (b.k === "quote") out.push(p(b.r, '<w:pStyle w:val="Quote"/>'));
    else if (b.k === "code") out.push(p([{ t: b.t, code: true }], '<w:shd w:val="clear" w:color="auto" w:fill="F1F2F7"/>'));
    else if (b.k === "hr") out.push(p([], '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="C9CBDA"/></w:pBdr>'));
    else if (b.k === "break") out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    else if (b.k === "li") out.push(b.tick !== undefined ? p([{ t: `${b.tick ? "☑" : "☐"} ` }, ...b.r], `<w:ind w:left="${360 + b.depth * 360}" w:hanging="360"/>`) : p(b.r, `<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="${b.depth}"/><w:numId w:val="${b.n === undefined ? 1 : 1 + Math.max(1, list)}"/></w:numPr>`));
    else {
      // As wide as what's in them needs, within reason.
      const need = b.align.map((_, c) => Math.min(44, Math.max(8, ...b.rows.map((r) => Math.max(...r[c].map((x) => x.t).join("").split("\n").map((l) => l.length))))));
      const wide = need.map((x) => Math.floor((9360 * x) / need.reduce((s, y) => s + y, 0)));
      out.push(`<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${wide.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${b.rows.map((r, i) => `<w:tr>${i ? "" : "<w:trPr><w:tblHeader/></w:trPr>"}${r.map((c, k) => `<w:tc><w:tcPr><w:tcW w:w="${wide[k]}" w:type="dxa"/>${i ? "" : '<w:shd w:val="clear" w:color="auto" w:fill="E9EAF5"/>'}</w:tcPr>${p(i ? c : c.map((x) => ({ ...x, b: true })), `<w:spacing w:after="0"/><w:jc w:val="${{ l: "left", c: "center", r: "right" }[b.align[k]]}"/>`)}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>`, "<w:p/>");
    }
  }
  const style = (id: string, name: string, size: number, ppr = "", rpr = "", based = "Normal") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="${based}"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}<w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/></w:rPr></w:style>`;
  const head = (n: number, before: number, after: number) => `<w:keepNext/><w:keepLines/><w:spacing w:before="${before}" w:after="${after}"/><w:outlineLvl w:val="${n - 1}"/>`;
  const styles = `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:color w:val="1D1B2E"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/></w:style><w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="2B4FC0"/><w:u w:val="single"/></w:rPr></w:style>${style("Title", "Title", 26, '<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="E8A02C"/></w:pBdr><w:spacing w:after="260" w:line="240" w:lineRule="auto"/>', '<w:b/><w:color w:val="14123A"/>')}${style("Heading1", "heading 1", 17, head(1, 340, 110), '<w:b/><w:color w:val="14123A"/>')}${style("Heading2", "heading 2", 14, head(2, 260, 90), '<w:b/><w:color w:val="2A2766"/>')}${style("Heading3", "heading 3", 12, head(3, 200, 70), '<w:b/><w:color w:val="2A2766"/>')}${style("Quote", "Quote", 11, '<w:pBdr><w:left w:val="single" w:sz="18" w:space="10" w:color="E8A02C"/></w:pBdr><w:ind w:left="300"/>', "<w:i/>")}${style("ListParagraph", "List Paragraph", 11, '<w:spacing w:after="70"/>')}<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style><w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="C9CBDA"/>`).join("")}</w:tblBorders></w:tblPr></w:style></w:styles>`;
  const level = (i: number, num: boolean) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${num ? ["decimal", "lowerLetter", "lowerRoman", "decimal"][i] : "bullet"}"/><w:lvlText w:val="${num ? `%${i + 1}.` : ["•", "–", "•", "–"][i]}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`;
  const four = [0, 1, 2, 3];
  const numbering = `${HEAD}<w:numbering ${W}><w:abstractNum w:abstractNumId="0">${four.map((i) => level(i, false)).join("")}</w:abstractNum><w:abstractNum w:abstractNumId="1">${four.map((i) => level(i, true)).join("")}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${Array.from({ length: Math.max(1, list) }, (_, i) => `<w:num w:numId="${i + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join("")}</w:numbering>`;
  const field = (f: string) => `<w:r><w:rPr><w:color w:val="7A7C92"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:color w:val="7A7C92"/><w:sz w:val="17"/></w:rPr><w:instrText xml:space="preserve"> ${f} </w:instrText></w:r><w:r><w:rPr><w:color w:val="7A7C92"/><w:sz w:val="17"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:color w:val="7A7C92"/><w:sz w:val="17"/></w:rPr><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const small = (t: string) => `<w:r><w:rPr><w:color w:val="7A7C92"/><w:sz w:val="17"/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
  const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  return zip([
    ["[Content_Types].xml", `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${WORD}.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ["_rels/.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/><Relationship Id="r2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ["docProps/core.xml", `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(d.title)}</dc:title></cp:coreProperties>`],
    ["word/document.xml", `${HEAD}<w:document ${W}><w:body>${out.join("")}<w:sectPr><w:footerReference w:type="default" r:id="f1"/><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1300" w:right="1440" w:bottom="1200" w:left="1440" w:header="700" w:footer="600" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ["word/styles.xml", styles],
    ["word/numbering.xml", numbering],
    ["word/footer1.xml", `${HEAD}<w:ftr ${W}><w:p><w:pPr><w:spacing w:after="0"/><w:jc w:val="right"/></w:pPr>${field("PAGE")}${small(" / ")}${field("NUMPAGES")}</w:p></w:ftr>`],
    ["word/_rels/document.xml.rels", `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="s1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="n1" Type="${R}/numbering" Target="numbering.xml"/><Relationship Id="f1" Type="${R}/footer" Target="footer1.xml"/>${links.map((l, i) => `<Relationship Id="l${i + 1}" Type="${R}/hyperlink" Target="${xml(l)}" TargetMode="External"/>`).join("")}</Relationships>`],
  ]);
}
