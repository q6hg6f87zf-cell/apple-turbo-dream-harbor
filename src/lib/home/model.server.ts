import { env } from "@/lib/env.server";

/** The one place that says which model answers typed questions. GROK_CHAT_MODEL in Vercel changes it everywhere. */
const DEFAULT_CHAT_MODEL = "grok-4.7";
export const chatModel = () => env("GROK_CHAT_MODEL")?.trim() || DEFAULT_CHAT_MODEL;
