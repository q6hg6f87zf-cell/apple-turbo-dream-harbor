import { useState } from "react";
import type { LinkCard } from "../lib/home/links";
import { mediaUrl } from "./api";
import { Icon } from "./bits";
import { buzz } from "./sound";

const FROM = { youtube: "YouTube", tiktok: "TikTok", spotify: "Spotify" };
const KIND: Record<string, string> = { track: "Song", album: "Album", playlist: "Playlist", episode: "Podcast", show: "Podcast", artist: "Artist" };
const PLAY = "M8 5.500v13l11-6.500z";
/** What a link goes to. The picture's kept on this site, and the player's only fetched when somebody presses play. */
export function LinkBox({ l }: { l: LinkCard }) {
  const [on, setOn] = useState(false);
  const from = FROM[l.kind];
  const sort = l.kind === "spotify" ? l.ref.split("/")[0] : "";
  const cover = l.cover ? <img src={l.cover.startsWith("/") ? l.cover : mediaUrl(l.cover)} alt="" loading="lazy" draggable={false} /> : null;
  const away = (small: string) => <a className="lkaway" href={l.url} target="_blank" rel="noopener noreferrer nofollow"><span><b translate="no">{l.title || from}</b><small>{l.by ? <span translate="no">{l.by}</span> : small}</small></span><Icon d="M9 6h9v9M18 6L7 17" /></a>;
  const start = () => { buzz(10); setOn(true); };
  if (l.kind === "spotify") return (
    <div className="lkcard lksong">
      {on ? <iframe title={l.title || from} style={{ height: sort === "track" || sort === "episode" ? 152 : 352 }} allow="autoplay; clipboard-write; encrypted-media; fullscreen" referrerPolicy="strict-origin-when-cross-origin" src={`https://open.spotify.com/embed/${l.ref}`} />
        : <button type="button" aria-label={`Play: ${l.title || from}`} onClick={start}><span className="lkcover">{cover}</span><span className="lksay"><b translate="no">{l.title || from}</b><small>{KIND[sort] ?? from}</small></span><i className="lkplay"><Icon d={PLAY} /></i></button>}
      {on && away(from)}
    </div>
  );
  return (
    <div className={`lkcard${l.tall ? " lktall" : ""}`}>
      <div className={`lkscreen lk${l.kind}`}>
        {on ? <iframe title={l.title || from} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={`https://www.youtube-nocookie.com/embed/${l.ref}?playsinline=1&rel=0&autoplay=1`} />
          : l.plays ? <button type="button" aria-label={`Play: ${l.title || from}`} onClick={start}>{cover}<em translate="no">{from}</em><i className="lkplay"><Icon d={PLAY} /></i></button>
          : <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Watch on ${from}`}>{cover}<em translate="no">{from}</em><i className="lkplay"><Icon d={PLAY} /></i></a>}
      </div>
      {away(`Watch on ${from}`)}
    </div>
  );
}
