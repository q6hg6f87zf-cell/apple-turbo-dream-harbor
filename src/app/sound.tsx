import { Icon } from "./bits";

/** Small sounds and small shakes, made on the spot. */
let audio: AudioContext | null = null;
/** One soft note, off something you'd hit with a mallet: the note itself, and two quick bright ones above it that are gone at once. */
export function note(hz: number, long = 0.3, loud = 0.09, kind: OscillatorType = "sine") {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime;
    const soft = audio.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = Math.min(9000, hz * (kind === "sine" ? 12 : 5));
    soft.connect(audio.destination);
    for (const [k, v, s] of [[1, 1, 1.35], [3.93, 0.3, 0.32], [9.2, 0.1, 0.12]]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = k === 1 ? kind : "sine";
      o.frequency.value = Math.min(12_000, hz * k);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud * v * 1.25, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long * s);
      o.connect(g).connect(soft);
      o.start(t);
      o.stop(t + long * s + 0.05);
    }
  } catch {
    // No sound on this device.
  }
}
export const Sound = ({ quiet, hush }: { quiet: boolean; hush(): void }) => <button className="round" onClick={hush} aria-label={quiet ? "Turn sound on" : "Turn sound off"}><Icon d={quiet ? "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"} /></button>;
/** A tap you can feel, on phones that do that. */
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* Not this one. */ } };
