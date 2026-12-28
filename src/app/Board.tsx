import { useState } from "react";
import type { Standing } from "../lib/home/shape";
import type { BoardRow, Category, Period, Pulse } from "../lib/squad/contract";
import { ago, Face, Fold, num, Pick } from "./bits";
import { POINTS } from "./content";
import { useBoard } from "./data";
import { clubs } from "./rank";
import { Page } from "./Win";

const PERIOD: [Period, string][] = [["live", "This LIVE"], ["today", "Today"], ["week", "Week"], ["month", "Month"], ["all", "All time"]];
const CATEGORY: [Category, string][] = [["points", "Points"], ["comments", "Comments"], ["likes", "Taps"], ["shares", "Shares"], ["lives", "LIVEs"]];
const Who = ({ r }: { r: BoardRow }) => (r.mini ? <Face u={r.u ?? ""} face={r.face} mini={r.mini} /> : <i className="mug star" />);

/** First, second and third as three blocks, each with their own robot on top. */
function Podium({ rows, go }: { rows: BoardRow[]; go(p: string): void }) {
  return (
    <ol className="podium">
      {[1, 0, 2].map((i) => {
        const r = rows[i];
        return (
          <li key={i} className={`p${i + 1}${r?.me ? " me" : ""}`} value={i + 1}>
            <button disabled={!r?.u} onClick={() => r?.u && go(`@${r.u}`)}>{r && <Who r={r} />}<b>{r ? (r.name ?? "A quiet star") : "Open"}</b>{r && <span>{num(r.value)}</span>}</button>
            <i><em>{i + 1}</em></i>
          </li>
        );
      })}
    </ol>
  );
}

/** The whole leaderboard. Your own place stays pinned to the bottom, however far you scroll. */
export function Standings({ pulse, standing, name, go }: { pulse: Pulse | null; standing: Standing | null; name: string; go(p: string): void }) {
  const [period, setPeriod] = useState<Period>("week");
  const [category, setCategory] = useState<Category>("points");
  const { board, ready, failed } = useBoard(period, category, pulse?.updatedAt ?? null);
  const rows = board?.rows ?? [];
  const me = board?.me ?? null;
  const what = CATEGORY.find(([c]) => c === category)![1].toLowerCase();
  const ahead = me ? rows.filter((r) => r.rank < me.rank).at(-1) : null;
  const club = clubs(standing?.points ?? 0);
  return (
    <Page className="standings" foot={
      <aside className="pinned" aria-label="Your place">
        <span className="rank">{me ? me.rank : "–"}</span>
        <div>
          <b>{me ? name : standing ? `${name}, not on this one yet` : `${name}, no points yet`}</b>
          <span>{me ? `${num(me.value)} ${what}${ahead ? `. ${num(Math.ceil((ahead.value - me.value) * 10) / 10 || 1)} to catch ${ahead.name ?? "a quiet star"}` : rows.length > 1 ? ". Top of the board" : ""}` : standing ? "Join in and you're on it" : "Link your TikTok under You, then say hi in a LIVE"}</span>
        </div>
        {club.next && <div className="tier"><span>{num(club.next)} Club</span><i className="meter" role="progressbar" aria-label={`Progress to the ${num(club.next)} Club`} aria-valuenow={Math.round(club.progress * 100)}><u style={{ width: `${Math.max(3, club.progress * 100)}%` }} /></i><small>{num(Math.ceil(club.next - (standing?.points ?? 0)))} points to go</small></div>}
      </aside>
    }>
      <div className="filters">
        <Pick label="Period" value={period} options={PERIOD} onPick={setPeriod} />
        <Pick label="Ranked by" value={category} options={CATEGORY} onPick={setCategory} />
      </div>
      {!ready ? <p className="soft" role="status">Fetching the board.</p> : failed ? <p className="soft" role="status">The board didn't load. It'll try again shortly.</p> : rows.length ? (
        <>
          <Podium rows={rows.slice(0, 3)} go={go} />
          <ol className="board" start={4}>
            {rows.slice(3).map((r) => (
              <li key={r.key} className={r.me ? "me" : undefined}><button disabled={!r.u} onClick={() => r.u && go(`@${r.u}`)}>
                <span className="rank">{r.rank}</span><Who r={r} />
                <span className="who">{r.name ?? "A quiet star"}{r.me && <em>you</em>}</span>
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
    </Page>
  );
}
