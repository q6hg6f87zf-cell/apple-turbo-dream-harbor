import { ARCADE_DAILY, BEST, DAILY, EGG_PRICE, FRIENDS, MAP_DUST, PITY, PLAY_DUST, PLAYS, VISIT_DUST, type Bag } from "./bag";
import { CRITTERS, critter, GOODS, item, ODDS, RARITIES, SLOT_NAME, WAYS, type Item, type Slot, type Stats } from "./goods";
import { IN_FOLDER } from "./settings";
import { MAX_HERD, MAX_THINGS } from "./shape";
import { perkLine, TALES } from "./tales";
import { kinOf, levelOf, SKILL, SKILLS, spare, TOP_KIN } from "./growth";
import { momentOf } from "./moments";
import { A_DAY, FIXES_AN_HOUR } from "./images";
import { CARDS, LENGTHS, PACKS, placeName, PLACES } from "./trips";

/**
 * How everything on the site works, once. The ? button shows the page for exactly where somebody is, and Tyrone reads the same
 * words before he answers, so the two can't disagree. When an app changes, change it here.
 */
export type Entry = { /** The app, then the part of it: "club.more". */ id: string; name: string; what: string; how: string[] };
const e = (id: string, name: string, what: string, ...how: string[]): Entry => ({ id, name, what, how });
export const MANUAL: Entry[] = [
  e("home", "Home screen", "Every app, laid out however you like it.",
    "Hold any app until they all wobble, then drag it anywhere there's room. Gaps stay where you leave them.",
    "Drop one app on another to make a folder. A folder holds four. Tap its name to change it.",
    "Swipe sideways for more pages. The four at the bottom stay put on every page.",
    "Your layout's saved to your account, so it's the same on any phone and after every update."),
  e("play", "Playground", "Georgie's own island. He lives here, and so does every critter you've found.",
    "Drag to look around and pinch to come closer. Tap the ground and he'll go there. Tap a thing and he'll use it.",
    "Tap a critter, or its picture at the bottom, and he'll go and see them. No two visits go the same way.",
    "The buttons are things he knows how to do. Tap Say something to ask in your own words. He understands about half.",
    "Play with the same critter on three different days and they're friends. Seven, and they're best friends."),
  e("play.build", "Decorating your playground", "Put things up, move them around, and change the place itself.",
    "Tap something in the tray to put it up. Tap it on the ground to pick it, then drag it, turn it or change its size.",
    "Place is what's all around you. Border is what runs round the edge.",
    "Sky has the time of day, the night sky and the weather. Slide to any hour and hold it there, let the days go round by themselves, or keep it the same as outside. Lamps and glowing borders come on when it gets dark.",
    "Critters is who's out to play, up to six at a time. The heart picks Georgie's best friend.",
    "Places, borders and weather can be tried before you buy. It saves by itself."),
  e("live.now", "LIVE, right now", "Tells you when Brent or somebody from the squad is LIVE, and gets you counted.",
    "Switch on Holler at me and your phone tells you the second Brent goes LIVE.",
    "Connect your TikTok once, with the short code, so your comments, gifts and draw entries count as yours, whatever you change your name to.",
    "Coming to a LIVE is worth an egg. Pick it up here afterwards."),
  e("live.past", "LIVE receipts", "What happened in every LIVE that was counted.",
    "Tap one to see who came, who said what, and every gift: who sent it, how many, what it cost in coins and when.",
    "A gift that's sent over and over in one go is one line that keeps growing. It counts from the first tap, so a dropped line can't lose it.",
    "Gifts to a guest or to the other side of a match show up, but they don't count for the host.",
    "Numbers come from what TikTok shows everybody. Watching quietly doesn't show up."),
  e("live.sums", "LIVE totals", "Your own LIVEs added up, between any two dates.",
    "Pick 7 days, a month, 180 days, or your own first and last day. Up to 180 days at once, as far back as he's been listening.",
    "You get coins, comments, likes, new followers, shares, people, hours on air and coins an hour, next to the same number of days before.",
    "What stands out comes first: what's climbing, your best night, who's stopped coming and who's new. Tap Talk it through and Tyrone goes over it with you.",
    "Your people can be sorted by most engaged, coins, comments, likes, LIVEs they came to and more.",
    "Every gift is listed with who, what, how many, the price and the time. Save it all as a file for a spreadsheet at the bottom.",
    "TikTok counts gifts in coins and pays hosts in diamonds. It doesn't publish the rate, so diamonds here are a guess at half.",
    "Only you can see your totals."),
  e("live.mine", "Your own LIVE", "If you go LIVE too, Tyrone can sit in on yours.",
    "Switch it on, then type the code in your own chat once to prove it's you. After that it stays on until you switch it off.",
    "He looks for you every ten minutes or so. Tap I'm LIVE right now and he comes straight over.",
    "Tell him what your LIVEs are like, in your own words, and his advice fits them. Only he reads it.",
    "The squad can see your receipts, and only you can see your totals. You can delete any LIVE, whenever you like."),
  e("club.mine", "Your critters", "Every Moon Critter you've found, and the ones you haven't.",
    "Tap one for its story, its job, and how rare it is.",
    "Take a critter on Georgie's trips and its job helps him out.",
    "Dark ones are still out there. Their card says how to find them."),
  e("club.more", "Finding critters", "Hatch eggs, follow tracks and pick up Moon Dust.",
    "Check in every day for dust. Seven days in a row gets you an egg.",
    "Every night a new critter leaves tracks in the yard. You get one try, so read the hint before you choose.",
    "Eggs come from LIVEs, egg drops, and 40 Moon Dust. The chances are printed under the egg.",
    "Already have the one that hatches? You get dust for it."),
  e("mini.dress", "Dressing Georgie", "Paint him any colour, then hats, wheels, wings, packs and all the rest.",
    "Colours are free, always. Tap a part, then pick or mix one.",
    "Pack is what he carries on trips. Pick one, paint it, and sew on a patch from somewhere he's been. He can wear it at home too.",
    "You can try on anything, even what you haven't earned. Only yours can be saved.",
    "Under each locked thing it says how to get it: dust, points, a critter or a score."),
  e("mini.trips", "Georgie's trips", "Send him somewhere with a pack on his back and a friend riding in it.",
    "Pick a place, who rides along, which pack, and how long he's out. Packs and critters each help in their own way.",
    "He runs into things on the way. You'll get two ways to handle each one, with the chance it works out. Skills make the chance better.",
    "Don't answer and he'll use his own head. Nothing's ever lost, and when it goes wrong you get a story.",
    "He brings back dust, and sometimes an egg or a postcard. Leave him out as long as you like.",
    "Every trip he finishes opens a new place, and two trips to a place earn its patch."),
  e("mini.cards", "Album", "Postcards, patches and the stories from his trips.",
    "Tap a postcard to read it and see who went along. There are two from each place.",
    "Patches come from going somewhere twice. Sew one on his pack under Dress up.",
    "His last twelve trips are at the bottom, with what he ran into and how it went."),
  e("mini.skills", "Skills", "What Georgie's good at, and how grown up his critters are.",
    "He learns from trips, visits, Star Maps, playing with critters and dropping by. Every level gives you a point to spend.",
    "Speed gets him home sooner. Curiosity finds postcards. Knowledge finds dust. Courage finds eggs. Kindness helps his critters grow quicker.",
    "Critters grow by riding along on trips and playing in the playground, up to level 10. The more they grow, the better they are at their job.",
    "Skills never touch the arcade, so a score's always a score. Tricks are at the bottom."),
  e("stories", "Stories", "The squad's own series, played right here.",
    "Pick a shelf at the top: Tyrone, Georgie or the squad.",
    "It remembers where you stopped, on any device.",
    "Brent adds new episodes himself."),
  e("arcade", "Arcade", "Four games, a squad board for each, and dust for playing.",
    "Star Map is new every day and the same for everybody. One line, every square, stars in order.",
    "In Moon Hop you tap to jump. In Moon Run you swipe past rocks and logs. In Star Trail you copy the lights.",
    "Playing earns up to 60 dust a day. Best scores unlock things for Georgie."),
  e("board", "Standings", "Moon Points, and who's got them.",
    "You get points by joining in at LIVEs: comments, shares, follows and gifts, with a limit on each.",
    "Pick a stretch of time, from this LIVE to all time, or rank by something else.",
    "You can hide your name in Settings and keep your points."),
  e("draws", "Draws", "Pick a winner with a wheel, a hat or numbered balls, where everybody can see it's fair.",
    "Start a draw, name it, and say how people get in: names you type, gifts in your LIVE, or a word said in your LIVE chat for free.",
    "People are known by their TikTok account, not their name. Type an @ and it's matched up. Prove your TikTok in the Live app and your entries show as yours.",
    "Everybody's entries and chance are on show. More entries, better chance, exactly in proportion.",
    "Lock the list and it's dealt. With the balls, everybody holds their own sets of numbers and can see them before anything drops, members or not.",
    "Then it starts for everybody at once. Your numbers light up as the balls come out, and you can see who's still in it.",
    "Afterwards you can see how close everybody's numbers came, and tap Check it now to work the whole thing out again yourself.",
    "Giving away something real? Keep the free word on. Prize draws people can only pay to get into are against the law in many places, and TikTok has rules of its own about giveaways.",
    "Official ones are Brent's. The winner's posted at the campfire."),
  e("calendar", "Calendar", "Birthdays, LIVEs and squad events.",
    "Tap a day to see what's on. Tap I'm in to save a chair.",
    "Add to my phone puts it in your own calendar."),
  e("folks", "Folks", "Everybody in the squad.",
    "Tap somebody to visit their page and their playground.",
    "Search by name at the top."),
  e("cards", "Cards", "Your Squad card. Turn it, dress it up, and share it.",
    "Change the frame, the scene, the shine and the title. Most are earned.",
    "Drag the card to tilt it. Tap to see the back.",
    "Save it as a picture and send it to anybody."),
  e("rings", "Rings", "Moon Squad rings for your profile picture, made by Brent.",
    "Pick a ring, add your photo or your Georgie, and line it up with your fingers.",
    "Backdrop can match Georgie's paint, trim or eyes, or be any colour you like.",
    "Rings come in collections. Brent retires a collection when it's had its time, and it moves to the vault. Anybody can still look at it up close.",
    "A ring you made a picture with is yours, and keeps working after it's retired.",
    "Save it at full quality and put it on your TikTok."),
  e("stars", "Stars", "Your signs, worked out from your birthday.",
    "Your sun sign's there from day one. Add the year, time and place for the rest.",
    "Tyrone can read them for you. He has opinions."),
  e("memory", "Memory", "Everything Tyrone remembers about you, in plain words.",
    "It starts with what you told him when you joined, then fills up as you talk: likes and dislikes, squad lore, campfire notes, and what's just between you two.",
    "Tap a line to change it. Its lock says who may hear it: closed is only you and him, open is fine at the campfire.",
    "Anything you tell him in private is locked, unless you say it's fine to share. He fixes lines that go out of date and lets go of ones that are over.",
    "The whole page, a copy to keep, and every earlier version are at the bottom."),
  e("settings", "Settings", "Language, widgets, privacy and your account.",
    "Tyrone answers you in whichever language you pick.",
    "What others see is up to you: your light on the map, your name on the boards.",
    "Your password, email and spare key are at the bottom."),
  e("world", "World", "A light for everybody in the squad, where they are.",
    "Drag to turn it, pinch to come closer, tap a light to see who's there.",
    "Lines are people you've crossed paths with. Brighter means more.",
    "Lights show an area, never an address. Take yours off in Settings."),
  e("fire", "Campfire", "Where the whole squad talks.",
    "Say Tyrone's name and he'll answer. Reply to him and he'll keep going.",
    "The plus has photos, GIFs, files, stickers, voice messages and polls. Files can be PDFs, Word, Excel, PowerPoint, text or MP3s, up to 2.9 MB.",
    "Open a picture and tap Save to keep it. The picture button at the top has everything anybody's shared.",
    "Tap a message to react, reply or report it. Old ones stay, and you can search them.",
    "Tyrone welcomes everybody new, once. Say hello to them."),
  e("tyrone", "Tyrone", "Just you and him.",
    "Ask him anything, including how the site works. He knows every app.",
    "Goals keeps things you want to do every day, every week or just once. Tap the circle when you've done one. Missing a day costs nothing.",
    "Notes is for anything you want to jot down. Ask him to add a goal or a note and he'll write it for you.",
    "Memory is what he knows about you.",
    "Sketch is a pad you can build a whole collage on: draw, and add words, photos, critters and shapes. Drag anything to move it, pinch to make it bigger, smaller or turn it. Show him and he'll tell you what he sees.",
    "Ask big questions. He's got all the room he needs, so you get the whole answer.",
    `Picture is under the plus. Say what's in it, pick a shape and a size, and it develops right in the chat. You get ${A_DAY["1k"]} a day at 1K and ${A_DAY["2k"]} at 2K, counted separately, and more at midnight in Alberta. One that doesn't come out doesn't count.`,
    `Fix Prompt turns a few rough words into a proper description. It never uses up a picture. You can use it ${FIXES_AN_HOUR} times an hour.`,
    "Every picture is kept for good, private till you share it at the campfire. Tap one to zoom in, or press Save to put it on your phone. Your pictures, at the bottom of the maker, has them all.",
    "The picture maker isn't Tyrone, and it doesn't make videos. He can help you with the words.",
    "Send a photo or use the microphone. Old talks are kept. You can search them, or delete them.",
    "He won't tell anybody else what you say here, or what's in your goals and notes."),
  e("you", "You", "Your name, your picture, and what people see of you.",
    "Tap your picture to change it, or show your Georgie instead.",
    "Style it dresses your page: what it's made of, what drifts past, what your name's written on, and who sits on your picture.",
    "The words on your page and your handles are here. Nothing private shows unless you switch it on.",
    "Your playground has its own app."),
  e("you.style", "Styling your page", "Dress your page, your name and your picture. Everybody sees it, all over the site.",
    "Page is what it's made of. In the air is what drifts past. Name is the strip your name's written on. Picture is who sits on it.",
    "Any critter you've found can sit on your picture.",
    "Try on anything. What's locked says what it takes: dust, points, a critter or a streak."),
  e("page", "Somebody's page", "Their playground, their words, where to find them, and their notes.",
    "Tap things in their playground. Their Georgie will show you round.",
    "Tap one of their links and it opens right there. The little squares copy the name instead.",
    "Give a high five, leave a note, or send your Georgie over for the day.",
    "If something isn't right, use Report. Only Brent sees it."),
];
/** The page for where they are, or the closest one there is. */
export const entry = (spot: string): Entry | undefined => MANUAL.find((m) => m.id === spot) ?? MANUAL.find((m) => m.id === spot.split(".")[0]) ?? MANUAL.find((m) => m.id.split(".")[0] === spot.split(".")[0]);

// ---- the rest is for Tyrone's ears ----
/** What people call each app when they aren't reading the label. */
const CALLED: Record<string, RegExp> = {
  home: /home ?screen|folder|widget|rearrang|move (my|the|an) app|pantalla|carpeta|[eé]cran d'accueil|dossier/i,
  play: /playground|island|porch|yard|decorat|studio|time of day|night ?time|day ?time|sunset|sunrise|weather|clima|atardecer|m[eé]t[eé]o|coucher|patio|parque|isla|terrain de jeu|[iî]le|jardin/i,
  live: /\blives?\b|tiktok|gifts?\b|diamonds?|coins?\b|followers?|totals?\b|regalos?|monedas?|cadeaux?|pi[eè]ces?|alert|receipt|notif|recibo|re[cç]u/i,
  club: /critter|egg|hatch|moon club|dust|tracks?|animal|collect|rar[eo]|legendary|beetle|spider|bug|huevo|bicho|criatura|polvo|œuf|oeuf|bestiole|poussi[eè]re/i,
  mini: /georgie|mini|trip|postcard|dress|hat\b|outfit|back ?pack|\bpacks?\b|patch|skill|level|speed|courage|curio|kindness|knowledge|mochila|parche|habilidad|sac\b|[eé]cusson|comp[eé]tence|viaje|postal|voyage|carte postale/i,
  stories: /stor(y|ies)|episode|series|video|watch|historia|episodio|histoire|[eé]pisode/i,
  arcade: /arcade|game|score|star map|moon hop|moon run|star trail|juego|jeux?\b/i,
  board: /standing|rank|points?|leaderboard|place|tabla|puntos|tableau|classement/i,
  draws: /draws?\b|balls?\b|my numbers|entries|entry|fair\b|odds|giveaway|loveaway|wheel|raffle|lottery|sorteo|tirage/i,
  calendar: /calendar|birthday|event|cumplea|anniversaire|calendrier/i,
  folks: /folks|members?|everybody|who's here|miembros|membres/i,
  cards: /cards?\b|foil|cartas?|cartes?/i, rings: /rings?\b|vault|retired|collection|profile pic|avatar|anillo|anneau/i, stars: /zodiac|sign|horoscope|birth ?chart|signo|signe/i,
  memory: /remember|memor|forget|recuerd|souvien/i, settings: /setting|language|password|delete my|ajuste|idioma|r[eé]glage|langue/i,
  world: /world|map|globe|mundo|mapa|monde|carte du/i, fire: /campfire|chat|sticker|gifs?\b|poll|files?\b|photos?|pictures?|upload|download|archivo|fichier|fogata|feu/i, tyrone: /you work|draw me|picture maker|generat|make (me )?(a |an )?(picture|image|photo)|images?\b|prompt|video maker|imagen|image\b|talk to you|how do you|goals?\b|notes?\b|sketch|draw you|remind|metas?\b|notas?|objectifs?|dessin/i, you: /my page|styl(e|ing)|banner|background|nameplate|my picture|profile|perfil|profil/i,
};
const want = (g: Item): string => { const n = g.need; return n.free ? "free" : n.dust !== undefined ? `${n.dust} dust` : n.points ? `${n.points} Moon Points` : n.lives ? `${n.lives} LIVEs` : n.streak ? `${n.streak}-day streak` : n.critters ? `${n.critters} different critters` : n.critter ? `find the ${critter(n.critter)?.name}` : n.run ? `${n.run} m in Moon Run` : n.hop ? `${n.hop} moons in Moon Hop` : n.maps ? `${n.maps} Star Maps solved` : `${n.trail} stars in Star Trail`; };
/** What he knows about how the place works, for this question. A short line for every app always, and the whole page for the ones that came up. */
export function knows(said: string): string {
  const apps = [...new Set(MANUAL.map((m) => m.id.split(".")[0]))];
  const up = apps.filter((a) => CALLED[a]?.test(said));
  const low = said.toLowerCase();
  const named = CRITTERS.filter((c) => low.includes(c.name.toLowerCase()) || c.name.toLowerCase().split(/[\s-]+/).some((w) => w.length > 3 && !["porch", "moon", "little", "great", "creek", "river", "field", "northern", "lights"].includes(w) && new RegExp(`\\b${w}s?\\b`).test(low)));
  const zoo = up.includes("club") || up.includes("mini") || up.includes("play") || named.length > 0;
  const shop = /\b(buy|cost|price|unlock|get the|how (do|can) i get|earn|shop|hat|border|frame|cuesta|co[uû]te|obtenir|conseguir)\b/i.test(said);
  const line = (c: (typeof CRITTERS)[number]) => `- ${c.name}: ${c.rarity}, ${TALES[c.id]?.job.toLowerCase()}, ${perkLine(c.id).toLowerCase()}`;
  return [
    "HOW THE SITE WORKS (you know all of this first-hand; explain it in your own words, and never invent a button or a rule that isn't here)",
    MANUAL.map((m) => `- ${m.name}: ${m.what}`).join("\n"),
    up.length ? `MORE ON WHAT CAME UP\n${MANUAL.filter((m) => up.includes(m.id.split(".")[0])).map((m) => `${m.name}\n${m.how.map((h) => `- ${h}`).join("\n")}`).join("\n")}` : "",
    zoo ? [
      `MOON CRITTERS. There are ${CRITTERS.length}. Chances from an egg: ${RARITIES.map((r) => `${r} ${ODDS[r]}%`).join(", ")}. Nobody goes more than ${PITY} hatches without something rare or better. An egg costs ${EGG_PRICE} dust, or it's free from a LIVE, an egg drop, or seven check-ins in a row. Tracks in the yard: one try a day, and the right way depends on the critter (${WAYS.map((w) => w.name.toLowerCase()).join(", ")}). Give a hint if they ask, but don't hand them the answer.`,
      `Checking in gives ${DAILY(1)} dust, up to ${DAILY(10)} on a long streak. The arcade gives up to ${ARCADE_DAILY} a day, a Star Map ${MAP_DUST(1)} or more, a visit to a friend ${VISIT_DUST}, playing with a critter ${PLAY_DUST} each for the first ${PLAYS} a day. ${FRIENDS} days of play makes friends, ${BEST} makes best friends. Nothing's for sale for real money.`,
      `Trips: ${LENGTHS.map((l) => `${l.name.toLowerCase()} is ${l.h} h for about ${l.dust} dust and a ${Math.round(l.egg * 100)}% chance of an egg`).join("; ")}. ${PLACES.length} places, ${CARDS.length} postcards. Something happens at 1, 2 or 3 points on the way depending on the length; each way of handling it works about half the time to begin with, up to 95% with skill. Packs: ${Object.entries(PACKS).map(([k, p]) => `${item(`pack:${k}`)?.name} (${p.about.toLowerCase()})`).join(", ")}. Skills: ${SKILLS.map((k) => `${SKILL[k].name} (${SKILL[k].about.toLowerCase()})`).join(", ")}, ten levels each; critters go to level ${TOP_KIN}. The playground holds ${MAX_THINGS} things and ${MAX_HERD} critters at once.`,
      CRITTERS.map(line).join("\n"),
      named.length ? `THE ONES THEY MENTIONED\n${named.slice(0, 4).map((c) => `- ${c.name}. How it behaves when you track it: "${c.hint}" What you say when somebody finds one: "${c.line}" Your story about it: "${TALES[c.id]?.tale}" ${c.rarity === "legendary" ? "Legendary, about as rare as it gets." : ""}`).join("\n")}` : "",
    ].filter(Boolean).join("\n") : "",
    shop ? `WHAT THINGS TAKE\n${(Object.keys(SLOT_NAME) as Slot[]).map((s) => `${SLOT_NAME[s]}: ${GOODS.filter((g) => g.slot === s && !g.need.free).map((g) => `${g.name} (${want(g)})`).join(", ")}`).join("\n")}` : "",
    up.includes("home") ? `A folder holds ${IN_FOLDER} apps.` : "",
  ].filter(Boolean).join("\n\n");
}
/** What this one person has. Only ever used when he's alone with them. */
export function carries(b: Bag, s: Stats, pet: string, now = Date.now()): string {
  const has = Object.keys(b.critters);
  const left = CRITTERS.filter((c) => !has.includes(c.id));
  const pals = Object.entries(b.bond).filter(([, n]) => n >= FRIENDS).map(([k, n]) => `${critter(k)?.name}${n >= BEST ? " (best friends)" : ""}`);
  return [
    `WHAT THEY'RE CARRYING. ${b.dust} Moon Dust, ${b.eggs} egg${b.eggs === 1 ? "" : "s"}, checked in ${b.streak} days in a row.`,
    has.length ? `They've found ${has.length} of ${CRITTERS.length} critters: ${has.map((k) => critter(k)?.name).join(", ")}.${left.length ? ` Still out there: ${left.map((c) => c.name).join(", ")}.` : ""}` : "They haven't found any critters yet.",
    `Best scores: Moon Hop ${b.hop}, Moon Run ${b.run} m, Star Trail ${b.trail}, Star Maps solved ${b.maps}.`,
    b.trip ? (b.trip.back > now ? `Their Georgie's away right now: ${placeName(b.trip.to)}${b.trip.pal ? `, with the ${critter(b.trip.pal)?.name}` : ""}, home in about ${Math.max(1, Math.round((b.trip.back - now) / 60_000))} minutes.` : `Their Georgie's just back from ${placeName(b.trip.to)} and hasn't been let in yet. They can do that in the Georgie app.`) : `Their Georgie's at home.${b.trips ? ` He's been on ${b.trips} trip${b.trips === 1 ? "" : "s"}.` : ""}`,
    `Georgie's level ${levelOf(b.xp).level}: ${SKILLS.map((k) => `${SKILL[k].name.toLowerCase()} ${b.skills[k]}`).join(", ")}.${spare(b.xp, b.skills) ? ` They have ${spare(b.xp, b.skills)} skill points to spend, under Georgie, Skills.` : ""}`,
    Object.keys(b.kin).length ? `Critters that have grown: ${Object.entries(b.kin).map(([k, n]) => [critter(k)?.name, kinOf(n).level] as const).filter(([, l]) => l > 1).map(([n, l]) => `${n} level ${l}`).join(", ") || "none past level 1 yet"}.` : "",
    b.tales.length ? `His last trip: ${placeName(b.tales[b.tales.length - 1].to)}. ${b.tales[b.tales.length - 1].stops.map((x) => { const m = momentOf(x.m); return m && x.pick !== undefined ? `${m.text} He chose "${m.ways[x.pick].say}". ${x.ok ? m.ways[x.pick].good : m.miss}` : ""; }).join(" ")}` : "",
    pals.length ? `Friends in the playground: ${pals.join(", ")}.` : "",
    pet && (has.includes(pet) || s.owner) ? `Their Georgie's best friend is the ${critter(pet)?.name}.` : "",
  ].filter(Boolean).join("\n");
}
