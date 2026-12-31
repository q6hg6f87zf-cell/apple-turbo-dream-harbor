import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Nod, Someone } from "../lib/home/fire";
import { inOrder, markAt, MARKS, mayUse, readSix, SIX, START_SIX, type Mark, type Marked, type Sort, type Tally } from "../lib/home/marks";
import { useChat } from "./chats";
import { Face, Icon, plate } from "./bits";
import { tr } from "./lang";
import { RoleTag } from "./Looks";
import { buzz } from "./sound";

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
        const [n, mine] = marks[k];
        return (
          <button type="button" key={k} data-k={k} aria-pressed={mine} aria-label={`${tr(markAt(k)!.name)}, ${n}`}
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
export function Drawer({ title, close, className = "", children }: { title: string; close(): void; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { box.current?.showModal(); box.current?.focus(); }, []);
  return <dialog ref={box} tabIndex={-1} className={`cfdrawer ${className}`} aria-label={title} onClose={close} onClick={(e) => e.target === e.currentTarget && box.current?.close()}><header><h2>{title}</h2><button type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button></header>{children}</dialog>;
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
export function MarkSheet({ six, met, owner, on, pick, onSix, close }: { six: Mark[]; met: Record<string, number>; owner: boolean; /** What they've already got on it. */ on: Mark[]; pick(k: Mark): void; onSix(six: Mark[]): void; close(): void }) {
  const [q, setQ] = useState("");
  const [mine, setMine] = useState(() => (readSix(six).length ? six : START_SIX));
  /** Which of the six is being filled. -1 when they aren't changing them. */
  const [swap, setSwap] = useState(-1);
  const recent = useMemo(lately, []);
  const all = useMemo(() => MARKS.filter((m) => m.sort !== "critters" || mayUse(m.k, met, owner)), [met, owner]);
  const want = flat(q.trim());
  const hits = want ? all.filter((m) => flat(m.name).includes(want) || flat(tr(m.name)).includes(want) || m.e === q.trim()) : null;
  const tap = (k: Mark) => {
    if (swap < 0) return pick(k);
    const next = [...mine];
    const had = next.indexOf(k);
    if (had >= 0) next[had] = next[swap];
    next[swap] = k;
    setMine(next);
    setSwap((swap + 1) % SIX);
    buzz(10);
    onSix(next);
  };
  const grid = (l: Marked[]) => <div className="cfgrid">{l.map((m) => <button type="button" key={m.k} aria-label={m.name} title={m.name} aria-pressed={on.includes(m.k)} onClick={() => tap(m.k)}><MarkPic k={m.k} /></button>)}</div>;
  return (
    <Drawer title="Reactions" close={close} className="cfpick">
      <div className="cfsix" data-swap={swap >= 0}>
        <div>{mine.slice(0, SIX).map((k, i) => <button type="button" key={i} aria-label={markAt(k)!.name} aria-pressed={swap === i} onClick={() => (swap === -1 ? pick(k) : setSwap(i))}><MarkPic k={k} /></button>)}</div>
        <button type="button" className="link" onClick={() => setSwap(swap === -1 ? 0 : -1)}>{swap === -1 ? "Change my six" : "Done"}</button>
        {swap !== -1 && <p role="status">Tap what you'd like in the lit spot.</p>}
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
