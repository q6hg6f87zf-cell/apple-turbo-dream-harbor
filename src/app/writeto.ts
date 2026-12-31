/**
 * Which chat Messages has open: "" for the list, "fire" for the campfire, "news" for the updates, "@jess" for one person, "g:" and an id for a group. It's kept in
 * the browser's own history, so Back always goes back one.
 */
export const MOVED_TO = "moon-chat";
export const isChat = (v: unknown): v is string => typeof v === "string" && /^(?:|fire|news|gate|@[a-z0-9_]{3,20}|g:[0-9a-z-]{2,40})$/.test(v);
export const chatHere = (): string => { const s = (history.state as { chat?: unknown } | null)?.chat; return isChat(s) ? s : /^#(?:fire|join)$/.test(location.hash) ? "fire" : location.hash === "#updates" ? "news" : ""; };
/** What the address bar says for each of them. */
export const hashOf = (chat: string) => (chat === "fire" ? "#fire" : chat === "news" ? "#updates" : "#letters");
/** Straight to one person, from somebody's lantern or page. */
export const writeTo = (u: string, go: (p: string) => void) => go(`chat:@${u}`);
