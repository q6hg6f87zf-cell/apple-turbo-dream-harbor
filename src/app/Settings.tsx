import { Support } from "./Support";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Home } from "../lib/home/shape";
import { countryName } from "../lib/home/places";
import { LANGS, type Lang, type Settings as Choices, type Widget, WIDGETS } from "../lib/home/settings";
import { change, door, isPractice, PRACTICE_CODE } from "./api";
import { Pick } from "./bits";
import { hush, hushed, onHush, speak, wake } from "./chirps";
import { DISCORD_INVITE } from "./content";
import type { Engine } from "./engine";
import { Box, Code, Lever } from "./fields";
import { keen, letHimFeel, stopFeeling, useSense } from "./motion";
import { ERRORS, MOON, pick } from "./voice";
import { Page } from "./Win";
import { pinNext } from "./WorldBits";

export const WIDGET_NAME: Record<Widget, [string, string]> = {
  today: ["Today", "Dust, eggs and what's waiting"], fire: ["Campfire", "The last thing somebody said"], next: ["Coming up", "The next birthday or event"],
  rank: ["Your spot", "Where you are in the Standings"], live: ["On the air", "Who's LIVE right now"], stars: ["Tonight's moon", "And your sign"], goal: ["Saving up", "What you're saving for in the Store"],
};
export function WidgetPicker({ on, set }: { on: Widget[]; set(w: Widget[]): void }) {
  return <div className="wpick">{WIDGETS.map((w) => <Lever key={w} on={on.includes(w)} flip={(v) => set(v ? [...on, w] : on.filter((x) => x !== w))}><b>{WIDGET_NAME[w][0]}</b><small>{WIDGET_NAME[w][1]}</small></Lever>)}</div>;
}

export function Settings({ go, onWallpaper, home, widgets, setWidgets, resetHome, still, pause, refresh, say }: { go(p: string): void; onWallpaper(): void; home: Extract<Home, { state: "in" }>; widgets: Widget[]; setWidgets(w: Widget[]): void; resetHome(): void; still: boolean; pause(): void; refresh(): Promise<void>; say: Engine["say"] }) {
  const [sure, setSure] = useState("");
  const [trouble, setTrouble] = useState(false);
  const save = async (body: object, line: string) => {
    const r = await change(body);
    setTrouble(!r.ok);
    if (r.ok && line) say(line, "nod");
    await refresh();
  };
  const set = (s: Partial<Choices>, line: string) => save({ settings: s }, line);
  const p = home.profile;
  return (
    <Page className="settings">
      <h3>Language</h3>
      <div translate="no"><Pick label="Language" value={home.settings.lang} options={Object.entries(LANGS) as [Lang, string][]} onPick={(lang) => void set({ lang }, "")} /></div>
      <p className="fine">Tyrone answers you in it too. What people write stays exactly as they wrote it.</p>
      <h3>Wallpaper and icons</h3>
      <button className="b sec wide-b lookdoor" onClick={onWallpaper}><img src="/camp/looks.webp" alt="" /><span><b>Change how it looks</b><small>Wallpapers, app icons and the colour you talk in</small></span></button>
      <h3>Home screen</h3>
      <WidgetPicker on={widgets} set={setWidgets} />
      <p className="fine">Hold any app on the home screen to move it, or drop one on another to make a folder.</p>
      <div className="stack"><button className="b sec" onClick={() => { if (sure !== "home") return setSure("home"); setSure(""); resetHome(); say("Back to how it came, partner.", "nod"); }}>{sure === "home" ? "Put every app back?" : "Reset my home screen"}</button></div>
      <Lever on={!still} flip={pause}>Moving background</Lever>
      <Lever on={home.settings.roam} flip={(roam) => void set({ roam }, roam ? "He's out, partner. Mind your apps." : "He'll stay in his playground, partner.")}>Georgie on my home screen</Lever>
      {home.settings.roam && <Lever on={home.settings.drops} flip={(drops) => void set({ drops }, drops ? "Door's open, partner. Folks can send theirs over." : "Nobody's will drop in, partner.")}>Other people's Georgies can drop by</Lever>}
      {home.settings.roam && <Feels />}
      <GeorgieSounds />
      <h3>Tyrone</h3>
      <Lever on={home.settings.cheer} flip={(cheer) => void set({ cheer }, cheer ? "I'll make a fuss, partner." : "Quiet as a mouse, partner.")}>Celebrate my milestones at the campfire</Lever>
      <Lever on={home.settings.remember} flip={(remember) => void set({ remember }, remember ? "I'll keep notes, partner." : "Pencil's down, partner.")}>Tyrone can add to my memory</Lever>
      <h3>What others see</h3>
      <Lever on={home.settings.asks} flip={(asks) => void set({ asks }, asks ? "Folks can ask, partner." : "Nobody can ask, partner. You still can.")}>People can ask to be friends</Lever>
      <Lever on={home.settings.glow} flip={(glow) => void set({ glow }, glow ? "They'll see your lantern, partner." : "Your lantern's turned down, partner.")}>Friends can see when I'm on</Lever>
      <Lever on={home.settings.pms} flip={(pms) => void set({ pms }, pms ? "The mail's running, partner." : "No more mail, partner.")}>Friends can message me</Lever>
      {home.settings.pms && <Lever on={home.settings.receipts} flip={(receipts) => void set({ receipts }, receipts ? "They'll know when you've read it, partner." : "Nobody will know, and you won't either.")}>Friends can see when I've read a message</Lever>}
      <Lever on={!home.hidden} flip={(on) => void save({ hidden: !on }, on ? pick("show", MOON.show) : pick("hide", MOON.hide))}>My name on the boards and in LIVE receipts</Lever>
      {home.hidden && <p className="fine">You keep your place, but others see “A quiet star”.</p>}
      <Lever on={p.map === "on"} flip={(on) => void save({ profile: { map: on ? "on" : "off" } }, on ? pick("light", MOON.light) : "Lights out, partner. You're off the map.")}>My light on the world map</Lever>
      <p className="fine">{p.map !== "on" ? "Nobody can see where you are." : p.pin ? "It's on your real spot, to about a kilometre. The whole squad can see it." : `It sits at a random spot in ${p.show.includes("region") && p.region ? p.region : countryName(p.country)}. Nobody can tell from it where you really are.`}</p>
      {p.map === "on" && <div className="row2">{p.pin && <button className="b sec" onClick={() => void save({ profile: { pin: null } }, "Pin's out, partner. You're a random spot again.")}>Take my pin out</button>}<button className="b sec" onClick={() => { pinNext(); go("world"); }}>{p.pin ? "Move my pin" : "Pin my real spot"}</button></div>}
      {trouble && <p className="trouble" role="alert">That didn't save, so nothing has changed. Try again in a moment.</p>}
      <h3>Email and password</h3>
      <Keys home={home} refresh={refresh} say={say} />
      <h3>Account</h3>
      {isPractice() && <div className="practice"><p>Practice copy. See it the way you will as the owner: the desk, official draws, the ring uploader and egg drops.</p><Lever on={home.owner} flip={(on) => void save({ owner: on }, on ? "Evenin', boss." : "Back to being one of the crowd, partner.")}>Try it as Brent</Lever></div>}
      <div className="stack">
        {DISCORD_INVITE && <a className="b sec" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">The old Discord</a>}
        {!home.discord && !isPractice() && <a className="b sec" href="/api/discord/start">Link my Discord</a>}
        <button className="b sec" onClick={async () => { await door({ do: "leave" }); location.replace("/"); }}>Log out</button>
        <button className="b sec bad" onClick={async () => { if (sure !== "leave") return setSure("leave"); await change({ leave: "for good" }); await door({ do: "leave" }); location.replace("/"); }}>{sure === "leave" ? "Delete everything, for good?" : "Delete my account"}</button>
      </div>
      <Support />
      <p className="fine mid"><a href="/privacy">House rules and privacy</a></p>
      <Version />
    </Page>
  );
}
/** Where codes and alerts can reach them, and how they get back in. */
function Keys({ home, refresh, say }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"] }) {
  const { mail } = home;
  const [open, setOpen] = useState<"" | "mail" | "code" | "pass">("");
  const [f, setF] = useState({ mail: "", was: "", next: "", code: "" });
  const [note, setNote] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const turn = (o: typeof open) => { setOpen(o === open ? "" : o); setNote(""); setF({ mail: "", was: "", next: "", code: "" }); };
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setNote("");
    const r = await change(open === "mail" ? { mail: f.mail || mail.to, was: f.was } : open === "code" ? { mailcode: f.code } : { password: f.next, was: f.was });
    setBusy(false);
    if (!r.ok) return setNote(r.error === "no match" ? "That isn't your password, partner." : (ERRORS[r.error] ?? ERRORS.unavailable));
    if (open === "mail") { await refresh(); setF({ mail: "", was: "", next: "", code: "" }); return setOpen("code"); }
    if (open === "pass") setKey(String(r.key ?? ""));
    else say("Address checked, partner. That's you alright.", "cheer");
    setOpen("");
    await refresh();
  };
  return (
    <>
      {mail.to ? <p className="fine"><b translate="no">{mail.to}</b> <span>{mail.ok ? "is checked and yours." : mail.on ? "hasn't been checked yet." : "is what you log in with."}</span></p> : <p className="fine">You come in with Discord. Add an email and a password if you'd like a second way in.</p>}
      {isPractice() && open === "code" && <p className="practice">Nothing's really sent from the practice copy. The code is <b>{PRACTICE_CODE}</b>.</p>}
      {open && (
        <form className="rows" onSubmit={(e: FormEvent) => void go(e)}>
          {open === "mail" && <Box label="Email" type="email" value={f.mail || (mail.ok ? "" : mail.to)} onChange={set("mail")} autoComplete="email" autoCapitalize="none" required />}
          {(open === "pass" || (open === "mail" && mail.ok)) && home.password && <Box label="Your password now" type="password" value={f.was} onChange={set("was")} autoComplete="current-password" required />}
          {open === "pass" && <Box label="New password" type="password" value={f.next} onChange={set("next")} autoComplete="new-password" minLength={8} required />}
          {open === "code" && <><p className="fine">I sent a code to <b translate="no">{mail.to}</b>. Look in the junk folder too.</p><Code value={f.code} onChange={set("code")} /></>}
          <button className="b pri" disabled={busy}>{busy ? "One moment" : open === "mail" ? "Send me a code" : open === "code" ? "That's the code" : "Change my password"}</button>
        </form>
      )}
      {note && <p className="trouble" role="alert">{note}</p>}
      {key && <div className="rows"><p>Your password's changed and your other devices are logged out. This is your new spare key. The old one won't work, and I can't show this twice.</p><p className="readout key"><span translate="no">{key}</span></p><button className="b sec" onClick={() => setKey("")}>I've put it somewhere safe</button></div>}
      <div className="stack">
        {mail.on && <button className="b sec" onClick={() => turn("mail")}>{open === "mail" ? "Never mind" : !mail.to ? "Add an email" : mail.ok ? "Change my email" : "Check my email"}</button>}
        {(mail.to || home.password) && <button className="b sec" onClick={() => turn("pass")}>{open === "pass" ? "Never mind" : home.password ? "Change my password" : "Set a password"}</button>}
      </div>
    </>
  );
}
function Version() {
  const [v, setV] = useState("");
  useEffect(() => { void import("./api").then((a) => a.getNow()).then((n) => setV(n?.v.slice(0, 7) ?? "")); }, []);
  return v ? <p className="fine mid">Version <span translate="no">{v}</span></p> : null;
}
function GeorgieSounds() {
  const quiet = useSyncExternalStore(onHush, hushed, () => false);
  return <Lever on={!quiet} flip={(on) => { wake(); hush(!on); if (on) speak("hello"); }}>Georgie makes sounds</Lever>;
}
/** Only on something that can tell which way up it is. */
function Feels() {
  const s = useSense();
  if (s === "none") return null;
  return <Lever on={s === "on" || (s === "ask" && keen())} flip={(on) => { if (on) void letHimFeel(); else stopFeeling(); }}>Georgie feels my phone move</Lever>;
}
