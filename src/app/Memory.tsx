import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Home } from "../lib/home/shape";
import { amend, amendAll, leavesOf, linesOf, sameLine, SIDES, TABS, type Edit, type Leaf, type Line, type Side, type Tab } from "../lib/home/book";
import { fromDoor, PARTS } from "../lib/home/docs";
import { doc, getMemory, type Page1 } from "./api";
import { ago, Icon } from "./bits";
import { Bring } from "./Bring";
import type { Engine } from "./engine";
import { tr } from "./lang";
import { BookMore, DoorSlip, FindLine, GLASS, LineSlip, reads, SIDE, TAB } from "./MemorySlips";
import { Page } from "./Win";

/**
 * memory.md as a little book. One page fits the screen and nothing scrolls: the two sides at the top say who may hear it, the
 * four headings at the bottom say what it's about, and you swipe, tap the arrows or tap a heading to turn. Tap a line to
 * change it. Everything saves by itself, a line at a time.
 */
const about = (id: (typeof PARTS)[number]["id"]) => PARTS.find((p) => p.id === id)!;
const partOf = (l: { side: Side; tab: Tab }) => about(l.tab !== "notes" ? l.tab : l.side === "open" ? "fire" : "us");
const HINT: Record<Side, Record<Tab, string>> = {
  open: { basics: "Left-handed, and proud of it", likes: "Loves saskatoon jam", lore: "Won the great snowball war of 2026", notes: "Has a cat called Toast" },
  quiet: { basics: "Left-handed, and proud of it", likes: "Loves saskatoon jam", lore: "Planning a surprise for the squad", notes: "Job interview on March 4" },
};
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** The day they joined isn't theirs to change, so it's only there to read. */
const fixed = (l: Line) => l.tab === "basics" && l.text.startsWith("Joined the squad on ");

function Row({ line, fresh, still, away, pick }: { line: Line; fresh?: boolean; /** Only there to read. */ still?: boolean; /** On a page that isn't showing. */ away?: boolean; pick?(l: Line): void }) {
  const door = line.tab === "basics" && fromDoor(line.text);
  return (
    <li className={fresh ? "bk-new" : undefined}>
      <button disabled={still || fixed(line)} tabIndex={away ? -1 : undefined} onClick={() => pick?.(line)}>
        <span translate="no">{reads(line)}</span>
        {!still && !fixed(line) && <Icon d={door ? "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-4 4-6 7.500-6s6.700 2 7.500 6" : "M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3"} />}
      </button>
    </li>
  );
}
type Follow = { side: Side; tab: Tab; /** The line to turn to, or just the heading. */ text?: string; id: number };
type Spot = { side: Side; tab: Tab; n: number };

/** The pages themselves. How many there are depends on the phone, the size of its text and how long the lines are. */
function Book({ lines, still, follow, pick, write, find, more }: { lines: Line[]; still: boolean; follow: Follow | null; pick(l: Line): void; write(side: Side, tab: Tab): void; find(): void; more(): void }) {
  const strip = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLUListElement>(null);
  const [size, setSize] = useState<{ room: number; tall: Map<string, number> }>({ room: 300, tall: new Map() });
  const [spot, setSpot] = useState<Spot>({ side: "open", tab: "basics", n: 1 });
  /** Turning by itself until then, so what it passes on the way isn't where you are. */
  const aim = useRef(0);
  const followed = useRef(0);

  const measure = useCallback(() => {
    const [s, r] = [strip.current, ruler.current];
    const lists = s && [...s.querySelectorAll<HTMLElement>(".bk-lines")];
    if (!r || !lists?.length || !lists[0].clientWidth) return;
    r.style.width = `${lists[0].clientWidth}px`;
    const room = Math.min(...lists.map((e) => e.clientHeight));
    // Heights come back rounded, and half a dot a line is enough to cut the last one's feet off.
    const tall = new Map(lines.map((l, i) => [l.text, (r.children[i] as HTMLElement).offsetHeight + 0.5]));
    setSize((was) => (was.room === room && was.tall.size === tall.size && [...tall].every(([k, v]) => was.tall.get(k) === v) ? was : { room, tall }));
  }, [lines]);
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    const look = new ResizeObserver(measure);
    if (strip.current) look.observe(strip.current);
    if (ruler.current) look.observe(ruler.current);
    let on = true;
    void document.fonts?.ready.then(() => on && measure());
    return () => { on = false; look.disconnect(); };
  }, [measure]);

  const pages = useMemo(() => leavesOf(lines, (l) => size.tall.get(l.text) ?? 46, size.room), [lines, size]);
  const at = Math.max(0, pages.findIndex((p) => p.side === spot.side && p.tab === spot.tab && p.n === Math.min(spot.n, p.of)));
  const place = (i: number, slide: boolean) => {
    const s = strip.current;
    const [first, to] = [s?.children[0] as HTMLElement | undefined, s?.children[i] as HTMLElement | undefined];
    if (s && first && to) s.scrollTo({ left: to.offsetLeft - first.offsetLeft, behavior: slide && !calm() ? "smooth" : "instant" as ScrollBehavior });
  };
  /** Next door slides. Further than that, the page is just there, and settles into place. */
  const turn = (i: number) => {
    const p: Leaf | undefined = pages[i];
    if (!p) return;
    const near = Math.abs(i - at) === 1;
    aim.current = Date.now() + (near ? 650 : 60);
    place(i, near);
    setSpot({ side: p.side, tab: p.tab, n: p.n });
    if (!near && i !== at && !calm()) strip.current?.children[i]?.animate([{ opacity: 0.2, translate: `${i > at ? 26 : -26}px 0` }, { opacity: 1, translate: "0 0" }], { duration: 260, easing: "cubic-bezier(.2,.8,.2,1)" });
  };
  const open = (side: Side, tab: Tab) => turn(pages.findIndex((p) => p.side === side && p.tab === tab));
  // Pages come and go as lines are written and the phone turns. Whatever you were reading stays in front of you.
  useLayoutEffect(() => {
    if (follow && followed.current !== follow.id) {
      const i = pages.findIndex((p) => p.side === follow.side && p.tab === follow.tab && (follow.text === undefined || p.lines.some((l) => l.text === follow.text)));
      if (i >= 0) { followed.current = follow.id; if (i !== at) return turn(i); }
    }
    place(at, Date.now() < aim.current);
  }, [pages, follow]); // eslint-disable-line react-hooks/exhaustive-deps
  const watch = () => {
    const s = strip.current;
    if (!s || Date.now() < aim.current || s.children.length < 2) return;
    const step = (s.children[1] as HTMLElement).offsetLeft - (s.children[0] as HTMLElement).offsetLeft;
    const p = pages[Math.max(0, Math.min(pages.length - 1, Math.round(s.scrollLeft / step)))];
    if (p && p !== pages[at]) setSpot({ side: p.side, tab: p.tab, n: p.n });
  };
  const arrows = (e: { key: string; preventDefault(): void }) => { const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (by) { e.preventDefault(); turn(at + by); } };
  return (
    <div className="bk" onKeyDown={arrows}>
      <div className="bk-sides">
        {SIDES.map((s) => <button key={s} className={`bk-${s}`} aria-pressed={spot.side === s} onClick={() => spot.side !== s && open(s, spot.tab)}><span><Icon d={SIDE[s].icon} /><b>{SIDE[s].name}</b></span><small translate="no">{lines.filter((l) => l.side === s).length}</small></button>)}
        <button className="bk-tool" aria-label="Find a line" onClick={find}><Icon d={GLASS} /></button>
        <button className="bk-tool" aria-label="More about your memory" onClick={more}><Icon d="M5 12h.01M12 12h.01M19 12h.01" /></button>
      </div>
      <div className="bk-strip" ref={strip} onScroll={watch} onPointerDown={() => { aim.current = 0; }}>
        {pages.map((p, i) => (
          <section key={`${p.side}-${p.tab}-${p.n}`} className={`leaf ${p.side}`} aria-hidden={i !== at || undefined}>
            <header><h3>{partOf(p).name}</h3>{p.of > 1 && <small>{`${p.n} of ${p.of}`}</small>}<p>{SIDE[p.side].who}</p></header>
            <ul className="bk-lines">
              {p.lines.map((l, k) => <Row key={`${k}${l.text}`} line={l} still={still} away={i !== at} pick={pick} fresh={follow?.text !== undefined && sameLine(l, follow as Line)} />)}
              {!p.lines.length && <li className="bk-none"><p>{partOf(p).about}</p>{!still && <p><i>{HINT[p.side][p.tab]}</i></p>}</li>}
            </ul>
            {!still && <button className="bk-write" tabIndex={i !== at ? -1 : undefined} onClick={() => write(p.side, p.tab)}><span>Write a line</span><svg viewBox="0 0 150 22" aria-hidden="true"><path d="M2 11l20-8v16z" fill="#f2d3a2" /><path d="M2 11l7-2.800v5.600z" fill="#3a3a42" /><path d="M22 3h92v5.400H22z" fill="#ffcf5a" /><path d="M22 8.400h92v5.300H22z" fill="#f2a82e" /><path d="M22 13.700h92V19H22z" fill="#c97d18" /><path d="M114 3h12v16h-12z" fill="#b9c0cc" /><path d="M117 3v16M120.500 3v16" stroke="#7d8594" strokeWidth="1.200" /><path d="M126 3h12a8 8 0 0 1 0 16h-12z" fill="#f08a92" /></svg></button>}
          </section>
        ))}
      </div>
      <nav className="bk-tabs" aria-label="Headings">
        <button className="bk-turn" aria-label="The page before" disabled={!at} onClick={() => turn(at - 1)}><Icon d="M15 5l-7 7 7 7" /></button>
        {TABS.map((t) => {
          const mine = pages.filter((p) => p.side === spot.side && p.tab === t);
          return <button key={t} aria-current={spot.tab === t ? "page" : undefined} className={mine[0].lines.length ? undefined : "bk-bare"} onClick={() => open(spot.side, t)}><span>{TAB[t]}</span><i aria-hidden="true">{mine.slice(0, 5).map((p) => <u key={p.n} className={spot.tab === t && Math.min(pages[at].n, 5) === p.n ? "bk-here" : undefined} />)}</i></button>;
        })}
        <button className="bk-turn" aria-label="The next page" disabled={at === pages.length - 1} onClick={() => turn(at + 1)}><Icon d="M9 5l7 7-7 7" /></button>
      </nav>
      <div className="bk-gauge" aria-hidden="true"><ul className="bk-lines" ref={ruler}>{lines.map((l, i) => <Row key={i} line={l} still={still} away />)}</ul></div>
    </div>
  );
}
type Note = { said: string; back?: Edit[]; id: number };
export function Memory({ home, refresh, say, go }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"]; go(to: string): void }) {
  /** The page as the site last had it, and what's been done to it since that hasn't got there yet. */
  const [kept, setKept] = useState<string | null>(null);
  const [edits, setEdits] = useState<Edit[]>([]);
  const waiting = useRef<Edit[]>([]);
  const busy = useRef(false);
  const [state, setState] = useState<"" | "stuck" | "lost">("");
  /** An earlier version, laid out to read. */
  const [old, setOld] = useState<Page1 | null>(null);
  const [slip, setSlip] = useState<{ was?: Line; side: Side; tab: Tab } | null>(null);
  const [over, setOver] = useState<"" | "bring" | "find" | "more">("");
  const [note, setNote] = useState<Note | null>(null);
  const [follow, setFollow] = useState<Follow | null>(null);
  const count = useRef(0);

  const load = useCallback(async () => {
    const r = await getMemory();
    if (!r) return setState("lost");
    setKept(r.memory);
    setState("");
  }, []);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 7000);
    return () => clearTimeout(t);
  }, [note]);
  const send = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    while (waiting.current.length) {
      const some = waiting.current.slice(0, 60);
      const r = await doc({ edits: some });
      if (!r.ok && r.error !== "full") { setState("stuck"); break; }
      waiting.current = r.ok ? waiting.current.slice(some.length) : [];
      if (r.ok) setKept(String(r.memory)); else { setNote({ said: "Your book's full. Rub something out first.", id: ++count.current }); await load(); }
      setEdits(waiting.current);
      setState("");
    }
    busy.current = false;
  }, [load]);

  const page = useMemo(() => (old ? old.body : amendAll(kept ?? "", edits)), [old, kept, edits]);
  const lines = useMemo(() => linesOf(page), [page]);
  if (kept === null) return <Page className="memory"><p className="soft" role="status">{state === "lost" ? "Couldn't reach your notes. Try again in a moment." : "Finding your page."}</p></Page>;

  const put = (todo: Edit[], undoing = false) => {
    const back: Edit[] = [];
    let now: Line | null = null;
    let next = page;
    for (const e of todo) { const r = amend(next, e); next = r.md; now = r.now ?? now; if (r.back) back.unshift(r.back); }
    const [first] = todo;
    const moved = Boolean(first.was && now && (first.was.side !== now.side || first.was.tab !== now.tab));
    const said = undoing ? "Put back." : !now ? "Rubbed out." : !first.was ? "Written down." : !moved ? "Changed." : first.was.side !== now.side ? (now.side === "open" ? "Moved to Campfire." : "Moved to Just us.") : `Moved to ${TAB[now.tab]}.`;
    waiting.current = [...waiting.current, ...todo];
    setEdits(waiting.current);
    setNote({ said, back: undoing || !back.length ? undefined : back, id: ++count.current });
    // A line that's sent to another page goes on its own, so tidying up several in a row doesn't keep losing your place.
    if (now && (undoing || !moved)) setFollow({ ...now, id: ++count.current });
    void send();
  };
  const word = old ? (
    <div className="bk-note bk-old" role="status"><span>{`The page from ${ago(old.at)}`}</span><button onClick={() => setOld(null)}>Never mind</button><button className="bk-yes" onClick={async () => { const r = await doc({ memory: old.body }); if (!r.ok) return setState("stuck"); await load(); setOld(null); say("Written down, partner.", "nod"); }}>Keep this one</button></div>
  ) : state === "stuck" ? (
    <div className="bk-note" role="alert"><span>That didn't save. Nothing's lost.</span><button className="bk-yes" onClick={() => void send()}>Try again</button></div>
  ) : note ? (
    <div className="bk-note" role="status" key={note.id}><span>{note.said}</span>{note.back && <button className="bk-yes" onClick={() => put(note.back!, true)}>Undo</button>}</div>
  ) : null;
  return (
    <Page className="memory">
      <button className="fetchme big3" onClick={() => setOver("bring")}><Icon d="M12 4v11M7.500 10.500L12 15l4.500-4.500M4 19h16" /><span><b>Bring your memory from another AI</b><small>ChatGPT, Gemini, Claude and more</small></span></button>
      {old && word}
      <Book lines={lines} still={Boolean(old)} follow={follow} pick={(l) => setSlip({ was: l, side: l.side, tab: l.tab })} write={(side, tab) => setSlip({ side, tab })} find={() => setOver("find")} more={() => setOver("more")} />
      {!old && word}
      {slip && (slip.was && slip.tab === "basics" && fromDoor(slip.was.text) ? <DoorSlip line={slip.was} go={go} close={() => setSlip(null)} /> : <LineSlip {...slip} page={page} keep={put} close={() => setSlip(null)} />)}
      {over === "find" && <FindLine lines={lines} turn={(l) => setFollow({ ...l, id: ++count.current })} close={() => setOver("")} />}
      {over === "more" && <BookMore home={home} page={page} refresh={refresh} say={say} look={setOld} gone={async () => { setOld(null); await load(); }} close={() => setOver("")} />}
      {over === "bring" && <Bring page={amendAll(kept, edits)} close={() => setOver("")} keep={async (memory) => { const had = lines; const r = await doc({ memory }); if (!r.ok) return false; await load(); setOld(null); const first = linesOf(memory).find((l) => !had.some((x) => sameLine(x, l))); if (first) setFollow({ side: first.side, tab: first.tab, text: first.text, id: ++count.current }); say("Well now. Feels like I've known you for years, partner.", "cheer"); return true; }} />}
    </Page>
  );
}
