# Prompt for Gemini Neon: finish Private Messages for Moon Squad

Copy everything below this line into Gemini Neon.

---

You're taking over a live website from another developer (Claude). Your job is to **finish one feature, Private Messages, to the same quality as the rest of the site, and stop there.** Real people use this site every day. Read this whole prompt before you change anything.

## The project

- Repo: `q6hg6f87zf-cell/apple-turbo-dream-harbor`. Live at thehollowrealm.com. It's the Moon Squad community site, run by Brent.
- **Work on the branch `moon-squad-site`. The unfinished messages work is already there, on the newest commit.** Run `git fetch`, then check that branch out.
- `main` is the live site. Anything pushed to `main` goes live within two minutes and runs its database migrations. **Never push or merge to `main` unless Brent says "Live" in his latest message, about the exact thing you've just shown him.**
- Pushing `moon-squad-site` makes a preview. Previews use a pretend "practice" mode in the browser and never touch the real database.
- Stack: TanStack Start, React 19, Vite, Nitro on Vercel, Postgres on Neon, Three.js r170 (vendored), plain CSS in `src/styles.css`. Don't add packages, a CSS framework, a component library or a new font.
- Read `docs/ARCHITECTURE.md` first. `AGENTS.md` was written for a different tool (Grok Build), so don't follow it.

## Where things stand

**Live already:** everything up to and including Friends (lanterns, adding, blocking).

**Built, on the branch, not live:** Private Messages.
- Server: `migrations/0046_messages.sql`, `src/lib/home/notes.ts` (rules), `src/lib/home/notes.server.ts`, `src/routes/api/home/letters.ts`, `src/lib/home/notes.test.ts` (18 tests, all passing).
- Screens: `src/app/Letters.tsx`, `src/app/LetterDesk.tsx` (Brent's desk), `src/app/writeto.ts`, `src/app/pretend-letters.ts` (practice mode), and styles at the end of `src/styles.css` under "private messages". The app is called **Messages**; the code calls it `letters`.
- Tyrone's knowledge (`manual.ts`), Help (`faq.ts`), the privacy page (`Rules.tsx`) and Spanish and French are written.
- Walked through in practice mode at 428x926, 320x568, 844x390 and 1280x800 with no page errors.

## What's left, in this order

1. **Try it with real accounts.** Use a local or separate test Postgres, never the live one. Sign two people in at once in two browser windows and check, on screen:
   - the age check: passing, too young (locks, and stays locked with another year), a date that doesn't match the birthday on their page
   - sending both ways, writing dots, "Read", unread numbers on the Messages icon
   - all four game buttons. After a gift, check both people's baskets: one down, one up, never lost or doubled
   - hold a message: react, copy, take back, report
   - mute, clear, block, stop being friends. Nothing more can be sent, and old messages stay readable
   - a third person can't see any of it
2. **Look at Brent's desk** (the You app, signed in as the owner). `LetterDesk` hasn't been seen on a screen yet. Check that a report shows only the ticked messages, that "Turn off their messages", "Let them try again" and "Dealt with" work, and that the number on the You icon counts new reports.
3. **Look at the friend's sheet and the friend's page again.** A Message button was added to both. The sheet now has five buttons in a row: make sure the words fit at 428 and 320 wide, in Spanish and French too.
4. **Check the Home Screen.** Messages is a new app. People with a saved layout should get it after their other apps, with nothing moved.
5. **Small phone polish:** at 320 wide, a long name on a gift card must not break in the middle of a word.
6. **Run every test** (below), push the branch, wait for the preview, send Brent pictures, and ask if he wants it live.

Don't start anything new after that. Ideas are welcome as a short list at the end.

## Rules for messages that must never be weakened

- Every check is on the server, on every request: both passed the age check, they're friends, neither has blocked the other, messages are switched on.
- **18 and up only.** The full date of birth is checked once and never stored, logged or shown. Only pass or fail is kept. Failing locks them out until Brent lets them try again.
- If a friend can't get messages, always say only "hasn't turned messages on yet". Never hint that they failed the age check.
- Nobody's ever told they were blocked, declined or reported.
- Messages never go to Tyrone, xAI or any other AI, and never into logs. Phone alerts never contain the words.
- They're **not** end-to-end encrypted, and the site says so. Never claim they are.
- No photos, voice or outside links in messages (only TikTok, YouTube, Spotify and this site).
- Moon Dust, eggs and critters can't be given.
- Brent only sees messages somebody ticked in a report.

## How it has to look and feel

Brent's bar: "just the details of them that make people go wow." Nothing cheap, nothing that looks like a template. It should feel like an iPhone app somebody hand-painted, at night, on the moon.

**Before you touch a screen, open the Lanterns in Folks, the Store, the Garden and the Campfire, and match them.** Change as little as you can: the messages screens are already designed, so polish them, don't redesign them.

- **Phone first: 428 wide, saved to the Home Screen.** Then 320, sideways, and desktop.
- **Colours come from the variables** (`--ivory`, `--soft`, `--well`, `--lift`, `--p1`, `--p2`, `--lamp`, `--hot`). Night blues and purples behind, warm gold for the one main button, cream for paper. Each app has its own sky in `[data-app=…]`.
- **Type:** `--big` for headings, `--ui` for everything else, sized with `calc(N*var(--u))` so people's text size works. Inputs are never under 16px, or iPhones zoom in.
- **Buttons have weight:** `.b.pri` and `.b.sec`, with a hard shadow underneath, and they sink when pressed. One gold button per screen. Anything tappable is at least 44px.
- **Pictures are real 3D renders** (see `scripts/lamp-pics.js` and `scripts/letter-pic.js`): glossy, soft light, warm metal. No flat clip art, no stock icons, no emoji used as interface icons. Line icons use the `Icon` component.
- **Shapes** are round and generous (18 to 28px). No grey boxes with thin borders, no plain default shadows.
- **Movement** answers something a person did, or is a small sign of life (a lantern swaying). Always honour `prefers-reduced-motion`.
- **Tyrone has no facial expressions.** Never add any. Don't change how Tyrone or Georgie look.
- Reuse what exists: `Drawer`, `Lantern`, `Face`, `MiniPic`, `MarkPic`, `Bloom`, `Icon`, `Lever`.
- **New CSS class names start with `lt`** (messages) or `lm` (lanterns). Short names like `.mine` and `.won` already mean something else and will break the layout.

## How it talks

- Plain, warm, short. Say what happens, not how it's built. "They haven't turned messages on yet", not "Recipient has not enabled messaging".
- Tyrone's lines are a dry cowboy steward: "Easy, partner." Not every line needs a "partner".
- No exclamation marks, no buzzwords, no em dashes.
- Every new word on screen needs Spanish and French:
  1. `node scripts/newwords.mjs src/app/YourFile.tsx` lists what's missing.
  2. Put `English|Spanish|French` lines in a file and run `python3 scripts/addwords.py thatfile.txt`.
  3. `git diff src/app/words | grep -c "^-  "` must print `0`. **Only ever add to the word files. Never rebuild or overwrite them.**
  - `{0}` marks a changing word and has to be in all three. Brent's desk isn't translated.
- If you change how something works, update what Tyrone knows (`src/lib/home/manual.ts`), Help (`src/app/faq.ts`) and, if it touches privacy, `src/app/Rules.tsx`.

## How to work

- Check before you finish: `npm run typecheck`, `npm run lint`, `npm run test:squad`, `node --test scripts/*.test.mjs`.
- One test is already known to fail in the evening (`diary.test.ts`, "didn't come by that evening"). It isn't yours. Everything else has to pass. `styles.test.ts` catches clashing class names, so don't work around it.
- Migrations only ever add. Never edit one that's live (0045 and earlier). 0046 isn't live, so it can still be changed.
- Before every push: `git fetch`, and make sure `origin/main` is already in your branch. Never force push.
- Look at real screenshots of every screen you change, at 428 and 320. Passing tests doesn't mean it looks right.
- Don't delete, rename or tidy code you weren't asked about.
- Never print, paste or commit keys. The xAI key stays on the server.
- Never touch the live database by hand, and never change the old `tyrone-bot` repo.
- Don't use the picture or video generators to test. They cost Brent money.
- No people's names on the public front page. Nobody uploads their own app icons. Nothing in the game is bought with real money, and PayPal gifts are never tied to dust, points or odds.
- Known and deliberately left alone, so don't fix them unasked: the public repo, Vercel Hobby limits, old audit notes.

## How to report to Brent

He's on his phone and doesn't write code. Keep it short and plain: what's done, what you saw working, what you couldn't test, and pictures. Be honest when something fails or is only half done. End with one clear question in its own paragraph, like: "Want me to put private messages live on thehollowrealm.com?" Then wait for "Live".

When he says "Live": push to `main`, wait for Vercel to finish, check that the build log says `applied 0046_messages.sql`, check for new errors, and tell him how it went. Then ask him to try it with one trusted friend before he announces it.

**Start by** checking out the branch, reading `docs/ARCHITECTURE.md` and `src/app/Letters.tsx`, running the tests, and telling Brent in a few lines what you found and what you'll do first.
