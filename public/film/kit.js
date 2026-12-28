// The room Tyrone's videos are drawn in. This runs inside a worker, inside a sealed frame: no network, no page, nobody's
// account, nothing but a canvas and these tools. It's sent in as text, so it's plain JavaScript and isn't built.
(() => {
  "use strict";
  const post = self.postMessage.bind(self);
  for (const k of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "importScripts", "indexedDB", "caches", "BroadcastChannel", "Worker", "SharedWorker", "navigator"]) try { Object.defineProperty(self, k, { value: undefined, configurable: false }); } catch { /* It's shut from outside too. */ }
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const map = (v, a, b, c, d) => c + ((v - a) / (b - a || 1e-9)) * (d - c);
  const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a || 1e-9)); return k * k * (3 - 2 * k); };
  const ease = {
    in: (k) => clamp(k) ** 3, out: (k) => 1 - (1 - clamp(k)) ** 3, inOut: (k) => { k = clamp(k); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; },
    expo: (k) => (clamp(k) >= 1 ? 1 : 1 - 2 ** (-10 * clamp(k))), back: (k) => { k = clamp(k) - 1; return 1 + 2.70158 * k ** 3 + 1.70158 * k ** 2; },
    elastic: (k) => { k = clamp(k); return k === 0 || k === 1 ? k : 2 ** (-10 * k) * Math.sin(((k * 10 - 0.75) * TAU) / 3) + 1; }, bounce: (k) => { k = clamp(k); const n = 7.5625; const d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + 0.75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + 0.9375 : n * (k -= 2.625 / d) * k + 0.984375; },
  };
  const rgb = (h) => { const s = String(h).trim(); let m = /^#?([0-9a-f]{3})$/i.exec(s); if (m) return [...m[1]].map((c) => parseInt(c + c, 16)); m = /^#?([0-9a-f]{6})/i.exec(s); if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)); m = s.match(/[\d.]+/g); return m && m.length >= 3 && s.startsWith("rgb") ? m.slice(0, 3).map(Number) : [255, 255, 255]; };
  const rgba = (h, a = 1) => { const [r, g, b] = rgb(h); return `rgba(${r | 0},${g | 0},${b | 0},${clamp(a)})`; };
  const blend = (a, b, k) => { const [x, y] = [rgb(a), rgb(b)]; return `#${x.map((v, i) => Math.round(clamp(mix(v, y[i], k), 0, 255)).toString(16).padStart(2, "0")).join("")}`; };
  const hsl = (h, s = 100, l = 50, a = 1) => { const f = (n) => { const k = (n + (((h % 360) + 360) % 360) / 30) % 12; const q = (s / 100) * Math.min(l / 100, 1 - l / 100); return Math.round(255 * (l / 100 - q * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return a >= 1 ? `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}` : `rgba(${f(0)},${f(8)},${f(4)},${clamp(a)})`; };

  let film = null;
  let S = null;
  let main = null;
  let px = 1;
  const fonts = { title: "Boldonse", body: "National Park", hand: "Caveat", script: "Pacifico", type: "Special Elite", fun: "Bungee", serif: "Playfair Display", retro: "Righteous" };

  async function open({ code, W, H, T, FPS, scale, seed, faces, cast, mine, from, whole }) {
    px = scale;
    if (typeof FontFace !== "undefined" && self.fonts) for (const [n, b] of Object.entries(faces ?? {})) try { const f = new FontFace(fonts[n] ?? n, b); await f.load(); self.fonts.add(f); } catch { /* The phone's own will do. */ }
    let h = (seed >>> 0) || 1;
    const rand = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // A film has to come out the same every time it's shot, so there's only one kind of chance, and no clock.
    Math.random = rand;
    const perm = new Uint8Array(512); { const p = Array.from({ length: 256 }, (_, i) => i); let q = 7919; for (let i = 255; i > 0; i -= 1) { q = (q * 16807) % 2147483647; const j = q % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i += 1) perm[i] = p[i & 255]; }
    const grad = (g, x, y, z) => { g &= 15; const u = g < 8 ? x : y; const v = g < 4 ? y : g === 12 || g === 14 ? x : z; return ((g & 1) ? -u : u) + ((g & 2) ? -v : v); };
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const noise = (x, y = 0, z = 0) => { const [X, Y, Z] = [Math.floor(x) & 255, Math.floor(y) & 255, Math.floor(z) & 255]; x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z); const [u, v, w] = [fade(x), fade(y), fade(z)]; const [A, B] = [perm[X] + Y, perm[X + 1] + Y]; const [a, b, c, d] = [perm[A] + Z, perm[A + 1] + Z, perm[B] + Z, perm[B + 1] + Z]; return mix(mix(mix(grad(perm[a], x, y, z), grad(perm[c], x - 1, y, z), u), mix(grad(perm[b], x, y - 1, z), grad(perm[d], x - 1, y - 1, z), u), v), mix(mix(grad(perm[a + 1], x, y, z - 1), grad(perm[c + 1], x - 1, y, z - 1), u), mix(grad(perm[b + 1], x, y - 1, z - 1), grad(perm[d + 1], x - 1, y - 1, z - 1), u), v), w); };
    const fbm = (x, y = 0, z = 0, n = 4) => { let [v, a, f] = [0, 0.5, 1]; for (let i = 0; i < n; i += 1) { v += a * noise(x * f, y * f, z * f); a *= 0.5; f *= 2.03; } return v; };
    const layer = (w = W, hh = H) => { const c = new OffscreenCanvas(Math.max(1, Math.ceil(w * px)), Math.max(1, Math.ceil(hh * px))); const x = c.getContext("2d"); x.scale(px, px); x.w = w; x.h = hh; x.lineCap = "round"; x.lineJoin = "round"; return x; };
    /** Puts one layer on another at its own size. */
    const stamp = (c, l, x = 0, y = 0, w = l.w, hh = l.h) => c.drawImage(l.canvas, x, y, w, hh);
    const soft = new Map();
    /** A ball of light. Painted once per colour and stamped from then on, so hundreds cost almost nothing. */
    const glow = (c, x, y, r, color = "#ffffff", a = 1) => {
      if (!(r > 0) || a <= 0) return;
      let s = soft.get(color);
      if (!s) { if (soft.size > 400) soft.clear(); s = new OffscreenCanvas(128, 128); const q = s.getContext("2d"); const g = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [k, v] of [[0, 1], [0.12, 0.72], [0.3, 0.32], [0.55, 0.1], [0.8, 0.02], [1, 0]]) g.addColorStop(k, rgba(color, v)); q.fillStyle = g; q.fillRect(0, 0, 128, 128); soft.set(color, s); }
      const was = c.globalAlpha; c.globalAlpha = was * clamp(a); c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = was;
    };
    const small = [0.5, 0.25, 0.125].map((k) => new OffscreenCanvas(Math.ceil(W * px * k), Math.ceil(H * px * k)));
    /** Makes whatever's bright spill over a little, the way it does through a lens. */
    const bloom = (c, amount = 0.6) => { let from = c.canvas; for (const s of small) { const q = s.getContext("2d"); q.globalCompositeOperation = "copy"; q.imageSmoothingQuality = "high"; q.drawImage(from, 0, 0, s.width, s.height); if (from === c.canvas) { q.globalCompositeOperation = "multiply"; q.drawImage(s, 0, 0); } from = s; } c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "screen"; c.imageSmoothingQuality = "high"; c.globalAlpha = clamp(amount) * 0.42; for (const s of small) c.drawImage(s, 0, 0, c.canvas.width, c.canvas.height); c.restore(); };
    let edge = null;
    const vignette = (c, a = 0.5) => { edge ??= (() => { const l = layer(); const g = l.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.hypot(W, H) * 0.56); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)"); l.fillStyle = g; l.fillRect(0, 0, W, H); return l; })(); c.save(); c.globalAlpha = clamp(a); c.globalCompositeOperation = "source-over"; stamp(c, edge); c.restore(); };
    let specks = null;
    const grain = (c, a = 0.06) => { if (!specks) { specks = new OffscreenCanvas(256, 256); const q = specks.getContext("2d"); const d = q.createImageData(256, 256); let k = 99; for (let i = 0; i < d.data.length; i += 4) { k = (k * 16807) % 2147483647; d.data[i] = d.data[i + 1] = d.data[i + 2] = k & 255; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); } c.save(); c.globalAlpha = clamp(a); c.globalCompositeOperation = "overlay"; const [ox, oy] = [Math.floor(rand() * 256), Math.floor(rand() * 256)]; for (let y = -oy; y < H; y += 256) for (let x = -ox; x < W; x += 256) c.drawImage(specks, x, y); c.restore(); };
    /** Words. `max` shrinks them until they fit. Hands back how wide they came out. */
    const text = (c, str, x, y, o = {}) => {
      const { size = 48, font = "body", weight = 700, color = "#ffffff", align = "center", base = "middle", track = 0, max = 0, glow: g = 0, glowColor, stroke, width = 0, alpha = 1 } = o;
      c.save();
      c.globalAlpha *= clamp(alpha); c.textAlign = "left"; c.textBaseline = base;
      const set = (z) => { c.font = `${font === "body" ? weight : 400} ${z}px "${fonts[font] ?? font}","National Park",system-ui,sans-serif`; };
      const L = String(str).split("\n");
      const wide = (l) => (track ? [...l].reduce((s, q) => s + c.measureText(q).width + track, -track) : c.measureText(l).width);
      let z = size; set(z);
      const most = Math.max(...L.map(wide));
      if (max && most > max) { z = (size * max) / most; set(z); }
      // Some of these faces stand taller than their size says, so lines are spaced by what they really measure.
      const m = c.measureText("Hgj");
      const tall = L.length > 1 ? Math.max(z * 1.16, ((m.actualBoundingBoxAscent || 0) + (m.actualBoundingBoxDescent || 0)) * 1.12) : 0;
      L.forEach((l, i) => {
        const w = wide(l);
        const yy = y + (i - (L.length - 1) / 2) * tall;
        let at = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
        const bits = track ? [...l] : [l];
        if (g) { c.shadowColor = glowColor ?? color; c.shadowBlur = g * px; }
        for (const q of bits) { if (stroke) { c.strokeStyle = stroke; c.lineWidth = width || z * 0.08; c.strokeText(q, at, yy); } c.fillStyle = color; c.fillText(q, at, yy); at += c.measureText(q).width + track; }
      });
      c.restore();
      return Math.min(most, max || most);
    };
    /** A picture painted by a fragment shader. `body` has uv (0 to 1), p (centred, square), t, res, and sets col. Extra uniforms are floats. */
    const shader = (body, w = W, hh = H) => {
      const cv = new OffscreenCanvas(Math.ceil(w * px), Math.ceil(hh * px));
      const g = cv.getContext("webgl2", { premultipliedAlpha: false, preserveDrawingBuffer: true });
      if (!g) throw new Error("no shaders on this phone");
      const names = [...new Set([...body.matchAll(/\bu_[a-zA-Z0-9]+\b/g)].map((m) => m[0]))];
      const fs = `#version 300 es\nprecision highp float;in vec2 uv;out vec4 o_;uniform float t;uniform vec2 res;${names.map((n) => `uniform float ${n};`).join("")}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<6;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 pal(float k,vec3 a,vec3 b,vec3 c,vec3 d){return a+b*cos(6.28318*(c*k+d));}
void main(){vec2 p=(uv-.5)*res/min(res.x,res.y);vec3 col=vec3(0);float alpha=1.;
${body}
o_=vec4(col,alpha);}`;
      const make = (kind, src) => { const s = g.createShader(kind); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(`shader: ${(g.getShaderInfoLog(s) || "").slice(0, 300)}`); return s; };
      const pr = g.createProgram();
      g.attachShader(pr, make(g.VERTEX_SHADER, "#version 300 es\nout vec2 uv;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=q;gl_Position=vec4(q*2.-1.,0,1);}"));
      g.attachShader(pr, make(g.FRAGMENT_SHADER, fs)); g.linkProgram(pr); g.useProgram(pr); g.viewport(0, 0, cv.width, cv.height);
      const at = Object.fromEntries([...names, "t", "res"].map((n) => [n, g.getUniformLocation(pr, n)]));
      return (time = 0, more = {}) => { g.uniform1f(at.t, time); g.uniform2f(at.res, w, hh); for (const n of names) g.uniform1f(at[n], Number(more[n] ?? more[n.slice(2)] ?? 0)); g.drawArrays(g.TRIANGLES, 0, 3); return { canvas: cv, w, h: hh }; };
    };
    const range = (a, b) => a + rand() * (b - a);
    S = { W, H, T, FPS, TAU, rand, range, pick: (a) => a[Math.floor(rand() * a.length)], times: (n, f) => Array.from({ length: n }, (_, i) => f(i)), noise, fbm, clamp, mix, map, smooth, ease, rgba, blend, hsl, layer, stamp, glow, bloom, vignette, grain, text, shader, FROM: from ?? 0, WHOLE: whole ?? T, mine: mine ?? {} };
    // Tyrone, Georgie and the critters. They were made for a page, so they get a stand-in for the little of one they use.
    if (cast) {
      const canvasOnly = { createElement: (n) => { if (n !== "canvas") throw new Error("only canvases here"); const c = new OffscreenCanvas(1, 1); c.style = {}; return c; } };
      canvasOnly.createElementNS = (_, n) => canvasOnly.createElement(n);
      const given = (u) => Promise.resolve(String(u).endsWith("mini.bin") ? new Response(cast.mini) : new Response("", { status: 404 }));
      const hold = {};
      const front = new Proxy(self, { get: (o, n) => (n === "castKit" ? hold.k : typeof o[n] === "function" && !String(o[n]).startsWith("class") ? o[n].bind(o) : o[n]), set: (o, n, v) => { if (n === "castKit") hold.k = v; else o[n] = v; return true; } });
      new Function("self", "document", "fetch", cast.code)(front, canvasOnly, given);
      S.stage3d = (await hold.k(px, cast.metal)).stage;
    }
    main = layer();
    // Setting up may wait for something, the cast above all.
    const Later = Object.getPrototypeOf(async function () {}).constructor;
    film = await new Later("s", `"use strict";\n${code}\n`)(S);
    if (!film || typeof film.draw !== "function") throw new Error("the code has to end with: return { draw(c, t) { ... } }");
    let notes = [];
    if (typeof film.sound === "function") { try { notes = film.sound() ?? []; } catch (e) { notes = []; post({ hum: String(e && e.message) }); } }
    post({ ready: true, notes: JSON.parse(JSON.stringify(Array.isArray(notes) ? notes.slice(0, 1200) : [])) });
  }
  function shoot(i) {
    main.save();
    main.globalAlpha = 1; main.globalCompositeOperation = "source-over"; main.shadowBlur = 0; main.setTransform(px, 0, 0, px, 0, 0);
    film.draw(main, i / S.FPS, i);
    main.restore();
    // A copy, not a hand-over: whatever's on the canvas is still there for the next frame to paint on.
    return createImageBitmap(main.canvas);
  }
  const line = (e) => { const m = /<anonymous>:(\d+)/.exec(String(e && e.stack)) || /Function:(\d+)/.exec(String(e && e.stack)); return m ? Math.max(1, Number(m[1]) - 3) : 0; };
  self.onmessage = async ({ data }) => {
    try {
      if (data.open) return await open(data.open);
      // Drawn and thrown away: getting to a later picture means painting all the ones before it.
      if (typeof data.pass === "number") { main.save(); main.globalAlpha = 1; main.globalCompositeOperation = "source-over"; main.shadowBlur = 0; main.setTransform(px, 0, 0, px, 0, 0); film.draw(main, data.pass / S.FPS, data.pass); main.restore(); return post({ i: data.pass }); }
      if (typeof data.shoot === "number") { const b = await shoot(data.shoot); post({ i: data.shoot, b }, [b]); }
    } catch (e) { post({ broke: `${e && e.name ? `${e.name}: ` : ""}${e && e.message ? e.message : e}`.slice(0, 500), line: line(e), at: data.shoot ?? data.pass ?? -1 }); }
  };
  post({ up: true });
})();
