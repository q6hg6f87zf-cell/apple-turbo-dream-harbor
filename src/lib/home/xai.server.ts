import { env } from "@/lib/env.server";

/** Where Grok lives. xAI moved it here from api.x.ai; the old address still answers, and XAI_BASE_URL can point anywhere else. */
export const xaiAt = () => env("XAI_BASE_URL")?.replace(/\/+$/, "") || "https://api.grok.com/v1";
export const xaiOn = () => Boolean(env("XAI_API_KEY"));
export const xaiKey = () => `Bearer ${env("XAI_API_KEY") ?? ""}`;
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
