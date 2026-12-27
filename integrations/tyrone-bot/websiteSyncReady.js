"use strict";
// Lives at src/events/websiteSyncReady.js in tyrone-bot.
// During a LIVE: totals every 10 seconds, standings every minute.
// Otherwise: everything every 10 minutes, and straight away when a LIVE ends.
const { Events } = require("discord.js");
const client = require("../utils/hollowClient");
const website = require("../utils/websiteSync");

const TICK = 10_000, LIVE_BOARDS = 60_000, FULL = 600_000;
let busy = false, wasLive = false, boardsAt = 0, fullAt = 0;

async function tick(guildId, now = Date.now()) {
  if (busy || !client.enabled()) return;
  busy = true;
  try {
    const live = Boolean(website.payload(guildId).live);
    const members = now - fullAt >= FULL || (wasLive && !live);
    const boards = members || (live && now - boardsAt >= LIVE_BOARDS);
    if (!live && !members) return;
    const result = await website.sync(guildId, { boards, members });
    if (!result.ok) return;
    wasLive = live;
    if (boards) boardsAt = now;
    if (members) fullAt = now;
  } catch (err) {
    console.warn("[website sync]", String(err?.message || err).slice(0, 160));
  } finally {
    busy = false;
  }
}

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute() {
    const guildId = String(process.env.GUILD_ID || "").trim();
    if (!guildId || /^(0|false|off)$/i.test(process.env.WEBSITE_SYNC_ENABLED || "1")) return;
    setInterval(() => tick(guildId), TICK).unref();
  },
  tick,
};
