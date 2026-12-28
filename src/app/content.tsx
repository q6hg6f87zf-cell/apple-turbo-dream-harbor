import type { ReactNode } from "react";
import type { Layout } from "../lib/home/settings";
import type { Shelf } from "../lib/home/shelves";
import type { Move } from "../scene/world.js";

/** Every word and link on the site that isn't live data. Change copy here. */

export const TIKTOK = "https://www.tiktok.com/@fancybannock_";
const invite = String(import.meta.env.VITE_DISCORD_INVITE ?? "").trim();
/** Set VITE_DISCORD_INVITE in Vercel. Until then nothing about Discord chat shows. */
export const DISCORD_INVITE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(invite) ? invite : "";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

/** Every app. Where each one sits on the home screen is up to whoever's holding it. */
export const APPS = {
  live: "Live", play: "Playground", stories: "Stories", club: "Moon Club", board: "Standings", cards: "Cards", arcade: "Arcade", mini: "Georgie", rings: "Rings", folks: "Folks",
  draws: "Draws", calendar: "Calendar", stars: "Stars", memory: "Memory", settings: "Settings", help: "Help",
  world: "World", fire: "Campfire", tyrone: "Tyrone", you: "You",
} as const;
export type App = keyof typeof APPS;
export const ALL = Object.keys(APPS) as App[];
export const START_LAYOUT: Layout = { dock: ["world", "fire", "tyrone", "you"], pages: [["live", "play", "club", "mini", "stories", "arcade", "board", "draws"], ["calendar", "folks", "cards", "rings", "stars", "memory", "settings", "help"]], widgets: ["today", "fire", "next"] };
/** Old addresses, so links people saved still land somewhere sensible. */
export const MOVED: Record<string, App> = { squad: "folks", join: "fire" };

/** Matches live_points() in migrations/0023_live_and_world.sql. Change both together. */
export const POINTS: [string, string][] = [
  ["5 comments", "1 point, up to 20 a LIVE"],
  ["A share", "2 points, up to 20 a LIVE"],
  ["Following", "10 points"],
  ["Joining in at all", "5 points a LIVE"],
  ["Gifts", "1 point for every 10 diamonds"],
];

/** The keys on his console. Icons are drawn so each one shows the move. */
export const TRICKS: { name: string; say: string[]; move: Move | "go"; icon: ReactNode }[] = [
  { name: "Flip", move: "flip", say: ["Low gravity. Can't resist.", "Hold my oil, partner.", "My warranty does not cover this."], icon: <Svg><path d="M5 17a8 8 0 1 1 12.6 1.6M18.5 14.5l-.7 4.4-4.4-.6M9.5 13.5h5" /></Svg> },
  { name: "Lasso", move: "lasso", say: ["Something out there needs catching.", "I'll be damned, it still fits my hand.", "Never roped a star yet. Tonight feels different."], icon: <Svg><path d="M12 4c4.6 0 8 1.7 8 4s-3.4 4-8 4-8-1.7-8-4 3.4-4 8-4zM10 12c0 3 5 3 5 6 0 1.6-1.5 2.4-3 2.4" /></Svg> },
  { name: "Jets", move: "jets", say: ["Stand back, partner. Pressure's up.", "Technically I'm not cleared for this.", "Up we go. Don't tell Brent."], icon: <Svg><path d="M12 3l4 6v6H8V9zM9 18l-1 3M12 18v3.5M15 18l1 3" /></Svg> },
  { name: "Dance", move: "dance", say: ["One wheel, two left hands. Watch this.", "I'll be damned, they're playing my song.", "This is not a malfunction."], icon: <Svg><path d="M9 18V5l10-2v12M9 18a2.6 2.6 0 1 1-2.6-2.6A2.6 2.6 0 0 1 9 18zM19 15a2.6 2.6 0 1 1-2.6-2.6A2.6 2.6 0 0 1 19 15z" /></Svg> },
  { name: "Juggle", move: "juggle", say: ["Three's the limit, partner. I checked.", "Nobody breathe.", "Hands of a surgeon. A rusty one."], icon: <Svg><path d="M6 15.5a2 2 0 1 0 .01 0M12 5a2 2 0 1 0 .01 0M18 15.5a2 2 0 1 0 .01 0M7.5 13.5l3-5M13.5 8.5l3 5" /></Svg> },
  { name: "Burnout", move: "burnout", say: ["That'll buff out.", "Smells like bad decisions, partner.", "Brent just raked that moon."], icon: <Svg><path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l4.5-5.5M5 21h14" /></Svg> },
  { name: "Spin", move: "spin", say: ["Round we go.", "I meant to do that.", "Whoa. Two of you now, partner."], icon: <Svg><path d="M3 12c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4M14.5 13l-3 3 3 3" /></Svg> },
  { name: "Wave", move: "wave", say: ["Howdy.", "Howdy, partner.", "Evenin'."], icon: <Svg><path d="M7 13V7.5a1.5 1.5 0 0 1 3 0V11M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6c-2.4 0-3.6-1-4.8-3L3.6 14a1.4 1.4 0 0 1 2.3-1.5L7 14" /></Svg> },
  { name: "Cheer", move: "cheer", say: ["Now that's more like it!", "I'll be damned, we did it. What did we do?", "Yeehaw. There, I said it."], icon: <Svg><path d="M12 14v6M12 14L6 5M12 14l6-9M12 3v2M3.5 10h2M18.5 10h2" /></Svg> },
  { name: "Bow", move: "bow", say: ["At your service, partner.", "I'm here all week. I'm bolted here.", "You're too kind. Keep going."], icon: <Svg><path d="M8 5a2 2 0 1 0 .01 0M9 9l5 3 1 8M14 12l4-1M9 9l-2 6" /></Svg> },
  { name: "Hop", move: "hop", say: ["Mind the paint.", "Spring's still good.", "Six inches. I felt every one."], icon: <Svg><path d="M4 18C5 9 8 5 12 5s7 4 8 13M16.5 15.5L20 18l1.5-4M9 20h6" /></Svg> },
  { name: "Floor it", move: "go", say: ["Hold on to your hat.", "I'll be damned, it does have another gear.", "Eat dust, partner."], icon: <Svg><path d="M4 7l6 5-6 5zM12 7l6 5-6 5zM21 7v10" /></Svg> },
];
/** Ways to start talking to him. */
export const STARTERS = ["Who are you, exactly?", "Tell me something about the squad", "Write me a comment for the LIVE", "Tell me a joke"];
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
