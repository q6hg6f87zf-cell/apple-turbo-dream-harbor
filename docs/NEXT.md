# What could come next

Two ideas that belong together. Neither is built. (Georgie's skills used to be the third; they're in now, see ARCHITECTURE.md.)

## 1. Being in a playground together

Today a visit is a Georgie sent over for the day. This would be people in the same place at the same time.

- **How it moves.** A phone sends "here's where I'm going" up to ten times a second, and only while something's moving. Everybody else's screen draws it a tenth of a second behind and fills in the steps, which is what makes it look smooth on a bad connection. Your own Georgie moves straight away and never waits for the server.
- **What carries it.** WebSockets on Vercel. A connection closes when it reaches the function's time limit, and two people can land on different machines, so the room itself (who's in it, where they are) lives in a small shared store such as Redis. Pages reconnect and pick the room back up by themselves.
- **What's in it.** Up to 8 at once. Walk, wave, high five, kick the ball to each other, sit at the fire, short bubbles of text with the campfire's rules. The owner's door can be open, friends only or shut, and they can show somebody out.
- **If the live line's down,** the playground still opens. You just don't see each other.
- **Which store:** Upstash Redis, added from Vercel's Marketplace. The free plan covers 500,000 commands a month, and it bills by the command, which decides how this gets built: sending every step of 8 people would burn through the month in a couple of hours. So a phone sends where he's heading, not where he is, about once a second and only when that changes, and each machine passes on one bundle for the whole room. Then the free plan holds a small squad comfortably.
- **Needs:** that store added to the Vercel project.

## 2. Trading

- **What can be traded:** spare critters, spare postcards and Moon Dust. Never your last one of anything.
- **What can't:** Moon Points, streaks, rings, and anything earned for reaching something. Those have to keep meaning what they mean.
- **How.** Both put things on the table, both see the same table, both press yes. Changing anything takes both yeses away. The server swaps everything in one go or not at all, so nobody can be left half paid.
- **Against cheating:** an account has to be a week old, a few trades a day, a warning when a swap is badly uneven, and a second look before a legendary goes. Every trade is written down, so Brent can undo one.
- **Never for real money or TikTok gifts.** That keeps it a game.
