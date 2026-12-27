# Moon Squad site

This is a live community site, not a scaffold. Read `docs/ARCHITECTURE.md` first.

- Tyrone's screen only ever shows the heartbeat line. No face, no eyes, no expressions.
- No names, handles or photos on anything a logged-out visitor can load.
- `src/styles.css` is plain CSS on purpose. Don't add Tailwind's import: its reset changes every button.
- `src/scene` is plain JavaScript using the copy of three.js in `src/vendor`. Don't add a second one.
- All copy lives in `src/app/content.tsx`. Plain, warm, short.
- Changing the sync message? Change `src/lib/squad/contract.ts`, `integrations/tyrone-bot/websiteSync.js` and the tests together.
- Never rename or edit a migration that has shipped. Add a new one.
