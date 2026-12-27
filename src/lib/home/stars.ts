/**
 * Where the sun, moon and planets stood when somebody was born. Real astronomy, kept short: good to about half a degree for
 * the moon and rising, better for the sun. Signs are the tropical ones everybody knows.
 */
export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
export type Sign = (typeof SIGNS)[number];
export const GLYPH: Record<Sign, string> = { Aries: "♈︎", Taurus: "♉︎", Gemini: "♊︎", Cancer: "♋︎", Leo: "♌︎", Virgo: "♍︎", Libra: "♎︎", Scorpio: "♏︎", Sagittarius: "♐︎", Capricorn: "♑︎", Aquarius: "♒︎", Pisces: "♓︎" };
export const ELEMENT = ["Fire", "Earth", "Air", "Water"] as const;
export const elementOf = (s: Sign) => ELEMENT[SIGNS.indexOf(s) % 4];
export type Birth = { month: number; day: number; /** 0 means they'd rather not say. */ year: number; /** "HH:MM", or empty. */ time: string; tz: string; lat: number | null; lon: number | null; place: string };
export const NO_BIRTH: Birth = { month: 0, day: 0, year: 0, time: "", tz: "", lat: null, lon: null, place: "" };
export type Chart = { sun: Sign; moon?: Sign; rising?: Sign; mercury?: Sign; venus?: Sign; mars?: Sign; jupiter?: Sign; saturn?: Sign; animal?: string; phase?: string };

const R = Math.PI / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;
const signAt = (deg: number): Sign => SIGNS[Math.floor(norm(deg) / 30)];
/** Days since noon, 1 January 2000. */
const days = (ms: number) => ms / 864e5 - 10957.5;
export function sunAt(ms: number) {
  const d = days(ms);
  const g = (357.529 + 0.98560028 * d) * R;
  return norm(280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
}
export function moonAt(ms: number) {
  const t = days(ms) / 36525;
  const L = 218.3164477 + 481267.88123421 * t;
  const D = (297.8501921 + 445267.1114034 * t) * R;
  const M = (357.5291092 + 35999.0502909 * t) * R;
  const N = (134.9633964 + 477198.8675055 * t) * R;
  const F = (93.272095 + 483202.0175233 * t) * R;
  const terms: [number, number][] = [[6.288774, N], [1.274027, 2 * D - N], [0.658314, 2 * D], [0.213618, 2 * N], [-0.185116, M], [-0.114332, 2 * F], [0.058793, 2 * D - 2 * N], [0.057066, 2 * D - M - N], [0.053322, 2 * D + N], [0.045758, 2 * D - M], [-0.040923, M - N], [-0.03472, D], [-0.030383, M + N], [0.015327, 2 * D - 2 * F], [-0.012528, N + 2 * F], [0.01098, N - 2 * F], [0.010675, 4 * D - N]];
  return norm(L + terms.reduce((s, [a, x]) => s + a * Math.sin(x), 0));
}
/** The sign coming up over the eastern horizon. */
export function risingAt(ms: number, lat: number, lon: number) {
  const d = days(ms);
  const lst = norm(280.46061837 + 360.98564736629 * d + lon) * R;
  const e = (23.4393 - 0.0000004 * d) * R;
  return norm(Math.atan2(Math.cos(lst), -(Math.sin(lst) * Math.cos(e) + Math.tan(lat * R) * Math.sin(e))) / R);
}
// JPL's simple orbits, 1800 to 2050: size, stretch, longitude, closest point, tilt, node, and how each drifts per century.
const ORBIT: Record<string, number[]> = {
  mercury: [0.38709927, 0.20563593, 252.2503235, 77.45779628, 7.00497902, 48.33076593, 0.00000037, 0.00001906, 149472.67411175, 0.16047689, -0.00594749, -0.12534081],
  venus: [0.72333566, 0.00677672, 181.9790995, 131.60246718, 3.39467605, 76.67984255, 0.0000039, -0.00004107, 58517.81538729, 0.00268329, -0.0007889, -0.27769418],
  earth: [1.00000261, 0.01671123, 100.46457166, 102.93768193, -0.00001531, 0, 0.00000562, -0.00004392, 35999.37244981, 0.32327364, -0.01294668, 0],
  mars: [1.52371034, 0.0933941, -4.55343205, -23.94362959, 1.84969142, 49.55953891, 0.00001847, 0.00007882, 19140.30268499, 0.44441088, -0.00813131, -0.29257343],
  jupiter: [5.202887, 0.04838624, 34.39644051, 14.72847983, 1.30439695, 100.47390909, -0.00011607, -0.00013253, 3034.74612775, 0.21252668, -0.00183714, 0.20469106],
  saturn: [9.53667594, 0.05386179, 49.95424423, 92.59887831, 2.48599187, 113.66242448, -0.0012506, -0.00050991, 1222.49362201, -0.41897216, 0.00193609, -0.28867794],
};
function spot(name: string, t: number): [number, number] {
  const o = ORBIT[name];
  const [a, e, L, w, I, O] = [0, 1, 2, 3, 4, 5].map((i) => o[i] + o[i + 6] * t);
  const M = (((L - w + 540) % 360) - 180) * R;
  let E = M;
  for (let i = 0; i < 8; i += 1) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const [p, n, i] = [(w - O) * R, O * R, I * R];
  return [(Math.cos(p) * Math.cos(n) - Math.sin(p) * Math.sin(n) * Math.cos(i)) * x + (-Math.sin(p) * Math.cos(n) - Math.cos(p) * Math.sin(n) * Math.cos(i)) * y, (Math.cos(p) * Math.sin(n) + Math.sin(p) * Math.cos(n) * Math.cos(i)) * x + (-Math.sin(p) * Math.sin(n) + Math.cos(p) * Math.cos(n) * Math.cos(i)) * y];
}
export function planetAt(name: string, ms: number) {
  const t = days(ms) / 36525;
  const [x, y] = spot(name, t);
  const [u, v] = spot("earth", t);
  // The orbits are measured from the year 2000; signs move with the seasons, about a degree every 72 years.
  return norm(Math.atan2(y - v, x - u) / R + 1.397 * t);
}
/** A clock time somewhere, as a real moment. */
export function momentOf(y: number, mo: number, d: number, time: string, tz: string) {
  const [h, m] = (time || "12:00").split(":").map(Number);
  const want = Date.UTC(y, mo - 1, d, h, m);
  let at = want;
  try {
    const f = new Intl.DateTimeFormat("en-US", { timeZone: tz || "UTC", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
    for (let i = 0; i < 3; i += 1) {
      const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, Number(x.value)]));
      at += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    }
  } catch {
    // A zone this device doesn't know: treat it as UTC.
  }
  return at;
}
const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
const PHASES = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
/** Chinese New Year falls on the second new moon after the winter solstice, give or take. */
function animalOf(ms: number, y: number) {
  let t = Date.UTC(y, 0, 21, 0);
  for (let i = 0; i < 31 * 24; i += 1, t += 36e5) { const a = norm(moonAt(t) - sunAt(t)); const b = norm(moonAt(t + 36e5) - sunAt(t + 36e5)); if (a > 300 && b < 60) break; }
  const beijing = 8 * 36e5;
  const day = (x: number) => Math.floor((x + beijing) / 864e5);
  return ANIMALS[(((day(ms) >= day(t) ? y : y - 1) - 4) % 12 + 12) % 12];
}
/** Everything that can honestly be said from what they gave. No time, no rising; no year, only the sun. */
export function chart(b: Birth): Chart | null {
  if (!b.month || !b.day) return null;
  const at = momentOf(b.year || 2001, b.month, b.day, b.time, b.tz);
  const sun = signAt(sunAt(at));
  if (!b.year) return { sun };
  // Without a time, the moon is only told when it stayed in one sign all day.
  const [m0, m1] = [signAt(moonAt(at - (b.time ? 0 : 12 * 36e5))), signAt(moonAt(at + (b.time ? 0 : 12 * 36e5)))];
  return {
    sun, ...(m0 === m1 ? { moon: m0 } : {}), ...(b.time && b.lat !== null && b.lon !== null && Math.abs(b.lat) < 66 ? { rising: signAt(risingAt(at, b.lat, b.lon)) } : {}),
    mercury: signAt(planetAt("mercury", at)), venus: signAt(planetAt("venus", at)), mars: signAt(planetAt("mars", at)), jupiter: signAt(planetAt("jupiter", at)), saturn: signAt(planetAt("saturn", at)),
    animal: animalOf(at, b.year), phase: PHASES[Math.floor(norm(moonAt(at) - sunAt(at) + 22.5) / 45) % 8],
  };
}
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function readBirth(v: unknown): Birth {
  const b = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown, lo: number, hi: number) => (typeof x === "number" && x >= lo && x <= hi ? x : null);
  const month = Math.trunc(n(b.month, 1, 12) ?? 0);
  const day = month ? Math.trunc(n(b.day, 1, DAYS_IN[month - 1]) ?? 0) : 0;
  if (!month || !day) return NO_BIRTH;
  return { month, day, year: Math.trunc(n(b.year, 1900, 2008) ?? 0), time: typeof b.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : "", tz: typeof b.tz === "string" && /^[\w+-]+(\/[\w+-]+){0,2}$/.test(b.tz) && b.tz.length < 50 ? b.tz : "", lat: n(b.lat, -90, 90), lon: n(b.lon, -180, 180), place: typeof b.place === "string" ? b.place.replace(/[<>\n]/g, "").slice(0, 80) : "" };
}
