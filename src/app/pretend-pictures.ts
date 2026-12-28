import { A_DAY, dayIn, readPrompt, resetAfter, RESET_ZONE, wide, type Made, type Quota, type Ratio, type Size, type Why } from "../lib/home/images";
import type { Ledger } from "../lib/home/images.server";

/**
 * The picture maker on a preview, where there's no key and no database. It draws a little scene itself, keeps the same count
 * a day, and fails on purpose if the prompt says "fail" or "refuse", so every card can be looked at.
 * To start a new day in practice: localStorage.removeItem("moon-practice-pictures")
 */
const KEY = "moon-practice-pictures";
const mine: Made[] = [];
const read = (): { day: string; "1k": number; "2k": number } => {
  const day = dayIn(RESET_ZONE, Date.now());
  try { const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; "1k": number; "2k": number } | null; if (k?.day === day) return k; } catch { /* A new one, then. */ }
  return { day, "1k": 0, "2k": 0 };
};
const quota = (): Quota => { const u = read(); return { remaining: { "1k": Math.max(0, A_DAY["1k"] - u["1k"]), "2k": Math.max(0, A_DAY["2k"] - u["2k"]) }, limits: A_DAY, resetAt: new Date(resetAfter(RESET_ZONE, Date.now())).toISOString(), free: false }; };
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
const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export const practicePictures = {
  room: () => ({ on: true, quota: quota(), making: [], mine }),
  async fix(rough: string) {
    await nap(1400);
    const idea = readPrompt(rough).replace(/[.\s]+$/, "");
    return { ok: true as const, prompt: `${idea[0]?.toUpperCase() ?? ""}${idea.slice(1)}. Seen from low down and a little to one side, in warm lamplight against a deep blue evening, with a soft mist behind. Shot on a 35mm lens with a shallow focus, fine texture and gentle film grain.` };
  },
  async make(a: { key: string; prompt: string; size: Size; ratio: Ratio }, keep: (b: Blob) => string): Promise<{ photo?: string; why?: Why; error?: string; quota?: Quota }> {
    if (!quota().remaining[a.size]) return { error: "limit", quota: quota() };
    count(a.size, 1);
    await nap(/\bfail|\brefuse/i.test(a.prompt) ? 3500 : 11_000);
    if (/\bfail|\brefuse/i.test(a.prompt)) { count(a.size, -1); return { why: /refuse/i.test(a.prompt) ? "moderated" : "lost", quota: quota() }; }
    const photo = keep(await scene(a.prompt, a.size, a.ratio));
    mine.unshift({ key: a.key, prompt: a.prompt, size: a.size, ratio: a.ratio, photo, at: new Date().toISOString() });
    return { photo, quota: quota() };
  },
  ledger: (): Ledger => ({ pictures: [{ size: "1k", made: 31 }, { size: "2k", made: 12 }], failed: 4, usd: 2.82, talk: [{ kind: "chat", n: 412, usd: 1.94 }, { kind: "campfire", n: 96, usd: 0.21 }, { kind: "fix", n: 38, usd: 0.05 }], rows: [["maple_jo", "2k", "16:9", "done", "", "A porch at sunrise, frost on the rail, two mugs steaming", 0.08], ["tuck", "1k", "3:4", "failed", "moderated", "Something the picture people wouldn't draw", 0], ["wren", "1k", "1:1", "done", "", "A luna moth made of stained glass", 0.06]].map(([u, size, ratio, state, why, prompt, usd], i) => ({ u: String(u), size: size as Size, ratio: String(ratio), state: String(state), why: String(why), prompt: String(prompt), usd: Number(usd), ticks: undefined, at: new Date(Date.now() - (i + 1) * 5_400_000).toISOString() })), team: ["maple_jo"] }),
};
