/**
 * The one message Tyrone sends the site, and the shapes the site hands out.
 * Nothing to run in the import below, so the browser, the server and the tests can all share this file.
 *
 * Fields are copied one by one. Anything extra in a payload (a TikTok handle, a
 * gift total) is dropped here and never reaches the database.
 */

import type { Mini } from "../home/shape";

export const PERIODS = ["live", "today", "week", "month", "all"] as const;
export type Period = (typeof PERIODS)[number];
export const CATEGORIES = ["points", "comments", "likes", "shares", "lives"] as const;
export type Category = (typeof CATEGORIES)[number];

export type SyncRow = {
  key: string;
  name: string;
  points: number;
  comments: number;
  likes: number;
  shares: number;
  lives: number;
  movement: number | null;
};
export type SyncBoard = {
  period: Period;
  key: string;
  label: string;
  totals: { people: number; comments: number; likes: number; shares: number; lives: number };
  rows: SyncRow[];
};
export type SyncLive = {
  id: string;
  on: boolean;
  startedAt: number;
  endedAt: number;
  viewers: number;
  peak: number;
  likes: number;
  comments: number;
  shares: number;
};
export type SyncMember = { discordId: string; name: string; person: string | null };
export type SyncPayload = {
  v: 1;
  revision: number;
  sentAt: number;
  live: SyncLive | null;
  boards: SyncBoard[];
  members: SyncMember[];
};

/** What anyone may see. Totals only: there is no field here that could hold a person. */
export type Pulse = {
  live: null | { startedAt: string; viewers: number; peak: number; likes: number; comments: number; shares: number; /** False when Brent flipped the switch himself, so there are no numbers yet. */ counted: boolean };
  week: null | { people: number; comments: number; likes: number; lives: number };
  /** When Tyrone last checked in. Null until his first message. */
  updatedAt: string | null;
  /** Nobody is listening to TikTok and it's time somebody looked. A member's browser answers this. */
  knock?: boolean;
  /** An egg drop is open. Everybody here can pick one up. */
  drop?: { id: string; until: number } | null;
};
export type BoardRow = { key: string; name: string | null; value: number; rank: number; movement: number | null; me: boolean; /** Set when they have an account here and aren't hiding. */ u?: string; mini?: Mini; face?: string; /** Their TikTok picture, when they've no page here. */ pic?: string; /** No page here, but there's a TikTok card to open. Their @ isn't in this: it's on the card, for members. */ card?: true; /** TikTok's gifter level, once Brent's switched those on. */ grade?: number };
export type Board = { period: Period; category: Category; label: string; people: number; updatedAt: string; rows: BoardRow[]; me: BoardRow | null };
const LIMIT = { boards: 5, rows: 500, members: 5000 };
const MAX = Number.MAX_SAFE_INTEGER;

class Bad extends Error {}
const fail = (what: string): never => {
  throw new Bad(what);
};
const obj = (v: unknown, what: string) =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : fail(what);
const list = (v: unknown, max: number, what: string) => (Array.isArray(v) && v.length <= max ? v : fail(what));
const int = (v: unknown, what: string, max = 2_147_483_647) =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : fail(what);
const text = (v: unknown, max: number, what: string) => {
  // eslint-disable-next-line no-control-regex
  const s = typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim() : "";
  return s ? [...s].slice(0, max).join("") : fail(what);
};
const key = (v: unknown) => (typeof v === "string" && /^moon_[0-9a-f]{18}$/.test(v) ? v : fail("person key"));

export function parseSync(input: unknown, now = Date.now()): { ok: true; value: SyncPayload } | { ok: false; error: string } {
  try {
    const p = obj(input, "payload");
    if (p.v !== 1) fail("version");
    const sentAt = int(p.sentAt, "sentAt", MAX);
    if (Math.abs(now - sentAt) > 10 * 60_000) fail("sentAt is too far from now");
    const boards = list(p.boards, LIMIT.boards, "boards").map((raw): SyncBoard => {
      const b = obj(raw, "board");
      const period = PERIODS.find((x) => x === b.period) ?? (fail("period") as never);
      const t = obj(b.totals, "totals");
      const seen = new Set<string>();
      const rows = list(b.rows, LIMIT.rows, "rows").map((r0): SyncRow => {
        const r = obj(r0, "row");
        const k = key(r.key);
        if (seen.has(k)) fail("duplicate person");
        seen.add(k);
        const points = typeof r.points === "number" && Number.isFinite(r.points) && r.points >= 0 ? Math.round(r.points * 10) / 10 : fail("points");
        const movement = r.movement == null ? null : typeof r.movement === "number" && Number.isInteger(r.movement) ? r.movement : fail("movement");
        return { key: k, name: text(r.name, 60, "name"), points, movement, comments: int(r.comments, "comments"), likes: int(r.likes, "likes", MAX), shares: int(r.shares, "shares"), lives: int(r.lives, "lives") };
      });
      return {
        period,
        key: text(b.key, 80, "period key"),
        label: text(b.label, 60, "label"),
        totals: { people: int(t.people, "people"), comments: int(t.comments, "comments", MAX), likes: int(t.likes, "likes", MAX), shares: int(t.shares, "shares", MAX), lives: int(t.lives, "lives") },
        rows,
      };
    });
    if (new Set(boards.map((b) => b.period)).size !== boards.length) fail("duplicate period");
    let live: SyncLive | null = null;
    if (p.live != null) {
      const l = obj(p.live, "live");
      if (typeof l.on !== "boolean") fail("live.on");
      live = {
        id: text(l.id, 96, "live.id"), on: l.on as boolean, startedAt: int(l.startedAt, "startedAt", MAX), endedAt: int(l.endedAt, "endedAt", MAX),
        viewers: int(l.viewers, "viewers"), peak: int(l.peak, "peak"), likes: int(l.likes, "likes", MAX), comments: int(l.comments, "comments"), shares: int(l.shares, "shares"),
      };
    }
    const people = new Set<string>();
    const ids = new Set<string>();
    const members = list(p.members, LIMIT.members, "members").map((raw): SyncMember => {
      const m = obj(raw, "member");
      const discordId = typeof m.discordId === "string" && /^\d{17,22}$/.test(m.discordId) ? m.discordId : fail("discord id");
      if (ids.has(discordId)) fail("duplicate member");
      ids.add(discordId);
      let person = m.person == null ? null : key(m.person);
      // Two accounts claiming one star: neither gets it, rather than guessing.
      if (person && people.has(person)) person = null;
      if (person) people.add(person);
      return { discordId, name: text(m.name, 60, "member name"), person };
    });
    return { ok: true, value: { v: 1, revision: int(p.revision, "revision", MAX), sentAt, live, boards, members } };
  } catch (e) {
    if (e instanceof Bad) return { ok: false, error: e.message };
    throw e;
  }
}
