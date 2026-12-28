import { A_DAY, dayIn, neverOf, plainOrder, readPrompt, resetAfter, RESET_ZONE, wide, type Kind, type Made, type Order, type Quota, type Ratio, type Size, type Why } from "../lib/home/images";
import type { Ledger } from "../lib/home/images.server";

/**
 * The picture maker on a preview, where there's no key and no database. It draws a little scene itself, keeps the same count
 * a day, and fails on purpose if the prompt says "fail" or "refuse", so every card can be looked at.
 * To start a new day in practice: localStorage.removeItem("moon-practice-pictures")
 */
const KEY = "moon-practice-pictures";
const mine: Made[] = [];
let off = false;
const read = (): { day: string; "1k": number; "2k": number } => {
  const day = dayIn(RESET_ZONE, Date.now());
  try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; "1k": number; "2k": number } | null; if (k?.day === day) return k; } catch { /* A new one, then. */ }
  return { day, "1k": 0, "2k": 0 };
};
const quota = (): Quota => { const u = read(); return { remaining: { "1k": Math.max(0, A_DAY["1k"] - u["1k"]), "2k": Math.max(0, A_DAY["2k"] - u["2k"]) }, limits: A_DAY, resetAt: new Date(resetAfter(RESET_ZONE, Date.now())).toISOString(), free: false, paused: off }; };
const count = (s: Size, n: number) => { const u = read(); u[s] += n; try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* It just won't count. */ } };
const roll = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
function scene(prompt: string, size: Size, ratio: Ratio): Promise<Blob> {
  const r = wide(ratio);
  const long = size === "2k" ? 2048 : 1024;
  const c = document.createElement("canvas");
  c.width = r >= 1 ? long : Math.round(long * r);
  c.height = r >= 1 ? Math.round(long / r) : long;
  const [x, W, H, rnd] = [c.getContext("2d")!, c.width, c.height, roll(prompt)];
  const hue = rnd() * 360;
  const sky = x.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, `hsl(${hue} 55% 12%)`); sky.addColorStop(0.6, `hsl(${hue + 40} 55% 34%)`); sky.addColorStop(1, `hsl(${hue + 70} 75% 62%)`);
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i += 1) { x.fillStyle = `rgba(255,250,235,${rnd() * 0.9})`; x.beginPath(); x.arc(rnd() * W, rnd() * H * 0.6, (rnd() * 1.6 + 0.4) * (long / 1024), 0, 7); x.fill(); }
  const [mx, my, m] = [W * (0.25 + rnd() * 0.5), H * (0.2 + rnd() * 0.15), Math.min(W, H) * 0.12];
  const glow = x.createRadialGradient(mx, my, m * 0.5, mx, my, m * 4); glow.addColorStop(0, "rgba(255,240,200,.55)"); glow.addColorStop(1, "transparent"); x.fillStyle = glow; x.fillRect(0, 0, W, H);
  x.fillStyle = "#fff3cf"; x.beginPath(); x.arc(mx, my, m, 0, 7); x.fill();
  for (let k = 0; k < 4; k += 1) { x.fillStyle = `hsl(${hue + 20} 45% ${26 - k * 6}%)`; x.beginPath(); x.moveTo(0, H); let y = H * (0.55 + k * 0.1); x.lineTo(0, y); for (let i = 1; i <= 24; i += 1) { y += (rnd() - 0.5) * H * 0.07; x.lineTo((W * i) / 24, Math.min(H * 0.96, y)); } x.lineTo(W, H); x.fill(); }
  x.font = `700 ${Math.round(long / 34)}px "National Park",sans-serif`; x.fillStyle = "rgba(255,255,255,.72)"; x.fillText("practice", W * 0.04, H * 0.965);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("blank"))), "image/jpeg", 0.9));
}
/** What xAI does with a picture it's given, near enough to see how it feels: washes it in whatever colour they named. */
const TINTS: [RegExp, string][] = [[/\b(red|roj[oa]|rouge)\b/i, "#e0203a"], [/\b(blue|azul|bleue?)\b/i, "#2060ff"], [/\b(green|verde|verte?)\b/i, "#1fae4a"], [/\b(gold|yellow|dorado|amarill[oa]|jaune|dor[ée]e?)\b/i, "#ffc21a"], [/\b(purple|violet|morad[oa]|violette)\b/i, "#8a3aff"], [/\b(pink|ros[ae])\b/i, "#ff5aa8"], [/\b(sunset|orange|atardecer|coucher)\b/i, "#ff7a1a"], [/\b(night|dark|noche|nuit)\b/i, "#12123a"]];
async function rework(o: Order, url: string): Promise<Blob> {
  const img = await createImageBitmap(await (await fetch(url)).blob());
  const r = wide(o.ratio);
  const long = o.size === "2k" ? 2048 : 1024;
  const c = document.createElement("canvas");
  [c.width, c.height] = [r >= 1 ? long : Math.round(long * r), r >= 1 ? Math.round(long / r) : long];
  const [x, W, H] = [c.getContext("2d")!, c.width, c.height];
  if (o.kind !== "change") x.drawImage(await createImageBitmap(await scene(o.prompt || "sketch", o.size, o.ratio)), 0, 0);
  const k = (o.kind === "change" ? Math.max : Math.min)(W / img.width, H / img.height) * (o.kind === "change" ? 1 : 0.72);
  x.save();
  if (o.kind !== "change") { x.shadowColor = "rgba(0,0,10,.6)"; x.shadowBlur = W * 0.05; x.shadowOffsetY = W * 0.02; if (o.kind === "sketch") x.globalCompositeOperation = "multiply"; }
  x.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  x.restore();
  const t = TINTS.find(([w]) => w.test(o.prompt))?.[1];
  if (t) { x.globalCompositeOperation = "color"; x.globalAlpha = 0.72; x.fillStyle = t; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("blank"))), "image/jpeg", 0.9));
}
const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const practicePictures = {
  room: () => ({ on: true, quota: quota(), making: [], mine }),
  async fix(rough: string, start: Kind = "new") {
    await nap(1400);
    const idea = readPrompt(rough).replace(/[.\s]+$/, "");
    if (start === "change") return { ok: true as const, prompt: `${idea[0]?.toUpperCase() ?? ""}${idea.slice(1)}. Leave everything else as it is: the same subject, the same framing and the same light.` };
    return { ok: true as const, prompt: `${idea[0]?.toUpperCase() ?? ""}${idea.slice(1)}. Seen from low down and a little to one side, in warm lamplight against a deep blue evening, with a soft mist behind. Shot on a 35mm lens with a shallow focus, fine texture and gentle film grain.` };
  },
  /** Plays Tyrone when he's asked for a picture, since there's nobody thinking on a preview. */
  wish(said: string, photo?: string): { said: string; fire: Order } | null {
    if (/\bmake of (this|it|that)\b/i.test(said)) return null;
    const last = photo ? { photo, ratio: "1:1" as Ratio } : mine[0];
    if (last && (photo ? /\b(make|turn|change|add|put)\b/i : /^(now |ok(ay)? )?(make|turn|change|add|put)\b.*\b(it|him|her|them|that|a|the)\b/i).test(said) && !/\b(picture|drawing|painting|image) of\b/i.test(said)) return { said: "Back in the kiln it goes, partner.", fire: plainOrder({ prompt: said, kind: "change", refs: [last.photo], ratio: last.ratio }) };
    return /\b(make|draw|paint|create|generate|show)\b.*\b(picture|drawing|painting|image|photo|wallpaper|logo|poster)\b/i.test(said) || /^(draw|paint)\b/i.test(said) ? { said: "Lighting the kiln, partner. Stand back a touch.", fire: plainOrder({ prompt: said, ratio: /wallpaper|phone/i.test(said) ? "9:16" : "3:4" }) } : null;
  },
  pause(on: boolean) { off = on; },
  async make(a: Order & { key: string }, keep: (b: Blob) => string, where: (id: string) => string): Promise<{ photo?: string; why?: Why; error?: string; quota?: Quota }> {
    if (off) return { error: "paused", quota: quota() };
    if (!A_DAY[a.size]) a = { ...a, size: "1k" };
    if (!quota().remaining[a.size]) return { error: "limit", quota: quota() };
    count(a.size, 1);
    await nap(/\bfail|\brefuse/i.test(a.prompt) ? 3500 : 11_000);
    if (/\bfail|\brefuse/i.test(a.prompt) || (a.refs.length && neverOf(a.prompt))) { count(a.size, -1); return { why: /refuse/i.test(a.prompt) || (a.refs.length && neverOf(a.prompt)) ? "moderated" : "lost", quota: quota() }; }
    const photo = keep(a.refs[0] ? await rework(a, where(a.refs[0])).catch(() => scene(a.prompt, a.size, a.ratio)) : await scene(a.prompt, a.size, a.ratio));
    mine.unshift({ ...plainOrder(a), key: a.key, photo, at: new Date().toISOString() });
    return { photo, quota: quota() };
  },
  ledger: (): Ledger => ({ pictures: [{ size: "1k", made: 31 }, { size: "2k", made: 12 }], failed: 4, usd: 2.82, talk: [{ kind: "chat", n: 412, usd: 1.94 }, { kind: "campfire", n: 96, usd: 0.21 }, { kind: "fix", n: 38, usd: 0.05 }, { kind: "file", n: 17, usd: 0.23 }, { kind: "film", n: 9, usd: 0.41 }], films: [["wren", "9:16", 10, "done", "", "Aurora over the harbour, then MOON SQUAD in gold", 0.05], ["tuck", "16:9", 15, "failed", "lost", "A rocket made of toast", 0.02]].map(([u, shape, secs, state, why, brief, usd], i) => ({ u: String(u), shape: String(shape), secs: Number(secs), state: String(state), why: String(why), brief: String(brief), usd: Number(usd), ticks: undefined, at: new Date(Date.now() - (i + 1) * 7_100_000).toISOString() })), rows: [["maple_jo", "2k", "16:9", "done", "", "A porch at sunrise, frost on the rail, two mugs steaming", 0.08], ["tuck", "1k", "3:4", "failed", "moderated", "Something the picture people wouldn't draw", 0], ["wren", "1k", "1:1", "done", "", "A luna moth made of stained glass", 0.06]].map(([u, size, ratio, state, why, prompt, usd], i) => ({ u: String(u), size: size as Size, ratio: String(ratio), state: String(state), why: String(why), prompt: String(prompt), kind: (i === 1 ? "change" : "new") as Kind, usd: Number(usd), ticks: undefined, at: new Date(Date.now() - (i + 1) * 5_400_000).toISOString() })), team: ["maple_jo"], paused: off, store: { on: false, here: 48_000_000, there: 0, waiting: 0 } }),
};
