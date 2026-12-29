/**
 * Whether this phone has had trouble with one of the big 3D places. If a visit starts and never gets going (the browser gave up on
 * the page), or the graphics are taken away, the next one is built lighter. It tries the full thing again a day later.
 */
export const roughly = (name: string) => {
  const me = {
    is() { try { const at = Number(localStorage.getItem(`${name}-rough`) ?? 0); return Date.now() - at < 86_400_000; } catch { return false; } },
    on() { try { localStorage.setItem(`${name}-rough`, String(Date.now())); } catch { /* It just tries the full one next time. */ } },
    start() { try { if (localStorage.getItem(`${name}-starting`)) me.on(); localStorage.setItem(`${name}-starting`, "1"); } catch { /* Same. */ } },
    done() { try { localStorage.removeItem(`${name}-starting`); } catch { /* Same. */ } },
  };
  return me;
};
