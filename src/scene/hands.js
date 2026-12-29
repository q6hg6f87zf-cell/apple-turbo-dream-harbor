// @ts-nocheck
// Fingers on something you're having a look at. One turns it, two pinch it bigger and push it about, two quick taps come in close.
// A mouse wheel does the same as a pinch.
export function hands(el, { down, turn, up, pinch, pan, twice, grab = () => false }) {
  const off = new AbortController(), sig = { signal: off.signal, passive: false }, on = new Map(); let g = null, two = null, tapped = 0;
  const span = () => { const [a, b] = [...on.values()]; return { d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  el.addEventListener('pointerdown', e => {
    if (e.target.closest?.('button,input') || on.size > 1) return; on.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* a test finger */ }
    if (on.size === 1) { g = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0 }; down?.(); } else { g = null; two = span(); }
  }, sig);
  el.addEventListener('pointermove', e => {
    const p = on.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (on.size > 1) { const m = span(); pinch(m.d / two.d, m.x, m.y); pan(m.x - two.x, m.y - two.y); two = m; return; }
    if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; g.moved += Math.abs(dx) + Math.abs(dy); turn(dx, dy, Math.max(.004, (e.timeStamp - g.t) / 1000)); g.x = e.clientX; g.y = e.clientY; g.t = e.timeStamp;
  }, sig);
  const end = e => {
    if (!on.delete(e.pointerId)) return;
    if (on.size) { const [p] = on.values(); two = null; g = { x: p.x, y: p.y, t: e.timeStamp, moved: 99 }; return; } // One finger's still on it, so that one carries on.
    const tap = Boolean(g) && g.moved < 8 && e.type === 'pointerup'; g = two = null; up?.(tap); if (!tap) return; if (e.timeStamp - tapped < 330) { tapped = 0; twice?.(e.clientX, e.clientY); } else tapped = e.timeStamp;
  };
  el.addEventListener('pointerup', end, sig); el.addEventListener('pointercancel', end, sig);
  el.addEventListener('wheel', e => { if (!grab() && !e.ctrlKey) return; e.preventDefault(); pinch(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .004), e.clientX, e.clientY); }, sig);
  el.addEventListener('gesturestart', e => e.preventDefault(), sig); // Safari on a Mac.
  return () => off.abort();
}
