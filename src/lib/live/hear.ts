import { createHash } from "node:crypto";

/**
 * Turns what TikTok LIVE sends into what the site counts. No network and no database here, so it can be tested on its own.
 * Messages come from Euler Stream, the same service Tyrone's TikTok connector signs in through. They've renamed fields
 * between versions, so every reader below knows the old names and the new ones.
 */
/** `x` is what was said or which gift, `m` how many of it, `h` the host, `w` when. Those are for the receipts, not the score. */
export type Count = { i: string; k: string; n: string; t: "c" | "l" | "s" | "f" | "g" | "j"; v: number; x?: string; m?: number; h?: boolean; w: number };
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
  private counts: Count[] = [];
  /** Shown in the receipts, never scored: gifts that went to somebody else in the room. */
  private aside: Count[] = [];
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
    const count = (t: Count["t"], v = 1, more: Partial<Count> = {}) => this.counts.push({ i: id, k: who.key, n: who.name, t, v, w: at, ...more });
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
      const streak = Number(first(g, "type", "giftType") ?? 0) === 1;
      const done = d.repeatEnd === true || Number(d.repeatEnd) === 1;
      if (streak && !done) return; // A streak counts once, when it stops.
      const m = Math.max(1, int(d.repeatCount));
      const worth = int(first(g, "diamondCount", "diamond_count")) * m;
      const name = clean(str(first(g, "name", "giftName")) || "Gift", 40);
      const to = person(d.toUser);
      if (to && to.handle && to.handle !== this.host) {
        this.tie(id, who.key, to.key, "g");
        this.aside.push({ i: id, k: who.key, n: who.name, t: "g", v: 0, x: `${name} (${to.name})`, m, w: at });
      } else if (worth) count("g", worth, { x: name, m });
      else count("j");
    } else if (type === "member") count("j");
  }
  private tie(id: string, a: string, b: string, t: Tie["t"]) {
    if (a !== b) this.ties.push({ i: `${id}:${b.slice(5, 13)}`, a, b, t });
  }
  /** What's new since last time. */
  take() {
    const out = { events: this.counts.filter((c) => !c.h), moments: [...this.counts, ...this.aside], ties: this.ties, claims: this.claims };
    this.counts = [];
    this.aside = [];
    this.ties = [];
    this.claims = [];
    return out;
  }
}
