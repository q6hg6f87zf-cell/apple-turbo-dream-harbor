/** Tokens one or more answers used, from Chat Completions or the Responses API. */
export type Usage = { prompt: number; cached: number; completion: number };
export type Cost = ((ticks: number) => void) & { usage?: Usage };

const count = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
export function usageOf(u: unknown): Usage {
  const x = (u ?? {}) as {
    prompt_tokens?: unknown; input_tokens?: unknown; completion_tokens?: unknown; output_tokens?: unknown;
    prompt_tokens_details?: { cached_tokens?: unknown }; input_tokens_details?: { cached_tokens?: unknown };
  };
  return {
    prompt: count(x.prompt_tokens ?? x.input_tokens),
    cached: count(x.prompt_tokens_details?.cached_tokens ?? x.input_tokens_details?.cached_tokens),
    completion: count(x.completion_tokens ?? x.output_tokens),
  };
}
export const noUsage = (): Usage => ({ prompt: 0, cached: 0, completion: 0 });

/** A cost listener that also keeps the tokens, even when xAI doesn't say what it cost. */
export function meter(set: (ticks: number) => void): Cost {
  let sum = 0;
  const f: Cost = (ticks) => { sum += ticks; set(sum); };
  f.usage = noUsage();
  return f;
}
export function spentBy(cost: Cost | undefined, ticks: number, u: unknown) {
  if (!cost) return;
  if (u && cost.usage) {
    const n = usageOf(u);
    cost.usage.prompt += n.prompt;
    cost.usage.cached += n.cached;
    cost.usage.completion += n.completion;
  }
  if (ticks) cost(ticks);
}
