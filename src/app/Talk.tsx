import { memo, type ReactNode, type RefObject } from "react";
import { doorAt, atsIn } from "../lib/home/doors";
import { lone, type Said, type Someone } from "../lib/home/fire";
import type { Mark } from "../lib/home/marks";
import type { Plan } from "../lib/home/plans";
import { headline } from "../lib/home/rooms";
import { mediaUrl } from "./api";
import { Face, Icon, plate } from "./bits";
import { DoorCards, DoorWord, type Art } from "./Doors";
import { besideCard, insideOf } from "../lib/home/links";
import { LinkBox } from "./LinkCards";
import { dye, RoleTag } from "./Looks";
import { calm, Chips } from "./Marks";
import { Places } from "./Places";
import { Things } from "./Pack";
import { dated, PlanCard } from "./Plan";
import { CheerCard, GifPic, PollCard } from "./share";
import { useChat } from "./chats";
import { buzz } from "./sound";

/** One message at the campfire, and what fingers do to it. */
const NAMED = /((?:^|[^\p{L}\p{N}@])@?tyrone(?:bot)?(?![\p{L}\p{N}]))|(@[a-z0-9_]{3,20})|((?:https?:\/\/)?(?:[\w-]+\.)*(?:tiktok\.com|youtube\.com|youtu\.be|spotify\.com|thehollowrealm\.com)[^\s]*)/giu;
/** Their words, with names you can tap and links that work. Everything else is left exactly as typed. */
export function Text({ body, go, art, names, me }: { body: string; go(p: string): void; art: Art; /** What people we can see are called, by username. */ names: Map<string, string>; me: string }) {
  if (lone(body)) return <p translate="no" className="cfbig">{body}</p>;
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of body.matchAll(NAMED)) {
    const i = m.index;
    if (i > at) out.push(body.slice(at, i));
    if (m[1]) { const lead = /^[^\p{L}@]/u.test(m[1]) ? m[1][0] : ""; out.push(lead, <b key={i} className="ty">{m[1].slice(lead.length)}</b>); }
    else if (m[2]) {
      const u = m[2].slice(1).toLowerCase();
      const d = doorAt(u);
      out.push(d ? <DoorWord key={i} d={d} art={art} go={go} /> : <button key={i} className={u === me ? "atname you" : "atname"} onClick={() => go(`@${u}`)}>@{names.get(u) ?? m[2].slice(1)}</button>);
    }
    else if (insideOf(m[3])) {
      // Somewhere on this site opens right here, without leaving the campfire behind in another tab.
      const p = insideOf(m[3])!;
      const d = p.startsWith("@") ? null : doorAt(p);
      out.push(d ? <DoorWord key={i} d={d} art={art} go={go} /> : p.startsWith("@") ? <button key={i} className="atname" onClick={() => go(p)}>@{names.get(p.slice(1)) ?? p.slice(1)}</button> : <button key={i} className="atname" translate="yes" onClick={() => go("home")}>Moon Squad</button>);
    }
    else out.push(<a key={i} href={/^https?:/i.test(m[3]) ? m[3] : `https://${m[3]}`} target="_blank" rel="noopener noreferrer nofollow">{m[3].replace(/^https?:\/\/(www\.)?/i, "")}</a>);
    at = i + m[0].length;
  }
  out.push(body.slice(at));
  return <p translate="no">{out}</p>;
}
/** An update: what it's called, if its first line's a title, and the rest of it. */
export function Post({ body, children }: { body: string; /** The rest, drawn some other way. */ children?(rest: string): ReactNode }) {
  const [title, rest] = headline(body);
  return <>{title && <h4 translate="no">{title}</h4>}{children ? children(rest) : <p translate="no">{rest}</p>}</>;
}
/** Enough of what's being answered to know which one it was. */
export const brief = (s: string) => (s ? (s.length > 96 ? `${[...s].slice(0, 90).join("").trimEnd()}…` : s) : "…");
export const clock = (iso: string) => new Date(iso).toLocaleTimeString(document.documentElement.lang || [], { hour: "numeric", minute: "2-digit" });

/** Somebody coming, going, or changing something in a group. */
export function DidLine({ s, jump }: { s: Pick<Said, "did" | "mine" | "from">; /** To the plan it's about, if that's what it is. */ jump?(id: number): void }) {
  const d = s.did!;
  const by = s.mine ? <span>You</span> : <span translate="no">{s.from?.name}</span>;
  const who = <span translate="no">{(d.who ?? []).join(", ")}</span>;
  if (d.k === "made") return <>{by} <span>started the group</span></>;
  if (d.k === "in") return <>{by} <span>added</span> {who}</>;
  if (d.k === "left") return <>{by} <span>left</span></>;
  if (d.k === "out") return <>{by} <span>took out</span> {who}</>;
  if (d.k === "back") return <>{by} <span>changed the background</span></>;
  const see = jump && d.say ? <button type="button" onClick={() => jump(d.say!)}>See it</button> : null;
  if (d.k === "moved") return <>{by} <span>moved the plan to</span> <span translate="no">{d.at && dated(d.at)}</span>{see}</>;
  if (d.k === "off") return <>{by} <span>called off the plan</span>{see}</>;
  return d.what ? <>{by} <span>named the group</span> <span translate="no">{d.what}</span></> : <>{by} <span>took the name off the group</span></>;
}
/** A plan, in a group. */
function GroupPlan({ s, p, me, folk, still, again }: { s: Said; p: Plan; me: string; folk: Record<string, Someone>; still: boolean; again(): void }) {
  const { act, people } = useChat();
  return <PlanCard id={s.id} p={p} what={s.body} me={me} mine={s.mine} by={s.from?.name ?? ""} people={folk} all={people} still={still} act={act} again={again} />;
}
/** Everything a message can ask the page to do. It never changes, so a message is only drawn again when it does. */
export type Hub = { go(p: string): void; jump(id: number): void; mark(s: Said, k: Mark): void; who(id: number, k?: Mark): void; lift(id: number, /** The finger that did it is still down. */ down?: boolean): void; reply(s: Said): void; talk(id: number): void; again(): void; wave(s: Said): void; hide(id: number): void };
type Props = { s: Said; hub: Hub; /** Straight after something else of theirs. */ run: boolean; /** Nothing of theirs comes straight after. */ last: boolean; glow: boolean; me: string; owner: boolean; art: Art; live: boolean; still: boolean; names: Map<string, string>; folk: Record<string, Someone>; tongue?: { text: string; note: string }; /** In a conversation by itself there's no need to say what it answers, when that's the one above. */ bare?: boolean; /** It's in a conversation by itself already. */ alone?: boolean; /** In the updates, where what Brent says is a card of its own. */ news?: boolean; /** They can't answer here. */ hush?: boolean };
export const Line = memo(function Line({ s, hub, run, last, glow, me, owner, art, live, still, names, folk, tongue, bare, alone, news, hush }: Props) {
  const post = Boolean(news && s.from?.owner && !s.gone);
  const chips = !s.gone && <Chips marks={s.marks} fans={s.fans} folk={folk} onMark={(k) => hub.mark(s, k)} onWho={(k) => hub.who(s.id, k)} />;
  const kids = !s.gone && !alone && (s.kids ?? 0) > 1 && <button type="button" className="cfkids" onClick={() => hub.talk(s.id)}><Icon d="M4 5h16v11H11l-4 4v-4H4z" /><span>{`${s.kids} replies`}</span></button>;
  const side = !s.gone && !s.thinking && <span className="cfside"><button type="button" aria-label="React" onClick={() => hub.lift(s.id)}><Icon d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.500 14c.8 1.300 2 2 3.500 2s2.700-.7 3.500-2M9 9.500h.01M15 9.500h.01" /></button>{!hush && <button type="button" aria-label="Reply" onClick={() => hub.reply(s)}><Icon d="M10 7L4 12l6 5M4.500 12H14c3.500 0 6 2 6 6" /></button>}</span>;
  if (s.event && !s.gone) return (
    <div id={`s${s.id}`} className={`wrap${glow ? " glow" : ""}`}>
      <article className="msg event" data-say={s.id}>
        <CheerCard e={s.event} body={s.body} go={hub.go} mini={s.event.u ? folk[s.event.u]?.mini ?? s.event.mini : s.event.mini} wave={s.event.u && s.event.u !== me ? () => hub.wave(s) : undefined} />
        <button className="tap2" aria-label="React" onClick={(e: { detail: number }) => { if (!e.detail) hub.lift(s.id); }}><Icon d="M12 20s-7-4.4-7-9.6A4 4 0 0 1 12 8a4 4 0 0 1 7 2.4c0 5.2-7 9.6-7 9.6z" /></button>
        {chips}{kids}
      </article>
    </div>
  );
  if (s.did) return <p id={`s${s.id}`} className="ltdid"><DidLine s={s} jump={hub.jump} /></p>;
  const bare2 = !s.gone && !post && (s.sticker || (s.gif && !s.body) || (!s.media && !s.poll && !s.plan && !s.thinking && !s.re && lone(s.body)));
  return (
    <div id={`s${s.id}`} className={`wrap${glow ? " glow" : ""}`}>
      <article data-say={s.gone || s.thinking ? undefined : s.id} style={!post && (s.mine || s.from) ? dye(s.from?.bubble) : undefined} className={post ? "msg ltpost" : `msg${s.from?.bubble ? " dyed" : ""}${bare2 ? " stick" : ""}${s.plan && !s.gone ? " mp-say" : ""}${s.mine ? " own" : ""}${run ? " run" : ""}${s.from ? "" : " tyrone"}${!s.mine && !s.gone && (atsIn(s.body).includes(me)) ? " tome" : ""}`}>
        {!s.mine && !post && <button className="who" tabIndex={run ? -1 : 0} onClick={() => hub.go(`@${s.from?.u ?? "tyrone"}`)} aria-label={s.from?.name ?? "Tyrone"}>{!run && <Face u={s.from?.u ?? "tyrone"} face={s.from?.face} mini={s.from?.mini} />}</button>}
        <div className="bub">
          {post ? <header><button type="button" onClick={() => hub.go(`@${s.from!.u}`)}><Face u={s.from!.u} face={s.from!.face} mini={s.from!.mini} /><b translate="no" className={plate(s.from!.ink, s.from!.mini)}>{s.from!.name}</b></button><em className="role founder">Founder</em><time translate="no">{clock(s.at)}</time></header> : !run && !s.mine && <header><b translate="no" className={s.from ? plate(s.from.ink, s.from.mini) : "k-mint"}>{s.from?.name ?? "Tyrone"}</b>{s.from?.owner ? <em className="role founder">Founder</em> : s.from?.role && <RoleTag n={s.from.role.n} c={s.from.role.c} />}{!s.from && <em>Steward</em>}<time translate="no">{clock(s.at)}</time></header>}
          {s.re && !bare && <button className="re" onClick={() => hub.jump(s.re!.id)}><b translate="no">{s.re.name}</b> <span translate="no">{brief(s.re.body)}</span></button>}
          {s.gone ? <p className="soft">Taken down.</p> : s.thinking ? <div className="wait" aria-label="Tyrone is thinking"><i /><i /><i /></div> : <button className="tap" aria-label="Reply, react or report" onClick={(e: { detail: number }) => { if (!e.detail) hub.lift(s.id); }} />}
          {!s.gone && s.media && <Things list={s.pack ?? [s.media]} name={s.from?.name ?? "Tyrone"} seed={s.id} />}
          {!s.gone && s.sticker && <img className="stk" src={mediaUrl(s.sticker.media)} alt={s.sticker.name} loading="lazy" />}
          {!s.gone && s.gif && <GifPic g={s.gif} still={still} />}
          {!s.gone && s.poll && <PollCard p={s.poll} mine={s.mine || owner} again={hub.again} />}
          {!s.gone && s.plan && <GroupPlan s={s} p={s.plan} me={me} folk={folk} still={still} again={hub.again} />}
          {!s.gone && !s.thinking && s.body && !s.plan && (!s.link || besideCard(s.body)) && (post ? <Post body={s.link ? besideCard(s.body) : s.body}>{(rest) => <Text body={rest} go={hub.go} art={art} names={names} me={me} />}</Post> : <Text body={s.link ? besideCard(s.body) : s.body} go={hub.go} art={art} names={names} me={me} />)}
          {!s.gone && !s.thinking && s.body && !s.plan && <DoorCards body={s.body} art={art} go={hub.go} live={live} />}
          {!s.gone && s.link && !s.plan && <LinkBox key={s.link.url} l={s.link} />}
          {!s.gone && s.places && <Places from={s.places} />}
          {tongue && !s.gone && <div className="intongue" role="status">{tongue.text ? <p translate="no">{tongue.text}</p> : <p>{tongue.note}</p>}<small>{tongue.text ? "Translated by Tyrone" : ""}</small><button onClick={() => hub.hide(s.id)}>Hide</button></div>}
          {s.edited && !s.gone && !s.plan && <small className="fixed">Edited</small>}
          {chips}
          {side}
        </div>
        {(kids || (s.mine && last && !s.gone && !post)) && <div className="cffoot">{kids}{s.mine && last && !s.gone && !post && <time className="cfwhen" translate="no">{clock(s.at)}</time>}</div>}
      </article>
    </div>
  );
});

const HOLD = 380;
const DOUBLE = 260;
const FAR = 52;
/**
 * One set of ears for the whole list: hold or tap brings a message up, two quick taps love it, and dragging it to the right answers it.
 * Anything with a job of its own in a message (a link, a picture, a poll) still does it with a tap.
 */
export function touches(list: HTMLElement, hub: RefObject<{ lift(id: number, down?: boolean): void; love(id: number): void; answer(id: number): void }>): () => void {
  let g: { id: number; el: HTMLElement; x: number; y: number; how: "" | "swipe" | "held" | "no"; far: boolean; own: boolean } | null = null;
  let hold: ReturnType<typeof setTimeout> | undefined;
  let one: { id: number; t: number; timer: ReturnType<typeof setTimeout> } | null = null;
  let quiet = 0;
  const off = new AbortController();
  const sig = { signal: off.signal };
  /** The message under a finger. A sheet opened from one isn't part of it, wherever it sits in the page. */
  const said = (t: Element) => { const el = t.closest<HTMLElement>("dialog,[data-say]"); return el?.dataset.say ? el : null; };
  const settle = (el: HTMLElement) => { const from = el.style.transform; el.style.transform = ""; el.classList.remove("cfpull", "cffar"); if (from && !calm()) el.animate([{ transform: from }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,1.3,.4,1)" }); };
  const drop = () => { clearTimeout(hold); if (g?.how === "swipe") settle(g.el); g?.el.classList.remove("cfpress"); g = null; };
  list.addEventListener("pointerdown", (e) => {
    drop();
    const t = e.target as Element;
    const el = said(t);
    if (!el || e.button || !e.isPrimary || t.closest(".cfchips,.cfside,.cfkids,.who,input,textarea,audio,video")) return;
    const job = t.closest("a,button:not(.tap):not(.tap2):not(.lttap)");
    g = { id: Number(el.dataset.say), el, x: e.clientX, y: e.clientY, how: "", far: false, own: Boolean(job) };
    if (e.pointerType !== "mouse") { el.classList.add("cfpress"); hold = setTimeout(() => { if (!g || g.how) return; g.how = "held"; quiet = performance.now(); g.el.classList.remove("cfpress"); buzz(14); hub.current!.lift(g.id, true); }, HOLD); }
  }, sig);
  list.addEventListener("pointermove", (e) => {
    if (!g || g.how === "held" || g.how === "no") return;
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (!g.how) {
      if (Math.hypot(dx, dy) < 9) return;
      clearTimeout(hold);
      g.el.classList.remove("cfpress");
      // The left edge of the glass belongs to the phone.
      if (e.pointerType === "mouse" || "hush" in list.dataset || dx < 0 || Math.abs(dx) < Math.abs(dy) * 1.3 || g.x < 24) { g.how = "no"; return; }
      g.how = "swipe";
      g.el.classList.add("cfpull");
      try { list.setPointerCapture(e.pointerId); } catch { /* A finger that's gone already. */ }
    }
    const k = Math.max(0, dx - 9);
    const at = k < FAR ? k : FAR + (k - FAR) * 0.22;
    g.el.style.transform = `translateX(${at}px)`;
    if (k >= FAR !== g.far) { g.far = k >= FAR; g.el.classList.toggle("cffar", g.far); if (g.far) buzz(10); }
  }, sig);
  list.addEventListener("pointerup", () => {
    const was = g;
    if (!was) return;
    drop();
    if (was.how === "swipe") { quiet = performance.now(); if (was.far) hub.current!.answer(was.id); return; }
    if (was.how || was.own) return;
    if (one?.id === was.id && performance.now() - one.t < DOUBLE) { clearTimeout(one.timer); one = null; return hub.current!.love(was.id); }
    clearTimeout(one?.timer);
    const id = was.id;
    one = { id, t: performance.now(), timer: setTimeout(() => { one = null; hub.current!.lift(id); }, DOUBLE) };
  }, sig);
  list.addEventListener("pointercancel", drop, sig);
  // Once it's been lifted, that finger's choosing something, not scrolling.
  list.addEventListener("touchmove", (e) => { if (g?.how === "held" && e.cancelable) e.preventDefault(); }, { ...sig, passive: false });
  // Letting go after a hold or a drag isn't a tap on whatever's underneath.
  list.addEventListener("click", (e) => { if (e.detail && performance.now() - quiet < 700) { e.preventDefault(); e.stopPropagation(); } }, { ...sig, capture: true });
  list.addEventListener("contextmenu", (e) => { const el = said(e.target as Element); if (!el || (e.target as Element).closest("a")) return; e.preventDefault(); if (performance.now() - quiet > 700) { clearTimeout(hold); quiet = performance.now(); hub.current!.lift(Number(el.dataset.say)); } }, sig);
  return () => { clearTimeout(hold); clearTimeout(one?.timer); off.abort(); };
}
