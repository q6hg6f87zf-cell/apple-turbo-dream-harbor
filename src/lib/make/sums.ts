import { cellOf } from "./excel";

/**
 * Works out the sums in a sheet he wrote. A phone's own preview shows whatever answer is stored in the file and doesn't
 * do any adding up, so the answers go in with the formulas, and the card in the chat shows them too.
 */
type V = number | string | boolean;
const FAIL = Symbol("can't");
const num = (v: V): number => { if (typeof v === "number") return v; if (typeof v === "boolean") return v ? 1 : 0; if (!v.trim()) return 0; const n = Number(v); if (Number.isNaN(n)) throw FAIL; return n; };
const COLUMN = (s: string) => [...s.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const FUNCS: Record<string, (a: V[][]) => V> = {
  SUM: (a) => a.flat().filter((x): x is number => typeof x === "number").reduce((n, x) => n + x, 0),
  AVERAGE: (a) => { const l = a.flat().filter((x): x is number => typeof x === "number"); if (!l.length) throw FAIL; return l.reduce((n, x) => n + x, 0) / l.length; },
  MIN: (a) => Math.min(...a.flat().filter((x): x is number => typeof x === "number")),
  MAX: (a) => Math.max(...a.flat().filter((x): x is number => typeof x === "number")),
  COUNT: (a) => a.flat().filter((x) => typeof x === "number").length,
  COUNTA: (a) => a.flat().filter((x) => x !== "").length,
  ROUND: (a) => { const k = 10 ** num(a[1]?.[0] ?? 0); return Math.round((num(a[0][0]) + Number.EPSILON) * k) / k; },
  ABS: (a) => Math.abs(num(a[0][0])),
  IF: (a) => (a[0][0] ? a[1]?.[0] ?? true : a[2]?.[0] ?? false),
};
/** Every cell's answer, in the same shape as the rows. Null where it couldn't be worked out, and Excel can do that one itself. */
export function work(rows: string[][]): (V | null)[][] {
  const done = new Map<string, V | typeof FAIL>();
  const at = (r: number, c: number): V => {
    const k = `${r},${c}`;
    const had = done.get(k);
    if (had === FAIL) throw FAIL;
    if (had !== undefined) return had;
    done.set(k, FAIL); // Going round in a circle ends here.
    const x = cellOf(rows[r]?.[c] ?? "");
    const v: V = x.f !== undefined ? solve(x.f) : x.v ?? x.t ?? "";
    done.set(k, v);
    return v;
  };
  const solve = (src: string): V => {
    const t = src.match(/"(?:[^"]|"")*"|\$?[A-Za-z]{1,3}\$?\d{1,5}(?::\$?[A-Za-z]{1,3}\$?\d{1,5})?(?![A-Za-z(])|[A-Za-z]+|\d*\.?\d+|<=|>=|<>|[-+*/^&(),=<>%]/g) ?? [];
    if (t.join("").length !== src.replace(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/g, "").length) throw FAIL;
    let i = 0;
    const cell = (s: string): [number, number] => { const m = /^\$?([A-Za-z]+)\$?(\d+)$/.exec(s)!; return [Number(m[2]) - 1, COLUMN(m[1])]; };
    const area = (s: string): V[] => { const [a, b] = s.split(":").map(cell); const out: V[] = []; if ((b[0] - a[0] + 1) * (b[1] - a[1] + 1) > 20_000) throw FAIL; for (let r = a[0]; r <= b[0]; r += 1) for (let c = a[1]; c <= b[1]; c += 1) out.push(at(r, c)); return out; };
    const atom = (): V => {
      const x = t[i++];
      if (x === undefined) throw FAIL;
      if (x === "-") return -num(atom()); // Tighter than ^, the way a spreadsheet has it.
      if (x === "+") return num(atom());
      if (x === "(") { const v = compare(); if (t[i++] !== ")") throw FAIL; return v; }
      if (x[0] === '"') return x.slice(1, -1).replace(/""/g, '"');
      if (/^\d*\.?\d+$/.test(x)) return Number(x);
      if (/^\$?[A-Za-z]{1,3}\$?\d+$/.test(x)) return at(...cell(x));
      if (/^(TRUE|FALSE)$/i.test(x)) return /true/i.test(x);
      const f = FUNCS[x.toUpperCase()];
      if (!f || t[i++] !== "(") throw FAIL;
      const args: V[][] = [];
      if (t[i] !== ")") do { if (t[i]?.includes(":")) args.push(area(t[i++])); else args.push([compare()]); } while (t[i] === "," && (i += 1));
      if (t[i++] !== ")") throw FAIL;
      return f(args);
    };
    const percent = (): V => { let v = atom(); while (t[i] === "%") { i += 1; v = num(v) / 100; } return v; };
    const power = (): V => { let v = percent(); while (t[i] === "^") { i += 1; v = num(v) ** num(percent()); } return v; };
    const times = (): V => { let v = power(); while (t[i] === "*" || t[i] === "/") { const o = t[i++]; const b = num(power()); if (o === "/" && !b) throw FAIL; v = o === "*" ? num(v) * b : num(v) / b; } return v; };
    const plus = (): V => { let v = times(); while (t[i] === "+" || t[i] === "-") { const o = t[i++]; const b = num(times()); v = o === "+" ? num(v) + b : num(v) - b; } return v; };
    const join = (): V => { let v = plus(); while (t[i] === "&") { i += 1; v = `${v}${plus()}`; } return v; };
    const compare = (): V => { const a = join(); const o = t[i]; if (!o || !/^(=|<>|<=|>=|<|>)$/.test(o)) return a; i += 1; const b = join(); return o === "=" ? a === b : o === "<>" ? a !== b : o === "<" ? a < b : o === ">" ? a > b : o === "<=" ? a <= b : a >= b; };
    const v = compare();
    if (i < t.length || (typeof v === "number" && !Number.isFinite(v))) throw FAIL;
    return typeof v === "number" ? Math.round(v * 1e10) / 1e10 : v;
  };
  return rows.map((r, y) => r.map((_, x) => { try { return at(y, x); } catch { return null; } }));
}
/** How a sum should look: like the first number it's made from. */
export function lookOf(rows: string[][], r: number, c: number, deep = 0): number {
  const x = cellOf(rows[r]?.[c] ?? "");
  if (x.f === undefined) return x.v === undefined ? 0 : x.style;
  if (deep > 6 || /^\s*COUNT/i.test(x.f)) return 0;
  for (const m of x.f.replace(/"[^"]*"/g, "").matchAll(/\$?([A-Za-z]{1,3})\$?(\d{1,5})(?![A-Za-z(\d])/g)) { const s = lookOf(rows, Number(m[2]) - 1, COLUMN(m[1]), deep + 1); if (s) return s; }
  return 0;
}
/** The rows as somebody should read them: every sum shown as its answer, looking like the numbers it was made from. */
export function answered(rows: string[][]): string[][] {
  const v = work(rows);
  return rows.map((r, y) => r.map((s, x) => {
    if (cellOf(s).f === undefined || !y) return s;
    const a = v[y][x];
    if (a === null) return s;
    if (typeof a !== "number") return String(a);
    const like = lookOf(rows, y, x);
    if (like === 2) return `${a < 0 ? "-" : ""}$${Math.abs(a).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (like === 3) return `${Math.round(a * 10000) / 100}%`;
    return a.toLocaleString("en-US", { maximumFractionDigits: 2, useGrouping: like === 4 });
  }));
}
