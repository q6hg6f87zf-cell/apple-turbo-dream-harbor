/**
 * Everything a member can wear, hang on their card, or keep, and what it takes to get it.
 * The browser and the server share this file, so the shop window and the till always agree.
 */
export type Rarity = "common" | "uncommon" | "rare" | "legendary";
type Critter = { id: string; name: string; rarity: Rarity; /** Moon Dust you get when you already have one. */ dust: number; weight: number; way: Way; hint: string; miss: string; line: string };
export type Way = "quiet" | "bait" | "wait";
export const WAYS: { id: Way; name: string }[] = [{ id: "quiet", name: "Move quietly" }, { id: "bait", name: "Offer something" }, { id: "wait", name: "Hold still" }];
const c = (id: string, name: string, rarity: Rarity, dust: number, weight: number, way: Way, hint: string, miss: string, line: string): Critter => ({ id, name, rarity, dust, weight, way, hint, miss, line });
/** Tyrone's own critters, words and odds, from tyrone-bot src/utils/moonFunData.js, plus the ones that turned up here: the mouse, the snowy owl, the jelly and all the bugs. */
export const CRITTERS: Critter[] = [
  c("porch-cat", "Porch Cat", "common", 3, 24, "bait", "It keeps looking at your hands, then the pantry door.", "The cat judges your technique and leaves without breaking eye contact.", "It has ignored three perfectly good chairs and chosen the warm router."),
  c("snowshoe-hare", "Snowshoe Hare", "common", 3, 20, "wait", "Fresh tracks stop at the brush. Anything sudden will send it over the ridge.", "White tail. Two bounds. Gone.", "Fast, suspicious, and already regretting the group chat."),
  c("static-raven", "Static Raven", "common", 4, 18, "bait", "It is staring at the metal in your pocket instead of at you.", "The raven takes one look at your plan and files a complaint with the sky.", "It stole something shiny from the antenna and refuses to discuss it."),
  c("creek-minnow", "Creek Minnow", "common", 2, 18, "quiet", "Silver flicker under the surface. Stillness is the whole trick.", "The flash is gone before the hand moves.", "A brief silver argument with the current."),
  c("whiskey-jack", "Whiskey-Jack", "common", 3, 16, "bait", "It already has the crust from someone's sandwich.", "The jay takes the offering and vanishes into the spruce.", "Gray, bold, and already negotiating for better terms."),
  c("porcupine", "Porcupine", "common", 4, 14, "wait", "Every quill is a boundary. Rushing is how you learn.", "It turns and the lesson ends there.", "Slow, certain, and not interested in your schedule."),
  c("field-mouse", "Field Mouse", "common", 3, 16, "bait", "One whisker past the edge of the stove. It's heard about your biscuit.", "A scuffle, a squeak, and the biscuit's gone too.", "It fits in a teacup and has already picked which one."),
  c("ladybug", "Ladybug", "common", 3, 17, "wait", "It's walking up your sleeve like it has an appointment.", "Two red doors open and it's gone. No forwarding address.", "Seven spots, no plans, and already on your thumb."),
  c("bumblebee", "Bumblebee", "common", 3, 15, "bait", "It's far too round to fly. Don't say that where it can hear you.", "It bumps the window twice, thanks nobody and leaves.", "Wide load, partner. It's covered in pollen and very pleased about it."),
  c("alley-fox", "Alley Fox", "uncommon", 7, 12, "quiet", "It knows you're here. The question is whether you can stop sounding like furniture falling down stairs.", "The fox is a red blur between the sheds.", "Walked in like it owns the lease. Honestly, convincing."),
  c("creek-otter", "Creek Otter", "uncommon", 7, 10, "wait", "Ripples. Bubbles. Then nothing. Patience is probably the whole game.", "A splash answers for it. Rude.", "Wet footprints. Zero apology. Excellent morale."),
  c("pine-marten", "Pine Marten", "uncommon", 7, 9, "quiet", "It uses the fence line like a hallway.", "The marten is already three posts ahead.", "Low, fast, and treating the yard as infrastructure."),
  c("aurora-moth", "Aurora Moth", "uncommon", 8, 8, "quiet", "The wings pulse when the room goes still.", "The glow folds into the dark and Tyrone mutters something unprintable.", "Green shimmer on the wings. Tyrone is pretending the sensors are not impressed."),
  c("river-otter", "River Otter", "uncommon", 8, 8, "bait", "Bolder than the creek one. It will come closer if you stay still and look generous.", "Splash. Laughter. Gone.", "It stands up, decides the offer is acceptable, and still leaves."),
  c("great-horned-owl", "Great Horned Owl", "uncommon", 9, 7, "wait", "The branch didn't move. The eyes did.", "Wings open once. Then only the branch.", "It has been watching longer than the porch light has been on."),
  c("lynx-kit", "Lynx Kit", "uncommon", 8, 6, "quiet", "Too curious for its own good, not curious enough to trust you.", "It freezes, then melts into the brush.", "Spots, big feet, and a stare that has not decided yet."),
  c("lantern-bug", "Lantern Bug", "uncommon", 8, 7, "wait", "A small light goes on, thinks about it, and goes off again.", "It blinks twice, which is bug for no thank you.", "Runs on nothing anybody can find. Tyrone has asked to see the wiring."),
  c("porch-spider", "Porch Spider", "uncommon", 8, 7, "quiet", "Eight eyes, and every one of them is on you. It's shyer than you are.", "It goes up its thread like somebody called the elevator.", "It waved. All eight of them. I'll be damned."),
  c("creek-dragonfly", "Creek Dragonfly", "uncommon", 8, 7, "wait", "It's hanging over the water like somebody pinned it there.", "It's behind you. No, now it's gone.", "Flies backwards just to show it can."),
  c("ridge-goat", "Ridge Goat", "rare", 14, 4, "wait", "It already has the high ground and knows it. Chasing would be embarrassing for everyone.", "The goat moves six feet higher and somehow makes it look condescending.", "Standing somewhere unreasonable purely to prove it can."),
  c("black-wolf", "Black Wolf", "rare", 16, 3, "quiet", "One set of tracks. No wasted movement. If you rush this, you will only see the tail end.", "A branch shifts in the treeline. Whatever chance you had just left with it.", "One look from the treeline. Then nothing but tracks."),
  c("bull-moose", "Bull Moose", "rare", 18, 3, "wait", "It has decided the trail belongs to it today.", "The ground shakes once. That is the whole conversation.", "Antlers, silence, and absolute right of way."),
  c("wolverine", "Wolverine", "rare", 16, 2, "quiet", "Low, certain, and uninterested in negotiation.", "It does not run. It simply is no longer there.", "It looks at you the way weather looks at a fence."),
  c("northern-lights-fox", "Northern Lights Fox", "rare", 20, 2, "quiet", "The coat catches colors that shouldn't be there.", "The shimmer folds and the fox is just a fox that left.", "Aurora in the fur. Tyrone's sensors are having a quiet argument."),
  c("snowy-owl", "Snowy Owl", "rare", 17, 2, "quiet", "That isn't a fence post. Fence posts don't turn their heads all the way round.", "The snow gets up and leaves without a sound.", "White as the field behind it, and twice as patient."),
  c("bone-hare", "Bone Hare", "rare", 15, 2, "wait", "The tracks stop. The shape does not. It is already watching.", "The white outline thins and is gone.", "Not a living hare. Tyrone's sensors refuse to classify it and the yard stays colder for a minute."),
  c("stag-beetle", "Stag Beetle", "rare", 15, 2, "bait", "It would like the log, the tree and an apology.", "It shuts the door behind it. There wasn't a door.", "All that armour, and it holds an acorn like it's made of glass."),
  c("tiger-beetle", "Tiger Beetle", "legendary", 28, 1, "quiet", "That green spark crossed the whole yard while you were blinking.", "You had it. You had the place where it used to be, anyway.", "Fastest thing on six legs. It runs so hard the world goes dark, so it stops, looks, and runs again."),
  c("antenna-wisp", "Antenna Wisp", "legendary", 28, 1, "wait", "Not an animal. Tyrone's sensors file it under unresolved.", "The glow thins to a thread and snaps.", "It hovers near the mast and does not acknowledge the house."),
  c("moon-jelly", "Moon Jelly", "legendary", 30, 1, "quiet", "It isn't swimming, because there's no water. Nobody's told it.", "The glow drifts up, and up, and then it's just a star.", "There's no sea on the moon. It came anyway."),
  c("little-moon", "Little Moon", "legendary", 30, 1, "wait", "Tyrone's sensors disagree with each other. Doing less may be smarter than doing more.", "The little light folds in on itself and simply isn't there anymore.", "That is not an animal. Tyrone checked twice. Catch it anyway."),
];
export const critter = (id: string) => CRITTERS.find((x) => x.id === id);
export const RARITIES: Rarity[] = ["common", "uncommon", "rare", "legendary"];
const ALL = CRITTERS.reduce((n, x) => n + x.weight, 0);
/** The real chance of each kind from an egg, in percent. Shown to everyone. */
export const ODDS = Object.fromEntries(RARITIES.map((r) => [r, Math.round((CRITTERS.filter((x) => x.rarity === r).reduce((n, x) => n + x.weight, 0) / ALL) * 1000) / 10])) as Record<Rarity, number>;

// ---- what it takes ----
/** One of these per item. `points` is lifetime Moon Points; `run` and `trail` are best scores in the arcade. */
export type Need = { free?: true; dust?: number; points?: number; critters?: number; critter?: string; streak?: number; lives?: number; run?: number; trail?: number; /** Moons in Moon Hop. */ hop?: number; /** Star Maps solved. */ maps?: number };
export type Stats = { points: number; lives: number; streak: number; critters: string[]; run: number; trail: number; hop: number; maps: number; got: string[]; owner: boolean; /** Places he's been often enough to wear their patch. */ patches?: string[] };
export type Item = { id: string; slot: Slot; name: string; need: Need };
export const MINI_SLOTS = ["finish", "eyes", "top", "hat", "back", "wheel", "aura"] as const;
export const CARD_SLOTS = ["frame", "scene", "foil", "title"] as const;
export type MiniSlot = (typeof MINI_SLOTS)[number];
/** What a playground is made of. Things that stand in it are `prop`, and there can be plenty of those. */
export const PORCH_SLOTS = ["place", "border", "air"] as const;
/** How your page looks to whoever's visiting, and your name and picture all over the site. */
export const PAGE_SLOTS = ["panel", "fx", "plate", "perch"] as const;
export type PageSlot = (typeof PAGE_SLOTS)[number];
export type CardSlot = (typeof CARD_SLOTS)[number];
export type PorchSlot = (typeof PORCH_SLOTS)[number];
export type Slot = MiniSlot | CardSlot | PorchSlot | PageSlot | "prop" | "pack" | "base" | "edge" | "hold" | "lights" | "paper" | "ink";
export const SLOT_NAME: Record<Slot, string> = { finish: "Paint", eyes: "Eyes", top: "Antenna", hat: "Hat", back: "On his back", wheel: "Wheel", aura: "Aura", frame: "Frame", scene: "Scene", foil: "Foil", title: "Title", place: "Place", border: "Border", air: "Weather", prop: "Things", pack: "Pack", panel: "Page", fx: "In the air", plate: "Name", perch: "Picture", base: "Board", edge: "Board frame", hold: "Pins", lights: "Lights", paper: "Paper", ink: "Pens and paint" };
const free: Need = { free: true };
const row = (slot: Slot, list: [string, string, Need][]): Item[] => list.map(([id, name, need]) => ({ id: `${slot}:${id}`, slot, name, need }));
/** The first of each slot is what everybody starts with. */
export const GOODS: Item[] = [
  ...row("finish", [["candy", "Candy", free], ["matte", "Matte", free], ["pearl", "Pearl", { dust: 60 }], ["stripes", "Racing stripes", { dust: 60 }], ["camo", "Bush camo", { dust: 80 }], ["steel", "Brushed steel", { points: 500 }], ["carbon", "Carbon", { run: 300 }], ["ice", "Glacier", { critters: 8 }], ["stars", "Night sky", { points: 2000 }], ["obsidian", "Obsidian", { critters: 15 }], ["aurora", "Living aurora", { points: 5000 }], ["gold", "Solid gold", { points: 10000 }], ["lava", "Molten", { points: 20000 }], ["denim", "Denim", { dust: 70 }], ["plaid", "Lumberjack plaid", { dust: 90 }], ["galaxy", "Galaxy", { dust: 220 }], ["bark", "Birch bark", { critters: 10 }]]),
  ...row("eyes", [["dots", "Bright", free], ["happy", "Happy", free], ["sleepy", "Sleepy", free], ["wink", "Wink", { dust: 30 }], ["hearts", "Hearts", { dust: 40 }], ["stars", "Starstruck", { dust: 60 }], ["pulse", "Heartbeat", { lives: 10 }], ["glitch", "Glitch", { trail: 10 }], ["moons", "Moons", { points: 1000 }], ["shades", "Shades", { dust: 80 }], ["cat", "Cat eyes", { critter: "porch-cat" }], ["wide", "Wide awake", { hop: 15 }]]),
  ...row("top", [["ball", "Ball", free], ["star", "Star", { dust: 40 }], ["heart", "Heart", { dust: 40 }], ["lantern", "Lantern", { critters: 3 }], ["bolt", "Lightning", { run: 150 }], ["moon", "Crescent", { points: 1000 }], ["flame", "Flame", { points: 5000 }], ["note", "Music note", { dust: 40 }], ["snowflake", "Snowflake", { dust: 50 }], ["satellite", "Satellite dish", { hop: 25 }], ["planet", "Ringed planet", { maps: 5 }]]),
  ...row("hat", [["none", "Bare", free], ["party", "Party hat", { dust: 30 }], ["toque", "Toque", { dust: 50 }], ["cowboy", "Cowboy hat", { points: 100 }], ["phones", "Headphones", { lives: 5 }], ["propeller", "Propeller cap", { trail: 8 }], ["fox", "Fox ears", { critter: "alley-fox" }], ["tophat", "Top hat", { dust: 90 }], ["wizard", "Wizard hat", { dust: 120 }], ["antlers", "Moose antlers", { critter: "bull-moose" }], ["halo", "Halo", { dust: 200 }], ["crown", "Crown", { points: 20000 }], ["beanie", "Trucker cap", { dust: 40 }], ["flowers", "Flower crown", { dust: 70 }], ["pirate", "Pirate hat", { dust: 110 }], ["chef", "Chef hat", { dust: 60 }], ["miner", "Miner helmet", { hop: 20 }], ["frog", "Frog hood", { dust: 130 }], ["santa", "Santa hat", { dust: 60 }], ["astro", "Space helmet", { maps: 10 }]]),
  ...row("back", [["none", "Nothing", free], ["cape", "Cape", { dust: 100 }], ["balloon", "Moon balloon", { streak: 7 }], ["moth", "Moth wings", { critter: "aurora-moth" }], ["guitar", "Guitar", { lives: 20 }], ["jets", "Jetpack", { run: 500 }], ["wings", "Golden wings", { points: 10000 }], ["backpack", "Trail pack", { dust: 80 }], ["surf", "Surfboard", { dust: 110 }], ["sword", "Wooden sword", { dust: 90 }], ["flag", "Squad flag", { lives: 3 }], ["butterfly", "Butterfly wings", { dust: 180 }]]),
  ...row("wheel", [["rubber", "Rubber", free], ["whitewall", "Whitewall", { dust: 40 }], ["neon", "Neon", { dust: 90 }], ["gold", "Gold rim", { points: 2000 }], ["moon", "Moon wheel", { points: 5000 }], ["wood", "Wagon wheel", { dust: 70 }], ["candy", "Peppermint", { dust: 60 }], ["snowtire", "Snow tire", { dust: 50 }]]),
  ...row("aura", [["none", "None", free], ["dust", "Moon dust", { dust: 50 }], ["snow", "Snowfall", { dust: 60 }], ["bubbles", "Creek bubbles", { critters: 5 }], ["fireflies", "Fireflies", { streak: 14 }], ["embers", "Embers", { points: 1000 }], ["orbit", "Little moons", { critter: "little-moon" }], ["aurora", "Northern lights", { points: 10000 }], ["hearts", "Hearts", { dust: 90 }], ["leaves", "Falling leaves", { dust: 70 }], ["storm", "Static", { hop: 40 }]]),
  ...row("frame", [["silver", "Silver", free], ["copper", "Copper", { dust: 40 }], ["brass", "Brass", { points: 100 }], ["rose", "Rose gold", { dust: 80 }], ["frost", "Frost", { dust: 80 }], ["emerald", "Emerald", { critters: 6 }], ["neon", "Neon", { trail: 12 }], ["gold", "Gold", { points: 2000 }], ["obsidian", "Obsidian", { points: 10000 }], ["prism", "Prism", { points: 50000 }]]),
  ...row("scene", [["moon", "My moon", free], ["peaks", "Mountains", { dust: 40 }], ["campfire", "Campfire", { dust: 60 }], ["aurora", "Aurora", { points: 500 }], ["creek", "The creek", { critter: "creek-otter" }], ["sunrise", "Sunrise", { lives: 10 }], ["storm", "Storm", { streak: 14 }], ["nebula", "Nebula", { points: 5000 }]]),
  ...row("foil", [["soft", "Soft", free], ["waves", "Waves", { dust: 50 }], ["stars", "Starfield", { dust: 90 }], ["cracked", "Cracked ice", { points: 1000 }], ["prism", "Full prism", { points: 20000 }]]),
  ...row("title", [["none", "No title", free], ["regular", "Trail Regular", { critters: 5 }], ["streak", "Hot Streak", { streak: 3 }], ["runner", "Moon Runner", { run: 400 }], ["ears", "Good Ears", { trail: 9 }], ["porch", "Porch Regular", { lives: 10 }], ["tracker", "Night Tracker", { critter: "black-wolf" }], ["halfmoon", "Half Moon", { points: 500 }], ["journal", "Full Field Journal", { critters: 31 }], ["legend", "Moon Legend", { points: 50000 }]]),
  // ---- what he carries on trips ----
  ...row("pack", [["satchel", "Canvas satchel", free], ["ranger", "Ranger pack", { dust: 120 }], ["basket", "Picnic basket", { dust: 100 }], ["booster", "Booster pack", { dust: 180 }], ["birdhouse", "Birdhouse", { critters: 12 }], ["lamp", "Lamplighter's rig", { critters: 6 }], ["chest", "Treasure chest", { dust: 220 }], ["radio", "Radio pack", { lives: 8 }], ["crater", "Crater pack", { points: 2500 }]]),
  // ---- somebody's page ----
  ...row("panel", [["night", "Night sky", free], ["glass", "Tinted glass", { dust: 60 }], ["cedar", "Cedar planks", { dust: 100 }], ["birch", "Birch bark", { dust: 120 }], ["plaid", "Lumberjack plaid", { dust: 100 }], ["ice", "River ice", { dust: 130 }], ["brass", "Brass and rivets", { dust: 160 }], ["quilt", "Grandma's quilt", { lives: 12 }], ["wires", "Tyrone's insides", { maps: 5 }], ["deep", "Deep space", { points: 3000 }], ["opal", "Moon opal", { points: 15000 }]]),
  ...row("fx", [["none", "Nothing", free], ["snow", "Snowfall", { dust: 70 }], ["fireflies", "Fireflies", { dust: 100 }], ["leaves", "Maple leaves", { dust: 90 }], ["embers", "Embers", { dust: 90 }], ["rain", "Rain", { dust: 80 }], ["meteors", "Shooting stars", { dust: 150 }], ["moths", "Moths to a light", { critter: "aurora-moth" }], ["jellies", "Moon jellies", { critter: "moon-jelly" }], ["aurora", "Northern lights", { points: 2000 }]]),
  ...row("plate", [["none", "Plain", free], ["ember", "Embers", { dust: 80 }], ["river", "River", { dust: 80 }], ["pines", "Pines at dusk", { dust: 90 }], ["plaid", "Plaid", { dust: 70 }], ["birch", "Birch", { dust: 90 }], ["stars", "Starfield", { dust: 120 }], ["aurora", "Northern lights", { streak: 10 }], ["gold", "Gold leaf", { points: 1500 }], ["opal", "Moon opal", { points: 8000 }]]),
  ...row("perch", [["none", "Nobody", free], ["antlers", "Antlers", { dust: 110 }], ["toque", "Toque", { dust: 80 }], ["dish", "Satellite dish", { dust: 90 }], ["moons", "Little moons", { points: 1000 }], ["flies", "Fireflies", { streak: 7 }]]),
  // ---- the playground ----
  ...row("place", [["peaks", "The mountains", free], ["pines", "Deep woods", free], ["lake", "Northern lake", { dust: 80 }], ["village", "Snowed-in village", { dust: 120 }], ["desert", "Red desert", { dust: 90 }], ["beach", "Palm beach", { dust: 100 }], ["farm", "The farm", { dust: 90 }], ["city", "City rooftops", { dust: 140 }], ["harbour", "Lighthouse point", { dust: 130 }], ["falls", "Canyon falls", { critters: 7 }], ["moon", "On the moon", { points: 500 }], ["station", "Space station", { maps: 7 }]]),
  ...row("border", [["brass", "Brass", free], ["wood", "Old barn wood", free], ["rope", "Rope", { dust: 40 }], ["iron", "Black iron", { dust: 50 }], ["bulbs", "String lights", { dust: 90 }], ["ice", "Icicles", { dust: 90 }], ["vines", "Vines", { dust: 80 }], ["neon", "Neon tube", { dust: 120 }], ["candy", "Candy cane", { dust: 60 }], ["stars", "Starry gold", { maps: 3 }], ["silver", "Moon silver", { points: 1000 }], ["prism", "Prism", { points: 20000 }]]),
  ...row("air", [["clear", "Clear", free], ["overcast", "Cloudy", free], ["snow", "Snow", { dust: 60 }], ["rain", "Rain", { dust: 50 }], ["fireflies", "Fireflies", { dust: 80 }], ["leaves", "Falling leaves", { dust: 60 }], ["meteors", "Shooting stars", { dust: 120 }], ["petals", "Petals", { dust: 80 }], ["mist", "Mist", { dust: 70 }], ["embers", "Embers", { streak: 5 }], ["confetti", "Confetti", { lives: 8 }]]),
  ...row("prop", [["rocker", "Rocking chair", { dust: 50 }], ["firepit", "Fire pit", { dust: 70 }], ["pumpkin", "Jack-o'-lantern", { dust: 40 }], ["snowman", "Snowman", { dust: 40 }], ["xmastree", "Christmas tree", { dust: 80 }], ["cactus", "Cactus", { dust: 35 }], ["mailbox", "Mailbox", { dust: 45 }], ["telescope", "Telescope", { dust: 110 }], ["guitar", "Guitar", { dust: 60 }], ["radio", "Old radio", { dust: 60 }], ["hockey", "Hockey net", { dust: 90 }], ["canoe", "Canoe", { dust: 120 }], ["flamingo", "Lawn flamingo", { dust: 30 }], ["windchime", "Wind chime", { dust: 40 }], ["sunflowers", "Sunflowers", { dust: 35 }], ["mushrooms", "Glowing mushrooms", { dust: 55 }], ["arcade", "Arcade cabinet", { dust: 160 }], ["disco", "Disco ball", { dust: 100 }], ["coffee", "Coffee pot", { dust: 30 }], ["birdhouse", "Birdhouse", { dust: 45 }], ["ufo", "Tiny UFO", { dust: 200 }], ["trophy", "Moon trophy", { hop: 30 }], ["globe", "Star globe", { maps: 1 }], ["wagonwheel", "Wagon wheel", { dust: 40 }], ["trampoline", "Trampoline", { dust: 150 }], ["slide", "Slide", { dust: 140 }], ["swing", "Swing", { dust: 130 }], ["pond", "Lily pond", { dust: 160 }], ["hammock", "Hammock", { dust: 110 }], ["tent", "Striped tent", { dust: 120 }], ["moonlamp", "Moon lamp", { critter: "little-moon" }], ["rocket", "Georgie's rocket", { points: 3000 }]]),
  // ---- the bulletin board in their playground ----
  ...row("base", [["cork", "Cork", free], ["linen", "Linen and ribbon", free], ["chalk", "Chalkboard", { dust: 80 }], ["white", "Whiteboard", { dust: 60 }], ["barn", "Barn boards", { dust: 90 }], ["brick", "Old brick wall", { dust: 110 }], ["fridge", "Refrigerator door", { dust: 130 }], ["bark", "Birch bark", { critters: 6 }], ["quilt", "Patchwork quilt", { lives: 10 }], ["map", "Explorer's chart", { maps: 3 }], ["rock", "Moon rock", { points: 1500 }], ["sky", "Window on the stars", { dust: 200 }]]),
  ...row("edge", [["pine", "Plain pine", free], ["painted", "Chipped white paint", { dust: 40 }], ["birch", "Birch poles", { dust: 60 }], ["rope", "Ship's rope", { dust: 50 }], ["brass", "Brass and rivets", { dust: 90 }], ["vines", "Growing vines", { critters: 5 }], ["neon", "Neon tube", { dust: 150 }], ["gilt", "Gold, and far too much of it", { dust: 180 }]]),
  ...row("hold", [["tacks", "Push pins", free], ["tape", "Tape", free], ["nails", "Brass nails", { dust: 25 }], ["pegs", "Clothes pegs", { dust: 30 }], ["stars", "Star pins", { dust: 40 }], ["moons", "Moon magnets", { dust: 50 }], ["wax", "Wax seals", { dust: 60 }], ["paws", "Paw magnets", { critters: 4 }]]),
  ...row("lights", [["none", "No lights", free], ["bunting", "Bunting", { dust: 40 }], ["bulbs", "Coloured bulbs", { dust: 70 }], ["stars", "Paper stars", { dust: 80 }], ["fairy", "Fairy lights", { dust: 90 }], ["jars", "Fireflies in jars", { dust: 110 }], ["lanterns", "Paper lanterns", { dust: 120 }]]),
  ...row("paper", [["sticky", "Sticky note", free], ["lined", "Lined page", free], ["torn", "Torn page", free], ["none", "Straight onto the board", free], ["kraft", "Brown paper", { dust: 25 }], ["graph", "Graph paper", { dust: 25 }], ["ticket", "Ticket", { dust: 35 }], ["scroll", "Old scroll", { dust: 50 }], ["leaf", "Maple leaf", { dust: 60 }], ["moon", "Moon paper", { dust: 80 }]]),
  ...row("ink", [["pencil", "Pencil", free], ["marker", "Markers", { dust: 40 }], ["chalk", "Chalk", { dust: 40 }], ["crayon", "Crayons", { dust: 30 }], ["paint", "Paint and a brush", { dust: 70 }], ["glitter", "Glitter glue", { dust: 90 }], ["gold", "Gold leaf", { dust: 120 }], ["neon", "Neon", { dust: 150 }]]),
];
export const item = (id: string) => GOODS.find((g) => g.id === id);
export const inSlot = (slot: Slot) => GOODS.filter((g) => g.slot === slot);

export function owns(id: string, s: Stats): boolean {
  // Any critter you've found can sit on your picture.
  if (id.startsWith("perch:c-")) return Boolean(critter(id.slice(8))) && (s.owner || s.critters.includes(id.slice(8)));
  const g = item(id);
  if (!g) return false;
  if (s.owner || g.need.free || s.got.includes(id)) return true;
  const n = g.need;
  return n.dust === undefined && (n.points ?? 0) <= s.points && (n.lives ?? 0) <= s.lives && (n.streak ?? 0) <= s.streak && (n.critters ?? 0) <= s.critters.length && (!n.critter || s.critters.includes(n.critter)) && (n.run ?? 0) <= s.run && (n.hop ?? 0) <= s.hop && (n.maps ?? 0) <= s.maps && (n.trail ?? 0) <= s.trail;
}
/** How far along they are, 0 to 1, and what to do, in words. */
export function toGet(g: Item, s: Stats): { how: string; done: number } {
  const n = g.need;
  const of = (have: number, want: number, how: string) => ({ how, done: Math.min(1, have / want) });
  if (n.free) return { how: "Yours", done: 1 };
  if (n.dust !== undefined) return { how: `${n.dust} Moon Dust`, done: 0 };
  if (n.points) return of(s.points, n.points, `Reach ${n.points.toLocaleString("en-CA")} Moon Points`);
  if (n.lives) return of(s.lives, n.lives, `Come to ${n.lives} LIVEs`);
  if (n.streak) return of(s.streak, n.streak, `Drop by ${n.streak} days in a row`);
  if (n.critters) return of(s.critters.length, n.critters, n.critters >= CRITTERS.length ? "Find every critter" : `Find ${n.critters} different critters`);
  if (n.critter) return { how: `Find the ${critter(n.critter)?.name}`, done: 0 };
  if (n.run) return of(s.run, n.run, `Ride ${n.run} m in Moon Run`);
  if (n.hop) return of(s.hop, n.hop, `Reach ${n.hop} moons in Moon Hop`);
  if (n.maps) return of(s.maps, n.maps, n.maps === 1 ? "Solve a Star Map" : `Solve ${n.maps} Star Maps`);
  return of(s.trail, n.trail ?? 1, `Follow ${n.trail} stars in Star Trail`);
}
