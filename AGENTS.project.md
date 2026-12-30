# Moon Squad site

This is a live community site, not a scaffold. Read `docs/ARCHITECTURE.md` first.

- Tyrone's screen only ever shows the heartbeat line. No face, no eyes, no expressions. Georgie, the mini bot, is the exception: Brent's model has eyes. Georgie squeaks and chirps, he never speaks. Call him Georgie on the page, never "mini".
- Rings come from Brent only. Never add one, and never resize, convert or re-save one.
- Dust, eggs and items are never sold for money. What somebody owns is decided on the server.
- Earning rules live in `src/lib/home/bag.ts` and `goods.ts`. Don't work anything out twice.
- No names, handles or photos on anything a logged-out visitor can load. The door and the totals are all they get.
- New member endpoints go through `members()` in `src/lib/home/guard.server.ts`. Never check the login by hand.
- Tyrone talks like a dry, kind cowboy: "partner", "I'll be damned". Never mean, never creepy, no made-up facts about people.
- The map shows somebody's real spot only if they pinned it themselves (`profile.pin`, kept to about a kilometre). Otherwise their light is a random spot in the state or country they show, never near their town, and it says so. A tie is only what was counted. Don't label how people feel.
- Every endpoint in `src/app/api.ts` needs its practice twin, or previews break.
- `src/styles.css` is plain CSS on purpose. Don't add Tailwind's import: its reset changes every button.
- `src/scene` is plain JavaScript using the copy of three.js in `src/vendor`. Don't add a second one.
- Copy lives in `src/app/content.tsx` and `src/app/voice.ts`, and the form's questions in `Gate.tsx`. Plain, warm, short.
- Changing the sync message? Change `src/lib/squad/contract.ts`, `integrations/tyrone-bot/websiteSync.js` and the tests together.
- Never rename or edit a migration that has shipped. Add a new one, and only ever add: no drops, no renames, no clearing out.
- Changed a word on the page? Change the same line in `src/app/words/es.ts` and `fr.ts`. Put `translate="no"` on anything a person typed.
- Only the Campfire half of somebody's memory may reach the campfire. "Just us" never does.
- A draw is decided on the server, once. The animation never picks.

## The look

- Every app is its own place, with its own colours: `[data-app=...]` in `src/styles.css`.
- Apps open full screen from their icon, with the title and Home always at the top. No jump links, no half sheets.
- Things you press are solid and go down when pressed. Metal rims on anything that holds something.
- Lettering is Boldonse for names, headings and numbers, National Park for everything you read. Nothing smaller than 13px.
- MOON SQUAD is real 3D (`src/scene/title.js`), pinned over the flat SVG in the `h1`. The SVG is what shows if the scene can't load.
- Tyrone's tab is a full chat with him standing over it. Words may scroll over him, buttons may not.
- Card phases and Moon Clubs are Tyrone's rules, copied in `src/app/rank.ts`. Change them in tyrone-bot first.

## Layout rules

- One spacing scale: 2 4 8 12 16 24 32 48 64 for page layout. Small optical nudges inside a key, icon or card are fine.
- `--edge` (16 on phones, 24 from 600 wide) is the one side margin. The title, buttons, menu and card contents all line up to it.
- Related things sit 8 to 12 apart, groups 32 apart. Space does the separating, not lines.
- Layout follows the room available, never the device: under 840 wide the home screen is one column. From 840, or a phone on its side, the title and icons sit left and Tyrone right. Apps are full screen everywhere, with their contents centred.
- Every button is at least 44 by 44.
- Text sizes use `calc(N * var(--u))` so they grow with the reader's own text setting. Check at 200%.
- The scene has a pause button and Back closes an open app. Keep both.
