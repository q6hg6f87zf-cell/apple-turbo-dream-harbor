import type { Layout } from "../lib/home/settings";
import type { Shelf } from "../lib/home/shelves";

/** Every word and link on the site that isn't live data. Change copy here. */

export const TIKTOK = "https://www.tiktok.com/@fancybannock_";
const invite = String(import.meta.env.VITE_DISCORD_INVITE ?? "").trim();
/** Set VITE_DISCORD_INVITE in Vercel. Until then nothing about Discord chat shows. */
export const DISCORD_INVITE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(invite) ? invite : "";

/** Every app. Where each one sits on the home screen is up to whoever's holding it. */
export const APPS = {
  live: "Live", store: "Store", play: "Playground", stories: "Stories", club: "Moon Club", board: "Standings", cards: "Cards", arcade: "Arcade", mini: "Georgie", garden: "Garden", rings: "Rings", folks: "Folks", letters: "Messages",
  draws: "Draws", battles: "Battles", calendar: "Calendar", stars: "Stars", memory: "Memory", settings: "Settings", help: "Help",
  world: "World", tyrone: "Tyrone", you: "You",
} as const;
export type App = keyof typeof APPS;
export const ALL = Object.keys(APPS) as App[];
export const START_LAYOUT: Layout = { dock: ["world", "letters", "tyrone", "you"], pages: [["live", "play", "club", "store", "mini", "stories", "arcade", "draws"], ["garden", "board", "calendar", "folks", { id: "f:keep", name: "Keepsakes", apps: ["cards", "rings", "stars"] }, "memory", { id: "f:help", name: "Help", apps: ["settings", "help"] }, "battles"]], widgets: ["today", "fire", "next"] };
/** Old addresses, so links people saved still land somewhere sensible. The campfire's in Messages, and "#fire" opens it there. */
export const MOVED: Record<string, App> = { squad: "folks", join: "letters", fire: "letters", updates: "letters" };
/** Icons that have become part of another one, which sits where they did. */
export const JOINED = { fire: "letters" };

/** Matches live_points() in migrations/0023_live_and_world.sql. Change both together. */
export const POINTS: [string, string][] = [
  ["5 comments", "1 point, up to 20 a LIVE"],
  ["A share", "2 points, up to 20 a LIVE"],
  ["Following", "10 points"],
  ["Joining in at all", "5 points a LIVE"],
  ["Gifts", "1 point for every 10 diamonds"],
];

/** Ways to start talking to him. */
export const STARTERS = ["Who are you, exactly?", "What did I miss on the last LIVE?", "Write me a comment for the LIVE", "Tell me a joke"];
/** How he's really put together, in plain words. Source: tyrone-bot README. */
export const WORKS: [string, string][] = [
  ["He listens", "To you, and to Brent's TikTok LIVEs."],
  ["He remembers", "What you tell him, kept separate for each person. You can read it, fix it or wipe it."],
  ["He checks first", "Rules, privacy and facts come before the clever part."],
  ["He gets things done", "Plans, reminders, games, birthdays and the standings."],
  ["He owns up", "He says what he knows, how he knows it, and when he doesn't."],
];
/** The shelves in the practice copy. The real ones live in the database, and Brent changes them in the app. */
export const STORIES: { name: string; shelf?: Shelf; art: string; text: string }[] = [
  { name: "Tyrone, the series", shelf: "tyrone", art: "/stories/art-series.jpg", text: "One robot, one wheel, and a porch that keeps getting visitors." },
  { name: "Georgie, the mini series", shelf: "georgie", art: "/stories/art-georgie.jpg", text: "He's small, he squeaks, and he has places to be." },
  { name: "The Moon Squad timeline", art: "/stories/art-timeline.jpg", text: "How the squad came together, told as one film." },
  { name: "LIVE nights", art: "/stories/art-live.jpg", text: "The best moments, saved after the lights go down." },
  { name: "The porch", art: "/stories/art-cabin.jpg", text: "Short notes and behind-the-scenes bits from Brent and Tyrone." },
];
