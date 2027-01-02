import { readFire, type Said } from "./fire";

/**
 * Answers for one tap, picked to suit what somebody's just said. They're worked out on the phone from the words alone, in any of the
 * three languages, and they're sent in the language of whoever taps one. Their own come along as well.
 */
export const MOST_LINES = 6;
export const LINE_LONG = 60;
export function readLines(v: unknown): string[] {
  return [...new Set((Array.isArray(v) ? v : []).map((x) => [...readFire(x).replace(/\s+/g, " ")].slice(0, LINE_LONG).join("").trim()).filter(Boolean))].slice(0, MOST_LINES);
}
const w = (s: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${s})(?=$|[^\\p{L}\\p{N}])`, "iu");
/** Tried in this order. The first one that fits is what they're offered. */
const KINDS: [fits: RegExp, says: string[]][] = [
  [w("good ?night|night all|nighty night|off to bed|going to bed|buenas noches|me voy a dormir|bonne nuit|je vais (?:me coucher|dormir)"), ["Good night", "Sleep well", "See you tomorrow", "Sweet dreams"]],
  [w("good morning|morning|mornin|gm|buenos d[ií]as|buen d[ií]a|bonjour|bon matin"), ["Good morning", "Morning, sunshine", "Coffee first", "Morning! How'd you sleep?"]],
  [w("sorry|sad|crying|cried|sick|hospital|tired|exhausted|rough|awful|miss (?:him|her|them|you)|passed away|funeral|broke|lost my|triste|enferm[oa]|cansad[oa]|llorando|extra[ñn]o|perd[ií]|malade|fatigu[ée]e?|pleure|perdu"), ["Sending you a hug", "I'm here if you want to talk", "Hope it gets better", "Thinking of you"]],
  [w("birthday|cumplea[ñn]os|cumple|anniversaire|b-?day"), ["Happy birthday!", "Have the best day", "Cake for everybody", "Many more!"]],
  [w("thanks|thank you|thx|ty|gracias|merci"), ["Any time", "You're welcome", "That's what we're here for", "No trouble at all"]],
  [w("won|finally|got (?:it|the|my|a)|hatched|passed|promoted|new job|did it|made it|engaged|gan[ée]|por fin|consegu[ií]|lo logr[ée]|aprob[ée]|gagn[ée]|enfin|r[ée]ussi|[ée]clos"), ["Congrats!", "So happy for you", "Look at you go", "Well earned"]],
  [/\b(?:a*(?:ha){2,}h?|(?:ja){2,}|l+o+l+|lmao|rofl|mdr|ptdr|xd)\b|[😂🤣💀]/iu, ["I can't", "Stop it", "That got me", "Crying over here"]],
  [w("hello|hi|hey|howdy|hola|salut|coucou|what'?s up"), ["Hey you", "Good to see you", "How's your day going?", "Pull up a chair"]],
  [w("who'?s (?:in|coming|up for|got|on)|anyone|anybody|wanna|want to|let'?s|qui[ée]n se apunta|alguien|vamos|qui veut|quelqu'un|on y va"), ["I'm in", "Count me in", "Not tonight", "Give me ten minutes"]],
  [/(?:^|[^\p{L}])(?:who|what|when|where|why|how|which|qui[ée]n|qu[ée]|cu[áa]ndo|d[óo]nde|por qu[ée]|c[óo]mo|cu[áa]l|qui|quoi|quand|o[ùu]|pourquoi|comment|quel(?:le)?)(?=[^\p{L}]).*\?/iu, ["Good question", "No idea", "Let me find out", "Ask Tyrone"]],
  [/\?\s*$/u, ["Yes", "No", "Maybe", "Always"]],
];
const PLAIN = ["Love that", "Same here", "For real", "Tell me more", "Couldn't agree more"];
const SHARED: Record<string, string[]> = {
  photo: ["Love this", "What a picture", "Where was this?", "That's going on the wall"], video: ["Love this", "Watched it twice", "Play it again"], voice: ["Good to hear your voice", "Love that", "Say that again"], file: ["Got it", "Thanks for this", "I'll have a look"],
};
const EVENTS: Partial<Record<NonNullable<Said["event"]>["kind"], string[]>> = {
  welcome: ["Welcome in!", "Good to have you", "Pull up a chair", "Tell us about you"], birthday: ["Happy birthday!", "Have the best day", "Cake for everybody"], legendary: ["No way!", "Congrats!", "I'm so jealous"],
};
/** Three that suit it. Which three moves about from one message to the next, so it isn't always the same words. */
export function fitting(s: Pick<Said, "id" | "body" | "event" | "media" | "sticker" | "gif" | "poll" | "plan">, n = 3): string[] {
  const from = s.event ? EVENTS[s.event.kind] ?? ["Congrats!", "So happy for you", "Look at you go"]
    : s.plan ? ["Can't wait", "What should I bring?", "I might be late"]
    : s.poll ? ["Voted", "Tough one", "Easy choice"]
    : (s.body && KINDS.find(([r]) => r.test(s.body))?.[1]) || (s.media ? SHARED[s.media.kind] : s.sticker || s.gif ? ["Ha!", "Perfect", "I needed that"] : PLAIN);
  const at = from.length > n ? s.id % from.length : 0;
  return Array.from({ length: Math.min(n, from.length) }, (_, i) => from[(at + i) % from.length]);
}
