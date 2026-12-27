import { useCallback, useEffect, useRef, useState } from "react";
import type { Thread, Turn } from "../lib/home/shape";
import type { Move } from "../scene/world.js";
import { ask, forgetThread, getThread, getThreads, isPractice } from "./api";
import { ago, Icon } from "./bits";
import { STARTERS, TRICKS } from "./content";
import type { Engine } from "./engine";
import { MOON, pick } from "./voice";

type Line = Turn & { /** A trick or a hello: said out loud, not part of the conversation. */ aside?: boolean };
/** What was on screen when you left the tab, so coming back doesn't lose your place. */
const desk: { lines: Line[]; id: string | null } = { lines: [], id: null };

type Ear = { start(): void; stop(): void; lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const earMaker = () => (typeof window === "undefined" ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition)) as (new () => Ear) | undefined;

/** Talking to Tyrone. The whole screen is his: he's right there above the words, and he moves while he talks. */
export function Chat({ name, act, mumble, go }: { name: string; act: Engine["say"]; mumble(seconds: number): void; go(p: string): void }) {
  const [lines, setLines] = useState<Line[]>(desk.lines);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [awake, setAwake] = useState(true);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [shelf, setShelf] = useState<"" | "past" | "tricks">("");
  const [sure, setSure] = useState("");
  const [hearing, setHearing] = useState(false);
  const [copied, setCopied] = useState(-1);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const stop = useRef<AbortController | null>(null);
  const ear = useRef<Ear | null>(null);
  const stuck = useRef(true);
  const done = useRef(0);
  const real = lines.some((l) => !l.aside);

  const past = useCallback(async () => {
    const r = await getThreads();
    if (!r) return;
    setThreads(r.threads);
    setAwake(r.awake);
  }, []);
  useEffect(() => void past(), [past]);
  useEffect(() => { desk.lines = lines; }, [lines]);
  useEffect(() => () => { stop.current?.abort(); ear.current?.stop(); }, []);
  // When the keyboard comes up, sit right on top of it.
  useEffect(() => {
    const v = window.visualViewport;
    const root = document.documentElement;
    const fit = () => {
      const kb = v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0;
      const on = document.activeElement === box.current && kb > 90;
      root.classList.toggle("typing", on);
      root.style.setProperty("--kb", `${on ? kb : 0}px`);
      const el = list.current;
      if (el && stuck.current) el.scrollTop = el.scrollHeight;
    };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    const b = box.current;
    b?.addEventListener("focus", fit);
    b?.addEventListener("blur", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); b?.removeEventListener("focus", fit); b?.removeEventListener("blur", fit); root.classList.remove("typing"); };
  }, []);
  // Stay with the newest words, unless they've scrolled up to read something.
  useEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [lines, busy]);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    b.style.height = "auto";
    b.style.height = `${Math.min(b.scrollHeight, 148)}px`;
  }, [text]);

  const send = async (said: string) => {
    const mine = said.trim();
    if (!mine || busy) return;
    ear.current?.stop();
    stuck.current = true;
    setText("");
    setShelf("");
    setBusy(true);
    setLines((l) => [...l, { who: "me", text: mine }]);
    act("", "nod");
    const ctrl = new AbortController();
    stop.current = ctrl;
    let got = "";
    const put = (t: string) => setLines((l) => (l[l.length - 1]?.who === "tyrone" && !l[l.length - 1].aside && got ? [...l.slice(0, -1), { who: "tyrone", text: t }] : [...l, { who: "tyrone", text: t }]));
    const r = await ask(mine, desk.id, (t) => {
      const next = got + t;
      put(next);
      got = next;
      mumble(0.5);
    }, ctrl.signal);
    stop.current = null;
    const line = { "enough for today": MOON.enough, asleep: MOON.asleep, practice: MOON.practice }[r.error ?? ""] ?? (r.error ? MOON.asleep : null);
    if (line && !got) {
      const t = pick(r.error!, line);
      setLines((l) => [...l, { who: "tyrone", text: t, aside: true }]);
      mumble(2);
    } else if (r.error) setLines((l) => [...l, { who: "tyrone", text: "Lost my train of thought there, partner. Ask me again.", aside: true }]);
    setBusy(false);
    done.current = Date.now();
    desk.id = r.id;
    void past();
  };
  const fresh = () => {
    stop.current?.abort();
    desk.id = null;
    setLines([]);
    setShelf("");
    act("", "wave");
    box.current?.focus();
  };
  const open = async (id: string) => {
    stop.current?.abort();
    setShelf("");
    const t = await getThread(id);
    if (!t) return;
    desk.id = id;
    stuck.current = true;
    setLines(t);
  };
  const forget = async (id: string) => {
    if (sure !== id) return setSure(id);
    setSure("");
    if (!(await forgetThread(id)).ok) return;
    if (id === "all" || id === desk.id) { desk.id = null; setLines([]); }
    void past();
  };
  const trick = (t: (typeof TRICKS)[number]) => {
    const l = pick(t.name, t.say);
    act("", t.move as Move);
    mumble(1.6);
    stuck.current = true;
    setLines((x) => [...x.filter((y, i) => !y.aside || i < x.length - 2), { who: "tyrone", text: l, aside: true }]);
  };
  const dictate = () => {
    if (hearing) return ear.current?.stop();
    if (Date.now() - done.current < 700) return; // Meant for the stop button that was here a moment ago.
    const Maker = earMaker();
    if (!Maker) return;
    const e = new Maker();
    ear.current = e;
    const before = text ? `${text.trimEnd()} ` : "";
    e.lang = navigator.language || "en-CA";
    e.interimResults = true;
    e.continuous = true;
    e.onresult = (r) => setText(before + Array.from(r.results).map((x) => x[0].transcript).join(""));
    e.onend = () => setHearing(false);
    e.onerror = () => setHearing(false);
    try {
      e.start();
      setHearing(true);
    } catch {
      setHearing(false);
    }
  };
  return (
    <section id="chat" aria-label="Talk to Tyrone" className={real ? "on" : undefined}>
      <header>
        <button aria-label="Past conversations" aria-expanded={shelf === "past"} onClick={() => setShelf(shelf === "past" ? "" : "past")}><Icon d="M4 7h16M4 12h10M4 17h13" /></button>
        <h2 tabIndex={-1} id="ct">Tyrone</h2>
        <button aria-label="New conversation" disabled={!lines.length} onClick={fresh}><Icon d="M12 5v14M5 12h14" /></button>
      </header>
      <div className="said" ref={list} role="log" aria-live="polite" aria-busy={busy} tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        <i className="room" />
        {!real && (
          <div className="hello">
            <h3>{hour()}, {name}.</h3>
            <p>{awake || isPractice() ? "What's on your mind?" : "My thinking's switched off till Brent plugs it in, but I've still got my tricks."}</p>
            <div className="chips">{STARTERS.map((s) => <button key={s} onClick={() => void send(s)}>{s}</button>)}</div>
          </div>
        )}
        {lines.map((l, i) => (
          <div key={i} className={`${l.who}${l.aside ? " aside" : ""}`}>
            {l.who === "me" ? <p>{l.text}</p> : <Words text={l.text} />}
            {l.who === "tyrone" && !l.aside && !(busy && i === lines.length - 1) && <button className="copy" aria-label="Copy what he said" onClick={() => void navigator.clipboard?.writeText(l.text).then(() => { setCopied(i); setTimeout(() => setCopied(-1), 1600); })}>{copied === i ? "Copied" : <Icon d="M9 9h10v10H9zM5 15V5h10" />}</button>}
          </div>
        ))}
        {busy && lines[lines.length - 1]?.who === "me" && <div className="tyrone wait" aria-label="Tyrone is thinking"><i /><i /><i /></div>}
      </div>
      {shelf === "tricks" && <div className="tricks">{TRICKS.map((t) => <button key={t.name} onClick={() => trick(t)}>{t.icon}<span>{t.name}</span></button>)}</div>}
      <form onSubmit={(e: { preventDefault(): void }) => { e.preventDefault(); void send(text); }}>
        <button type="button" className="plus" aria-label="Tricks" aria-expanded={shelf === "tricks"} onClick={() => setShelf(shelf === "tricks" ? "" : "tricks")}><Icon d="M12 3l2.2 5.6L20 9.4l-4.4 3.8L17 19l-5-3.3L7 19l1.4-5.8L4 9.4l5.8-.8z" /></button>
        <textarea ref={box} rows={1} value={text} maxLength={2000} aria-label="Say something to Tyrone" placeholder={hearing ? "I'm listening, partner" : "Talk to Tyrone"} enterKeyHint="send"
          onChange={(e: { target: { value: string } }) => setText(e.target.value)}
          onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} />
        {busy ? <button type="button" className="go2" aria-label="Stop him" onClick={() => stop.current?.abort()}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" /></svg></button>
          : text.trim() || !earMaker() ? <button className="go2" aria-label="Send" disabled={!text.trim()}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
          : <button type="button" className={`go2${hearing ? " hot" : ""}`} aria-label={hearing ? "Stop listening" : "Speak instead of typing"} onClick={dictate}><Icon d="M12 4a2.6 2.6 0 0 1 2.6 2.6v5a2.6 2.6 0 0 1-5.2 0v-5A2.6 2.6 0 0 1 12 4zM6 11.5a6 6 0 0 0 12 0M12 17.5V21" /></button>}
      </form>
      {shelf === "past" && (
        <div className="past" role="dialog" aria-label="Past conversations">
          <button className="b pri" onClick={fresh}>New conversation</button>
          {threads.length ? <ul>{threads.map((t) => <li key={t.id} className={t.id === desk.id ? "here" : undefined}><button onClick={() => void open(t.id)}><b>{t.title}</b><small>{ago(t.at)}</small></button><button className={sure === t.id ? "sure" : undefined} aria-label={`Forget "${t.title}"`} onClick={() => void forget(t.id)}>{sure === t.id ? "Sure?" : <Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />}</button></li>)}</ul> : <p className="soft">{isPractice() ? "Conversations are kept on the real site, not here." : "Nothing here yet. Say something and I'll remember it."}</p>}
          {threads.length > 1 && <button className="b sec" onClick={() => void forget("all")}>{sure === "all" ? "Tap again to forget them all" : "Forget every conversation"}</button>}
          <button className="b sec" onClick={() => go("@tyrone")}>About Tyrone</button>
          <p className="fine">He's a robot and can be wrong. Your conversations are saved with your account so he can pick up where you left off. Other members can't see them.</p>
        </div>
      )}
    </section>
  );
}
const hour = (h = new Date().getHours()) => (h < 5 ? "Up late" : h < 12 ? "Mornin'" : h < 17 ? "Afternoon" : "Evenin'");

/** Paragraphs and simple lists. Anything else stays exactly as he wrote it. */
function Words({ text }: { text: string }) {
  return (
    <>
      {text.trim().split(/\n{2,}/).map((block, i) => {
        const rows = block.split("\n");
        const list = rows.filter((r) => /^\s*(?:-|\d+\.)\s+/.test(r));
        if (!list.length) return <p key={i}>{rows.map((r, k) => <span key={k}>{k > 0 && <br />}{r}</span>)}</p>;
        const lead = rows.filter((r) => !list.includes(r));
        return <div key={i}>{lead.length > 0 && <p>{lead.join(" ")}</p>}<ul>{list.map((r, k) => <li key={k}>{r.replace(/^\s*(?:-|\d+\.)\s+/, "")}</li>)}</ul></div>;
      })}
    </>
  );
}
