import { useEffect, useRef, useState } from "react";
import { LENGTHS, pullFilm, type Film, type FilmOrder, type Shape } from "../lib/home/films";
import { REASONS } from "../lib/home/lessons";
import { wide } from "../lib/home/images";
import { safeName } from "../lib/make/page";
import { fire, rateFilm, sendMedia, teachFilm } from "./api";
import { Icon } from "./bits";
import { anyLeft, copyOf, onShelf, roll, useReels, type ReelWork } from "./film/reelworks";
import { giveFile } from "./framing";
import { tr } from "./lang";

export const reelsLeft = (q: { free: boolean; left: number } | null) => (!q ? "" : q.free ? "No limit for you" : q.left === 1 ? "1 left today" : q.left ? `${q.left} left today` : "None left today");
const SORRY: Record<NonNullable<ReelWork["why"]>, string> = {
  paused: "Videos are closed for upgrades, partner. They'll be back soon.",
  gone: "The video that one starts from isn't there any more.",
  refused: "I'll pass on that one, partner. Try me on something else.",
  crowded: "There's a crowd at the desk. Give it a minute.",
  asleep: "My thinking's gone quiet. I've left Brent a note.",
  lost: "I lost my place writing that one.",
  broke: "I couldn't get that one to run.",
  limit: "That's all of today's videos.",
  long: "That's today's long one used up. You can still have one up to 30 seconds.",
  tries: "That's a lot of goes for one day, partner. Try again tomorrow.",
  everyone: "The whole squad's used up today's film. It's back tomorrow.",
};
const STAGES: [number, string][] = [[0, "Picturing it..."], [6, "Planning the shots..."], [30, "Working out the light and the movement..."], [75, "Still thinking. Good ones can take a few minutes."]];
/** The plan, and which scenes are in the can. */
function Slate2({ work }: { work: ReelWork }) {
  const b = work.board!;
  const done = b.scenes.filter((x) => x.done).length;
  const music = done === b.scenes.length && b.music === "wanted";
  return (
    <div className="slate">
      <b translate="no">{b.title}</b>
      <p translate="no">{b.idea}</p>
      <ol aria-hidden="true">{b.scenes.map((x, i) => <li key={i} className={x.done ? "in" : i === done || (done > 0 && i < done + 3) ? "on" : undefined} style={{ flexGrow: x.secs }} />)}</ol>
      <small role="status">{music ? "Writing the music" : b.scenes.length === 1 ? "Writing it" : <><span>Writing the scenes</span> <span translate="no">{done}/{b.scenes.length}</span></>}{!music && work.lines > 0 && <>. <span translate="no">{work.lines}</span> <span>lines so far</span></>}</small>
    </div>
  );
}
/** What he's up to while he writes: a page of code filling in, and how many lines he's got. */
function Writing({ work, still }: { work: ReelWork; still: boolean }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (work.board) return <div className={`reelwrite${still ? " calm" : ""}`}><Slate2 work={work} /></div>;
  const words = [...STAGES].reverse().find(([s]) => (now - work.at) / 1000 >= s)![1];
  const rows = Math.min(11, 2 + Math.floor(work.lines / 9));
  return (
    <div className={`reelwrite${still ? " calm" : ""}`}>
      <div aria-hidden="true">{Array.from({ length: rows }, (_, i) => <i key={i + Math.max(0, Math.floor(work.lines / 9) - 9)} style={{ "--w": `${28 + ((i * 37 + Math.floor(work.lines / 9) * 13) % 58)}%`, "--in": `${((i * 7) % 4) * 7}%` } as Record<string, string>} />)}</div>
      <p role="status">{work.lines ? <><span>Writing the code</span>. <span translate="no">{work.lines}</span> <span>lines so far</span></> : words}</p>
    </div>
  );
}
/** Puts the picture that's being filmed on the page. */
function Live({ view }: { view: HTMLCanvasElement }) {
  const at = useRef<HTMLDivElement>(null);
  useEffect(() => { at.current?.append(view); return () => view.remove(); }, [view]);
  return <div className="reellive" ref={at} aria-hidden="true" />;
}
const MOST_SENT = 2_800_000;
/** One video from start to finish: written, filmed here, then ready to play, save and share. */
export function FilmCard({ work, id: given, still, grew, again, edit, owner = false }: { owner?: boolean; work?: ReelWork; id?: string; still: boolean; grew?(): void; again?(w: ReelWork): void; /** Another version of this one. */ edit?(id: string, shape: Shape, secs: number): void }) {
  const { films, takes, quota, busy } = useReels();
  const id = work?.film ?? given ?? "";
  const film = films.get(id);
  const take = takes.get(id);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<"" | "busy" | "up">("");
  const [look, setLook] = useState(Boolean(work));
  useEffect(() => { if (id && !work) void onShelf(id).then(() => setLook(true)); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const shape = work?.shape ?? film?.shape ?? "16:9";
  const failed = work?.state === "failed";
  const state = failed ? "failed" : !id ? "writing" : take?.state ?? "";
  useEffect(() => { grew?.(); }, [state, note]); // eslint-disable-line react-hooks/exhaustive-deps
  const may = work && anyLeft(quota) && !busy && !["limit", "long", "tries", "everyone", "paused", "gone", "refused"].includes(work.why ?? "");
  const name = `${safeName(film?.title || "Moon Squad")}.mp4`;
  const share = async () => {
    setSent("busy");
    setNote(film && film.secs > 60 ? "Getting the first 30 seconds small enough to send." : "Getting it small enough to send.");
    const c = await copyOf(id, "small", MOST_SENT);
    const up = c && (await sendMedia(c.blob, { w: c.w, h: c.h, seconds: Math.min(film?.secs ?? 0, film && film.secs > 60 ? 30 : 999) || undefined }));
    const r = up?.ok ? await fire({ do: "say", text: "", to: null, media: up.id }) : null;
    setSent(r?.ok ? "up" : "");
    setNote(r?.ok ? "It's up at the campfire." : "That didn't send. Try again.");
  };
  const sharper = async () => { setNote(""); const c = await copyOf(id, "hd"); setNote(c ? "The sharper one's ready. Save it again to get it." : "This phone couldn't make a sharper one."); };
  const pct = Math.round((take?.k ?? 0) * 100);
  const sorry = (words: string, act?: { say: string; go(): void }) => <div className="sorry" role="alert"><Icon d="M4 6h11v12H4zM15 10l5-3v10l-5-3zM3 3l18 18" /><p>{words}</p>{take?.why && <small translate="no">{take.why.slice(0, 160)}</small>}{act && <div><button className="b pri" onClick={act.go}>{act.say}</button></div>}</div>;
  const ready = Boolean(take?.url);
  return (
    <div className={`pcard reelcard${still ? " calm" : ""}`}>
      <div className={`frame2${failed || ["old", "stopped", "broke", "gone"].includes(state) && !ready ? " bad3" : ""}`} style={{ "--r": wide(shape) } as Record<string, number>}>
        {ready ? <video key={take!.url} src={take!.url} poster={take!.poster || undefined} controls loop playsInline preload="metadata" aria-label={film?.title || "Your video"} />
          : state === "failed" ? <div className="sorry" role="alert"><Icon d="M4 6h11v12H4zM15 10l5-3v10l-5-3zM3 3l18 18" /><p>{SORRY[work!.why ?? "lost"]}</p>{!["limit", "long", "tries", "paused"].includes(work!.why ?? "") && <small>It didn't count.</small>}{work?.said && <small translate="no">{work.said.slice(0, 200)}</small>}{may && again && <div><button className="b pri" onClick={() => again(work!)}>Try again</button></div>}</div>
          : state === "writing" ? <Writing work={work!} still={still} />
          : state === "old" ? sorry("This phone's a bit old to film it. It's saved here, so open this chat on a newer phone or a computer.")
          : state === "stopped" ? sorry("The camera stopped. Keep this open while it films.", { say: "Film it again", go: () => void roll(id) })
          : state === "broke" ? sorry("I had three goes at this one and it still won't run. Tell me what you're after another way.")
          : state === "gone" ? sorry("That video isn't here any more.")
          : state === "" ? (look ? <button className="reelplay" onClick={() => void roll(id)}><i><Icon d="M8 5l11 7-11 7z" /></i><b translate="no">{film?.title || "\u2026"}</b><small>Tap to film it on this phone</small></button> : <div className="reelwrite calm" />)
          : <>{take?.view && <Live view={take.view} />}<div className="reelgo"><p role="status">{state === "checking" ? <><span>He's looking over his own stills.</span> {film && film.scenes.length > 1 && <><span>Scene</span> <span translate="no">{take?.scene ?? 1}/{film.scenes.length}</span></>}</> : state === "mending" ? "It tripped on something. I'm fixing it." : state === "queued" ? "Setting up the camera..." : <><span>Filming</span> <span translate="no">{pct}%</span></>}</p><i style={{ transform: `scaleX(${state === "filming" || state === "checking" ? take?.k ?? 0 : 0})` }} /></div></>}
      </div>
      {ready && take && (
        <>
          <p className="reelinfo"><b translate="no">{film?.title || "Moon Squad"}</b><small><span translate="no">{take.w} × {take.h}, {film?.secs} s</span></small></p>
          <div className="pbar">
            <button onClick={() => void giveFile(new File([take.blob!], name, { type: "video/mp4" }), name)}><Icon d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />Save</button>
            <button disabled={sent !== "" || Boolean(take.again)} onClick={() => void share()}><Icon d="M12 21c-4 0-6.5-2.5-6.5-6 0-3 2-4.5 3-7 .8 1 1.2 2 1.3 3C11.5 9 12 6 11 3c4 2 7.5 6.500 7.500 11.500C18.500 18.500 16 21 12 21z" />{sent === "up" ? "Shared" : "Campfire"}</button>
            {!take.hd && <button disabled={Boolean(take.again)} onClick={() => void sharper()}><Icon d="M4 7h16v10H4zM8 10v4M8 12h3M11 10v4M14 10v4h1.500a1.500 1.500 0 0 0 1.500-1.500v-1A1.500 1.500 0 0 0 15.500 10z" />{take.again === "hd" ? `${pct}%` : "Sharper"}</button>}
            {edit && film && <button onClick={() => edit(id, film.shape, film.secs)}><Icon d="M4 20l4-1L19 8l-3-3L5 16z" />Change it</button>}
          </div>
          {film && <HowWasIt key={id} film={film} owner={owner} />}
          {take.mute && <p className="fine">This phone can't put the music in. Open this chat on a computer, or update iOS, and film it there.</p>}
        </>
      )}
      {note && <p className="fine" role="status">{note}{sent === "busy" && take?.again === "small" ? ` ${pct}%` : ""}</p>}
    </div>
  );
}
/** A tap or two on what they thought. It's what he learns from, and there's nothing to type. */
function HowWasIt({ film, owner }: { film: Film; owner: boolean }) {
  const [liked, setLiked] = useState<-1 | 0 | 1>((film.liked as -1 | 0 | 1) ?? 0);
  const [because, setBecause] = useState(film.because ?? "");
  const [taught, setTaught] = useState(Boolean(film.teaches));
  const keep = (n: -1 | 0 | 1, why = "") => { setLiked(n); setBecause(why); film.liked = n; film.because = why; void rateFilm(film.id, n, why); };
  return (
    <div className="howwas">
      <p>{liked === 1 ? "He'll be proud of that one." : liked === -1 ? because ? "Got it. He'll do better next time." : "What was off?" : "How'd he do?"}</p>
      <div role="group" aria-label={tr("How'd he do?")}><button aria-pressed={liked === 1} onClick={() => keep(liked === 1 ? 0 : 1)}>Love it</button><button aria-pressed={liked === -1} onClick={() => keep(liked === -1 ? 0 : -1)}>Not quite</button></div>
      {liked === -1 && <div role="group" aria-label={tr("What was off?")}>{Object.entries(REASONS).map(([k, words]) => <button key={k} aria-pressed={because === k} onClick={() => keep(-1, because === k ? "" : k)}>{words}</button>)}</div>}
      {owner && <button className="link" aria-pressed={taught} onClick={() => { setTaught(!taught); film.teaches = !taught; void teachFilm(film.id, !taught); }}>{taught ? "He's learning from this one. Tap to stop." : "Have him learn from this one"}</button>}
    </div>
  );
}
/** What they asked for, in their own bubble. */
export function AskedFilm({ text }: { text: string }) {
  const f = pullFilm(text);
  return f ? <><p translate="no">{f.brief}</p><small className="askedfor"><span>{f.was ? "Changed video" : "Video"}</span> <span translate="no">{f.shape}, {f.secs} s</span></small></> : null;
}
const SHAPE_NAMES: [Shape, string][] = [["9:16", "Phone"], ["16:9", "Wide"], ["1:1", "Square"]];
/** The bar's little settings for a video: its shape and how long it runs. */
export function FilmLens({ o, set, owner }: { o: Pick<FilmOrder, "shape" | "secs">; set(o: Pick<FilmOrder, "shape" | "secs">): void; owner: boolean }) {
  return (
    <div className="reelset">
      <div role="radiogroup" aria-label={tr("Shape")}>{SHAPE_NAMES.map(([s, n]) => <button type="button" key={s} role="radio" aria-checked={o.shape === s} onClick={() => set({ ...o, shape: s })}><i style={{ aspectRatio: s.replace(":", "/"), ...(wide(s) >= 1 ? { width: 18 } : { height: 18 }) }} />{n}</button>)}</div>
      <div role="radiogroup" aria-label={tr("Length")}>{[...LENGTHS, ...(owner ? [120] : [])].map((n) => <button type="button" key={n} role="radio" aria-checked={o.secs === n} translate="no" onClick={() => set({ ...o, secs: n })}>{n >= 60 ? `${n / 60} min` : `${n} s`}</button>)}</div>
    </div>
  );
}
