import { useState } from "react";
import type { Bag } from "../lib/home/bag";
import { legOf, nextStop, openTo } from "../lib/home/journey";
import type { Kit, Mini } from "../lib/home/shape";
import { placeName } from "../lib/home/trips";
import { speak } from "./chirps";
import { Lever } from "./fields";
import { Road } from "./Road";
import { hearPlace, Why } from "./Trips";

/** Brent can look at every place there is. It's kept on his phone, and it only opens them for him. */
const ALL = "boss-map";
export const wasAll = () => { try { return localStorage.getItem(ALL) === "1"; } catch { return false; } };
const keepAll = (on: boolean) => { try { localStorage.setItem(ALL, on ? "1" : ""); } catch { /* A private window. */ } };

/** The map and the story. Pick a place and he's packing for it. */
export function Journey({ bag, mini, kit, owner, all, setAll, to, out, choose }: { bag: Bag; mini: Mini; kit: Kit; owner: boolean; all: boolean; setAll(on: boolean): void; /** Where he's headed, or where he is. */ to: string; out: boolean; choose(id: string): void }) {
  const [at, setAt] = useState(to);
  return (
    <>
      <Road key={`${bag.trips}-${legOf(at).n}`} {...{ bag, all, to: at, mini, kit }} pick={(id) => { setAt(id); hearPlace(id); setTimeout(() => speak("look"), 260); }} story={<Why place={at} been={bag.been} />} />
      {owner && <div className="bossmap"><Lever on={all} flip={(on) => { setAll(on); keepAll(on); if (!on && !openTo(at, bag.been)) setAt(nextStop(bag.been) ?? "moon"); }}>Open every place, just for me</Lever><p className="fine">Everybody else goes one letter at a time.</p></div>}
      <div className="hqfoot">{out ? <p>He's out just now. Pick the next one when he's home.</p> : <button className="b pri" onClick={() => choose(at)}>{`Pack for: ${placeName(at)}`}</button>}</div>
    </>
  );
}
