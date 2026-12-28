import { useCallback, useEffect, useRef, useState } from "react";
import { KINDS, kindName, LOCKED, STATES, topicName, type State, type Ticket } from "../lib/home/tickets";
import { deskHelp, help, mediaUrl } from "./api";
import { ago, Face, Icon, num, Pick, Sheet } from "./bits";
import { APPS, type App } from "./content";
import type { Engine } from "./engine";
import { Drop } from "./fields";

export const appName = (id: string) => (id === "home" ? "Home screen" : APPS[id as App] ?? "");
export const titleOf = (t: Ticket) => (t.kind === "locked" ? LOCKED.find((l) => l.id === t.topic)?.label : topicName(t.kind, t.app, t.topic)) || kindName(t.kind) || "Can't get in";
const DESK: Record<State, string> = { new: "New", looking: "Answered", done: "Sorted" };
/** Where it's up to: three lamps in a row. */
export function Lamps({ state, desk }: { state: State; desk?: boolean }) {
  const at = Object.keys(STATES).indexOf(state);
  return <span className={`steps3 s-${state}`}>{Object.keys(STATES).map((s, i) => <i key={s} className={i <= at ? "on" : undefined} />)}<b>{desk ? DESK[state] : STATES[state]}</b></span>;
}
/** What was asked, and everything said since. */
export function Thread({ t, desk }: { t: Ticket; desk?: boolean }) {
  const [big, setBig] = useState(false);
  return (
    <ol className="thread">
      <li className={desk ? "them" : "me"}>
        <p translate="no">{t.body}</p>
        {t.media && <button className={big ? "snap big" : "snap"} aria-label={big ? "Make the picture smaller" : "Make the picture bigger"} onClick={() => setBig(!big)}><img src={mediaUrl(t.media)} alt="The picture sent with this ticket" /></button>}
        <small>{ago(t.at)}</small>
      </li>
      {t.notes.map((n, i) => <li key={i} className={n.desk === Boolean(desk) ? "me" : "them"}>{n.desk && !desk && <b>Brent</b>}<p translate="no">{n.body}</p><small>{ago(n.at)}</small></li>)}
    </ol>
  );
}

const READY: [string, string][] = [
  ["Fixed. Close the app, open it again, and it should be right.", "It's fixed"],
  ["Thanks for telling me. I can see it too, and I'm working on it.", "Working on it"],
  ["Could you send me a screenshot? Circle the part that's wrong and I'll take a look.", "Ask for a picture"],
  ["Which phone and browser are you on? It'll help me find it.", "Ask which phone"],
  ["That's a good one. It's on my list.", "Good idea"],
  ["Thank you for telling me. I've dealt with it, and nobody will know it was you.", "Dealt with somebody"],
  ["I've put that right on your account. Have a look and tell me if it isn't.", "Account sorted"],
];
/** Brent's side of the counter. */
export function DeskTickets({ say, go }: { say: Engine["say"]; go(p: string): void }) {
  const [all, setAll] = useState<Ticket[] | null | undefined>(undefined);
  const [show, setShow] = useState<"open" | "done">("open");
  const [kind, setKind] = useState("");
  const [on, setOn] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState("");
  const load = useCallback(async () => setAll(await deskHelp()), []);
  useEffect(() => { void load(); const t = setInterval(() => !document.hidden && void load(), 30_000); return () => clearInterval(t); }, [load]);
  const open = (t: Ticket) => { setOn(t.id); setText(""); setSure(false); setNote(""); if (t.fresh) void help({ do: "seen", id: t.id }).then(load); };
  const act = async (body: { do: "answer" | "state" | "drop"; state?: State; text?: string }, line: string) => {
    setBusy(true);
    const r = await help({ ...body, id: on });
    setBusy(false);
    if (!r.ok) return setNote("That didn't take, boss. Try again.");
    setText("");
    setNote(r.told === "phone" ? "Sent, and their phone's been told." : r.told === "email" ? "Sent to their email." : r.told === "nobody" ? "Saved, but it couldn't be emailed. Write to the address above." : r.told === "site" ? "Sent. They'll see a dot on Help." : "");
    say(line, "nod");
    if (body.do === "drop") setOn("");
    await load();
  };
  const list = (all ?? []).filter((t) => (show === "done") === (t.state === "done") && (!kind || t.kind === kind));
  const waiting = (all ?? []).filter((t) => t.state !== "done");
  const t = all?.find((x) => x.id === on);
  return (
    <>
      <h3>Tickets {waiting.length > 0 && <em className="count">{num(waiting.length)}</em>}</h3>
      {all === undefined ? <p className="soft" role="status">Opening the mail.</p> : !all ? <><p className="soft">The tickets didn't load.</p><div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div></> : (
        <>
          <Pick label="Which tickets" value={show} options={[["open", "Open"], ["done", "Sorted"]]} onPick={setShow} />
          {all.length > 5 && <Drop label="Only show" value={kind} blank="Everything" options={[...KINDS.map((k): [string, string] => [k.id, k.label]), ["locked", "Can't get in"]]} onPick={setKind} />}
          {list.length ? <ul className="tix">{list.map((x) => (
            <li key={x.id}><button className={x.fresh ? "fresh" : undefined} onClick={() => open(x)}>
              {x.from ? <Face u={x.from.u} face={x.from.face} mini={x.from.mini} /> : <img className="mug" src="/icons/settings.webp" alt="" />}
              <span><b>{titleOf(x)}</b><small>{[x.from?.name ?? x.contact, appName(x.app), ago(x.notes.at(-1)?.at ?? x.at)].filter(Boolean).join(", ")}</small><q>{x.notes.at(-1)?.body ?? x.body}</q></span>
              <Lamps state={x.state} desk />
            </button></li>
          ))}</ul> : <p className="soft">{show === "done" ? "Nothing's been sorted yet." : "Nothing waiting on you."}</p>}
        </>
      )}
      {t && (
        <Sheet title={titleOf(t)} close={() => { setOn(""); void load(); }} busy={busy}>
          <div className="ticket">
            <Lamps state={t.state} desk />
            <dl className="facts">
              <div><dt>From</dt><dd>{t.from ? <button className="link" onClick={() => { setOn(""); go(`@${t.from!.u}`); }}>{t.from.name} (@{t.from.u})</button> : <a href={`mailto:${t.contact}`}>{t.contact}</a>}</dd></div>
              <div><dt>About</dt><dd>{[kindName(t.kind) || "Can't get in", appName(t.app)].filter(Boolean).join(", ")}</dd></div>
              {t.about && <div><dt>Who</dt><dd><button className="link" onClick={() => { setOn(""); go(`@${t.about.toLowerCase()}`); }}>@{t.about}</button></dd></div>}
              {t.device && <div><dt>Device</dt><dd className="tiny">{t.device}</dd></div>}
            </dl>
            <Thread t={t} desk />
            <Drop label="Start with" value="" blank="Pick a ready-made answer" options={READY} onPick={(v) => v && setText((o) => (o.trim() ? `${o.trim()} ${v}` : v))} />
            <label className="box"><span>Your answer</span><div><textarea rows={4} maxLength={2000} value={text} onChange={(e: { target: { value: string } }) => setText(e.target.value)} /></div></label>
            {note && <p className="fine" role="status">{note}</p>}
            <div className="row2">
              <button className="b pri" disabled={busy || !text.trim()} onClick={() => void act({ do: "answer", text, state: "looking" }, "Sent, boss.")}>Send</button>
              <button className="b sec" disabled={busy} onClick={() => void act(text.trim() ? { do: "answer", text, state: "done" } : { do: "state", state: t.state === "done" ? "looking" : "done" }, t.state === "done" && !text.trim() ? "Open again, boss." : "One less on the pile, boss.")}>{text.trim() ? "Send and mark sorted" : t.state === "done" ? "Open it again" : "Mark sorted"}</button>
            </div>
            <p className="fine"><button className="link" disabled={busy} onClick={() => (sure ? void act({ do: "drop" }, "Gone, boss.") : setSure(true))}>{sure ? "Tap again to delete it for good" : "Delete this ticket"}</button></p>
          </div>
        </Sheet>
      )}
    </>
  );
}

/** Draw round the part you mean. What comes out is the picture with the marks on it. */
export function Marker({ file, onDone, onDrop }: { file: { blob: Blob; w: number; h: number }; onDone(b: Blob, w: number, h: number): void; onDrop(): void }) {
  const c = useRef<HTMLCanvasElement>(null);
  const img = useRef<ImageBitmap | null>(null);
  const lines = useRef<[number, number][][]>([]);
  const [n, setN] = useState(0);
  const paint = useCallback(() => {
    const x = c.current?.getContext("2d");
    if (!x || !img.current) return;
    const { width: W, height: H } = x.canvas;
    x.drawImage(img.current, 0, 0, W, H);
    const pen = Math.max(5, Math.min(W, H) / 90);
    x.lineCap = x.lineJoin = "round";
    for (const [color, w] of [["#1c0f1e", pen * 1.9], ["#ffe14a", pen]] as const) {
      x.strokeStyle = color;
      x.lineWidth = w;
      for (const l of lines.current) {
        x.beginPath();
        l.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H)));
        if (l.length === 1) x.arc(l[0][0] * W, l[0][1] * H, pen * 4, 0, 7);
        x.stroke();
      }
    }
  }, []);
  const give = useCallback(() => c.current?.toBlob((b) => b && onDone(b, c.current!.width, c.current!.height), "image/jpeg", 0.86), [onDone]);
  useEffect(() => {
    let old = false;
    void createImageBitmap(file.blob).then((b) => {
      if (old || !c.current) return b.close();
      img.current = b;
      lines.current = [];
      setN(0);
      [c.current.width, c.current.height] = [file.w, file.h];
      paint();
      give();
    });
    return () => { old = true; img.current?.close(); img.current = null; };
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = c.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const drawing = useRef(false);
  type Touch = { clientX: number; clientY: number; pointerId: number; currentTarget: HTMLCanvasElement };
  const stop = () => { if (!drawing.current) return; drawing.current = false; setN(lines.current.length); give(); };
  return (
    <div className="marker">
      <canvas ref={c} style={{ aspectRatio: `${file.w}/${file.h}` }} role="img" aria-label="Your picture. Draw on it to circle something."
        onPointerDown={(e: Touch) => { drawing.current = true; lines.current.push([at(e)]); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* A test finger. */ } paint(); }}
        onPointerMove={(e: Touch) => { if (!drawing.current) return; lines.current.at(-1)!.push(at(e)); paint(); }} onPointerUp={stop} onPointerCancel={stop} />
      <p className="fine">Draw on it to circle the part you mean.</p>
      <div className="row2"><button type="button" className="b sec" disabled={!n} onClick={() => { lines.current.pop(); setN(lines.current.length); paint(); give(); }}><Icon d="M9 7L4 12l5 5M4.5 12H15a5 5 0 0 1 0 10" />Undo</button><button type="button" className="b sec" onClick={onDrop}>Take it off</button></div>
    </div>
  );
}
