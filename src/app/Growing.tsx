import { useState } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { CRITTERS } from "../lib/home/goods";
import { grown, kinOf, levelOf, SKILL, SKILLS, spare, TOP_KIN, TOP_SKILL } from "../lib/home/growth";
import type { Mini } from "../lib/home/shape";
import { perkLine } from "../lib/home/tales";
import { Icon, MiniPic, num, PetPic } from "./bits";
import { sound, speak } from "./chirps";
import { buzz } from "./sound";
import { Tricks } from "./Trips";

/** What he's good at, who's growing up beside him, and what he can do on the spot. */
export function Growing({ bag, mini, act, still }: { bag: Bag; mini: Mini; act(a: Act): Promise<Gave | null>; still: boolean }) {
  const [busy, setBusy] = useState(false);
  const at = levelOf(bag.xp);
  const free = spare(bag.xp, bag.skills);
  const mine = CRITTERS.filter((c) => bag.critters[c.id]).map((c) => ({ c, k: kinOf(bag.kin[c.id] ?? 0) })).sort((a, b) => b.k.level - a.k.level || b.k.into - a.k.into);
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
      <h3>His critters</h3>
      {mine.length ? <ul className="kin">{mine.map(({ c, k }) => <li key={c.id}><PetPic id={c.id} level={k.level} /><div><b>{c.name}</b><span>{perkLine(c.id, grown(k.level))}</span>{k.level < TOP_KIN && <i className="meter"><u style={{ width: `${Math.max(2, (k.into / k.need) * 100)}%` }} /></i>}</div><strong>{k.level === TOP_KIN ? "Grown" : `Level ${k.level}`}</strong></li>)}</ul> : <p className="soft">Hatch one in Moon Club, then take it on trips and it grows up.</p>}
      {mine.length > 0 && <p className="fine">They grow by riding along on trips and playing in the playground. The more they grow, the better they are at their job, and every level changes how they look. Tap one in Moon Club to see it up close.</p>}
      <h3>Tricks</h3>
      <Tricks mini={mini} still={still} />
    </section>
  );
}
