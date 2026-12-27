# Tyrone's side of the connection

Copy into the tyrone-bot repo:

- `websiteSync.js` to `src/utils/websiteSync.js`
- `websiteSyncReady.js` to `src/events/websiteSyncReady.js`

That's all. It uses the `HOLLOW_BRIDGE_KEY` and `HOLLOW_REALM_URL` the bot already has. Set `WEBSITE_SYNC_ENABLED=0` to pause it.

If the public standings are turned off in the bot, no standings are sent.
