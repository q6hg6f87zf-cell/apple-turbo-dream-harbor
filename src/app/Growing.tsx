import { useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { critter, CRITTERS } from "../lib/home/goods";
import { grown, kinOf, levelOf, SKILL, SKILLS, spare, TOP_KIN, TOP_SKILL } from "../lib/home/growth";
import { news } from "../lib/home/habits";
import type { Mini } from "../lib/home/shape";
import { perkLine, TALES } from "../lib/home/tales";
import { Called, calledIn, Icon, MiniPic, num, PetPic, Pick, Sheet } from "./bits";
import { sound, speak } from "./chirps";
import { Treat } from "./Gear";
import { Habits } from "./Habits";
import { buzz } from "./sound";
import { useSpot } from "./spot";
import { Tricks } from "./Trips";

type Do = (a: Act) => Promise<Gave | null>;
type Side = "skills" | "habits" | "critters" | "tricks";
type P = { bag: Bag; mini: Mini; act: Do; still: boolean; /** This one's riding along next time. */ take(pal: string): void };
type Part<K extends keyof P> = { [k in K]: P[k] };
/** What he's good at, what he's picked up, who's growing up beside him, and what he can do on the spot. */
export function Growing({ bag, mini, act, still, take }: P) {
  const [side, setSide] = useState<Side>(() => (news(bag.habits) ? "habits" : "skills"));
  useSpot(side === "habits" ? "mini.habits" : "mini.skills");
  return (
    <>
      <Pick label="Growing up" value={side} options={[["skills", "Skills"], ["habits", "Habits"], ["critters", "Critters"], ["tricks", "Tricks"]]} onPick={setSide} />
      <div className="hqside" key={side}>{side === "skills" ? <Skills {...{ bag, mini, act }} /> : side === "habits" ? <Habits {...{ bag, mini, act, still }} /> : side === "critters" ? <Critters {...{ bag, act, take }} /> : <Tricks mini={mini} still={still} />}</div>
    </>
  );
}
function Skills({ bag, mini, act }: Part<"bag" | "mini" | "act">) {
  const [busy, setBusy] = useState(false);
  const at = levelOf(bag.xp);
  const free = spare(bag.xp, bag.skills);
  return (
    <section className="growing">
      <div className="lvlcard"><MiniPic mini={mini} px={200} /><div><b>{`Level ${at.level}`}</b><i className="meter"><u style={{ width: `${Math.max(3, (at.into / at.need) * 100)}%` }} /></i><span>{`${num(at.need - at.into)} to the next one`}</span></div></div>
      <p className={free ? "spare" : "fine"} role="status">{free ? (free === 1 ? "One point to spend. Pick what he gets better at." : `${free} points to spend. Pick what he gets better at.`) : "He learns from trips, visits, Star Maps and playing with critters. Every level is a point to spend."}</p>
      <ul className="skills">{SKILLS.map((k) => { const n = bag.skills[k]; return (
        <li key={k} style={{ "--c": SKILL[k].colour } as Record<string, string>}>
          <Icon d={SKILL[k].icon} />
          <div><b>{SKILL[k].name}</b><span>{SKILL[k].about}</span><i aria-hidden="true">{Array.from({ length: TOP_SKILL }, (_, i) => <u key={i} className={i < n ? "on" : undefined} />)}</i></div>
          <strong translate="no" aria-label={`${n} of ${TOP_SKILL}`}>{n}</strong>
          {free > 0 && n < TOP_SKILL && <button aria-label={`Better ${SKILL[k].name.toLowerCase()}`} disabled={busy} onClick={async () => { setBusy(true); if (await act({ do: "learn", skill: k })) { sound("ding"); speak("proud"); buzz([8, 30, 12]); } setBusy(false); }}><Icon d="M12 5v14M5 12h14" /></button>}
        </li>
      ); })}</ul>
      <p className="fine">Skills help on trips and visits. They never touch a score in the arcade, so a score's always a score.</p>
    </section>
  );
}
/** Who he's found, the most grown up first. Tap one to give it something shiny, or have it ride along. */
function Critters({ bag, act, take }: Part<"bag" | "act" | "take">) {
  const [open, setOpen] = useState("");
  const mine = CRITTERS.filter((c) => bag.critters[c.id]).map((c) => ({ c, k: kinOf(bag.kin[c.id] ?? 0) })).sort((a, b) => b.k.level - a.k.level || b.k.into - a.k.into);
  const one = open ? critter(open) : null;
  const level = one ? kinOf(bag.kin[one.id] ?? 0).level : 1;
  if (!mine.length) return <p className="soft">Hatch one in Moon Club, then take it on trips and it grows up.</p>;
  return (
    <section>
      <p className="fine">They grow by riding along on trips and playing in the playground. The more they grow, the better they are at their job, and every level changes how they look.</p>
      <ul className="kin">{mine.map(({ c, k }) => <li key={c.id}><button onClick={() => { setOpen(c.id); sound("pop"); }}><PetPic id={c.id} level={k.level} /><div><b><Called id={c.id} named={bag.named} /></b><span>{perkLine(c.id, grown(k.level))}</span>{k.level < TOP_KIN && <i className="meter"><u style={{ width: `${Math.max(2, (k.into / k.need) * 100)}%` }} /></i>}</div><strong>{k.level === TOP_KIN ? "Grown" : `Level ${k.level}`}</strong></button></li>)}</ul>
      {one && <Sheet title={calledIn(one.id, bag.named)} close={() => setOpen("")}>
        <div className="hqpet"><PetPic id={one.id} level={level} px={320} /><p><b>{TALES[one.id].job}</b><span>{perkLine(one.id, grown(level))}</span></p></div>
        <Treat id={one.id} bag={bag} act={act} />
        <button className="b pri" onClick={() => take(one.id)}>Take it on a trip with Georgie</button>
      </Sheet>}
    </section>
  );
}
