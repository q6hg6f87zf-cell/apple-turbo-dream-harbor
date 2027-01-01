import { tidy, type Mini } from "./shape";

/** What people can ask for help with. The form, the server and Brent's desk all read from here. */
export type Topic = { id: string; label: string; /** Written into the box for them, ready to change. */ line: string; /** An answer that might sort it out. */ faq?: string };
export const KINDS = [
  { id: "broken", label: "Something's broken" },
  { id: "idea", label: "I've got an idea" },
  { id: "person", label: "Somebody's bothering me" },
  { id: "account", label: "My account" },
  { id: "points", label: "Points, eggs or dust" },
  { id: "other", label: "Something else" },
] as const;
export type Kind = (typeof KINDS)[number]["id"];
const t = (id: string, label: string, line: string, faq?: string): Topic => ({ id, label, line, faq });

/** True of any app. */
const ANYWHERE = [
  t("wont-open", "It won't open", "It won't open. When I tap it, this happens: "),
  t("froze", "It froze or got stuck", "It stopped responding. Just before that I was "),
  t("looks-wrong", "It looks wrong on my screen", "Something looks out of place on my screen. It's the part where "),
  t("wont-save", "It didn't save", "I made a change and it didn't stay. I was changing "),
  t("words", "The words are wrong or hard to read", "This wording needs another look: "),
];
const IN: Record<string, Topic[]> = {
  home: [t("moving", "Moving apps or folders", "I tried to move an app on my home screen and "), t("widgets", "A widget is wrong", "One of my widgets isn't right. It shows ")],
  live: [t("gift", "A gift wasn't counted", "I sent this gift and it isn't there. The gift, how many, and when: "), t("total", "My totals look wrong", "My LIVE totals look wrong. The dates I picked were ", "totals"), t("not-counted", "A LIVE I was at wasn't counted", "I was in a LIVE and it isn't on my list. It was on ", "counted"), t("no-alert", "I didn't get the LIVE alert", "Brent went LIVE and I wasn't told. My phone is ", "alerts"), t("my-live", "Adding my own LIVE", "I tried to add my own LIVE and ")],
  letters: [t("wont-send", "My message won't send", "I tried to send something in Messages and it didn't go through. I was writing to "), t("photo", "A photo or file won't upload", "I tried to share a photo or a file and "), t("tyrone-quiet", "Tyrone didn't answer", "I called Tyrone over and he didn't answer. I said ", "call-tyrone")],
  tyrone: [t("tyrone-quiet", "Tyrone didn't answer", "I asked Tyrone something and nothing came back. I said "), t("tyrone-wrong", "Tyrone got something wrong", "Tyrone told me something that isn't right. He said "), t("picture", "A picture didn't come out", "I asked the picture maker for ", "pictures"), t("mic", "The microphone doesn't work", "I pressed the microphone and ")],
  club: [t("hatch", "An egg didn't hatch right", "I hatched an egg and "), t("moon-egg", "My Moon Egg went wrong", "I melted five eggs into a Moon Egg and "), t("missing-critter", "A critter is missing", "I had this critter and now I don't: "), t("drop", "I missed an egg drop", "There was an egg drop and I couldn't get mine. ", "eggs")],
  arcade: [t("score", "My score didn't count", "I finished a game and my score wasn't saved. The game was "), t("sound", "No sound, or too much", "The sound in the game "), t("map", "The Star Map can't be solved", "I'm stuck on today's Star Map because ")],
  mini: [t("clothes", "Something looks wrong on Georgie", "On my Georgie, this doesn't look right: "), t("trip", "Georgie's trip", "Georgie went on a trip and ", "trips")],
  you: [t("picture", "My picture or ring", "I tried to change my picture and ", "picture")],
  play: [t("porch", "Decorating my playground", "I was decorating my playground and ", "porch"), t("board", "My bulletin board", "On my bulletin board, "), t("stuck", "Georgie got stuck", "Georgie got stuck when he was "), t("slow", "It's slow on my phone", "The playground runs slowly for me. My phone is ")],
  stories: [t("wont-play", "An episode won't play", "This episode won't play for me: "), t("place", "It lost my place", "It didn't remember where I was in ")],
  calendar: [t("time", "The time looks wrong", "The time shown for this event looks wrong: ")],
  world: [t("pin", "My light's in the wrong place", "On the map, my light is in the wrong place. It should be near ", "map"), t("slow", "It's slow on my phone", "The world runs slowly for me. My phone is ")],
  settings: [t("language", "The translation is wrong", "This was translated wrong: "), t("alerts", "Alerts won't switch on", "I tried to turn alerts on and ", "alerts")],
  draws: [t("entry", "My entry's missing", "I should be in this draw and I'm not: ", "draws"), t("numbers", "My numbers look wrong", "Something's off with my numbers in this draw: ", "fair"), t("prize", "I won and nothing came", "I won this and I'm still waiting for it: ")],
  board: [t("rank", "My place looks wrong", "My place in the standings looks wrong because ", "points")],
};
const IDEAS = [
  t("app", "Something for an app", "It'd be great if this app could "), t("game", "A new game", "Here's a game I'd play: "), t("georgie", "Something for Georgie", "Georgie should be able to "),
  t("critter", "A new Moon Critter", "There should be a critter called "), t("wear", "Something to wear or hang up", "I'd love to be able to get "), t("live", "Something for LIVE nights", "On LIVE nights we could "), t("story", "A story or an episode", "Here's an episode I'd watch: "),
];
const PEOPLE = [
  t("mean", "They're being cruel or hateful", "They said this: "), t("wont-stop", "They won't leave me alone", "I've asked them to stop and they keep "), t("pretend", "They're pretending to be somebody", "They're pretending to be "),
  t("picture", "Something that shouldn't be up", "They posted something that shouldn't be here. It's "), t("under18", "I think they're under 18", "I think this person's under 18 because "),
];
const ACCOUNT = [
  t("email", "Emails aren't arriving", "I'm not getting emails from the site. I've checked junk. "), t("password", "My password", "I'm having trouble with my password. ", "password"), t("discord", "Logging in with Discord", "When I log in with Discord, "),
  t("username", "Change my username", "I'd like my username changed to "), t("tiktok", "Connecting my TikTok name", "My TikTok name isn't connecting. It's @", "tiktok"), t("delete", "Closing my account", "I'd like to close my account and I need help with ", "delete"), t("data", "What you keep about me", "I'd like to know about, or change, something you keep about me: ", "private"),
];
const POINTS = [
  t("missing", "Points are missing", "I think I'm missing points from ", "points"), t("not-counted", "A LIVE I was at wasn't counted", "I was in a LIVE and it isn't on my list. It was on ", "counted"), t("eggs", "Eggs", "Something's up with my eggs. I had ", "eggs"),
  t("dust", "Moon Dust", "Something's up with my Moon Dust. I had ", "dust"), t("bought", "Something I got isn't there", "I got this with dust and it isn't there: "),
];
export function topicsOf(kind: string, app: string): Topic[] {
  if (kind === "broken") return [...(IN[app] ?? []), ...ANYWHERE];
  return { idea: IDEAS, person: PEOPLE, account: ACCOUNT, points: POINTS }[kind] ?? [];
}
export const topicName = (kind: string, app: string, id: string) => topicsOf(kind, app).find((x) => x.id === id)?.label ?? "";
export const kindName = (id: string) => KINDS.find((k) => k.id === id)?.label ?? "";

/** For somebody stuck outside. */
export const LOCKED = [t("no-code", "The code never came", "I asked for a code and it never came. "), t("no-key", "I lost my password and my spare key", "I've lost my password and my spare key. My username is @"), t("removed", "I was removed", "I was removed and I'd like to talk about it. My username is @"), t("sign-up", "I can't make an account", "I tried to make an account and "), t("other", "Something else", "")];

export const STATES = { new: "Sent", looking: "Brent's looking", done: "Sorted" } as const;
export type State = keyof typeof STATES;
export type Note = { desk: boolean; body: string; at: string };
export type Ticket = { id: string; kind: string; app: string; topic: string; about: string; body: string; media: string | null; device: string; state: State; fresh: boolean; at: string; moved: string; notes: Note[]; from?: { u: string; name: string; face?: string; mini?: Mini } | null; contact?: string };
export type Ask = { kind: Kind; app: string; topic: string; about: string; body: string; media: string | null; device: string };
const words = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, most) : ""); // eslint-disable-line no-control-regex
export const readWords = (v: unknown) => words(v, 2000);
export function readAsk(v: Record<string, unknown>): Ask | null {
  const kind = KINDS.find((k) => k.id === v.kind)?.id;
  const body = readWords(v.body);
  if (!kind || body.length < 3) return null;
  const app = typeof v.app === "string" && /^[a-z]{0,20}$/.test(v.app) ? v.app : "";
  return { kind, app, topic: topicsOf(kind, app).some((x) => x.id === v.topic) ? String(v.topic) : "", about: tidy(v.about, 40).replace(/^@/, ""), body, media: typeof v.media === "string" && /^[0-9a-f-]{36}$/.test(v.media) ? v.media : null, device: words(v.device, 600) };
}
