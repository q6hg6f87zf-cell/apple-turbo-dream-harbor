/** Links at the campfire: which ones get a card, and what's on it. Everything here works on the words alone and never goes anywhere. */
export type LinkKind = "youtube" | "tiktok" | "spotify";
/** `key` is the same however the link was copied, so one video is only ever looked up once. `ref` is what a player needs. */
export type Found = { kind: LinkKind; key: string; ref: string; /** Where tapping through goes. Built from the parts, never what was typed. */ url: string; tall: boolean };
export type LinkCard = { kind: LinkKind; ref: string; url: string; tall: boolean; title: string; by: string; /** A picture kept on this site. */ cover?: string; /** Whether it can be played right here. */ plays: boolean };
const LINK = /(?:https?:\/\/)?(?:[\w-]+\.)*(?:tiktok\.com|youtube\.com|youtu\.be|spotify\.com|thehollowrealm\.com)(?![\w.-]*\.[a-z])[^\s<>"']*/giu;
const tidyEnd = (s: string) => s.replace(/[.,!?;:)\]]+$/, "");
const open = (s: string): URL | null => { try { return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; } };
const SPOTS = ["track", "album", "playlist", "episode", "show", "artist"];
export function readFound(s: string): Found | null {
  const u = open(tidyEnd(s));
  if (!u || u.username || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  if (host === "youtu.be" || host === "youtube.com") {
    const id = host === "youtu.be" ? u.pathname.slice(1).split("/")[0] : u.searchParams.get("v") ?? /^\/(?:shorts|embed|live)\/([\w-]+)/.exec(u.pathname)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    const tall = u.pathname.startsWith("/shorts/");
    return { kind: "youtube", key: `youtube:${id}${tall ? ":s" : ""}`, ref: id, url: tall ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`, tall };
  }
  if (host === "spotify.com" || host === "open.spotify.com") {
    const m = /^\/(?:intl-[a-z]{2,5}\/)?([a-z]+)\/([A-Za-z0-9]{22})\/?$/.exec(u.pathname);
    return m && SPOTS.includes(m[1]) ? { kind: "spotify", key: `spotify:${m[1]}/${m[2]}`, ref: `${m[1]}/${m[2]}`, url: `https://open.spotify.com/${m[1]}/${m[2]}`, tall: false } : null;
  }
  if (host === "tiktok.com" || host === "vm.tiktok.com" || host === "vt.tiktok.com") {
    const v = /^\/@([\w.-]{1,40})\/(?:video|photo)\/(\d{8,25})/.exec(u.pathname);
    if (v) return { kind: "tiktok", key: `tiktok:${v[2]}`, ref: v[2], url: `https://www.tiktok.com/@${v[1]}/video/${v[2]}`, tall: true };
    // The short kind their app copies. It only says where it goes once somebody asks.
    const short = host === "tiktok.com" ? /^\/t\/([A-Za-z0-9]{6,16})\/?$/.exec(u.pathname) : /^\/([A-Za-z0-9]{6,16})\/?$/.exec(u.pathname);
    if (short) return { kind: "tiktok", key: `tiktok:/${short[1]}`, ref: "", url: host === "tiktok.com" ? `https://www.tiktok.com/t/${short[1]}/` : `https://${host}/${short[1]}/`, tall: true };
  }
  return null;
}
/** The first thing in a message that gets a card. One's plenty. */
export const cardIn = (body: string): Found | null => { for (const m of body.matchAll(LINK)) { const f = readFound(m[0]); if (f) return f; } return null; };
/** A link to somewhere on this site: "garden", "@wren", or "home". Null if it goes anywhere else. */
export function insideOf(s: string): string | null {
  const u = open(tidyEnd(s));
  if (!u || !/^(www\.)?thehollowrealm\.com$/i.test(u.hostname)) return null;
  const h = decodeURIComponent(u.hash.slice(1).replace(/%(?![0-9a-f]{2})/gi, "")).toLowerCase();
  return /^@[a-z0-9_]{3,20}$/.test(h) || /^[a-z]{2,12}$/.test(h) ? h : "home";
}
/** What they said, without the address the card's already showing. Empty if that's all it was. */
export const besideCard = (body: string) => { for (const m of body.matchAll(LINK)) if (readFound(m[0])) return (body.slice(0, m.index) + body.slice(m.index + tidyEnd(m[0]).length)).replace(/[ \t]{2,}/g, " ").trim(); return body; };
