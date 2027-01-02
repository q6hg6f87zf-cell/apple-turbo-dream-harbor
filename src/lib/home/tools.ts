import { z } from "zod";
import type { Jot } from "./docs";
import { HIS } from "./marks";
import { isDay } from "./pocket";

/** The tools Tyrone has. They never change from one message to the next, so they stay part of the cached opening. */
export type Room = "chat" | "fire";
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const mem = text(4, 240).refine((s) => !/\[\[|\]\]/.test(s));

const schemas = {
  remember: z.object({ section: z.enum(["likes", "lore", "us", "campfire"]), text: mem }).strict(),
  change_memory: z.object({ operation: z.enum(["change", "forget"]), text: text(3, 240), replacement: mem.optional() }).strict()
    .refine((v) => v.operation === "change" ? Boolean(v.replacement) : v.replacement === undefined),
  organize: z.discriminatedUnion("operation", [
    z.object({ operation: z.literal("add_goal"), text: text(2, 80), frequency: z.enum(["once", "daily", "weekly"]), target: z.number().int().min(1).max(1000).optional(), due: text(10, 10).refine(isDay).optional() }).strict(),
    z.object({ operation: z.literal("add_note"), text: text(2, 600) }).strict(),
    z.object({ operation: z.literal("complete_goal"), text: text(2, 80) }).strict(),
  ]),
  add_to_library: z.object({ heading: text(2, 80).refine((s) => !/[|\n]/.test(s)), text: text(4, 500) }).strict(),
  check_garden: z.object({ plant: text(2, 60).optional() }).strict(),
  check_shop: z.object({ query: text(2, 60), max_dust: z.number().int().min(0).max(1_000_000).optional() }).strict(),
  react: z.object({ reaction: z.string().refine((s) => (HIS as string[]).includes(s)) }).strict(),
};

type Prop = Record<string, unknown>;
const str = (description: string, minLength = 2, maxLength = 240): Prop => ({ type: "string", description, minLength, maxLength });
const def = (name: keyof typeof schemas, description: string, properties: Record<string, Prop>, required: string[]) => ({
  name, description, parameters: { type: "object", properties, required, additionalProperties: false },
});

const remember = def("remember", "Write a lasting fact the person told you about themselves on their memory page. sections: likes (likes and dislikes), lore (squad history and inside jokes), us (private or unsure), campfire (only what they said may be shared).", {
  section: { type: "string", enum: ["likes", "lore", "us", "campfire"] },
  text: str("One plain sentence, under twenty words.", 4, 240),
}, ["section", "text"]);

const PRIVATE = [
  remember,
  def("change_memory", "Change or forget one existing line on their memory page.", {
    operation: { type: "string", enum: ["change", "forget"] },
    text: str("The existing line, or enough of it to name just that one.", 3, 240),
    replacement: str("The new line. Required for change; leave out for forget.", 4, 240),
  }, ["operation", "text"]),
  def("organize", "Add a goal, write a note, or mark a goal as done for today, only when they clearly asked or said yes.", {
    operation: { type: "string", enum: ["add_goal", "add_note", "complete_goal"] },
    text: str("The goal's title (up to 80 characters), or the note.", 2, 600),
    frequency: { type: "string", enum: ["once", "daily", "weekly"], description: "Required for add_goal." },
    target: { type: "integer", minimum: 1, maximum: 1000, description: "How many times. At most 20 daily, 50 weekly." },
    due: str("Due date for a new goal, YYYY-MM-DD.", 10, 10),
    }, ["operation", "text"]),
  def("add_to_library", "Add a fact to the squad library. Only Brent may do this, and only when he asks.", {
    heading: str("Library heading.", 2, 80), text: str("One plain fact as he told it.", 4, 500),
  }, ["heading", "text"]),
  def("check_garden", "Show the person the current state of their own garden, or details of a plant. Read-only. The site shows the result under your answer.", {
    plant: str("Name of a flower or tree, if they asked about one.", 2, 60),
  }, []),
  def("check_shop", "Show the person matching Store items and what they cost. Read-only; buys nothing. The site shows the result under your answer.", {
    query: str("Item name or kind, such as hat.", 2, 60),
    max_dust: { type: "integer", minimum: 0, maximum: 1_000_000 },
  }, ["query"]),
];
const CAMPFIRE = [
  { ...remember, parameters: { ...remember.parameters, properties: { ...remember.parameters.properties, section: { type: "string", enum: ["likes", "lore", "campfire"] } } } },
  def("react", "Put a reaction on the campfire message you're answering.", { reaction: { type: "string", enum: [...HIS] } }, ["reaction"]),
];

const list = (room: Room) => (room === "chat" ? PRIVATE : CAMPFIRE);
const wrapChat = (room: Room) => list(room).map((t) => ({ type: "function" as const, function: t }));
const wrapResponses = (room: Room) => list(room).map((t) => ({ type: "function" as const, ...t }));
const CHAT_TOOLS = { chat: wrapChat("chat"), fire: wrapChat("fire") };
const RESPONSE_TOOLS = { chat: wrapResponses("chat"), fire: wrapResponses("fire") };
export const chatTools = (room: Room) => CHAT_TOOLS[room];
export const responseTools = (room: Room) => RESPONSE_TOOLS[room];

export type Lookup = { kind: "garden"; plant?: string } | { kind: "shop"; query: string; maxDust?: number };
export type ToolResult = { notes: Jot[]; acts: { kind: string; text: string }[]; lookups: Lookup[] };
export const noTools = (): ToolResult => ({ notes: [], acts: [], lookups: [] });

/** Checks one call's name and arguments. Anything unknown, malformed or out of place is dropped. */
export function takeTool(out: ToolResult, room: Room, name: string, raw: unknown, permissions: { remember?: boolean; owner?: boolean } = {}): boolean {
  if (!list(room).some((t) => t.name === name)) return false;
  let value: unknown = raw;
  if (typeof raw === "string") {
    if (raw.length > 10_000) return false;
    try { value = JSON.parse(raw); } catch { return false; }
  }
  const p = schemas[name as keyof typeof schemas].safeParse(value);
  if (!p.success) return false;
  switch (name) {
    case "remember": {
      const v = p.data as z.infer<typeof schemas.remember>;
      if (permissions.remember === false || (room === "fire" && v.section === "us") || out.notes.length >= 5) return false;
      out.notes.push({ do: "add", part: v.section === "campfire" ? "fire" : v.section, text: v.text });
      return true;
    }
    case "change_memory": {
      const v = p.data as z.infer<typeof schemas.change_memory>;
      if (permissions.remember === false || out.notes.length >= 5) return false;
      out.notes.push(v.operation === "change" ? { do: "change", from: v.text, to: v.replacement! } : { do: "forget", text: v.text });
      return true;
    }
    case "organize": {
      const v = p.data as z.infer<typeof schemas.organize>;
      if (out.acts.length >= 3) return false;
      if (v.operation === "add_note") out.acts.push({ kind: "note", text: v.text });
      else if (v.operation === "complete_goal") out.acts.push({ kind: "done", text: v.text });
      else {
        const target = v.target ?? 1;
        if (target > (v.frequency === "once" ? 1000 : v.frequency === "daily" ? 20 : 50)) return false;
        out.acts.push({ kind: "goal", text: v.frequency + (v.target ? " x" + v.target : "") + (v.due ? " by " + v.due : "") + " | " + v.text });
      }
      return true;
    }
    case "add_to_library": {
      const v = p.data as z.infer<typeof schemas.add_to_library>;
      if (!permissions.owner || out.acts.length >= 3) return false;
      out.acts.push({ kind: "library", text: v.heading + " | " + v.text });
      return true;
    }
    case "check_garden": {
      const v = p.data as z.infer<typeof schemas.check_garden>;
      if (out.lookups.length >= 2) return false;
      out.lookups.push({ kind: "garden", ...(v.plant && { plant: v.plant }) });
      return true;
    }
    case "check_shop": {
      const v = p.data as z.infer<typeof schemas.check_shop>;
      if (out.lookups.length >= 2) return false;
      out.lookups.push({ kind: "shop", query: v.query, ...(v.max_dust !== undefined && { maxDust: v.max_dust }) });
      return true;
    }
    case "react": {
      const v = p.data as z.infer<typeof schemas.react>;
      if (out.acts.length) return false;
      out.acts.push({ kind: "react", text: v.reaction });
      return true;
    }
  }
  return false;
}

export type Sink = (name: string, args: unknown) => void;

/** Gathers streamed function calls. Some models send the whole call at once, others in pieces. */
export class ToolStream {
  private calls = new Map<string, { name: string; args: string }>();
  constructor(private sink?: Sink) {}
  chat(e: Record<string, unknown>) {
    const delta = (e.choices as { delta?: { tool_calls?: { index?: number; function?: { name?: string; arguments?: string } }[] } }[] | undefined)?.[0]?.delta;
    for (const [i, c] of (delta?.tool_calls ?? []).entries()) {
      const key = String(c.index ?? i);
      const had = this.calls.get(key) ?? { name: "", args: "" };
      had.name += c.function?.name ?? "";
      had.args += c.function?.arguments ?? "";
      this.calls.set(key, had);
    }
  }
  response(e: Record<string, unknown>) {
    type Item = { type?: string; id?: string; call_id?: string; name?: string; arguments?: string; status?: string };
    const put = (it: Item | undefined, fallback: string) => {
      if (it?.type !== "function_call" || it.status === "incomplete") return;
      this.calls.set(it.call_id ?? it.id ?? fallback, { name: it.name ?? "", args: it.arguments ?? "" });
    };
    if (e.type === "response.output_item.done") put(e.item as Item, String(e.output_index ?? this.calls.size));
    if (e.type === "response.completed") ((e.response as { output?: Item[] } | undefined)?.output ?? []).forEach((it, i) => put(it, String(i)));
  }
  done() {
    for (const c of this.calls.values()) this.sink?.(c.name, c.args);
    const n = this.calls.size;
    this.calls.clear();
    return n;
  }
}

/** Structured calls first, then any old-style markers a reply still has. */
export function mergeTools<T extends { notes: Jot[]; acts: { kind: string; text: string }[] }>(parsed: T, tools?: ToolResult): T {
  if (!tools) return parsed;
  const uniq = <X,>(xs: X[]) => xs.filter((x, i) => xs.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === i);
  return { ...parsed, notes: uniq([...tools.notes, ...parsed.notes]).slice(0, 5), acts: uniq([...tools.acts, ...parsed.acts]).slice(0, 3) };
}
