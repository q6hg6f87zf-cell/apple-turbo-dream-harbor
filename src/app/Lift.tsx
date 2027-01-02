import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Said } from "../lib/home/fire";
import type { Mark } from "../lib/home/marks";
import { fitting, LINE_LONG, MOST_LINES, readLines } from "../lib/home/replies";
import { Icon } from "./bits";
import { calm, charge, Drawer, MarkKey, newToBig } from "./Marks";
import { buzz } from "./sound";

/** As much of a message as it takes to lift one, wherever it was said. */
export type Lifted = Pick<Said, "id" | "mine" | "marks" | "body" | "event" | "media" | "sticker" | "gif" | "poll" | "plan">;
const BUBBLE = ".bub,.cheer,.ltbub";
export type Deed = { key: string; name: string; icon: string; run(): void; bad?: boolean };
/** What a finger held on a message brings up: the message itself lifted off the page, six reactions over it, and what can be done with it under. */
export function Lift({ s, el, down, six, lines, deeds, onMark, onMore, onSay, onLines, close }: { s: Lifted; el: HTMLElement; /** The finger that brought it up is still on the glass. */ down: boolean; six: Mark[]; lines: string[]; deeds: Deed[]; onMark(k: Mark, /** Held down, for a big one. */ big: boolean): void; onMore(): void; /** Sends one of the quick answers. Without it there aren't any. */ onSay?(words: string): void; onLines(): void; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const col = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!down);
  /**
   * Hold, slide and let go: whatever's under the finger when it comes off is what they've picked. Letting go without sliding picks
   * nothing, so a button that happens to turn up under a finger is never pressed by it.
   */
  useEffect(() => {
    if (!down) return;
    const off = new AbortController();
    const sig = { signal: off.signal, capture: true };
    let from: { x: number; y: number } | null = null;
    let slid = false;
    let on: HTMLElement | null = null;
    let calmDown: (() => void) | undefined;
    const over = (x: number, y: number) => [...(col.current?.querySelectorAll<HTMLElement>("button") ?? [])].find((b) => { const r = b.getBoundingClientRect(); const strip = b.parentElement!.classList.contains("cfstrip"); return x >= r.left && x <= r.right && y >= r.top - (strip ? 26 : 0) && y <= r.bottom + (strip ? 6 : 0); }) ?? null;
    window.addEventListener("pointermove", (e) => {
      from ??= { x: e.clientX, y: e.clientY };
      if (!slid && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 14) return;
      slid = true;
      const now = over(e.clientX, e.clientY);
      if (now === on) return;
      on?.classList.remove("cfunder");
      calmDown?.();
      now?.classList.add("cfunder");
      if (now) buzz(6);
      // Resting on one, without letting go, is holding it down.
      calmDown = now?.classList.contains("cfkey") ? charge(now) : undefined;
      on = now;
    }, sig);
    // A moment later, so the tap a phone makes out of a finger coming off lands on nothing.
    const done = () => { const pick = on; on = null; pick?.classList.remove("cfunder"); setTimeout(() => { setReady(true); pick?.click(); calmDown?.(); }, 60); off.abort(); };
    window.addEventListener("pointerup", done, sig);
    window.addEventListener("pointercancel", () => { on = null; done(); }, sig);
    const late = setTimeout(done, 9000);
    return () => { clearTimeout(late); calmDown?.(); off.abort(); };
  }, [down]);
  const quick = useMemo(() => fitting(s), [s.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const d = box.current!;
    const was = (el.querySelector(BUBBLE) ?? el).getBoundingClientRect();
    d.showModal();
    d.focus();
    const copy = el.cloneNode(true) as HTMLElement;
    const wide = el.offsetWidth;
    copy.removeAttribute("style");
    copy.style.width = `${wide}px`;
    // A private message's row goes the whole way across, so it's the bubble in it that keeps its size.
    const own2 = copy.querySelector<HTMLElement>(".ltbub");
    if (own2) { copy.style.width = "100%"; Object.assign(own2.style, { width: `${Math.ceil(was.width)}px`, maxWidth: "100%" }); }
    // Their bubble's own colour is on the style, so that much is kept.
    for (const v of ["--bub", "--bubink"]) if (el.style.getPropertyValue(v)) copy.style.setProperty(v, el.style.getPropertyValue(v));
    for (const x of copy.querySelectorAll("[id]")) x.removeAttribute("id");
    for (const x of copy.querySelectorAll(".cfside,.cfwhen,.cfkids,.lttime")) x.remove();
    page.current!.replaceChildren(copy);
    const own = s.mine;
    // Beside a face, their words start further in.
    const inset = el.classList.contains("msg") && !el.classList.contains("event") && !el.classList.contains("ltpost") ? 52 : 0;
    const place = () => {
      const c = col.current;
      if (!c) return;
      const pad = getComputedStyle(d);
      const [top, foot] = [parseFloat(pad.paddingTop), parseFloat(pad.paddingBottom)];
      const high = window.visualViewport?.height ?? innerHeight;
      const wide = Math.min(high < 480 ? 640 : 420, innerWidth - 24);
      c.style.width = `${wide}px`;
      c.style.left = `${Math.max(12, Math.min(innerWidth - wide - 12, own ? was.right - wide : was.left - inset))}px`;
      // Too tall for the glass, sideways or with big text: the message gives up room first, then the whole lot scrolls.
      const room = high - top - foot;
      page.current!.style.maxHeight = "";
      c.style.maxHeight = "";
      if (c.offsetHeight > room) page.current!.style.maxHeight = `${Math.max(64, page.current!.offsetHeight - (c.offsetHeight - room))}px`;
      if (c.offsetHeight > room) c.style.maxHeight = `${room}px`;
      const want = was.top - (page.current!.offsetTop + ((page.current!.querySelector(BUBBLE) as HTMLElement | null)?.offsetTop ?? 0));
      c.style.top = `${Math.max(top, Math.min(want, high - foot - c.offsetHeight))}px`;
    };
    place();
    if (!calm()) {
      const now = (page.current!.querySelector(BUBBLE) ?? page.current!).getBoundingClientRect();
      page.current!.animate([{ transform: `translateY(${was.top - now.top}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,1.1,.3,1)" });
    }
    window.visualViewport?.addEventListener("resize", place);
    window.addEventListener("resize", place);
    return () => { window.visualViewport?.removeEventListener("resize", place); window.removeEventListener("resize", place); };
  }, [el]); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = () => box.current?.close();
  // Closed first, so what happens next happens on the page.
  const then = (f: () => void) => () => { shut(); f(); };
  const mine = s.mine;
  const [hint] = useState(newToBig);
  return (
    <dialog ref={box} tabIndex={-1} className={`cflift${mine ? " own" : ""}`} aria-label="What to do with this message" onClose={close}
      data-ready={ready} onClick={(e: { target: EventTarget }) => { if (ready && !(e.target as Element).closest("button")) shut(); }}>
      <div ref={col} className="cfcol">
        <div className="cfstrip" role="group" aria-label="React">
          {six.map((k, i) => <MarkKey key={k} k={k} style={{ animationDelay: `${i * 26}ms` }} aria-pressed={Boolean(s.marks[k]?.[1])} pick={(_, big) => then(() => onMark(k, big))()} />)}
          <button type="button" className="cfplus" aria-label="More reactions" onClick={then(onMore)}><Icon d="M12 5v14M5 12h14" /></button>
        </div>
        {hint && <p className="cfhint">Hold one down to send it big</p>}
        <div ref={page} className="cfpage" inert />
        {!s.mine && onSay && <div className="cfquick" role="group" aria-label="Quick answers">{[...quick, ...lines].map((q, i) => <button type="button" key={q} translate={i < quick.length ? undefined : "no"} onClick={then(() => onSay(q))}>{q}</button>)}<button type="button" className="cfown" aria-label="Your own quick answers" onClick={then(onLines)}><Icon d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></button></div>}
        <div className="cfdeeds">{deeds.map((d) => <button type="button" key={d.key} className={d.bad ? "bad" : undefined} onClick={then(d.run)}><Icon d={d.icon} /><span>{d.name}</span></button>)}</div>
      </div>
    </dialog>
  );
}
/** Their own quick answers: a handful of short lines, kept with their account. */
export function LinesSheet({ lines, save, close }: { lines: string[]; save(l: string[]): Promise<boolean>; close(): void }) {
  const [all, setAll] = useState(() => [...lines, ""].slice(0, MOST_LINES));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const last = useRef<HTMLInputElement>(null);
  useEffect(() => { if (matchMedia("(hover:hover)").matches) last.current?.focus(); }, []);
  const set = (i: number, v: string) => setAll((l) => { const n = l.map((x, j) => (j === i ? v : x)); return n.length < MOST_LINES && n.every((x) => x.trim()) ? [...n, ""] : n; });
  const keep = async () => {
    const typed = all.map((x) => x.trim()).filter(Boolean);
    const good = readLines(typed);
    if (good.length < new Set(typed).size) return setNote("One of those has a link in it that doesn't work here.");
    setBusy(true);
    const ok = await save(good);
    setBusy(false);
    if (ok) close(); else setNote("That didn't save. Try again.");
  };
  return (
    <Drawer title="Your quick answers" close={close} className="cflines">
      <p>Things you say a lot. They come up beside ours when you hold a message, and only you see them.</p>
      {all.map((x, i) => <div key={i}><input ref={i === all.length - 1 ? last : undefined} value={x} maxLength={LINE_LONG} aria-label={`Quick answer ${i + 1}`} placeholder={i ? "Another one" : "On my way"} onChange={(e: { target: { value: string } }) => { set(i, e.target.value); setNote(""); }} />{x && <button type="button" aria-label="Take it off" onClick={() => setAll((l) => { const n = l.filter((_, j) => j !== i); return n.at(-1) === "" ? n : [...n, ""]; })}><Icon d="M5 5l14 14M19 5L5 19" /></button>}</div>)}
      {note && <p className="fine" role="status">{note}</p>}
      <button type="button" className="b pri" disabled={busy} onClick={() => void keep()}>Save</button>
    </Drawer>
  );
}
