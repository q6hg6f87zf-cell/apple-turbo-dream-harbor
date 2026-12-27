# How the site works

```
TikTok LIVE ──► Tyrone (Railway) ──► POST /api/squad/sync ──► Postgres ──► the site (Vercel)
                watches and scores    shared key              its own copy    totals: everyone
                                                                              everything else: members
```

**Tyrone pushes. The site never asks him for anything.** If Railway is down, the site keeps working with the last numbers and says when he last checked in. Visitors can't reach the bot at all.

## Getting in

Nobody sees the site without an account. The door (`src/app/Gate.tsx`) is all a stranger gets, plus `/api/squad/pulse`, which is totals only.

1. **Door**: email, username, password. The emails aren't checked and the site can't send any, so the way back in is the spare key shown once at sign-up. Using it makes a new one.
2. **Meeting**: Tyrone asks his questions one at a time. Every answer is saved as it's given, so leaving halfway loses nothing. 18 or over, a name, TikTok (or "I'm not on it"), a country, a region where there's a list, and the rules are needed; the rest can be skipped.
3. **In**: the server sets `met_at` only when those answers are really there. Every member endpoint goes through `members()` in `src/lib/home/guard.server.ts`, which checks the login, `met_at` and bans, so the form can't be skipped by calling the site directly.

Passwords are scrypt, login tokens and spare keys are stored only as hashes, and wrong guesses are counted in the database.

What people answered goes to two places: Brent's desk, and their own page for only the parts they switched on. Email never leaves the server.

**A handle typed in the form is a claim, not proof.** It must not be used to hand someone a place in the standings. Today that link comes only from Discord. When a LIVE tracker runs, have people comment a short code in the chat and match on that.

## LIVE alerts

`src/lib/home/push.server.ts` sends web push with keys the site makes for itself on first use. They go out once per LIVE, either when Tyrone's first message of a new LIVE arrives or when Brent flips "I'm LIVE right now" at his desk. On an iPhone the site has to be on the Home Screen first; that's Apple's rule.

## Talking to Tyrone

`/api/home/talk` uses Grok when `XAI_API_KEY` is set. 25 messages a day each, 500 for everyone, nothing stored. Without the key his buttons and set lines still work and he says his thinking is off.

## What moves, and when

| | During a LIVE | Otherwise |
| --- | --- | --- |
| LIVE totals (viewers, likes, comments, shares) | every 10 seconds | no |
| Standings for all five periods | every minute | every 10 minutes |
| Member list | every 10 minutes, and when the LIVE ends | every 10 minutes |

The first message carries the all-time board, so history arrives by itself. There is no separate import.

Scoring stays in the bot (`docs/moon-score-v1.md` there). The site stores results and never recalculates them, so the two can't disagree. The plain-English version in `src/app/content.tsx` must be changed with it.

## Rules the code keeps

- **One message, all or nothing.** `squad_apply_sync()` (migration 0021) stores a snapshot in one transaction. An older message that arrives late is ignored.
- **Public means totals.** `/api/squad/pulse` has no field that could hold a person. The edge caches it for 5 seconds, so a crowd costs the database almost nothing.
- **Names are for members.** Logged in, questions answered, not removed. Linking Discord is extra: it ties a page to a place in the standings.
- **Members can hide.** They keep their rank; others see "A quiet star". A sync never undoes that choice.
- **Some things are never sent:** gift values, TikTok handles, photos, comment text, private notes. The bot leaves them out, and the site drops them if they turn up anyway.
- **Forget means forget.** It removes the shared memory, the promise made from it and the event that quoted it. Tyrone's private Discord notes are separate and managed there.

## Settings

| Name | Where | For |
| --- | --- | --- |
| `HOLLOW_BRIDGE_KEY` | Vercel and Railway, same value | Tyrone's key to the site (already in use for memory) |
| `HOLLOW_REALM_URL` | Railway | the site's address (already set) |
| `DATABASE_URL` | Vercel | Postgres |
| `SQUAD_OWNER_CODE` | Vercel | a long secret Brent types once under You, to open his desk |
| `XAI_API_KEY` | Vercel, optional | lets people talk to Tyrone |
| `GROK_CHAT_MODEL` | Vercel, optional | which Grok to use |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Vercel | linking Discord |
| `VITE_DISCORD_INVITE` | Vercel | the Join button, e.g. `https://discord.gg/abc123` |
| `MIGRATE_PREVIEW` | Vercel preview, optional | set to `1` only if previews have their own database |

Preview builds skip database changes, so a test branch can't touch the live one. A preview runs a practice copy instead: accounts and pages live only in that browser.

## Going live

1. Set `SQUAD_OWNER_CODE` in Vercel.
2. Merge this branch. Vercel builds it and adds the new tables. The old game tables are left alone.
3. Make your own account, then under You enter the owner code.
4. For live counting, add the two files in `integrations/tyrone-bot` to the tyrone-bot repo and deploy it on Railway.
5. Within 10 minutes, `/api/squad/pulse` shows an `updatedAt`.

To go back, redeploy the previous version in Vercel. Nothing in the old tables was changed.
