/**
 * What somebody's TikTok card shows, and how a profile from Euler Stream is read into one. No network and no database here.
 * Everything on it is what TikTok shows anybody who isn't signed in. A private account gets none of it, and the card says only
 * that there's nothing to show, never why.
 */
export type TikTok = {
  key: string; name: string; at: string; /** ok: the lot. quiet: a name and a way to find them. gone: TikTok doesn't know that name any more. wait: not now, try later. */
  state: "ok" | "quiet" | "gone" | "wait"; /** The bigger copy of their picture. */ big?: string; pic?: string; bio?: string; tick?: boolean; followers?: number; following?: number; likes?: number; videos?: number;
  /** When it was looked up. */ seen?: string; /** TikTok's gifter level, once Brent's switched those on. */ grade?: number;
  /** What they've done in Brent's LIVEs, all told. The same numbers the Standings show. */ here?: { points: number; comments: number; likes: number; shares: number; lives: number; rank: number };
};
export type Shown = { bio: string; tick: boolean; followers: number | null; following: number | null; likes: number | null; videos: number | null };
/** Looked up again after this long. */
export const CARD_HOURS = 24;
/** New people looked up each day, for the whole site, so the free allowance is there for the LIVEs. */
export const CARDS_A_DAY = 300;
/** And for any one member. */
export const CARDS_EACH = 60;
type Any = Record<string, unknown>;
const obj = (v: unknown): Any => (v && typeof v === "object" && !Array.isArray(v) ? (v as Any) : {});
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null);
// eslint-disable-next-line no-control-regex
const tidyBio = (v: unknown) => (typeof v === "string" ? [...v.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\n{2,}/g, "\n").trim()].slice(0, 200).join("") : "");
export const HANDLE = /^[a-z0-9_.]{2,24}$/;
/** TikTok's address for somebody. */
export const tiktokOf = (at: string) => `https://www.tiktok.com/@${at}`;

export type Read = { state: "ok"; card: Shown; pic: string; handle: string; id: string } | { state: "quiet"; /** TikTok itself won't show this one to anybody signed out. No way to them is offered here either. */ held?: true } | { state: "gone" } | { state: "wait" };
/** `status` is the answer's own, and `body` is whatever came with it. */
export function readTikTok(status: number, body: unknown, asked: string): Read {
  const b = obj(body);
  const code = typeof b.code === "number" ? b.code : status;
  // Accounts TikTok holds back, whatever the reason. Somebody's own setting, or their age. Either way it's theirs to keep.
  if (Object.keys(obj(b.detail)).length || code === 401 || code === 403) return b.detail ? { state: "quiet", held: true } : { state: "wait" };
  if (status === 404 || code === 404) return { state: "gone" };
  if (status !== 200 || code !== 200) return { state: "wait" };
  const u = obj(b.user);
  const handle = typeof u.unique_id === "string" ? u.unique_id.toLowerCase() : "";
  if (!handle) return { state: "wait" };
  // A name can change hands. If it isn't the one we asked about, it isn't the person we met.
  if (handle !== asked) return { state: "gone" };
  if (u.is_private !== false) return { state: "quiet" };
  const s = obj(u.stats);
  const a = obj(u.avatar);
  return {
    state: "ok", handle, id: typeof u.id === "string" && /^\d{3,25}$/.test(u.id) ? u.id : "", pic: [a.medium, a.large, a.thumb].find((x): x is string => typeof x === "string" && x.length > 8) ?? "",
    card: { bio: tidyBio(u.bio), tick: u.is_verified === true, followers: count(s.follower_count), following: count(s.following_count), likes: count(s.like_count), videos: count(s.video_count) },
  };
}
