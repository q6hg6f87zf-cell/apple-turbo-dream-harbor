import { useEffect, useState } from "react";
import type { Home } from "../lib/home/shape";
import { countryName } from "../lib/home/places";
import { LANGS, type Lang, type Settings as Choices, type Widget, WIDGETS } from "../lib/home/settings";
import { change, door, isPractice } from "./api";
import { Pick } from "./bits";
import { DISCORD_INVITE } from "./content";
import type { Engine } from "./engine";
import { Lever } from "./fields";
import { MOON, pick } from "./voice";
import { Page } from "./Win";

export const WIDGET_NAME: Record<Widget, [string, string]> = {
  today: ["Today", "Dust, eggs and what's waiting"], fire: ["Campfire", "The last thing somebody said"], next: ["Coming up", "The next birthday or event"],
  rank: ["Your spot", "Where you are in the Standings"], live: ["On the air", "Who's LIVE right now"], stars: ["Tonight's moon", "And your sign"],
};
export function WidgetPicker({ on, set }: { on: Widget[]; set(w: Widget[]): void }) {
  return <div className="wpick">{WIDGETS.map((w) => <Lever key={w} on={on.includes(w)} flip={(v) => set(v ? [...on, w] : on.filter((x) => x !== w))}><b>{WIDGET_NAME[w][0]}</b><small>{WIDGET_NAME[w][1]}</small></Lever>)}</div>;
}

export function Settings({ home, widgets, setWidgets, resetHome, still, pause, refresh, say }: { home: Extract<Home, { state: "in" }>; widgets: Widget[]; setWidgets(w: Widget[]): void; resetHome(): void; still: boolean; pause(): void; refresh(): Promise<void>; say: Engine["say"] }) {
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
      <h3>Home screen</h3>
      <WidgetPicker on={widgets} set={setWidgets} />
      <p className="fine">Hold any app on the home screen to move it, or drop one on another to make a folder.</p>
      <div className="stack"><button className="b sec" onClick={() => { if (sure !== "home") return setSure("home"); setSure(""); resetHome(); say("Back to how it came, partner.", "nod"); }}>{sure === "home" ? "Put every app back?" : "Reset my home screen"}</button></div>
      <Lever on={!still} flip={pause}>Moving background</Lever>
      <h3>Tyrone</h3>
      <Lever on={home.settings.cheer} flip={(cheer) => void set({ cheer }, cheer ? "I'll make a fuss, partner." : "Quiet as a mouse, partner.")}>Celebrate my milestones at the campfire</Lever>
      <Lever on={home.settings.remember} flip={(remember) => void set({ remember }, remember ? "I'll keep notes, partner." : "Pencil's down, partner.")}>Tyrone can add to my memory</Lever>
      <h3>What others see</h3>
      <Lever on={!home.hidden} flip={(on) => void save({ hidden: !on }, on ? pick("show", MOON.show) : pick("hide", MOON.hide))}>My name on the boards and in LIVE receipts</Lever>
      <Lever on={p.map === "on"} flip={(on) => void save({ profile: { map: on ? "on" : "off" } }, on ? pick("light", MOON.light) : "Lights out, partner. You're off the map.")}>My light on the world map</Lever>
      <p className="fine">{home.hidden ? "You keep your place, but others see \u201cA quiet star\u201d." : <>Your light sits near {p.show.includes("city") && p.city ? "your town" : p.show.includes("region") && p.region ? p.region : countryName(p.country)}, never on your street.</>}</p>
      {trouble && <p className="trouble" role="alert">That didn't save, so nothing has changed. Try again in a moment.</p>}
      <h3>Account</h3>
      {isPractice() && <div className="practice"><p>Practice copy. See it the way you will as the owner: the desk, official draws, the ring uploader and egg drops.</p><Lever on={home.owner} flip={(on) => void save({ owner: on }, on ? "Evenin', boss." : "Back to being one of the crowd, partner.")}>Try it as Brent</Lever></div>}
      <div className="stack">
        {DISCORD_INVITE && <a className="b sec" href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">The old Discord</a>}
        {!home.discord && !isPractice() && <a className="b sec" href="/api/discord/start">Link my Discord</a>}
        <button className="b sec" onClick={async () => { await door({ do: "leave" }); location.replace("/"); }}>Log out</button>
        <button className="b sec bad" onClick={async () => { if (sure !== "leave") return setSure("leave"); await change({ leave: "for good" }); await door({ do: "leave" }); location.replace("/"); }}>{sure === "leave" ? "Delete everything, for good?" : "Delete my account"}</button>
      </div>
      <Version />
    </Page>
  );
}
function Version() {
  const [v, setV] = useState("");
  useEffect(() => { void import("./api").then((a) => a.getNow()).then((n) => setV(n?.v.slice(0, 7) ?? "")); }, []);
  return v ? <p className="fine mid">Version <span translate="no">{v}</span></p> : null;
}
