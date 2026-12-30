import atlas from "./atlas.json";
import { countryName, REGIONS } from "./places";
import type { Profile } from "./shape";
import shapes from "./shapes.json";

/**
 * Where somebody's light sits on the world map. There are only two ways:
 *
 * - They pinned it. Then it's on their real spot, to about a kilometre.
 * - They didn't. Then it's a random spot in the state or country they show, and it has nothing to do with where they
 *   really are. Not their town, not near it. The same spot every time, so it can't be worked out from watching it move.
 */
const A = atlas as unknown as { c: Record<string, [number, number]>; r: Record<string, Record<string, [number, number]>> };
/**
 * The dry ground of every state and country, in squares: how big a square is in degrees, then rows of [row, first, how many...],
 * each square whole and well inside the border. Worked out from the globe's own border lines and its water.
 */
type Shape = [size: number, rows: number[][]];
const S = shapes as unknown as { c: Record<string, Shape>; r: Record<string, Record<string, Shape>> };
const two = (n: number) => Math.round(n * 100) / 100;

/** A spot inside a shape, picked by three numbers from 0 to 1. Every bit of ground has the same chance. */
export function inside([size, rows]: Shape, [u, v, w]: [number, number, number]): { lat: number; lon: number } {
  const wide = rows.map((r) => { let n = 0; for (let i = 2; i < r.length; i += 2) n += r[i]; return n * Math.cos(((r[0] + 0.5) * size * Math.PI) / 180); });
  let left = u * wide.reduce((a, b) => a + b, 0);
  let at = 0;
  while (at < rows.length - 1 && left >= wide[at]) { left -= wide[at]; at += 1; }
  const row = rows[at];
  let along = Math.min(0.999999, left / wide[at]) * row.reduce((n, x, i) => (i > 1 && i % 2 === 0 ? n + x : n), 0);
  let i = 1;
  while (i < row.length - 2 && along >= row[i + 1]) { along -= row[i + 1]; i += 2; }
  // `v` is how far up the square, and `w` how far across, in place of what's left over from picking it.
  return { lat: two((row[0] + 0.05 + v * 0.9) * size), lon: two((row[i] + Math.floor(along) + 0.05 + w * 0.9) * size) };
}
/** The state or country a light shows. Somebody who keeps their region to themselves only ever shows their country. */
export const areaOf = (p: Profile) => (p.show.includes("region") && p.region ? p.region : countryName(p.country));
export type Light = { lat: number; lon: number; /** In words, with nothing they haven't chosen to show. */ where: string; area: string; pinned: boolean };
export function lightOf(p: Profile, dice: [number, number, number]): Light | null {
  if (!A.c[p.country]) return null;
  const region = p.show.includes("region") && p.region ? p.region : "";
  const area = areaOf(p);
  const wide = region ? `${region}, ${countryName(p.country)}` : countryName(p.country);
  if (p.pin) return { lat: p.pin.lat, lon: p.pin.lon, where: p.show.includes("city") && p.city ? `${p.city}, ${wide}` : wide, area, pinned: true };
  const known = REGIONS[p.country]?.includes(region) ? region : "";
  const shape = known ? S.r[p.country]?.[known] : S.c[p.country];
  // An island too small for the picture: the middle of it, near enough.
  const [lat, lon] = (known && A.r[p.country]?.[known]) || A.c[p.country];
  const at = shape ? inside(shape, dice) : { lat: two(lat + (dice[1] - 0.5) * 0.06), lon: two(lon + (dice[2] - 0.5) * 0.06) };
  return { ...at, where: wide, area, pinned: false };
}
