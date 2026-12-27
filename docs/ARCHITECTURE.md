# How the site works

```
TikTok LIVE ──► Tyrone (Railway) ──► POST /api/squad/sync ──► Postgres ──► the site (Vercel)
                watches and scores    shared key              its own copy    totals: everyone
                                                                              names: members
```

**Tyrone pushes. The site never asks him for anything.** If Railway is down, the site keeps working with the last numbers and says when he last checked in. Visitors can't reach the bot at all.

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
- **Names are for members.** A Discord login is not enough. The account must be on Tyrone's member list, which means a finished squad profile. Leave the squad and access ends at the next sync.
- **Members can hide.** They keep their rank; others see "A quiet star". A sync never undoes that choice.
- **Some things are never sent:** gift values, TikTok handles, photos, comment text, private notes. The bot leaves them out, and the site drops them if they turn up anyway.
- **Forget means forget.** It removes the shared memory, the promise made from it and the event that quoted it. Tyrone's private Discord notes are separate and managed there.

## Settings

| Name | Where | For |
| --- | --- | --- |
| `HOLLOW_BRIDGE_KEY` | Vercel and Railway, same value | Tyrone's key to the site (already in use for memory) |
| `HOLLOW_REALM_URL` | Railway | the site's address (already set) |
| `DATABASE_URL` | Vercel | Postgres |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Vercel | member login |
| `VITE_DISCORD_INVITE` | Vercel | the Join button, e.g. `https://discord.gg/abc123` |
| `MIGRATE_PREVIEW` | Vercel preview, optional | set to `1` only if previews have their own database |

Preview builds skip database changes, so a test branch can't touch the live one. On a preview the squad numbers stay empty until this is on the live site.

## Going live

1. Merge this branch. Vercel builds it and adds the new tables. The old game tables are left alone.
2. Add the two files in `integrations/tyrone-bot` to the tyrone-bot repo and deploy it on Railway.
3. Within 10 minutes, `/api/squad/pulse` shows an `updatedAt`.

To go back, redeploy the previous version in Vercel. Nothing in the old tables was changed.
