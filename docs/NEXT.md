# What could come next

Three ideas that belong together. None of this is built. They're in the order they'd be built, because each one leans on the one before.

## 1. Being in a playground together

Today a visit is a Georgie sent over for the day. This would be people in the same place at the same time.

- **How it moves.** A phone sends "here's where I'm going" up to ten times a second, and only while something's moving. Everybody else's screen draws it a tenth of a second behind and fills in the steps, which is what makes it look smooth on a bad connection. Your own Georgie moves straight away and never waits for the server.
- **What carries it.** WebSockets on Vercel. A connection closes when it reaches the function's time limit, and two people can land on different machines, so the room itself (who's in it, where they are) lives in a small shared store such as Redis. Pages reconnect and pick the room back up by themselves.
- **What's in it.** Up to 8 at once. Walk, wave, high five, kick the ball to each other, sit at the fire, short bubbles of text with the campfire's rules. The owner's door can be open, friends only or shut, and they can show somebody out.
- **If the live line's down,** the playground still opens. You just don't see each other.
- **Needs:** a Redis store added to the Vercel project.

## 2. Trading

- **What can be traded:** spare critters, spare postcards and Moon Dust. Never your last one of anything.
- **What can't:** Moon Points, streaks, rings, and anything earned for reaching something. Those have to keep meaning what they mean.
- **How.** Both put things on the table, both see the same table, both press yes. Changing anything takes both yeses away. The server swaps everything in one go or not at all, so nobody can be left half paid.
- **Against cheating:** an account has to be a week old, a few trades a day, a warning when a swap is badly uneven, and a second look before a legendary goes. Every trade is written down, so Brent can undo one.
- **Never for real money or TikTok gifts.** That keeps it a game.

## 3. Georgie's skills

Four, ten levels each, raised with experience he gets from trips, visits, games and being looked after. Not bought.

| Skill | What it does |
| --- | --- |
| Wheels | Trips take less time, up to a third |
| Nose | Better odds of a postcard, an egg or a critter's footprints on a trip |
| Pockets | Brings home more dust, and later a second souvenir |
| Heart | Visits do more for both Georgies, and he learns new tricks |

Rules that keep it fair: the arcade boards stay skill-free, so a score is always a score. Every level changes something you can see, on him or on the trip. Nothing drops when you're away. Tyrone knows the levels, and can say what'd suit the way somebody plays.
