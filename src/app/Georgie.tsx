import { useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import type { Stats } from "../lib/home/goods";
import type { Look } from "../lib/home/shape";
import { change } from "./api";
import { Pick } from "./bits";
import type { Engine } from "./engine";
import { Habits } from "./Habits";
import { DustLine } from "./Roam";
import { DiaryCover } from "./Diary";
import { useSpot } from "./spot";
import { Growing } from "./Growing";
import { Album, Trips } from "./Trips";
import { Page } from "./Win";
import { Workshop } from "./Workshop";

type Tab = "dress" | "trips" | "skills" | "habits" | "cards";
/** Everything Georgie does: dress up, travel, get better at things, pick up habits, write home. */
export function Georgie({ bag, act: doIt, pour, diary, penned, ...w }: { /** Moon Dust on his antenna. */ pour(): void; /** His diary. */ diary(): void; penned: boolean; bag: Bag; act(a: Act): Promise<Gave | null>; look: Look; stats: Stats; onSaved(): Promise<void>; say: Engine["say"]; still: boolean }) {
  const [tab, setTab] = useState<Tab>(bag.trip ? "trips" : "dress");
  const [first, setFirst] = useState<"colours" | "pack" | "hat">("colours");
  useSpot(`mini.${tab}`);
  const { mini, kit } = w.look;
  // The pack he wears around the house looks as built up as it is, as soon as it is.
  const act = async (a: Act) => { const g = await doIt(a); if (g?.built === `pack:${kit.pack}` && kit.home) { await change({ look: w.look }); void w.onSaved(); } return g; };
  return (
    <>
      <div className="over"><Pick label="Georgie" value={tab} options={[["dress", "Dress up"], ["trips", "Trips"], ["skills", "Skills"], ["habits", "Habits"], ["cards", "Album"]]} onPick={(t) => { setFirst("colours"); setTab(t); }} /><div className="himrow">{!bag.trip && <DustLine fuel={bag.fuel} pour={pour} />}<button type="button" className="dibtn" onClick={diary}><DiaryCover mini={mini} /><b>Diary</b>{penned && <i aria-label="new" />}</button></div></div>
      {tab === "dress" ? <Workshop {...w} first={first} /> : <Page className="georgie">{tab === "trips" ? <Trips bag={bag} stats={w.stats} mini={mini} kit={kit} act={act} say={w.say} paint={() => { setFirst("pack"); setTab("dress"); }} dress={() => { setFirst("hat"); setTab("dress"); }} /> : tab === "cards" ? <Album bag={bag} mini={mini} kit={kit} toTrips={() => setTab("trips")} /> : tab === "habits" ? <Habits bag={bag} mini={mini} act={act} still={w.still} /> : <Growing bag={bag} mini={mini} act={act} still={w.still} />}</Page>}
    </>
  );
}
