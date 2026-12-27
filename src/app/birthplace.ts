import { countryName } from "../lib/home/places";

/** Finding where somebody was born, and which clock was on the wall. The list is only fetched when somebody asks. */
type Atlas = { c: Record<string, [number, number]>; t: Record<string, Record<string, [number, number]>> };
const plain = (s: string) => s.normalize("NFKD").replace(/[^a-z0-9]/gi, "").toLowerCase();
const far = (a: [number, number], b: [number, number]) => { const k = Math.PI / 180; return Math.hypot(a[0] - b[0], (((a[1] - b[1] + 540) % 360) - 180) * Math.cos(a[0] * k)); };
export const zones = () => { try { return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone").filter((z) => z.includes("/") && !z.startsWith("Etc/")); } catch { return []; } };
export const zoneName = (z: string) => z.split("/").slice(1).join(", ").replace(/_/g, " ");
export async function findPlace(town: string, country: string): Promise<{ lat: number; lon: number; tz: string; place: string } | null> {
  const A = (await import("../lib/home/atlas.json")).default as unknown as Atlas;
  const at = A.t[country]?.[plain(town.split(",")[0])];
  if (!at) return null;
  let best = "";
  let near = 1e9;
  for (const z of zones()) {
    const key = plain(z.split("/").at(-1)!);
    // The clock city in the same country wins; next door only counts when there isn't one.
    for (const c of A.t[country]?.[key] ? [country] : Object.keys(A.t).filter((k) => A.t[k][key])) {
      const d = far(at, A.t[c][key]) + (c === country ? 0 : 12);
      if (d < near) [near, best] = [d, z];
    }
  }
  return { lat: at[0], lon: at[1], tz: best || Intl.DateTimeFormat().resolvedOptions().timeZone, place: `${town.trim()}, ${countryName(country)}` };
}
