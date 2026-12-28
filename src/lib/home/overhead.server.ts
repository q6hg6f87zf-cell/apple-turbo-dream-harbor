import atlas from "./atlas.json";
import { countryName } from "./places";
import type { Profile } from "./shape";

const A = atlas as unknown as { c: Record<string, [number, number]>; r: Record<string, Record<string, [number, number]>>; t: Record<string, Record<string, [number, number]>> };
const plain = (s: string) => s.normalize("NFKD").replace(/[^a-z0-9]/gi, "").toLowerCase();
/** What sky they're under: as near as their town, for nobody's eyes but theirs. */
export function overhead(p: Profile): { lat: number; lon: number; name: string } | null {
  const town = A.t[p.country]?.[plain(p.city.split(",")[0])];
  const region = A.r[p.country]?.[p.region];
  const at = town ?? region ?? A.c[p.country];
  return at ? { lat: Math.round(at[0] * 10) / 10, lon: Math.round(at[1] * 10) / 10, name: town ? p.city.split(",")[0].trim() : region ? p.region : countryName(p.country) } : null;
}
