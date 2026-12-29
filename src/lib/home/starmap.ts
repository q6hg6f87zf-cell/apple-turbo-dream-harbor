/**
 * The day's Star Map. One line, through every square, touching the numbered stars in order. It's worked out from the date alone,
 * so everybody gets the same one and nothing has to be stored. Weekends are bigger.
 */
export type StarMap = { day: string; size: number; /** Square numbers of the stars, in order. */ stars: number[]; /** Closed edges between two squares, as "low-high". */ walls: string[]; answer: number[] };
function dice(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export const beside = (a: number, b: number, n: number) => { const [ax, ay, bx, by] = [a % n, Math.floor(a / n), b % n, Math.floor(b / n)]; return Math.abs(ax - bx) + Math.abs(ay - by) === 1; };
export const edge = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
const near = (a: number, n: number) => [a - n, a + n, a - 1, a + 1].filter((b) => b >= 0 && b < n * n && beside(a, b, n));
/** Mondays are gentle, Sundays aren't. From New Year's Day 2027 every one's a size bigger, with fewer stars to go by. (Older days keep the map people solved.) */
const bigger = (day: string) => day >= "2027-01-01";
export const sizeOn = (day: string) => (bigger(day) ? [8, 6, 7, 7, 7, 7, 8] : [7, 5, 6, 6, 6, 6, 7])[new Date(`${day}T12:00:00Z`).getUTCDay()];
export function starMap(day: string): StarMap {
  const n = sizeOn(day);
  const r = dice(`star-map:${day}`);
  // Starts as a plain snake, then gets rewired from its ends until nobody could guess it was one.
  let path = Array.from({ length: n * n }, (_, i) => { const y = Math.floor(i / n); return y * n + (y % 2 ? n - 1 - (i % n) : i % n); });
  for (let k = 0; k < n * n * 40; k += 1) {
    if (r() < 0.5) path.reverse();
    const end = path[path.length - 1];
    const to = near(end, n).filter((b) => b !== path[path.length - 2]);
    const at = path.indexOf(to[Math.floor(r() * to.length)]);
    path = [...path.slice(0, at + 1), ...path.slice(at + 1).reverse()];
  }
  const many = n + (bigger(day) ? 0 : 2) + Math.floor(r() * 2);
  const stars = Array.from({ length: many }, (_, i) => {
    if (i === 0) return path[0];
    if (i === many - 1) return path[path.length - 1];
    const step = (path.length - 1) / (many - 1);
    return path[Math.round(i * step + (r() - 0.5) * step * 0.7)];
  });
  const used = new Set(path.slice(1).map((b, i) => edge(path[i], b)));
  const free: string[] = [];
  for (let a = 0; a < n * n; a += 1) for (const b of near(a, n)) if (a < b && !used.has(edge(a, b))) free.push(edge(a, b));
  const walls: string[] = [];
  while (walls.length < n - 1 && free.length) walls.push(free.splice(Math.floor(r() * free.length), 1)[0]);
  return { day, size: n, stars: [...new Set(stars)], walls, answer: path };
}
/** Any line that follows the rules wins. There can be more than one. */
export function solves(m: StarMap, path: unknown): boolean {
  if (!Array.isArray(path) || path.length !== m.size ** 2 || new Set(path).size !== path.length) return false;
  let next = 0;
  for (let i = 0; i < path.length; i += 1) {
    const a = path[i] as unknown;
    if (typeof a !== "number" || !Number.isInteger(a) || a < 0 || a >= path.length) return false;
    if (i && (!beside(path[i - 1] as number, a, m.size) || m.walls.includes(edge(path[i - 1] as number, a)))) return false;
    const s = m.stars.indexOf(a);
    if (s >= 0) { if (s !== next) return false; next += 1; }
  }
  return next === m.stars.length && path[0] === m.stars[0] && path[path.length - 1] === m.stars[m.stars.length - 1];
}
