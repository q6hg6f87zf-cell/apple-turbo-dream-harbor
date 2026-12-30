/**
 * Which way is down. Turns what a phone says about how it's being held into the few things Georgie cares about: how far it's
 * tipped, whether he can hold on, which edge of the screen is the floor now, and whether somebody's shaking it. No page and
 * no clock in here, so all of it can be tested. Listening to the phone is app/motion.ts, and what he does about it is
 * app/roaming.ts.
 */
export type Side = "down" | "left" | "up" | "right";
/** Gravity on the glass: right and down, 0 to 1. A phone flat on a table has hardly any. */
export type Pull = { x: number; y: number };
/** How the phone's being held, as he feels it. */
export type Felt = {
  /** The edge he'd fall towards. */
  side: Side;
  /** How far off straight down it is, going by that edge, in radians. More than nothing is towards the right of the screen (or clockwise, on the others). */
  lean: number;
  /** It's too steep to stand up on. */
  slip: boolean;
  /** 0 to 1, how hard it's being shaken. Once it's over one it's all he can do to keep his wheel on. */
  shake: number;
  /** He's being thrown about. */
  tossed: boolean;
};
const RAD = Math.PI / 180;
/** Which way each edge is, as an angle from straight down: right is a quarter turn, up is half of one. */
export const TURN: Record<Side, number> = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
/** The short way round from one angle to another. */
export const between = (a: number, b: number) => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

/**
 * What a phone reports (`beta` tipped towards you, `gamma` tipped to the side, in degrees) as gravity on the glass. `turned` is how
 * far the page has been turned round to suit how it's held, so down is always down on the page.
 */
export function pullOf(beta: number, gamma: number, turned = 0): Pull {
  const [b, g] = [beta * RAD, gamma * RAD];
  const x = Math.cos(b) * Math.sin(g);
  const y = Math.sin(b);
  const a = Math.round(turned / 90) % 4;
  const [c, s] = [[1, 0], [0, -1], [-1, 0], [0, 1]][(a + 4) % 4];
  return { x: x * c - y * s, y: x * s + y * c };
}

/** Too steep at this, and he's got his footing again once it's back under that. */
const SLIP = 25 * RAD, GRIP = 13 * RAD;
/** He'll go over to another edge once it's this far round, if it stays that way for a moment. */
const OVER = 62 * RAD;
/** Less gravity on the glass than this and the phone's as good as flat, so there's no telling. */
const FLAT = 0.34;
/** A gentle slope he can hold on to however it's turned: this much of a pull sideways gets his wheel going. */
const TUG = 0.33;
/** And it has to be properly over, or anybody reading in bed with the phone above their face would have him on the ceiling. */
const SURE: Record<Side, number> = { down: 0, left: 0.42, right: 0.42, up: 0.5 };

/** Somebody to keep track of it. Give `step` each reading and how long since the last one. */
export function feeler() {
  let side: Side = "down";
  let turning = 0;
  let slipping = 0;
  let slip = false;
  /** An angle he's got used to. People read lying on their side, and he can't spend the evening hanging off an icon. */
  let used = 0;
  let still = 0;
  let was = 0;
  let shake = 0;
  let tossed = false;
  let calm = 0;
  let peak = 0;
  let since = 9;
  return {
    step(p: Pull | null, jolt: number, dt: number): Felt {
      since += dt;
      // Three hard goes in under a second is a shake. One is somebody putting it down on a table.
      if (jolt > 13 && since > 0.09) { peak = since < 0.45 ? peak + 1 : 1; since = 0; if (peak >= 3) shake = Math.min(1, shake + 0.34); }
      shake = Math.max(0, shake - dt * 0.75);
      if (shake > 0.3) { tossed = true; calm = 0; } else if (tossed && (calm += dt) > 0.22) { tossed = false; peak = 0; }
      if (!p) { side = "down"; slip = false; used = still = 0; return { side, lean: 0, slip, shake, tossed }; }
      const m = Math.hypot(p.x, p.y);
      const raw = Math.atan2(p.x, p.y);
      if (m < FLAT) {
        // Flat on its back. He stays on whatever he's stood on, and only leans as much as there is to lean on.
        turning = slipping = 0;
        slip = false;
        return { side, lean: side === "down" ? Math.atan2(p.x, Math.max(p.y, 0.5)) : 0, slip, shake, tossed };
      }
      // Held the same way for a good while and it isn't straight: that's just how they're lying. That's down, then, until they move.
      if (Math.abs(between(was, raw)) > 9 * RAD) { was = raw; still = 0; }
      still += dt;
      if (used && (Math.abs(between(used, raw)) > 34 * RAD || Math.abs(raw) < GRIP)) used = 0;
      if (!used && still > (side === "down" ? 7 : 15) && (slip || side !== "down")) { used = raw; side = "down"; }
      const a = between(used, raw);
      // Which edge?
      const off = between(TURN[side], a);
      if (Math.abs(off) > OVER) { turning += dt; if (turning > 0.16) { turning = 0; let best = side; for (const s of ["down", "right", "up", "left"] as const) if (Math.abs(between(TURN[s], a)) < Math.abs(between(TURN[best], a))) best = s; if (best !== side && m > SURE[best]) { side = best; slip = false; slipping = 0; } } } else turning = 0;
      const lean = between(TURN[side], a);
      const tug = m * Math.abs(Math.sin(lean));
      if (slip ? Math.abs(lean) < GRIP || tug < TUG * 0.6 : Math.abs(lean) > SLIP && tug > TUG) { slipping += dt; if (slipping > (slip ? 0.22 : 0.12)) { slip = !slip; slipping = 0; } } else slipping = 0;
      return { side, lean, slip, shake, tossed };
    },
  };
}
export type Feeler = ReturnType<typeof feeler>;

/** When somebody's knocking, how he knocks back: the same number, at the same gaps, in seconds from the first. */
export function answer(knocks: number[]): { at: number[]; tune: boolean } {
  const k = knocks.slice(-9);
  const gaps = k.slice(1).map((t, i) => t - k[i]);
  // Shave and a haircut. Everybody knows how that finishes.
  if (gaps.length === 4) {
    const [a, b, c, d] = gaps;
    const [long, short] = [(a + d) / 2, (b + c) / 2];
    if (long / short > 1.4 && long / short < 2.9 && Math.abs(a - d) < long * 0.5 && Math.abs(b - c) < short * 0.6) return { at: [0, a], tune: true };
  }
  const at = [0];
  for (const g of gaps) at.push(at[at.length - 1] + Math.min(0.7, Math.max(0.11, g)));
  return { at, tune: false };
}
