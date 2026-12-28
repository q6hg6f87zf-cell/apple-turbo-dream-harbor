import { useCallback, useEffect, useRef, useState } from "react";
import type { Episode, Story } from "../lib/home/stories.server";
import { getStories, mediaUrl, playStory, putVideo, sendMedia, story as tell } from "./api";
import { SHELF_NAME, SHELVES, type Shelf } from "../lib/home/shelves";
import { Icon, num, Pick, Sheet } from "./bits";
import type { Engine } from "./engine";
import { Box, Drop, Lever } from "./fields";
import { shrink } from "./share";
import { Page } from "./Win";

/** The picture house: Brent's series, played right here, with everybody's place kept. */
const long = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}`) + `:${String(Math.floor(s) % 60).padStart(2, "0")}`;
const artOf = (e: Episode, s: Story) => (e.poster ? mediaUrl(e.poster) : s.poster ? mediaUrl(s.poster) : s.art || "/stories/art-series.jpg");
const coverOf = (s: Story) => (s.poster ? mediaUrl(s.poster) : s.art || "/stories/art-series.jpg");
const PLAY = "M7 4.5v15l12.5-7.5z";
const CROSS = "M5 5l14 14M19 5L5 19";

export function Stories({ owner, say }: { owner: boolean; say: Engine["say"] }) {
  const [all, setAll] = useState<Story[] | null | undefined>(undefined);
  const [upload, setUpload] = useState(false);
  const [on, setOn] = useState<string>("");
  const [edit, setEdit] = useState<{ e?: Episode; s?: Story } | null>(null);
  const [shelf, setShelf] = useState<Story | "new" | null>(null);
  const load = useCallback(async () => { const r = await getStories(); setAll(r?.stories ?? null); setUpload(Boolean(r?.upload)); }, []);
  useEffect(() => void load(), [load]);
  const [shelf2, setShelf2] = useState<Shelf | "all">("all");
  const shown = (all ?? []).filter((s) => shelf2 === "all" || s.shelf === shelf2);
  const list = shown.flatMap((s) => s.episodes.map((e, i) => ({ e, s, n: i + 1 })));
  const seen = list.filter(({ e }) => e.live);
  const newest = [...seen].sort((a, b) => b.e.at.localeCompare(a.e.at))[0];
  const half = seen.filter(({ e }) => !e.done && e.spot > 5).slice(0, 8);
  const now = list.find(({ e }) => e.id === on);
  const after = now && now.s.episodes.filter((e) => e.live)[now.s.episodes.filter((e) => e.live).findIndex((e) => e.id === on) + 1];
  if (!all) return <Page className="stories"><p className="soft" role="status">{all === null ? "The projector's jammed. Try again in a moment." : "Finding the reel."}</p>{all === null && <div className="stack"><button className="b sec" onClick={() => void load()}>Try again</button></div>}</Page>;
  return (
    <Page className="stories">
      {owner && <div className="row2 booth2"><button className="b pri" onClick={() => setEdit({})}>Add an episode</button><button className="b sec" onClick={() => setShelf("new")}>Start a series</button></div>}
      <Pick label="Whose stories" value={shelf2} options={[["all", "All"], ...SHELVES.map((s): [Shelf, string] => [s, SHELF_NAME[s]])]} onPick={setShelf2} />
      {newest ? (
        <button className="marquee" onClick={() => setOn(newest.e.id)}>
          <span className="bulbs" aria-hidden="true" />
          <img src={artOf(newest.e, newest.s)} alt="" />
          <span className="bill"><small>{newest.s.title}</small><b translate="no">{newest.e.title}</b></span>
          <i aria-hidden="true"><Icon d={PLAY} /></i>
        </button>
      ) : (
        <div className="marquee empty"><span className="bulbs" aria-hidden="true" /><img src={shelf2 === "georgie" ? "/stories/art-georgie.jpg" : shelf2 === "tyrone" ? "/stories/art-series.jpg" : "/stories/art-timeline.jpg"} alt="" style={shelf2 === "georgie" ? { objectPosition: "50% 72%" } : undefined} /><span className="bill"><b>Coming soon</b><small>{shelf2 === "georgie" ? "Georgie's in makeup." : "Tyrone's saving you a seat."}</small></span></div>
      )}
      {half.length > 0 && <><h3>Keep watching</h3><div className="reels">{half.map(({ e, s }) => <Still key={e.id} e={e} s={s} go={() => setOn(e.id)} />)}</div></>}
      {shown.filter((s) => s.episodes.length || owner || shelf2 !== "all").map((s) => (
        <section key={s.id} className="serial">
          <header><img src={coverOf(s)} alt="" loading="lazy" /><div><h3>{s.title}</h3><p>{s.about}</p>{owner && <button className="link" onClick={() => setShelf(s)}>Change this series</button>}</div></header>
          {s.episodes.length ? (
            <ol>{s.episodes.map((e, i) => (
              <li key={e.id}>
                <button onClick={() => setOn(e.id)}>
                  <Frame e={e} s={s} />
                  <span><b translate="no">{e.title}</b><small><span>Episode {i + 1}</span>{e.done && <span className="ok">Watched</span>}{!e.live && <span className="draft">Draft</span>}</small>{e.about && <span className="soft" translate="no">{e.about}</span>}</span>
                </button>
                {owner && <button className="round" aria-label={`Change ${e.title}`} onClick={() => setEdit({ e, s })}><Icon d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" /></button>}
              </li>
            ))}</ol>
          ) : <p className="soft">First episode's on its way.</p>}
        </section>
      ))}
      {shelf2 === "all" && !owner && shown.some((s) => !s.episodes.length) && <><h3>On the way</h3><ul className="onway">{shown.filter((s) => !s.episodes.length).map((s) => <li key={s.id}><img src={coverOf(s)} alt="" loading="lazy" /><b>{s.title}</b></li>)}</ul></>}
      {now && <Screen key={now.e.id} e={now.e} s={now.s} n={now.s.episodes.indexOf(now.e) + 1} next={after} onNext={() => after && setOn(after.id)} close={() => { setOn(""); void load(); }} />}
      {edit && <Reel stories={all} was={edit.e} from={edit.s} upload={upload} close={() => setEdit(null)} done={(line) => { setEdit(null); say(line, "cheer"); void load(); }} />}
      {shelf && <Series first={shelf2 === "all" ? "squad" : shelf2} was={shelf === "new" ? undefined : shelf} close={() => setShelf(null)} done={(line) => { setShelf(null); say(line, "nod"); void load(); }} />}
    </Page>
  );
}
function Frame({ e, s }: { e: Episode; s: Story }) {
  return <span className="frame"><img src={artOf(e, s)} alt="" loading="lazy" />{e.seconds > 0 && <em translate="no">{long(e.seconds)}</em>}{e.spot > 5 && !e.done && e.seconds > 0 && <u style={{ width: `${Math.min(100, (e.spot / e.seconds) * 100)}%` }} />}</span>;
}
const Still = ({ e, s, go }: { e: Episode; s: Story; go(): void }) => <button onClick={go}><Frame e={e} s={s} /><b translate="no">{e.title}</b></button>;

/** Lights down. The video, what it's about, and the next one. */
function Screen({ e, s, n, next, onNext, close }: { e: Episode; s: Story; n: number; next?: Episode; onNext(): void; close(): void }) {
  const box = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>("");
  const [loved, setLoved] = useState(e.loved);
  const [over, setOver] = useState(false);
  const [broke, setBroke] = useState(false);
  const saved = useRef(e.spot);
  const keep = useCallback((force = false) => {
    const v = film.current;
    if (!v || !v.currentTime || (!force && Math.abs(v.currentTime - saved.current) < 10)) return;
    saved.current = v.currentTime;
    void tell({ do: "mark", id: e.id, spot: Math.round(v.currentTime), ...(v.duration && v.currentTime / v.duration > 0.92 ? { done: true } : {}) });
  }, [e.id]);
  useEffect(() => {
    box.current?.showModal();
    void playStory(e).then(setSrc);
    // YouTube and TikTok don't tell us how far somebody got, so opening one counts.
    if (e.kind !== "file") void tell({ do: "mark", id: e.id, done: true });
    const hide = () => document.hidden && keep(true);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [e, keep]);
  const tall = e.kind === "tiktok" || (e.h > 0 && e.h > e.w);
  return (
    <dialog className="screen" ref={box} aria-label={e.title} onClose={() => { keep(true); close(); }}>
      <button className="round shut" aria-label="Close" onClick={() => box.current?.close()}><Icon d={CROSS} /></button>
      <div className={tall ? "view tall" : "view"}>
        {src === "" ? <p role="status">Lights down.</p> : !src || broke ? <p>{src ? "This device can't play that one. Try another browser." : "That one didn't load. Close this and try again."}</p> : e.kind === "file" ? (
          <video ref={film} src={src} poster={artOf(e, s)} controls playsInline autoPlay preload="metadata"
            onLoadedMetadata={() => { const v = film.current!; if (!e.done && e.spot > 5 && e.spot < v.duration - 5) v.currentTime = e.spot; }}
            onTimeUpdate={() => keep()} onPause={() => keep(true)} onError={() => setBroke(true)} onPlay={() => setOver(false)}
            onEnded={() => { setOver(true); void tell({ do: "mark", id: e.id, spot: 0, done: true }); saved.current = 0; }} />
        ) : <iframe title={e.title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={e.kind === "youtube" ? `https://www.youtube-nocookie.com/embed/${src}?playsinline=1&rel=0&autoplay=1` : `https://www.tiktok.com/player/v1/${src}?autoplay=1&rel=0`} />}
        {over && next && <div className="upnext"><p>Up next</p><b translate="no">{next.title}</b><button className="b pri" onClick={onNext}>Play it</button></div>}
      </div>
      <div className="notes">
        <div><h2 translate="no">{e.title}</h2><p className="soft"><span>{s.title}</span>, <span>episode {n}</span></p></div>
        <button className="love" aria-pressed={loved} aria-label={loved ? "Take your heart back" : "Love this episode"} onClick={() => { setLoved(!loved); void tell({ do: "mark", id: e.id, loved: !loved }); }}><Icon d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z" /><span translate="no">{num(e.loves + Number(loved) - Number(e.loved))}</span></button>
        {e.about && <p className="about" translate="no">{e.about}</p>}
        {next && !over && <button className="b sec" onClick={() => { keep(true); onNext(); }}><span>Next</span>: <span translate="no">{next.title}</span></button>}
      </div>
    </dialog>
  );
}

type Film = { file: File; url: string; seconds: number; w: number; h: number; hevc: boolean };
/** Everything about a video that can be read before it goes anywhere. */
async function open(file: File): Promise<Film | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.preload = "metadata";
  v.muted = true;
  v.playsInline = true;
  v.src = url;
  const ok = await new Promise<boolean>((done) => { v.onloadedmetadata = () => done(true); v.onerror = () => done(false); setTimeout(() => done(v.readyState > 0), 15_000); });
  if (!ok) { URL.revokeObjectURL(url); return null; }
  // iPhones film in HEVC unless told otherwise, and plenty of Androids and laptops can't play it. The name of the format is near one end of the file.
  const ends = await Promise.all([file.slice(0, 400_000), file.slice(Math.max(0, file.size - 2_000_000))].map((b) => b.text().catch(() => "")));
  return { file, url, seconds: Number.isFinite(v.duration) ? v.duration : 0, w: v.videoWidth, h: v.videoHeight, hevc: /hvc1|hev1/.test(ends.join("")) };
}
/** Brent's side: a file from his phone or a link, a frame for the cover, and when to show it. */
function Reel({ stories, was, from, upload, close, done }: { stories: Story[]; was?: Episode; from?: Story; upload: boolean; close(): void; done(line: string): void }) {
  const [film, setFilm] = useState<Film | null>(null);
  const [f, setF] = useState({ title: was?.title ?? "", about: was?.about ?? "", link: "", story: from?.id ?? stories[0]?.id ?? "", live: was?.live ?? true });
  const [at, setAt] = useState(0);
  const [cover, setCover] = useState<{ blob: Blob; url: string } | null>(null);
  const [far, setFar] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const art = useRef<HTMLInputElement>(null);
  const view = useRef<HTMLVideoElement>(null);
  const busy = far !== null;
  const set = (c: Partial<typeof f>) => setF((o) => ({ ...o, ...c }));
  useEffect(() => {
    if (!busy) return;
    // Closing the page would stop the upload, and so would the screen going to sleep.
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    const lock = (navigator as Navigator & { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen").catch(() => null);
    return () => { removeEventListener("beforeunload", stay); void lock?.then((l) => l?.release()); };
  }, [busy]);
  const choose = async (file?: File) => {
    if (!file) return;
    if (file.size > 4.9e9) return setNote("That one's over 4.9 GB. Export it a bit smaller and try again.");
    setNote("Having a look at it.");
    const o = await open(file);
    if (!o) return setNote("This browser can't open that video. MP4 works best.");
    setNote("");
    setFilm(o);
    setAt(Math.min(1, o.seconds / 3));
    if (!f.title) set({ title: file.name.replace(/\.\w+$/, "").replace(/^(IMG|VID|MOV|DSC)[_-]?\d+.*$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 100) });
  };
  const frame = async (): Promise<Blob | null> => {
    const v = view.current;
    if (!v?.videoWidth) return null;
    const k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.round(v.videoWidth * k), Math.round(v.videoHeight * k)];
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  };
  const save = async () => {
    if (!f.title.trim()) return setNote("Give it a title first.");
    if (!was && !film && !f.link.trim()) return setNote(upload ? "Pick a video or paste a link first." : "Paste a link first.");
    setNote("");
    setFar(0);
    const fail = (t: string) => { setFar(null); setNote(t); };
    const pic = cover?.blob ?? (film ? await frame().catch(() => null) : null);
    let poster: string | undefined;
    if (pic) { const up = await sendMedia(pic); if (up.ok) poster = up.id; }
    let src: string | undefined;
    if (film) {
      const r = await putVideo(film.file, setFar);
      if (!r.ok) return fail(r.error === "file" ? "That kind of file won't work. Export it as an MP4 and try again." : r.error === "bucket" ? "The storage wouldn't take it. Check the bucket's CORS rule on your desk, then try again." : "The upload stopped part way. Check your signal and press it again.");
      src = r.src;
    }
    const r = await tell({ do: "episode", id: was?.id, story: f.story, title: f.title, about: f.about, live: f.live, poster, ...(src ? { src, seconds: film!.seconds, w: film!.w, h: film!.h } : { link: f.link }) });
    if (!r.ok) return fail(r.error === "link" ? "I can only read YouTube and TikTok links. Open the video, press Share, copy the link, and paste that." : r.error === "file" ? "The video got there but I can't find it. Try once more." : "That didn't save. Try again in a moment.");
    done(was ? "Changed it, boss." : f.live ? "It's up. I told the campfire." : "Saved as a draft, boss. Nobody else can see it.");
  };
  return (
    <Sheet className="reel" title={was ? "Change this episode" : "New episode"} close={close} busy={busy}>
      <div className="rows">
        {!was && !film && <>
          {upload && <><input ref={pick} type="file" accept="video/*" hidden onChange={(e: { target: HTMLInputElement }) => { void choose(e.target.files?.[0]); e.target.value = ""; }} /><button className="b pri" onClick={() => pick.current?.click()}>Pick a video from this device</button><p className="or"><span>or use a link</span></p></>}
          <Box label="YouTube or TikTok link" type="url" value={f.link} onChange={(link) => set({ link })} autoCapitalize="none" placeholder="Paste it here" />
          {!upload && <p className="fine">To upload files straight from your phone, add the storage keys. Your desk has the steps.</p>}
        </>}
        {film && <>
          <video ref={view} className="peek" src={film.url} muted playsInline preload="auto" onLoadedData={() => { if (view.current) view.current.currentTime = at; }} />
          {!cover && film.seconds > 0 && <label className="slide1"><span>Cover picture</span><input type="range" min={0} max={film.seconds} step={0.05} value={at} onChange={(e: { target: { value: string } }) => { const t = Number(e.target.value); setAt(t); if (view.current) view.current.currentTime = t; }} /></label>}
          <p className="fine">{Math.max(1, Math.round(film.file.size / 1e6))} MB, {long(film.seconds)}</p>
          {film.hevc && <p className="practice">This was filmed in Apple's own format, which many Androids and Windows computers can't play. For everybody to see it, export it as H.264 MP4 (CapCut does), or set your iPhone's Camera, Formats to Most Compatible next time.</p>}
          {!busy && <button className="link" onClick={() => { URL.revokeObjectURL(film.url); setFilm(null); }}>Pick a different video</button>}
        </>}
        <Box label="Title" value={f.title} onChange={(title) => set({ title })} maxLength={100} />
        <label className="box"><span>What happens in it (optional)</span><div><textarea rows={3} maxLength={1000} value={f.about} onChange={(e: { target: { value: string } }) => set({ about: e.target.value })} /></div></label>
        <Drop label="Series" value={f.story} blank={null} options={stories.map((s) => [s.id, s.title])} onPick={(story) => set({ story })} />
        <input ref={art} type="file" accept="image/*" hidden onChange={async (e: { target: HTMLInputElement }) => { const p = e.target.files?.[0]; e.target.value = ""; if (!p) return; const s = await shrink(p, 960); if (typeof s === "string") setNote("That picture didn't work. Try a JPEG or PNG."); else setCover({ blob: s.blob, url: URL.createObjectURL(s.blob) }); }} />
        <div className="cover2">{cover && <img src={cover.url} alt="Your cover" />}<button className="b sec" disabled={busy} onClick={() => art.current?.click()}>{cover ? "Use a different cover" : "Use my own cover picture"}</button></div>
        <Lever on={f.live} flip={(live) => set({ live })}>{was?.live ? "Everybody can see it" : "Show it to everybody now"}</Lever>
        {note && <p className="trouble" role="alert">{note}</p>}
        {busy && film && <div className="bar2" role="progressbar" aria-valuenow={Math.round(far * 100)}><u style={{ width: `${far * 100}%` }} /><span>{far < 1 ? `Uploading, ${Math.round(far * 100)}%. Keep this open.` : "Nearly there."}</span></div>}
        <button className="b pri" disabled={busy} onClick={() => void save()}>{busy ? "One moment" : was ? "Save it" : f.live ? "Put it up" : "Save the draft"}</button>
        {was && !busy && <button className="b sec bad" onClick={async () => { if (!sure) return setSure(true); const r = await tell({ do: "drop", id: was.id }); if (r.ok) done("Gone, boss."); else setNote("That didn't take. Try again."); }}>{sure ? "Delete it, video and all?" : "Delete this episode"}</button>}
      </div>
    </Sheet>
  );
}
function Series({ was, first, close, done }: { was?: Story; first: Shelf; close(): void; done(line: string): void }) {
  const [f, setF] = useState<{ title: string; about: string; shelf: Shelf }>({ title: was?.title ?? "", about: was?.about ?? "", shelf: was?.shelf ?? first });
  const [cover, setCover] = useState<{ blob: Blob; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const art = useRef<HTMLInputElement>(null);
  const save = async () => {
    setBusy(true);
    const up = cover ? await sendMedia(cover.blob) : null;
    const r = await tell({ do: "story", id: was?.id, ...f, poster: up?.ok ? up.id : undefined });
    setBusy(false);
    if (r.ok) done(was ? "Changed it, boss." : "New series, boss. Now it needs an episode.");
    else setNote(r.error === "title" ? "Give it a name first." : "That didn't save. Try again in a moment.");
  };
  return (
    <Sheet className="reel" title={was ? "Change this series" : "New series"} close={close} busy={busy}>
      <div className="rows">
        <div className="cover2 tall">{(cover || was) && <img src={cover?.url ?? coverOf(was!)} alt="" />}<button className="b sec" onClick={() => art.current?.click()}>{cover || was ? "Change the poster" : "Add a poster"}</button></div>
        <input ref={art} type="file" accept="image/*" hidden onChange={async (e: { target: HTMLInputElement }) => { const p = e.target.files?.[0]; e.target.value = ""; if (!p) return; const s = await shrink(p, 1200); if (typeof s === "string") setNote("That picture didn't work. Try a JPEG or PNG."); else setCover({ blob: s.blob, url: URL.createObjectURL(s.blob) }); }} />
        <Box label="Name" value={f.title} onChange={(title) => setF((o) => ({ ...o, title }))} maxLength={80} />
        <Drop label="Whose story is it" value={f.shelf} blank={null} options={SHELVES.map((s) => [s, SHELF_NAME[s]])} onPick={(s) => setF((o) => ({ ...o, shelf: s as Shelf }))} />
        <label className="box"><span>What it's about</span><div><textarea rows={3} maxLength={600} value={f.about} onChange={(e: { target: { value: string } }) => setF((o) => ({ ...o, about: e.target.value }))} /></div></label>
        {note && <p className="trouble" role="alert">{note}</p>}
        <button className="b pri" disabled={busy} onClick={() => void save()}>{busy ? "One moment" : "Save it"}</button>
        {was && !was.episodes.length && <button className="b sec bad" onClick={async () => { const r = await tell({ do: "dropstory", id: was.id }); if (r.ok) done("Off the shelf, boss."); }}>Take this series down</button>}
      </div>
    </Sheet>
  );
}
