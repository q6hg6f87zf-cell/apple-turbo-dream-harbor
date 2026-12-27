import { createHash, createHmac } from "node:crypto";
import { env } from "@/lib/env.server";

/**
 * Where episodes live: a private bucket (Cloudflare R2, or anything that speaks S3). Videos go straight from Brent's phone to the
 * bucket and straight from the bucket to whoever's watching, on links that run out, so they never pass through this server.
 */
export type Bucket = { at: string; name: string; key: string; secret: string; region: string };
export function bucket(): Bucket | null {
  const id = env("R2_ACCOUNT_ID");
  const b = { at: env("VIDEO_ENDPOINT") || (id ? `https://${id}.r2.cloudflarestorage.com` : ""), name: env("R2_BUCKET") || "", key: env("R2_ACCESS_KEY_ID") || "", secret: env("R2_SECRET_ACCESS_KEY") || "", region: env("VIDEO_REGION") || "auto" };
  return b.at && b.name && b.key && b.secret ? b : null;
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const mac = (k: string | Buffer, s: string) => createHmac("sha256", k).update(s).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
/** An S3 link that works for a while and then doesn't (Signature Version 4, signed in the address). */
export function link(b: Bucket, method: string, path: string, seconds: number, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const host = new URL(b.at).host;
  const where = `/${enc(b.name)}${path ? `/${path.split("/").map(enc).join("/")}` : ""}`;
  const scope = `${day}/${b.region}/s3/aws4_request`;
  const q = [["X-Amz-Algorithm", "AWS4-HMAC-SHA256"], ["X-Amz-Credential", `${b.key}/${scope}`], ["X-Amz-Date", stamp], ["X-Amz-Expires", String(seconds)], ["X-Amz-SignedHeaders", "host"]].map(([k, v]) => `${enc(k)}=${enc(v)}`).sort().join("&");
  const ask = [method, where, q, `host:${host}\n`, "host", "UNSIGNED-PAYLOAD"].join("\n");
  const key = mac(mac(mac(mac(`AWS4${b.secret}`, day), b.region), "s3"), "aws4_request");
  return `${b.at}${where}?${q}&X-Amz-Signature=${mac(key, ["AWS4-HMAC-SHA256", stamp, scope, hash(ask)].join("\n")).toString("hex")}`;
}
export async function there(b: Bucket, path: string, send: typeof fetch = fetch): Promise<boolean> {
  try { return (await send(link(b, "HEAD", path, 60), { method: "HEAD", signal: AbortSignal.timeout(8000) })).ok; } catch { return false; }
}
export async function scrap(b: Bucket, path: string, send: typeof fetch = fetch) {
  try { await send(link(b, "DELETE", path, 60), { method: "DELETE", signal: AbortSignal.timeout(8000) }); } catch { /* It just stays there. */ }
}
