import { Icon } from "./bits";

/** Small sounds and small shakes, made on the spot. */
let audio: AudioContext | null = null;
/** One soft note. */
export function note(hz: number, long = 0.3, loud = 0.09, kind: OscillatorType = "triangle") {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    const t = audio.currentTime;
    o.type = kind;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + long + 0.05);
  } catch {
    // No sound on this device.
  }
}
export const Sound = ({ quiet, hush }: { quiet: boolean; hush(): void }) => <button className="round" onClick={hush} aria-label={quiet ? "Turn sound on" : "Turn sound off"}><Icon d={quiet ? "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"} /></button>;
/** A tap you can feel, on phones that do that. */
export const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* Not this one. */ } };
