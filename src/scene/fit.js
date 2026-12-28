// @ts-nocheck
// How big a scene is drawn. It remembers what it asked for and only asks again when that changes. Reading the size back off
// the canvas instead goes wrong: browsers round half a dot their own way, it never matches, and the scene rebuilds itself every frame.
export const fitter = (gl, canvas) => {
  let W = 0, H = 0, R = 0;
  const fit = (ratio) => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return null; const fresh = w !== W || h !== H || ratio !== R; if (fresh) { W = w; H = h; R = ratio; gl.setPixelRatio(1); gl.setSize(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), false); } return { w, h, fresh }; };
  /** Somebody else changed the size (a photo, say), so work it out again next time. */
  fit.again = () => { W = H = R = 0; };
  return fit;
};
