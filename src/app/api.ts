import { countryName } from "../lib/home/places";
import { MADE_UP, madeUpTie } from "./made-up";
import { pretend, STANDING } from "./pretend";
import type { Act, Bag, Facts, Gave } from "../lib/home/bag";
import type { Fire, Mark } from "../lib/home/fire";
import { PART, type Ring } from "../lib/home/rings";
import type { Board, Category, Period } from "../lib/squad/contract";
import { dress, EMPTY_LOOK, EMPTY_MINI, EMPTY_PROFILE, editProfile, missing, readDoor, readLook, readNote, readProfile, type Folk, type Home, type Look, type Note, type Page, type Profile, type Thread, type Tie, type Turn, type World } from "../lib/home/shape";

/**
 * How the page talks to the site. On a preview build there are no accounts to talk to, so the same calls
 * play out in this browser instead ("practice"): you can walk through everything, and nothing leaves the device.
 */
export type Reply = { ok: true; [k: string]: unknown } | { ok: false; error: string; field?: string };
let practice = false;

async function call(path: string, body?: object): Promise<Reply> {
  try {
    const r = await fetch(`/api/home/${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
    const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ...data, ok: true } : { ok: false, error: String(data.error ?? "unavailable"), field: data.field as string | undefined };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function loadHome(): Promise<Home | null> {
  const r = await call("me");
  if (!r.ok) return null;
  const home = r as unknown as Home;
  if (home.state === "guest" && home.practice) {
    practice = true;
    return stage.home();
  }
  return home;
}
export const isPractice = () => practice;
export const door = (body: { do: "join" | "enter" | "recover" | "leave"; email?: string; username?: string; password?: string; key?: string; keep?: boolean }) => (practice ? stage.door(body) : call("door", body));
export const change = (body: object) => (practice ? stage.change(body as Record<string, unknown>) : call("me", body));
export async function getPage(who: string): Promise<Page | null> {
  if (who === "tyrone") return TYRONE;
  if (practice) return stage.page(who);
  const r = await call(`page?who=${encodeURIComponent(who)}`);
  return r.ok ? (r.page as Page) : null;
}
export async function getFolks(find: string): Promise<Folk[] | null> {
  const ty = !find || "tyrone".includes(find.toLowerCase()) ? [{ username: "tyrone", name: "Tyrone", country: "", mini: EMPTY_MINI, sky: TYRONE.look.sky, ink: TYRONE.look.ink, owner: false } satisfies Folk] : [];
  if (practice) return [...stage.folks(), ...ty];
  const r = await call(`page?find=${encodeURIComponent(find)}`);
  return r.ok ? [...(r.folks as Folk[]), ...ty] : null;
}
export const onPage = (body: object) => (practice ? stage.onPage(body as Record<string, unknown>) : call("page", body));
/** Where to find somebody's picture. In practice there's only yours, and it's kept right here. */
export const faceOf = (username: string, face?: string) => (!face ? "" : face.startsWith("data:") ? face : `/api/home/face?who=${encodeURIComponent(username)}&v=${face}`);
export const saveFace = async (face: string): Promise<Reply> => (practice ? stage.face(face) : call("face", { face }));
export const dropFace = async (): Promise<Reply> => (practice ? stage.face("") : call("face", { drop: true }));
export const flagFace = (who: string): Promise<Reply> => (practice ? Promise.resolve({ ok: true }) : call("face", { flag: who }));

export async function getWorld(): Promise<World | null> {
  if (practice) return stage.world();
  const r = await call("world");
  return r.ok ? (r as unknown as World) : null;
}
export async function getTie(who: string): Promise<Tie | null> {
  if (practice) return madeUpTie(who, stage.world().dots.find((d) => d.me));
  const r = await call(`world?who=${encodeURIComponent(who)}`);
  return r.ok ? (r.tie as Tie) : null;
}

// ---- Moon Club, the arcade and the shop ----
export type Club = { bag: Bag; facts: Facts; /** The newest thing said at the campfire. */ said: number };
export type Done = { ok: true; bag: Bag; gave: Gave } | { ok: false; error: string };
export async function getClub(): Promise<Club | null> {
  if (practice) return pretend.club();
  const r = await call("club");
  return r.ok ? (r as unknown as Club) : null;
}
export const club = (act: Act): Promise<Done> => (practice ? pretend.act(act) : (call("club", act) as Promise<Done>));
export const startGame = (game: "run" | "trail"): Promise<Reply> => (practice ? Promise.resolve({ ok: true }) : call("club", { do: "start", game }));
export const endGame = (game: "run" | "trail", score: number): Promise<Done> => (practice ? pretend.act({ do: "game", game, score }) : (call("club", { do: "end", game, score }) as Promise<Done>));

// ---- standings ----
export async function getBoard(period: Period, category: Category, signal: AbortSignal): Promise<Board | null> {
  if (practice) return pretend.board(period, category);
  const r = await fetch(`/api/squad/board?period=${period}&category=${category}`, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { board: Board | null }).board;
}

// ---- the campfire ----
export async function getFire(q: { after?: number; before?: number } = {}): Promise<Fire | null> {
  if (practice) return pretend.fire();
  const r = await call(`fire?${q.after !== undefined ? `after=${q.after}` : q.before !== undefined ? `before=${q.before}` : ""}`);
  return r.ok ? (r as unknown as Fire) : null;
}
export const fire = (body: { do: "say"; text: string; to: number | null } | { do: "wake" | "drop" | "flag"; id: number } | { do: "mark"; id: number; mark: Mark; on: boolean }): Promise<Reply> => (practice ? pretend.onFire(body) : call("fire", body));

// ---- rings ----
export async function getRings(): Promise<Ring[] | null> {
  if (practice) return pretend.rings();
  const r = await call("ring");
  return r.ok ? (r.rings as Ring[]) : null;
}
export const ring = (body: object): Promise<Reply> => (practice ? pretend.onRing(body as Record<string, unknown>) : call("ring", body));
export const ringThumb = (r: Ring) => (r.shipped ? `/rings/${r.id}-s.webp` : practice ? pretend.ringUrl(r.id) : `/api/home/ring?id=${r.id}`);
const files = new Map<string, Promise<Blob>>();
/** The file Brent uploaded, bit for bit. It's put back together here and checked against its fingerprint before anybody sees it. */
export function ringFile(r: Ring): Promise<Blob> {
  let f = files.get(r.id);
  if (!f) {
    f = (async () => {
      const get = async (url: string) => { const a = await fetch(url); if (!a.ok) throw new Error(String(a.status)); return a.arrayBuffer(); };
      const whole = practice && !r.shipped ? pretend.ringBlob(r.id) : null;
      const bits = whole ? [await whole.arrayBuffer()] : r.shipped ? [await get(`/rings/${r.id}.webp`)] : await Promise.all(Array.from({ length: Math.ceil(r.bytes / PART) }, (_, n) => get(`/api/home/ring?id=${r.id}&part=${n}`)));
      const blob = new Blob(bits, { type: r.mime });
      if ((await shaOf(blob)) !== r.sha) throw new Error("changed on the way");
      return blob;
    })();
    f.catch(() => files.delete(r.id));
    files.set(r.id, f);
  }
  return f;
}
export const shaOf = async (b: Blob) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Asks the site to go and listen for Brent. It says no by itself if somebody already is. */
export const listen = (now = false) => (practice ? Promise.resolve() : fetch("/api/live/listen", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ now }) }).then(() => undefined, () => undefined));

// ---- Tyrone ----
export async function getThreads(): Promise<{ threads: Thread[]; awake: boolean } | null> {
  if (practice) return { threads: [], awake: false };
  const r = await call("talk");
  return r.ok ? (r as unknown as { threads: Thread[]; awake: boolean }) : null;
}
export async function getThread(id: string): Promise<Turn[] | null> {
  const r = await call(`talk?id=${id}`);
  return r.ok ? (r.turns as Turn[]) : null;
}
export const forgetThread = (id: string | "all") => (practice ? Promise.resolve({ ok: true } as Reply) : call("talk", { forget: id }));
/** Says something to him. `onWords` runs as his answer comes in. */
export async function ask(text: string, id: string | null, onWords: (t: string) => void, signal: AbortSignal): Promise<{ id: string | null; error?: string }> {
  if (practice) return { id: null, error: "practice" };
  let kept: string | null = id;
  let error: string | undefined;
  try {
    const r = await fetch("/api/home/talk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, id }), signal });
    if (!r.ok || !r.body) return { id, error: String(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "unavailable") };
    const reader = r.body.getReader();
    const utf = new TextDecoder();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rest += utf.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop() ?? "";
      for (const l of lines) {
        const m = JSON.parse(l) as { t?: string; id?: string | null; error?: string };
        if (m.t) onWords(m.t);
        if (m.id !== undefined) kept = m.id;
        if (m.error) error = m.error;
      }
    }
  } catch {
    if (!signal.aborted) error = "unavailable";
  }
  return { id: kept, error };
}
export const alerts = (body?: object): Promise<Reply> => (practice ? Promise.resolve({ ok: false, error: "practice" }) : call("alerts", body));
export const desk = (body?: object): Promise<Reply> => (practice ? pretend.desk(body as Record<string, unknown> | undefined) : call("desk", body));

/** Tyrone keeps a page too. It doubles as an example of what a page can be. */
export const TYRONE: Page = {
  username: "tyrone", name: "Tyrone", owner: false, me: false, from: { country: "", region: "The porch", city: "" }, links: {}, standing: null, starKey: "tyrone-t0888", fives: 0, fived: true, notes: [], since: "2026-04-01T00:00:00.000Z",
  look: {
    ...EMPTY_LOOK,
    sky: "ember", ink: "gold", pet: "alley-fox", motto: "Bolted to one wheel. Doing fine.", song: "Guy Clark, on anything that spins",
    about: "Name's Tyrone. I run the porch, keep the ledger and remember who shows up. Brent built me. I've forgiven him. Knock any time, partner.",
    stickers: [
      { k: "porch-chair", x: 20, y: 72, s: 1.5, r: 0, f: false }, { k: "rain-barrel", x: 88, y: 74, s: 1.3, r: 0, f: false }, { k: "brass-lantern", x: 72, y: 34, s: 1.1, r: 6, f: false },
      { k: "alley-fox", x: 44, y: 80, s: 1.2, r: 0, f: false }, { k: "field-gauge", x: 28, y: 28, s: 0.8, r: -10, f: false }, { k: "great-horned-owl", x: 9, y: 34, s: 0.9, r: 0, f: true },
    ],
  },
};

/** Near enough for a practice run. The real map works it out on the server. */
const HOMES: Record<string, [number, number]> = { CA: [54.6, -115.4], US: [39.2, -96.6], GB: [52.9, -1.4], IE: [53.2, -7.9], AU: [-27.2, 133.4], BR: [-14.4, -51.9], NZ: [-39.8, 175.2], ZA: [-29.4, 24.7], DE: [50.9, 10.1], PH: [13.7, 122.4] };
export type Kept = { owner?: boolean; bag?: unknown; username: string; email: string; profile: Profile; look: Look; met: boolean; in: boolean; hidden: boolean; notes: Note[]; face?: string };
export const stage = {
  read(): Kept | null {
    try {
      const k = JSON.parse(localStorage.getItem("moon-practice") ?? "null") as Kept | null;
      return k && { ...k, profile: readProfile(k.profile), look: readLook(k.look) };
    } catch {
      return null;
    }
  },
  write(k: Kept | null) {
    try {
      if (k) localStorage.setItem("moon-practice", JSON.stringify(k));
      else localStorage.removeItem("moon-practice");
    } catch {
      // Private browsing: practice lasts until the page closes.
    }
  },
  home(): Home {
    const k = stage.read();
    if (!k?.in) return { state: "guest", practice: true };
    return k.met ? { state: "in", username: k.username, owner: Boolean(k.owner), profile: k.profile, look: k.look, hidden: k.hidden, discord: false, face: k.face, claim: "PR4C71", starKey: `practice-${k.username}`, standing: STANDING, memories: [] } : { state: "new", username: k.username, profile: k.profile };
  },
  async door(b: { do: string; email?: string; username?: string; password?: string }): Promise<Reply> {
    const d = readDoor(b);
    const k = stage.read();
    if (b.do === "leave") {
      if (k) stage.write({ ...k, in: false });
      return { ok: true };
    }
    if (b.do === "join") {
      for (const f of ["email", "username", "password"] as const) if (!d[f]) return { ok: false, error: f };
      stage.write({ username: d.username, email: d.email, profile: EMPTY_PROFILE, look: EMPTY_LOOK, met: false, in: true, hidden: false, notes: [] });
      return { ok: true, key: "PRAC-TICE-ONLY-KEY2" };
    }
    if (!k || (k.email !== d.email && k.username !== readDoor({ username: b.email }).username)) return { ok: false, error: "no match" };
    stage.write({ ...k, in: true });
    return { ok: true };
  },
  async change(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    if (b.leave) stage.write(null);
    else if ("profile" in b) {
      const r = editProfile(k.profile, b.profile);
      if (!r.ok) return { ok: false, error: "check", field: r.field };
      stage.write({ ...k, profile: r.value });
    } else if (b.done) {
      const gap = missing(k.profile);
      if (gap) return { ok: false, error: "check", field: gap };
      stage.write({ ...k, met: true });
    } else if ("look" in b) stage.write({ ...k, look: dress(readLook(b.look), pretend.stats()) });
    else if ("owner" in b) stage.write({ ...k, owner: Boolean(b.owner) });
    else if (typeof b.hidden === "boolean") stage.write({ ...k, hidden: b.hidden });
    else return { ok: false, error: "practice" };
    return { ok: true };
  },
  page(who: string): Page | null {
    const k = stage.read();
    const m = MADE_UP.find((x) => x.dot.u === who)?.dot;
    if (m) return { username: m.u, name: m.name, owner: m.owner, me: false, look: { ...EMPTY_LOOK, ink: m.ink, mini: m.mini, about: "Made up, so you can see what a porch looks like." }, from: { country: "", region: m.where, city: "" }, links: {}, standing: { ...STANDING, points: 640 }, starKey: m.u, fives: 3, fived: false, notes: [], since: "2026-12-01T00:00:00.000Z" };
    if (!k?.met || k.username !== who) return null;
    const p = k.profile;
    const links: Page["links"] = {};
    for (const s of p.show) {
      const v = s === "tiktok" || s === "snapchat" || s === "instagram" || s === "x" ? p[s] : s === "region" || s === "city" ? "" : p.games[s];
      if (v && s !== "region" && s !== "city") links[s] = v;
    }
    return { username: k.username, name: p.callName, owner: Boolean(k.owner), me: true, face: k.look.show === "photo" ? k.face : undefined, look: k.look, from: { country: p.country, region: p.show.includes("region") ? p.region : "", city: p.show.includes("city") ? p.city : "" }, links, standing: STANDING, starKey: `practice-${k.username}`, fives: 0, fived: false, notes: k.notes, since: new Date().toISOString() };
  },
  async face(face: string): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    stage.write({ ...k, face: face || undefined });
    return stage.read()?.face === (face || undefined) ? { ok: true } : { ok: false, error: "full" };
  },
  world(): World {
    const k = stage.read();
    const p = k?.profile;
    const at = p?.map === "on" ? HOMES[p.country] ?? [54, -115] : null;
    const me = k && p && at ? [{ u: k.username, name: p.callName, lat: at[0], lon: at[1], where: [p.show.includes("region") && p.region, p.country && countryName(p.country)].filter(Boolean).join(", "), ink: k.look.ink, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, owner: false, me: true }] : [];
    const n = me.length;
    return { dots: [...me, ...MADE_UP.map((m) => m.dot)], ties: [...(n ? MADE_UP.flatMap((m, i) => (m.w ? [[0, i + n, m.w] as [number, number, number]] : [])) : []), ...MADE_UP.flatMap((m, i) => m.with.map(([j, w]) => [i + n, j + n, w] as [number, number, number]))], off: 3 };
  },
  folks(): Folk[] {
    const k = stage.read();
    return k?.met ? [{ username: k.username, face: k.look.show === "photo" ? k.face : undefined, name: k.profile.callName, country: k.profile.country, mini: k.look.mini, sky: k.look.sky, ink: k.look.ink, owner: Boolean(k.owner) }, ...MADE_UP.slice(1).map((m) => ({ username: m.dot.u, name: m.dot.name, country: "", mini: m.dot.mini, sky: "aurora" as const, ink: m.dot.ink, owner: false }))] : [];
  },
  async onPage(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const text = readNote(b.text);
    if (b.do === "note" && !text) return { ok: false, error: "text" };
    if (b.do === "note") stage.write({ ...k, notes: [{ id: String(Date.now()), from: k.username, name: k.profile.callName, mini: k.look.mini, body: text, at: new Date().toISOString(), mine: true }, ...k.notes] });
    if (b.do === "drop") stage.write({ ...k, notes: k.notes.filter((n) => n.id !== b.id) });
    return { ok: true };
  },
};
