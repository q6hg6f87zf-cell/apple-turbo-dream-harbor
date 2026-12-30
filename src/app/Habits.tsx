import { useEffect, useRef, useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { critter } from "../lib/home/goods";
import { dearest, HABITS, HABIT_IDS, KNACK, knackOf, news, NO_TALLY, type HabitId, type Knack, type Quirk, type Tally } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import { homeDay } from "../lib/home/zone";
import type { TaleStage } from "../scene/tales.js";
import { getTally, isPractice, oops } from "./api";
import { HabitPic, Icon } from "./bits";
import { sound, speak, still as shush, wake } from "./chirps";
import { tr } from "./lang";
import { rest } from "./rest";
import { roughly } from "./rough";

const rough = roughly("tale");
type Doing = (a: Act) => Promise<Gave | null>;
/** One, two or three, for how good he is at it. */
export const Pips = ({ k }: { k: Knack }) => <i className="pips3" aria-hidden="true">{[0, 1, 2].map((i) => <u key={i} className={i <= k ? "on" : undefined} />)}</i>;

/** What he's been watching them do. It's asked for once, and only ever their own. */
function useTally() {
  const [t, set] = useState<Tally | null>(null);
  useEffect(() => { let old = false; void getTally().then((x) => !old && set(x)); return () => { old = true; }; }, []);
  return t;
}
const palOf = (bag: Bag) => dearest(bag.bond);

/** Everything he's picked up from whoever he lives with, and what he's working on. */
export function Habits({ bag, mini, act, still }: { bag: Bag; mini: Mini; act: Doing; still: boolean }) {
  const [open, setOpen] = useState<{ id: HabitId; story: boolean } | null>(null);
  const tally = useTally();
  const today = homeDay();
  const pal = palOf(bag);
  const has = bag.habits.has;
  const got = HABIT_IDS.filter((id) => has[id]).sort((a, b) => Number(Boolean(has[a]!.seen)) - Number(Boolean(has[b]!.seen)) || has[b]!.at.localeCompare(has[a]!.at));
  // The ones he's closest to, as a nudge. How close is his business.
  const left = HABIT_IDS.filter((id) => !has[id]).sort((a, b) => (tally ? tally[b] / HABITS[b].needs - tally[a] / HABITS[a].needs : 0));
  return (
    <section className="habits">
      <p className="fine">{got.length ? "Georgie picks things up from you, a bit at a time. Anybody can see what he does. Only you get told where he got it." : "Georgie picks things up from whoever he lives with. Give him a few days with you and he'll start coming out with things."}</p>
      {got.length > 0 && <ul className="quirks">{got.map((id) => { const h = has[id]!; const k = knackOf(h.at, today); return (
        <li key={id} style={{ "--h1": HABITS[id].hue[0], "--h2": HABITS[id].hue[1] } as Record<string, string>} className={!h.seen ? "fresh4" : h.off ? "resting" : undefined}>
          <button onClick={() => { wake(); setOpen({ id, story: !h.seen }); }}>
            <HabitPic q={{ id, k, ...(id === "copycat" && pal ? { pal } : {}) }} mini={mini} />
            <span><b>{HABITS[id].name}</b><small>{h.off ? "You've asked him not to" : KNACK[k]}</small></span>
            {!h.seen ? <em>New</em> : <Pips k={k} />}
          </button>
        </li>
      ); })}</ul>}
      {left.length > 0 && <>
        <h3>{got.length ? "What he's working on" : "What he's up to"}</h3>
        <ul className="hunches">{left.slice(0, 3).map((id) => <li key={id} style={{ "--h1": HABITS[id].hue[0] } as Record<string, string>}><i aria-hidden="true">?</i><span>{HABITS[id].hint}</span></li>)}</ul>
        <p className="fine">{left.length > 3 ? `There are ${left.length} he hasn't picked up yet. Never more than one in a day, and he gets better at each one the longer he's had it.` : "Never more than one in a day, and he gets better at each one the longer he's had it."}</p>
      </>}
      {open && <HabitView id={open.id} story={open.story} bag={bag} tally={tally ?? NO_TALLY} mini={mini} act={act} still={still} close={() => setOpen(null)} />}
    </section>
  );
}

/** Just the one he's come home with, straight from the Home Screen. */
export function FreshHabit({ bag, mini, act, still, close }: { bag: Bag; mini: Mini; act: Doing; still: boolean; close(): void }) {
  const [id] = useState(() => news(bag.habits));
  const tally = useTally();
  useEffect(() => { if (!id) close(); }, [id, close]);
  return id && tally ? <HabitView id={id} story bag={bag} tally={tally} mini={mini} act={act} still={still} close={close} /> : null;
}

/**
 * One habit, the whole screen of it. First where he got it, in three parts with Tyrone telling it, then him doing it for as long as
 * anybody wants to watch. With the picture held still, or a phone that can't draw it, it's a photograph and the same words.
 */
function HabitView({ id, story, bag, tally, mini, act, still, close }: { id: HabitId; story: boolean; bag: Bag; tally: Tally; mini: Mini; act: Doing; still: boolean; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const stage = useRef<TaleStage | null>(null);
  const h = HABITS[id];
  const had = bag.habits.has[id];
  const k = knackOf(had?.at ?? homeDay(), homeDay());
  const pal = palOf(bag);
  const q: Quirk = { id, k, ...(id === "copycat" && pal ? { pal } : {}) };
  const [state, setState] = useState<"" | "ready" | "flat">(() => (still || matchMedia("(prefers-reduced-motion:reduce)").matches ? "flat" : ""));
  const [far, setFar] = useState(0);
  /** Which part of the story, or 3 for just watching him. */
  const [part, setPart] = useState(story ? 0 : 3);
  const [busy, setBusy] = useState(false);
  const words = h.why(Math.max(h.needs, tally[id]), tr(critter(pal)?.name ?? "critters").toLowerCase());
  const at = useRef({ part, since: 0, timer: undefined as ReturnType<typeof setTimeout> | undefined, words });
  at.current.part = part;
  at.current.words = words;

  useEffect(() => { box.current?.showModal(); rest.on += 1; rest.hidden += 1; const s = at.current; return () => { rest.on -= 1; rest.hidden -= 1; clearTimeout(s.timer); }; }, []);
  // He's been told on. From here on everybody can see it.
  const told = useRef(Boolean(had?.seen));
  const tell = async (off?: boolean) => { if (told.current && off === undefined) return; told.current = true; setBusy(true); await act({ do: "habit", id, ...(off === undefined ? {} : { off }) }); setBusy(false); };
  const telling = useRef(tell);
  telling.current = tell;

  useEffect(() => {
    if (state === "flat") return;
    let dead = false;
    let mine: TaleStage | null = null;
    rough.start();
    void import("../scene/tales.js").then((m) => m.makeTale(canvas.current!, {
      id, look: JSON.parse(JSON.stringify(mini)) as Mini, pal: pal || undefined, easy: rough.is() || (navigator.hardwareConcurrency || 8) < 5, hear: sound, say: speak, step: (n) => !dead && setFar(n),
      done: (i) => {
        // It moves on by itself, but never before there's been time to read it.
        const s = at.current;
        if (dead || i !== s.part || i > 2) return;
        const need = 1500 + s.words[i].length * 52 - (Date.now() - s.since);
        clearTimeout(s.timer);
        s.timer = setTimeout(() => !dead && setPart((p) => (p === i ? i + 1 : p)), Math.max(700, need));
      },
    })).then((t) => {
      if (!t) return;
      if (dead) return t.dispose();
      mine = stage.current = t;
      if (isPractice()) (window as unknown as { tale: TaleStage }).tale = t;
      rough.done();
      setState("ready");
    }).catch((e: unknown) => { oops("tale", e); if (!dead) setState("flat"); });
    return () => { dead = true; shush(); rough.done(); mine?.dispose(); stage.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // He's stood wherever the words aren't, whatever size they've turned out.
  useEffect(() => {
    const el = foot.current;
    if (state !== "ready" || !el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(el).paddingTop) || 0;
      const beside = r.width < innerWidth * 0.8;
      stage.current?.leave(beside ? 1 - r.left / innerWidth : 0, beside ? 0 : (r.height - pad) / innerHeight);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    addEventListener("resize", fit);
    return () => { watch.disconnect(); removeEventListener("resize", fit); };
  }, [part, state]);
  useEffect(() => {
    const s = at.current;
    clearTimeout(s.timer);
    s.since = Date.now();
    if (part === 3) void telling.current();
    if (state !== "ready") return;
    if (part < 3) stage.current?.play(part); else stage.current?.show(k);
  }, [part, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const off = Boolean(had?.off);
  const next = () => { wake(); if (part < 3) { shush(); sound("page"); setPart(part + 1); } };
  return (
    <dialog ref={box} className={`taleover${state === "ready" ? " lit" : ""}`} aria-label={h.name} style={{ "--h1": h.hue[0], "--h2": h.hue[1] } as Record<string, string>} onClose={(e: { target: unknown; currentTarget: unknown }) => { if (e.target === e.currentTarget) { void tell(); close(); } }}>
      {state !== "flat" ? <canvas ref={canvas} role="img" aria-label={part < 3 ? words[part] : h.does} onClick={next} /> : <div className="taleflat" onClick={next}><HabitPic q={part < 3 ? { ...q, k: 0 } : q} mini={mini} px={800} /></div>}
      {state === "" && <p className="talewait" role="status"><i style={{ "--far": Math.max(0.06, far) } as Record<string, number>} />Setting the scene.</p>}
      <button className="pourshut" aria-label="Close" onClick={() => box.current?.close()}><Icon d="M5 5l14 14M19 5L5 19" /></button>
      {part < 3 && <div className="talebars" role="group" aria-label="Parts of the story">{[0, 1, 2].map((i) => <button key={i} aria-label={`Part ${i + 1}`} aria-pressed={i === part} className={i < part ? "told5" : undefined} onClick={() => setPart(i)}><i /></button>)}</div>}
      <div className="talefoot" ref={foot} key={part}>
        {part < 3 ? <>
          <div className="telling"><img src="/icons/tyrone.webp" alt="Tyrone" /><p aria-live="polite">{words[part]}</p></div>
          <button className="b pri" onClick={next}>{part < 2 ? "Go on" : "So that's where he got it"}</button>
        </> : <>
          <div className="talename"><h2>{h.name}</h2><p>{h.does}</p></div>
          <p className="taleknack"><Pips k={k} /><span>{off ? "He's having a rest from it. You asked him to." : k === 2 ? "He's got really good at this." : k === 1 ? "He's getting the hang of it. There's more to come." : "He's still learning. He'll get better at it."}</span></p>
          <div className="row2"><button className="b sec" onClick={() => setPart(0)}>Where he got it</button><button className="b sec" disabled={busy} onClick={() => { void tell(!off); sound(off ? "ding" : "thud"); speak(off ? "yes" : "shy"); }}>{off ? "Let him do it again" : "Ask him not to"}</button></div>
          <p className="fine">Your friends can see him do it. They never see where he got it.</p>
        </>}
      </div>
    </dialog>
  );
}
