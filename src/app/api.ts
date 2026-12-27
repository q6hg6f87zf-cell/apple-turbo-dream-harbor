import { EMPTY_LOOK, EMPTY_PROFILE, editProfile, missing, readDoor, readLook, readNote, readProfile, type Folk, type Home, type Look, type Note, type Page, type Profile } from "../lib/home/shape";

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
export const talk = (turns: { who: "me" | "tyrone"; text: string }[]): Promise<Reply> => (practice ? Promise.resolve({ ok: false, error: "asleep" }) : call("talk", { turns }));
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

type Kept = { username: string; email: string; profile: Profile; look: Look; met: boolean; in: boolean; hidden: boolean; notes: Note[] };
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
    return k.met ? { state: "in", username: k.username, owner: false, profile: k.profile, look: k.look, hidden: k.hidden, discord: false, starKey: `practice-${k.username}`, standing: null, memories: [] } : { state: "new", username: k.username, profile: k.profile };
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
    return { username: k.username, name: p.callName, owner: false, me: true, look: k.look, from: { country: p.country, region: p.show.includes("region") ? p.region : "", city: p.show.includes("city") ? p.city : "" }, links, standing: null, starKey: `practice-${k.username}`, fives: 0, fived: false, notes: k.notes, since: new Date().toISOString() };
  },
  folks(): Folk[] {
    const k = stage.read();
    return k?.met ? [{ username: k.username, name: k.profile.callName, country: k.profile.country, pet: k.look.pet, sky: k.look.sky, ink: k.look.ink, owner: false }] : [];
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
