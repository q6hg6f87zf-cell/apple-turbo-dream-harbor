import { createHash } from "node:crypto";

/**
 * Turns what TikTok LIVE sends into what the site counts. No network and no database here, so it can be tested on its own.
 * Messages come from Euler Stream, the same service Tyrone's TikTok connector signs in through. They've renamed fields
 * between versions, so every reader below knows the old names and the new ones.
 */
/** `u` is their TikTok name, `x` what was said, `h` the host, `w` when. Those are for the receipts, not the score. */
export type Count = { i: string; k: string; n: string; u: string; t: "c" | "l" | "s" | "f" | "j"; v: number; x?: string; h?: boolean; w: number };
/**
 * One gift, or one streak of the same gift. `m` is how many so far, and it only ever goes up: the ledger keeps the highest it has
 * heard. So a streak is on the books from its first tap, and a dropped line, a late message or two listeners at once can't lose
 * it or count it twice. `each` is what TikTok charges the sender for one, in coins (their feed calls that field "diamondCount").
 */
export type Gift = { i: string; k: string; n: string; u: string; gid: string; x: string; pic: string; each: number; m: number; /** The streak's over. */ f: boolean; /** Who it was for, if that wasn't the host. */ tn?: string; w: number; raw: Record<string, number> };
export type Tie = { i: string; a: string; b: string; t: "m" | "g" };
export type Claim = { code: string; key: string; handle: string };
type Any = Record<string, unknown>;

const MAX_BURST = 10_000; // Same ceiling Tyrone used: a bigger "burst" of taps is a broken message.
const obj = (v: unknown): Any => (v && typeof v === "object" && !Array.isArray(v) ? (v as Any) : {});
const first = (o: Any, ...names: string[]) => names.map((n) => o[n]).find((v) => v !== undefined && v !== null && v !== "" && v !== "0" && v !== 0);
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" || typeof v === "bigint" ? String(v) : "");
const int = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : 0;
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
};
// eslint-disable-next-line no-control-regex
const clean = (s: string, most = 60) => [...s.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim()].slice(0, most).join("");
/** A one-way key. Tyrone's sender makes the same one, so his history and ours are the same people. */
export const keyOf = (userId: string) => `moon_${createHash("sha256").update(`uid:${userId}`).digest("hex").slice(0, 18)}`;

function person(raw: unknown) {
  const u = obj(raw);
  const id = str(first(u, "userId", "id", "idStr", "user_id"));
  const handle = str(first(u, "uniqueId", "displayId", "unique_id", "username")).replace(/^@/, "").toLowerCase();
  return /^\d{3,25}$/.test(id) ? { id, handle, key: keyOf(id), name: clean(str(first(u, "nickname", "nickName"))) || handle || "Somebody" } : null;
}
/** The gift's own picture, from TikTok's servers and nowhere else. */
function picture(g: Any): string {
  const i = obj(first(g, "image", "icon", "giftImage"));
  const list = first(i, "urlList", "url_list", "url", "mUrls");
  const u = Array.isArray(list) ? list.map(str).find((x) => /\.(webp|png)/.test(x)) ?? str(list[0]) : str(list ?? first(g, "giftPictureUrl"));
  return /^https:\/\/[\w.-]+\.(tiktokcdn(-\w+)?|ibyteimg|byteimg)\.com\/\S{1,400}$/.test(u) ? u : "";
}
/** Looks a few levels down for a field, because room details move around. */
function dig(v: unknown, names: string[], depth = 0): unknown {
  if (depth > 4 || !v || typeof v !== "object") return undefined;
  const o = v as Any;
  const here = first(o, ...names);
  if (here !== undefined && typeof here !== "object") return here;
  for (const k of Object.keys(o)) {
    const found = dig(o[k], names, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

export class Room {
  id = "";
  startedAt = 0;
  viewers = 0;
  likes = 0;
  ended = false;
  /** TikTok's own running total for the room, when it sends one. */
  theirs = 0;
  private hostId = "";
  private counts: Count[] = [];
  /** Gifts heard since last time, by id. A streak that's still going replaces itself with a bigger one. */
  private gifts = new Map<string, Gift>();
  private ties: Tie[] = [];
  private claims: Claim[] = [];
  /** Handles seen in this room, so "@jess" in a comment can be matched to Jess. */
  private known = new Map<string, string>();
  constructor(private host: string, private now: () => number = Date.now) {}

  /** One frame from the socket: a bundle, a list or a single message. */
  hear(frame: string) {
    let v: unknown;
    try {
      v = JSON.parse(frame);
    } catch {
      return;
    }
    const list = Array.isArray(v) ? v : Array.isArray(obj(v).messages) ? (obj(v).messages as unknown[]) : [v];
    for (const m of list) this.one(obj(m));
  }

  private one(m: Any) {
    const type = str(m.type ?? m.event).replace(/^Webcast/, "").replace(/Message$/, "").toLowerCase();
    const d = obj(m.data);
    const common = obj(d.common);
    const at = this.now();
    if (!this.id) this.id = str(first(common, "roomId") ?? first(d, "roomId") ?? (type === "roominfo" ? dig(d, ["roomId", "room_id", "idStr", "id_str", "id"]) : undefined)).replace(/\D/g, "").slice(0, 30);
    if (type === "roominfo") {
      const s = Number(dig(d, ["createTime", "create_time", "startTime", "start_time"]) ?? 0);
      const ms = s > 1e12 ? s : s * 1000;
      if (ms > at - 24 * 3_600_000 && ms <= at + 60_000) this.startedAt = ms;
      this.viewers = int(dig(d, ["userCount", "user_count", "viewerCount"])) || this.viewers;
      this.likes = Math.max(this.likes, int(dig(d, ["likeCount", "like_count"])));
      this.hostId = str(dig(d, ["ownerUserId", "owner_user_id", "ownerId"])) || this.hostId;
      return;
    }
    if (type === "control") {
      if ([3, 4].includes(Number(d.action))) this.ended = true;
      return;
    }
    if (type === "roomuserseq") {
      this.viewers = int(first(d, "viewerCount", "total", "memberCount"));
      return;
    }
    const who = person(d.user ?? d);
    const id = str(first(common, "msgId", "msg_id") ?? first(d, "msgId", "msg_id"));
    if (!who || !id) return;
    if (who.handle) this.known.set(who.handle, who.key);
    const host = who.handle === this.host;
    if (host) this.hostId = who.id;
    // TikTok's own clock when it makes sense, ours when it doesn't.
    const sent = int(first(common, "createTime", "create_time"));
    const said1 = sent > 1e12 ? sent : sent * 1000;
    const when = said1 > at - 10 * 60_000 && said1 <= at + 5_000 ? said1 : at;
    const count = (t: Count["t"], v = 1, more: Partial<Count> = {}) => this.counts.push({ i: id, k: who.key, n: who.name, u: who.handle, t, v, w: when, ...more });
    if (host) {
      // The host isn't in their own standings, but what they said is part of the story. Typing their code here proves the account.
      const said = type === "chat" ? clean(str(first(d, "content", "comment")), 300) : "";
      if (said) count("c", 1, { x: said, h: true });
      const mine = /\bmoon[\s-]*([0-9a-f]{6})\b/i.exec(said)?.[1];
      if (mine) this.claims.push({ code: mine.toUpperCase(), key: who.key, handle: who.handle });
      return;
    }
    if (type === "chat" || type === "emotechat") {
      const text = str(first(d, "content", "comment"));
      // A link code is a secret until it's used, so it never shows up in the receipts.
      count("c", 1, { x: clean(text, 300).replace(/\bmoon[\s-]*[0-9a-f]{6}\b/gi, "moon ******") });
      const code = /\bmoon[\s-]*([0-9a-f]{6})\b/i.exec(text)?.[1];
      if (code && who.handle) this.claims.push({ code: code.toUpperCase(), key: who.key, handle: who.handle });
      const said = new Set([...text.matchAll(/@([\w.]{2,24})/g)].map((x) => this.known.get(x[1].toLowerCase().replace(/\.$/, ""))));
      for (const k of said) if (k && k !== who.key && k !== this.known.get(this.host)) this.tie(id, who.key, k, "m");
    } else if (type === "like") {
      this.likes = Math.max(this.likes, int(first(d, "totalLikeCount", "total")));
      const n = int(first(d, "likeCount", "count"));
      if (n && n <= MAX_BURST) count("l", n);
    } else if (type === "social" || type === "follow" || type === "share") {
      const label = `${type} ${str(obj(common.displayText).key)} ${str(obj(common.displayText).displayType)} ${str(d.displayType)}`.toLowerCase();
      if (label.includes("follow")) count("f");
      else if (label.includes("share")) count("s");
      else if (Number(d.action) === 1) count("f");
      else if (Number(d.action) === 3) count("s");
    } else if (type === "gift") {
      const g = { ...obj(d.giftDetails), ...obj(d.gift) };
      const gid = str(first(d, "giftId", "gift_id") ?? first(g, "id", "giftId"));
      const streak = Number(first(g, "type", "giftType") ?? first(d, "giftType") ?? 0) === 1;
      const over = d.repeatEnd === true || Number(d.repeatEnd) === 1;
      const group = str(first(d, "groupId", "group_id"));
      // Without a group number there's nothing to join a streak's messages together by, so only its last one is safe to count.
      if (streak && !over && !group) return;
      const m = Math.max(1, int(first(d, "repeatCount", "repeat_count")));
      this.theirs = Math.max(this.theirs, int(first(d, "roomFanTicketCount", "room_fan_ticket_count")));
      const to = person(d.toUser);
      const aside = to && (to.handle ? to.handle !== this.host : Boolean(this.hostId) && to.id !== this.hostId) ? to : null;
      if (aside) this.tie(streak ? `g${group || id}` : id, who.key, aside.key, "g");
      const i = streak && group ? `g:${this.id}:${who.key.slice(5)}:${gid}:${group}` : id;
      const was = this.gifts.get(i);
      if (was && was.m > m) { was.f ||= over; return; }
      this.gifts.set(i, {
        i, k: who.key, n: who.name, u: who.handle, gid: gid.slice(0, 24), x: clean(str(first(g, "name", "giftName") ?? first(d, "giftName")) || "Gift", 40), pic: picture(g), each: int(first(g, "diamondCount", "diamond_count") ?? first(d, "diamondCount")), m, f: !streak || over || Boolean(was?.f), ...(aside && { tn: aside.name }), w: was?.w ?? when,
        raw: Object.fromEntries(["repeatCount", "comboCount", "groupCount", "fanTicketCount", "roomFanTicketCount"].flatMap((k) => (int(d[k]) ? [[k, int(d[k])]] : []))),
      });
    } else if (type === "member") count("j");
  }
  private tie(id: string, a: string, b: string, t: Tie["t"]) {
    if (a !== b) this.ties.push({ i: `${id}:${b.slice(5, 13)}`, a, b, t });
  }
  /** What's new since last time. */
  take() {
    const out = { events: this.counts.filter((c) => !c.h), moments: this.counts, gifts: [...this.gifts.values()], ties: this.ties, claims: this.claims };
    this.counts = [];
    this.gifts = new Map();
    this.ties = [];
    this.claims = [];
    return out;
  }
}
