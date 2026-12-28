import { useEffect, useMemo, useState } from "react";
import type { Home } from "../lib/home/shape";
import { chart, elementOf, GLYPH, moonAt, sunAt, type Birth, type Chart, type Sign } from "../lib/home/stars";
import { change } from "./api";
import { findPlace, zoneName, zones } from "./birthplace";
import { Icon } from "./bits";
import type { Engine } from "./engine";
import { BirthDay, Box, countryOptions, Drop, Lever, toggle } from "./fields";
import { Page } from "./Win";

const PLACES = ["sun", "moon", "rising", "mercury", "venus", "mars", "jupiter", "saturn"] as const;
const PLACE_NAME: Record<(typeof PLACES)[number], string> = { sun: "Sun", moon: "Moon", rising: "Rising", mercury: "Mercury", venus: "Venus", mars: "Mars", jupiter: "Jupiter", saturn: "Saturn" };
const PLACE_MEANS: Record<(typeof PLACES)[number], string> = { sun: "Who you are", moon: "How you feel things", rising: "How you walk in", mercury: "How you talk", venus: "How you love", mars: "How you go after things", jupiter: "Where you get lucky", saturn: "What you work for" };
/** Tyrone's take on each sign. Said with affection. */
const TAKE: Record<Sign, string> = {
  Aries: "Starts the race, then asks where it's going.", Taurus: "Moves when ready. Not a minute before.", Gemini: "Two conversations going, and winning both.", Cancer: "Soft centre, solid shell, remembers everything.",
  Leo: "Walks in like the porch light's for them. It is.", Virgo: "Already noticed. Already fixed it.", Libra: "Hears both sides, then can't pick a sandwich.", Scorpio: "Knows more than they're saying, partner.",
  Sagittarius: "Boots on, map optional.", Capricorn: "Building something. Won't mention it till it's done.", Aquarius: "Tuned to a station nobody else gets.", Pisces: "Half here, half somewhere prettier.",
};
const pair = (c: Chart) => PLACES.filter((p) => c[p]).map((p) => [p, c[p]!] as const);
export function phaseNow(ms = Date.now()) {
  const a = (((moonAt(ms) - sunAt(ms)) % 360) + 360) % 360;
  return { angle: a, lit: Math.round(((1 - Math.cos((a * Math.PI) / 180)) / 2) * 100), name: ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"][Math.floor((a + 22.5) / 45) % 8] };
}
/** The moon as it really looks tonight, from up north. */
export function MoonNow({ size = 64 }: { size?: number }) {
  const { angle, name } = phaseNow();
  const k = Math.cos((angle * Math.PI) / 180);
  const right = angle < 180;
  // The lit edge is half a circle, the shadow's edge is half an ellipse.
  const d = `M50 4A46 46 0 0 ${right ? 1 : 0} 50 96A${Math.abs(k) * 46} 46 0 0 ${(right ? k > 0 : k < 0) ? 0 : 1} 50 4Z`;
  return (
    <svg className="moonnow" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={name}>
      <circle cx="50" cy="50" r="46" fill="#1b2350" /><path d={d} fill="#ffeec2" />
      <g fill="#c9a96a" opacity=".32"><circle cx="38" cy="36" r="9" /><circle cx="62" cy="58" r="12" /><circle cx="44" cy="70" r="5" /><circle cx="66" cy="30" r="5" /></g>
      <path d={d} fill="none" /><circle cx="50" cy="50" r="46" fill="none" stroke="#8f9be0" strokeOpacity=".5" strokeWidth="1.5" />
    </svg>
  );
}
export function Signs({ c }: { c: Chart }) {
  return <ul className="signs">{pair(c).slice(0, 3).map(([p, s]) => <li key={p} className={`e-${elementOf(s).toLowerCase()}`}><i aria-hidden="true" translate="no">{GLYPH[s]}</i><div><small>{PLACE_NAME[p]}</small><b>{s}</b></div></li>)}</ul>;
}

/** Birthday, birth chart, and tonight's moon. */
export function Stars({ home, refresh, say, ask }: { home: Extract<Home, { state: "in" }>; refresh(): Promise<void>; say: Engine["say"]; ask(q: string): void }) {
  const c = home.stars;
  const p = home.profile;
  const [open, setOpen] = useState(!c);
  const now = phaseNow();
  return (
    <Page className="starry-app">
      <div className="tonight"><MoonNow size={96} /><div><h3>{now.name}</h3><p>{now.lit}% lit tonight</p></div></div>
      {c && (
        <>
          <div className="bigsign"><i aria-hidden="true" translate="no">{GLYPH[c.sun]}</i><div><h3>{c.sun}</h3><p>{TAKE[c.sun]}</p></div></div>
          <ul className="chart">{pair(c).map(([k, s]) => <li key={k}><i aria-hidden="true" translate="no" className={`e-${elementOf(s).toLowerCase()}`}>{GLYPH[s]}</i><div><b>{PLACE_NAME[k]} in {s}</b><span>{PLACE_MEANS[k]}</span></div></li>)}
            {c.animal && <li><i aria-hidden="true">{ANIMAL[c.animal]}</i><div><b>Year of the {c.animal}</b><span>Chinese zodiac</span></div></li>}
            {c.phase && <li><i aria-hidden="true">🌙</i><div><b>{c.phase}</b><span>The moon you were born under</span></div></li>}
          </ul>
          {(!c.moon || !c.rising) && <p className="fine">{!p.birth.year ? "Add your birth year for your moon and planets." : !c.rising ? "Add the time and town you were born for your rising sign." : "The moon changed signs the day you were born. Add a time and we'll know which."}</p>}
          <div className="stack"><button className="b pri" onClick={() => ask(`Read my stars, Tyrone. ${pair(c).map(([k, s]) => `${PLACE_NAME[k]} in ${s}`).join(", ")}.`)}>Ask Tyrone to read them</button></div>
          <Lever on={p.show.includes("birthday")} flip={(on) => void change({ profile: { show: toggle(p.show, "birthday", on) } }).then(refresh)}>Birthday on my card and the calendar</Lever>
          <Lever on={p.show.includes("stars")} flip={(on) => void change({ profile: { show: toggle(p.show, "stars", on) } }).then(refresh)}>Signs on my card and porch</Lever>
        </>
      )}
      {open ? <Details birth={p.birth} country={p.country} done={async (birth) => { const r = await change({ profile: { birth } }); if (!r.ok) return false; await refresh(); setOpen(false); document.querySelector("[data-app=stars] .page-in")?.scrollTo({ top: 0 }); say(birth.month ? "Got it, partner. Clearest sky I've seen all week." : "Forgotten, partner.", "nod"); return true; }} />
        : <div className="stack"><button className="b sec" onClick={() => setOpen(true)}>Change my birth details</button></div>}
      <p className="fine">Only you and Brent can see your year, time and town. Signs come from real sky positions. What they mean is just for fun.</p>
    </Page>
  );
}
const ANIMAL: Record<string, string> = { Rat: "🐀", Ox: "🐂", Tiger: "🐅", Rabbit: "🐇", Dragon: "🐉", Snake: "🐍", Horse: "🐎", Goat: "🐐", Monkey: "🐒", Rooster: "🐓", Dog: "🐕", Pig: "🐖" };

function Details({ birth, country: home, done }: { birth: Birth; country: string; done(b: Birth): Promise<boolean> }) {
  const [b, setB] = useState(birth);
  const [town, setTown] = useState(birth.place.split(",")[0]);
  const [country, setCountry] = useState(home || "CA");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const all = useMemo(zones, []);
  const years = useMemo(() => Array.from({ length: 2008 - 1920 + 1 }, (_, i) => String(2008 - i)), []);
  useEffect(() => {
    if (!town.trim() || (birth.place && town === birth.place.split(",")[0])) return;
    let old = false;
    const t = setTimeout(() => void findPlace(town, country).then((f) => { if (old) return; setNote(f ? "" : "I don't have that town. Try the nearest bigger one."); setB((o) => ({ ...o, ...(f ?? { lat: null, lon: null, place: "" }) })); }), 450);
    return () => { old = true; clearTimeout(t); };
  }, [town, country, birth.place]);
  const c = chart(b);
  return (
    <form className="rows card2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); if (!(await done(b))) setNote("That didn't save. Try again in a moment."); setBusy(false); }}>
      <h3>When were you born?</h3>
      <BirthDay birth={b} set={(n) => setB(n)} />
      {b.month > 0 && (
        <>
          <Drop label="Year (kept private)" value={String(b.year || "")} blank="Rather not say" options={years.map((y) => [y, y])} onPick={(v) => setB({ ...b, year: Number(v) || 0 })} />
          {b.year > 0 && (
            <>
              <Box label="Time, if you know it" type="time" value={b.time} onChange={(time) => setB({ ...b, time })} />
              {b.time && <><Drop label="Country you were born in" value={country} blank={null} options={countryOptions()} onPick={setCountry} /><Box label="Town you were born in" value={town} onChange={setTown} maxLength={60} autoComplete="off" /></>}
              {b.time && b.lat !== null && all.length > 0 && <Drop label="Clocks there follow" value={b.tz} blank={null} options={all.map((z) => [z, zoneName(z)])} onPick={(tz) => setB({ ...b, tz })} />}
            </>
          )}
          {c && <p className="soft" role="status">{pair(c).slice(0, 3).map(([k, s]) => `${PLACE_NAME[k]} in ${s}`).join(", ")}</p>}
        </>
      )}
      {note && <p className="trouble" role="status">{note}</p>}
      <button className="b pri" disabled={busy || !b.month || !b.day}>Save</button>
      {birth.year > 0 && <button type="button" className="b sec" onClick={() => void done({ ...birth, year: 0, time: "", tz: "", lat: null, lon: null, place: "" })}><Icon d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" />Forget the year and the place</button>}
    </form>
  );
}
