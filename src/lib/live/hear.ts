import { createHash } from "node:crypto";
import { Fights } from "./fight";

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
/** Somebody's profile picture on TikTok. `src` stays the same until they change it; the address around it doesn't. */
export type Pic = { k: string; src: string; url: string };
/** Somebody's level in the host's Fan Club, once two messages have agreed on it. `how` is which part of the message said so. */
export type Fan = { k: string; lv: number; z: boolean; s: number | null; how: "club" | "event" | "badge"; w: number };
/** What TikTok itself says a level runs from and to. */
export type FanRule = { lv: number; lo: number; hi: number };
/** Somebody's gifter level, which is TikTok's own and goes with them from LIVE to LIVE. Two messages have to agree on it first. */
export type Grade = { k: string; lv: number; w: number };
/** What came down the line in one LIVE, counted by kind. No names in it: it's for telling a quiet person from one TikTok never sent. */
export type Heard = Record<string, number>;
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

/** TikTok's own picture servers and nowhere else. */
const OURS = /^https:\/\/[\w.-]+\.(tiktokcdn(-\w+)?|ibyteimg|byteimg)\.com\/\S{1,900}$/;
/** An address out of any of the shapes TikTok puts a picture in. Phones and browsers can all open webp, jpeg and png; not all of them open heic. */
export function address(v: unknown): string {
  const i = obj(v);
  const list = typeof v === "string" ? v : first(i, "urlList", "url_list", "url", "urls", "mUrls");
  const all = (Array.isArray(list) ? list.map(str) : [str(list)]).filter((x) => OURS.test(x));
  return all.find((x) => /\.webp/.test(x)) ?? all.find((x) => /\.(jpe?g|png)/.test(x)) ?? all.find((x) => !/\.(heic|avif)/.test(x)) ?? "";
}
const hash = (s: string) => `moon_${createHash("sha256").update(s).digest("hex").slice(0, 18)}`;
type Who = { id: string; handle: string; key: string; name: string; pic: string; /** Their TikTok's set to private. */ shut: boolean; /** What we know them by: a number that never changes, their @, or only a name. */ by: "id" | "at" | "name" };
/**
 * Whoever sent it. Most come with a number that's theirs for good. TikTok leaves things out for some people (private accounts and
 * anybody hiding their name, most of all), so with no number they go by their @, and with no @ by the name on the screen.
 * They used to be dropped, and what they said went with them.
 */
function person(raw: unknown, room = ""): Who | null {
  const u = obj(raw);
  const id = str(first(u, "userId", "id", "idStr", "user_id", "userIdStr"));
  const handle = str(first(u, "uniqueId", "displayId", "unique_id", "display_id", "username")).replace(/^@/, "").toLowerCase().slice(0, 40);
  const said = clean(str(first(u, "nickname", "nickName", "nick_name", "desensitizedNickname")));
  const pic = ["avatarThumb", "avatar_thumb", "profilePicture", "avatarMedium", "avatar_medium", "avatarJpg", "avatarLarge", "avatar_large", "profilePictureUrl", "avatarUrl"].map((k) => address(u[k])).find(Boolean) ?? "";
  const shut = [1, true, "1", "true"].includes(first(u, "secret", "isPrivate", "privateAccount") as number) || obj(first(u, "enigmaInfo", "enigma_info")).isEnigmaMaskOn === true;
  const name = said || handle;
  if (/^\d{3,25}$/.test(id)) return { id, handle, key: keyOf(id), name: name || "Somebody", pic, shut, by: "id" };
  const sec = str(first(u, "secUid", "sec_uid", "webcastUid"));
  if (handle) return { id: "", handle, key: hash(`at:${handle}`), name, pic, shut, by: "at" };
  if (sec.length > 8) return { id: "", handle, key: hash(`sec:${sec}`), name: name || "Somebody private", pic, shut: true, by: "name" };
  return name ? { id: "", handle, key: hash(`name:${room}:${name}`), name, pic, shut: true, by: "name" } : null;
}
/** The gift's own picture, from TikTok's servers and nowhere else. */
function picture(g: Any): string {
  const u = address(first(g, "image", "icon", "giftImage")) || address(first(g, "giftPictureUrl"));
  return u.length <= 420 ? u : "";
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

const TOP_FAN = 50;
const yes = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";
type Reading = { lv: number; z: boolean; s: number | null; how: Fan["how"] };
/**
 * What one message says about somebody's place in a Fan Club. There are a few spots it might be, and nobody's written down which of
 * them TikTok really fills in, so each one gets counted. Only two can be trusted to be about THIS host: their club, when it carries
 * the host's number, and the badge beside their name, which TikTok only shows in the room it belongs to. A level with no host on it
 * is counted and never used, because it could be for somebody else's club.
 */
function fanOf(u: Any, hostId: string, tally: (k: string) => void): Reading | null {
  const level = (v: unknown) => { const n = int(v); if (n > TOP_FAN) tally("odd"); return n <= TOP_FAN ? n : 0; };
  let club: Reading | null = null;
  let other = 0;
  const f = obj(first(u, "fansClub", "fans_club"));
  for (const c of [f.data, ...Object.values(obj(first(f, "preferData", "prefer_data")))].map(obj)) {
    const lv = level(c.level);
    if (!lv) continue;
    const anchor = str(first(c, "anchorId", "anchor_id"));
    if (!hostId || !anchor) { tally(anchor ? "club.early" : "club.whose"); continue; }
    if (anchor !== hostId) { tally("club.other"); other = lv; continue; }
    tally("club");
    club = { lv, z: Number(first(c, "userFansClubStatus", "user_fans_club_status")) === 2 || /INACTIVE/i.test(str(c.userFansClubStatus)), s: null, how: "club" };
  }
  const info = obj(first(u, "fansClubInfo", "fans_club_info"));
  if (int(first(info, "fansLevel", "fans_level"))) tally("info");
  let badge: Reading | null = null;
  for (const b of [u.badges, u.badgeList, u.badge_list].filter(Array.isArray).flat().map(obj)) {
    const scene = str(first(b, "badgeScene", "badgeSceneType", "badge_scene"));
    if (scene !== "10" && !/(^|_)FANS$/.test(scene)) continue;
    const said = str(first(obj(b.combine), "str"));
    const lv = level(first(obj(first(b, "logExtra", "privilegeLogExtra", "log_extra")), "level") ?? (/^\d{1,2}$/.test(said) ? said : 0));
    if (!lv) { tally("badge.bare"); continue; }
    tally("badge");
    const z = /^(1|.*SHADOW)$/.test(str(first(b, "displayStatus", "display_status"))) || /gr[ae]y/i.test(JSON.stringify(obj(b.combine).icon ?? ""));
    if (z) tally("badge.gray");
    badge = { lv, z, s: null, how: "badge" };
  }
  if (club && badge) tally(club.lv === badge.lv ? "agree" : "differ");
  if (club) return { ...club, z: club.z || Boolean(badge?.z) };
  // The only club it names is somebody else's, and the badge says the same number. Then it's most likely theirs too.
  return badge && badge.lv !== other ? badge : null;
}

export const TOP_GRADE = 50;
/** TikTok's gifter badge: scene 8, "USER_GRADE". It's the same one wherever they go, so it needn't say whose LIVE it's from. */
function gradeOf(u: Any, tally: (k: string) => void): number {
  for (const b of [u.badges, u.badgeList, u.badge_list].filter(Array.isArray).flat().map(obj)) {
    const scene = str(first(b, "badgeScene", "badgeSceneType", "badge_scene"));
    if (scene !== "8" && !/(^|_)USER_GRADE$/.test(scene)) continue;
    if (b.display === false) { tally("grade.hidden"); continue; }
    const said = str(first(obj(b.combine), "str"));
    const lv = int(first(obj(first(b, "logExtra", "privilegeLogExtra", "log_extra")), "level") ?? (/^\d{1,2}$/.test(said) ? said : 0));
    if (!lv) { tally("grade.bare"); continue; }
    tally("grade");
    return lv;
  }
  return 0;
}

/** The part of a picture's address that says which picture it is. The rest is a pass that runs out. */
const pathOf = (url: string) => { try { return new URL(url).pathname.replace(/~.*$/, "").slice(0, 300); } catch { return ""; } };
/** Kinds of message somebody types: a comment, a sticker with words, a question, one that goes across the screen. */
export const SAID: ReadonlySet<string> = new Set(["chat", "emotechat", "screenchat", "questionnew", "superfanchat"]);
/** Kinds worth keeping a tally of. */
const KEEP = new Set([...SAID, "like", "social", "follow", "share", "gift", "member"]);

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
  /** Everybody seen in this room by the number that's theirs, so a message that left the number out still lands on them. */
  private sure = new Map<string, string>();
  /** People only known by their @ so far. The database may know them better. */
  private loose = new Map<string, string>();
  private pics = new Map<string, Pic>();
  private shown = new Map<string, string>();
  private here = new Set<string>();
  private priv = new Set<string>();
  private newPriv: string[] = [];
  /** How much of each kind has come down the line. */
  heard: Heard = {};
  /** The same for everything about the Fan Club, on its own so neither can crowd the other out. */
  fanHeard: Heard = {};
  /** The last level heard for each person, which message it was in, and whether a second one's agreed. */
  private fanSaid = new Map<string, { lv: number; msg: string; sure: boolean; told: number; z: boolean }>();
  private fans = new Map<string, Fan>();
  private gradeSaid = new Map<string, { lv: number; msg: string; told: number }>();
  private grades = new Map<string, Grade>();
  private rules = new Map<number, FanRule>();
  constructor(private host: string, private now: () => number = Date.now) {}
  /** Battles. They're handed over on their own, more often than the rest. */
  readonly fights = new Fights({ keyOf, clean: (s) => clean(s), tally: (k) => this.tally(k), face: (id, k, pic) => this.keep(k, address(pic)) });
  /** What's changed in them since last time. */
  battles() { return this.fights.take(this.hostId, this.host, this.now()); }
  private tally(k: string) { if (k in this.heard || Object.keys(this.heard).length < 60) this.heard[k] = (this.heard[k] ?? 0) + 1; }

  private fanTally = (k: string) => { if (k in this.fanHeard || Object.keys(this.fanHeard).length < 40) this.fanHeard[k] = (this.fanHeard[k] ?? 0) + 1; };
  /** Anything a message says about somebody's Fan Club level. One message on its own is never believed: the next one has to agree. */
  private fan(type: string, d: Any, raw: unknown, msg: string, at: number) {
    const barrage = type === "barrage" ? obj(d.fansLevelParam) : {};
    const u = obj(barrage.user ?? raw);
    const w = this.meet(person(u, this.id));
    if (!w || w.by === "name" || (w.handle ? w.handle === this.host : Boolean(this.hostId) && w.id === this.hostId)) return;
    this.fanTally("people.heard");
    let r = fanOf(u, this.hostId, this.fanTally);
    // The banner that goes across the screen when somebody goes up.
    const up = int(barrage.currentGrade);
    if (up && up <= TOP_FAN) { this.fanTally("banner"); r ??= { lv: up, z: false, s: null, how: "badge" }; }
    // A message all about the club. The way we listen now it may never come, but it's the one with TikTok's own numbers in it.
    const e = obj(first(d, "fansLevelInfo", "fans_level_info"));
    if (int(e.level)) {
      const whose = str(first(e, "anchorid", "anchorId", "anchor_id"));
      this.fanTally(!whose || !this.hostId ? "event.whose" : whose === this.hostId ? "event" : "event.other");
      if (this.hostId && whose === this.hostId && int(e.level) <= TOP_FAN) r = { lv: int(e.level), z: yes(e.isSleeping), s: int(e.score) || null, how: "event" };
      const rule = obj(e.fansScoreRule);
      const [lv, lo, hi] = [int(rule.level), int(rule.levelMinScore), int(rule.levelMaxScore)];
      if (lv && lv <= TOP_FAN && hi > lo) { this.fanTally("rule"); this.rules.set(lv, { lv, lo, hi }); }
    }
    if (!r) return;
    const was = this.fanSaid.get(w.key);
    const same = was?.lv === r.lv;
    const now = { lv: r.lv, msg, z: r.z, sure: Boolean(same && (was!.sure || was!.msg !== msg)), told: same ? was!.told : 0 };
    this.fanSaid.set(w.key, now);
    // Once it's known it's only worth writing down again now and then, unless it's changed.
    if (!now.sure || (now.told && at - now.told < 60_000 && was!.z === r.z && r.s === null)) return;
    now.told = at;
    this.fans.set(w.key, { k: w.key, ...r, w: at });
  }

  /** Their gifter level, off the badge beside their name. One TikTok's been told not to show isn't read. */
  private grade(type: string, d: Any, raw: unknown, msg: string, at: number) {
    const barrage = type === "barrage" ? obj(first(d, "userGradeParam", "user_grade_param")) : {};
    const u = obj(barrage.user ?? raw);
    const w = this.meet(person(u, this.id));
    if (!w || w.by === "name") return;
    let lv = int(first(barrage, "currentGrade", "current_grade"));
    if (lv) this.fanTally("grade.banner");
    else lv = gradeOf(u, this.fanTally);
    if (!lv) return;
    if (lv > TOP_GRADE) return this.fanTally("grade.odd");
    const was = this.gradeSaid.get(w.key);
    const sure = was?.lv === lv && (was.told > 0 || was.msg !== msg);
    const told = was?.lv === lv ? was.told : 0;
    this.gradeSaid.set(w.key, { lv, msg, told: sure && !(told && at - told < 600_000) ? at : told });
    if (sure && !(told && at - told < 600_000)) this.grades.set(w.key, { k: w.key, lv, w: at });
  }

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
      // The people TikTok lists at the top of the room are in it, whether or not they've said a word.
      for (const r of [d.ranksList, d.ranks, d.seatsList, d.seats, d.topViewers].filter(Array.isArray).flat().slice(0, this.id ? 60 : 0)) {
        this.fan(type, {}, obj(r).user, str(first(common, "msgId", "msg_id")) || String(at), at);
        this.grade(type, {}, obj(r).user, str(first(common, "msgId", "msg_id")) || String(at), at);
        const w = this.meet(person(obj(r).user, this.id));
        if (w && w.by !== "name" && w.handle !== this.host && w.id !== this.hostId && !this.here.has(w.key)) { this.here.add(w.key); this.counts.push({ i: `in:${this.id}:${w.key.slice(5)}`, k: w.key, n: w.name, u: w.handle, t: "j", v: 1, w: at }); }
      }
      return;
    }
    if (this.fights.hear(type, d, at, this.hostId, this.host)) return;
    if (d.user || type === "barrage") this.grade(type, d, d.user, str(first(common, "msgId", "msg_id")) || String(at), at);
    if (d.user || type === "barrage" || d.fansLevelInfo) this.fan(type, d, d.user, str(first(common, "msgId", "msg_id")) || String(at), at);
    const words = str(first(d, "content", "comment") ?? first(obj(d.details), "text", "content") ?? first(d, "text", "questionText"));
    // A comment with nobody's name on it is still something that was said.
    const who = this.meet(person(d.user ?? obj(d.details).user ?? d, this.id) ?? (words && SAID.has(type) ? { id: "", handle: "", key: hash(`private:${this.id}`), name: "Somebody private", pic: "", shut: true, by: "name" } : null));
    if (KEEP.has(type)) this.tally(type);
    if (!who) { if (KEEP.has(type)) this.tally(`${type}.nobody`); return; }
    if (who.by !== "id" && KEEP.has(type)) this.tally(`${type}.${who.by}`);
    if (who.shut && !this.priv.has(who.key)) { this.priv.add(who.key); this.newPriv.push(who.key); }
    // Every message should carry its own number. One that doesn't gets one made from what's in it, the same every time it's heard.
    const id = str(first(common, "msgId", "msg_id") ?? first(d, "msgId", "msg_id")) || `x${hash([this.id, type, who.key, words, str(first(common, "createTime", "create_time")) || Math.floor(at / 30_000), str(d.repeatCount), str(d.totalLikeCount ?? d.total)].join("|")).slice(5)}`;
    this.here.add(who.key);
    const host = who.handle ? who.handle === this.host : Boolean(this.hostId) && who.id === this.hostId;
    if (host) this.hostId = who.id;
    // TikTok's own clock when it makes sense, ours when it doesn't.
    const sent = int(first(common, "createTime", "create_time"));
    const said1 = sent > 1e12 ? sent : sent * 1000;
    const when = said1 > at - 10 * 60_000 && said1 <= at + 5_000 ? said1 : at;
    const count = (t: Count["t"], v = 1, more: Partial<Count> = {}) => {
      this.counts.push({ i: id, k: who.key, n: who.name, u: who.handle, t, v, w: when, ...more });
      // Turning up isn't helping. Anything else somebody does while a battle's on is.
      if (!host && t !== "j") this.fights.helped({ i: id, k: who.key, n: who.name, u: who.handle, t, v }, when);
    };
    if (host) {
      // The host isn't in their own standings, but what they said is part of the story. Typing their code here proves the account.
      const said = type === "chat" ? clean(words, 300) : "";
      if (said) count("c", 1, { x: said, h: true });
      const mine = /\bmoon[\s-]*([0-9a-f]{6})\b/i.exec(said)?.[1];
      if (mine) this.claims.push({ code: mine.toUpperCase(), key: who.key, handle: who.handle });
      return;
    }
    if (SAID.has(type)) {
      const text = words;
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
    } else if (type === "member" || type === "presence" || type === "join" || type === "syntheticjoin") count("j");
  }
  /** Remembers a face and a handle, and gives somebody the same key they had before when TikTok leaves their number out. */
  private meet(w: Who | null): Who | null {
    if (!w) return null;
    if (w.by === "id") { if (w.handle) this.sure.set(w.handle, w.key); this.loose.delete(w.handle); }
    else if (w.handle) { const k = this.sure.get(w.handle); if (k) w.key = k; else this.loose.set(w.handle, w.key); }
    if (w.handle) this.known.set(w.handle, w.key);
    if (w.by !== "name") this.keep(w.key, w.pic);
    return w;
  }
  private keep(k: string, url: string) {
    const src = url && pathOf(url);
    if (src && this.shown.get(k) !== src) { this.shown.set(k, src); this.pics.set(k, { k, src, url }); }
  }
  private tie(id: string, a: string, b: string, t: Tie["t"]) {
    if (a !== b) this.ties.push({ i: `${id}:${b.slice(5, 13)}`, a, b, t });
  }
  /** What's new since last time. */
  take() {
    const out = { events: this.counts.filter((c) => !c.h), moments: this.counts, gifts: [...this.gifts.values()], ties: this.ties, claims: this.claims, fans: [...this.fans.values()], rules: [...this.rules.values()], grades: [...this.grades.values()], pics: [...this.pics.values()], /** People whose TikTok is private. */ shut: this.newPriv, /** Known only by an @ so far: which key they were given, by @. */ loose: new Map(this.loose) };
    this.pics = new Map();
    this.newPriv = [];
    this.counts = [];
    this.gifts = new Map();
    this.ties = [];
    this.claims = [];
    this.fans = new Map();
    this.rules = new Map();
    this.grades = new Map();
    return out;
  }
}
