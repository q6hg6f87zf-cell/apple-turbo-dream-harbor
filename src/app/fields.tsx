import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { countryName, COUNTRIES, flagOf } from "../lib/home/places";
import type { Game, Profile, Showable, Social } from "../lib/home/shape";
import { NO_BIRTH, type Birth } from "../lib/home/stars";

/** The parts Tyrone's questions are made of. The account page uses the same ones. */

export function Box({ label, value, onChange, prefix, ...rest }: { label: string; value: string; onChange(v: string): void; prefix?: string; [k: string]: unknown }) {
  return (
    <label className="box">
      <span>{label}</span>
      <div>{prefix && <i aria-hidden="true">{prefix}</i>}<input value={value} onChange={(e: { target: { value: string } }) => onChange(e.target.value)} {...rest} /></div>
    </label>
  );
}

/** Six digits. iPhones offer the code straight from Mail when a box is marked like this. */
export function Code({ value, onChange }: { value: string; onChange(v: string): void }) {
  return <Box label="Six-digit code" value={value} onChange={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" placeholder="000000" className="code" required />;
}

/** A brass lever: on means other members can see it. */
export function Lever({ on, flip, children }: { on: boolean; flip(on: boolean): void; children: ReactNode }) {
  return <button type="button" className="lever" role="switch" aria-checked={on} onClick={() => flip(!on)}><i /><span>{children}</span></button>;
}
export const toggle = (show: Showable[], k: Showable, on: boolean): Showable[] => (on ? [...new Set([...show, k])] : show.filter((s) => s !== k));

const ROW = 52;
/** A drum you spin instead of a drop-down. Whatever stops in the window is the answer. Long lists get a finder. */
export function Wheel({ label, options, value, onPick, find }: { label: string; options: [string, string][]; value: string; onPick(v: string): void; find?: string }) {
  const el = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? options.filter(([, n]) => n.toLowerCase().includes(s)).sort((a, b) => Number(!plain(a[1]).startsWith(s)) - Number(!plain(b[1]).startsWith(s))) : options;
  }, [options, q]);
  const at = Math.max(0, list.findIndex(([v]) => v === value));
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const turn = () => {
    const u = el.current;
    if (!u) return;
    const mid = u.scrollTop / ROW;
    const from = Math.max(0, Math.floor(mid) - 4);
    for (let i = from; i < Math.min(u.children.length, from + 10); i += 1) (u.children[i] as HTMLElement).style.setProperty("--o", (i - mid).toFixed(3));
  };
  useEffect(() => {
    if (el.current) el.current.scrollTop = at * ROW;
    turn();
    if (list.length && !list.some(([v]) => v === value)) onPick(list[0][0]);
    // Only when the list itself changes: scrolling must not fight the finger.
  }, [list]);
  const stop = () => {
    turn();
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const u = el.current;
      const pick = u && list[Math.round(u.scrollTop / ROW)];
      if (pick && pick[0] !== value) onPick(pick[0]);
    }, 90);
  };
  const to = (i: number) => el.current?.scrollTo({ top: Math.max(0, Math.min(list.length - 1, i)) * ROW, behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5, Home: -999, End: 999 }[e.key];
    if (!step) return;
    e.preventDefault();
    to(Math.round((el.current?.scrollTop ?? 0) / ROW) + step);
  };
  return (
    <div className="wheel">
      {find && <Box label={find} value={q} onChange={setQ} placeholder="Start typing" autoComplete="off" />}
      {list.length ? (
        <div className="drum">
          <ul ref={el} tabIndex={0} role="listbox" aria-label={label} aria-activedescendant={`w-${list[at]?.[0]}`} onScroll={stop} onKeyDown={keys}>
            {list.map(([v, n], i) => <li key={v} id={`w-${v}`} role="option" aria-selected={v === value} onClick={() => to(i)}>{n}</li>)}
          </ul>
          <i aria-hidden="true" />
        </div>
      ) : <p className="soft">Nothing by that name, partner.</p>}
    </div>
  );
}
const plain = (s: string) => s.replace(/^[^\p{L}]+/u, "").toLowerCase();
/** The likely ones first, then everybody else by name. */
export function countryOptions(): [string, string][] {
  const near = ["CA", "US", "GB", "AU"];
  const rest = COUNTRIES.filter((c) => !near.includes(c)).sort((a, b) => countryName(a).localeCompare(countryName(b)));
  return [...near, ...rest].map((c) => [c, `${flagOf(c)}  ${countryName(c)}`]);
}

export const SOCIAL_NAME: Record<Social, string> = { tiktok: "TikTok", snapchat: "Snapchat", instagram: "Instagram", x: "X", youtube: "YouTube", twitch: "Twitch" };
export const GAME_NAME: Record<Game, string> = { epic: "Fortnite", nintendo: "Nintendo", psn: "PlayStation", xbox: "Xbox", steam: "Steam", roblox: "Roblox" };
export const GAME_HINT: Record<Game, string> = { epic: "Epic username", nintendo: "Friend code", psn: "PSN ID", xbox: "Gamertag", steam: "Steam name", roblox: "Roblox name" };

export function Socials({ p, set }: { p: Profile; set(c: Partial<Profile>): void }) {
  return (
    <div className="rows">
      {(["snapchat", "instagram", "x", "youtube", "twitch"] as const).map((k) => (
        <div key={k}>
          <Box label={SOCIAL_NAME[k]} prefix="@" value={p[k]} onChange={(v) => set({ [k]: v, show: v && !p[k] ? toggle(p.show, k, true) : p.show })} autoCapitalize="none" autoComplete="off" spellCheck={false} />
          {p[k] && <Lever on={p.show.includes(k)} flip={(on) => set({ show: toggle(p.show, k, on) })}>Show it on my page</Lever>}
        </div>
      ))}
    </div>
  );
}
export function Games({ p, set }: { p: Profile; set(c: Partial<Profile>): void }) {
  const [open, setOpen] = useState<Game[]>(() => Object.keys(p.games) as Game[]);
  return (
    <>
      <div className="chips">
        {(Object.keys(GAME_NAME) as Game[]).map((g) => (
          <button type="button" key={g} aria-pressed={open.includes(g)} onClick={() => {
            const shut = open.includes(g);
            setOpen(shut ? open.filter((o) => o !== g) : [...open, g]);
            if (shut) set({ games: { ...p.games, [g]: "" }, show: toggle(p.show, g, false) });
          }}>{GAME_NAME[g]}</button>
        ))}
      </div>
      <div className="rows">
        {open.map((g) => (
          <div key={g}>
            <Box label={GAME_HINT[g]} value={p.games[g] ?? ""} onChange={(v) => set({ games: { ...p.games, [g]: v }, show: v && !p.games[g] ? toggle(p.show, g, true) : p.show })} autoCapitalize="none" autoComplete="off" spellCheck={false} />
            {p.games[g] && <Lever on={p.show.includes(g)} flip={(on) => set({ show: toggle(p.show, g, on) })}>Show it on my page</Lever>}
          </div>
        ))}
      </div>
    </>
  );
}

export const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1));
const monthName = (i: number) => MONTHS[i].toLocaleDateString(document.documentElement.lang || "en", { month: "long" });
/** A month and a day. That's all a birthday needs. */
export function BirthDay({ birth, set }: { birth: Birth; set(b: Birth): void }) {
  const days = birth.month ? new Date(2000, birth.month, 0).getDate() : 31;
  return (
    <div className="bday">
      <Drop label="Month" value={String(birth.month || "")} options={MONTHS.map((_, i) => [String(i + 1), monthName(i)])} onPick={(v) => { const month = Number(v); set(month ? { ...birth, month, day: Math.min(birth.day || 1, new Date(2000, month, 0).getDate()) } : NO_BIRTH); }} />
      <Drop label="Day" value={String(birth.day || "")} options={Array.from({ length: days }, (_, i) => [String(i + 1), String(i + 1)])} onPick={(v) => set({ ...birth, month: birth.month || 1, day: Number(v) || 1 })} />
    </div>
  );
}
/** The device's own picker inside our box: on a phone that's the familiar spinner. */
export function Drop({ label, value, options, onPick, blank = "Choose" }: { label: string; value: string; options: [string, string][]; onPick(v: string): void; blank?: string | null }) {
  return (
    <label className="box drop"><span>{label}</span><div><select value={value} onChange={(e: { target: { value: string } }) => onPick(e.target.value)}>{blank !== null && <option value="">{blank}</option>}{options.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></div></label>
  );
}
