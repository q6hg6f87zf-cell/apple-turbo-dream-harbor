import type { Move } from "../scene/world.js";

/**
 * Everything Tyrone says when he isn't thinking for himself. Dry, warm, cowboy.
 * Several lines per moment, and `pick` never gives the same one twice running.
 */
const last = new Map<string, number>();
export function pick(key: string, lines: readonly string[]) {
  let i = Math.floor(Math.random() * lines.length);
  if (lines.length > 1 && i === last.get(key)) i = (i + 1) % lines.length;
  last.set(key, i);
  return lines[i];
}

/** The trail outside the gate. */
export const TRAIL: Record<string, string[]> = {
  hello: ["Evenin', partner. Gate's just up the trail.", "Well, I'll be damned. Company.", "Howdy. Mind the ice, it bites."],
  lantern: ["There we go. Now I can see what I'm about to hit.", "Much obliged, partner.", "One less thing hiding out here."],
  dark: ["Bold choice, partner.", "Sure. Who needs to see."],
  owl: ["I'll be damned. Full rotation. Show-off.", "It has been watching longer than the porch light has been on.", "He asks who. Every night. I've told him."],
  fire: ["Somebody left the coffee on. Bless 'em.", "Careful, partner. I'm mostly oil.", "Now that's a fire."],
  log: ["That log and I have history.", "Low gravity it ain't. I still clear it.", "One wheel, partner. Every log is personal."],
  tree: ["Snow down the exhaust. Thank you for that.", "Tree one, Tyrone nothing.", "I felt that in my gauges."],
  radio: ["Now you're talking.", "I'll be damned, they're playing my song.", "One wheel, two left hands. Watch this."],
  moon: ["That's home, partner. Up there.", "Prettiest rock I ever drove on."],
  tyrone: ["Easy, partner. You'll ruin my reputation.", "That's my good side. They all are.", "Buy a robot a drink first.", "I am bolted to one wheel and you're poking me. Fine."],
  "alley-fox": ["Walked in like it owns the lease. Honestly, convincing.", "Fox. Count your sandwiches, partner."],
  "lynx-kit": ["Spots, big feet, and a stare that has not decided yet.", "Don't let the feet fool you, partner. That's a lot of cat on the way."],
  porcupine: ["Slow, certain, and not interested in your schedule.", "I'll be damned. A pincushion with opinions."],
  "bull-moose": ["Antlers, silence, and absolute right of way.", "Back up slow, partner. He's got the paperwork for this road."],
};

export const ERRORS: Record<string, string> = {
  email: "That email looks a little sideways, partner. Check it for me.",
  username: "Usernames are 3 to 20 letters, numbers or underscores. No spaces.",
  password: "Make it at least 8 characters, partner. Something a coyote couldn't guess.",
  "taken-email": "I already know somebody by that email. Try coming in instead.",
  "kept-username": "That name's kept for Brent. If that's you, put in your owner code.",
  "owner-code": "That's not the owner code, partner.",
  "taken-username": "Somebody's already riding under that name. Pick another.",
  "no match": "That doesn't match anything in my ledger, partner. Try again.",
  "slow down": "Whoa there. Too many tries. Give it a few minutes.",
  code: "That's not the code I sent, partner. Or it's gone cold. Check it, or ask for a fresh one.",
  "not sent": "I couldn't get a letter out to that address, partner. Check it, or try again in a minute.",
  "no mail": "The post isn't running here yet, partner. Use your spare key.",
  "no discord": "Discord didn't go through, partner. Try it again.",
  unavailable: "The gate's stuck, partner. Give it a minute and try again.",
};

/** When a form answer won't do. */
export const NOPE: Record<string, string> = {
  map: "Yes or no will do, partner. Light or no light?",
  callName: "I need something to holler, partner.",
  birth: "I need the month and the day, partner. I'd hate to miss it.",
  tiktok: "That doesn't look like a TikTok handle. Letters, numbers, dots and underscores.",
  snapchat: "Snapchat wouldn't take that name, partner. Check it.",
  instagram: "Instagram wouldn't take that name, partner. Check it.",
  x: "X wouldn't take that name, partner. Fifteen characters, letters and numbers.",
  country: "Pick one off the wheel, partner.",
  region: "Pick one off the wheel, partner.",
  adult: "I've got to know that one first.",
  rules: "I can't open the gate until we shake on it.",
};

/** The moon. */
export const MOON = {
  first: (n: string) => pick("first", [`Well, I'll be damned. ${n} made it.`, `There you are, ${n}. Chair's warm.`]),
  back: (n: string) => pick("back", [`Well I'll be damned, ${n}. You came back!`, `Howdy, ${n}. Chair's still yours.`, `${n}. I notice when familiar boots cross the porch.`, `Look who rode in. Good to see you, ${n}.`]),
  tap: ["Mind the paint, partner.", "Careful, that tickles the gears.", "Mad? Partner, this is my resting pressure.", "I have one optic and no hormones. Still, noted.", "Watch your step. The craters bite."],
  earth: ["Give it a spin. Everybody down there will feel that.", "I'll be damned, it still turns.", "Careful, partner. People live on that."],
  forget: ["Gone. Like it never happened, partner.", "Struck from the ledger."],
  hide: ["Quiet star it is, partner.", "Never saw you."],
  show: ["There you are. Stand up straight.", "I'll be damned, it's got a name."],
  saved: ["Now that's a porch.", "I'll be damned. You've got taste.", "Nailed it down myself, partner."],
  face: ["I'll be damned, you clean up nice.", "Now that's a face for the wall, partner.", "Hung it level. First try."],
  mini: ["I'll be damned, he's better looking than me.", "Bolted, buffed and ready to roll.", "Now that's a robot with opinions, partner."],
  claim: ["Swept that up myself, partner.", "Moon's a little lighter tonight.", "Regular as sunrise. I respect it."],
  card: ["That one's going in the front window.", "Pressed, framed and signed off, partner."],
  bought: ["Sold. No refunds, partner. I don't know how.", "Good eye. That one's been waiting on somebody."],
  toopoor: ["You're a little light on dust, partner."],
  world: ["That's all of us, partner. Tap a light.", "Big place. Small porch.", "I've been round it once. Mostly downhill."],
  pin: ["Pinned. So that's home, partner.", "There. Now I know which way to wave."],
  light: ["There you are. Porch light's on.", "Lit. I'd know that corner anywhere, partner."],
  five: ["That's neighbourly.", "Right in the palm, partner."],
  note: ["Pinned it to the post for you.", "I'll see they get it, partner."],
  asleep: ["My thinking's switched off right now, partner. I've still got my tricks and my good looks.", "Radio's gone to static. Try me again later, partner."],
  practice: ["This here's the practice porch, partner, so my thinking cap's not plugged in. On the real site I'll talk your ear off.", "Practice run. I can nod, spin and look handsome, but the real talking waits for the real site."],
  enough: ["That's plenty of talk for one day, partner. My valves need to cool.", "Same time tomorrow, partner."],
} as const;
/** His tricks, and what he says about each one. Tap him and he works through them. */
export const TRICKS: [Move | "go", string[]][] = [
  ["flip", ["Low gravity. Can't resist.", "Hold my oil, partner.", "My warranty does not cover this."]],
  ["lasso", ["Something out there needs catching.", "I'll be damned, it still fits my hand.", "Never roped a star yet. Tonight feels different."]],
  ["jets", ["Stand back, partner. Pressure's up.", "Technically I'm not cleared for this.", "Up we go. Don't tell Brent."]],
  ["dance", ["One wheel, two left hands. Watch this.", "I'll be damned, they're playing my song.", "This is not a malfunction."]],
  ["juggle", ["Three's the limit, partner. I checked.", "Nobody breathe.", "Hands of a surgeon. A rusty one."]],
  ["burnout", ["That'll buff out.", "Smells like bad decisions, partner.", "Brent just raked that moon."]],
  ["spin", ["Round we go.", "I meant to do that.", "Whoa. Two of you now, partner."]],
  ["wave", ["Howdy.", "Howdy, partner.", "Evenin'."]],
  ["cheer", ["Now that's more like it!", "I'll be damned, we did it. What did we do?", "Yeehaw. There, I said it."]],
  ["bow", ["At your service, partner.", "I'm here all week. I'm bolted here.", "You're too kind. Keep going."]],
  ["hop", ["Mind the paint.", "Spring's still good.", "Six inches. I felt every one."]],
  ["go", ["Hold on to your hat.", "I'll be damned, it does have another gear.", "Eat dust, partner."]],
];
