import { boardBrief, drawerOf, liveOf, readBoard, START_BOARD, type Board, type Stamp, type Stuck } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import type { Bag } from "../lib/home/bag";
import type { Made } from "../lib/home/crafts";
import type { Stats } from "../lib/home/goods";
import type { Mini } from "../lib/home/shape";

/** The practice copy's boards: yours kept in this browser, and a different one for each of the made-up people. */
type Me = { u: string; name: string; mini: Mini; bag: Bag; stats: Stats };
type Folk = { u: string; name: string; mini: Mini };
const KEY = "moon-practice-wall";
const kept = (): { doc: unknown; rev: number } | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null") as { doc: unknown; rev: number } | null; } catch { return null; } };
const stuck = new Map<string, Stuck[]>();
const some = (u: string, folks: Folk[]): Stuck[] => { if (!stuck.has(u)) { const kinds: Stamp[] = ["heart", "wow", "moon", "maple", "boot", "fire"]; stuck.set(u, folks.filter((f) => f.u !== u).slice(0, 5).map((f, i) => ({ u: f.u, name: f.name, k: kinds[(i + u.length) % 6], at: Date.now() - (i + 1) * 3_700_000 }))); } return stuck.get(u)!; };
const M = (id: number, k: string, e = ""): Made => ({ id, k, seed: 9176 * (id + 3), at: 0, e });
const LOOKS: [Pick<Board, "base" | "edge" | "hold" | "lights">, Board["all"], Made[]][] = [
  [{ base: "chalk", edge: "vines", hold: "stars", lights: "bulbs" }, [
    { id: 1, k: "note", text: "The Friday Wall", paper: "none", c: "#ffffff", font: "Pacifico", ink: "gold", ic: "#ffc83a", x: 500, y: 190, s: 1.1, r: -0.03 },
    { id: 2, k: "bit", g: "made:1", x: 270, y: 470, s: 1.05, r: -0.06 }, { id: 3, k: "bit", g: "me", x: 720, y: 500, s: 1.1, r: 0.05 }, { id: 4, k: "bit", g: "made:2", x: 210, y: 860, s: 0.85, r: 0.03 },
    { id: 5, k: "note", text: "Cards at eight. Bring the good blanket.", paper: "ticket", c: "#ff9a9a", font: "Special Elite", ink: "pencil", ic: "#3a1020", x: 640, y: 830, s: 0.95, r: 0.05 },
    { id: 6, k: "bit", g: "keep:village", x: 850, y: 1080, s: 0.9, r: 0.1 }, { id: 7, k: "bit", g: "live:streak", x: 500, y: 1080, s: 0.85, r: -0.05 },
    { id: 8, k: "line", ink: "chalk", c: "#9ae8ff", w: 12, p: [80, 1190, 200, 1150, 330, 1195, 470, 1150, 610, 1195, 750, 1150, 900, 1190] }, { id: 9, k: "bit", g: "made:3", x: 210, y: 1100, s: 0.62, r: -0.04 },
  ], [M(1, "crayon"), M(2, "medal"), M(3, "flake")]],
  [{ base: "sky", edge: "neon", hold: "moons", lights: "none" }, [
    { id: 1, k: "note", text: "up late again", paper: "none", c: "#ffffff", font: "Righteous", ink: "neon", ic: "#39d8ff", x: 460, y: 170, s: 0.95, r: -0.04 },
    { id: 2, k: "bit", g: "made:1", x: 280, y: 480, s: 1.05, r: -0.05 }, { id: 3, k: "bit", g: "critter:aurora-moth", x: 720, y: 460, s: 1.25, r: 0.1 }, { id: 4, k: "note", text: "Sixteen sunrises a night, and nobody to nudge", paper: "moon", c: "#1b1650", font: "Caveat", ink: "pencil", ic: "#ffe9b8", x: 690, y: 850, s: 0.95, r: 0.04 },
    { id: 5, k: "bit", g: "made:2", x: 250, y: 880, s: 0.95, r: 0.05 }, { id: 6, k: "bit", g: "keep:station", x: 470, y: 1100, s: 0.85, r: 0 }, { id: 7, k: "bit", g: "me", x: 200, y: 1130, s: 0.6, r: -0.08 },
  ], [M(1, "strings"), M(2, "portrait", "great-horned-owl")]],
  [{ base: "linen", edge: "gilt", hold: "wax", lights: "lanterns" }, [
    { id: 1, k: "bit", g: "made:1", x: 500, y: 470, s: 1.25, r: 0.02 }, { id: 2, k: "bit", g: "card:lake-1", x: 230, y: 830, s: 0.9, r: -0.08 }, { id: 3, k: "bit", g: "made:2", x: 760, y: 840, s: 0.85, r: 0.06 }, { id: 4, k: "note", text: "Nobody's touching my socks", paper: "kraft", c: "#c79a66", font: "Grandstander", ink: "marker", ic: "#c0283a", x: 470, y: 1060, s: 0.95, r: -0.03 }, { id: 5, k: "bit", g: "patch:lake", x: 850, y: 1130, s: 0.8, r: 0 }, { id: 6, k: "bit", g: "made:3", x: 170, y: 1100, s: 0.7, r: 0.1 }, { id: 7, k: "bit", g: "critter:creek-otter", x: 170, y: 420, s: 0.9, r: -0.08 }, { id: 8, k: "bit", g: "live:letters", x: 850, y: 420, s: 0.75, r: 0.06 },
  ], [M(1, "wanted"), M(2, "pressed"), M(3, "rock")]],
];
export function wallOf(who: string, me: Me, folks: Folk[]): Wall | null {
  if (!who || who === me.u) {
    const k = kept();
    const board = readBoard(k?.doc, drawerOf(me.bag, me.stats));
    return { u: me.u, name: me.name, me: true, board, fresh: !k, rev: k?.rev ?? 0, made: me.bag.made, live: liveOf(me.bag, me.stats.lives), mini: me.mini, stuck: some(me.u, folks), mine: "" };
  }
  const i = folks.findIndex((f) => f.u === who);
  if (i < 0) return null;
  const [look, all, made] = LOOKS[i % LOOKS.length];
  const s = some(who, folks);
  return { u: who, name: folks[i].name, me: false, board: { ...look, all }, fresh: false, rev: 1, made, live: { critters: 9 + (i * 5) % 20, letters: i % 12, lives: 14 + i * 9, streak: 3 + i * 4, level: 2 + i, trips: 5 + i * 3 }, mini: folks[i].mini, stuck: s, mine: s.find((x) => x.u === me.u)?.k ?? "" };
}
export function onWall(b: Record<string, unknown>, me: Me, folks: Folk[]): { ok: true; rev?: number; board?: Board } | { ok: false; error: string } {
  if (b.do === "save") {
    const k = kept();
    if ((k?.rev ?? 0) !== b.rev) return { ok: false, error: "old" };
    const board = readBoard(b.board, drawerOf(me.bag, me.stats));
    try { localStorage.setItem(KEY, JSON.stringify({ doc: board, rev: (k?.rev ?? 0) + 1 })); } catch { return { ok: false, error: "too much" }; }
    return { ok: true, rev: (k?.rev ?? 0) + 1, board };
  }
  const who = String(b.who);
  if (b.do === "stick") { const s = some(who, folks).filter((x) => x.u !== me.u); stuck.set(who, b.stamp ? [{ u: me.u, name: me.name, k: b.stamp as Stamp, at: Date.now() }, ...s] : s); return { ok: true }; }
  if (b.do === "unstick") { stuck.set(me.u, some(me.u, folks).filter((x) => x.u !== who)); return { ok: true }; }
  return { ok: true };
}
/** What Tyrone's told about it in practice, the same words the real one gets. */
export const wallNote = (me: Me, folks: Folk[]) => { const w = wallOf("", me, folks)!; return boardBrief(w.board ?? START_BOARD, { made: w.made }, w.stuck); };
