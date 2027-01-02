import { tallies, verdict, type Sort, type State, type Won } from "../home/battles";

/**
 * Battles, out of what TikTok LIVE sends. Like hear.ts: no network and no database.
 *
 * Two messages matter. "LinkMicBattle" says who's in it, when it starts and ends, and (once it's over) TikTok's own result.
 * "LinkMicArmies" is the score, sent again each time it moves. Field names are from Euler Stream's published schema; they changed
 * between versions, so every reader knows both. Nobody's promised that each one arrives, which is why everything here copes
 * without, and why `heard` keeps a count of what did.
 */
type Any = Record<string, unknown>;
const obj = (v: unknown): Any => (v && typeof v === "object" && !Array.isArray(v) ? (v as Any) : {});
const first = (o: Any, ...names: string[]) => names.map((n) => o[n]).find((v) => v !== undefined && v !== null && v !== "");
const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" || typeof v === "bigint" ? String(v) : "");
const num = (v: unknown) => { const n = typeof v === "number" ? v : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : 0; return Number.isSafeInteger(n) && n > 0 ? n : 0; };
const idOf = (v: unknown) => { const s = str(v); return /^\d{3,25}$/.test(s) ? s : ""; };
/** TikTok's maps come as an object keyed by somebody's number, or as a list of {key, value}. */
function entries(v: unknown): [string, Any][] {
  if (Array.isArray(v)) return v.map(obj).flatMap((e): [string, Any][] => { const val = "value" in e ? obj(e.value) : e; const k = idOf(first(e, "key")) || idOf(first(val, "userId", "user_id", "anchorIdStr", "anchor_id_str")); return k ? [[k, val]] : []; });
  return Object.entries(obj(v)).flatMap(([k, val]): [string, Any][] => (idOf(k) ? [[k, obj(val)]] : []));
}
/** An enum as its number, or as the end of its name. */
const code = (v: unknown, names: Record<string, number>) => { if (v === undefined || v === null || v === "") return null; if (typeof v === "number") return v; const s = str(v); if (/^\d+$/.test(s)) return Number(s); const k = Object.keys(names).find((n) => s.toUpperCase().endsWith(n)); return k ? names[k] : null; };
const ACTION = { CUT_SHORT: 6, DECLINE_QUIT: 9, DECLINE_OFF_QUIT: 10, LEAVE_LINKMIC: 11, LEAVE_LINK_MIC: 11, QUIT_APPLY: 8, INVITE: 1, REJECT: 2, CANCEL: 3, OPEN: 4, FINISH: 5, ACCEPT: 7 };
const RESULT = { WIN: 0, LOSE: 1, DRAW: 2 };
const REASON = { SCORE_UPDATE: 1, BATTLE_END: 2, OPT_OUT_UPDATE: 3, KEEP_ALIVE: 4, EFFECT_UPDATE: 5 };

export type FightSide = { k: string; n: string; u: string; t: string; s: number; me: boolean; ours: boolean };
/** Somebody's battle points, by TikTok's count. It only ever goes up. */
export type Helper = { k: string; n: string; p: number };
/** One battle as it stands. Sent again whenever it changes, and hearing it twice does no harm. */
export type Fight = { b: string; sort: Sort; state: State; won: Won; /** TikTok's own last word on the score's in. */ final: boolean; s: number; e: number; ours: number; theirs: number; sides: FightSide[]; /** By second since 1970. */ beats: Record<string, [number, number]>; hands: Helper[]; w: number };
/** Something somebody did while one was on. */
export type Rally = { i: string; b: string; k: string; n: string; u: string; t: "c" | "l" | "s" | "f"; v: number };

type Info = { n: string; u: string };
type Live = { b: string; s: number; e: number; state: State; won: Won; final: boolean; info: Map<string, Info>; team: Map<string, string>; score: Map<string, number>; /** TikTok's clock on the last score, so an old one that turns up late is left alone. */ at: number; beats: Map<number, [number, number]>; hands: Map<string, Helper>; type: number; fresh: boolean };
export type Tools = { keyOf(id: string): string; clean(s: string): string; /** Keeps somebody's picture. */ face(id: string, key: string, pic: unknown): void; tally(k: string): void };

/** How long after the bell something somebody did still counts as helping. Messages run a couple of seconds late. */
const LATE = 3_000;
const MOST = 8;
export class Fights {
  private all = new Map<string, Live>();
  private rally: Rally[] = [];
  /** Ones we've already said we can't place. */
  private lost = new Set<string>();
  constructor(private t: Tools) {}

  private get(b: string, at: number): Live {
    let f = this.all.get(b);
    if (!f) {
      f = { b, s: 0, e: 0, state: "on", won: "", final: false, info: new Map(), team: new Map(), score: new Map(), at: 0, beats: new Map(), hands: new Map(), type: 0, fresh: false };
      this.all.set(b, f);
      // Nobody fights eight at once. It's only so a very long LIVE doesn't keep every one it ever heard.
      if (this.all.size > MOST) this.all.delete([...this.all.keys()].find((k) => this.all.get(k)!.state !== "on" && !this.all.get(k)!.fresh) ?? "");
    }
    if (!f.s) f.s = at;
    return f;
  }
  private clock(f: Live, v: unknown, at: number) {
    const c = obj(v);
    const s = num(first(c, "startTimeMs", "start_time_ms"));
    const near = (t: number) => t > at - 3 * 3_600_000 && t < at + 3 * 3_600_000;
    if (s && near(s)) f.s = s;
    const long = num(first(c, "duration")), extra = num(first(c, "extraDurationSecond", "extra_duration_second"));
    const said = num(first(c, "endTimeMs", "end_time_ms"));
    // Ten seconds to an hour is a battle. Anything else is a field that means something different from what it says.
    const e = said && near(said) && said > f.s ? said : long >= 10 && long <= 3600 && s ? f.s + (long + Math.min(extra, 3600)) * 1000 : 0;
    if (e > f.e) f.e = e;
    f.type = code(first(c, "battleType", "battle_type"), { NORMAL_BATTLE: 1, TEAM_BATTLE: 2, INDIVIDUAL_BATTLE: 3, "1_V_N": 4 }) || f.type;
  }
  /** Scores by host, and whoever's sent the most points on each side. */
  private scores(f: Live, armies: unknown, when: number, hostId: string): boolean {
    const list = entries(armies);
    if (!list.length || (when && when < f.at)) return false;
    if (when) f.at = when;
    for (const [id, a] of list) {
      const said = first(a, "hostScore", "host_score", "hostscore");
      f.score.set(id, num(said));
      // The other side's people are their business. Only ours are kept.
      if (id !== hostId) continue;
      for (const u of [a.userArmy, a.user_army, a.userArmies, a.user_armies].filter(Array.isArray).flat().map(obj)) {
        const uid = idOf(first(u, "userId", "user_id")) || idOf(first(u, "userIdStr", "user_id_str"));
        const p = num(u.score);
        if (!uid || !p || uid === hostId || u.isEnigma === true || u.is_enigma === true) continue;
        const k = this.t.keyOf(uid);
        const was = f.hands.get(k);
        f.hands.set(k, { k, n: this.t.clean(str(u.nickname)) || was?.n || "", p: Math.max(p, was?.p ?? 0) });
        this.t.face(uid, k, first(u, "avatarThumb", "avatar_thumb"));
      }
    }
    return true;
  }
  private teams(f: Live, ...lists: unknown[]) {
    for (const t of lists.filter(Array.isArray).flat().map(obj)) {
      const team = str(first(t, "teamId", "team_id"));
      if (!team || team === "0") continue;
      const ids = [...[t.userIds, t.user_ids].filter(Array.isArray).flat(), ...[t.teamUsers, t.team_users].filter(Array.isArray).flat().map((u) => first(obj(u), "userId", "user_id", "userIdStr", "user_id_str"))];
      for (const id of ids.map(idOf)) if (id) f.team.set(id, team);
    }
  }
  /** Where the score stood, by the clock on the wall, so two listeners at once write down the same thing. */
  private beat(f: Live, at: number, hostId: string) {
    const v = this.view(f, hostId);
    if (v.sides.length < 2) return;
    f.beats.set(Math.floor(at / 2_000) * 2, [v.ours, v.theirs]);
  }

  /** Takes a battle message. Anything else is left for somebody else. */
  hear(type: string, d: Any, at: number, hostId: string, hostAt: string): boolean {
    if (type !== "linkmicbattle" && type !== "linkmicarmies" && type !== "linkmicbattlepunishfinish") return false;
    const b = idOf(first(d, "battleId", "battle_id")) || idOf(first(obj(first(d, "battleSettings", "battleSetting", "battle_settings", "battle_setting")), "battleId", "battle_id"));
    if (!b) { this.t.tally("battle.nonumber"); return true; }
    if (type === "linkmicarmies") {
      this.t.tally("battle.score");
      const f = this.get(b, at);
      if (f.final) return true;
      this.clock(f, first(d, "battleSettings", "battle_settings", "battleSetting"), at);
      this.teams(f, d.teamArmies, d.team_armies);
      if (!this.scores(f, first(d, "armies", "battleItems", "battle_items"), num(first(d, "updateBattleScoreTime", "scoreUpdateTime", "score_update_time", "update_battle_score_time")), hostId)) { this.t.tally("battle.bare"); return true; }
      if (code(first(d, "triggerReason", "trigger_reason", "battleStatus", "battle_status"), REASON) === 2) { this.t.tally("battle.bell"); f.state = f.state === "on" ? "over" : f.state; }
      this.beat(f, at, hostId);
      f.fresh = true;
      return true;
    }
    if (type === "linkmicbattlepunishfinish") {
      // The forfeit's done, so the battle certainly is.
      const f = this.all.get(b);
      if (f && f.state === "on") { f.state = "over"; f.fresh = true; }
      this.t.tally("battle.forfeit");
      return true;
    }
    const act = code(d.action, ACTION) ?? 0;
    this.t.tally(`battle.${act}`);
    // Asked for, turned down or called off. There's no battle yet, and there may never be.
    if ([1, 2, 3, 7].includes(act) && !this.all.has(b)) return true;
    const f = this.get(b, at);
    this.clock(f, first(d, "battleSettings", "battleSetting", "battle_settings", "battle_setting"), at);
    for (const [id, a] of entries(first(d, "anchorsInfo", "anchorInfo", "anchors_info", "anchor_info"))) {
      const u = obj(a.user);
      const info = { n: this.t.clean(str(first(u, "nickName", "nickname", "nick_name"))), u: str(first(u, "displayId", "display_id", "uniqueId")).replace(/^@/, "").toLowerCase().slice(0, 40) };
      const was = f.info.get(id);
      f.info.set(id, { n: info.n || was?.n || "", u: info.u || was?.u || "" });
      this.t.tally("battle.named");
      this.t.face(id, this.t.keyOf(id), first(u, "avatarThumb", "avatar_thumb"));
      if (!f.score.has(id)) f.score.set(id, 0);
    }
    this.teams(f, d.teamUsers, d.team_users, d.teamMember, d.team_member, d.teamArmies, d.team_armies, d.teamBattleResult, d.team_battle_result);
    const me = hostId || [...f.info].find(([, i]) => i.u && i.u === hostAt)?.[0] || "";
    if (!f.final) this.scores(f, d.armies, 0, me);
    f.fresh = true;
    if (act === 6 || act === 11) { if (!f.final && f.state === "on") f.state = "cut"; return true; }
    if (act !== 5) return true;
    const res = entries(first(d, "battleResult", "battle_result"));
    if (f.state !== "cut") f.state = "over";
    if (!res.length) { this.t.tally("battle.noresult"); return true; }
    this.t.tally("battle.result");
    for (const [id, r] of res) f.score.set(id, num(r.score));
    const v = this.view(f, me);
    const mine = res.find(([id]) => id === me)?.[1];
    if (!mine || v.sides.length < 2 || !res.some(([id]) => id !== me)) { this.t.tally("battle.half"); return true; }
    f.final = true;
    f.won = f.state === "cut" ? "" : verdict(code(mine.result, RESULT), v.ours, v.theirs);
    if (!f.won) this.t.tally("battle.odd");
    this.beat(f, Math.min(at, f.e || at), me);
    return true;
  }
  private view(f: Live, me: string): Pick<Fight, "sort" | "ours" | "theirs" | "sides"> {
    const ids = [...new Set([...f.info.keys(), ...f.score.keys()])];
    const mine = f.team.get(me);
    const sides = ids.map((id): FightSide => {
      const i = f.info.get(id);
      const t = f.team.get(id);
      return { k: this.t.keyOf(id), n: i?.n || i?.u || "", u: i?.u ?? "", t: t ? `t${t}` : this.t.keyOf(id).slice(5, 13), s: f.score.get(id) ?? 0, me: id === me, ours: id === me || Boolean(mine && t === mine) };
    });
    const teams = new Set(sides.map((s) => s.t)).size;
    return { ...tallies(sides.map((s) => ({ team: s.t, ours: s.ours, score: s.s }))), sides, sort: sides.length <= 2 ? "duel" : teams < sides.length ? "team" : "many" };
  }

  /** Which one's on at this moment, if any. What people do counts towards it until the bell. */
  on(when: number): string {
    for (const f of [...this.all.values()].reverse()) if (f.score.size > 1 && when >= f.s && (f.state === "on" ? !f.e || when <= f.e + LATE : Boolean(f.e) && when <= f.e)) return f.b;
    return "";
  }
  helped(r: Omit<Rally, "b">, when: number) { const b = this.on(when); if (b) this.rally.push({ ...r, b }); }
  /** Something's changed since last time. */
  get news() { return this.rally.length > 0 || [...this.all.values()].some((f) => f.fresh); }
  /** What's new. `hostId` is whoever's LIVE this is: a battle where we can't tell which side is theirs is held back until we can. */
  take(hostId: string, hostAt: string, at: number): { fights: Fight[]; rally: Rally[] } {
    const fights: Fight[] = [];
    const known = new Set<string>();
    for (const f of this.all.values()) {
      const me = (hostId && (f.info.has(hostId) || f.score.has(hostId)) ? hostId : "") || [...f.info].find(([, i]) => i.u && i.u === hostAt)?.[0] || "";
      const v = this.view(f, me);
      if (!me || v.sides.length < 2) { if (!this.lost.has(f.b)) { this.lost.add(f.b); this.t.tally(me ? "battle.alone" : "battle.nohost"); } continue; }
      known.add(f.b);
      if (!f.fresh) continue;
      f.fresh = false;
      fights.push({ b: f.b, state: f.state, won: f.won, final: f.final, s: f.s, e: f.e, ...v, beats: Object.fromEntries(f.beats), hands: [...f.hands.values()], w: f.at || at });
      f.beats.clear();
    }
    const rally = this.rally.filter((r) => known.has(r.b));
    // Anything for a battle we can't place yet waits with it, up to a point.
    this.rally = this.rally.filter((r) => !known.has(r.b)).slice(-4000);
    return { fights, rally };
  }
}
