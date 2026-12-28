import { A_DAY } from "../lib/home/images";
import { tr } from "./lang";

/** Answers to what people ask most. Keep them true: if an app changes, its answer changes here. `more` is extra words to find it by. */
export type Answer = { id: string; app: string; q: string; a: string; more: string };
const a = (id: string, app: string, q: string, answer: string, more = ""): Answer => ({ id, app, q, a: answer, more });
export const FAQ: Answer[] = [
  a("points", "board", "How do I get Moon Points?", "Show up to a LIVE and join in. Comments, shares, following and gifts all count, with a limit on each so nobody can spam their way up. The Standings app shows the full list.", "standings rank score place"),
  a("counted", "live", "Why wasn't I counted in a LIVE?", "You're counted once you do something the chat can see, like a comment, a like or a share. Watching quietly doesn't show up. Then connect your TikTok name in the Live app, so the site knows that person's you.", "missing attendance tiktok"),
  a("tiktok", "live", "How do I connect my TikTok name?", "Open the Live app and look for Make your LIVEs count. It shows a short code. Type it in the chat while a LIVE is being watched and the site matches you up.", "claim link code verify"),
  a("alerts", "live", "How do I get told when Brent goes LIVE?", "Open the Live app and switch on Holler at me. On an iPhone or iPad, add the site to your Home Screen first: press Share, then Add to Home Screen, and open it from there.", "notifications push iphone android bell"),
  a("eggs", "club", "How do I get eggs?", "Come to a LIVE, catch an egg drop, check in seven days in a row, or trade 40 Moon Dust for one. Georgie sometimes finds one on a trip too.", "hatch egg drop moon club"),
  a("dust", "club", "What is Moon Dust for?", "It buys things for Georgie, your card and your playground, and eggs. You get it by checking in, playing games, hatching a critter you already have, and sending Georgie on trips. It can't be bought with money, and neither can anything else here.", "coins currency buy money shop price"),
  a("critters", "club", "What do Moon Critters do?", "Each one has a story and a job. Take one along on Georgie's trips and it helps: some get him home sooner, some find more dust, eggs or postcards. They also live in your playground, and Georgie visits every one of them differently.", "pets animals collection purpose rare legendary"),
  a("odds", "club", "What are the chances of a rare critter?", "The chances are printed under every egg, and on each critter's card. You'll never go more than 12 hatches without something rare.", "luck percent legendary"),
  a("georgie", "mini", "Who's Georgie?", "He's your own mini bot. He squeaks instead of talking, and he only answers to you. Dress him up, teach him to nap, send him travelling, or have him drop in on a friend.", "mini tyrone robot bot avatar"),
  a("trips", "mini", "How do Georgie's trips work?", "Open Georgie and tap Trips. Pick a place, a pack, someone to ride in it, and how long. He'll run into things on the way and ask what to do. He always comes home with dust, and sometimes a postcard, an egg or a patch. Leave him out as long as you like. Nothing's lost.", "travel postcard away home"),
  a("letters", "mini", "Who are Georgie's letters for?", "People talk to the moon at night, and it wrote back to twelve of them. Georgie was carrying the letters when he fell. Each place he can visit has somebody one belongs to, and it takes three trips to tell their story. Read them again in Georgie's Album.", "story letter moon deliver keepsake who trips purpose"),
  a("board", "play", "What can I put on my bulletin board?", "Notes, photos, sketches, pictures from the Nightkiln, keepsakes from trips, critters, and things Georgie makes for it. You can draw on it too. Change what it's made of, its frame, its lights and its pins under Style. The whole squad can come and look at it.", "cork chalkboard pin wall notes stickers frame lights crafts"),
  a("grow", "club", "Do critters change as they level up?", "Yes, every level up to 10. Fur gets thicker, then there's a collar, a mane, markings that glow, a crown and more. Open one in Moon Club to turn it round and see every level.", "evolve look bigger level"),
  a("picture", "you", "How do I change my picture?", "Open You and tap your picture. You can use a photo with a ring around it, or show your Georgie instead.", "photo avatar profile ring"),
  a("skills", "mini", "How do Georgie and his critters level up?", "Georgie learns from trips, visits, Star Maps and playing with critters. Each level is a point to spend on speed, curiosity, knowledge, courage or kindness, under Georgie, Skills. Critters grow by riding in his pack and playing in the playground.", "level skill points backpack pack grow xp speed"),
  a("coach", "live", "Can Tyrone help me with my own LIVEs?", "Yes. Under Live, My LIVE, let him watch yours and tell him what they're like. Then ask him anything in private: he reads your numbers, your regulars and your best nights, and says what he'd try next.", "advice grow trends diamonds coach tips help live"),
  a("pictures", "tyrone", "How do I make a picture?", `Ask Tyrone for one in his chat, or tap the plus, then Picture. That lights the Nightkiln. Say what's in it and pick a shape and a size. You can add photos to go by, change one you've made, or bring a sketch to life. You get ${A_DAY["1k"]} a day at 1K and ${A_DAY["2k"]} at 2K, with more at midnight in Alberta. If one doesn't come out, it doesn't count. They're kept for good under Your pictures.`, "image generate ai art draw photo limit 1k 2k prompt fix save zoom"),
  a("gifs", "fire", "Can I send GIFs?", "Yes. Tap GIF at the campfire, or type something short like good night and one may pop up. You can put words with it.", "gif sticker animated tenor giphy"),
  a("porch", "play", "How do I decorate my playground?", "Open Playground and tap the pencil. Tap something to put it up, drag it where you want it, and turn it with the arrows. It saves by itself.", "porch background border things customize studio island"),
  a("friends", "play", "How do Georgie and a critter become friends?", "Have him visit the same one on different days. Three days makes friends, seven makes best friends. Nobody loses a friend for missing a day.", "bond heart best level"),
  a("card", "cards", "What is my Squad card?", "It's your card for the squad, with your points on it. Change the frame, the picture and the shine in Cards, then save it as an image to share.", "holo share"),
  a("call-tyrone", "fire", "How do I get Tyrone to answer at the campfire?", "Say his name in your message or reply to one of his. If you want him to yourself, open the Tyrone app.", "chat bot quiet"),
  a("memory", "memory", "What does Tyrone remember about me?", "What you told him when you joined, and what he's picked up since. The Memory app shows it as two pages: what's fine to mention at the campfire, and what's just between you. Change anything, move it to the other page, or rub it out.", "forget notes privacy delete"),
  a("map", "world", "How do I get off the map?", "Open Settings and switch off your light on the map. When it's on, it shows your area, never your address.", "location world hide private"),
  a("hide", "board", "Can I hide my name?", "Yes. Open Settings and switch off your name on the boards. You keep your points, and nobody else sees who they belong to.", "private standings anonymous"),
  a("language", "settings", "How do I change the language?", "Open Settings. There's English, Spanish and French.", "español français translate"),
  a("home", "settings", "How do I move my apps around?", "Hold any app until they wobble, then drag it anywhere. Drop one on another to make a folder of up to four. It stays exactly how you leave it, and Settings can put everything back.", "folder widgets layout icons"),
  a("password", "settings", "I forgot my password", "On the way in, tap I forgot my password. You can use a code sent to your email or the spare key you were given when you joined.", "login reset locked spare key"),
  a("private", "you", "Who can see what I told Tyrone?", "Members see your name, your playground and what you post. Your birthday and town only show if you switch them on, and you can switch off any handle. Your email and your talks with Tyrone never show.", "privacy data personal"),
  a("report", "fire", "How do I report somebody?", "Tap a campfire message, then Report, or use the Report button under a note or a picture. For anything bigger, send a ticket. Only Brent sees it.", "block bully harass scam unsafe"),
  a("draws", "draws", "How do I enter a draw?", "Each draw says how to get in: a gift in the host's LIVE, a word in the chat, or the host adding you. Connect your TikTok in Live and your entries show up as yours.", "giveaway loveaway prize wheel"),
  a("fair", "draws", "How do I know a draw's fair?", "The secret that picks the winner is locked away before anybody's in it, and everybody can see its fingerprint. The list and everybody's numbers go up before it starts. Afterwards, tap Check it now and your own phone works it all out again.", "cheat rigged proof numbers odds chance balls"),
  a("totals", "live", "Where do I see what my LIVEs made?", "Open Live and tap Totals. Pick any dates up to 180 days apart and you'll get coins, comments, likes, new followers, your most engaged people and every gift.", "diamonds coins gifts money month stats analytics"),
  a("vault", "rings", "What's a retired ring?", "Brent retires a collection when it's had its time. It moves to the vault, where anybody can look. If you'd already made a picture with one, it's still yours to use.", "collection retired vault old rings"),
  a("goals", "tyrone", "Can Tyrone keep track of things for me?", "Yes. Under his chat there's Goals, Notes, Memory and Sketch. Add things yourself or just ask him to. Only the two of you can see them.", "goals notes reminder todo list drawing"),
  a("style", "you", "How do I make my page look different?", "Open You and tap Style it. Change what your page is made of, what drifts past, your name and who sits on your picture. It shows all over the site.", "profile customize banner effect decoration nameplate"),
  a("files", "fire", "Can I send files or save pictures?", "Yes to both. The plus at the campfire has File. To keep a picture, open it and tap Save. The picture button at the top shows everything that's been shared.", "download pdf document upload gallery"),
  a("stories", "stories", "Where are the videos?", "In Stories. Tyrone, Georgie and the squad each have their own shelf, and it remembers where you stopped.", "episode series watch"),
  a("delete", "settings", "How do I delete my account?", "Open Settings, go to Account and tap Delete my account. Everything of yours goes straight away and can't be brought back.", "close remove leave quit"),
];
export const answerOf = (id?: string) => FAQ.find((f) => f.id === id);
const SMALL = new Set("the and for you your how what why can does did was not with that this from have has its but are when where who will una las los que por con para del como les des une pas est dans sur qui".split(" "));
const cut = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !SMALL.has(w));
/** Best first. Works in whichever language they're reading. */
export function search(words: string, least = 1): Answer[] {
  const want = [...new Set(cut(words))];
  if (!want.length) return least > 1 ? [] : FAQ;
  return FAQ.map((f) => {
    const q = cut(`${f.q} ${tr(f.q)}`);
    const more = cut(f.more);
    const rest = cut(`${f.a} ${tr(f.a)}`);
    const like = (list: string[], w: string) => list.some((x) => x === w || (w.length > 3 && x.startsWith(w)) || (x.length > 3 && w.startsWith(x)));
    return { f, n: want.reduce((n, w) => n + (like(q, w) ? 3 : like(more, w) ? 2 : like(rest, w) ? 1 : 0), 0) };
  }).filter((x) => x.n >= least).sort((x, y) => y.n - x.n).map((x) => x.f);
}
