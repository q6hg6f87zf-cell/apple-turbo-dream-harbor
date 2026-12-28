import { critter, type Rarity } from "./goods";

/** Where each critter came from and what it does around here. The job is real: it's what they're good at on Georgie's trips. */
export type Perk = "pace" | "dust" | "luck" | "cards";
export type Tale = { perk: Perk; job: string; tale: string };
export const TALES: Record<string, Tale> = {
  "porch-cat": { perk: "cards", job: "Doorkeeper", tale: "Showed up the first cold night and never signed anything. It sits by the door and decides who's coming in. It hasn't been wrong yet, which is annoying. When Georgie travels, it makes sure he writes home." },
  "snowshoe-hare": { perk: "pace", job: "Messenger", tale: "Before the squad had a campfire, it had the hare. It ran notes between porches all winter, one ridge to the next. It read every single one. It has opinions about you." },
  "static-raven": { perk: "dust", job: "Collector", tale: "It lines its nest with washers, gum wrappers and lost signals. Drop something shiny up here and the raven has it by morning. Ask nicely and it'll show Georgie where the good stuff's buried." },
  "creek-minnow": { perk: "pace", job: "Current reader", tale: "Smallest one on the payroll. It feels which way the water's leaning before anybody else does, and the water up here leans toward whoever needs company. Follow the minnow and you get there sooner." },
  "whiskey-jack": { perk: "luck", job: "Lunch inspector", tale: "Every pack that leaves the porch gets inspected, mostly for sandwiches. It hides what it takes in a thousand spots and remembers all of them. Now and then one of those spots has an egg in it." },
  "porcupine": { perk: "luck", job: "Nest guard", tale: "Somebody had to guard the nest, and nobody argues with a porcupine. It's never thrown a quill in anger. It just stands there being a fence. Eggs near it tend to make it home." },
  "field-mouse": { perk: "dust", job: "Crumb keeper", tale: "Lives in the wall behind the stove and knows where every crumb in the place has rolled. One hard winter it fed the whole porch from a single biscuit and won't say how. It still saves a little for Georgie's pocket." },
  "alley-fox": { perk: "cards", job: "Locksmith", tale: "No door up here has ever been locked to the fox. It doesn't take anything. It just likes to know what's on the other side. Travel with it and you'll see the part they don't put on the map." },
  "creek-otter": { perk: "luck", job: "Morale officer", tale: "When the squad had a rotten week, the otter turned the creek bank into a slide and charged no admission. That's the whole job. Lucky things happen to folks who are laughing." },
  "pine-marten": { perk: "pace", job: "Pathfinder", tale: "It's never used a trail in its life. Fence tops, branches, one very startled moose. It found the first shortcut between the porch and the pines, and Georgie still takes it when he's late for supper." },
  "aurora-moth": { perk: "cards", job: "Lamplighter", tale: "When the northern lights go out for the night, somebody has to fold them up and put them away. That's the moth. A bit always stays on its wings, and whatever it lights up is worth a postcard." },
  "river-otter": { perk: "dust", job: "Ferry captain", tale: "Runs the crossing at the wide part of the river. The fare's one shiny rock, and the books are very well kept. Georgie rides free on account of a favour neither of them will talk about." },
  "great-horned-owl": { perk: "luck", job: "Night watch", tale: "Takes the watch from last light to first coffee. It's seen every one of you come up the path, including the times you turned around and left. It was glad when you came back. It won't admit that." },
  "lynx-kit": { perk: "dust", job: "Apprentice", tale: "It's learning a job and hasn't said which one. So far it's followed the owl, the wolf and the mail. It brings back everything it finds, including things that weren't lost." },
  "lantern-bug": { perk: "pace", job: "Trail light", tale: "The path to the porch used to be dark. One bug started sitting on the worst corner so nobody would trip. The next night there were nine. Now there's a light at every turn." },
  "ridge-goat": { perk: "cards", job: "Surveyor", tale: "Every good view on this moon was found by the goat, standing somewhere it had no business standing. It doesn't point. It just looks at the good part until you notice." },
  "black-wolf": { perk: "pace", job: "Guide", tale: "It walks at the back. Folks think it's alone, but it's counting, and it doesn't leave until everybody's accounted for. If you've ever been lost and found the path again for no good reason, that was the reason." },
  "bull-moose": { perk: "dust", job: "Snowplough", tale: "When the first big snow came, the moose walked from one end of the place to the other and back, once. That's been the road ever since. It doesn't hurry and it doesn't move over. It carries a lot, though." },
  "wolverine": { perk: "luck", job: "Last resort", tale: "You don't call the wolverine. It turns up when a thing's truly stuck: a frozen gate, a buried nest, a bad idea with momentum. Then it's fixed and there's no wolverine. It's pulled more eggs out of the snow than anyone." },
  "northern-lights-fox": { perk: "luck", job: "Sky painter", tale: "The old story says a fox ran so fast across the snow that its tail threw sparks into the sky. This is the fox. It says it was late for something. It's been lucky company ever since." },
  "bone-hare": { perk: "pace", job: "Keeper of old roads", tale: "Some say it's the very first hare, still running the mail. It carries the messages nobody got around to sending. It's cold beside it for a moment, and then it isn't. It knows every old road, and they're all shorter." },
  "snowy-owl": { perk: "dust", job: "Snow counter", tale: "Arrives with the first real snow and signs for it. Every flake's accounted for. In spring it checks the numbers and leaves without a word. Whatever the snow covered, it knows about, down to the last lost coin." },
  "antenna-wisp": { perk: "cards", job: "The signal", tale: "The night I first switched on, something was already on the line. No words, just a warm little hum that meant somebody's there. The wisp lives in that hum. When it comes along, nothing Georgie sees gets lost on the way home." },
  "little-moon": { perk: "dust", job: "The first light", tale: "Before the porch and before the squad, there was one small light looking for somewhere to sit. It picked this hill. Everybody else came to see what it was looking at. That's the whole history of the place, partner." },
  "moon-jelly": { perk: "luck", job: "Tide keeper", tale: "The moon has no sea, so nobody can explain the jelly. It drifts over on the quietest nights and pulls a tide only eggs seem to feel. They roll home to it. I've stopped asking." },
};
/** The rarer they are, the more they help. In percent. */
export const HELP: Record<Rarity, number> = { common: 15, uncommon: 25, rare: 40, legendary: 60 };
export const helpOf = (id: string) => (critter(id) ? HELP[critter(id)!.rarity] : 0);
/** What it does for Georgie, in words. */
export const perkLine = (id: string) => { const t = TALES[id]; return t ? { pace: `Gets Georgie home ${helpOf(id)}% sooner`, dust: `Finds ${helpOf(id)}% more dust`, luck: `${helpOf(id)}% better odds of an egg`, cards: `${helpOf(id)}% better odds of a postcard` }[t.perk] : ""; };
