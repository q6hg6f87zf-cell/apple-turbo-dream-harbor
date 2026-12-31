import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Nod, Someone } from "../lib/home/fire";
import { freshBig, inOrder, markAt, MARKS, mayUse, readSix, SIX, START_SIX, type Mark, type Marked, type Sort, type Tally } from "../lib/home/marks";
import { useChat } from "./chats";
import { Face, Icon, plate } from "./bits";
import { tr } from "./lang";
import { RoleTag } from "./Looks";
import { buzz, note } from "./sound";

/** Reactions: how one looks, the ones on a message, choosing one, and seeing who put what. */
export const MarkPic = ({ k }: { k: Mark }) => { const m = markAt(k); return !m ? null : m.pic ? <img className={`cfmk ${m.sort}`} src={m.pic} alt="" draggable={false} /> : <span className="cfmk" translate="no" aria-hidden="true">{m.e}</span>; };
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A few of them flying up off whatever's been touched. `big` is for a double tap: one, right over the words. */
export function burst(k: Mark, at: Element | null, n = 6, big = false) {
  const m = markAt(k);
  if (!m || !at || calm()) return;
  const r = at.getBoundingClientRect();
  if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
  const one = (size: number) => {
    const el = m.pic ? Object.assign(document.createElement("img"), { src: m.pic, alt: "" }) : Object.assign(document.createElement("span"), { textContent: m.e });
    el.className = "cffly";
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("translate", "no");
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.84}px`, left: `${r.left + r.width / 2 - size / 2}px`, top: `${r.top + r.height / 2 - size / 2}px` });
    document.body.append(el);
    return el;
  };
  if (big) {
    const el = one(92);
    el.animate([{ transform: "scale(.2) rotate(-14deg)", opacity: 0 }, { transform: "scale(1.18) rotate(5deg)", opacity: 1, offset: 0.28 }, { transform: "scale(1) rotate(0)", opacity: 1, offset: 0.55 }, { transform: "translateY(26px) scale(.24)", opacity: 0 }], { duration: 760, easing: "cubic-bezier(.3,.8,.3,1)" }).onfinish = () => el.remove();
    return;
  }
  for (let i = 0; i < n; i += 1) {
    const el = one(18 + Math.random() * 14);
    const side = (i / Math.max(1, n - 1) - 0.5) * 2;
    const [x, y, turn] = [side * (30 + Math.random() * 34), -(64 + Math.random() * 78), side * 40 * Math.random()];
    el.animate([{ transform: "translate(0,0) scale(.4)", opacity: 0 }, { transform: `translate(${x * 0.42}px,${y * 0.5}px) scale(1.12) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.26 }, { transform: `translate(${x}px,${y}px) scale(.7) rotate(${turn}deg)`, opacity: 0 }], { duration: 820 + Math.random() * 520, delay: i * 26, easing: "cubic-bezier(.16,.7,.34,1)", fill: "backwards" }).onfinish = () => el.remove();
  }
}

// ---- big ones ----
/** How long one's held before it's a big one. */
const CHARGE = 430;
/** Ones that drift up, and ones that come down. Everything else goes off like a firework. */
const RISE = new Set(["heart", "hearteyes", "green", "blue", "purple", "gold", "music", "hug", "moon", "sleepy", "asleep", "g:love", "g:moon", "g:sleepy"]);
const FALL = new Set(["snow", "maple", "rose", "tada", "partying", "gift", "cake", "coffee", "popcorn", "pizza", "cry", "sob", "broken", "sun", "rainbow", "g:party", "g:cry"]);
const some = (from: number, to: number) => from + Math.random() * (to - from);
/** One, over the whole screen, for everybody in the chat. With motion turned down it only comes and goes. */
export function boom(k: Mark, from: Element | null, quiet = false) {
  const m = markAt(k);
  if (!m) return;
  document.querySelector(".cfboom")?.remove();
  const all = Object.assign(document.createElement("div"), { className: "cfboom" });
  all.setAttribute("aria-hidden", "true");
  all.setAttribute("translate", "no");
  const [w, h] = [innerWidth, innerHeight];
  const pane = document.querySelector(".ltpane:not(.ltout)")?.getBoundingClientRect();
  const [x, y] = pane ? [pane.left + pane.width / 2, pane.top + pane.height * 0.44] : [w / 2, h * 0.44];
  const put = (size: number, className: string) => {
    const el = m.pic ? Object.assign(document.createElement("img"), { src: m.pic, alt: "" }) : Object.assign(document.createElement("span"), { textContent: m.e });
    el.className = className;
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.84}px`, left: `${x - size / 2}px`, top: `${y - size / 2}px` });
    all.append(el);
    return el;
  };
  const size = Math.min(w * 0.5, h * 0.34, 280);
  document.body.append(all);
  const gone = (a: Animation) => { a.onfinish = () => all.remove(); };
  if (quiet || calm()) return gone(put(size, "cfhero").animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1500 }));
  const ring = (delay: number, wide: number) => { const r = Object.assign(document.createElement("i"), { className: "cfwave" }); Object.assign(r.style, { left: `${x}px`, top: `${y}px` }); all.append(r); r.animate([{ transform: "translate(-50%,-50%) scale(.12)", opacity: 0.9 }, { transform: `translate(-50%,-50%) scale(${wide})`, opacity: 0 }], { duration: 900, delay, easing: "cubic-bezier(.12,.7,.3,1)", fill: "both" }); };
  const light = Object.assign(document.createElement("i"), { className: "cflight" });
  Object.assign(light.style, { left: `${x}px`, top: `${y}px` });
  all.append(light);
  light.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.5)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)", offset: 0.24 }, { opacity: 0.85, offset: 0.55 }, { opacity: 0, transform: "translate(-50%,-50%) scale(1.25)" }], { duration: 2300, easing: "ease-out", fill: "both" });
  const way = RISE.has(k) ? "up" : FALL.has(k) ? "down" : "out";
  for (let i = 0; i < 34; i += 1) {
    const s = way === "out" ? some(24, 58) : some(26, 64);
    const el = put(s, "cfbit");
    const turn = some(-70, 70);
    if (way === "out") {
      const a = (i / 34) * Math.PI * 2 + some(-0.1, 0.1), far = some(0.34, 0.95) * Math.max(w, h) * 0.62;
      const [dx, dy] = [Math.cos(a) * far, Math.sin(a) * far];
      el.animate([{ transform: "translate(0,0) scale(.2)", opacity: 0 }, { transform: `translate(${dx * 0.62}px,${dy * 0.62 - 40}px) scale(1.1) rotate(${turn}deg)`, opacity: 1, offset: 0.34 }, { transform: `translate(${dx}px,${dy + h * 0.2}px) scale(.75) rotate(${turn * 2}deg)`, opacity: 0 }], { duration: some(1100, 1700), delay: 360 + some(0, 90), easing: "cubic-bezier(.14,.68,.4,1)", fill: "both" });
    } else {
      const at = some(-0.04, 1.04) * w - x, sway = some(-60, 60), up = way === "up";
      const [a, b] = up ? [h - y + 80, -y - 90] : [-y - 90, h - y + 80];
      el.animate([{ transform: `translate(${at}px,${a}px) rotate(0) scale(.7)` }, { transform: `translate(${at + sway}px,${(a + b) / 2}px) rotate(${turn / 2}deg) scale(1)` }, { transform: `translate(${at - sway * 0.4}px,${b}px) rotate(${turn}deg) scale(.9)` }], { duration: some(1500, 2300), delay: some(0, 620), easing: "cubic-bezier(.35,.2,.55,.85)", fill: "both" });
    }
  }
  const r = from?.getBoundingClientRect();
  const [fx, fy] = r?.width ? [r.left + r.width / 2 - x, r.top + r.height / 2 - y] : [0, h - y];
  ring(330, 1.5); ring(1560, 2.4);
  gone(put(size, "cfhero").animate([
    { transform: `translate(${fx}px,${fy}px) scale(.1) rotate(-24deg)`, opacity: 0.4, easing: "cubic-bezier(.2,.8,.3,1)" },
    { transform: "translate(0,-14px) scale(1.16) rotate(8deg)", opacity: 1, offset: 0.17, easing: "ease-in-out" },
    { transform: "translate(0,0) scale(.96) rotate(-5deg)", opacity: 1, offset: 0.26, easing: "ease-in-out" },
    { transform: "translate(0,0) scale(1.04) rotate(4deg)", opacity: 1, offset: 0.36, easing: "ease-in-out" },
    { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1, offset: 0.62, easing: "ease-in" },
    { transform: "translate(0,-10px) scale(1.5) rotate(0)", opacity: 0, offset: 0.76 },
    { transform: "translate(0,-10px) scale(1.5) rotate(0)", opacity: 0 }], { duration: 2500, fill: "both" }));
}
/** When they send one themselves, it can be heard as well. */
export const hurrah = () => { buzz([14, 40, 22]); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => note(f, 0.5, 0.045), i * 70)); };
/** Big ones somebody else has sent since this chat was last looked at. Only the newest goes off, and only once, on this phone. */
export function useBooms(key: string, all: { id: number; gone?: boolean; marks: Tally }[] | null, still: boolean) {
  const there = useRef(true);
  useEffect(() => { there.current = true; return () => { there.current = false; }; }, []);
  useEffect(() => {
    if (!all?.length) return;
    let was: Record<string, number> = {};
    try { was = JSON.parse(localStorage.getItem("booms") ?? "{}") as Record<string, number>; } catch { /* None yet. */ }
    const b = freshBig(all, was[key] || Date.now() - 864e5);
    if (!b) return;
    try { localStorage.setItem("booms", JSON.stringify(Object.fromEntries([[key, b.at], ...Object.entries(was).filter(([k]) => k !== key)].slice(0, 60)))); } catch { return; }
    setTimeout(() => { if (there.current && !document.hidden) { buzz(16); boom(b.k, document.querySelector(`[data-say="${b.id}"] [data-k="${b.k}"]`), still); } }, 420);
  }, [all, key, still]);
}
const spent = (el: Element) => el.classList.remove("cfcharge", "cffull");
/** It swells while a finger's on it, and once it's full, letting go sends a big one. */
export function charge(el: Element): () => void {
  el.classList.add("cfcharge");
  const t = setTimeout(() => { el.classList.add("cffull"); buzz(22); }, CHARGE);
  return () => { clearTimeout(t); spent(el); };
}
/** One to choose. A tap sends it, and holding it down (or Shift and a click) sends a big one. */
export function MarkKey({ k, pick, ...rest }: { k: Mark; pick(k: Mark, big: boolean): void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  const stop = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stop.current?.(), []);
  const full = useRef(false);
  const off = () => stop.current?.();
  return (
    <button type="button" aria-label={markAt(k)!.name} title={markAt(k)!.name} {...rest} className={`cfkey ${rest.className ?? ""}`}
      onPointerDown={(e: { button: number; currentTarget: Element }) => { full.current = false; if (!e.button) { off(); stop.current = charge(e.currentTarget); } }}
      // A finger coming off has already left the button by the time it counts as a tap.
      onPointerUp={(e: { currentTarget: Element }) => { full.current = e.currentTarget.classList.contains("cffull"); }} onPointerLeave={off} onPointerCancel={off} onContextMenu={(e: { preventDefault(): void }) => e.preventDefault()}
      onClick={(e: { currentTarget: Element; shiftKey: boolean }) => { const big = e.shiftKey || full.current || e.currentTarget.classList.contains("cffull"); full.current = false; off(); spent(e.currentTarget); pick(k, big); }}><MarkPic k={k} /></button>
  );
}
/** Said till they've sent one. */
export const newToBig = () => { try { return !localStorage.getItem("big-known"); } catch { return false; } };
export const knowsBig = () => { try { localStorage.setItem("big-known", "1"); } catch { /* It'll be said again. */ } };
export const PLENTY = "That's plenty of big ones for now, partner. It went on as a normal one.";
/** Wren, Wren and Tuck, or Wren and 4 others. The words are one piece so they can be turned into another language. */
export const whoAll = (names: string[], n: number) => (n <= 1 ? names[0] ?? "" : n === 2 && names[1] ? `${names[0]} ${tr("and")} ${names[1]}` : tr(`${names[0]} and ${n - 1} others`));

/** What's on a message. Tapping one joins in or takes yours back. The faces open the whole list. */
export function Chips({ marks, fans, folk, onMark, onWho }: { marks: Tally; fans?: string[]; folk: Record<string, Someone>; onMark(k: Mark): void; onWho(k?: Mark): void }) {
  const list = inOrder(marks);
  const held = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const long = useRef(false);
  if (!list.length) return null;
  const faces = (fans ?? []).filter((u) => u === "tyrone" || folk[u]);
  return (
    <div className="cfchips">
      {list.map((k) => {
        const [n, mine, , big] = marks[k];
        return (
          <button type="button" key={k} data-k={k} className={big ? "cfgrand" : undefined} aria-pressed={mine} aria-label={`${tr(markAt(k)!.name)}, ${n}`}
            onPointerDown={() => { long.current = false; clearTimeout(held.current); held.current = setTimeout(() => { long.current = true; buzz(12); onWho(k); }, 420); }}
            onPointerUp={() => clearTimeout(held.current)} onPointerLeave={() => clearTimeout(held.current)} onPointerCancel={() => clearTimeout(held.current)}
            onClick={() => { if (!long.current) onMark(k); }}>
            <MarkPic k={k} /><b key={n} translate="no">{n}</b>
          </button>
        );
      })}
      <button type="button" className="cffans" aria-label="See who reacted" onClick={() => onWho()}>{faces.length ? faces.map((u) => <Face key={u} u={u} face={folk[u]?.face} mini={folk[u]?.mini} />) : <Icon d="M9 11a3.200 3.200 0 1 0 0-6.400A3.200 3.200 0 0 0 9 11zM3 19c.4-3.400 2.800-5.200 6-5.200s5.600 1.800 6 5.200M16 4.900a3 3 0 0 1 0 5.800M18 14.200c1.700.7 2.700 2.300 3 4.800" />}</button>
    </div>
  );
}
/** The bottom of the screen, with a list or a grid in it. */
export function Drawer({ title, close, className = "", see, children }: { title: string; close(): void; className?: string; /** What's behind it matters, so it isn't dimmed and it keeps moving. */ see?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { box.current?.showModal(); box.current?.focus(); }, []);
  return <dialog ref={box} tabIndex={-1} data-see={see || undefined} className={`cfdrawer ${className}`} aria-label={title} onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}><header><h2>{title}</h2><button type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>{children}</dialog>;
}
/** Everybody who put something on it, and what. */
export function WhoSheet({ id, start, close, go, onTake }: { id: number; start?: Mark; close(): void; go(p: string): void; onTake(k: Mark): void }) {
  const { fans } = useChat();
  const [all, setAll] = useState<Nod[] | null>(null);
  const [lost, setLost] = useState(false);
  const [tab, setTab] = useState<Mark | "">(start ?? "");
  useEffect(() => { let old = false; void fans(id).then((f) => { if (old) return; setLost(!f); setAll(f ?? []); }); return () => { old = true; }; }, [id, fans]);
  const kinds = useMemo(() => { const m = new Map<Mark, number>(); for (const f of [...(all ?? [])].reverse()) m.set(f.mark, (m.get(f.mark) ?? 0) + 1); return [...m]; }, [all]);
  const now = kinds.some(([k]) => k === tab) ? tab : "";
  // With everything showing, somebody who put on three is one person, not three rows.
  const rows = useMemo(() => { const m = new Map<string, { f: Nod; ks: Mark[] }>(); for (const f of all ?? []) if (!now || f.mark === now) { const r = m.get(f.u); if (r) r.ks.push(f.mark); else m.set(f.u, { f, ks: [f.mark] }); } return [...m.values()]; }, [all, now]);
  const people = new Set((all ?? []).map((f) => f.u)).size;
  return (
    <Drawer title={all ? (people === 1 ? "1 person reacted" : `${people} people reacted`) : "Who reacted"} close={close} className="cfwho">
      {kinds.length > 1 && <div className="cftabs" role="tablist"><button type="button" role="tab" aria-selected={!now} onClick={() => setTab("")}>All</button>{kinds.map(([k, n]) => <button type="button" role="tab" key={k} aria-selected={now === k} aria-label={`${tr(markAt(k)!.name)}, ${n}`} onClick={() => setTab(k)}><MarkPic k={k} /><span translate="no">{n}</span></button>)}</div>}
      <ul>
        {rows.map(({ f, ks }) => (
          <li key={f.u}>
            <button type="button" className="cfperson" onClick={() => { close(); go(`@${f.u}`); }}>
              <span className="cfface"><Face u={f.u} face={f.face} mini={f.mini} /></span>
              <span className="cfname"><b translate="no" className={f.ink ? plate(f.ink, f.mini) : "k-mint"}>{f.name}</b>{f.owner ? <em className="role founder">Founder</em> : f.role ? <RoleTag n={f.role.n} c={f.role.c} /> : f.u === "tyrone" ? <em className="role steward">Steward</em> : null}</span>
              <span className="cfputs">{ks.slice(0, 6).map((k) => <MarkPic key={k} k={k} />)}</span>
            </button>
            {f.me && <button type="button" className="cftake" onClick={() => { const k = now || ks[0]; onTake(k); setAll((l) => l!.filter((x) => !(x.me && x.mark === k))); }}>Take back</button>}
          </li>
        ))}
        {all && !all.length && <li className="soft">{lost ? "Couldn't fetch that just now. Try again in a minute." : "Nobody's reacted to this one yet."}</li>}
        {!all && [0, 1, 2].map((i) => <li key={i} className="cfsoon" aria-hidden="true"><i /><b /></li>)}
      </ul>
    </Drawer>
  );
}
const SECTIONS: [Sort, string][] = [["georgie", "Georgie and Tyrone"], ["critters", "Your critters"], ["faces", "Feelings"], ["hands", "Hands"], ["things", "Everything else"]];
const flat = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
/** The last few they used, on this phone. */
const lately = () => { try { return (JSON.parse(localStorage.getItem("marks-lately") ?? "[]") as Mark[]).filter((k) => markAt(k)).slice(0, 8); } catch { return []; } };
export const used = (k: Mark) => { try { localStorage.setItem("marks-lately", JSON.stringify([k, ...lately().filter((x) => x !== k)].slice(0, 8))); } catch { /* Not remembered. */ } };
/** All of them, with a search, and the way to pick the six that come up first. */
export function MarkSheet({ six, met, owner, on, pick, onSix, close }: { six: Mark[]; met: Record<string, number>; owner: boolean; /** What they've already got on it. */ on: Mark[]; pick(k: Mark, big: boolean): void; onSix(six: Mark[]): void; close(): void }) {
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(() => (readSix(six).length ? six : START_SIX));
  /** Which of the six is being filled. -1 when they aren't changing them. */
  const [swap, setSwap] = useState(-1);
  const recent = useMemo(lately, []);
  const all = useMemo(() => MARKS.filter((m) => m.sort !== "critters" || mayUse(m.k, met, owner)), [met, owner]);
  const want = flat(q.trim());
  const hits = want ? all.filter((m) => flat(m.name).includes(want) || flat(tr(m.name)).includes(want) || m.e === q.trim()) : null;
  const tap = (k: Mark, big = false) => {
    if (swap < 0) return pick(k, big);
    const next = [...mine];
    const had = next.indexOf(k);
    if (had >= 0) next[had] = next[swap];
    next[swap] = k;
    setMine(next);
    setSwap((swap + 1) % SIX);
    buzz(10);
    onSix(next);
  };
  const grid = (l: Marked[]) => <div className="cfgrid">{l.map((m) => <MarkKey key={m.k} k={m.k} aria-pressed={on.includes(m.k)} pick={tap} />)}</div>;
  return (
    <Drawer title="Reactions" close={close} className="cfpick">
      <div className="cfsix" data-swap={swap >= 0}>
        <div>{mine.slice(0, SIX).map((k, i) => <MarkKey key={i} k={k} aria-pressed={swap === i} pick={(_, big) => (swap === -1 ? pick(k, big) : setSwap(i))} />)}</div>
        <button type="button" className="link" onClick={() => setSwap(swap === -1 ? 0 : -1)}>{swap === -1 ? "Change my six" : "Done"}</button>
        {swap !== -1 ? <p role="status">Tap what you'd like in the lit spot.</p> : <p>Hold one down to send it big.</p>}
      </div>
      <input type="search" value={q} aria-label="Search the reactions" placeholder="Search" onChange={(e: { target: { value: string } }) => setQ(e.target.value)} />
      <div className="cfall">
        {hits ? (hits.length ? grid(hits) : <p className="soft">Nothing by that name. Try a feeling, like happy or tired.</p>) : (
          <>
            {recent.length > 2 && <section><h3>Lately</h3>{grid(recent.map((k) => markAt(k)!).filter((m) => all.includes(m)))}</section>}
            {SECTIONS.map(([s, title]) => { const l = all.filter((m) => m.sort === s); return <section key={s}><h3>{title}</h3>{l.length ? grid(l) : <p className="soft">Hatch one in Moon Club, and you can react with it.</p>}</section>; })}
          </>
        )}
      </div>
    </Drawer>
  );
}
