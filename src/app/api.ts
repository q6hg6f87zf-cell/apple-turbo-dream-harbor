import { countryName } from "../lib/home/places";
import { MADE_UP, madeUpTie } from "./made-up";
import { EMPTY_LOOK, EMPTY_PROFILE, editProfile, missing, readDoor, readLook, readNote, readProfile, type Folk, type Home, type Look, type Note, type Page, type Profile, type Thread, type Tie, type Turn, type World } from "../lib/home/shape";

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
export const door = (body: { do: "join" | "enter" | "recover" | "leave"; email?: string; username?: string; password?: string; key?: string }) => (practice ? stage.door(body) : call("door", body));
export const change = (body: object) => (practice ? stage.change(body as Record<string, unknown>) : call("me", body));
export async function getPage(who: string): Promise<Page | null> {
  if (who === "tyrone") return TYRONE;
  if (practice) return stage.page(who);
  const r = await call(`page?who=${encodeURIComponent(who)}`);
  return r.ok ? (r.page as Page) : null;
}
export async function getFolks(find: string): Promise<Folk[] | null> {
  const ty = !find || "tyrone".includes(find.toLowerCase()) ? [{ username: "tyrone", name: "Tyrone", country: "", pet: "", sky: TYRONE.look.sky, ink: TYRONE.look.ink, owner: false } satisfies Folk] : [];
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
export const desk = (body?: object): Promise<Reply> => (practice ? Promise.resolve({ ok: false, error: "practice" }) : call("desk", body));

/** Tyrone keeps a page too. It doubles as an example of what a page can be. */
export const TYRONE: Page = {
  username: "tyrone", name: "Tyrone", owner: false, me: false, from: { country: "", region: "The porch", city: "" }, links: {}, standing: null, starKey: "tyrone-t0888", fives: 0, fived: true, notes: [], since: "2026-04-01T00:00:00.000Z",
  look: {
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
type Kept = { username: string; email: string; profile: Profile; look: Look; met: boolean; in: boolean; hidden: boolean; notes: Note[]; face?: string };
const stage = {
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
    return k.met ? { state: "in", username: k.username, owner: false, profile: k.profile, look: k.look, hidden: k.hidden, discord: false, face: k.face, claim: "PR4C71", starKey: `practice-${k.username}`, standing: null, memories: [] } : { state: "new", username: k.username, profile: k.profile };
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
    } else if ("look" in b) stage.write({ ...k, look: readLook(b.look) });
    else if (typeof b.hidden === "boolean") stage.write({ ...k, hidden: b.hidden });
    else return { ok: false, error: "practice" };
    return { ok: true };
  },
  page(who: string): Page | null {
    const k = stage.read();
    if (!k?.met || k.username !== who) return null;
    const p = k.profile;
    const links: Page["links"] = {};
    for (const s of p.show) {
      const v = s === "tiktok" || s === "snapchat" || s === "instagram" || s === "x" ? p[s] : s === "region" || s === "city" ? "" : p.games[s];
      if (v && s !== "region" && s !== "city") links[s] = v;
    }
    return { username: k.username, name: p.callName, owner: false, me: true, face: k.face, look: k.look, from: { country: p.country, region: p.show.includes("region") ? p.region : "", city: p.show.includes("city") ? p.city : "" }, links, standing: null, starKey: `practice-${k.username}`, fives: 0, fived: false, notes: k.notes, since: new Date().toISOString() };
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
    const me = k && p && at ? [{ u: k.username, name: p.callName, lat: at[0], lon: at[1], where: [p.show.includes("region") && p.region, p.country && countryName(p.country)].filter(Boolean).join(", "), ink: k.look.ink, pet: k.look.pet, face: k.face, owner: false, me: true }] : [];
    const n = me.length;
    return { dots: [...me, ...MADE_UP.map((m) => m.dot)], ties: [...(n ? MADE_UP.flatMap((m, i) => (m.w ? [[0, i + n, m.w] as [number, number, number]] : [])) : []), ...MADE_UP.flatMap((m, i) => m.with.map(([j, w]) => [i + n, j + n, w] as [number, number, number]))], off: 3 };
  },
  folks(): Folk[] {
    const k = stage.read();
    return k?.met ? [{ username: k.username, face: k.face, name: k.profile.callName, country: k.profile.country, pet: k.look.pet, sky: k.look.sky, ink: k.look.ink, owner: false }] : [];
  },
  async onPage(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const text = readNote(b.text);
    if (b.do === "note" && !text) return { ok: false, error: "text" };
    if (b.do === "note") stage.write({ ...k, notes: [{ id: String(Date.now()), from: k.username, name: k.profile.callName, pet: k.look.pet, body: text, at: new Date().toISOString(), mine: true }, ...k.notes] });
    if (b.do === "drop") stage.write({ ...k, notes: k.notes.filter((n) => n.id !== b.id) });
    return { ok: true };
  },
};
