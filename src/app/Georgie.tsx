import { useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import type { Stats } from "../lib/home/goods";
import type { Look } from "../lib/home/shape";
import { Pick } from "./bits";
import type { Engine } from "./engine";
import { useSpot } from "./spot";
import { Growing } from "./Growing";
import { Album, Trips } from "./Trips";
import { Page } from "./Win";
import { Workshop } from "./Workshop";

type Tab = "dress" | "trips" | "skills" | "cards";
/** Everything Georgie does: dress up, travel, get better at things, write home. */
export function Georgie({ bag, act, ...w }: { bag: Bag; act(a: Act): Promise<Gave | null>; look: Look; stats: Stats; dust: number; buy(id: string): Promise<boolean>; onSaved(): Promise<void>; say: Engine["say"]; still: boolean }) {
  const [tab, setTab] = useState<Tab>(bag.trip ? "trips" : "dress");
  const [first, setFirst] = useState<"colours" | "pack">("colours");
  useSpot(`mini.${tab}`);
  const { mini, kit } = w.look;
  return (
    <>
      <div className="over"><Pick label="Georgie" value={tab} options={[["dress", "Dress up"], ["trips", "Trips"], ["skills", "Skills"], ["cards", "Album"]]} onPick={(t) => { setFirst("colours"); setTab(t); }} /></div>
      {tab === "dress" ? <Workshop {...w} first={first} /> : <Page className="georgie">{tab === "trips" ? <Trips bag={bag} stats={w.stats} mini={mini} kit={kit} act={act} say={w.say} paint={() => { setFirst("pack"); setTab("dress"); }} /> : tab === "cards" ? <Album bag={bag} mini={mini} kit={kit} toTrips={() => setTab("trips")} /> : <Growing bag={bag} mini={mini} act={act} still={w.still} />}</Page>}
    </>
  );
}
