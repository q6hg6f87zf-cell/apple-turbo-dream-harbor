import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { tiktokOf, type TikTok } from "../lib/home/tiktok";
import { bigOf, getTikTok } from "./api";
import { ago, Icon, Mug, num, Sheet } from "./bits";
import { BRANDS } from "./brands";
import type { Go } from "./Battles";

/** Written the way TikTok does, so 40,300 is 40.3K. */
const brief = (n: number) => (n < 10_000 ? num(n) : new Intl.NumberFormat("en-CA", { notation: "compact", maximumFractionDigits: 1 }).format(n));
/** Ten levels to a colour, and the last one on its own. */
const bandOf = (level: number) => (level >= 50 ? 5 : Math.floor(level / 10));
/** TikTok's gifter level, on a cut stone of our own. It never says anything about money. */
export function GiftTag({ level, big = false }: { level: number; big?: boolean }) {
  return (
    <span className={`gtag gt${bandOf(level)}${big ? " big" : ""}`} role="img" aria-label={`Gifter level ${level}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path className="g1" d="M7 3.500h10l5 6.200L12 21.500 2 9.700z" /><path className="g2" d="M7 3.500L8.300 9.700H2zM17 3.500l-1.300 6.200L12 3.500zM8.300 9.700h7.400L12 21.500z" /><path className="g3" d="M7 3.500h5L8.300 9.700zM15.700 9.700H22L12 21.500z" /></svg>
      <b translate="no" aria-hidden="true">{level}</b>
    </span>
  );
}
export const TikTokMark = () => <svg className="ttmark" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={BRANDS.tiktok.d} /></svg>;

/** The bigger picture if there is one. It falls back to the small one, then to their letter. */
function Portrait({ t, who }: { t: TikTok | null; who: { name: string; pic?: string } }) {
  const [bad, setBad] = useState(false);
  return <span className="ttface">{t?.big && !bad ? <img className="mug" src={bigOf(t.big)} alt="" draggable={false} onError={() => setBad(true)} /> : <Mug who={{ name: t?.name || who.name, pic: t?.pic ?? who.pic }} />}</span>;
}
/**
 * Somebody who isn't on the site: what their TikTok shows everybody, and what they've done in Brent's LIVEs. If it turns out they've
 * got a page here after all, it goes there instead. It says when there's nothing to show, and never why.
 */
export function TikTokCard({ who, go, close }: { who: { key: string; name: string; pic?: string }; go: Go; close(): void }) {
  const [t, setT] = useState<TikTok | null | undefined>(undefined);
  const [lost, setLost] = useState(false);
  const load = useCallback(async () => {
    setLost(false);
    const r = await getTikTok(who.key);
    if (r && "u" in r) { close(); go(`@${r.u}`); return; }
    setLost(r === undefined);
    setT(r ?? null);
  }, [who.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [load]);
  const wait = lost || t?.state === "wait";
  const stats = t?.state === "ok" ? ([["Following", t.following], ["Followers", t.followers], ["Likes", t.likes]] as const).filter((x): x is readonly ["Following" | "Followers" | "Likes", number] => typeof x[1] === "number") : [];
  const here = t?.here;
  return (
    <Sheet title="On TikTok" className="ttcard" close={close}>
      <div className="tthead">
        <Portrait t={t ?? null} who={who} />
        <h3><span translate="no">{t?.name || who.name}</span>{t?.tick && <svg viewBox="0 0 24 24" role="img" aria-label="Verified on TikTok"><circle cx="12" cy="12" r="10" /><path d="M7.500 12.300l3.100 3.100 5.900-6.300" /></svg>}</h3>
        {t?.at && <p className="ttat" translate="no">@{t.at}</p>}
        {t?.grade ? <p className="ttgrade"><GiftTag level={t.grade} big /><span>TikTok gifter level</span></p> : null}
      </div>
      {t === undefined ? <div className="ttwait" role="status" aria-label="Asking TikTok"><i /><i /><i /></div> : (
        <>
          {stats.length > 0 && <dl className="ttstats">{stats.map(([k, n]) => <div key={k}><dd translate="no">{brief(n)}</dd><dt>{k}</dt></div>)}</dl>}
          {t?.bio && <p className="ttbio" translate="no">{t.bio}</p>}
          {wait ? <p className="ttsay">TikTok isn't answering just now. Their page will still open.</p> : t?.state === "quiet" ? <p className="ttsay">There's not much to show for this one.</p> : !t || t.state === "gone" ? <p className="ttsay">That name isn't on TikTok any more. They may have changed it.</p> : null}
          {t?.at && t.state !== "gone" && <><a className="b pri ttgo" href={tiktokOf(t.at)} target="_blank" rel="noopener noreferrer nofollow"><TikTokMark />{t.state === "ok" ? "Follow on TikTok" : "Open their TikTok"}</a>{t.state === "ok" && <p className="fine ttfine">It opens their page on TikTok, and the follow happens there.</p>}</>}
          {wait && <button className="b sec ttagain" onClick={() => { setT(undefined); void load(); }}>Try again</button>}
          {here && here.lives > 0 && (
            <section className="tthere">
              <h4>In Brent's LIVEs</h4>
              <div className="ttplace"><img src="/icons/moon2.webp" alt="" /><b translate="no">{here.rank}</b><span>{`${num(here.points)} points, all time`}</span></div>
              <dl>{([["LIVEs", here.lives], ["Comments", here.comments], ["Taps", here.likes], ["Shares", here.shares]] as const).map(([k, n]) => <div key={k}><dt>{k}</dt><dd translate="no">{brief(n)}</dd></div>)}</dl>
            </section>
          )}
          {t?.seen && <p className="fine ttfine">{`Looked up ${ago(t.seen)}.`}</p>}
        </>
      )}
    </Sheet>
  );
}
/** One bar out of the whole. */
export const partStyle = (k: number) => ({ "--part": `${Math.max(2, Math.min(100, k * 100))}%` }) as CSSProperties;
export const Chevron = () => <Icon d="M9 5l7 7-7 7" />;
