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
export const TABS: { id: View; name: string; icon: ReactNode }[] = [
  { id: "home", name: "Home", icon: <Svg><path d="M19.5 14.6A8.2 8.2 0 1 1 10 4.2a6.6 6.6 0 0 0 9.5 10.4z" /></Svg> },
  { id: "squad", name: "Squad", icon: <Svg><path d="M12 3.2l1.7 4 4.3.4-3.3 2.8 1 4.2L12 12.4l-3.7 2.2 1-4.2L6 7.6l4.3-.4z" /><path d="M4.6 17.8h.01M19.4 17.8h.01M12 20.4h.01" /></Svg> },
  { id: "tyrone", name: "Tyrone", icon: <Svg><rect x="3.5" y="4.6" width="17" height="14" rx="3.6" /><path d="M6.6 11.8h2.6l1.5-3.4 2.5 6.6 1.5-3.2h2.7M9 21.2h6" /></Svg> },
  { id: "stories", name: "Stories", icon: <Svg><rect x="3.5" y="5" width="17" height="14" rx="3.5" /><path d="M10.2 9.2l4.6 2.8-4.6 2.8z" /></Svg> },
  { id: "you", name: "You", icon: <Svg><circle cx="12" cy="8.4" r="3.8" /><path d="M4.8 20c.9-3.7 3.7-5.6 7.2-5.6s6.3 1.9 7.2 5.6" /></Svg> },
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
  { id: "live", name: "LIVE nights", text: "Brent goes LIVE on TikTok and the whole sky changes here. This is what it looks like.", icon: <Svg><path d="M8 8a5.6 5.6 0 0 0 0 8M16 8a5.6 5.6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /><circle cx="12" cy="12" r="1.6" /></Svg> },
  { id: "club", name: "Moon Club", text: "Odd little critters turn up in the server. Spot them, catch them, build a collection.", icon: <Svg><path d="M7 14c-2 0-3-1.4-3-3s1-3 3-3M17 14c2 0 3-1.4 3-3s-1-3-3-3" /><path d="M7 7.5h10v6a5 5 0 0 1-10 0z" /><path d="M10 11h.01M14 11h.01M12 18.5V21" /></Svg> },
  { id: "birthday", name: "Birthdays", text: "Your day gets its own card and a message from Tyrone, and everyone can leave a wish.", icon: <Svg><path d="M4 20h16M5 20v-6h14v6M5 16.5c2.3 1.6 4.7 1.6 7 0s4.7-1.6 7 0M12 14v-4M12 7.2c1-1 .9-2 0-3.2-.9 1.2-1 2.2 0 3.2z" /></Svg> },
  { id: "stars", name: "Horoscopes", text: "All twelve signs, every morning. Just for fun.", icon: <Svg><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></Svg> },
];

/** Matches the formula in tyrone-bot docs/moon-score-v1.md. Change both together. */
export const POINTS: [string, string][] = [
  ["5 comments", "1 point, up to 20 a LIVE"],
  ["A share", "2 points, up to 20 a LIVE"],
  ["Following", "10 points"],
  ["Joining in at all", "5 points a LIVE"],
  ["Coming up as a guest", "5 points, plus 1 a minute up to 30"],
];

export const CHIPS: { ask: string; say: string; move: Move | "go" }[] = [
  { ask: "Who are you?", say: "S.Y.N.A.P.S.E., on paper. Friends call me Tyrone.", move: "nod" },
  { ask: "Do a flip", say: "Low gravity. Can't resist.", move: "flip" },
  { ask: "Go faster", say: "Hold on to your hat.", move: "go" },
  { ask: "Give us a wave", say: "Howdy.", move: "wave" },
  { ask: "What do you remember?", say: "What folks choose to tell me. Ask me to forget it, and it's gone.", move: "nod" },
  { ask: "Tell me a joke", say: "I tried standing still once. One wheel. Didn't take.", move: "spin" },
];
export const TAPS: [string, Move][] = [["Howdy.", "hop"], ["Mind the paint.", "wave"], ["Careful, that tickles the gears.", "spin"], ["Watch your step. The craters bite.", "flip"]];

/** Add `video: "https://..."` when one is ready to watch. */
export const STORIES: { name: string; art: string; text: string; video?: string }[] = [
  { name: "Tyrone, the series", art: "/stories/art-series.jpg", text: "His episodes are coming here, so you can watch without leaving." },
  { name: "The Moon Squad timeline", art: "/stories/art-timeline.jpg", text: "How the squad came together, told as one film. Coming soon." },
  { name: "LIVE nights", art: "/stories/art-live.jpg", text: "The best moments, saved after the lights go down. Coming soon." },
  { name: "The porch", art: "/stories/art-cabin.jpg", text: "Short notes and behind-the-scenes bits from Brent and Tyrone. Coming soon." },
];
