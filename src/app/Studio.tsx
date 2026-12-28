import { useState } from "react";
import { CARD_SLOTS, inSlot, item, owns, SLOT_NAME, toGet, type CardSlot, type Stats } from "../lib/home/goods";
import type { Card, Chart, Look, Standing } from "../lib/home/shape";
import { change } from "./api";
import { Fold, Pick } from "./bits";
import { Flow, PhaseCard, SquadCard } from "./cards";
import type { Engine } from "./engine";
import { PHASES } from "./rank";
import { MOON, pick } from "./voice";
import { Page } from "./Win";
import { Price } from "./Workshop";

/** Your squad card, and everything you can put on it. */
export function Studio({ look, name, birthday, stars, seed, standing, stats, dust, buy, onSaved, say, go }: { look: Look; name: string; birthday: { month: number; day: number } | null; stars: Chart | null; seed: string; standing: Standing | null; stats: Stats; dust: number; buy(id: string): Promise<boolean>; onSaved(): Promise<void>; say: Engine["say"]; go(p: string): void }) {
  const [card, setCard] = useState<Card>(look.card);
  const [tab, setTab] = useState<CardSlot>("frame");
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const locked = CARD_SLOTS.map((k) => `${k}:${card[k]}`).filter((id) => !owns(id, stats)).at(-1);
  const same = JSON.stringify(card) === JSON.stringify(look.card);
  const save = async () => {
    setBusy(true);
    const r = await change({ look: { ...look, card } });
    setBusy(false);
    setStuck(!r.ok);
    if (!r.ok) return;
    say(pick("card", MOON.card), "cheer");
    await onSaved();
  };
  return (
    <Page className="cards">
      <div className="bench">
        <div className="mine"><SquadCard spin name={name} look={{ ...look, card }} standing={standing} seed={seed} birthday={birthday} stars={stars} /></div>
        <div>
          <Pick label="Part of the card" value={tab} options={CARD_SLOTS.map((s) => [s, SLOT_NAME[s]])} onPick={setTab} />
          <div className={`racks s-${tab}`}>
            {inSlot(tab).map((g) => {
              const id = g.id.split(":")[1];
              const got = owns(g.id, stats);
              const way = toGet(g, stats);
              return (
                <button key={g.id} className={got ? undefined : "locked"} aria-pressed={card[tab] === id} onClick={() => setCard({ ...card, [tab]: id })}>
                  {tab !== "title" && <i className={`swatch ${tab === "frame" ? `fr-${id}` : tab === "foil" ? `fo-${id}` : `sc-${id}`}`}>{tab === "foil" && <u className="foil" />}</i>}
                  <b>{g.name}</b>{!got && <small>{g.need.dust !== undefined ? `${g.need.dust} dust` : way.how}</small>}
                  {!got && way.done > 0 && way.done < 1 && <i className="far"><u style={{ width: `${way.done * 100}%` }} /></i>}
                </button>
              );
            })}
          </div>
          {locked ? <Price g={item(locked)!} stats={stats} dust={dust} busy={busy} buy={async (id) => { setBusy(true); await buy(id); setBusy(false); }} /> : <button className="b pri wide-b" disabled={same || busy} onClick={() => void save()}>{busy ? "Pressing it" : same ? "This is your card" : "Save my card"}</button>}
          {stuck && <p className="trouble" role="alert">That didn't save. Try again in a moment.</p>}
          <div className="row2"><button className="b sec" onClick={() => go("mini")}>Dress up my Georgie</button><button className="b sec" onClick={() => go("club")}>Pick a companion</button></div>
        </div>
      </div>
      <Fold title="Five kinds of card">
      <p>The moon behind you fills as you climb. That part can't be bought or picked.</p>
      <Flow label="Squad cards" size={204}>
        {PHASES.map((p) => <PhaseCard key={p.id} phase={p.id} seed={`sample-${p.id}`} name={p.name} sub="Squad card" back={<><b>{p.name}</b><p>{p.how}</p></>} />)}
      </Flow>
      </Fold>
    </Page>
  );
}
