# How the site works

```
TikTok LIVE ──► Euler Stream ──► a listener on Vercel ──► Postgres ──► the site
                (your sign key)   (4-minute shifts)       live_visit     totals: everyone
                                                                         everything else: members
```

**Nothing has to run on Railway or anywhere else.** The site listens to Brent's LIVEs itself.

## Listening to a LIVE

`src/lib/live/ear.server.ts` opens the socket, `hear.ts` turns messages into counts, `live_take()` stores a batch in one go, `live_boards()` works out the standings.

- **Shifts.** Vercel's free plan stops a job after five minutes, so a listener works for about four and lets the next one start before it leaves. A lease in `live_ear` means only one counts at a time.
- **Who calls the next shift?** The one that's ending calls `/api/live/relay`, which starts the next. Vercel stops a site calling itself after four or five hops, so two more things keep it going: any member's browser (the public pulse says `knock: true` when it's time to look), and, if it's set up, a free outside timer such as cron-job.org opening `/api/live/relay` once a minute. With the timer, a LIVE is found and counted with nobody on the site. The address needs no password: it takes nothing and tells nothing.
- **Nothing counts twice.** Every message id is remembered for two days, so overlapping shifts and dropped lines are safe.
- **Gifts are a ledger** (`live_gift`, written by `gift_take()`). One streak is one line, known by room, sender, gift and TikTok's own group id. It counts from the first tap and its number only ever goes up, so a lost "that's the last one" message can't lose the gift and a repeat can't double it. Each line keeps who, their @, the gift, coins each, how many, TikTok's time, and the raw numbers it came with. A gift to a guest is kept and shown, and never counted for the host. A write that fails is tried again with the next batch.
- **Checking the count.** TikTok sends its own running total for the room. It's kept beside ours (`live_room.theirs`), and only the host sees both.
- **He isn't LIVE?** Euler closes the socket straight away and we look again in 100 seconds, while somebody is on the site.
- **Receipts:** comments, gifts, follows, shares and how many were watching are kept for members to look back on (see below). A link code typed in the chat is masked before it's stored.
- **Points** are the same sum Tyrone used, in `live_points()`. `POINTS` in `content.tsx` says it in words. Guest minutes and titles aren't scored here. Fan Club levels pay Moon Dust instead (see below).
- **Optional:** Euler can call `/api/live/hook` the moment he goes LIVE (signed with `EULER_WEBHOOK_SECRET`), so alerts go out even if the site is empty.

**Proving a TikTok is yours.** Each account has a code. Typed in the LIVE chat once ("moon 1A2B3C"), it ties that TikTok to the account and stops working.

**Bringing the old standings over.** If Tyrone's sender (`integrations/tyrone-bot`) runs once, his All time board becomes the starting line in `live_base`, and the site adds to it from there.

## The world map

`src/scene/globe.js` draws it, `src/app/World.tsx` puts people on it, `src/lib/home/world.server.ts` decides what may be shown. This replaces the bot's Observatory and Constellation: one place, real geography, and ties between any two members, not only with Brent.

- **A light is either pinned or random** (`light.ts`). Pinned means they put it on their real spot themselves: `profile.pin`, rounded to 0.01 of a degree (about a kilometre, which is as close as the globe can show) on the phone and again in `tidyPin()`. It's one spot at one time, never tracked. Everybody else is at a random spot in the state or country they show, rolled from their id (`rollFor`), with no link to where they really are, and the page says "Somewhere in". Never go back to putting a light near somebody's town: that gives away roughly where they live without them choosing it. Moving house clears the pin, and so does switching the light off. `shownLight()` is the only way a place gets to anybody else.
- `shapes.json` is the dry ground of every state and country as squares well inside the border, worked out from the globe's own border lines and water. The globe has no state lines for Mexico, Germany, Britain, Ireland or New Zealand, so there it's a patch round the middle of each. Distances are only given between two pins.
- **Ties are only things that were counted:** LIVEs at the same time, mentions, gifts to each other, notes, high fives. Never call it closeness. Someone who hid from the boards has no lines.
- Pictures: NASA Blue Marble, topography, clouds and city lights. Borders and towns: Natural Earth. All free to use. The sunlight is worked out from the real time.

## The phone

`src/app/MoonApp.tsx` is a home screen: eight app icons, four in the dock. `src/app/Win.tsx` is an app window: it grows out of its icon, fills the screen, keeps a bar at the top with the title and Home, and shrinks back. Every app has an address (`/#club`, `/#@jess`) and the browser's own Back works at any depth. An app covers Tyrone's scene completely, so it stops drawing.

**Where things sit is up to each person.** `HomeGrid.tsx` does the dragging, `moveapps.ts` the moving (plain functions, tested by shuffling 3,000 times), and the result is saved in `squad_account.settings.layout`. A `""` in a page is a gap somebody left on purpose. `fitLayout()` in `settings.ts` reads any saved layout and never rearranges it: a new app goes in the first room after everything else, a retired one leaves its gap, nothing shows twice. A folder holds four. If a change can't reach the server, the device keeps it and sends it again. **No update may move somebody's apps**; `keep.test.ts` checks it. Widgets are cards above the icons (`Widgets.tsx`, `WIDGETS`).

To add an app: a name in `APPS`, a place in `START_LAYOUT` (`content.tsx`), a picture in `public/icons`, colours for `.i-name` in the styles, and a case in `inside()`. People who've already arranged their home screen get it on their last page.

## Georgie

Everybody has their own Georgie, the mini bot ("mini" in the code). `public/world/mini.bin` is Brent's `mini-tyronebot.glb`, packed smaller; `src/scene/mini.js` paints him and builds the hats, wings and the rest. `shoot()` takes the pictures used wherever a face goes, one at a time on one hidden canvas. Members can show a photo instead (`look.show`).

- **Wheels** (`wheels.js`): each is a whole wheel built about the axle. Whatever has to stay the right way up while it rolls (the creek, the clock's hands, light on the floor) goes in `still`, which turns back by as much as the wheel's turned.
- **Auras** (`auras.js`): one function each. Glow is drawn with `lit()`, which writes how bright it is into the alpha as well, because most of his pictures are see-through behind him. Plain additive light with an alpha of 1 comes out as a black square.
- **What goes with a pack**: `beside()` in `mini.js` moves whatever's on his back to make room. Straps are laid on his real shape with a raycast (`onHim` in `packs.js`), and upgrades are fixed to the pack's real edge (`edge` in `grownUp`), so a new pack gets both without placing anything by hand.

**His app** is a front page and four doors off it (`app/Georgie.tsx`). The front (`Ready` and `Gone` in `Trips.tsx`) is him, live, where he's headed or where he is, with the whole of sending him off on one screen. The doors are `Workshop.tsx` (Dress up), `Journey.tsx` (the map and the story), `Growing.tsx` (skills, habits, critters, tricks) and `Keeps.tsx` (Keepsakes and its shelves).

- Which page somebody's on is `him` in the browser's own history, beside `deep`, so Back and a swipe from the edge work. `go("dress")` opens it at his wardrobe. `go("ride:river-otter")` opens it with that critter on his pack.
- What's packed for the next trip is kept on the phone (`app/packing.ts`), and it's checked against their bag every time it's read.
- The app draws its own top bar (`own` on `Win`, and `Bar`), because its pages have names of their own.
- Outfits are in `lib/home/outfits.ts` and live in somebody's private settings, never on their page. Putting one on saves his look the usual way, so `dress()` still takes off anything that isn't theirs. `dressFor()` picks what suits a place out of what they own.

### What he runs on

`src/lib/home/dust.ts` is the rules and `bag.fuel` is `{at, n}`: when it was last topped up and how many hours there were then. Nothing counts down on a timer; everything works it out from the clock. 96 hours is full and one dust is 8. `pour`, `jar` (Tyrone's own, only when he's out and it's his first time or there's no dust) and `speck` (five a day) are acts in `bag.ts`, so the server decides. Out of dust he's asleep and nothing's lost. `Pour.tsx` and `scene/pour.js` are the pouring; it's spent when they let go.

### Loose on the Home Screen

`lib/home/roam.ts` decides what he does next and is plain logic with tests. `app/roaming.ts` finds what he can stand on (the dock, the apps on this page, the first widget, the name at the top), moves one small canvas about, and draws the specks. `scene/roam.js` only draws him. The canvas never takes a tap. A small handle over him does, cut down wherever it would cover an app. Everything stops when a page or a dialog's open, and Settings has a switch (`settings.roam`). On a test machine `georgie.go(deed, perch)`, `georgie.skip(seconds)` and `georgie.speck()` move things along.

### He knows he's in your phone

`lib/home/tilt.ts` turns a phone's tilt into the few things he cares about: which edge of the screen is down, how far off level it is, whether that's too steep to stand on, and whether it's being shaken. It's plain logic with tests, and it gets used to somebody lying on their side. `app/motion.ts` does the listening, only while he's out on the Home Screen. An iPhone needs `requestPermission()` from inside a tap, once each time the app's been shut, so there's one card about it ever (`georgie-told`), a switch in Settings, and after a yes (`georgie-feels`) tapping him asks again. Nothing about it leaves the phone.

- `app/tumble.ts` is what it does to him: slipping, hanging off an icon by his antenna, falling to whichever edge is down, living up there, and being shaken. `roaming.ts` hands him over to one of those and takes him back after. His canvas is turned round his wheel, or round the bend in his antenna when he's hanging.
- `scene/whip.js` is his antenna when it bends: whipping about, hooked over something, or reaching.
- Two taps on bare glass is a knock. `scene/glass.js` borrows the same canvas and the same Georgie, makes it the size of the screen and plays the close-up; `app/pane.ts` draws what's on the glass (prints, breath, the clean bit) over the top. `answer()` in `tilt.ts` works out what he knocks back.
- After dark, with nobody touching anything (`onRounds` in `roam.ts`), he goes round with his antenna lit. The dark is one 256 px picture with a hole in it, stretched and moved, so it costs nothing to draw.
- For reduced motion there's none of the tilting, and the close-up is a fade in and out.
- To try it without a phone: on a practice copy `window.georgie` has `skip(seconds)`, `go(deed, where)`, `knock(x, y)` and `call()`, and a made-up `deviceorientation` event does the rest.

### He goes from phone to phone

Two sorts of run, one set of rules in `lib/home/dash.ts`: a member flicks theirs off the edge and he turns up on a friend's screen, and Brent sends his through everybody's at once. `dash.server.ts` keeps where he is. Every time that matters is the database's clock, never a server's or a phone's, and unique indexes make sure there's only ever one of him out, one visitor on a phone, and one big run going.

- There's no socket. `app/between.ts` asks `/api/home/run?home=1` every 1.6 to 36 seconds depending on how much is going on (`ASKS`), and asking is also what says "I'm here" (`squad_here`, one row each, written over, left out of the nightly copies). It works out how far the phone's clock is from the server's from the quickest answers, so what happens at a set time happens on every phone together.
- `app/Runs.tsx` is everything you see: choosing a phone, the little phone on the dock, the visitor's card, the strip across the top in the big run, and the result. `app/guest.ts` is somebody else's Georgie, his own small canvas and his own script. `app/shower.ts` is the Moon Dust coming down.
- `Roam.tsx` hands its Georgie to `Runs.tsx` through `useYard`. `roaming.ts` has `leave`, `enter` and `greet`, and `edge()` decides whether the side of the screen is a way out or a wall.
- The big run's order is worked out once, the second it starts, by whoever asks first. Up to about sixty people he goes one at a time. Past that he's on two or three phones at once, so it never takes more than about three minutes.
- On a test machine `window.visitor` and `window.racer` have `skip(seconds)`. A practice copy has made-up friends who are always in (`pretend-runs.ts`), and somebody drops by after 25 seconds.

### His diary

One page a night, about something that really happened. `lib/home/diary.ts` decides what counts, which thing he'd most want to draw, and what's said underneath, and it's plain logic with tests. `diary.server.ts` gathers the day from where it's already written down (visits, notes, runs) and from `squad_did`, a short list of what they did with their purse, and keeps one small row per page: ids and names, never a picture.

- The page is drawn on the phone from that row, the same way every time, so there's nothing to store and no AI in it. `app/crayon.ts` is the wax: paper with a tooth, strokes that only stick to the high bits, colours that mix. `app/doodles.ts` is everything he can draw. To add a new sort of day, add it to `KINDS`, `WANT`, `caption`, `TAKES` and `SCENES`.
- What everybody was wearing is kept with the page, so an old one never changes its clothes.
- `app/Diary.tsx` is the book. Pages are drawn as they're needed and five are kept.
- What the phone felt that day (`app/mischief.ts`) goes in the margin, out of `localStorage`. It's never sent.

### Habits

`src/lib/home/habits.ts` is the rules and the words, with no clock or dice in it. There are twelve. Each has what he does (public), a hint and a three part story (only ever for his own person), what it takes, and a line from Tyrone for each of the three steps of getting better at it (days 0, 3 and 10).

- **Picking one up.** The page says `{do:"around", hour}` when it's opened and when the hour goes late or early. The server counts the day, adds up what else they do (`habits.server.ts`: chats, campfire, arcade days and so on), and hands over at most one a day, whichever they're furthest past. It's all in `bag.habits`. Nothing new is stored about what they do except the day counts for late, early and watering.
- **Who sees what.** `habitsShown` is the only thing that goes to anybody else: which ones, how good he is, and who he's copying. No reasons, no counts, no days, not the ones he's been asked to stop, and not a new one until its owner has seen it. Tyrone gets `habitsBrief` only in that person's own private chat. A test checks that a visitor's copy has none of it.
- **Doing one.** `scene/habits.js` has one play for each, and `perform()` runs it on `set`, a patch of ground, with his own offsets in `off`. Whoever's showing it puts `set` in the scene, calls `step` each frame and stands him where `off` says. The playground, the house, visitors, the Home Screen, the pictures (`shootHabit`) and the stories all use the same one. Anything that glows goes through `beamed`, so it works on a clear canvas.
- **In the playground** one goes on at a time. `gather2` sends everybody else to stand round the back and watch, and indoors the overhead light's wound up out of the way.
- **Where he got it.** `scene/tales.js` is three short scenes for each, on the playground's own land (`plot.js`) with its own things (`things.js`). `app/Habits.tsx` is the page and the full screen story. With motion off, or no 3D, it's a picture and the same words. In practice mode `tale.run(seconds)` and `yard.habit(id)` move things along.

## The playground

Every member has one: a small 3D island where their Georgie and critters live. It's an app (`Playground.tsx`), and it's the top of their page, with whoever's Georgie is visiting that day in it.

- `src/scene/play.js` is the engine: Georgie's brain, the camera, a small scene for every critter (`meet`), a use for every thing (`use`), everything he can be told (`CMD`), and building. Scenes are generators that yield seconds to wait or a question to wait on, so each one reads like a script. One moon light casts shadows; lamps are three shared lights that go to whatever's nearest. A phone that can't keep up gets fewer pixels before it loses anything else.
- **One stylesheet, one meaning per name.** `styles.css` is shared by every screen. The playground once marked itself with a name the trips screen used for its own stage, and picked up an invisible sheet that swallowed every tap. `styles.test.ts` now fails if a name that comes and goes on one screen means something else on another. To test taps, touch the screen at a point, never an element.
- `plot.js` is the ground, 3D borders, sky and weather. `things.js` is everything that stands on it. `critters3d.js` is the critters. `kit.js` is the shared shapes; `bake()` joins a model into a few draws.
- `public/far` is what's in the distance, painted from the same 3D places as Georgie's postcards.
- **Time of day** (`src/lib/home/hours.ts`) is typed keyframes: sun, sky, ground light, haze, how much the far country takes the colour, and how brightly lamps and borders glow. `lightAt(hour, weather)` mixes them, and `daylight()` in `play.js` puts the answer on the scene once a frame, with no React involved. `look.clock` is held still, looping (slow or quick), or the visitor's own clock. Weather softens it.
- What's saved is `look.porch` (place, border, weather), `look.things` (`{k,x,z,r,s,c?}`, up to 32, `c` being the colour it's been painted), `look.lines` (`{k,p,c?,n?}`, see below), and `look.herd` (critters out to play, up to six). `dress()` takes off anything they don't own. The island got 15% wider without moving anything anybody had already put down.
- `src/lib/home/play.ts` has his commands, the ear (`understand`, English, Spanish and French), and Tyrone's translation for everything. Georgie never gets a spoken line. His sounds are made on the spot in `chirps.ts`.
- `bag.bond` counts the days he's played with each critter. Three makes friends, seven makes best friends, and nothing's ever taken away for a missed day.

- **What you do with the land.** The land's free and nobody earns it. `src/lib/home/land.ts` is the rules for lines: things drawn on the ground with a finger, up to 12 of them, 48 points each and 90 paces altogether. `tidyLine` smooths what was drawn and joins the ends if they nearly met; `readLines` checks what's saved. `scene/lines.js` builds all of them into a few merged meshes. Two lines that cross know about it: planks turn into a bridge over a creek, and a creek that reaches the edge goes over it. `n` on a singing path is a digit for each stone, one of the eight `NOTES`, and riding along it plays it.
- **Hills** (`hill` in `FREE_THINGS`) have no model. They're mounds in `ground()` itself, so the grass, the paths, everybody's feet and the driving all go over them. `plot.mold()` lifts the ground and `heap()` in `play.js` puts everything back on it.
- **Paint.** `scene/paintjob.js` changes a thing's own main colour and leaves the rest of it. `FROM` says which colour that is for each. It never touches a texture another copy's using.
- **Driving.** `scene/drive.js` has the wheel while somebody's driving: how he handles on each surface (`UNDER` in `lines.js`), hops, ramps, the hoop, stars to collect, laps, and the camera behind him. `app/Drive.tsx` is the buttons. It works on anybody's playground, saves nothing to the server, and best laps stay on the phone. `makeWay` moves visitors out from between him and the camera, and tall things right in front of it aren't drawn. Near the house the camera swings to the open side of him, and pushing at a wall takes him along it, so holding straight on goes all the way round. He looks over his shoulder when he's proud of something, or when he's been left standing.
- **Cameras.** `HOME()` is where it sits: close behind his shoulder at home, further back and to one side on somebody's page. `whole()` goes up until the island fits across the screen, `fitting()` works out how far that is, and `from()` flies there instead of cutting. On a page it scrolls past; Step in gives it the whole screen (`wide()`).

To add a path: its name in `LINES`, a line in `GOODS`, what it's like to roll on in `UNDER`, how it's built in `lines.js`, and a picture called `l-<name>.webp`. The Store shows it on their own island: `sketch()` in `tryout.js` finds a run that misses what's there. `land.test.ts` fails if one's missing.

To add a thing: a line in `GOODS`, a model in `props.js` (or `things.js`, where the older ones are), a line in `MEANT`, a picture in `public/things`, its main colour in `FROM` in `paintjob.js`, and something for him to do with it in `use()` if the ordinary look-and-nod won't do. `play.test.ts` and `land.test.ts` fail if a picture, a name, a line or a colour is missing.

## The garden

A plot bought once with Moon Dust. Seeds come from the Store or home with Georgie, and every flower does something while it's out.

- `src/lib/home/garden.ts` is the rules and nothing else: every flower and tree, what each does, what everything costs. `bag.garden` is `{beds, trees, seeds, cut, fruit, vase, book, ...}`. A bed keeps how far it had grown and when, and when the ground dries out; growth is worked out from the clock and only counts while it's wet. Nothing ever dies. `settle()` writes down how far everything's got before anything changes.
- Everything somebody does is one act, `{do: "garden", act}`, read by `readTend` in `routes/api/home/club.ts` and done by `tend()`. `splash`, `rained`, `give` and `given` are between two people, so only the server can do them (`splashFor` and `giveTo` in `purse.server.ts`). A visitor gets `shown()`: what's growing, and no counts.
- What a flower does lives where it matters. The tulip shortens trips in `bag.ts`, lavender stretches a pour, the lily drops more specks, and so on. `out(garden, id, now)` is the question to ask.
- `src/scene/garden.js` runs the place: the camera, the water, the can, the weather, and Georgie walking about. `garden-land.js` is the ground, the gate, the pond and the hills. `flowers.js` is every flower at every age.
- **The other side of the gate.** `orchard.js` is a second place: a river, a bridge, nine more beds and eight spots for trees. It isn't built until somebody walks through, and only one side is ever drawn. A place is one number everywhere, on the server and in 3D: 0 to 8 are the garden's beds, 9 to 17 the river's, and 100 to 107 the trees (`GROVE`), so there's room for more beds without moving a tree. `pass(1)` walks through with a veil across while it builds.
- `trees.js` grows a tree from its seed the same way every time: branches first, each with an age it starts at, then leaves, blossom and fruit hung off the ends. A tree a long way off draws fewer, bigger leaves (`thin`). The first four show over the wall from the garden (`PEEK`). A phone that can't keep up gets fewer pixels first, then half the grass, then no bushes. On a test machine `garden.skip(seconds)` and `garden.focus(bed)` move things along.
- **Opening it without locking up a phone.** Every material is a program the phone has to build before it can draw with it. Left alone it builds them all on the first frame, and an iPhone froze doing it. `scene/warm.js` builds and draws a few at a time behind the curtain, for the garden and the playground both. The pond's reflection uses the same programs as the screen, so nothing's built twice. `app/rough.ts` remembers a phone that never got going, and gives it the lighter version for a day.
- Pictures of flowers in lists are files, in `public/flowers`, taken from the same models with `scripts/flower-pics.js`. Drawing them live was too slow.

To add a flower: a line in `FLOWERS`, a model in `flowers.js`, its two pictures, and wherever its job gets done. A tree's the same, with a line in `TREES` and a form in `trees.js`. Anything with `fruit` gets picked into the basket, and `makeFruit` or `makeBerry` is the one that flies over to Georgie.

## Moon Dust from Brent

He picks people on his desk (or on their page), up to 200 Moon Dust and four eggs each, and says why. When a draw he ran is over, `PayWinners` in `Bonus.tsx` sends the prize the same way. `lib/home/bonus.ts` checks what the desk sent; `bonus.server.ts` does it. `handOut()` is one statement: it writes a `squad_bonus` row for each person and pays only the rows that were new, so the same tap sent twice pays once, and it bumps the purse's `rev` so anything they're in the middle of starts over with the new number. The dust is theirs straight away. The present on their screen (`app/Bonus.tsx`, fed by `gifts` in the heartbeat) is only the telling of it. Phones with alerts on hear about it afterwards, in their own language.

## The house

Everybody's playground has a house at the back, and it's the same scene: Georgie walks in at the door, the outside lifts off, and the camera comes in after him. Nothing loads in between.

- `src/lib/home/house.ts` is the rules: what a house is made of, which paints a surface takes, how big each piece of furniture is, what fits on it, and `fitOut()`, which takes out anything they don't own and anything in two places at once. It's saved as `look.home` with the rest of the look, so there's no table and no route of its own. The browser and the server run the same file.
- What's for sale is in `goods.ts` like everything else: `HOUSE_SLOTS` for the building, `furn` for what goes in it. Nothing here does anything in the game. It's all for looks, and the shelves are for showing what they've already got.
- `src/scene/house.js` builds one (`makeHouse(plan)`): eight shapes, ten window shapes, and the inside walls with holes cut to match the windows outside. `house-paint.js` paints every surface, so any of them can be any colour. `furnish.js` is the furniture. `home3d.js` is the one the playground talks to: it puts the pieces in, opens the door, works the lamps, and says what a finger's on. `house-size.js` is the few numbers they all share, and `house.test.ts` checks they agree with the rules.
- **Things on shelves are small copies.** `figure.js` takes any item in the shop, a critter or a keepsake, and turns it into a few small meshes with the colour in the corners. A shelf of the real models was 569 draws. Furniture that never moves is joined up as well (`melt` in `kit.js`), so a full house is about two hundred.
- `src/scene/plot.js` grows the island a spur at the back for it to stand on. Somebody who takes their house down gets the round island back.
- `src/app/HouseKit.tsx` is the doing up. Yard, House and Inside are one editor in `Playground.tsx`. Everything's saved a moment after it changes.
- Pictures of every house and every piece are files in `public/house`, taken from the same models.

To add a piece of furniture: a line in `GOODS`, a line in `FITS` in `house.ts`, a model in `furnish.js`, a picture, a line in `MEANT` (`h:id`), and what he does with it in `dwell` in `play.js`. `house.test.ts` fails if one's missing.

## Two Georgies

A Georgie who's visiting is really there, for both people. `squad_visit` has when each of them last looked, and `squad_romp` is what the two have done together.

- `src/lib/home/romp.ts` is the list (high five, catch, dance, race, fire). `romp.server.ts` is the rest: `ringBell` tells the host, on their phone too if they've asked for alerts; `company` says who's there; `romp` starts something. Both screens ask every few seconds, and the row's id is the seed, so both see the same race with the same winner.
- The first thing they do in a day pays both of them. A unique row per pair per day is what stops it paying twice, whoever taps first.
- `app/Together.tsx` is the panel, on your own playground and on theirs.

## One manual

`src/lib/home/manual.ts` says how every app and every part of one works. The `?` in the bar opens the page for exactly where somebody is (`spot.ts` keeps track), and Tyrone reads the same words before he answers (`knows()`), plus every critter with its job and odds. In private he also knows what the person he's talking to is carrying (`carries()`); at the campfire he doesn't. Change an app, change its page there.

To add something to wear: a line in `GOODS` (`src/lib/home/goods.ts`) with what it takes, and the shape under the same name: `wheels.js` for wheels, `auras.js` for auras, `packs.js` for packs, `mini.js` for the rest.

## Moon Club, dust and the shop

- `src/lib/home/goods.ts` is the catalogue: 35 critters (21 with Tyrone's own names, words and odds, fourteen that turned up here) and every item with what it takes.
- `src/lib/home/bag.ts` is every rule: daily claim, tracks, eggs, LIVE rewards, points into dust, buying, arcade pay. It has no clock, dice or database, so the server, the practice copy and the tests all run the same sums.
- `purse.server.ts` reads and saves. A `rev` number stops two taps spending the same dust.
- **The server decides.** `saveLook()` takes off anything the member hasn't earned. An arcade score needs a game that was started here, once, and enough time to have got it.
- **Names** (`named` in the bag, `{ do: "name" }`). One for each kind of critter somebody's found, `MOST_GIVEN` letters, checked in `growth.ts` like anything else a person types: no links, no odd characters. `calledIn()` puts it on cards, `play.js` hangs it over the critter's head, and `understand()` looks for whole names before it looks for anything else. Visitors get them with the page. Always drawn with `translate="no"`.
- **The Moon Egg** (`lib/home/moonegg.ts`) is five eggs melted into one, and the only thing a legendary comes out of. Every legendary has a weight of 0 in `goods.ts`, which keeps them out of ordinary eggs, the twelfth-egg promise, the magnolia's second go and the yard. A Moon Egg is 80% rare and 20% legendary, and always somebody they haven't met. When they've met everybody of one kind it's always the other; when they've met both, or are holding enough Moon Eggs to meet whoever's left, `melt` says no so nobody wastes eggs. It doesn't touch `bag.dry`. `{do: "melt", n}` and `{do: "moon", n}` carry how many they'd done before, so the same press sent twice counts once. `bag.moons` is how many they're holding. The screen's chances come from `moonOdds(met)`, the same function the hatch uses. `MoonRite.tsx` is the melting and the hatching, `scene/moonegg.js` draws it: one shader, every number worked out from the time alone, so it can be stopped at any moment for a picture. The 31 from before still earn the Field Journal title by themselves (`FIRST_BOOK`), so nobody lost it when four more came.
- **Egg drops** open 20 minutes into a LIVE and every hour after, worked out from the start time, so nothing has to run. Brent can open one from his desk.
- **Nothing is sold for money, ever**, and the odds are shown. Keep both. Brent's PayPal (`Support.tsx`, in Settings and Help) is a gift link that leaves the site. It must never be tied to dust, points or odds.
- **The Store** (`src/app/Store.tsx`) is the only place anything's bought, apart from eggs, which Moon Club sells too. The front page is a shop window; behind it are four doors. `lib/home/aisles.ts` says which slot is behind which door, and `store.test.ts` fails if a slot in `goods.ts` isn't behind one. Which page they're on is in `history.state.shop`, so Back and the edge swipe work. `go("store:house:castle")` opens it at one thing.
- **Trying it on** (`src/app/TryOn.tsx`): Georgie wears it on his own turntable, `scene/tryout.js` puts it in their real yard, house or room (the same island, house and furniture code as the playground, on its own canvas), and boards, cards, pages and wallpapers use the real ones too. `piece()` and `spot()` say where it's standing, so putting it there for real puts it in the same place. Nothing's saved until they say so. Other screens show what's owned (`mine()` in `till.tsx`) and end with `<More>`, which opens the same page over the top at the right shelf and hands the pick straight back.
- **Prices** come from `priceOf()` in `lib/home/shop.ts` and nowhere else. The browser shows it and the server charges it. Today's pick is worked out from the date and what somebody owns; `bag.picked` remembers the one they took home, which is what stops a second one that day. `settings.goal` is what they're saving for, and it's private.
- **Shelf pictures** are files: `public/store` for what Georgie wears and carries, `public/house` and `public/things` for the rest, taken with `scripts/store-pics.js`. After changing how something looks, take its picture again. `wares.tsx` has one place (`Art`) that knows where each one is.
- `src/scene/shelf.js` builds one item by itself out of the real parts (`bench` in `mini.js`, `things.js`, `packs.js`, `plot.js`), for a still on the shelf and for the turning display. Flat things are painted by the code that paints the real ones and turned in CSS. Only one display runs at a time.
- The owner has everything, so the Store shows him what a member would see (`asSeen`), prices and all, and still lets him put anything on.

## The arcade

Five games. Firefly Jars (`scene/jars.js`), Moon Run (`scene/run.js`) and Moon Hop (`scene/hop.js`) are 3D and star the member's own Georgie; Star Trail is in `Arcade.tsx`. The Star Map (`starmap.ts`, `StarMap.tsx`) is one puzzle a day, worked out from the date, so everybody gets the same one and nothing is stored but how long it took. **The server keeps the clock and checks the line.** Best scores by day are in `squad_score`; anybody hiding from the boards shows as "A quiet star" there too. If a game gets a faster way to score, raise its limit in `GAME_TIME`, or honest scores get refused.

- Firefly Jars keeps its rules apart from its looks: `scene/jars-rules.js` has the lift, the tilt, the moths, the wind and how it ends, with no screen in it, so `jars.test.ts` can play whole goes. `TOP` there is the fastest he can climb, and `JARS_TOP` in `bag.ts` has to match it, or honest scores get refused.
- The whole arcade shares one daily limit, `ARCADE_DAILY` (87), on top of what each game pays for one go.
- `scene/arcade-kit.js` is what the games share: the sky, planets, trails, and `steady()`, which counts frames and draws fewer pixels on a phone that can't keep up. The 3D games build their programs a few at a time before the start (`warm.js`).
- `makeSky()` in `hop.js` is that game's sky by itself, drawn small and at half speed. It's behind Star Trail, the Star Map and the top three on the standings (`Air` in `StarMap.tsx`).
- Getting harder: Moon Run goes from 11 to 33 metres a second and mixes things you jump, duck and go round. In Moon Hop the dark climbs from eight moons (`night`), a bit quicker each time. Star Trail speeds up and turns its sky before your go past seven. Star Maps are a size bigger from 2027-01-01, by date, so nobody's half-done map changed under them.
- The pictures on the buttons (`public/arcade`) are stills from the games: `art()` in each one hides Georgie.

## Stories

`stories.server.ts`, `Stories.tsx`. Brent adds a series, then episodes: a video file, or a YouTube or TikTok link. Files go **straight from his phone to a private Cloudflare R2 bucket** on a signed link (`video.server.ts`), and play from it on links that run out after six hours, so no video ever passes through Vercel. Without the R2 settings only links work. A link's cover picture is copied here once, so opening the app doesn't call YouTube or TikTok. Drafts are only his. The first time an episode goes up, Tyrone says so at the campfire. The bucket needs the CORS rule shown on Brent's desk, or uploads fail.

## The campfire

Where everybody talks: `src/app/Fire.tsx`, `fire.ts`, `fire.server.ts`. Pages ask "what's changed since N?" every 2.5 seconds while people talk, slower when it's quiet, never in a hidden tab. Every change to a message moves its `rev` up, so edits, marks and removals travel the same way as new words.

**Reactions** (`marks.ts`, `Marks.tsx`). The site keeps the list: Georgie's twelve (`scripts/mark-pics.js` draws them into `public/marks`), Tyrone, emoji, and `c:` keys for critters. The database only checks the shape of a key. Starting a critter off takes having met it (`mayUse`), joining in doesn't. A message holds 20 kinds, 6 from one person. Each message comes with the last three people who reacted (`fans`, usernames) and the reply carries their faces once in `folk`. `?fans=` is the whole list. Order is by who was first, so nothing moves under a thumb.

**Tyrone's own** goes in `squad_say.nod`. He ends an answer with `[[react: fire]]`, from the list in `HIS`. If that's all he sends, his seat is taken down and only the reaction stays. Answering one of the announcements that go out in his name doesn't wake him.

**What fingers do** is one set of listeners on the list (`touches()` in `Talk.tsx`): hold or tap lifts a message (`Lift.tsx`), two taps love it, dragging right answers it. A message is `Line`, memoed, and only drawn again when something in it changes. The lifted one is a copy of what's on the page. While the finger that lifted it is still down nothing can be pressed, but sliding onto something and letting go picks it.

**Quick answers** (`replies.ts`) come from the words alone, on the phone, with no AI. People's own (`settings.lines`) and their six (`settings.six`) are private.

**Coming back.** The first request says `open=1`. `whatTheyMissed()` counts from `fire_seen` (the newest message they'd been given, on any device) and `fire_at`, before either is moved on. Typing travels on the same requests as `writing=1`, so it costs nothing extra.

**Links** (`links.ts`, `links.server.ts`, `LinkCards.tsx`). `cardIn()` finds the first YouTube, TikTok or Spotify link and gives it a key that's the same however it was copied, saved in `squad_say.link`. After the message is up, `lookUp()` asks that site's oembed once, copies the picture into `squad_media`, keeps the lot in `squad_link` and moves the message's `rev` on so the card turns up. It only asks addresses written in the file, and only follows a short TikTok link to TikTok. Players load when somebody presses play. A link to this site opens inside it (`insideOf`).

**Friends** (`friends.ts`, `friends.server.ts`, `Lanterns.tsx`, `0045_friends.sql`). One row in `squad_friend` for each pair, whoever asked, and it's a friendship once `since` is set. A no is only `no_at`: whoever asked still sees "waiting", and asking again is quiet for `REST_DAYS`. Taking a request back sets `pulled` rather than deleting, so it can't be used to ring somebody over and over. `squad_block` works both ways, and `shut()` / `NOT_SHUT()` guard every way one person reaches another: requests, visits, high fives, notes, garden, board stickers, runs between phones and @ alerts. Anything new that does that has to use them. Days together are counted from what's already kept (visits, romps, high fives, notes, runs), never stored. The lanterns' pictures come from `scripts/lamp-pics.js`.

**Private messages** (`notes.ts`, `notes.server.ts`, `Letters.tsx`, `LetterDesk.tsx`, `0046_messages.sql`; the app's called Messages, and `letters` in the code because `messages` meant Tyrone's). Every send goes through `open()`: past the age check, messages on, friends, nobody blocked. `WAY` is the same rule in SQL for the lists. The date of birth is never written down, only `grown_at` or `grown_no`; a friend sees "hasn't turned messages on" for not asked, not passed and switched off alike. Changes are found by `rev`, a sequence, so a poll only brings what moved. A phone rings without the words. Game buttons do the thing first and then write a row with `extra`; `settleDares()` is called from `endGame()`. Reports copy out only the ticked messages. Nothing here may ever reach `brief()` or xAI.

**Messages is one app** (`Messages.tsx`, `chats.ts`). `letters` is the app, and the campfire, groups and private messages are all inside it. `history.state.chat` says which one's open: `""` for the list, `fire`, `g:` and a group's id, or `@` and a username. `#fire` still opens the campfire. The list stays mounted behind a chat, so going back is instant, and from 840 wide it sits beside it. `Fire.tsx` draws the campfire and groups alike: `chats.ts` hands it the calls to make, so a new thing in a message is built once. What was last seen in a chat is kept in memory (`lastSeen`) and shown while the fresh copy comes.

**Groups** (`rooms.ts`, `rooms.server.ts`, `0047_rooms.sql`). A message in one is the same shape as one at the campfire (`Said`), found by `rev` the same way. Every request goes through `seatIn()`: past the age check, messages on, still in it. Nobody's shown anything from before they joined, whichever way they ask (pages, replies, search, pictures). Only a friend can add somebody, and never against a block or within a week of them leaving. `keeper` looks after it and can take people out. Lines like "Juniper added Heather" are messages with `did`. Nothing here may ever reach `brief()` or xAI, and a phone rings without the words.

**Updates** (`rooms.server.ts`, `news` in `rooms.ts`, `NewsSheet` in `Rooms.tsx`, `0048_chats_of_your_own.sql`). Site news, so it isn't all at the campfire. It's one group with `kind='news'` that makes itself the first time it's asked for. It's the only one that doesn't need the age check, because only Brent writes in it: `open` on the group lets everybody write, and he flips that from the name at the top. Nobody has to be added, and everything in it can be read from the start. The first line of a post is drawn as its headline. A phone rings only when he turns the bell on for that post, up to three times a day, and never for anybody who muted it. It's never tidied away.

**Plans** (`plans.ts`, `plans.server.ts`, `Plan.tsx`, `plansky.ts`, `0052_plans.sql`). In groups and private chats, never at the campfire. A plan is an ordinary message with a row in `squad_plan` beside it, and what it's called is the message's own words, so searching, reporting, taking down, clearing and the nightly copy need nothing new. Every answer goes through the chat's own door first (`seatIn()`, or friends who can both talk). The time's one moment, and each phone shows it in its own zone. Changing the time clears `rung_at`, so it rings again. `bells()` comes with the heartbeat a couple of minutes early and `PlanBell` drops a banner down on the second, once per device.

**What rings a plan.** Nothing on the server runs by itself on this Vercel plan. `remind()` is asked by `/api/home/now`, which every open page calls each half minute, and by `/api/live/relay`. It claims what's due in one update, so each plan rings once however many ask. If nobody has the site open it waits, and it still goes up to `LATE_MINUTES` after the start. An outside timer calling `/api/live/relay` once a minute would make it ring with nobody about. Until there is one, the page tells people to put it in their calendar as well, and that file has its own alarm in it.

**Backgrounds** (`backdrop.ts`, `Paper.tsx`, `Backdrop.tsx`). One picker for every chat, and the real chat behind it is the preview (`Trying`). What's for both is in `squad_letter_look` or on the group; what's only for one person is `back` on their seat, and theirs wins. Places Georgie's been and ones from the Store can only be for yourself (`forBoth`), since the other person may not have them. A photo for both is `hush`, and it's deleted when it's taken down.

**Big reactions** (`Marks.tsx`: `MarkKey`, `boom`, `useBooms`). Holding a reaction sends `big`, and the time goes next to the mark. Everybody who asks for what's new gets it with the message, `useBooms` plays each once per device, and somebody who was away sees only recent ones. There's a limit (`BIG` in `marks.ts`, six in ten minutes), and past it the reaction goes on as a normal one. With reduced motion it's one still picture that fades.

**Pins** (`Pins.tsx`, `pins` in `settings.ts`). A list of chats in the person's own settings, `news`, `g:` and an id, or `@` and a username, `MOST_PINS` at most. Nobody else is ever told. One that points at a chat that's gone is skipped when it's drawn.

**Answering and fixing** a private message work as they do everywhere else: `reply_to`, and `amendLetter()` for an hour. What it said before is kept in `was` for reports only, and wiped with the rest after thirty days.

**Pictures and files** (`Pack.tsx`). Up to `MOST_PACK` on one message, sent up three at a time and remembered by key, so trying again only sends what's missing. The campfire keeps the first in `media_id` and the rest in `more`; private messages and groups have a list. Anything uploaded for a private chat is marked `hush`: `loadMedia()` only gives it to the people in that chat, it can't be put anywhere else, and `letGo()` clears it out once nothing points at it.

**Sending.** A message is on the page the moment Send's pressed, and goes off in order. Each has a `nonce`, unique per person, so trying again after a lost answer never says it twice. `?thread=` is one conversation, from anything said in it.

Tyrone answers when his name is anywhere in the message, when somebody replies to him, or while he's still talking with the same person (3 minutes, nobody else in between). He can see pictures: the one they sent, the one they replied to, or the last three that went by if it sounds like that's what they mean (`aboutPicture()`). Grok only reads JPEG and PNG, so a GIF or WebP brings one still frame with it (`squad_media.still`). He's told the last 18 messages and what members' pages show, nothing private. 80 answers a day each, out of the same 1,500 a day for everyone as his own chat.

Links are refused except TikTok, YouTube, Spotify and this site. Writers take down their own, Brent takes down any, and reports land on his desk. Every message is kept.

**Not only words.** Photos, GIFs, stickers and voice messages go into `squad_media`, checked by what's inside the file (`media.server.ts`), 2.9 MB each. Photos are redrawn in the browser first, which drops where and when they were taken. Somebody's upload is only readable by them until it's been said or made into a sticker. Polls hold up to six answers and end by themselves. `event` on a message is a celebration: the page words it, so everybody reads it in their own language.

**GIFs.** 32 of our own in `public/gifs` (`gifs.ts` has their names and what people type for them), each with a still for people who've asked for less movement. They were filmed from Georgie and the critters; `docs/tools/gifs.*` has the studio. With `KLIPY_API_KEY` set, a search of KLIPY's library opens underneath, asked from the server (`gifs.server.ts`) with everything rated G and no member's name. `readGif()` only lets through ours or an https address at klipy.com. Tyrone can send one of ours by ending with `::gif party::`. The picker (`GifSheet` in `share.tsx`) froze iPhones when it played everything at once, so keep it light: at most nine play, the rest hold still, what's far off screen is let go of, and KLIPY sends a small copy (`light`) and a still for it while the message keeps the good one. Only the list scrolls, squares are held open by padding and not `aspect-ratio`, and wallpapers rest while any sheet is open.

**Files.** PDF, Word, Excel, PowerPoint, text, CSV and MP3, 2.9 MB each, known by what's inside them and always handed over as a download, never opened in the page. "Pictures and files" is everything that's been shared.

**The welcome** is said once per member, when they finish the interview (`greet()`, `hello.ts`). It only uses what they chose to show, and the page puts it into the reader's language from its parts.

**Tyrone's announcements** come from `cry()` in `town.server.ts`: birthdays, Moon Points clubs, LIVEs, streaks, legendary critters, events, finished polls and official draws. It runs every few minutes while anybody's on the site. Each has a key in `squad_cheer`, so it can't happen twice.

## Receipts, and other people's LIVEs

`ear.server.ts` listens for a *desk*: Brent's, or a member's. A member switches theirs on under Live, then proves it once by typing their code in their own LIVE; until that code is seen, nothing about the room is kept. After that it stays on until they switch it off. `MEMBER_LIVES` of them are watched at a time (5 unless set) and the rest take turns; looks are spread out to stay inside Euler's free plan. A member's LIVE makes receipts, adds up under Totals and can fill a draw. It never adds Moon Points.

**Totals** (`totals.ts`, `totals()` and `ledger()` in `receipts.server.ts`, `src/app/Totals.tsx`): any dates up to 180 days apart, in the reader's own time zone, next to the same number of days before. Only the host can read them, and Tyrone gets the last 30 days in that host's private chat. Coins are TikTok's price for a gift. Diamonds are a guess at half, and say so, because TikTok doesn't publish its rate.

`receipts.server.ts` reads them back. Somebody hiding from the boards shows as "A quiet star" to everybody but themselves and the host. Hosts can delete a LIVE's receipts.

## Draws

`draws.ts` is the sums (wheel, knockout wheel, hat, balls), shared by the server and every browser; `src/app/spin.ts` only acts out a result that's already stored.

- **Who's in it.** Entries are filled from the ledger, one LIVE at a time, or by a free word in the chat, or typed by the host. People are known by their TikTok account, never by a name. `tied()` joins that to a member, and a host can say "Is this @x in the squad?" when somebody typed is a member.
- **Lock, then draw.** Locking deals the numbers and freezes the list, and everybody can see it. Drawing sets a start time a few seconds ahead, so everybody watches the same show together.
- **The balls:** five out of sixteen (twenty-four when there are more than 4,368 entries). Every entry holds the same number of sets, so chance is exactly in proportion to entries. Since `deal.v` 2 the balls only land on a set somebody holds, and never on somebody who's already won, so no go is wasted. Without `v` it's the old way, kept so an old draw still checks out: don't take it out.
- **The timing is shared.** `ballBeats()` and `wheelBeats()` say when everything happens, the server works out `long` from them, and the shows act them out by the clock. Change them there and nowhere else.
- **The machine** (`scene/balls.js`, `Machine` in `Draws.tsx`) is rolled out when the list's locked, so it's warm before it starts. It plays a list of moments against the clock and catches up in silence. A phone that can't draw it, or somebody who wants things still, gets the flat one in `spin.ts` with the same moments.
- **A knockout never says winner** until only the winners are left (`finish()` in `spin.ts`). Every spin before that is somebody out, or somebody losing one of their entries, and `onStep` tells the page so its list keeps up even when the early ones go by quickly.
- **Fair, and provable.** A secret is made with the draw and only its SHA-256 (`seal`) is shown. Afterwards the secret comes out, and "Check it now" works the whole draw out again in the reader's own browser. How many times a list was reopened is shown too.
- An official winner goes to the campfire when the show ends.
- Real prizes: the free word is on from the start, on purpose. Prize draws people can only pay to enter are against the law in many places, and TikTok has its own giveaway rules. The site can't decide that for a host.
- `rule.site` keeps a draw to people with an account here, for prizes like Moon Dust. `fromLives()` checks it every time, so somebody's in the moment they join and prove their TikTok. Whoever runs it also gets `away`: who did enough but isn't here. Nobody else is sent that.

## Battles

A battle on TikTok is two or more hosts against the clock. They're read out of the same LIVEs as everything else, so a member's show up once their LIVE is being watched, and nothing extra is switched on.

- **The rules** are in `battles.ts` (no clock, no database): who won, records, rivals, each person's part. **A winner is only named when TikTok's own "it's over" came with a score and the two agree** (`verdict()`). Anything less is `won = ''`, shown as Open and never counted. One that was cut short never counts either. A wrong result is worse than none.
- **Hearing it.** `Fights` in `live/fight.ts` takes both names TikTok uses for every field, and `battle_take()` writes it all down. Listeners overlap, so scores only ever go up and a later "it's over" beats an earlier one. What did and didn't turn up is counted under `battle.*` in `live_room.heard`, and the host can read it at the foot of any battle.
- **Who pulled.** `live_rally` has what each person did while it was on. Taps, comments and TikTok's battle points each count a third, so nobody has to spend to be on the list. Only the host's side is kept. Nothing here adds Moon Points.
- **The stage** is `scene/arena.js`, one rectangle and one shader. `stageAt()` says where the moons are, and the same sums place the people stood on them. No WebGL, and two plain moons show instead.
- Somebody hiding from the boards is "A quiet star" here too. When two members battle each other, both LIVEs have it and the squad's list shows it once.

## TikTok cards and gifter levels

Somebody in the Standings or a battle with no page here opens a card instead (`tiktok.ts`, `tiktok.server.ts`, `TikTokCard.tsx`). It comes from Euler's profile lookup, and only for people Tyrone has met in a LIVE: it takes a board key, never a name somebody typed.

- Kept for a day (`CARD_HOURS`). At most `TIKTOK_CARDS_A_DAY` new lookups a day for the whole site (300 unless set), and 60 for any one member.
- A private account keeps nothing, and the card never says that's why. One TikTok holds back altogether gets no picture and no link. A name that's changed hands is caught by TikTok's number for the person.
- **Gifter levels** come off the badge beside a name in Brent's LIVEs (`live_grade`). They're off until he switches them on at his desk, after a real LIVE has shown they're right. Never put a price or an amount of coins next to one.

## Moon goals

`goals.ts` is the ladder: 18 numbers of all-time Moon Points, each with its Moon Dust and, from 2,000 up, eggs. `bag.goal` is the highest one that's been paid. `{do: "goal"}` pays everything between that and their points, which the server looks up itself, so it can't be asked for twice or early. `Board.tsx` shows it at the foot of the standings and in a sheet, and the dot on the Standings icon is how many are waiting. To change a reward, change the line. Anything already collected stays collected.

## Fan Club levels

TikTok's Fan Club goes from 1 to 50, and a level can stand for a lot of somebody's money, so what it pays follows what it took.

- **What a level pays.** `fan.ts` has it all: `FAN_POINTS` is what each level takes, and `fanDust()` is the same share of that all the way up, never less than 5. Brent picks the share at his desk (`FAN_RATES`). At one speck for every 100 points, going from 40 to 41 pays 290. TikTok doesn't publish the points. The list is a LIVE agency's, so if TikTok ever sends its own (`live_fan_rule`), his desk says where the two differ.
- **Hearing it.** `hear.ts` reads a level from the Fan Club badge on a message, or from the club details when they name the host. Another creator's club is never taken for his. Two different messages have to agree before a level's believed. `fan_take()` keeps it in `live_fan`, whether or not it's switched on, and what did and didn't turn up is counted in `live_room.fans`, with no names.
- **Once each.** `{do: "fan"}` pays every level they're owed, which the server looks up itself. `squad_fan_pay` has a line for each person and level, and for each account and level, written in the same statement as the purse, so nobody's paid twice: not from two phones, not after unlinking, not by dropping out and climbing back.
- **Levels from before.** `from_level` is where they were when the site first saw them. `past: "here"` pays only what's above it, and `past: "all"` pays the lot.
- **Off till Brent says.** The plan is the `fan-club` setting. While it's off, no page or purse mentions it. His desk shows it all, so he can hold a real LIVE up against TikTok first.
- **The badge** is six pictures in `public/fan`, with the number set over them in `Fan.tsx`. The `-turn` ones are 21 views of the same thing side by side, 7 to a row, which is how it turns under a finger without any 3D.

## Calling people over at the campfire

`doors.ts` is every app's names for @, in three languages, and what's an app and what's a person in a message. Nothing's stored but the words: `Doors.tsx` finds the doorways again when it shows the message. `calls.server.ts` rings the phones of anybody who was named, isn't at the fire and has alerts on; only Brent's @everybody rings everybody. App names can't be taken as usernames (`TAKEN` in `shape.ts`).

## Pictures from TikTok

TikTok sends a link to somebody's picture that stops working after a while, so `faces.server.ts` keeps a small copy (`live_face`) the first time it sees each one, and again when it changes. Only TikTok's own picture servers are ever asked. Members see it beside a name that has no account here; hidden and banned people have none. No picture means a moon with their first letter (`Mug`).

People can turn up in a LIVE without a TikTok number, mostly private accounts. `person()` in `hear.ts` goes by the number, then the @, then the name, and `knowThem()` swaps it for the number when that turns up. `live_room.heard` keeps a count of what came without one, for whoever's LIVE it was.

## Looking around, and looking closer

`gaze.js` stands you in the middle of the playground or the garden and lets you look anywhere, with the shared night sky (`NIGHTS`) and high cloud (`HIGH`) both places use. `hands.js` is one finger to turn, two to pinch and push, for anything being looked at. The Store's close-up (`Closer` in `wares.tsx`) gives one thing the whole screen: 3D things zoom the camera, flat ones are drawn again at that size so they stay sharp.

## Soul and memory

- **soul.md** (`soul.ts` is the first one, `squad_doc` keeps Brent's edits and every version) opens every prompt, at the campfire and in private.
- **memory.md** (`docs.ts`) is one page per member: The basics, Likes and dislikes, Squad lore, Campfire notes, Just between us. The basics are filled in from the interview the moment it's done, and follow what they change under You (`keepBasics`). A line ending "(just us)", and everything under Just between us, never reaches the campfire: `openHalf()` cuts it out before the prompt is built, so it isn't a matter of him behaving.
- **The Memory app** (`book.ts`, `Memory.tsx`, `MemorySlips.tsx`) shows that page as a book: two sides (Campfire, Just us), the same four headings on both, and as many pages under each as the phone needs. Nothing scrolls. `leavesOf()` shares the lines out from heights measured on the phone itself. Changing a line sends only that change (`{ edits }` to `/api/home/doc`), and `amendMemory()` puts it on the page as it stands right then, so a line Tyrone wrote a second ago isn't lost under it. Changes within 15 minutes of each other are kept as one version. Lines that come from joining (`fromDoor()`) are changed under You.
- He keeps it up by ending a reply with `[[likes: ]]`, `[[lore: ]]`, `[[us: ]]`, `[[campfire: ]]`, `[[change: old -> new]]` or `[[forget: ]]`. `splitNotes()` takes them out before anybody sees them, `jotAll()` files them. Things said in private are locked unless they said it's fine to share (`mayShare`). From the campfire he can't add, change or find a private line. Every version is kept.
- **skills.md** (`coach.ts`) is how he reads LIVE numbers: what's a trend and what's one lucky night, who matters, what diamonds are, and what he never does. Brent can change it on his desk, like soul.md. It only goes in when somebody's asking about their LIVEs, next to their own numbers for 90 days (or the dates they said) already worked out by `read()`, and what they've said their LIVEs are like (`squad_doc` kind `live`). `findings()` is the short version on the Totals page. Fewer than six LIVEs and he won't call anything a trend.

## Languages

The app is written in English. `lang.ts` swaps the words on the page from `words/es.ts` and `words/fr.ts` as they appear. The left side has to match the English exactly, and `{0}` stands for anything. Put `translate="no"` on anything a person wrote. A line that isn't in the list stays English, so nothing breaks. Brent's desk is English only.

## Updates never lose anything

- Everything lives in Postgres. A deploy only replaces code. Migrations only ever add: `keep.test.ts` fails on a `drop`, `truncate` or a delete without a condition.
- Pages learn about a new version from `/api/home/now` and reload on the home screen, never in the middle of something. Half-written messages are kept on the device.
- **Copies.** Every night after four (Brent's time) the first page that's open sets one off: `nightly` in `copies.server.ts`, from the heartbeat in `routes/api/home/now.ts`. It's one file in the R2 bucket under `copies/`, zipped and locked (AES-256-GCM) with a key made from `SQUAD_OWNER_CODE`, kept 14 days. Pictures and files live in the bucket anyway and are only pointed at, which is why `squad_scrap` waits 15 days before a file is really deleted.
- The database reads and writes a copy itself (`0041_copies.sql`). `squad_tables()` finds every table there is, so a new one is in the copies without anybody remembering to add it. Leaving one out means adding it to the list there and to `copies.test.ts`. `squad_copy()` reads everything as it was at one moment. `squad_go_back()` puts it back in one go or not at all.
- **Going back** takes the owner's account and the owner code, and copies how things are first. What people deleted on purpose stays deleted: closed accounts, wiped conversations and wiped memory pages are written down in `squad_gone` (an id, nothing else), and anything taken down or anybody removed since stays that way. If the owner code changes, older copies still need the old one.
- If the whole database is ever lost: point `DATABASE_URL` at a new empty one, deploy (that builds the tables), sign up with the owner code, and open the newest copy on the desk. Everybody's passwords work as before.
- Put `?practice` on the end of a preview's address to walk in as somebody made up, with friends, a group and chats already there, even when the preview has a test database. The live site takes no notice of it.
- A preview build keeps its practice data in the browser, per address. The branch's own address stays the same between builds; the one-off ones don't.

## Rings and pictures

**Brent's rings are never resized or re-saved.** He uploads a PNG or WebP in the Rings app; the exact bytes go into Postgres in pieces (`squad_ring_part`), are checked against a SHA-256 before they show up, and are checked again in every browser that loads them. Only the little shelf picture is a copy.

`src/app/framing.ts` is the bot's portrait engine: framing, glass, and lifting somebody off their background with a small Google model on their own device. "Save it for TikTok" makes the picture as big as the ring itself and copies the ring in dot for dot, as a PNG. The site keeps only a 720-pixel copy to show next to a name. No rings are drawn by code: only Brent adds them. The backdrop inside one can match Georgie's paint, trim or eyes, or be any colour.

**Collections** (`squad_ring_set`): Brent opens them and retires them. A retired one moves to the vault, where anybody can look; whoever already made a picture with one of its rings (`squad_ring_worn`) can go on using it.

## Getting in

Nobody sees the site without an account. The door (`src/app/Gate.tsx`) is all a stranger gets, plus `/api/squad/pulse`, which is totals only.

1. **Door**: email, username and password, or Discord.
   - With `RESEND_API_KEY` set, a six-digit code goes to the address, and the gate stays shut until it's typed in (`mail.server.ts`). Codes last 20 minutes, allow six tries and are stored hashed. The same thing resets a forgotten password. If a code can't be sent, nobody is held up. Without the key, addresses aren't checked.
   - "Continue with Discord" shows when the Discord settings are there. Discord's own login proves who they are; the site only asks for a username the first time. It has to be less than 20 minutes old, and logging out here clears it.
   - The spare key, shown once at sign-up, always works as well. Using it makes a new one.
2. **Meeting**: Tyrone asks his questions one at a time. Every answer is saved as it's given, so leaving halfway loses nothing. 18 or over, a name, TikTok (or "I'm not on it"), a country, a region where there's a list, and the rules are needed; the rest can be skipped.
3. **In**: the server sets `met_at` only when those answers are really there. Every member endpoint goes through `members()` in `src/lib/home/guard.server.ts`, which checks the login, `met_at` and bans, so the form can't be skipped by calling the site directly.

**Keep me signed in** is on by default: 90 days, starting over whenever they come back. Off, the login ends when the browser closes, or after a day.

Passwords are scrypt, login tokens and spare keys are stored only as hashes, and wrong guesses are counted in the database.

What people answered goes to two places: Brent's desk, and their own page for only the parts they switched on. Email is only ever shown to the person it belongs to, under Settings.

**A handle typed in the form is a claim, not proof.** It must not be used to hand someone a place in the standings. Today that link comes only from Discord. When a LIVE tracker runs, have people comment a short code in the chat and match on that.

## LIVE alerts

`src/lib/home/push.server.ts` sends web push with keys the site makes for itself on first use. They go out once per LIVE, either when Tyrone's first message of a new LIVE arrives or when Brent flips "I'm LIVE right now" at his desk. On an iPhone the site has to be on the Home Screen first; that's Apple's rule.

## Talking to Tyrone

A full chat, not a side box. `/api/home/talk` streams from Grok when `XAI_API_KEY` is set: 60 messages a day each, 1,500 for everyone, no limit for Brent. Conversations are kept per account (`squad_thread`, `squad_turn`) and the member can delete them. He is told who he's talking to, what's going on, and what the pages of anyone they mention already show. Nothing private goes in.

**The plus** in his private chat has what he can make (an image, a video, a document), looking something up, and what they can hand him (a photo, a file, a GIF). Create an image and Create a video turn the bar itself into the maker (`lens` in `Chat.tsx`).

**Short first.** `CHAT` in `talk.server.ts` has him answer in a sentence or three and stop, and says it beats anything in soul.md about length. `moreToIt()` in `Chat.tsx` decides when "Tell me more" shows under his last answer. What's the same for everybody comes first in `brief()`, and `nest()` in `xai.server.ts` tags it, so xAI keeps it warm.

**Looking things up.** `look.ts` decides whether a message might need it (`worthLooking()`: asked for, might need it, or never), and small talk doesn't get the offer, so it stays quick. `look.server.ts` has the limits, what he's told and the tools. `converse()` in `converse.server.ts` is the one way to get an answer from him: with the search tools through `/v1/responses` when he may look, and from what he knows when that door won't open, with the reason on Brent's desk. xAI does the searching. X is only offered when somebody asks for it by name, because it's charged by the post. Only a lookup that happened is counted (`looked()`). Where he looked is the last line of the turn (`::looked url url::`), taken off before anything goes back to Grok, and `Places.tsx` shows it.

**LIVE recaps.** `recap.ts` hears that somebody wants one and which LIVE they mean (a day, "my", a name, or `::live tt_...::` from the button on a receipt). `recap.server.ts` writes up the facts: every number is worked out there, comments come from the busiest parts and are marked as a record and not instructions, people hiding from the boards stay hidden, and coins are left out at the campfire. He's told he couldn't hear or see it.

**Translating.** In his chat, just ask. At the campfire, Translate on a message (`tongue.server.ts`) puts it in the reader's language, for them alone. Kept in `squad_say_tongue` so it's paid for once per language, checked against what the message says now, and deleted with it.

**The squad library.** library.md on Brent's desk (`library.ts`, `squad_doc` kind `library`). A small one is always with him in private. A bigger one is opened at the sections that match the question, and so is the campfire's. An empty heading is never shown to him. When Brent asks him to write something in it, he ends with `[[library: Heading | line]]`, and `talk.ts` only listens to that from the owner.

**Files he opens.** Something short and typed travels inside the message after a `::file name::` line (`papers.ts`), and only the newest one in a chat goes to Grok whole. A PDF, a Word, Excel or PowerPoint file, or anything typed that's too long goes up in 3 MB pieces to `/api/home/paper`, is checked by what's inside it, and is handed to xAI's Files API with a 30-day expiry (`papers.server.ts`). xAI doesn't open Office files, so `office.server.ts` unpacks those to words first. Only the name and xAI's number for it are kept (`squad_paper`), and the message has a `::paper <id> name::` line. When a conversation has files in it, `thinkWith()` uses `/v1/responses` with `store: false` in place of `/v1/chat/completions`. Forgetting the conversation, or leaving for good, deletes them from xAI (`takeBack()`). `papersOf()` only ever finds files that belong to whoever's asking.

**Documents he writes.** `DOC_NOTE` tells him to write one between `::doc pdf Title::` and `::end::` in plain markdown, so it's kept with the conversation and costs only the words. `src/lib/make` turns that into a real PDF, .docx, .xlsx or .txt in the browser, with no library: `page.ts` reads the markdown, `pdf.ts` sets it in the site's own typefaces (`face.ts`), `word.ts` and `excel.ts` write the Office formats (`zip.ts`), and `sums.ts` works out the formulas so a phone's preview shows the answers. `Papers.tsx` has the card.

**Videos he writes.** He writes JavaScript that draws one frame at a time, and the phone that asked films it, so a video costs what the words cost and nothing's rendered on a server.

- *Asking:* the page, or a reply ending in `[[film: 9:16 | 10s | brief]]` or `[[refilm: change]]`. `/api/home/film` counts it the way pictures are counted (`holdFilm()`, `dropFilm()`): 3 a day each, 60 for everybody, none for the team, one a day over 30 seconds.
- *In steps,* because a page only gets five minutes: `make` (the plan), `scene` for each scene, `score` (the music, when there's more than one scene), `look` (he goes over stills the phone took) and `mend`. The phone asks for each one, and every finished step is kept (`squad_film_scene`), so it picks up where it left off.
- *What he goes by:* film.md on Brent's desk, `docs/film/skills/*.md` (he picks two to four per film) and the ready-made cast in `public/film/cast.js`. `node scripts/film-pack.mjs` packs them after a change.
- *Getting better by himself* (`lessons.server.ts`): when something broke, or he changed a scene after seeing his own stills, the same answer ends with a `LESSON:` line, so it costs nothing extra. `study()` puts the 14 he's needed most in front of him before the next scene, along with what people tapped under "Not quite" (a fixed list, never their typing) and a scene from a film Brent marked "Have him learn from this one". Brent can switch a lesson off or add his own on the desk.
- *Running it safely:* his code only ever runs in `public/film/kit.js`, inside a worker, inside a sandboxed frame with no address of its own and a policy that blocks every request. It can't see the page, the cookies, storage or the network, and each frame has a time limit. Never run it anywhere else.
- *Filming:* `camera.ts` takes the frames, WebCodecs makes the H.264, `sound.ts` plays the notes he wrote on our own instruments (no voices), and `mp4.ts` packs it. `reelworks.ts` keeps it going with the chat closed. The last 12 stay in the browser's cache.
- *When it trips:* the phone sends the error to `do: "mend"`, he fixes that scene, and it's filmed again. Twice a scene at most.
- *Phones:* filming needs Safari 16.4 or a current Chrome, Edge or Firefox. The music needs Safari 26, and without it the video's silent and says so.
- *The campfire* takes a smaller copy, under 2.8 MB, as `video/mp4` in `squad_media`.

**Bringing a memory over** (`bring.ts`, `Bring.tsx`): they copy a prompt into another AI and paste its answer back. `readBrought()` sorts it onto the page, drops anything that looks like a password, card or ID number, and marks every line private. Nothing's saved until they've ticked it.

**Georgie's sounds** (`chirps.ts`) are made on the spot, with no files. His voice (`georgie-voice.ts`) is the same synth as his videos, sample for sample, and `TAKES` holds the phrases he says in them, sorted by mood. `voice.test.ts` checks it against numbers from the videos, so change the recipe there and here together. A new episode's phrases go in `TAKES`. `poke()` answers a tap on any 3D Georgie, and `listenForHim()` covers every picture of him (`data-him`). One switch, `hush()`, turns him off everywhere. An iPhone only lets a page make sound from the end of a tap, so `arm()` listens for that.

**Every other sound** (`foley.ts`) is built from what's making it: rock from rock's own notes, water from bubbles, a fire from snaps. No files. `KIT` has the list: how loud, how long, how it's made, and what the one number you can pass means for that one (how small, how many seconds, or which note). `sound(kind, n)` in `chirps.ts` plays it, a scene says `hear(kind, n)`, and `player()` keeps three goes at each so nothing's identical twice. It's fetched after the page is, and `still()` stops whatever's going when somebody shuts the thing that made it. If something new happens on screen, give it its own sound: don't borrow a thud.

**Under the chat** (`pocket.ts`, `Pockets.tsx`): Goals, Notes, Memory and Sketch. In private chats only, he can add to them by ending a reply with `[[goal: ...]]`, `[[note: ...]]` or `[[done: ...]]`, taken out by `splitNotes()` like the memory ones. A sketch is sent to him as a picture.

**The Nightkiln**, the site's picture maker (`Pictures.tsx`, `works.ts`, `images.ts`, `images.server.ts`, `/api/home/image`) asks xAI's `grok-imagine-image-2.0` for one still picture.

- *Limits.* `images.ts` has them: 5 a day at 1K and none at 2K, which shows as "coming soon" while its limit is 0, from midnight to midnight in `RESET_ZONE`. Vercel can override them (see Settings). The page only shows the numbers; `hold()` enforces them.
- *Reserve, then commit.* `hold()` puts a numbered row in `squad_image` before xAI is asked. A unique index on person, day, size and number means the database itself won't let two requests have the same slot, however close together they land. `commit()` saves the picture, the slot and the chat message in one statement. `refund()` lets go of the slot if anything goes wrong, moderation included. A row left behind by a crash is swept up after ten minutes. A press has its own key, so the same press sent twice is one picture.
- *Failures* are free but not endless: `TRIES_A_DAY` counts every go, and `EVERYONE_A_DAY` caps the whole site.
- *Nothing expires.* It asks for `b64_json`, so there's never a temporary link. If xAI sends one anyway it's fetched on the spot, and only from xAI. Pictures live in `squad_media`. Anything over 4 MB is sent to the browser in pieces, because Vercel won't send more than 4.5 MB whole.
- *The answer is a stream*: `{thread}`, a `{beat}` every four seconds, then `{photo}` or `{why}`, with the new quota. If the line drops the page asks `?key=` how it went, so a locked phone never loses a picture.
- *The team* (`squad_team`, kept by account) and Brent aren't counted. Brent adds people on his desk, where he can also see who made what and what it cost.
- *Fix Prompt* sends their words as JSON data under fixed instructions, has its own limit (`FIXES_AN_HOUR`, `FIXES_A_DAY`), and can only ever fill in the text box.
- *Costs* come from xAI's `usage.cost_in_usd_ticks`: pictures on their own row, everything else (chat, campfire, Fix Prompt, files, videos) in `squad_spend`.
- *Four ways in* (`kind`): `new` from words, `change` one they have, `sketch` from the pad, `like` with up to three photos to go by. The last three go to xAI's `/images/edits`. `starts()` only ever hands over pictures that belong to whoever's asking, and nobody's picture gets undressed or made sexual. Three things see to that whenever there's a picture to go by: `neverOf()`, a list of words, stops it before anything's sent; `decent()` has Grok read the rest and answer yes or no, and anything but a yes means it isn't made; and what's sent to the kiln always ends by saying everybody stays dressed. Don't take any of them out. Each picture sent in costs about a cent more.
- *Tyrone can light it.* In private chat only, he ends a reply with `[[picture: 1:1 | 1k | what's in it]]` or `[[repaint: ...]]`. `splitNotes()` takes it out and the talk route sends the page a `{fire}`, which starts it exactly as if they'd pressed the button, so the same limits hold.
- *Off switch:* `pictures-off` in `squad_setting`, a lever on Brent's desk. It's checked on the server before anything's sent, and it holds for everybody, Brent too.
- *Small copies* (`squad_media.small`) are made by the phone that has the picture, and `?s=1` asks for one. *Storage:* anything over 120 KB moves to the R2 bucket when the four `R2_` keys are set (`stow()`: written, read back, and only then let go of in the database). Without a bucket everything stays in Postgres and still works.
- *Trying it without a key:* a preview draws its own picture, keeps the same count, and fails if the prompt has "fail" or "refuse" in it. `localStorage.removeItem("moon-practice-pictures")` starts a new day there.

**The sketch pad** (`Sketch.tsx`, geometry and painting in `collage.ts`) is a list of layers: pen lines, words, pictures and shapes. Everything but the pen lines can be dragged, pinched and turned, and the page is painted again from the list each time. The eraser takes ink off through a spare canvas, so it never touches a photo. It's kept in IndexedDB on their device. He's sent the finished picture, and the words on it as text.

## Dressing a page

`flair` in `shape.ts`: what a page is made of, what drifts past, the strip under a name, and who sits on a picture. The last two travel with a member's Georgie, so they show wherever he does. They're bought or earned like everything else in `goods.ts`, and the server checks. Social links use each company's own mark (`brands.ts`, from Simple Icons).

## Tyrone's own sender (optional)

| | During a LIVE | Otherwise |
| --- | --- | --- |
| LIVE totals (viewers, likes, comments, shares) | every 10 seconds | no |
| Standings for all five periods | every minute | every 10 minutes |
| Member list | every 10 minutes, and when the LIVE ends | every 10 minutes |

The first message carries the all-time board, so history arrives by itself. There is no separate import.

Don't leave it running alongside the site's own listener: both would write the short-term boards.

## Rules the code keeps

- **One message, all or nothing.** `squad_apply_sync()` (migration 0021) stores a snapshot in one transaction. An older message that arrives late is ignored.
- **Public means totals.** `/api/squad/pulse` has no field that could hold a person. The edge caches it for 5 seconds, so a crowd costs the database almost nothing.
- **Names are for members.** Logged in, questions answered, not removed. Linking Discord is extra: it ties a page to a place in the standings.
- **Members can hide.** They keep their rank; others see "A quiet star". A sync never undoes that choice.
- **Some things are never sent:** gift values, TikTok handles, photos, private notes. The bot leaves them out, and the site drops them if they turn up anyway.
- **Forget means forget.** It removes the shared memory, the promise made from it and the event that quoted it. Tyrone's private Discord notes are separate and managed there.

## When something breaks

Errors from browsers (`oops()` in `api.ts`) and from the server (`members()` in `guard.server.ts`) land in `squad_oops`, grouped and counted, and show on Brent's desk. No names, no words anybody wrote. "Check everything" on the desk tries the database, Grok, TikTok, mail, storage, Discord and alerts for real (`check.server.ts`) and says what's missing.

`/privacy` (`Rules.tsx`) is the house rules and what happens to people's things. **If the site starts keeping or sending something new, change that page in the same commit.**

## Settings

| Name | Where | For |
| --- | --- | --- |
| `HOLLOW_BRIDGE_KEY` | Vercel and Railway, same value | Tyrone's key to the site (already in use for memory) |
| `HOLLOW_REALM_URL` | Railway | the site's address (already set) |
| `DATABASE_URL` | Vercel | Postgres |
| `TIKTOK_SIGN_API_KEY` (or `SIGN_API_KEY`) | Vercel | the TikTok connector key the bot already uses |
| `TIKTOK_HANDLE` | Vercel, optional | whose LIVEs to watch, if not `fancybannock_` |
| `TIKTOK_CARDS_A_DAY` | Vercel, optional | how many new TikTok cards to look up in a day, 300 unless set |
| `EULER_WEBHOOK_SECRET` | Vercel, optional | for Euler's "he's LIVE" call |
| `SQUAD_OWNER_CODE` | Vercel | a long secret Brent types once under You, to open his desk |
| `MEMBER_LIVES` | Vercel, optional | how many members' LIVEs to watch at once (5) |
| `XAI_API_KEY` | Vercel, optional | lets people talk to Tyrone |
| `GROK_CHAT_MODEL` | Vercel, optional | which Grok to use |
| `GROK_EFFORT` | Vercel, optional | how long Grok thinks before he answers, everywhere: `low` (default), `medium` or `high`. Every call goes through `askGrok()` in `xai.server.ts`, which sets it |
| `GROK_FILM_EFFORT` | Vercel, optional | how hard he thinks before writing a video: `low` (default), `medium` or `high`. Higher can run past the five minutes Vercel allows |
| `GROK_FILM_MODEL` | Vercel, optional | which Grok writes the videos, if not the chat one |
| `FILMS_A_DAY` | Vercel, optional | videos per person per day, if not 3 |
| `SEARCHES_A_DAY`, `SEARCHES_EVERYONE` | Vercel, optional | web lookups per person (10) and for the whole site (100) each day. `SEARCHES_EVERYONE` at 0 switches it off |
| `X_SEARCHES_A_DAY`, `X_SEARCHES_EVERYONE` | Vercel, optional | the same for X (2 and 12) |
| `XAI_BASE_URL` | Vercel, optional | where xAI's API is, if it moves again (`https://api.grok.com/v1`) |
| `IMAGES_1K_A_DAY`, `IMAGES_2K_A_DAY` | Vercel, optional | pictures per person per day, if not 5 and 0. A 2K number above 0 opens 2K |
| `IMAGES_EVERYONE_A_DAY` | Vercel, optional | pictures a day for the whole site (150) |
| `IMAGE_RESET_ZONE` | Vercel, optional | whose midnight starts a new day (`America/Edmonton`) |
| `IMAGE_QUALITY` | Vercel, optional | `low` makes pictures cheaper; otherwise `medium` |
| `GROK_FIX_MODEL` | Vercel, optional | which Grok does Fix Prompt, if not the chat one |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Vercel | "Continue with Discord", and linking it |
| `RESEND_API_KEY` | Vercel, optional | emails with codes in them |
| `MAIL_FROM` | Vercel, optional | who they come from, if not `tyrone@thehollowrealm.com` |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Vercel, optional | uploading episodes |
| `KLIPY_API_KEY` | Vercel, optional | a whole library of GIFs under the squad's own. Free at partner.klipy.com |
| `VITE_DISCORD_INVITE` | Vercel | the Join button, e.g. `https://discord.gg/abc123` |
| `PREVIEW_DATABASE_URL` | Vercel, Preview only | a separate, empty database for trying the real thing on a preview: accounts, Tyrone, pictures, videos |

A preview never uses `DATABASE_URL` for members or changes its tables. Without `PREVIEW_DATABASE_URL` it runs a practice copy: accounts and pages live only in that browser. With it, the preview is the whole site on its own test data. The first build marks the empty database with a table called `_only_for_testing`; if the database already has tables and no mark, the build stops before changing anything, in case it's the live one pasted by mistake (`scripts/database-url.mjs`).

## Going live

1. In Vercel, set `SQUAD_OWNER_CODE`, `TIKTOK_SIGN_API_KEY` and `XAI_API_KEY`. Add mail, storage and Discord when they're ready; the site runs without them.
2. Merge this branch. Vercel builds it and adds the new tables. The old game tables are left alone.
3. Make your own account, then under You enter the owner code.
4. On your desk, press "Check everything" and fix anything red.
5. Go LIVE with the site open somewhere. Your desk says whether it's counting.

To go back, redeploy the previous version in Vercel. Nothing in the old tables was changed.

## When a page changes mid-conversation

Every message to Grok carries Tyrone's own earlier lines, and he'd rather trust those than an edited page. So `newsFor()` in `talk.server.ts` checks whether soul.md, skills.md or the member's memory.md was edited (or cleared) after the oldest of those lines, and if so a system note goes in right before their message saying the page wins. His own jottings don't count. At the campfire only soul.md and skills.md count, for a day, and memory is never mentioned.

## Georgie's trips, postcards and visits

- **The journey** (`journey.ts`): six chapters of four places, in `ROAD` order. Everything about how far somebody's got comes from `bag.been`: `openTo()` (the place before has had its three parts, or he's already been there), `nextStop()`, `legsDone()`. The server decides what's open; the map only shows it. The owner can go anywhere, and has a switch to see it all. Finishing a chapter gives `legPrize()` and something from `GOODS` with `need.chapter`, which is worked out rather than stored. `rich()` and `nerve()` are the sums that make each chapter pay more and ask more.
- **Building up**: what he finds (`bag.finds`, one kind a chapter) goes on packs and keepsakes (`bag.gear`, `"pack:ranger"` or `"keep:peaks"`, levels 2 to 5, `COST`). `worth(good, level)` is the one place a number comes from, so what the button says is what he gets. `kit.lv` is only for show: `dress()` sets it from the bag on every save, and `grownUp()` in `packs.js` adds the flag, lights, crystal and ring. `treat` gives three finds to a critter. None of it can be bought.
- `src/lib/home/trips.ts` has the places, the lengths, the 48 postcards and the odds. `Crew` is everything that decides a trip: where, who's riding, the pack and its level, the keepsake in his pocket, how many worn things suit the place (`SUITS`, read by the server from his saved look), and his skills. `tales.ts` has a story and a job for every critter. The job is real: `pace`, `dust`, `luck` or `cards`, worth 15, 25, 40 or 60 percent by rarity (speed stops at 50).
- **Screens**: `Road.tsx` (the chapter map), `Gear.tsx` (what he takes, and the workbench), `Trips.tsx` (the rest, and the album). Place pictures are `public/places` (1200 x 800, sky painted in) and `public/far/s` (patches); finds are `public/finds`.
- A trip lives in the bag (`bag.trip`), and the server's clock says when he's back. There's nothing to feed, nothing runs out, and nobody's worse off for leaving him out there. Keep it that way.
- **On the way** (`moments.ts`) he runs into 1, 2 or 3 things. Each has two ways to go, tied to two different skills, and `chance()` is the number on the button. If they don't answer he picks for himself. Working out pays a little more; going wrong pays a story. Nothing's ever taken away.
- **Letters** (`letters.ts`): why he goes at all. Each of the 24 places has somebody the moon wrote back to, told in three parts, one a trip or two overnight. How far along it is comes from `bag.been`, so nothing extra is kept. The keepsakes are pictures in `public/keeps`. `lettersBrief()` tells Tyrone only what they've already seen, so he can't spoil it.
- **The stage** (`makeStage` in `mini.js`): he turns right round now and then and always settles facing forward. `round()` asks for one turn, for showing off a pack.
- **Packs** (`packs.js`, slot `pack` in `GOODS`, perks in `PACKS`) take two colours and a patch, and a critter rides in them. Two parts of a story earn its patch. `look.kit` is what he wears.
- **Growing** (`growth.ts`): five skills (Speed, Curiosity, Knowledge, Courage, Kindness), ten levels each, a point for each of his levels. Critters go from 1 to 10 by riding along and playing. Skills never touch the arcade, so a score's always a score.
- He can drop in on one member a day (`squad_visit`). That's worth 6 dust, and he's there in their playground until midnight in Edmonton.
- What a critter looks like at each level is `grow3d.js`: `grow(b, kind, level, mats)` adds one thing for each level on top of the model, and `LOOKS` in `growth.ts` says it in words. Fur is real shells (`strands`), and the playground drops them on a phone that's struggling.
- To add a critter: a line in `CRITTERS`, one in `TALES`, a model in `critters3d.js`, a line in `MEANT`, `public/critters/<id>.webp` (420 px at most) and `public/critters/face/<id>.webp` (160 square). `helping.test.ts` fails if any of them is missing. To add a postcard: a line in `CARDS`.

## Bulletin boards

- `src/lib/home/board.ts` is the whole shape of one: what it's made of (`base`, `edge`, `hold`, `lights`) and a list of pen strokes, notes, pictures and bits, in the order they went up. `readBoard()` checks everything against what they own, on the server, so nobody can put up something they haven't got.
- `src/app/wallpaint.ts` paints it. The big one, the one standing in the playground (`world.board(canvas)`), the one on their page and the picture they save all come from `paintWall()`. Surfaces, frames, lights, papers and crafts are drawn in code, so there's nothing to download. Shadows and glows are measured in real dots, which is what `K` is for.
- `src/app/walls.ts` keeps every board looked at this visit, and `pinUp()` puts a picture up from anywhere on the site. `src/app/Wall.tsx` is the screen and the workshop. `hands.ts` is the dragging, pinching and turning, shared with the sketch pad.
- Saved whole to `squad_wall` with a number that goes up each time. A phone with an old copy is told so and nothing's written over. `pics` lists the pictures on it, and that's what lets visitors open those and no others (`loadMedia`). Take one down and it's private again.
- **Crafts** (`crafts.ts`): Georgie makes one at a time. A finished one is a kind and a seed in the bag, and it's drawn from those every time. To add one: a line in `CRAFTS` and a painter in `MAKE`.
- Visitors leave one sticker each (`squad_wall_stamp`). Owners can peel them off, and Brent can take one thing down off anybody's board.
- The board is a thing called `board` in `look.things`. `withBoard()` gives one to anybody who hasn't got it, and it can be moved but never thrown away.

## Help

- `src/lib/home/tickets.ts` is the form: kinds, what can go wrong in each app, and the sentence each one writes into the box. `src/app/faq.ts` is the answers. "Something's wrong here" under any `?` opens Help with that app already picked.
- Tickets are `squad_ticket` and `squad_ticket_note`. A member sees their own; Brent sees them all on his desk (`Tickets.tsx`). `desk_new` and `mine_new` say who has something unread, and `/api/home/now` turns those into the dots on the icons.
- A screenshot is ordinary `squad_media`. `loadMedia` lets Brent see one that's on a ticket, and nobody else.
- `/api/home/knock` is the only ticket without an account, for people who can't get in: 4 an hour from one address, 60 for the whole site. Brent's answer goes out by email when Resend is on, and the desk says so when it couldn't.
- When Brent answers a member, their phone is told if they have alerts on (`tell()` in `push.server.ts`).

## Stories

Every series sits on a shelf (`shelves.ts`: Tyrone, Georgie, the squad). Brent picks it when he makes or changes a series.

## Wallpapers, icons, roles and the campfire's year

- `backdrop.ts` is the whole rulebook, shared by the page and the server: every wallpaper there is, `readBackdrop()` (nothing unknown gets through), `mayHang()` (is it theirs), the seasons, icon styles and colours you can read on.
- A person's own choices are in `settings` (`wallHome`, `wallChat`, `wallFire`, `icons`, `tint`). The colour they talk in is `look.bubble`, because everybody sees that one. `saveSettings()` takes down anything that isn't theirs, and deletes a photo that was only ever a wallpaper (`squad_media.paper`) once nothing's using it.
- `Backdrop.tsx` hangs one. `backpaint.ts` paints everything that isn't a picture, on a canvas, at about 30 frames a second or less, and stops when it's covered, paused or the tab's hidden. When the home screen isn't on Tyrone's moon, none of the 3D is loaded (`engine.need()` starts it).
- `skymap.ts` is real astronomy: star positions from `starmap.json` (d3-celestial, credited in `public/licenses.txt`), turned for the spot in `home.spot` and the time. `looks.test.ts` checks it against a worked example from Meeus.
- The campfire's background is one row, `fire-back` in `squad_setting`: `{auto: true}` follows `seasonOn()`, anything else is what Brent hung. Dates are his: `zone.ts` has the clock. Easter is worked out for any year.
- Roles are `squad_role` and `squad_role_who`. They're a name and a colour. Nothing checks them for permission, and nothing should.
- To add a season: a picture in `public/camp` (1080x1920, `-w` 1760x1100, `-s` 270x480), a line in `SEASONS`, a date in `seasonOn()`, and something to drift over it in `AIR`.

