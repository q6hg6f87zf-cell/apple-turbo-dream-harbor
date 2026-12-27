"use strict";
// Sends the Moon Squad site a copy of what Tyrone already knows: your LIVE totals,
// the standings and who is in the squad. Lives at src/utils/websiteSync.js in tyrone-bot.
//
// Never sent: gift values, TikTok handles, photos, comment text, private notes.

const crypto = require("node:crypto");

const PERIODS = ["live", "today", "week", "month", "all"];
const CATEGORIES = ["points", "comments", "likes", "shares", "lives"];
const TOP = 100;
const MAX_ROWS = 500;

const whole = (v) => Math.max(0, Math.trunc(Number(v) || 0));
const name = (v, fallback) => String(v || "").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim().slice(0, 60) || fallback;

function liveOf(sessions) {
  const s = [...sessions].sort((a, b) => Number(b.startedAt) - Number(a.startedAt))[0];
  if (!s) return null; // The site ends the LIVE itself when this goes quiet.
  return {
    id: String(s.sessionId), on: true, startedAt: whole(s.startedAt || s.detectedAt), endedAt: 0,
    viewers: whole(s.currentViewers), peak: whole(s.peakViewers), likes: whole(s.totalLikes), comments: whole(s.observedComments), shares: whole(s.observedShares),
  };
}

// The site makes its own keys from TikTok's number for a person, so his history lines up with what the site counts now.
function starKey(row, publicRow, tiktokId) {
  const id = tiktokId(row);
  return /^\d{3,25}$/.test(String(id || "")) ? "moon_" + crypto.createHash("sha256").update(`uid:${id}`).digest("hex").slice(0, 18) : publicRow(row).key;
}

function boardOf(snapshot, period, publicRow, linked, startTimes, tiktokId) {
  const { start, end } = snapshot.bounds;
  const keep = new Set(linked);
  for (const c of CATEGORIES) [...snapshot.rows].filter((r) => r[c] > 0).sort((a, b) => b[c] - a[c]).slice(0, TOP).forEach((r) => keep.add(r.key));
  const sum = (c) => snapshot.rows.reduce((n, r) => n + whole(r[c]), 0);
  return {
    period, key: String(snapshot.bounds.key || period), label: String(snapshot.bounds.label || period),
    totals: { people: snapshot.rows.length, comments: sum("comments"), likes: sum("likes"), shares: sum("shares"), lives: startTimes.filter((at) => at >= start && at < end).length },
    rows: snapshot.rows.filter((r) => keep.has(r.key)).sort((a, b) => b.points - a.points).slice(0, MAX_ROWS).map((r) => {
      const move = r.ranks?.points?.movement;
      return {
        key: starKey(r, publicRow, tiktokId), name: name(r.name, "Moon Squad member"), points: Math.round(Math.max(0, Number(r.points) || 0) * 10) / 10,
        comments: whole(r.comments), likes: whole(r.likes), shares: whole(r.shares), lives: whole(r.lives), movement: Number.isInteger(move) ? move : null,
      };
    }),
  };
}

function defaults() {
  const standings = require("../tiktok/moonStandings");
  const store = require("../tiktok/store");
  const isBrent = (s, guildId) => s.guildId === guildId && String(s.username || "").replace(/^@/, "").toLowerCase() === standings.OWNER
    && !/^(MANUAL|USER_PROVIDED)$/i.test(s.source || "") && !/^(manual:|poll:)/i.test(s.roomId || "");
  return {
    snapshot: standings.snapshot, publicRow: standings.publicRow, mine: standings.mine,
    tiktokId: (row) => {
      if (String(row.key).startsWith("tiktok:")) return String(row.key).slice(7);
      return row.personId ? require("../tiktok/network/identityStore").getPerson(row.personId)?.tiktokUserId || "" : "";
    },
    openSessions: (guildId) => store.openSessions().filter((s) => isBrent(s, guildId)),
    startTimes: (guildId) => standings.retainedSessions(guildId).map((s) => Number(s.startedAt || 0)),
    riders: (guildId) => require("./roster").riders(guildId),
    standingsOn: (guildId) => require("../tiktok/moonScorePublisher").publicEnabled(guildId),
    send: (body) => require("./hollowClient").call("/api/squad/sync", { method: "POST", body }),
  };
}

// boards: include the standings. members: include the member list too (heavier, so less often).
function payload(guildId, { boards = false, members = false } = {}, deps = defaults(), now = Date.now()) {
  const out = { v: 1, revision: now, sentAt: now, live: liveOf(deps.openSessions(guildId)), boards: [], members: [] };
  const on = deps.standingsOn(guildId);
  const linked = new Set();
  if (members) {
    const all = on ? deps.snapshot(guildId, "all") : null;
    out.members = deps.riders(guildId).filter((r) => /^\d{17,22}$/.test(String(r.userId))).map((r) => {
      const row = all ? deps.mine(all, r.userId) : null;
      if (row) linked.add(row.key);
      return { discordId: String(r.userId), name: name(r.given || r.discord, "Moon Squad member"), person: row ? starKey(row, deps.publicRow, deps.tiktokId) : null };
    });
  }
  if (boards && on) {
    const startTimes = deps.startTimes(guildId);
    out.boards = PERIODS.map((p) => boardOf(deps.snapshot(guildId, p), p, deps.publicRow, linked, startTimes, deps.tiktokId));
  }
  return out;
}

async function sync(guildId, options, deps = defaults()) {
  const result = await deps.send(payload(guildId, options, deps));
  if (!result.ok) console.warn("[website sync]", result.status, result.error);
  return result;
}

module.exports = { payload, sync };
