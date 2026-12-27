import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { MARKS, MOST_SAID, type Fire as Room, type Mark, type Said } from "../lib/home/fire";
import { fire, getFire } from "./api";
import { Face, Icon } from "./bits";
import type { Engine } from "./engine";

const MARK: Record<Mark, string> = { heart: "❤️", laugh: "😂", moon: "🌙", fire: "🔥", wow: "😮" };
const MARK_NAME: Record<Mark, string> = { heart: "Love", laugh: "Ha", moon: "Moon", fire: "Fire", wow: "Wow" };
const NAMED = /((?:^|[^\p{L}\p{N}@])@?tyrone(?:bot)?(?![\p{L}\p{N}]))|(@[a-z0-9_]{3,20})|((?:https?:\/\/)?(?:[\w-]+\.)*(?:tiktok\.com|youtube\.com|youtu\.be|spotify\.com|thehollowrealm\.com)[^\s]*)/giu;
/** Their words, with names you can tap and links that work. Everything else is left exactly as typed. */
function Text({ body, go }: { body: string; go(p: string): void }) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of body.matchAll(NAMED)) {
    const i = m.index;
    if (i > at) out.push(body.slice(at, i));
    if (m[1]) { const lead = /^[^\p{L}@]/u.test(m[1]) ? m[1][0] : ""; out.push(lead, <b key={i} className="ty">{m[1].slice(lead.length)}</b>); }
    else if (m[2]) out.push(<button key={i} className="link" onClick={() => go(m[2].toLowerCase())}>{m[2]}</button>);
    else out.push(<a key={i} href={/^https?:/i.test(m[3]) ? m[3] : `https://${m[3]}`} target="_blank" rel="noopener noreferrer nofollow">{m[3].replace(/^https?:\/\/(www\.)?/i, "")}</a>);
    at = i + m[0].length;
  }
  out.push(body.slice(at));
  return <p>{out}</p>;
}
const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (iso: string) => { const d = new Date(iso); const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5); return n === 0 ? "Today" : n === 1 ? "Yesterday" : d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }); };

/** Everybody round one fire. Say Tyrone's name and he pulls up a chair. */
export function Fire({ owner, go, say, onSeen }: { owner: boolean; go(p: string): void; say: Engine["say"]; onSeen(id: number): void }) {
  const [said, setSaid] = useState<Said[] | null>(null);
  const [here, setHere] = useState<Room["here"] | null>(null);
  const [text, setText] = useState("");
  const [to, setTo] = useState<Said | null>(null);
  const [pick, setPick] = useState(0);
  const [note, setNote] = useState("");
  const [lost, setLost] = useState(false);
  const [more, setMore] = useState(true);
  const [below, setBelow] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const rev = useRef<number | null>(null);
  const stuck = useRef(true);
  const busy = useRef(false);
  const quick = useRef<() => void>(() => undefined);

  const merge = useCallback((next: Said[]) => setSaid((now) => { const m = new Map((now ?? []).map((s) => [s.id, s])); for (const s of next) m.set(s.id, s); return [...m.values()].sort((a, b) => a.id - b.id); }), []);
  // Looks for new words often while people are talking, less when it's quiet, and never in a tab nobody's looking at.
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lull = 0;
    const load = async () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const first = rev.current === null;
      const r = await getFire(first ? {} : { after: rev.current! });
      if (stop) return;
      if (r) {
        const fresh = first || r.rev > rev.current!;
        lull = fresh ? 0 : lull + 1;
        rev.current = r.rev;
        setHere(r.here);
        if (first && r.said.length < 50) setMore(false);
        merge(r.said);
      }
      setLost(!r);
      timer = setTimeout(load, !r ? 8000 : lull < 12 ? 2500 : lull < 40 ? 6000 : 15_000);
    };
    quick.current = () => { lull = 0; void load(); };
    const wake = () => { if (!document.hidden) quick.current(); };
    void load();
    document.addEventListener("visibilitychange", wake);
    return () => { stop = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, [merge]);
  const last = said?.at(-1)?.id ?? 0;
  useEffect(() => { if (last) onSeen(last); }, [last, onSeen]);
  const count = said?.length ?? 0;
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    if (stuck.current) { el.scrollTop = el.scrollHeight; setBelow(0); }
    else setBelow((n) => n + 1);
  }, [count]);
  useLayoutEffect(() => { const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; }, [said]);
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "auto"; b.style.height = `${Math.min(b.scrollHeight, 132)}px`; }, [text]);
  // The box sits on top of the keyboard.
  useEffect(() => {
    const v = window.visualViewport;
    const fit = () => { document.documentElement.style.setProperty("--kb", `${v ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0}px`); const el = list.current; if (el && stuck.current) el.scrollTop = el.scrollHeight; };
    v?.addEventListener("resize", fit);
    v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.removeProperty("--kb"); };
  }, []);

  const older = async () => {
    const el = list.current;
    const first = said?.[0]?.id;
    if (!first || !el) return;
    const tall = el.scrollHeight - el.scrollTop;
    const r = await getFire({ before: first });
    if (!r) return;
    stuck.current = false;
    if (r.said.length < 50) setMore(false);
    merge(r.said);
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - tall; setBelow(0); });
  };
  const send = async () => {
    const body = text.trim();
    if (!body || busy.current) return;
    busy.current = true;
    const re = to;
    setText("");
    setTo(null);
    stuck.current = true;
    const r = await fire({ do: "say", text: body, to: re?.id ?? null });
    busy.current = false;
    if (!r.ok) {
      setText(body);
      setTo(re);
      return setNote(r.error === "text" ? "Keep it to words, partner. Only TikTok, YouTube and Spotify links work here." : r.error === "slow down" ? "Easy, partner. Give it a few seconds." : "That didn't send. Try again.");
    }
    setNote("");
    if (r.woke) { void fire({ do: "wake", id: Number(r.id) }).then(() => quick.current()); setTimeout(() => quick.current(), 350); }
    quick.current();
  };
  const act = async (s: Said, body: { do: "drop" | "flag" }, line: string) => { setPick(0); const r = await fire({ ...body, id: s.id }); if (r.ok) say(line, "nod"); quick.current(); };
  const mark = (s: Said, m: Mark) => {
    const [n, mine] = s.marks[m] ?? [0, false];
    const next = { ...s.marks, [m]: [n + (mine ? -1 : 1), !mine] as [number, boolean] };
    if (next[m]![0] <= 0) delete next[m];
    merge([{ ...s, marks: next }]);
    setPick(0);
    void fire({ do: "mark", id: s.id, mark: m, on: !mine }).then(() => quick.current());
  };
  const reply = (s: Said) => { setTo(s); setPick(0); box.current?.focus(); };
  const shown = (said ?? []).filter((s) => !s.gone || s.re || s.mine);
  return (
    <div className="fire">
      <div className="said2" ref={list} role="log" aria-live="polite" aria-label="Campfire messages" tabIndex={0} onScroll={(e: { currentTarget: HTMLElement }) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; if (stuck.current) setBelow(0); }}>
        <div className="hearth">
          <div className="seats">{here?.faces.slice(0, 6).map((f) => <button key={f.u} onClick={() => go(`@${f.u}`)} aria-label={f.name}><Face u={f.u} face={f.face} mini={f.mini} /></button>)}</div>
          <p>{here ? (here.n === 1 ? "Just you and the fire so far." : `${here.n} round the fire right now.`) : "Finding you a seat."} Say Tyrone's name and he'll answer.</p>
          {more && count > 0 && <button className="b sec" onClick={() => void older()}>Earlier</button>}
        </div>
        {shown.map((s, i) => {
          const b4 = shown[i - 1];
          const newDay = !b4 || day(b4.at) !== day(s.at);
          const run = !newDay && !s.re && b4 && !b4.gone && (b4.from?.u ?? "") === (s.from?.u ?? "") && Date.parse(s.at) - Date.parse(b4.at) < 300_000;
          const marks = MARKS.filter((m) => s.marks[m]);
          return (
            <div key={s.id} className="wrap">
              {newDay && <h3 className="day">{day(s.at)}</h3>}
              <article className={`msg${s.mine ? " own" : ""}${run ? " run" : ""}${s.from ? "" : " tyrone"}`}>
                {!s.mine && <button className="who" tabIndex={run ? -1 : 0} onClick={() => go(`@${s.from?.u ?? "tyrone"}`)} aria-label={s.from?.name ?? "Tyrone"}>{!run && <Face u={s.from?.u ?? "tyrone"} face={s.from?.face} mini={s.from?.mini} />}</button>}
                <div className="bub">
                  {!run && !s.mine && <header><b className={s.from ? `k-${s.from.ink}` : "k-mint"}>{s.from?.name ?? "Tyrone"}</b>{s.from?.owner && <em>Brent</em>}{!s.from && <em>Steward</em>}<time>{clock(s.at)}</time></header>}
                  {s.re && <p className="re"><b>{s.re.name}</b> {s.re.body || "(taken down)"}</p>}
                  {s.gone ? <p className="soft">Taken down.</p> : s.thinking ? <div className="wait" aria-label="Tyrone is thinking"><i /><i /><i /></div> : <button className="tap" aria-label="Reply, react or report" aria-expanded={pick === s.id} onClick={() => setPick(pick === s.id ? 0 : s.id)} />}
                  {!s.gone && !s.thinking && <Text body={s.body} go={go} />}
                  {marks.length > 0 && <div className="marks">{marks.map((m) => <button key={m} aria-pressed={s.marks[m]![1]} aria-label={`${MARK_NAME[m]}, ${s.marks[m]![0]}`} onClick={() => mark(s, m)}>{MARK[m]} {s.marks[m]![0]}</button>)}</div>}
                </div>
              </article>
              {pick === s.id && !s.gone && (
                <div className={`menu${s.mine ? " own" : ""}`}>
                  <span>{MARKS.map((m) => <button key={m} aria-label={MARK_NAME[m]} onClick={() => mark(s, m)}>{MARK[m]}</button>)}</span>
                  <button onClick={() => reply(s)}>Reply</button>
                  {(s.mine || owner) && <button onClick={() => void act(s, { do: "drop" }, "Off the record, partner.")}>Take down</button>}
                  {!s.mine && s.from && <button onClick={() => void act(s, { do: "flag" }, "Brent will have a look, partner.")}>Report</button>}
                </div>
              )}
            </div>
          );
        })}
        {said && !shown.length && <p className="soft mid">Nobody's said a word yet. You go first.</p>}
      </div>
      {below > 0 && <button className="b pri newer" onClick={() => { stuck.current = true; const el = list.current; if (el) el.scrollTop = el.scrollHeight; setBelow(0); }}>New messages</button>}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {(note || lost) && <p className="fine" role="status">{note || "Lost the campfire for a moment. Trying again."}</p>}
        {to && <div className="to"><span>Replying to <b>{to.from?.name ?? "Tyrone"}</b></span><button type="button" aria-label="Don't reply" onClick={() => setTo(null)}><Icon d="M5 5l14 14M19 5L5 19" /></button></div>}
        <div className="line">
          <button type="button" className="call" aria-label="Call Tyrone over" onClick={() => { setText((t) => (/tyrone/i.test(t) ? t : `Tyrone, ${t}`)); box.current?.focus(); }}><img src="/icons/tyrone.webp" alt="" /></button>
          <textarea ref={box} rows={1} value={text} maxLength={MOST_SAID} aria-label="Say something to everybody" placeholder="Say something" enterKeyHint="send" onChange={(e: { target: { value: string } }) => { setText(e.target.value); setNote(""); }}
            onKeyDown={(e: { key: string; shiftKey: boolean; nativeEvent: { isComposing?: boolean }; preventDefault(): void }) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
          <button className="go2" aria-label="Send" disabled={!text.trim()}><Icon d="M12 19V6M6 11.5L12 5.5l6 6" /></button>
        </div>
      </form>
    </div>
  );
}
