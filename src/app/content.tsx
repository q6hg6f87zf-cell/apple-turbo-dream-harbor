import type { ReactNode } from "react";
import type { Move, SceneView } from "../scene/world.js";

/** Every word and link on the site that isn't live data. Change copy here. */

export const TIKTOK = "https://www.tiktok.com/@fancybannock_";
const invite = String(import.meta.env.VITE_DISCORD_INVITE ?? "").trim();
/** Set VITE_DISCORD_INVITE in Vercel. Until then the Join button says the link is on its way. */
export const DISCORD_INVITE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]+$/.test(invite) ? invite : "";

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export type View = SceneView;
export const TABS: { id: View; name: string }[] = [
  { id: "home", name: "Home" },
  { id: "squad", name: "Squad" },
  { id: "tyrone", name: "Tyrone" },
  { id: "stories", name: "Stories" },
  { id: "you", name: "You" },
];
/** The icons on the home screen. `spot` is where on the page to land. */
export const TILES: { id: string; name: string; view: View; spot?: string }[] = [
  { id: "board", name: "Standings", view: "squad", spot: "board" },
  { id: "club", name: "Moon Club", view: "squad", spot: "club" },
  { id: "cards", name: "Cards", view: "you", spot: "cards" },
  { id: "live", name: "LIVE", view: "home" },
];
export const TITLES: Record<View, string> = { home: "Moon Squad", join: "Come on up", squad: "The squad", tyrone: "Tyrone", stories: "Stories", you: "Your corner" };
/** What Tyrone says, and does, when a tab opens. */
export const ARRIVE: Record<Exclude<View, "home">, [string, Move | null]> = {
  join: ["Come on up. I'll leave the porch light on.", "wave"],
  squad: ["That's the crew up there. Names stay inside.", null],
  tyrone: ["Well now. You've got my full attention.", "nod"],
  stories: ["I'm in most of these. You're welcome.", "spin"],
  you: ["No login needed to say hello.", null],
};

export const ACTIVITIES: { id: string; name: string; text: string; icon: ReactNode }[] = [
  { id: "birthday", name: "Birthdays", text: "Your day gets its own card and a message from Tyrone, and everyone can leave a wish.", icon: <Svg><path d="M4 20h16M5 20v-6h14v6M5 16.5c2.3 1.6 4.7 1.6 7 0s4.7-1.6 7 0M12 14v-4M12 7.2c1-1 .9-2 0-3.2-.9 1.2-1 2.2 0 3.2z" /></Svg> },
  { id: "stars", name: "Horoscopes", text: "All twelve signs, every morning. Just for fun.", icon: <Svg><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></Svg> },
  { id: "arcade", name: "Arcade", text: "Quick games with Tyrone in Discord: words, trivia, scrambles and slots.", icon: <Svg><rect x="3" y="8" width="18" height="10" rx="5" /><path d="M8 11v4M6 13h4M15.5 12h.01M17.5 14.5h.01" /></Svg> },
];

/** From Tyrone's own Moon Club, in tyrone-bot src/utils/moonFunData.js. The line is his. */
export const CRITTERS: { id: string; name: string; kind: "common" | "uncommon" | "rare" | "legendary"; line: string }[] = [
  { id: "little-moon", name: "Little Moon", kind: "legendary", line: "That is not an animal. Tyrone checked twice. Catch it anyway." },
  { id: "alley-fox", name: "Alley Fox", kind: "uncommon", line: "Walked in like it owns the lease. Honestly, convincing." },
  { id: "aurora-moth", name: "Aurora Moth", kind: "uncommon", line: "Green shimmer on the wings. Tyrone is pretending the sensors are not impressed." },
  { id: "bull-moose", name: "Bull Moose", kind: "rare", line: "Antlers, silence, and absolute right of way." },
  { id: "porcupine", name: "Porcupine", kind: "common", line: "Slow, certain, and not interested in your schedule." },
  { id: "antenna-wisp", name: "Antenna Wisp", kind: "legendary", line: "It hovers near the mast and does not acknowledge the house." },
  { id: "great-horned-owl", name: "Great Horned Owl", kind: "uncommon", line: "It has been watching longer than the porch light has been on." },
  { id: "black-wolf", name: "Black Wolf", kind: "rare", line: "One look from the treeline. Then nothing but tracks." },
  { id: "lynx-kit", name: "Lynx Kit", kind: "uncommon", line: "Spots, big feet, and a stare that has not decided yet." },
  { id: "creek-minnow", name: "Creek Minnow", kind: "common", line: "A brief silver argument with the current." },
];

/** Matches the formula in tyrone-bot docs/moon-score-v1.md. Change both together. */
export const POINTS: [string, string][] = [
  ["5 comments", "1 point, up to 20 a LIVE"],
  ["A share", "2 points, up to 20 a LIVE"],
  ["Following", "10 points"],
  ["Joining in at all", "5 points a LIVE"],
  ["Coming up as a guest", "5 points, plus 1 a minute up to 30"],
];

/** The keys on his console. Icons are drawn so each one shows the move. */
export const TRICKS: { name: string; say: string; move: Move | "go"; icon: ReactNode }[] = [
  { name: "Flip", say: "Low gravity. Can't resist.", move: "flip", icon: <Svg><path d="M5 17a8 8 0 1 1 12.6 1.6M18.5 14.5l-.7 4.4-4.4-.6" /><path d="M9.5 13.5h5" /></Svg> },
  { name: "Spin", say: "Round we go.", move: "spin", icon: <Svg><path d="M3 12c0-2.2 4-4 9-4s9 1.8 9 4-4 4-9 4M14.5 13l-3 3 3 3" /></Svg> },
  { name: "Wave", say: "Howdy.", move: "wave", icon: <Svg><path d="M7 13V7.5a1.5 1.5 0 0 1 3 0V11M10 11V5.5a1.5 1.5 0 0 1 3 0V11M13 11V7a1.5 1.5 0 0 1 3 0v7a6 6 0 0 1-6 6c-2.4 0-3.6-1-4.8-3L3.6 14a1.4 1.4 0 0 1 2.3-1.5L7 14" /><path d="M18.5 4.5c1 .8 1.7 2 1.9 3.3" /></Svg> },
  { name: "Hop", say: "Mind the paint.", move: "hop", icon: <Svg><path d="M4 18C5 9 8 5 12 5s7 4 8 13M16.5 15.5L20 18l1.5-4M9 20h6" /></Svg> },
  { name: "Cheer", say: "Now that's more like it!", move: "cheer", icon: <Svg><path d="M12 14v6M12 14L6 5M12 14l6-9M12 3v2M3.5 10h2M18.5 10h2" /></Svg> },
  { name: "Floor it", say: "Hold on to your hat.", move: "go", icon: <Svg><path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l4.5-5.5" /><circle cx="12" cy="15.5" r="1.4" /></Svg> },
];
export const ASKS: { ask: string; say: string; move: Move }[] = [
  { ask: "Who are you?", say: "S.Y.N.A.P.S.E., on paper. Friends call me Tyrone.", move: "nod" },
  { ask: "Who built you?", say: "Brent. He builds first, then decides it needs three more rooms.", move: "nod" },
  { ask: "What do you remember?", say: "What folks choose to tell me. Ask me to forget it, and it's gone.", move: "nod" },
  { ask: "Tell me a joke", say: "I tried standing still once. One wheel. Didn't take.", move: "spin" },
];
/** How he's really put together, in plain words. Source: tyrone-bot README. */
export const WORKS: [string, string][] = [
  ["He listens", "In Discord, and to Brent's TikTok LIVEs."],
  ["He remembers", "What you tell him, kept separate for each person. You can read it, fix it or wipe it."],
  ["He checks first", "Rules, privacy and facts come before the clever part."],
  ["He gets things done", "Plans, reminders, games, birthdays and the standings."],
  ["He owns up", "He says what he knows, how he knows it, and when he doesn't."],
];
export const TAPS: [string, Move][] = [["Howdy.", "hop"], ["Mind the paint.", "wave"], ["Careful, that tickles the gears.", "spin"], ["Watch your step. The craters bite.", "flip"]];

/** Add `video: "https://..."` when one is ready to watch. */
export const STORIES: { name: string; art: string; text: string; video?: string }[] = [
  { name: "Tyrone, the series", art: "/stories/art-series.jpg", text: "His episodes are coming here, so you can watch without leaving." },
  { name: "The Moon Squad timeline", art: "/stories/art-timeline.jpg", text: "How the squad came together, told as one film. Coming soon." },
  { name: "LIVE nights", art: "/stories/art-live.jpg", text: "The best moments, saved after the lights go down. Coming soon." },
  { name: "The porch", art: "/stories/art-cabin.jpg", text: "Short notes and behind-the-scenes bits from Brent and Tyrone. Coming soon." },
];
