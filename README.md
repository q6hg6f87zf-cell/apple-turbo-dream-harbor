# Moon Squad

The home of Brent's Moon Squad: a 3D moon you can walk around with Tyrone, real LIVE stats, and a members' board. It feels like a phone app and runs in any browser.

- **Everyone** sees the moon, Tyrone, whether Brent is LIVE, and squad totals. Never a name.
- **Members** can log in with Discord to see the Moon Standings, their own card, and what Tyrone remembers about them.

| Where | What |
| --- | --- |
| `src/app` | The screens. All the words are in `content.tsx`. |
| `src/scene` | The 3D moon and Tyrone. |
| `src/lib/squad` | The data: one message format, one file of queries, the tests. |
| `src/routes/api` | The web endpoints. |
| `src/lib/bridge` | Tyrone's memory, shared with Discord. |
| `integrations/tyrone-bot` | The two files that go into the tyrone-bot repo. |

How it fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

The Hollow Realm game that used to live here is saved, whole, on the branch `backup/hollow-realm-game-2026-12-27`.
