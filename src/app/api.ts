import type { Battle, Whole } from "../lib/home/battles";
import type { Arena } from "../lib/home/battles.server";
import type { TikTok } from "../lib/home/tiktok";
import type { GradeDesk } from "../lib/home/tiktok.server";
import type { Beat, Who } from "../lib/home/dash";
import type { Diary } from "../lib/home/diary";
import type { Copies } from "../lib/home/copies";
import type { Backdrop } from "../lib/home/backdrop";
import type { Edit } from "../lib/home/book";
import type { Lesson } from "../lib/home/lessons";
import type { Light } from "../lib/home/light";
import type { Slate, Film, FilmOrder, FilmQuota, FilmWhy } from "../lib/home/films";
import { MOST_FILE_MB, PIECE, type Paper } from "../lib/home/papers";
import type { Kind, Made, Making, Order, Quota, Why } from "../lib/home/images";
import type { Ledger } from "../lib/home/images.server";
import { practicePictures } from "./pretend-pictures";
import type { Company, Romp, Romped } from "../lib/home/romp";
import { onWall, wallOf } from "./pretend-wall";
import type { Board as Corkboard } from "../lib/home/board";
import type { Wall } from "../lib/home/board.server";
import type { Ahead, Answer } from "../lib/home/plans";
import type { Gif, Pickable } from "../lib/home/gifs";
import type { Ticket } from "../lib/home/tickets";
import { countryName } from "../lib/home/places";
import { DRESSED, sample, MADE_UP, madeUpTie, quirksOf } from "./made-up";
import type { Box, Thread as Post } from "../lib/home/notes";
import type { Told } from "../lib/home/notes.server";
import type { RoomFire, RoomsBox } from "../lib/home/rooms";
import type { Friends, Tie as FriendTie } from "../lib/home/friends";
import { fanShown, type KeptPocket, pretend, rolesOf, STANDING } from "./pretend";
import { dayOf, readBag, type Act, type Arcade, type Bag, type Facts, type Gave } from "../lib/home/bag";
import { namesOf } from "../lib/home/growth";
import type { FanPlan } from "../lib/home/fan";
import type { FanDesk } from "../lib/home/fan.server";
import { habitsShown, NO_TALLY, type Tally } from "../lib/home/habits";
import type { Fire, Nod, Peek, Said, Someone } from "../lib/home/fire";
import type { Mark } from "../lib/home/marks";
import type { Sticker } from "../lib/home/fire";
import type { Draw } from "../lib/home/draws";
import type { OneDraw } from "../lib/home/draws.server";
import type { Check } from "../lib/home/check.server";
import type { Score } from "../lib/home/purse.server";
import type { Episode, Story } from "../lib/home/stories.server";
import type { Receipt, RoomRow } from "../lib/home/receipts.server";
import type { Pocket } from "../lib/home/pocket";
import type { Sent, Totals } from "../lib/home/totals";
import type { Happening, Now } from "../lib/home/town.server";
import { START_SETTINGS, readSettings } from "../lib/home/settings";
import { chart } from "../lib/home/stars";
import { PART, type Ring, type RingSet } from "../lib/home/rings";
import type { Board, Category, Period } from "../lib/squad/contract";
import type { Bonus, Friend, Given, Handing } from "../lib/home/bonus";
import { dress, outside, START_THINGS, EMPTY_FLAIR, EMPTY_LOOK, EMPTY_MINI, EMPTY_PROFILE, editProfile, GAMES, SOCIALS, missing, readDoor, readLook, readNote, readProfile, shownBirth, type Folk, type Home, type Look, type Note, type Page, type Profile, type Thread, type Tie, type Turn, type World } from "../lib/home/shape";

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

/** A preview's address with ?practice on the end is somebody made up, already in, with friends. The live site takes no notice of it. */
const showing = () => { try { if (new URLSearchParams(location.search).has("practice")) sessionStorage.setItem("practice", "1"); return sessionStorage.getItem("practice") === "1"; } catch { return false; } };
export async function loadHome(): Promise<Home | null> {
  const show = showing();
  const r = await call(show ? "me?practice=1" : "me");
  if (!r.ok) return null;
  const home = r as unknown as Home;
  if (home.state === "guest" && home.practice) {
    practice = true;
    if (show && !stage.read()) stage.madeUp();
    return stage.home();
  }
  return home;
}
export const isPractice = () => practice;
export const door = (body: { do: "join" | "enter" | "recover" | "leave" | "forgot" | "reset" | "discord"; code?: string; lang?: string; email?: string; username?: string; password?: string; key?: string; keep?: boolean; owner?: string }) => (practice ? stage.door(body) : call("door", body));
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
// ---- bulletin boards ----
const myQuirks = (bag: unknown) => { const b = readBag(bag); return habitsShown(b.habits, b.bond, dayOf(Date.now())); };
const myself = () => { const k = stage.read()!; return { u: k.username, name: k.profile.callName, mini: k.look.mini, bag: pretend.club().bag, stats: pretend.stats() }; };
const others = () => MADE_UP.map((m) => ({ u: m.dot.u, name: m.dot.name, mini: m.dot.mini }));
/** Anybody's board, or yours. Null if there's nobody by that name, undefined if it couldn't be fetched. */
export async function getWall(who = ""): Promise<Wall | null | undefined> { if (practice) { const w = stage.read() ? wallOf(who, myself(), others()) : null; return w?.me ? { ...w, board: { ...w.board, all: w.board.all.filter((u) => u.k !== "pic" || pretend.media(u.m)) } } : w; } const r = await call(`wall${who ? `?who=${encodeURIComponent(who)}` : ""}`); return r.ok ? (r.wall as Wall) : r.error === "nobody" ? null : undefined; }
type WallAct = { do: "save"; board: Corkboard; rev: number } | { do: "stick"; who: string; stamp: string } | { do: "unstick"; who: string } | { do: "down"; who: string; id: number };
export const onBoard = async (body: WallAct): Promise<Reply & { rev?: number }> => (practice ? (onWall(body as Record<string, unknown>, myself(), others()) as Reply & { rev?: number }) : (call("wall", body) as Promise<Reply & { rev?: number }>));
/** Who's over at a playground, and the last thing any of them did. Empty is your own. */
export const getCompany = async (who: string): Promise<Company | null> => { if (practice) return pretend.company(who); const r = await call(`visits${who ? `?who=${encodeURIComponent(who)}` : ""}`); return r.ok ? (r as unknown as Company) : null; };
export const romp = async (b: { host: string; guest: string; kind: Romp }): Promise<{ ok: boolean; last?: Romped; dust?: number }> => (practice ? pretend.romp(b.host, b.guest, b.kind) : ((await call("visits", b)) as { ok: boolean; last?: Romped; dust?: number }));
export const onPage = (body: object) => (practice ? stage.onPage(body as Record<string, unknown>) : call("page", body));
/** Their friends, everybody waiting on an answer, and who they've blocked. Null if it couldn't be fetched. */
export const getFriends = async (): Promise<Friends | null> => { if (practice) return pretend.friends(); const r = await call("friends"); return r.ok ? (r as unknown as Friends) : null; };
export const onFriends = async (b: { do: "ask" | "yes" | "no" | "pull" | "end" | "block" | "unblock" | "told" | string; who?: string }): Promise<Reply & { tie?: FriendTie }> => (practice ? pretend.onFriends(b) : ((await call("friends", b)) as Reply & { tie?: FriendTie }));
/** Private messages: everybody they can write to, one conversation, and anything done in one. */
export const getBox = async (): Promise<Box | null> => { if (practice) return pretend.letters.box(); const r = await call("letters"); return r.ok ? (r as unknown as Box) : null; };
export const getLetters = async (u: string, o: { after?: number; before?: number; writing?: boolean } = {}): Promise<Post | null> => { if (practice) return pretend.letters.thread(u, o); const r = await call(`letters?with=${encodeURIComponent(u)}${o.after === undefined ? "" : `&after=${o.after}`}${o.before === undefined ? "" : `&before=${o.before}`}${o.writing ? "&w=1" : ""}`); return r.ok ? (r as unknown as Post) : null; };
export const onLetters = async (b: Record<string, unknown>): Promise<Reply> => (practice ? pretend.letters.on(b) : call("letters", b));
export const getLetterDesk = async (): Promise<{ told: Told[]; young: { u: string; name: string; at: string }[] } | null> => { if (practice) return pretend.letters.desk(); const r = await call("letters?desk"); return r.ok ? (r as unknown as { told: Told[]; young: { u: string; name: string; at: string }[] }) : null; };
/** Something from Brent's desk that isn't on it. */
export const change2 = async (b: Record<string, unknown>): Promise<Reply> => (practice ? { ok: true } : call("desk", b));
/** Where to find somebody's picture. In practice there's only yours, and it's kept right here. */
export const faceOf = (username: string, face?: string) => (!face ? "" : face.startsWith("data:") ? face : `/api/home/face?who=${encodeURIComponent(username)}&v=${face}`);
/** A TikTok picture we kept a copy of. What comes with a name is "who.which", and the address changes with the picture. */
/** The bigger one off somebody's TikTok card. */
export const bigOf = (big: string) => { const [k, v] = big.split("."); return big.startsWith("/") ? big : `/api/home/face?big=${k}&v=${v}`; };
export const picOf = (pic: string) => { const [k, v] = pic.split("."); return pic.startsWith("data:") ? pic : `/api/home/face?tt=${k}&v=${v}`; };
export const saveFace = async (face: string): Promise<Reply> => (practice ? stage.face(face) : call("face", { face }));
export const dropFace = async (): Promise<Reply> => (practice ? stage.face("") : call("face", { drop: true }));
export const flagFace = (who: string): Promise<Reply> => (practice ? Promise.resolve({ ok: true }) : call("face", { flag: who }));

/** The real rules for where a light goes, fetched only when somebody opens the map on the practice copy. */
async function practiceWorld(): Promise<World> {
  const k = stage.read();
  if (!k || k.profile.map !== "on") return stage.world(null);
  const { lightOf } = await import("../lib/home/light");
  // Any steady numbers will do here. The real site rolls them from an id nobody sees.
  const roll = (n: number) => { let h = 2166136261 ^ n; for (const c of `${k.username}:${k.profile.country}:${k.profile.region}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((Math.imul(h ^ (h >>> 13), 1540483477) >>> 0) % 1e6) / 1e6; };
  return stage.world(lightOf(k.profile, [roll(1), roll(2), roll(3)]));
}
export async function getWorld(): Promise<World | null> {
  if (practice) return practiceWorld();
  const r = await call("world");
  return r.ok ? (r as unknown as World) : null;
}
export async function getTie(who: string): Promise<Tie | null> {
  if (practice) return madeUpTie(who, (await practiceWorld()).dots.find((d) => d.me));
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
/** What he's been watching them do, as numbers. Only ever their own. */
export async function getTally(): Promise<Tally> {
  if (practice) return pretend.tally();
  const r = await call("club?habits=1");
  return r.ok ? { ...NO_TALLY, ...(r.tally as Partial<Tally>) } : NO_TALLY;
}
export const club = (act: Act): Promise<Done> => (practice ? pretend.act(act) : (call("club", act) as Promise<Done>));
export const startGame = (game: Arcade): Promise<Reply> => (practice ? Promise.resolve({ ok: true }) : call("club", { do: "start", game }));
export const endGame = (game: Arcade, score: number): Promise<Done> => (practice ? pretend.act({ do: "game", game, score }) : (call("club", { do: "end", game, score }) as Promise<Done>));

// ---- standings ----
export async function getBoard(period: Period, category: Category, signal: AbortSignal): Promise<Board | null> {
  if (practice) return pretend.board(period, category);
  const r = await fetch(`/api/squad/board?period=${period}&category=${category}`, { signal });
  if (!r.ok) throw new Error(String(r.status));
  return ((await r.json()) as { board: Board | null }).board;
}

// ---- the campfire ----
export async function getFire(q: { after?: number; before?: number; around?: number; /** Walking up to it, so it says what they missed. */ open?: boolean; writing?: boolean } = {}): Promise<Fire | null> {
  if (practice) return pretend.fire(q.open);
  const r = await call(`fire?${q.writing ? "writing=1&" : ""}${q.open ? "open=1&" : ""}${q.after !== undefined ? `after=${q.after}` : q.before !== undefined ? `before=${q.before}` : q.around !== undefined ? `around=${q.around}` : ""}`);
  return r.ok ? (r as unknown as Fire) : null;
}
/** Who put what on a message. Null if it couldn't be fetched. */
export const getFans = async (id: number): Promise<Nod[] | null> => { if (practice) return pretend.fans(id); const r = await call(`fire?fans=${id}`); return r.ok ? (r.fans as Nod[]) : null; };
/** A whole conversation, from anything said in it. */
export const getTalk = async (id: number): Promise<{ said: Said[]; folk: Record<string, Someone> } | null> => { if (practice) return pretend.thread(id); const r = await call(`fire?thread=${id}`); return r.ok ? (r as unknown as { said: Said[]; folk: Record<string, Someone> }) : null; };
export const getHere = async (): Promise<Someone[] | null> => { if (practice) return pretend.fire().here.faces; const r = await call("fire?here=1"); return r.ok ? (r.here as Someone[]) : null; };
/** The campfire from outside, for the list. */
export const peekFire = async (): Promise<Peek | null> => { if (practice) return pretend.peek(); const r = await call("fire?peek=1"); return r.ok ? (r as unknown as Peek) : null; };
/** Every picture and file that's still up, newest first. */
export const getShared = async (before?: number): Promise<Said[] | null> => { if (practice) return pretend.fire().said.filter((s) => s.media && s.media.kind !== "voice" && !s.gone && (!before || s.id < before)).reverse(); const r = await call(`fire?shared=1${before ? `&before=${before}` : ""}`); return r.ok ? (r.said as Said[]) : null; };
export async function findFire(words: string): Promise<Said[]> {
  if (practice) return pretend.fire().said.filter((s) => s.body.toLowerCase().includes(words.toLowerCase())).reverse();
  const r = await call(`fire?find=${encodeURIComponent(words)}`);
  return r.ok ? (r.said as Said[]) : [];
}
export async function getStickers(): Promise<Sticker[]> {
  if (practice) return pretend.stickers();
  const r = await call("fire?stickers=1");
  return r.ok ? (r.stickers as Sticker[]) : [];
}
/** KLIPY's side of the GIF drawer, when Brent's switched it on. */
export async function moreGifs(q: string, page = 1): Promise<{ on: boolean; gifs: Pickable[] }> {
  if (practice) return { on: false, gifs: [] };
  const r = await call(`fire?gifs=1&page=${page}&q=${encodeURIComponent(q)}`);
  return r.ok ? { on: Boolean(r.on), gifs: r.gifs as Gif[] } : { on: false, gifs: [] };
}
export type FireAct = { do: "say"; text: string; to: number | null; /** One, or up to ten. */ media?: string | string[]; sticker?: string; gif?: Gif; /** Made up when Send was pressed, so trying again never says it twice. */ nonce?: string; /** Whether an update rings everybody's phone. Brent's to say. */ ring?: boolean } | { do: "wake" | "drop" | "flag"; id: number } | { do: "mark"; id: number; mark: Mark; on: boolean; big?: boolean } | { do: "edit"; id: number; text: string } | { do: "pin"; id: number; on: boolean }
  | { do: "tongue"; id: number } | { do: "poll"; question: string; options: string[]; minutes: number; many: boolean; secret: boolean } | { do: "vote"; id: string; pick: number } | { do: "endpoll" | "unsticker"; id: string } | { do: "plan"; what: string; at: string; ahead: Ahead } | { do: "answer"; id: number; pick: Answer } | { do: "replan"; id: number; what: string; at: string; ahead: Ahead } | { do: "unplan"; id: number } | { do: "sticker"; id: string; name: string } | { do: "back"; back: Backdrop | null | "calendar" };
export const fire = (body: FireAct): Promise<Reply> => (practice ? pretend.onFire(body) : call("fire", body));

// ---- group chats ----
export const getGroups = async (): Promise<RoomsBox | null> => { if (practice) return { rooms: pretend.groups.list(), news: pretend.groups.news() }; const r = await call("rooms"); return r.ok ? (r as unknown as RoomsBox) : null; };
/** `null` is no signal, and "gone" is a group they're not in any more. */
export async function getGroup(room: string, q: { after?: number; before?: number; around?: number; open?: boolean; writing?: boolean } = {}): Promise<RoomFire | "gone" | null> {
  if (practice) return pretend.groups.open(room, q) ?? "gone";
  const r = await call(`rooms?in=${room}${q.writing ? "&writing=1" : ""}${q.open ? "&open=1" : ""}${q.after !== undefined ? `&after=${q.after}` : q.before !== undefined ? `&before=${q.before}` : q.around !== undefined ? `&around=${q.around}` : ""}`);
  return r.ok ? (r as unknown as RoomFire) : r.error === "nobody" ? "gone" : null;
}
export const groupFans = async (room: string, id: number): Promise<Nod[] | null> => { if (practice) return pretend.groups.fans(room, id); const r = await call(`rooms?in=${room}&fans=${id}`); return r.ok ? (r.fans as Nod[]) : null; };
export const groupTalk = async (room: string, id: number): Promise<{ said: Said[]; folk: Record<string, Someone> } | null> => { if (practice) return pretend.groups.thread(room, id); const r = await call(`rooms?in=${room}&thread=${id}`); return r.ok ? (r as unknown as { said: Said[]; folk: Record<string, Someone> }) : null; };
export const groupShared = async (room: string, before?: number): Promise<Said[] | null> => { if (practice) return pretend.groups.shared(room, before); const r = await call(`rooms?in=${room}&shared=1${before ? `&before=${before}` : ""}`); return r.ok ? (r.said as Said[]) : null; };
export const findGroup = async (room: string, words: string): Promise<Said[]> => { if (practice) return pretend.groups.find(room, words); const r = await call(`rooms?in=${room}&find=${encodeURIComponent(words)}`); return r.ok ? (r.said as Said[]) : []; };
export const onGroup = (b: Record<string, unknown>): Promise<Reply> => (practice ? pretend.groups.on(b) : call("rooms", b));

// ---- the Nightkiln ----
export type PictureRoom = { on: boolean; quota: Quota; making: Making[]; mine?: Made[] };
export const getPictures = async (mine = false): Promise<PictureRoom | null> => { if (practice) return practicePictures.room(); const r = await call(`image${mine ? "?mine=1" : ""}`); return r.ok ? (r as unknown as PictureRoom) : null; };
export const pictureNow = async (key: string): Promise<{ one: { state: "held" | "done" | "failed"; why: Why | ""; photo: string | null; thread: string | null } | null; quota: Quota } | null> => { if (practice) return null; const r = await call(`image?key=${key}`); return r.ok ? (r as unknown as Awaited<ReturnType<typeof pictureNow>>) : null; };
export const fixPrompt = (prompt: string, start: Kind = "new"): Promise<Reply> => (practice ? practicePictures.fix(prompt, start) : call("image", { do: "fix", prompt, start }));
export const pictureLedger = async (): Promise<Ledger | null> => { if (practice) return practicePictures.ledger(); const r = await call("desk?pictures=1"); return r.ok ? (r.ledger as Ledger) : null; };
export type Developed = { photo?: string; why?: Why; error?: string; quota?: Quota };
/** Asks for one and waits. "dropped" means the line went, not that the picture did: ask `pictureNow`. */
export async function makePicture(a: Order & { key: string; thread: string | null }, onThread: (id: string) => void): Promise<Developed> {
  if (practice) return practicePictures.make(a, (b) => pretend.keepMedia(b), pretend.media);
  let sent = false;
  try {
    const r = await fetch("/api/home/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "make", ...a }) });
    sent = true;
    if (!r.ok || !r.body) {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      return { error: j.error === "already" ? "dropped" : j.error ?? "unavailable" };
    }
    const reader = r.body.getReader();
    const utf = new TextDecoder();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return { error: "dropped" };
      rest += utf.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop() ?? "";
      for (const l of lines) {
        const m = JSON.parse(l) as { thread?: string | null } & Developed;
        if (m.thread) onThread(m.thread);
        if (m.photo || m.why) return m;
      }
    }
  } catch {
    return { error: sent || navigator.onLine ? "dropped" : "unavailable" };
  }
}

// ---- photos, stickers and voice ----
/** Where a photo is. `small` is a light copy for lists and chats, or the real one if there isn't a light one yet. */
export const mediaUrl = (id: string, small = false) => (practice ? pretend.media(id) : `/api/home/media?id=${id}${small ? "&s=1" : ""}`);
/** A light copy, made here on the phone that already has the real one open. */
async function lightCopy(img: CanvasImageSource, w: number, h: number): Promise<string | undefined> {
  const k = Math.min(1, 720 / Math.max(w, h));
  const c = document.createElement("canvas");
  [c.width, c.height] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
  const x = c.getContext("2d");
  if (!x) return undefined;
  x.imageSmoothingQuality = "high";
  x.drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.8, 0.62]) { const s = c.toDataURL("image/jpeg", q).split(",")[1]; if (s && s.length < 210_000) return s; }
  return undefined;
}
const lightened = new Set<string>();
/** After a picture's been seen in full once, its light copy goes up. Costs nothing, and only the first one counts. */
export async function lighten(id: string, img: HTMLImageElement) {
  if (practice || lightened.has(id) || !img.naturalWidth) return;
  lightened.add(id);
  try { const data = await lightCopy(img, img.naturalWidth, img.naturalHeight); if (data) await call("media", { do: "small", id, data }); } catch { /* The real one does the job. */ }
}
/** One frame of a GIF or a WebP as a JPEG, because that's all Tyrone's eyes can read. */
async function stillOf(b: Blob): Promise<string | undefined> {
  try {
    const img = await createImageBitmap(b);
    const k = Math.min(1, 640 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))];
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8).split(",")[1];
  } catch {
    return undefined;
  }
}
export async function sendMedia(b: Blob, size: { w?: number; h?: number; seconds?: number; name?: string; /** Only for a wallpaper, so it goes when the wallpaper does. */ paper?: boolean; /** For a private or a group chat. It can't be used anywhere else. */ hush?: boolean } = {}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (practice) return { ok: true, id: pretend.keepMedia(b, size.name) };
  const still = b.type.startsWith("image/") && b.type !== "image/jpeg" && b.type !== "image/png" ? await stillOf(b) : undefined;
  const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  let small: string | undefined;
  if ((b.type === "image/jpeg" || b.type === "image/png") && b.size > 160_000) try { const i = await createImageBitmap(b); small = await lightCopy(i, i.width, i.height); } catch { /* No light copy, then. */ }
  return call("media", { data, still, small, ...size }) as Promise<{ ok: true; id: string } | { ok: false; error: string }>;
}

// ---- Georgie between phones, and his diary ----
const beatOf = (home: boolean) => pretend.running().beat(home);
export const getBeat = async (home: boolean): Promise<Beat | null> => { if (practice) return beatOf(home); const r = await call(`run?home=${home ? 1 : 0}`); return r.ok ? (r as unknown as Beat) : null; };
export const whosOn = async (): Promise<(Who & { busy: boolean })[]> => { if (practice) return pretend.running().who(); const r = await call("run?who"); return r.ok ? (r.who as (Who & { busy: boolean })[]) : []; };
export const runDo = async <T,>(b: object): Promise<T> => (practice ? pretend.running().act(b as Record<string, unknown>) : call("run", b)) as Promise<T>;
/** Off the home screen, or the page is going away: said on the way out, so nobody sends him to an empty room. */
export function leavingHome() { if (practice) return; try { void fetch("/api/home/run", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: '{"do":"gone"}' }).catch(() => undefined); } catch { /* They'll work it out in half a minute. */ } }
export const getDiary = async (before = ""): Promise<Diary | null> => { if (practice) return pretend.running().diary(); const r = await call(`diary${before ? `?before=${before}` : ""}`); return r.ok ? (r as unknown as Diary) : null; };
export const diaryDue = async (): Promise<{ fresh: boolean; n: number }> => { if (practice) return pretend.running().due(); const r = await call("diary", { do: "due", off: new Date().getTimezoneOffset() }); return r.ok ? (r as unknown as { fresh: boolean; n: number }) : { fresh: false, n: 0 }; };
export const diaryRead = async () => { if (practice) return void pretend.running().read(); await call("diary", { do: "read" }); };

// ---- what's on ----
export const getNow = async (): Promise<Now | null> => { if (practice) return pretend.now(); const r = await call("now"); return r.ok ? (r as unknown as Now) : null; };
export const getCalendar = async (): Promise<Happening[] | null> => { if (practice) return pretend.calendar(); const r = await call("now?calendar=1"); return r.ok ? (r.all as Happening[]) : null; };
export const calendar = (body: { do: "going"; id: string; on: boolean } | { do: "drop"; id: string } | { do: "event"; title: string; about: string; link: string; at: string }): Promise<Reply> => (practice ? pretend.onCalendar(body) : call("now", body));

// ---- receipts ----
export type Watch = { on: boolean; proven: boolean; host: string; code: string; able: boolean; state: string; /** Brent's own, which Tyrone always watches. */ always?: boolean };
export const getRooms = async (): Promise<{ brent: RoomRow[]; squad: RoomRow[]; watch: Watch } | null> => { if (practice) return pretend.rooms(); const r = await call("room"); return r.ok ? (r as unknown as { brent: RoomRow[]; squad: RoomRow[]; watch: Watch }) : null; };
export const getReceipt = async (id: string, q: { before?: string; find?: string; kind?: string; by?: string; who?: string; many?: number } = {}): Promise<Receipt | null> => { if (practice) return pretend.receipt(id, q); const r = await call(`room?${new URLSearchParams({ id, ...(Object.fromEntries(Object.entries(q).filter(([, v]) => v).map(([k, v]) => [k, String(v)])) as Record<string, string>) })}`); return r.ok ? (r as unknown as Receipt) : null; };
type Days = { from: string; to: string; tz: string };
export const getTotals = async (q: Days): Promise<Totals | null> => { if (practice) return pretend.totals(q); const r = await call(`room?${new URLSearchParams(q)}`); return r.ok ? (r as unknown as Totals) : null; };
export const getLedger = async ({ skip, all, ...q }: Days & { by: string; find: string; skip: number; all?: boolean }): Promise<{ sent: Sent[]; more: boolean } | null> => { if (practice) return pretend.ledger({ ...q, skip, all }); const r = await call(`room?${new URLSearchParams({ ...q, skip: String(skip), gifts: "1", ...(all && { all: "1" }) })}`); return r.ok ? (r as unknown as { sent: Sent[]; more: boolean }) : null; };
export const room = (body: { watch: boolean } | { drop: string }): Promise<Reply> => (practice ? pretend.onRoom(body) : call("room", body));

// ---- stories ----
export const getStories = async (): Promise<{ stories: Story[]; upload: boolean } | null> => { if (practice) return pretend.stories(); const r = await call("stories"); return r.ok ? (r as unknown as { stories: Story[]; upload: boolean }) : null; };
/** Where to play one from: a link that works for a few hours, or the video's id somewhere else. */
export const playStory = async (e: Episode): Promise<string | null> => { if (practice) return pretend.play(e.id); const r = await call(`stories?play=${e.id}`); return r.ok ? String(r.url) : null; };
export const story = (body: Record<string, unknown>): Promise<Reply> => (practice ? pretend.onStory(body) : call("stories", body));
/** Straight from this device to the storage, in one go. Phones drop out, so it picks itself up a few times before giving in. */
export async function putVideo(f: File, onFar: (n: number) => void): Promise<{ ok: true; src: string } | { ok: false; error: string }> {
  if (practice) { for (let i = 0; i <= 10; i += 1) { onFar(i / 10); await new Promise((ok) => setTimeout(ok, 90)); } return { ok: true, src: pretend.keepVideo(f) }; }
  const kind = /\.mov$/i.test(f.name) ? "video/quicktime" : f.type || "video/mp4";
  const where = await call("stories", { do: "file", kind });
  if (!where.ok) return where;
  for (let i = 0; i < 4; i += 1) {
    const r = await new Promise<number>((done) => {
      const x = new XMLHttpRequest();
      x.open("PUT", String(where.put));
      x.setRequestHeader("Content-Type", kind);
      x.upload.onprogress = (e) => e.lengthComputable && onFar(Math.min(0.999, e.loaded / e.total));
      x.onload = () => done(x.status);
      x.onerror = () => done(0);
      x.send(f);
    });
    if (r >= 200 && r < 300) { onFar(1); return { ok: true, src: String(where.src) }; }
    if (r >= 400) return { ok: false, error: "bucket" };
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
  return { ok: false, error: "bucket" };
}

// ---- scores and the day's map ----
export type Scores = { today: Score[]; ever: Score[] };
export const getScores = async (game: Arcade | "map"): Promise<Scores | null> => { if (practice) return pretend.scores(game); const r = await call(`club?scores=${game}`); return r.ok ? (r as unknown as Scores) : null; };
export type Opened = { day: string; since: number; ms: number | null };
export const openMap = async (): Promise<Opened | null> => { if (practice) return pretend.openMap(); const r = await call("club?map=1"); return r.ok ? (r as unknown as Opened) : null; };
export const solveMap = (day: string, path: number[]): Promise<Done & { ms?: number }> => (practice ? pretend.solveMap(day, path) : (call("club", { do: "map", day, path }) as Promise<Done & { ms?: number }>));

// ---- help ----
export async function getHelp(): Promise<Ticket[] | null> {
  if (practice) return pretend.tickets(false);
  const r = await call("help");
  return r.ok ? (r.tickets as Ticket[]) : null;
}
export async function deskHelp(): Promise<Ticket[] | null> {
  if (practice) return pretend.tickets(true);
  const r = await call("help?desk=1");
  return r.ok ? (r.tickets as Ticket[]) : null;
}
export const help = (body: Record<string, unknown>): Promise<Reply> => (practice ? pretend.onHelp(body) : call("help", body));
/** From the gate, with no account to go by. */
export const knock = (body: { email: string; topic: string; body: string; device: string }): Promise<Reply> => (practice ? Promise.resolve(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email.trim()) ? { ok: true } : { ok: false, error: "email" }) : call("knock", body));

// ---- before launch ----
let last = "";
/** The last thing that broke here, for a ticket. */
export const lastTrouble = () => last;
/** What they're on, in words. No serial numbers, nothing that follows them around. */
export function thisDevice() {
  const u = navigator.userAgent;
  const what = /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(u) ? "Android" : /Macintosh/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : "Other";
  const os = /OS (\d+[_.]\d+)|Android (\d+)/.exec(u);
  const inside = /TikTok|musical_ly|BytedanceWebview/i.test(u) ? "TikTok's browser" : /Instagram/.test(u) ? "Instagram's browser" : /EdgA?\//.test(u) ? "Edge" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /CriOS|Chrome\//.test(u) ? "Chrome" : /FxiOS|Firefox/.test(u) ? "Firefox" : /Safari/.test(u) ? "Safari" : "Other browser";
  return `${what}${os ? ` ${(os[1] ?? os[2]).replace("_", ".")}` : ""}, ${inside}, ${innerWidth} x ${innerHeight}${matchMedia("(display-mode: standalone)").matches ? ", from the Home Screen" : ""}`;
}
const told = new Set<string>();
/** Something broke in this browser. Goes on Brent's desk, once a visit for each kind of trouble. */
export function oops(place: string, e: unknown) {
  const said = e instanceof Error ? `${e.name}: ${e.message} ${(e.stack ?? "").split("\n").slice(1, 3).join(" ").trim()}` : String(e);
  if (!/ResizeObserver|extension:/.test(said)) last = `${place}: ${said}`.slice(0, 300);
  // Noise from extensions and in-app browsers that has nothing to do with this site.
  if (practice || told.size > 8 || told.has(said) || /ResizeObserver|Script error|extension:|AbortError|Load failed|NetworkError|Failed to fetch|webkit\.messageHandlers|_AutofillCallbackHandler/i.test(said)) return;
  told.add(said);
  const phone = `${/iPhone|iPad|Android|Macintosh|Windows|Linux/.exec(navigator.userAgent)?.[0] ?? "Other"}${/TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent) ? ", inside TikTok" : ""}, ${innerWidth} wide`;
  try { navigator.sendBeacon?.("/api/home/oops", new Blob([JSON.stringify({ place, said: said.slice(0, 500), phone })], { type: "application/json" })); } catch { /* Then it goes unsaid. */ }
}
export function listenForTrouble() {
  const err = (e: ErrorEvent) => oops(location.hash.slice(0, 20).replace(/@.*/, "@page") || "home", e.error ?? e.message);
  const no = (e: PromiseRejectionEvent) => oops(location.hash.slice(0, 20).replace(/@.*/, "@page") || "home", e.reason);
  addEventListener("error", err);
  addEventListener("unhandledrejection", no);
  return () => { removeEventListener("error", err); removeEventListener("unhandledrejection", no); };
}
export const runChecks = async (): Promise<Check[] | null> => { if (practice) return pretend.checks(); const r = await call("desk?check=1"); return r.ok ? (r.checks as Check[]) : null; };

// ---- memory and soul ----
export type Page1 = { id: string; body: string; by: "me" | "tyrone"; at: string };
export const getMemory = async (): Promise<{ memory: string; pages: Page1[] } | null> => { if (practice) return pretend.memory(); const r = await call("doc"); return r.ok ? (r as unknown as { memory: string; pages: Page1[] }) : null; };
export const getSoul = async (): Promise<Souls | null> => { if (practice) return pretend.soul(); const r = await call("doc?soul=1"); return r.ok ? (r as unknown as Souls) : null; };
export type Souls = { soul: string; first: string; skills: string; firstSkills: string; film: string; firstFilm: string; library: string; firstLibrary: string };
/** What he's taught himself about videos. Brent's desk only. */
export const getLessons = async (): Promise<Lesson[]> => { if (practice) return []; const r = await call("doc?lessons=1"); return r.ok ? (r.lessons as Lesson[]) : []; };
/** What somebody thought of a video, and Brent picking one for him to learn from. */
export const rateFilm = (id: string, liked: -1 | 0 | 1, because = ""): Promise<Reply> => (practice ? Promise.resolve({ ok: true } as Reply) : call("film", { do: "rate", id, liked, because }));
export const teachFilm = (id: string, on: boolean): Promise<Reply> => (practice ? Promise.resolve({ ok: true } as Reply) : call("film", { do: "teach", id, on }));
/** What somebody says their own LIVEs are like. */
export const getAbout = async (): Promise<string | null> => { if (practice) return pretend.about(); const r = await call("doc?live=1"); return r.ok ? String(r.about ?? "") : null; };
export const doc = (body: { memory: string } | { edits: Edit[] } | { soul: string } | { skills: string } | { film: string } | { library: string } | { learn: string } | { lesson: number; off: boolean } | { about: string } | { forget: true }): Promise<Reply> => (practice ? pretend.onDoc(body) : call("doc", body));

// ---- goals and notes ----
const dayHere = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const getPocket = async (): Promise<Pocket | null> => { if (practice) return pretend.pocket(dayHere()); const r = await call(`pocket?day=${dayHere()}`); return r.ok ? (r as unknown as Pocket) : null; };
export const pocket = async (body: Record<string, unknown>): Promise<Pocket | null> => { const r = await (practice ? pretend.onPocket({ ...body, day: dayHere() }) : call("pocket", { ...body, day: dayHere() })); return r.ok ? (r as unknown as Pocket) : null; };

// ---- draws ----
export type { OneDraw } from "../lib/home/draws.server";
export const getDraws = async (): Promise<{ draws: Draw[]; gifts: string[] } | null> => { if (practice) return pretend.draws(); const r = await call("draw"); return r.ok ? (r as unknown as { draws: Draw[]; gifts: string[] }) : null; };
export const getDraw = async (id: string): Promise<OneDraw | null> => { if (practice) return pretend.draw(id); const r = await call(`draw?id=${id}`); return r.ok ? (r as unknown as OneDraw) : null; };
export const drawing = (body: Record<string, unknown>): Promise<Reply> => (practice ? pretend.onDraw(body) : call("draw", body));

// ---- Brent's copies of everything ----
export const getCopies = async (): Promise<Copies | null> => { if (practice) return pretend.copies(); const r = await call("backup"); return r.ok ? (r as unknown as Copies) : null; };
export const onCopy = (body: { do: "make" | "bring" } | { do: "save"; id: string } | { do: "look" | "back"; id: string; code: string }): Promise<Reply> => (practice ? pretend.onCopy(body) : call("backup", body));
/** One from his phone, straight to where the others are kept. Hands back its name. */
export async function bringCopy(f: Blob): Promise<string | null> {
  const r = await onCopy({ do: "bring" });
  if (!r.ok) return null;
  if (practice) return String(r.id);
  try { return (await fetch(String(r.put), { method: "PUT", body: f })).ok ? String(r.id) : null; } catch { return null; }
}

// ---- rings ----
export type Case = { rings: Ring[]; sets: RingSet[] };
export async function getRings(): Promise<Case | null> {
  if (practice) return pretend.rings();
  const r = await call("ring");
  return r.ok ? { rings: r.rings as Ring[], sets: r.sets as RingSet[] } : null;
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
export async function findTalk(words: string): Promise<{ id: string; title: string; text: string; at: string }[]> {
  if (practice) return [];
  const r = await call(`talk?find=${encodeURIComponent(words)}`);
  return r.ok ? (r.hits as { id: string; title: string; text: string; at: string }[]) : [];
}
export const forgetThread = (id: string | "all") => (practice ? Promise.resolve({ ok: true } as Reply) : call("talk", { forget: id }));
/** A file for him to open. It goes up in pieces, because the server won't take a big one whole. */
export async function sendPaper(f: File, far: (k: number) => void): Promise<{ ok: true; paper: Paper } | { ok: false; error: string }> {
  if (f.size > MOST_FILE_MB * 1024 * 1024) return { ok: false, error: "big" };
  if (!f.size) return { ok: false, error: "empty" };
  if (practice) { for (let k = 1; k <= 5; k += 1) { await new Promise((ok) => setTimeout(ok, 180)); far(k / 5); } return { ok: true, paper: { id: crypto.randomUUID(), name: f.name } }; }
  const key = crypto.randomUUID();
  const n = Math.ceil(f.size / PIECE);
  for (let i = 0; i < n; i += 1) {
    const bit = f.slice(i * PIECE, (i + 1) * PIECE);
    const data = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(r.error); r.readAsDataURL(bit); }).catch(() => "");
    if (!data) return { ok: false, error: "file" };
    const part = { key, i, n, name: f.name, data };
    let r = await call("paper", part);
    if (!r.ok && r.error === "unavailable") { await new Promise((ok) => setTimeout(ok, 900)); r = await call("paper", part); }
    if (!r.ok) return { ok: false, error: r.error };
    far((i + 1) / n);
    if (r.paper) return { ok: true, paper: r.paper as Paper };
  }
  return { ok: false, error: "unavailable" };
}

// ---- videos he writes ----
export type FilmRoom = { on: boolean; quota: FilmQuota; making: (FilmOrder & { key: string; thread: string | null; at: string; board: Slate | null })[] };
const practiceFilms = () => import("./pretend-films").then((m) => m.practiceFilms);
export const getFilms = async (): Promise<FilmRoom | null> => { if (practice) return (await practiceFilms()).room(); const r = await call("film"); return r.ok ? (r as unknown as FilmRoom) : null; };
export const getFilm = async (id: string): Promise<Film | null | undefined> => { if (practice) return (await practiceFilms()).one(id); const r = await call(`film?id=${id}`); return r.ok ? (r.film as Film) : r.error === "gone" ? null : undefined; };
export type FilmProgress = { one: { state: "held" | "done" | "failed"; why: FilmWhy | ""; thread: string | null; board: Slate | null; busy: number[]; film?: Film } | null; quota: FilmQuota };
export const filmNow = async (key: string): Promise<FilmProgress | null> => { if (practice) return null; const r = await call(`film?key=${key}`); return r.ok ? (r as unknown as FilmProgress) : null; };
/** What one step of the work comes back with. */
export type Stepped = { film?: Film; board?: Slate | null; why?: FilmWhy; error?: string; quota?: FilmQuota; said?: string; again?: boolean; slow?: boolean; busy?: boolean; better?: boolean };
type FilmStep = { do: "make"; key: string; thread: string | null } & FilmOrder | { do: "scene"; key: string; n: number } | { do: "score"; key: string } | { do: "look"; id: string; n: number; wide: string; close: string; facts: string } | { do: "mend"; id: string; n: number; broke: string };
export async function filmStep(a: FilmStep, hear: (m: { thread?: string; lines?: number }) => void = () => undefined): Promise<Stepped> {
  if (practice) return (await practiceFilms()).step(a, hear);
  try {
    const r = await fetch("/api/home/film", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a) });
    if (!r.ok || !r.body) return (await r.json().catch(() => ({ error: "dropped" }))) as Stepped;
    const reader = r.body.getReader();
    const utf = new TextDecoder();
    let rest = "";
    for (;;) {
      const { done, value } = await reader.read();
      rest += utf.decode(value, { stream: !done });
      const lines = rest.split("\n");
      rest = done ? "" : lines.pop() ?? "";
      for (const l of lines.filter(Boolean)) {
        const m = JSON.parse(l) as Stepped & { thread?: string; lines?: number; end?: boolean };
        if (m.end) return m;
        if (m.thread || m.lines) hear(m);
      }
      if (done) return { error: "dropped" };
    }
  } catch { return { error: "dropped" }; }
}
/** Fix Prompt, for a video. */
export const fixFilm = async (a: { idea: string; secs: number; shape: FilmOrder["shape"]; change: boolean }): Promise<Reply> => (practice ? (await practiceFilms()).fix(a.idea) : call("film", { do: "fix", ...a }));
/** Says something to him. `onWords` runs as his answer comes in. */
export async function ask(text: string, id: string | null, onWords: (t: string) => void, signal: AbortSignal, photo?: string, papers: Paper[] = [], look?: { /** They pressed "Look something up". */ asked: boolean; /** He's off looking. */ gone(where: "web" | "x"): void }): Promise<{ id: string | null; error?: string; /** Where he looked. */ from?: string[]; /** Things he wrote in your memory. */ noted?: number; /** Goals and notes he wrote down or ticked. */ did?: string[]; /** A picture he's decided to make. */ fire?: Order; /** A video. */ film?: FilmOrder }> {
  if (practice) { const f = await (await practiceFilms()).wish(text, papers); if (f) { for (const w of f.said.match(/[^\n]*\n?/g) ?? []) { if (signal.aborted) break; onWords(w); await new Promise((ok) => setTimeout(ok, 45)); } return { id: null, film: f.film }; } const w = practicePictures.wish(text, photo); if (w) { onWords(w.said); return { id: null, fire: w.fire }; } return { id: null, error: "practice" }; }
  let noted = 0;
  let did: string[] | undefined;
  let make: Order | undefined;
  let film: FilmOrder | undefined;
  let kept: string | null = id;
  let error: string | undefined;
  let from: string[] | undefined;
  try {
    const r = await fetch("/api/home/talk", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, id, photo, day: dayHere(), ...(look?.asked && { look: true }), ...(papers.length && { papers: papers.map((p) => p.id) }) }), signal });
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
        const m = JSON.parse(l) as { t?: string; id?: string | null; error?: string; kept?: number; did?: string[]; fire?: Order; film?: FilmOrder; look?: "web" | "x"; from?: string[] };
        if (m.look) look?.gone(m.look);
        if (m.from) from = m.from;
        if (m.fire) make = m.fire;
        if (m.film) film = m.film;
        if (m.t) onWords(m.t);
        if (m.id !== undefined) kept = m.id;
        if (m.kept) noted = m.kept;
        if (m.did) did = m.did;
        if (m.error) error = m.error;
      }
    }
  } catch {
    if (!signal.aborted) error = "unavailable";
  }
  return { id: kept, error, noted, did, from, fire: make, film };
}
export const alerts = (body?: object): Promise<Reply> => (practice ? Promise.resolve({ ok: false, error: "practice" }) : call("alerts", body));
/** Moon Dust from Brent: his list, handing some out, and what somebody's had. */
export const dustDesk = async (): Promise<{ friends: Friend[]; given: Given[]; month: number } | null> => { if (practice) return pretend.dustDesk(); const r = await call("desk?dust=1"); return r.ok ? (r as unknown as { friends: Friend[]; given: Given[]; month: number }) : null; };
export const giveDust = (h: Handing): Promise<Reply> => (practice ? Promise.resolve(pretend.giveDust(h)) : call("desk", { do: "dust", ...h }));
/** The Fan Club, from Brent's side. */
// ---- battles, and people's TikTok cards ----
export const getArena = async (): Promise<Arena | null> => { if (practice) return pretend.battles.arena(); const r = await call("battles"); return r.ok ? (r as unknown as Arena) : null; };
export const getFights = async (): Promise<{ now: number; on: Battle[] } | null> => { if (practice) return pretend.battles.on(); const r = await call("battles?on=1"); return r.ok ? (r as unknown as { now: number; on: Battle[] }) : null; };
/** Null if it's gone, undefined if nobody could say. */
export const getBattle = async (id: string): Promise<(Whole & { now: number }) | null | undefined> => { if (practice) return pretend.battles.one(id); const r = await call(`battles?id=${encodeURIComponent(id)}`); return r.ok ? (r as unknown as Whole & { now: number }) : r.error === "nobody" ? null : undefined; };
/** What TikTok shows about somebody with no page here. `{u}` if it turns out they've got one after all. */
export const getTikTok = async (key: string): Promise<TikTok | { u: string } | null | undefined> => { if (practice) { await new Promise((ok) => setTimeout(ok, 420)); return pretend.tiktok(key); } const r = await call(`tiktok?k=${encodeURIComponent(key)}`); return r.ok ? (r as unknown as TikTok) : r.error === "nobody" ? null : undefined; };
/** The battles in one LIVE. */
export const battlesOf = async (live: string): Promise<Battle[]> => { if (practice) return pretend.battles.of(live); const r = await call(`battles?in=${encodeURIComponent(live)}`); return r.ok ? (r as unknown as { all: Battle[] }).all : []; };
export const gradeDesk = async (): Promise<GradeDesk | null> => { if (practice) return pretend.grades(); const r = await call("desk?grades=1"); return r.ok ? (r as unknown as GradeDesk) : null; };
export const saveGrades = async (on: boolean): Promise<GradeDesk | null> => { if (practice) return pretend.grades(on); const r = await call("desk", { do: "grades", on }); return r.ok ? (r as unknown as GradeDesk) : null; };
export const fanDesk = async (): Promise<FanDesk | null> => { if (practice) return pretend.fanDesk(); const r = await call("desk?fans=1"); return r.ok ? (r as unknown as FanDesk) : null; };
export const saveFans = async (plan: FanPlan): Promise<FanDesk | null> => { if (practice) return pretend.saveFans(plan); const r = await call("desk", { do: "fans", plan }); return r.ok ? (r as unknown as FanDesk) : null; };
export const myGifts = async (): Promise<Bonus[] | null> => { if (practice) return pretend.gifts(true); const r = await call("now?gifts=1"); return r.ok ? (r.gifts as Bonus[]) : null; };
export const openGift = (id: number, thanks: boolean): Promise<Reply> => (practice ? Promise.resolve(pretend.openGift(id, thanks)) : call("now", { do: "opened", id, thanks }));
export const desk = (body?: object, only?: "roles"): Promise<Reply> => (practice ? pretend.desk(body as Record<string, unknown> | undefined) : call(only ? `desk?${only}=1` : "desk", body));

/** Tyrone keeps a page too. It doubles as an example of what a page can be. */
export const TYRONE: Page = {
  roles: [],
  username: "tyrone", name: "Tyrone", owner: false, me: false, from: { country: "", region: "The porch", city: "" }, links: {}, standing: null, starKey: "tyrone-t0888", birthday: { month: 4, day: 1 }, stars: null, fives: 0, fived: true, guests: [], out: "", trip: "", notes: [], since: "2026-04-01T00:00:00.000Z",
  look: {
    ...EMPTY_LOOK,
    sky: "ember", ink: "gold", pet: "alley-fox", motto: "Bolted to one wheel. Doing fine.", song: "Guy Clark, on anything that spins",
    about: "Name's Tyrone. I run the porch, keep the ledger and remember who shows up. Brent built me. I've forgiven him. Knock any time, partner.",
    herd: ["alley-fox", "great-horned-owl"], porch: { place: "pines", border: "wood", air: "fireflies" },
    things: [{ k: "rocker", x: -1.5, z: -0.6, r: 30, s: 1.1 }, { k: "firepit", x: 0.4, z: -1.5, r: 0, s: 1.1 }, { k: "barrel", x: 2.8, z: -1.4, r: 0, s: 1 }, { k: "lantern", x: 1.8, z: 0.5, r: 0, s: 1.1 }, { k: "guitar", x: -2.6, z: 0.4, r: 40, s: 1 }, { k: "telescope", x: 2.6, z: 1.4, r: -30, s: 1 }, { k: "coffee", x: -0.6, z: -2.4, r: 0, s: 1 }, { k: "wagonwheel", x: -3.4, z: -1.8, r: 20, s: 1.2 }],
  },
};

/** Near enough for a practice run. The real map works it out on the server. */
const HOMES: Record<string, [number, number]> = { CA: [54.6, -115.4], US: [39.2, -96.6], GB: [52.9, -1.4], IE: [53.2, -7.9], AU: [-27.2, 133.4], BR: [-14.4, -51.9], NZ: [-39.8, 175.2], ZA: [-29.4, 24.7], DE: [50.9, 10.1], PH: [13.7, 122.4] };
export type Kept = { /** What they said their LIVEs are like. */ about?: string; /** Where Georgie dropped in, and the day. */ sent?: string; /** Came in with Discord. */ pal?: boolean; proved?: boolean; settings?: unknown; /** What Brent's hung at the campfire, and the roles he's made, while trying it as him. */ camp?: { back: Backdrop | null }; /** The Fan Club: how he's set it, and which levels have paid. */ fan?: { plan?: unknown; paid: number[] }; roles?: { id: number; name: string; color: string; who: { u: string; name: string }[] }[]; /** Dust he's handed out while trying it as himself. */ bonus?: { id: number; batch: string; dust: number; eggs?: number; why: string; at: string; who: string[]; seen: boolean; thanked: boolean }[]; docs?: Page1[]; owner?: boolean; /** Just joined, so the campfire has their welcome up. */ hello?: boolean; pocket?: KeptPocket; bag?: unknown; username: string; email: string; profile: Profile; look: Look; met: boolean; in: boolean; hidden: boolean; notes: Note[]; face?: string };
/** Nothing's really sent from the practice copy, so this is always the code. */
export const PRACTICE_CODE = "246810";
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
  /** Somebody ready made, so there's nothing to fill in before looking round. */
  madeUp() {
    stage.write({ username: "river", email: "", pal: true, profile: readProfile({ ...EMPTY_PROFILE, callName: "River", adult: true, rules: true, noTiktok: true, birth: { ...EMPTY_PROFILE.birth, month: 6, day: 15 }, country: "CA", region: "Alberta", map: "off" }), look: EMPTY_LOOK, met: true, in: true, hidden: false, notes: [] });
    try { localStorage.setItem("moon-grown", "in"); } catch { /* They'll be asked. */ }
  },
  home(): Home {
    const k = stage.read();
    if (!k?.in) return { state: "guest", practice: true, discord: true, mail: true };
    return k.met ? { state: "in", username: k.username, owner: Boolean(k.owner), profile: k.profile, look: k.look, hidden: k.hidden, discord: false, face: k.face, claim: "PR4C71", proven: k.profile.tiktok, starKey: `practice-${k.username}`, standing: STANDING, memories: [], settings: readSettings(k.settings), shut: pretend.friends().blocked.map((x) => x.u), spot: k.profile.country in HOMES ? { lat: HOMES[k.profile.country][0], lon: HOMES[k.profile.country][1], name: k.profile.region || countryName(k.profile.country) } : null, roles: rolesOf(k.username), mail: { to: k.email, ok: Boolean(k.proved), on: true }, password: Boolean(k.email), stars: chart(k.profile.birth) } : { state: "new", username: k.username, profile: k.profile, ...(k.email && !k.proved && { mail: k.email }) };
  },
  async door(b: { do: string; email?: string; username?: string; password?: string; code?: string }): Promise<Reply> {
    const d = readDoor(b);
    const k = stage.read();
    if (b.do === "leave") {
      if (k) stage.write({ ...k, in: false });
      return { ok: true };
    }
    if (b.do === "join") {
      for (const f of ["email", "username", "password"] as const) if (!d[f]) return { ok: false, error: f };
      stage.write({ username: d.username, email: d.email, profile: EMPTY_PROFILE, look: EMPTY_LOOK, met: false, in: true, hidden: false, notes: [] });
      return { ok: true, key: "PRAC-TICE-ONLY-KEY2", mail: d.email };
    }
    if (b.do === "discord") {
      if (k?.pal) { stage.write({ ...k, in: true }); return { ok: true }; }
      if (!d.username) return { ok: false, error: "username", field: b.username ? undefined : "moon_rider" };
      stage.write({ username: d.username, email: "", pal: true, profile: EMPTY_PROFILE, look: EMPTY_LOOK, met: false, in: true, hidden: false, notes: [] });
      return { ok: true, fresh: true };
    }
    if (b.do === "forgot") return d.email ? { ok: true } : { ok: false, error: "email" };
    if (b.do === "reset") {
      if (!d.password) return { ok: false, error: "password" };
      if (d.code !== PRACTICE_CODE || !k || k.email !== d.email) return { ok: false, error: "code" };
      stage.write({ ...k, in: true });
      return { ok: true, key: "PRAC-TICE-ONLY-KEY3" };
    }
    if (!k || (k.email !== d.email && k.username !== readDoor({ username: b.email }).username)) return { ok: false, error: "no match" };
    stage.write({ ...k, in: true });
    return { ok: true };
  },
  async change(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    if (b.leave) stage.write(null);
    else if (typeof b.mailcode === "string") {
      if (b.mailcode.replace(/\D/g, "") !== PRACTICE_CODE) return { ok: false, error: "code" };
      stage.write({ ...k, proved: true });
    } else if ("mail" in b) {
      const to = readDoor({ email: b.mail }).email || k.email;
      if (!to) return { ok: false, error: "email" };
      stage.write({ ...k, email: to, proved: to === k.email && k.proved });
      return { ok: true, to };
    } else if (typeof b.password === "string") return readDoor({ password: b.password }).password ? { ok: true, key: "PRAC-TICE-ONLY-KEY4" } : { ok: false, error: "password" };
    else if ("profile" in b) {
      const r = editProfile(k.profile, b.profile);
      if (!r.ok) return { ok: false, error: "check", field: r.field };
      stage.write({ ...k, profile: r.value });
    } else if (b.done) {
      const gap = missing(k.profile);
      if (gap) return { ok: false, error: "check", field: gap };
      if (k.email && !k.proved) return { ok: false, error: "check", field: "mail" };
      stage.write({ ...k, met: true, hello: true });
    } else if ("look" in b) stage.write({ ...k, look: dress(readLook(b.look), pretend.stats()) });
    else if ("settings" in b) stage.write({ ...k, settings: { ...START_SETTINGS, ...(k.settings as object), ...(b.settings as object) } });
    else if ("owner" in b) stage.write({ ...k, owner: Boolean(b.owner) });
    else if (typeof b.hidden === "boolean") stage.write({ ...k, hidden: b.hidden });
    else return { ok: false, error: "practice" };
    return { ok: true };
  },
  page(who: string): Page | null {
    const k = stage.read();
    const m = MADE_UP.find((x) => x.dot.u === who)?.dot;
    if (m) return { fan: fanShown(m.u), tie: pretend.tie(m.u), roles: rolesOf(m.u), username: m.u, habits: quirksOf(m.u), guests: MADE_UP.slice(2, 4).filter((x) => x.dot.u !== m.u).map((x) => ({ u: x.dot.u, name: x.dot.name, mini: x.dot.mini, habits: quirksOf(x.dot.u) })).concat(k?.sent === `${m.u}:${new Date().toDateString()}` ? [{ u: k.username, name: k.profile.callName, mini: k.look.mini, habits: myQuirks(k.bag) }] : []), out: !k?.sent?.endsWith(new Date().toDateString()) ? "" : k.sent.startsWith(`${m.u}:`) ? "here" : "away", trip: "", garden: MADE_UP.findIndex((x) => x.dot.u === m.u) % 3 === 2 ? null : sample(MADE_UP.findIndex((x) => x.dot.u === m.u) + 2), name: m.name, owner: m.owner, me: false, named: m.u === "juniper" ? { "porch-cat": "Gravy", ladybug: "Dot" } : {}, look: { ...EMPTY_LOOK, ink: m.ink, mini: m.mini, flair: { ...EMPTY_FLAIR, ...DRESSED[m.u] }, herd: ["porch-cat", "ladybug"], things: [...START_THINGS, { k: "swing", x: -2.4, z: -2.4, r: 30, s: 1 }, { k: "firepit", x: 0.6, z: -1.4, r: 0, s: 1 }, { k: "ramp", x: -3.4, z: 3.4, r: 60, s: 1 }, { k: "arch", x: 0, z: -2.6, r: 0, s: 1, c: m.mini.paint }, { k: "hill", x: 4.2, z: 2.6, r: 0, s: 1 }], lines: [{ k: "creek", p: [3.9, -3, 2.8, -1.8, 2.7, -0.2, 1.4, 1.4, 1.2, 3, 0.4, 4.6, 0.6, 5.6] }, { k: "planks", p: [-0.9, 2.3, 0.6, 2.5, 2.6, 2.7] }, { k: "chime", p: [-4.4, -0.6, -3.8, 1, -2.4, 1.9, -1.2, 2.2], n: "0044554332" }, { k: "festoon", p: [2.2, -3.2, 4.6, -1, 4.8, 1], c: m.mini.trim }], about: "Made up, so you can see what a page looks like." }, from: { country: "", region: m.where, city: "" }, links: { tiktok: m.u.replace("_", "."), instagram: m.u, youtube: m.u, epic: `${m.name} 64`, xbox: m.name }, standing: { ...STANDING, points: 640 }, starKey: m.u, birthday: { month: 1, day: 9 }, stars: null, fives: 3, fived: false, notes: [], since: "2026-12-01T00:00:00.000Z" };
    if (!k?.met || k.username !== who) return null;
    const p = k.profile;
    const links: Page["links"] = {};
    for (const s of SOCIALS) if (p.show.includes(s) && p[s]) links[s] = p[s];
    for (const g of GAMES) if (p.show.includes(g) && p.games[g]) links[g] = p.games[g];
    return { fan: fanShown(k.username), username: k.username, name: p.callName, habits: myQuirks(k.bag), guests: MADE_UP.slice(5, 7).map((x) => ({ u: x.dot.u, name: x.dot.name, mini: x.dot.mini, habits: quirksOf(x.dot.u) })), out: "", trip: "", owner: Boolean(k.owner), me: true, face: k.look.show === "photo" ? k.face : undefined, roles: rolesOf(k.username), look: { ...k.look, herd: outside(k.look, pretend.stats()) }, named: namesOf(readBag(k.bag).named, outside(k.look, pretend.stats())), from: { country: p.country, region: p.show.includes("region") ? p.region : "", city: p.show.includes("city") ? p.city : "" }, links, standing: STANDING, starKey: `practice-${k.username}`, ...shownBirth(p), fives: 0, fived: false, notes: k.notes, since: new Date().toISOString() };
  },
  async face(face: string): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    stage.write({ ...k, face: face || undefined });
    return stage.read()?.face === (face || undefined) ? { ok: true } : { ok: false, error: "full" };
  },
  world(at: Light | null): World {
    const k = stage.read();
    const p = k?.profile;
    const me = k && p && at ? [{ u: k.username, name: p.callName, ...at, ink: k.look.ink, mini: k.look.mini, face: k.look.show === "photo" ? k.face : undefined, owner: false, me: true }] : [];
    const n = me.length;
    return { dots: [...me, ...MADE_UP.map((m) => m.dot)], ties: [...(n ? MADE_UP.flatMap((m, i) => (m.w ? [[0, i + n, m.w] as [number, number, number]] : [])) : []), ...MADE_UP.flatMap((m, i) => m.with.map(([j, w]) => [i + n, j + n, w] as [number, number, number]))], off: 3 };
  },
  folks(): Folk[] {
    const k = stage.read();
    return k?.met ? [{ roles: rolesOf(k.username), username: k.username, face: k.look.show === "photo" ? k.face : undefined, name: k.profile.callName, country: k.profile.country, mini: k.look.mini, sky: k.look.sky, ink: k.look.ink, owner: Boolean(k.owner) }, ...MADE_UP.slice(1).map((m) => ({ roles: rolesOf(m.dot.u), username: m.dot.u, name: m.dot.name, country: "", mini: m.dot.mini, sky: "aurora" as const, ink: m.dot.ink, owner: false }))] : [];
  },
  async onPage(b: Record<string, unknown>): Promise<Reply> {
    const k = stage.read();
    if (!k) return { ok: false, error: "guest" };
    const text = readNote(b.text);
    if (b.do === "note" && !text) return { ok: false, error: "text" };
    if (b.do === "visit") {
      if (k.sent?.endsWith(new Date().toDateString())) return { ok: false, error: "already" };
      stage.write({ ...k, sent: `${String(b.who)}:${new Date().toDateString()}` });
      const r = await pretend.act({ do: "visit" });
      return { ok: true, dust: r.ok ? r.gave.dust : 0 };
    }
    if (b.do === "splash" || b.do === "give") { const r = await pretend.act(b.do === "splash" ? { do: "splash", who: String(b.who) } : { do: "give", k: String(b.k) }); return r.ok ? { ok: true, bag: r.bag, gave: r.gave } as Reply : { ok: false, error: r.error }; }
    if (b.do === "note") stage.write({ ...k, notes: [{ id: String(Date.now()), from: k.username, name: k.profile.callName, mini: k.look.mini, body: text, at: new Date().toISOString(), mine: true }, ...k.notes] });
    if (b.do === "drop") stage.write({ ...k, notes: k.notes.filter((n) => n.id !== b.id) });
    return { ok: true };
  },
};
