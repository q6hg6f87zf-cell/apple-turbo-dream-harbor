import { env } from "@/lib/env.server";

/** Where Grok lives. xAI moved it here from api.x.ai; the old address still answers, and XAI_BASE_URL can point anywhere else. */
export const xaiAt = () => env("XAI_BASE_URL")?.replace(/\/+$/, "") || "https://api.grok.com/v1";
export const xaiOn = () => Boolean(env("XAI_API_KEY"));
/** The key, without what tends to come along when it's pasted on a phone: quotes, spaces, line breaks, or its own name in front. */
export const cleanKey = (k: string) => k.replace(/[\s\u200b-\u200f\u2060\ufeff"'`\u2018\u2019\u201c\u201d]/g, "").replace(/^(export)?XAI_API_KEY[=:]/i, "").replace(/^Bearer(?=xai-)/i, "");
export const xaiKey = () => `Bearer ${cleanKey(env("XAI_API_KEY") ?? "")}`;
/** xAI answers a wrong key with a plain 400, the same as a bad question, so the words have to be read. */
export const badKey = (status: number, said: string) => status === 401 || (status === 400 && /api.?key|authenticat|unauthori[sz]ed/i.test(said));
/** Why xAI said no, for Brent's desk. Never repeats any part of the key. */
export function whyNot(status: number, said: string): string {
  if (badKey(status, said)) {
    const k = cleanKey(env("XAI_API_KEY") ?? "");
    return `xAI says the key is wrong.${k.startsWith("xai-") ? "" : " Real ones start with xai- and this one doesn't, so something else got pasted."} Make a new key at console.x.ai, copy it whole, and put it in Vercel as XAI_API_KEY.`;
  }
  if (/credit|spending|billing|balance/i.test(said)) return "xAI says there's no credit left. Add some at console.x.ai, under Billing.";
  if (status === 403) return "xAI knows the key but won't let it do this. At console.x.ai, let the key use every model and endpoint, and check there's credit.";
  if (status === 404) return "xAI doesn't have that model for this key. Let the key use every model at console.x.ai.";
  if (status === 429) return "xAI is busy, or the key has hit its limit. Try again in a minute.";
  return `xAI answered ${status}: ${said.replace(/xai-\S+/gi, "the key").replace(/\s+/g, " ").slice(0, 140)}`;
}
export const chatModel = () => env("GROK_CHAT_MODEL") || "grok-4.7";
/** What an answer came to, in ticks. Ten billion of them is one US dollar. */
export const ticksOf = (u: unknown) => Math.max(0, Math.round(Number((u as { cost_in_usd_ticks?: number } | null | undefined)?.cost_in_usd_ticks) || 0));

/** Every `data:` line of a stream, as it comes. */
export async function* events(r: Response): AsyncGenerator<Record<string, unknown>> {
  const text = new TextDecoder();
  let rest = "";
  for await (const bit of r.body as unknown as AsyncIterable<Uint8Array>) {
    rest += text.decode(bit, { stream: true });
    const lines = rest.split("\n");
    rest = lines.pop() ?? "";
    for (const l of lines) {
      const data = /^data:\s*(\{.*)$/.exec(l.trim())?.[1];
      if (data) yield JSON.parse(data) as Record<string, unknown>;
    }
  }
}
