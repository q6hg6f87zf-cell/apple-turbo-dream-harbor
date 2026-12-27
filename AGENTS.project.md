# Moon Squad site

This is a live community site, not a scaffold. Read `docs/ARCHITECTURE.md` first.

- Tyrone's screen only ever shows the heartbeat line. No face, no eyes, no expressions.
- No names, handles or photos on anything a logged-out visitor can load.
- `src/styles.css` is plain CSS on purpose. Don't add Tailwind's import: its reset changes every button.
- `src/scene` is plain JavaScript using the copy of three.js in `src/vendor`. Don't add a second one.
- All copy lives in `src/app/content.tsx`. Plain, warm, short.
- Changing the sync message? Change `src/lib/squad/contract.ts`, `integrations/tyrone-bot/websiteSync.js` and the tests together.
- Never rename or edit a migration that has shipped. Add a new one.

## Layout rules

- One spacing scale: 2 4 8 12 16 24 32 48 64. Nothing in between for gaps, padding or margins.
- `--edge` (16 on phones, 24 from 600 wide) is the one side margin. The title, buttons, menu and card contents all line up to it.
- Related things sit 8 to 12 apart, groups 32 apart. Space does the separating, not lines.
- Layout follows the room available, never the device: under 840 wide is one column with a bottom menu and a card that slides up. From 840, or a phone on its side, it's a menu rail on the left, Tyrone in the middle and a card on the right.
- Every button is at least 44 by 44.
- Text sizes use `calc(N * var(--u))` so they grow with the reader's own text setting. Check at 200%.
- The scene has a pause button and Back closes an open card. Keep both.
