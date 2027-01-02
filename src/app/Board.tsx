import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Act, Bag, Gave } from "../lib/home/bag";
import { GOALS, nextGoal, owed, tally } from "../lib/home/goals";
import type { Standing } from "../lib/home/shape";
import type { BoardRow, Category, Period, Pulse } from "../lib/squad/contract";
import { ago, Fold, Icon, MiniPic, Mug, num, Pick, Sheet } from "./bits";
import { POINTS } from "./content";
import { useBoard } from "./data";
import { sound } from "./chirps";
import { Air } from "./StarMap";
import { GiftTag, TikTokCard } from "./TikTokCard";
import { Page } from "./Win";

const PERIOD: [Period, string][] = [["live", "This LIVE"], ["today", "Today"], ["week", "Week"], ["month", "Month"], ["all", "All time"]];
const CATEGORY: [Category, string][] = [["points", "Points"], ["comments", "Comments"], ["likes", "Taps"], ["shares", "Shares"], ["lives", "LIVEs"]];

/** First, second and third, each stood on a moon of their own: gold, silver and copper. */
function Podium({ rows, see }: { rows: BoardRow[]; see(r: BoardRow): void }) {
  return (
    <div className="moons3">
      <Air at={0} />
      <ol>
        {[1, 0, 2].map((i) => {
          const r = rows[i];
          return (
            <li key={i} className={`m${i + 1}${r?.me ? " me" : ""}${r ? "" : " open"}`} value={i + 1}>
              <button disabled={!r?.u && !r?.card} onClick={() => r && see(r)}>
                <span className="stand3"><img src={`/icons/moon${i + 1}.webp`} alt="" draggable={false} />{r && (r.mini ? <MiniPic key={r.key} mini={r.mini} kind="full" px={300} className="him3" /> : <span className="him3 pic3"><Mug who={r} /></span>)}<em translate="no">{i + 1}</em></span>
                <b translate={r?.name ? "no" : undefined}>{r ? (r.name ?? "A quiet star") : "Open"}</b>
                {r && <span className="score3" translate="no">{num(r.value)}</span>}
                {r?.grade ? <GiftTag level={r.grade} /> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A moon with as much of it lit as you say, from a sliver to the whole thing. The light's on the left, same as in the picture. */
function Waxing({ k, id, gold }: { k: number; id: string; gold: boolean }) {
  const r = 50, w = Math.max(0.06, Math.min(1, k)), x = Math.abs(1 - 2 * w) * r;
  return (
    <svg className="phase6" viewBox="-56 -56 112 112" aria-hidden="true">
      <defs><clipPath id={`wax${id}`}><path d={`M0-${r}A${r} ${r} 0 0 0 0 ${r}A${x} ${r} 0 0 ${w < 0.5 ? 1 : 0} 0-${r}z`} /></clipPath></defs>
      <image href="/icons/moon2.webp" x="-56" y="-56" width="112" height="112" opacity=".2" />
      <image href={gold ? "/icons/moon1.webp" : "/icons/moon2.webp"} x="-56" y="-56" width="112" height="112" clipPath={`url(#wax${id})`} />
    </svg>
  );
}
/** How much of the moon's lit at each goal: a crescent at the bottom, full at the top. */
const shine = (i: number) => 0.16 + (0.84 * i) / (GOALS.length - 1);
/** Dust, and eggs if there are any. */
const Pays = ({ dust, eggs }: { dust: number; eggs: number }) => <span className="pays6"><img src="/icons/dust.webp" alt="Moon Dust" /><b translate="no">{num(dust)}</b>{eggs > 0 && <><img src="/icons/egg.webp" alt={eggs === 1 ? "Egg" : "Eggs"} /><b translate="no">{eggs}</b></>}</span>;

/** Every goal there is, bottom of the climb first, with what each one pays. */
function Climb({ points, paid, fresh, collect, busy, close }: { points: number; paid: number; fresh: number[]; collect(): void; busy: boolean; close(): void }) {
  const due = owed(points, paid);
  const { goal, far, left } = nextGoal(points);
  const here = useRef<HTMLLIElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: "center" }); }, []);
  return (
    <Sheet title="Moon goals" className="climb6" close={close}>
      <p className="fine">Every point Tyrone's ever counted for you goes towards these. Each goal pays once, and the higher you climb, the more it pays. From 2,000 up there are eggs in it too.</p>
      <ol>
        {GOALS.map((g, i) => {
          const done = points >= g.at;
          const mine = g === goal;
          return (
            <li key={g.at} ref={mine || (!goal && i === GOALS.length - 1) ? here : undefined} className={`rung6${done ? " done" : mine ? " next" : ""}${fresh.includes(g.at) ? " fresh6" : ""}`}>
              <Waxing k={shine(i)} id={String(g.at)} gold={done} />
              <div><b translate="no">{num(g.at)}</b>{mine ? <><i className="meter"><u style={{ width: `${Math.max(3, far * 100)}%` }} /></i><small>{`${num(left)} to go`}</small></> : done ? <small>{g.at > paid ? "Ready to collect" : "Collected"}</small> : null}</div>
              <Pays dust={g.dust} eggs={g.eggs} />
            </li>
          );
        })}
      </ol>
      {due.length > 0 && <button className="b pri collect6" disabled={busy} onClick={collect}><span>Collect</span><Pays {...tally(due)} /></button>}
    </Sheet>
  );
}

/** The whole leaderboard. Your own place stays pinned to the bottom, however far you scroll. */
export function Standings({ pulse, standing, name, go, bag, act }: { pulse: Pulse | null; standing: Standing | null; name: string; go(p: string): void; /** Not there till their purse has loaded. */ bag?: Bag; act(a: Act): Promise<Gave | null> }) {
  const [period, setPeriod] = useState<Period>("week");
  const [category, setCategory] = useState<Category>("points");
  const { board, ready, failed } = useBoard(period, category, pulse?.updatedAt ?? null);
  const rows = board?.rows ?? [];
  const me = board?.me ?? null;
  const what = CATEGORY.find(([c]) => c === category)![1].toLowerCase();
  const ahead = me ? rows.filter((r) => r.rank < me.rank).at(-1) : null;
  const points = Math.floor(standing?.points ?? 0);
  const paid = bag?.goal ?? 0;
  const due = bag ? owed(points, paid) : [];
  const { goal, far, left } = nextGoal(points);
  const best = Math.max(1, rows[0]?.value ?? 1);
  const [climb, setClimb] = useState(false);
  /** Somebody with no page here, whose TikTok they've tapped for. */
  const [card, setCard] = useState<BoardRow | null>(null);
  const see = (r: BoardRow) => { if (r.u) go(`@${r.u}`); else if (r.card) setCard(r); };
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<number[]>([]);
  const collect = async () => { setBusy(true); const g = await act({ do: "goal" }); setBusy(false); if (g?.goals) { sound("bells"); setFresh(g.goals); setClimb(true); } };
  return (
    <Page className="standings" foot={
      <aside className="pinned" aria-label="Your place">
        <span className="rank">{me ? me.rank : "–"}</span>
        <div>
          <b>{me ? name : standing ? `${name}, not on this one yet` : `${name}, no points yet`}</b>
          <span>{me ? `${num(me.value)} ${what}${ahead ? `. ${num(Math.ceil((ahead.value - me.value) * 10) / 10 || 1)} to catch ${ahead.name ?? "a quiet star"}` : rows.length > 1 ? ". Top of the board" : ""}` : standing ? "Join in and you're on it" : "Link your TikTok under You, then say hi in a LIVE"}</span>
        </div>
        {bag && (due.length ? <button className="b pri collect6" disabled={busy} onClick={() => void collect()}><span>{due.length === 1 ? "You reached a goal" : `You reached ${due.length} goals`}</span><Pays {...tally(due)} /></button>
          : goal ? <button className="goalbar" onClick={() => { setFresh([]); setClimb(true); }}><Waxing k={shine(GOALS.indexOf(goal))} id="bar" gold={false} /><span><b>{`Next goal: ${num(goal.at)}`}</b><i className="meter" role="progressbar" aria-label={`Progress to ${num(goal.at)}`} aria-valuenow={Math.round(far * 100)}><u style={{ width: `${Math.max(3, far * 100)}%` }} /></i><small>{`${num(left)} to go`}</small></span><Pays dust={goal.dust} eggs={goal.eggs} /><Icon d="M9 5l7 7-7 7" /></button>
          : <button className="goalbar" onClick={() => setClimb(true)}><Waxing k={1} id="bar" gold /><span><b>Every goal there is, reached</b></span><Icon d="M9 5l7 7-7 7" /></button>)}
      </aside>
    }>
      <div className="filters">
        <Pick label="Period" value={period} options={PERIOD} onPick={setPeriod} />
        <Pick label="Ranked by" value={category} options={CATEGORY} onPick={setCategory} />
      </div>
      {!ready ? <p className="soft" role="status">Fetching the board.</p> : failed ? <p className="soft" role="status">The board didn't load. It'll try again shortly.</p> : rows.length ? (
        <>
          <Podium rows={rows.slice(0, 3)} see={see} />
          <ol className="board" start={4}>
            {rows.slice(3).map((r) => (
              <li key={r.key} className={r.me ? "me" : undefined} style={{ "--part": `${Math.max(2, (r.value / best) * 100)}%` } as CSSProperties}><button disabled={!r.u && !r.card} onClick={() => see(r)}>
                <span className="rank">{r.rank}</span><Mug who={r} />
                <span className="who">{r.name ?? "A quiet star"}{r.me && <em>you</em>}</span>{r.grade ? <GiftTag level={r.grade} /> : null}
                {r.movement ? <span className={r.movement > 0 ? "up" : "down"} aria-label={`${r.movement > 0 ? "up" : "down"} ${Math.abs(r.movement)}`}>{r.movement > 0 ? "▲" : "▼"}{Math.abs(r.movement)}</span> : null}
                <b>{num(r.value)}</b>
              </button></li>
            ))}
          </ol>
        </>
      ) : <p className="soft" role="status">{period === "live" ? "Nobody's on this one. It fills up when Brent goes LIVE." : "Nobody's on this board yet."}</p>}
      <p className="fine">{pulse?.updatedAt ? `Tyrone last counted ${ago(pulse.updatedAt)}.` : "Nobody's counted a LIVE yet. The board fills in once Brent's on."}</p>
      <Fold title="How points work">
      <dl className="facts">{POINTS.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      <p className="fine">You never have to spend to be on the board.</p>
      </Fold>
      {card && <TikTokCard who={{ key: card.key, name: card.name ?? "", pic: card.pic }} go={go} close={() => setCard(null)} />}
      {climb && bag && <Climb points={points} paid={paid} fresh={fresh} collect={() => void collect()} busy={busy} close={() => setClimb(false)} />}
    </Page>
  );
}
