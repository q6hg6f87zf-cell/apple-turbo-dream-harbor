import { BEST, FRIENDS } from "./bag";
import { CRITTERS, item } from "./goods";

/** The playground, in words: what Georgie can be told, and what he meant by all that squeaking. */
export type Command = { id: string; name: string; d: string; /** How people ask for it, in English, Spanish and French. */ ask: RegExp };
const cmd = (id: string, name: string, d: string, ask: RegExp): Command => ({ id, name, d, ask });
export const COMMANDS: Command[] = [
  cmd("fetch", "Fetch", "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM5 9c4 1 6 4 6 11M19 9c-4 1-6 4-6 11", /\b(fetch|ball|catch|throw|pelota|busca|tr[aá]e|lanza|balle|ballon|rapporte|attrape|lance)\b/i),
  cmd("hide", "Hide and seek", "M3 12s3.4-6 9-6 9 6 9 6-3.4 6-9 6-9-6-9-6zM5 5l14 14", /\b(hide|seek|escond\w*|escondite|cache\w*|cachette)\b/i),
  cmd("dance", "Dance", "M9 18V5l10-2v12M9 18a2.6 2.6 0 1 1-2.6-2.6A2.6 2.6 0 0 1 9 18zM19 15a2.6 2.6 0 1 1-2.6-2.6A2.6 2.6 0 0 1 19 15z", /\b(dance|boogie|bail\w*|danse\w*)\b/i),
  cmd("flip", "Flip", "M5 17a8 8 0 1 1 12.6 1.6M18.5 14.5l-.7 4.4-4.4-.6", /\b(flip|backflip|trick|voltereta|truco|salto|pirouette|tour)\b/i),
  cmd("sing", "Sing", "M4 12h2l2-6 3 13 3-10 2 5 1.5-2H20", /\b(sing|song|music|whistle|cant[ae]\w*|canci[oó]n|m[uú]sica|chante\w*|chanson|musique)\b/i),
  cmd("gather", "Everybody", "M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c.4-3.4 2.5-5 5.500-5s5 1.600 5.500 5M16 11a2.500 2.500 0 1 0 0-5M16.500 14c2.600.1 4.200 1.700 4.500 4.500", /\b(everybody|everyone|party|gather|todos|fiesta|re[uú]ne\w*|tous|tout le monde|f[eê]te|rassemble)\b/i),
  cmd("follow", "Follow me", "M12 3l6 7h-4v5h-4v-5H6zM7 20h10", /\b(follow|s[ií]gueme|sigue|suis)\b/i),
  cmd("fireworks", "Fireworks", "M12 12V8M12 12l3-3M12 12h4M12 12l3 3M12 12v4M12 12l-3 3M12 12H8M12 12L9 9M12 3v1.500M19 5l-1 1M21 12h-1.500M19 19l-1-1M12 21v-1.500M5 19l1-1M3 12h1.500M5 5l1 1", /\b(fireworks?|boom|fuegos|artificiales|feux?|artifice)\b/i),
  cmd("nap", "Nap", "M6 7h6l-6 7h6M14 12h4.500L14 17.500h4.500", /\b(nap|sleep|bed|rest|duerme|dormir|siesta|dors|dodo|sieste)\b/i),
  cmd("come", "Come here", "M12 21s7-5.500 7-11a7 7 0 0 0-14 0c0 5.500 7 11 7 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z", /\b(come|here|ven|aqu[ií]|viens|ici)\b/i),
];
/** Things he understands that don't need a button. */
const MORE: [string, RegExp][] = [
  ["stay", /\b(stay|stop|wait|sit|quieto|para|espera|si[eé]ntate|reste|arr[eê]te|attends|assis)\b/i],
  ["boop", /\b(boop|poke|nose|tickle|cosquillas|nariz|chatouille|nez)\b/i],
  ["praise", /\b(good|great|love|cute|best|proud|thank\w*|bien|bueno|lindo|te quiero|gracias|bon|bravo|aime|mignon|merci)\b/i],
  ["sing", /\b(hello|hi|hey|howdy|hola|salut|bonjour|allo)\b/i],
];
/** What somebody typed, turned into something he can do. `names` are the critters and things around him, however this person calls them. */
export function understand(text: string, names: { id: string; kind: "meet" | "use"; name: string }[]): { do: "tell" | "meet" | "use"; id: string } {
  const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const said = plain(text);
  const whole = names.find((n) => said.includes(plain(n.name)));
  // "the fox" is enough when there's only one fox.
  const part = whole ?? names.find((n) => plain(n.name).split(/[\s'-]+/).some((w) => w.length > 2 && !["the", "une", "des", "los", "las", "del", "porch", "moon", "lune", "luna", "creek", "georgie"].includes(w) && new RegExp(`\\b${w.replace(/[^a-z0-9]/g, "")}s?\\b`).test(said)));
  if (part) return { do: part.kind, id: part.id };
  const hit = COMMANDS.find((c) => c.ask.test(text))?.id ?? MORE.find(([, r]) => r.test(text))?.[0];
  return { do: "tell", id: hit ?? "what" };
}
/** What the free things are called. The rest have their names in the shop. */
export const FREE_NAME: Record<string, string> = { lantern: "Lantern", chest: "Old chest", barrel: "Rain barrel", chair: "Porch chair", stump: "Stump", rocks: "Boulders", flowers: "Wildflowers", sapling: "Little pine", board: "Bulletin board" };
export const nameOf = (k: string) => FREE_NAME[k] ?? item(`prop:${k}`)?.name ?? "";
/** How close he's got to one of them, from the days they've played. */
export const closeness = (days: number) => (days >= BEST ? 3 : days >= FRIENDS ? 2 : days > 0 ? 1 : 0);
export const CLOSE = ["New here", "Met", "Friends", "Best friends"] as const;

/** Tyrone's translations. Georgie never says a word himself. `t:` is a thing, `c:` a critter, `x:` something he was told or thought of. */
export const MEANT: Record<string, string> = {
  "t:rocker": "He'd like it on record that he can rock himself, thanks.",
  "t:firepit": "He's telling the fire about his day. The fire's a good listener.",
  "t:pumpkin": "He asked the pumpkin why it's always smiling. He's waiting on an answer.",
  "t:snowman": "He says hello every time. One of these days it'll say it back.",
  "t:xmastree": "He knows it isn't Christmas. He'd like you not to tell the tree.",
  "t:cactus": "He's hugging it anyway. Here we go.",
  "t:mailbox": "He's checking if anybody wrote. He checks a lot.",
  "t:telescope": "He's looking for the spot he fell out of. He found it. He's waving.",
  "t:guitar": "One string, one bolt, one very proud robot.",
  "t:radio": "That's his song. They're all his song.",
  "t:hockey": "He shoots. He'd like you to do the crowd noise.",
  "t:canoe": "He's paddling. We're not in water. I haven't got the heart.",
  "t:flamingo": "He's copying it. He only has the one leg too, so it's going well.",
  "t:windchime": "He thinks somebody lives in there. He knocks before he listens.",
  "t:sunflowers": "He stopped to smell one. He hasn't got a nose. It counted.",
  "t:mushrooms": "He whispered at them and they glowed back. That's a conversation, partner.",
  "t:arcade": "He says he has the high score. The machine's unplugged.",
  "t:disco": "Clear the floor. He's got one wheel and no shame.",
  "t:coffee": "He can't drink it. He likes to stand near it like a grown-up.",
  "t:birdhouse": "He asked if there was room. There wasn't. He asked very politely.",
  "t:ufo": "He's asking them for a lift. He'd be back by supper.",
  "t:trophy": "He wants you to know he polishes it. With his face.",
  "t:globe": "He spun it to find home. It stopped on you.",
  "t:wagonwheel": "He thinks it's a very old relative.",
  "t:lantern": "He's making sure the light's still on for whoever's late.",
  "t:chest": "He's hiding in it. You didn't see a thing.",
  "t:barrel": "There's nobody in the barrel. The barrel's giggling.",
  "t:chair": "He's keeping it warm for you.",
  "t:board": "He says that one's his favourite. He's pointing at all of them.",
  "t:stump": "He's king of the stump. All bow.",
  "t:rocks": "Highest point for miles. He'd like it named after him.",
  "t:flowers": "He picked you out the best one. It's still in the ground.",
  "t:sapling": "He's measuring himself against it. It's winning. He's fine.",
  "t:trampoline": "He's been told not to flip on that. Watch.",
  "t:slide": "He says it's too high. He's going up anyway.",
  "t:swing": "Higher, he says. He always says higher.",
  "t:pond": "He wants to know if it's deep. He's about to know.",
  "t:hammock": "He's not tired. He's resting his bolts.",
  "t:tent": "Secret meeting in the tent. You need a password. It's a squeak.",
  "t:moonlamp": "It reminds him of up there. He leans on it when it's quiet.",
  "t:rocket": "He built it himself. I checked the bolts. I'd stand back.",
  "c:porch-cat": "He said hello. The cat's thinking it over.",
  "c:snowshoe-hare": "He's challenged the hare to a race. He does this every day.",
  "c:static-raven": "The raven's got one of his bolts. He wants it back. Politely.",
  "c:creek-minnow": "He's never seen one swim in the air. Neither have I.",
  "c:whiskey-jack": "He's got a bird on his head. He's not allowed to move. He's thrilled.",
  "c:porcupine": "He went in for the hug. I did tell him.",
  "c:field-mouse": "He's making himself small, so the mouse gets to be the big one.",
  "c:ladybug": "She's landed on him. He's holding his breath. He doesn't breathe.",
  "c:bumblebee": "The bee thinks he's a flower. He's never been so flattered.",
  "c:alley-fox": "Tag, and the fox isn't playing fair.",
  "c:creek-otter": "The otter's teaching him to roll over. He's one wheel and a box, but he's trying.",
  "c:pine-marten": "He blinked and lost it. He'll be looking for a while.",
  "c:aurora-moth": "It lit him up green. He thinks he's the northern lights now.",
  "c:river-otter": "He paid the ferry in squeaks. The captain's counting.",
  "c:great-horned-owl": "Staring contest. The owl hasn't lost since 1987.",
  "c:lynx-kit": "He's being hunted. He thinks it's a game. It is, mostly.",
  "c:lantern-bug": "They're blinking at each other. I believe that's gossip.",
  "c:porch-spider": "He's scared. He's gone over there anyway. That's my boy.",
  "c:creek-dragonfly": "It flew backwards. He tried it too. We'll buff that out.",
  "c:ridge-goat": "He asked the goat if it wanted to dance. That's a no.",
  "c:black-wolf": "He's shaking a little. He's holding his ground. The wolf's impressed.",
  "c:bull-moose": "He asked for a ride. The moose sighed. That's a yes.",
  "c:wolverine": "Nobody pets the wolverine. He's about to pet the wolverine.",
  "c:northern-lights-fox": "Run, partner. Watch the sky when they go.",
  "c:snowy-owl": "He turned his head to match. He doesn't turn that far. He's stuck. He's fine.",
  "c:stag-beetle": "They're pushing the same log. Nobody's told them it's a different log.",
  "c:bone-hare": "It's cold beside that one. He went and stood closer.",
  "c:tiger-beetle": "Green streak, two o'clock. No, behind you. He's never going to catch it, and he's never going to stop.",
  "c:antenna-wisp": "It hums the same note he does. He's gone very quiet.",
  "c:moon-jelly": "He's floating too. In his head, anyway.",
  "c:little-moon": "It's a piece of home, partner. Give him a minute.",
  "x:hello": "He heard you coming. He's been practising that wave.",
  "x:visitor": "He says any friend of his person is a friend of his.",
  "x:come": "On his way. He was coming anyway, he says.",
  "x:dance": "He's been waiting for you to ask.",
  "x:flip": "He wants you to watch. Are you watching?",
  "x:flop": "He meant to do that. We're all going to say he meant to do that.",
  "x:nap": "Five minutes, he says. He can't tell time.",
  "x:woke": "He wasn't asleep. He'd like that made clear.",
  "x:sing": "He wrote that one. It's about you, or possibly a sandwich.",
  "x:fetch": "He's got it. He's got it. Nobody else go for it.",
  "x:keep": "He's decided it's his ball now. Give him a second.",
  "x:back": "He brought it back. He'd like it thrown again. Forever.",
  "x:hide": "Count to ten, partner. Out loud. He'll know.",
  "x:hidebad": "There's nowhere to hide, so he's shut his eyes. If he can't see you, you can't see him.",
  "x:found": "He says you peeked. You didn't. He just can't believe you're that good.",
  "x:gather": "He's called everybody in. Even the ones who don't like meetings.",
  "x:fireworks": "That's what the sky looked like the night he landed.",
  "x:home": "Back to his spot. He's got a spot.",
  "x:what1": "He has no idea what that means. He's going to do something anyway.",
  "x:what2": "He's nodding. He didn't understand a word of it.",
  "x:what3": "Say it slower, partner. Or just say fetch.",
  "x:boop1": "Boop received. He'd like another.",
  "x:boop2": "Right on the button. He keeps it polished for that.",
  "x:boop3": "That's his favourite thing. It was his first thing.",
  "x:boop4": "He's telling the others you did that. They're jealous.",
  "x:praise": "He heard that. He's going to be impossible all day.",
  "x:follow": "He's right behind you. Tap where you'd like to go.",
  "x:stay": "He's staying. You can see what it's costing him.",
  "x:lens": "He's found the glass. He wants to know how you fit in there.",
  "x:sky": "He's counting stars. He always loses his place at four.",
  "x:dust": "He found a bit of dust. He's saving it for later.",
  "x:wheel": "He's checking his wheel's still there. Still there.",
};
const TOGETHER = ["Those two have a handshake now. Nobody showed me.", "Look at that. You'd think they grew up together.", "He saved that one a spot. He does it every day.", "Best friends, partner. He'd fight a snowman over it."];
/** The line for a key, or nothing. Best friends have their own. */
export const meant = (key: string) => MEANT[key] ?? (key.startsWith("d:") ? (Math.random() < 0.5 ? TOGETHER[Math.floor(Math.random() * TOGETHER.length)] : MEANT[`c:${key.slice(2)}`]) : undefined) ?? "";
/** For the tests: nobody and nothing goes without a line. */
export const SPOKEN = CRITTERS.map((c) => `c:${c.id}`);
