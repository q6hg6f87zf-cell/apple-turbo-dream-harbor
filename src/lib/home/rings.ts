import { tidy } from "./shape";

/** A profile ring, as Brent uploaded it. */
export type Ring = {
  id: string;
  name: string;
  about: string;
  /** The set it belongs to, such as "Christmas 2026". Empty is fine. */
  shelf: string;
  mime: "image/png" | "image/webp";
  side: number;
  bytes: number;
  sha: string;
  /** Radius of the clear middle and how far the art reaches, as percents of the side. */
  open: number;
  reach: number;
  shipped: boolean;
  retired: boolean;
};
/** One piece of a file: a server here can't take or send much more than 4 MB at a time. */
export const PART = 2_700_000;
export const RING_MOST = 40 * 1024 * 1024;
export const MIN_SIDE = 512;
export const MAX_SIDE = 4096;
export function readRing(v: unknown): Omit<Ring, "id" | "shipped" | "retired"> | null {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown, lo: number, hi: number) => (typeof x === "number" && x >= lo && x <= hi ? x : null);
  const [side, bytes, open, reach] = [n(r.side, MIN_SIDE, MAX_SIDE), n(r.bytes, 100, RING_MOST), n(r.open, 5, 49.9), n(r.reach, 5, 50)];
  const name = tidy(r.name, 40);
  const mime = r.mime === "image/png" || r.mime === "image/webp" ? r.mime : null;
  if (!name || !mime || !side || !bytes || !open || !reach || typeof r.sha !== "string" || !/^[0-9a-f]{64}$/.test(r.sha)) return null;
  return { name, mime, side: Math.trunc(side), bytes: Math.trunc(bytes), open, reach: Math.max(reach, open), sha: r.sha, about: tidy(r.about, 400), shelf: tidy(r.shelf, 40) };
}
