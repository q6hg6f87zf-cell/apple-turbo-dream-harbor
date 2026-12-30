import { useEffect } from "react";
import type { Lang } from "../lib/home/settings";

/**
 * The whole site in Spanish or French. The app is written in English; this swaps the words on the page as they appear,
 * from a hand-written list. Anything marked translate="no" is somebody's own words and is never touched.
 */
type Words = { say: Record<string, string>; fit: [RegExp, string, weak: boolean][] };
let words: Words | null = null;
let lang: Lang = "en";
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
/** Nothing if it isn't in the list. What fills a gap gets looked up as well, a couple of levels down. */
function find(k: string, deep = 0): string | undefined {
  if (Object.hasOwn(words!.say, k)) return words!.say[k];
  if (deep > 2) return undefined;
  for (const [r, to, weak] of words!.fit) {
    const m = r.exec(k);
    if (!m) continue;
    // Something with a capital in the list ("Yellow daisy") can turn up in the middle of a sentence without one.
    const low = (v: string) => { const c = v.charAt(0); if (c === c.toUpperCase()) return undefined; const t = find(c.toUpperCase() + v.slice(1), deep + 1); return t && t.charAt(0).toLowerCase() + t.slice(1); };
    const parts = m.slice(1).map((v) => (/\p{L}/u.test(v) ? find(v.trim(), deep + 1) ?? low(v.trim()) : v));
    // "{0} in {1}" would fit half the sentences there are, so with so little to go on every part has to be a word we know.
    if (weak && parts.includes(undefined)) continue;
    return to.replace(/\{(\d)\}/g, (_, i: string) => parts[Number(i)] ?? m[Number(i) + 1] ?? "");
  }
  return undefined;
}
/** One line, in whatever language they picked. */
export function tr(s: string): string {
  if (!words) return s;
  const k = flat(s);
  if (!k || !/\p{L}/u.test(k)) return s;
  const out = find(k);
  return out === undefined ? s : `${/^\s*/.exec(s)![0]}${out}${/\s*$/.exec(s)![0]}`;
}
const ATTRS = ["aria-label", "placeholder", "title", "alt"];
/** What each bit said before, so going back to English is exact. */
const was = new WeakMap<Node, string>();
const put = new WeakMap<Node, string>();
const attrs = new WeakMap<Element, Record<string, [was: string, put: string]>>();
const ours = (n: Node) => { const e = n.nodeType === 1 ? (n as Element) : n.parentElement; return Boolean(e) && !e!.closest('[translate="no"],textarea,script,style'); };
function text(n: Text) {
  if (put.get(n) === n.data) return;
  if (!ours(n)) return;
  was.set(n, n.data);
  const t = tr(n.data);
  put.set(n, t);
  if (t !== n.data) n.data = t;
}
function tags(e: Element) {
  const near = e.closest('[translate="no"]');
  if (near) return;
  for (const a of ATTRS) {
    const v = e.getAttribute(a);
    if (!v) continue;
    const had = attrs.get(e) ?? {};
    if (had[a]?.[1] === v) continue;
    const t = tr(v);
    had[a] = [v, t];
    attrs.set(e, had);
    if (t !== v) e.setAttribute(a, t);
  }
}
function walk(root: Node) {
  if (root.nodeType === 3) return text(root as Text);
  if (root.nodeType !== 1) return;
  if ((root as Element).matches('[translate="no"],script,style')) return;
  tags(root as Element);
  if (root.nodeName !== "TEXTAREA") root.childNodes.forEach(walk);
}
function undo(root: Node) {
  if (root.nodeType === 3) { const w = was.get(root); if (w !== undefined && put.get(root) === (root as Text).data) (root as Text).data = w; put.delete(root); was.delete(root); return; }
  if (root.nodeType === 1) { const had = attrs.get(root as Element); if (had) { for (const [a, [w, p]] of Object.entries(had)) if ((root as Element).getAttribute(a) === p) (root as Element).setAttribute(a, w); attrs.delete(root as Element); } }
  root.childNodes.forEach(undo);
}
let eye: MutationObserver | null = null;
export async function speak(to: Lang) {
  if (to === lang && (to === "en") === !words) return;
  lang = to;
  document.documentElement.lang = to;
  eye?.disconnect();
  eye = null;
  if (words) undo(document.body);
  words = null;
  if (to === "en") return;
  const got = to === "es" ? (await import("./words/es")).default : (await import("./words/fr")).default;
  if (lang !== to) return;
  const say: Record<string, string> = {};
  const list = got as Record<string, string>;
  const fit: [RegExp, string, boolean, number][] = [];
  for (const [en, t] of Object.entries(list)) {
    if (!/\{\d\}/.test(en)) say[en] = t;
    else {
      const letters = en.replace(/\{\d\}/g, "").replace(/[^\p{L}]/gu, "").length;
      fit.push([new RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d\}/g, "(.*?)")}$`, "u"), t, letters < 6, letters]);
    }
  }
  // The most exact one first.
  fit.sort((a, b) => b[3] - a[3]);
  words = { say, fit: fit.map(([r, t, weak]) => [r, t, weak]) };
  walk(document.body);
  eye = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") text(m.target as Text);
      else if (m.type === "attributes") tags(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  eye.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
export function useLanguage(to: Lang) {
  useEffect(() => {
    void speak(to).catch(() => undefined);
    try { localStorage.setItem("lang", to); } catch { /* The gate just asks in English next time. */ }
  }, [to]);
}
/** Before anybody's signed in: what they used last, or what their phone speaks. */
export const guess = (): Lang => {
  try { const s = localStorage.getItem("lang"); if (s === "es" || s === "fr" || s === "en") return s; } catch { /* Fall through. */ }
  const n = navigator.language.slice(0, 2);
  return n === "es" || n === "fr" ? n : "en";
};
