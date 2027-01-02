// @ts-nocheck
/**
 * Where a battle happens: two moons pulling on each other, with light streaming between them. Whoever's ahead has the bigger moon and
 * drags the bright spot towards the other. When ours wins, it slides in front and the whole thing becomes an eclipse.
 * One rectangle and one small program, no three.js: it has to sit on a page people scroll, on any phone, for five minutes at a time.
 *
 * `stageAt` says where everything is, in page pixels, so the people standing on the moons are placed by the same sums that draw them.
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);
/** `swing` is 0 (all theirs) to 1 (all ours), and `end` 0 to 1 is how far the eclipse has come along. Ours is `a`. */
export function stageAt(w, h, swing, end = 0) {
  const k = clamp((swing - 0.5) * 2.2, -1, 1);
  const R = Math.min(w * 0.168, h * 0.225, 150);
  const gap = Math.min(w * 0.272, 290);
  const y = h * 0.66;
  const e = ease(clamp(end, 0, 1));
  const a = { x: w / 2 - gap, y, r: R * (1 + 0.3 * k) };
  const b = { x: w / 2 + gap, y, r: R * (1 - 0.3 * k) };
  return {
    a: { x: mix(a.x, w / 2, e), y: mix(a.y, h * 0.62, e), r: mix(a.r, R * 1.42, e) },
    b: { x: mix(b.x, w / 2 + Math.min(w * 0.36, R * 2.5), e), y: mix(b.y, h * 0.8, e), r: mix(b.r, R * 0.42, e) },
    /** Where the two lights meet, from our moon (0) to theirs (1). */
    front: clamp(0.5 + k * 0.36, 0.1, 0.9),
  };
}

const QUAD = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
// The moon's face is worked out once, onto a small map: which way the ground leans, and how bright it is.
const BAKE = `precision highp float;uniform vec2 S;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h3(vec3 p){return vec3(h1(p),h1(p+17.3),h1(p+41.7));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float dents(vec3 p,float k,float d){vec3 i=floor(p*k),f=fract(p*k);float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(float(x),float(y),float(z));vec3 o=h3(i+g);if(o.z<.42)continue;float r=.22+.34*o.x;float q=length(g+o*.8+.1-f)/r;s+=q<1.25?(smoothstep(0.,.86,q)-1.)*.9*step(q,1.)+exp(-pow((q-1.)*6.,2.))*.42:0.;}return s*d;}
float hgt(vec3 p){return dents(p,1.9,.085)+dents(p+3.1,4.1,.036)+dents(p+9.7,8.6,.015)+(fb(p*2.6)-.5)*.10+(fb(p*9.)-.5)*.028;}
void main(){vec2 u=gl_FragCoord.xy/S;float a=u.x*6.2831853,b=(u.y-.5)*3.1415926;vec3 p=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));vec3 e=vec3(-sin(a),0.,cos(a)),n=cross(p,e);float d=.012;float h=hgt(p);
vec2 g=vec2(hgt(normalize(p+e*d))-hgt(normalize(p-e*d)),hgt(normalize(p-n*d))-hgt(normalize(p+n*d)))/(2.*d);
float sea=smoothstep(.44,.62,fb(p*1.5+2.3));gl_FragColor=vec4(clamp(g*.5+.5,0.,1.),clamp(.62+h*2.4-sea*.22+(fb(p*14.)-.5)*.16,0.,1.),1.);}`;
const DRAW = `precision highp float;uniform vec2 S;uniform float T,F,E,La,W;uniform vec3 A,B;uniform vec3 Ca,Cb;uniform vec2 H;uniform sampler2D M;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec4 moon(vec2 p,vec3 m,vec3 c,vec3 deep,vec3 L,float spin,float glow){vec2 q=(p-m.xy)/m.z;float l=length(q),px=1.5/m.z;if(l>1.+px)return vec4(0.);float z=sqrt(max(0.,1.-min(l,1.)*min(l,1.)));vec3 n=vec3(q,z);
float tl=.28;vec3 r=vec3(n.x,n.y*cos(tl)-n.z*sin(tl),n.y*sin(tl)+n.z*cos(tl));float a=atan(r.z,r.x)+spin,b=asin(clamp(r.y,-1.,1.));vec4 t=texture2D(M,vec2(fract(a/6.2831853),b/3.1415926+.5));
vec3 e=normalize(vec3(-r.z,0.,r.x)+1e-4),u=cross(r,e);vec2 g=(t.xy-.5)*2.;vec3 k=normalize(r-(e*g.x+u*-g.y)*1.25);k=vec3(k.x,k.y*cos(tl)+k.z*sin(tl),-k.y*sin(tl)+k.z*cos(tl));
float d=max(0.,dot(k,L)),back=max(0.,dot(k,normalize(vec3(-L.x*.6,-.25,.35))));float rim=pow(1.-z,3.2);vec3 al=mix(deep,c,t.z)*(.55+.75*t.z);
float lit=d*smoothstep(-.08,.3,dot(n,L));vec3 o=al*(.055+1.75*lit)+mix(c,vec3(1.,.98,.94),.7)*pow(lit,2.6)*t.z*.62+al*back*.14+c*rim*(.30+glow*.9);return vec4(o,smoothstep(1.+px,1.-px,l));}
void main(){vec2 p=vec2(gl_FragCoord.x,S.y-gl_FragCoord.y);vec2 u=p/S.y;vec2 a=A.xy,b=B.xy,d=b-a;float len=length(d);vec2 ax=d/len,nr=vec2(-ax.y,ax.x);vec2 q=p-a;float x=dot(q,ax),y=dot(q,nr);
float side=smoothstep(-.35,.35,(x/len-F)*1.2+(fb(u*3.+T*.02)-.5)*.5);side=mix(side,0.,E);
float neb=fb(u*2.1+vec2(T*.012,-T*.006)),neb2=fb(u*4.3-vec2(T*.02,0.)+neb);vec3 tint=mix(Ca,Cb,side);
vec3 c=vec3(.032,.016,.088)+tint*.17*pow(neb,2.)*(1.3-u.y*.7)+tint*.10*neb2*neb;
vec2 g=floor(u*46.),f=fract(u*46.)-.5;float s=h2(g);vec2 of=(vec2(h2(g+3.1),h2(g+7.7))-.5)*.7;c+=step(.91,s)*smoothstep(.11*s,0.,length(f-of))*(.45+.55*sin(T*(1.+s*2.)+s*60.))*.8*vec3(1.,.95,.86);
float la=length(p-a)/A.z,lb=length(p-b)/B.z;
c+=Ca*(.34*exp(-(la-1.)*2.5)+.10*exp(-(la-1.)*.85))*step(1.,la)*(1.+H.x*1.3);c+=Cb*(.34*exp(-(lb-1.)*2.5)+.10*exp(-(lb-1.)*.85))*step(1.,lb)*(1.+H.y*1.3)*(1.-E*.7);
// The tide. It runs from each moon to where they meet, and it's thinnest there.
float on=1.-smoothstep(0.,.35,E);if(on>0.){float t=x/len;float w0=clamp(t,0.,1.);float from=abs(w0-F)/max(F,1.-F);float wide=mix(A.z,B.z,w0)*(.10+.36*from*from);float dir=t<F?1.:-1.;
float wob=(mix(fb(vec2(9.,T*.25)),fb(vec2(t*4.-dir*T*.55,T*.25)),smoothstep(0.,.2,abs(t-F)))-.5)*A.z*.55;float yy=(y-wob)/wide;float flow=fb(vec2(t*len/S.y*9.-dir*T*1.5,y/S.y*26.+T*.1));float body=exp(-yy*yy*1.4)*smoothstep(-.02,.05,t)*smoothstep(1.02,.95,t);
vec3 tc=mix(Ca,Cb,smoothstep(F-.035,F+.035,t));c+=tc*body*(.35+1.5*pow(flow,2.2))*on*(.85+.4*La);float th=exp(-pow((y-wob)/(wide*.22),2.))*smoothstep(0.,.06,t)*smoothstep(1.,.94,t);c+=mix(tc,vec3(1.),.55)*th*.55*on*(.6+.8*flow);
// Where they meet.
vec2 m=p-(a+ax*F*len+nr*wob);float lm=length(m)/S.y;float ray=pow(abs(sin(atan(m.y,m.x)*3.+T*.9)),14.)+.7*pow(abs(sin(atan(m.y,m.x)*5.-T*.6+1.)),22.);float beat=1.+.18*sin(T*7.)+La*.5*sin(T*12.);
c+=vec3(1.,.93,.8)*(.011*beat/(lm+.006)*smoothstep(.34,.0,lm)+ray*.016/(lm+.03)*smoothstep(.22,.0,lm))*on;c+=mix(Ca,Cb,smoothstep(F-.25,F+.25,t))*.016/(lm+.05)*on*smoothstep(.5,0.,lm);
// Grains carried along it.
for(int i=0;i<3;i++){float fi=float(i);vec2 gp=vec2(t*len/S.y*(16.+fi*7.)-dir*T*(1.1+fi*.5),(y-wob*(.7+fi*.2))/S.y*(20.+fi*8.));vec2 gi=floor(gp);float gr=h2(gi+fi*19.);vec2 go=fract(gp)-.5-(vec2(h2(gi+1.7),h2(gi+5.3))-.5)*.6;c+=mix(tc,vec3(1.),.6)*step(.72,gr)*smoothstep(.13,.0,length(go))*exp(-yy*yy*.55)*smoothstep(0.,.08,t)*smoothstep(1.,.92,t)*1.2*on;}}
// Points landing: a ring goes out from whoever got them.
float ra=1.-H.x,rb=1.-H.y;c+=Ca*H.x*.9*(exp(-pow((la-1.-ra*1.4)*17.,2.))+.28*exp(-pow((la-1.-ra*1.15)*6.,2.)));c+=Cb*H.y*.9*(exp(-pow((lb-1.-rb*1.4)*17.,2.))+.28*exp(-pow((lb-1.-rb*1.15)*6.,2.)));
// The eclipse: light standing out all round ours.
if(E>0.){float an=atan(p.y-a.y,p.x-a.x);float hair=fb(vec2(an*3.2+4.,T*.16))*.7+fb(vec2(an*11.+9.,T*.3))*.5;float co=exp(-(la-1.)*(3.6-2.3*hair))*step(1.,la);float beams=pow(n2(vec2(an*7.+T*.05,T*.12)),3.);
float e2=smoothstep(.25,1.,E);c+=mix(Ca,vec3(1.,.96,.86),.5)*co*1.25*e2;c*=mix(1.,.72,e2*smoothstep(1.2,3.2,la));c+=Ca*beams*exp(-(la-1.)*1.05)*step(1.,la)*.85*e2;vec2 dr=p-(a+vec2(.72,-.69)*A.z);float dl=length(dr)/S.y;c+=vec3(1.,.97,.9)*.010/(dl+.006)*e2*smoothstep(.35,0.,dl)*(1.+.12*sin(T*3.));c+=vec3(1.,.95,.85)*exp(-abs(dr.y)/S.y*240.)*exp(-abs(dr.x)/S.y*9.)*.55*e2;}
vec3 Lk=normalize(vec3(mix(.72,-.35,E),-.5,.62));vec3 Lb=normalize(vec3(mix(-.72,-.9,E),-.5,mix(.62,.3,E)));
vec4 mb=moon(p,B,Cb*mix(1.,.55,E),Cb*vec3(.20,.26,.42),Lb,T*-.035+2.,H.y*.6);c=mix(c,mb.rgb,mb.a);
vec4 ma=moon(p,A,Ca,Ca*vec3(.46,.24,.16),Lk,T*.035,H.x*.6+E*.8);c=mix(c,ma.rgb,ma.a);
c*=1.-.28*pow(length(p/S-.5)*1.25,3.);c=1.-exp(-c*1.5);c+=(h2(p+fract(T))-.5)*.014;gl_FragColor=vec4(c,1.);}`;

/** Gold for whoever's LIVE it is, blue for the other side. Told apart by everybody, colour-blind or not: one's warm and light, one's cool. */
export const OURS = [1, 0.71, 0.27];
export const THEIRS = [0.36, 0.7, 1];

function program(gl, frag) {
  const p = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(kind); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "shader"); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, "p");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "link");
  const at = {};
  return { p, u: (n) => (n in at ? at[n] : (at[n] = gl.getUniformLocation(p, n))) };
}

/**
 * Starts it on a canvas. `place` is told where the moons are each time they move. Returns null where there's no WebGL, and the page's own
 * picture of two moons is what shows.
 */
export function makeArena(canvas, { calm = false, place = () => undefined, ready = () => undefined } = {}) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  let [w, h, W, H] = [1, 1, 1, 1];
  const want = { swing: 0.5, end: 0, last: 0 };
  const now = { swing: 0.5, end: 0, last: 0, ha: 0, hb: 0 };
  let [raf, before, t, seen, gone, fine, slow, n, shown] = [0, 0, Math.random() * 40, true, false, 1, 0, 0, false];
  let draw = null, map = null;
  const setUp = () => {
    const bake = program(gl, BAKE);
    draw = program(gl, DRAW);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
    gl.viewport(0, 0, 1024, 512);
    gl.useProgram(bake.p);
    gl.uniform2f(bake.u("S"), 1024, 512);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); // No seam down the back of it, which mipmaps would show.
  };
  const size = () => {
    const r = canvas.getBoundingClientRect();
    [w, h] = [Math.max(1, canvas.clientWidth || r.width), Math.max(1, canvas.clientHeight || r.height)];
    const d = Math.min(2, devicePixelRatio || 1) * fine;
    [W, H] = [Math.round(w * d), Math.round(h * d)];
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  };
  const paint = () => {
    const s = stageAt(w, h, now.swing, now.end);
    place(s);
    if (!gl || !draw || gl.isContextLost()) return;
    const k = W / w;
    gl.viewport(0, 0, W, H);
    gl.useProgram(draw.p);
    gl.uniform2f(draw.u("S"), W, H);
    gl.uniform1f(draw.u("T"), t); gl.uniform1f(draw.u("F"), s.front); gl.uniform1f(draw.u("E"), now.end); gl.uniform1f(draw.u("La"), now.last);
    gl.uniform3f(draw.u("A"), s.a.x * k, s.a.y * k, s.a.r * k); gl.uniform3f(draw.u("B"), s.b.x * k, s.b.y * k, s.b.r * k);
    gl.uniform3fv(draw.u("Ca"), OURS); gl.uniform3fv(draw.u("Cb"), THEIRS);
    gl.uniform2f(draw.u("H"), now.ha, now.hb);
    gl.uniform1i(draw.u("M"), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!shown) { shown = true; ready(); }
  };
  const still = () => Math.abs(now.swing - want.swing) < 1e-3 && Math.abs(now.end - want.end) < 1e-3;
  const go = (at) => {
    raf = 0;
    if (gone) return;
    const dt = Math.min(0.05, (at - (before || at)) / 1000);
    // A phone that can't keep up gets fewer pixels, and never a slideshow.
    if (before && at - before < 400) { slow += at - before; n += 1; if (n === 40) { if (slow / n > 24 && fine > 0.5) { fine = Math.max(0.5, fine * 0.78); size(); } slow = n = 0; } }
    before = at;
    if (calm) { now.swing = want.swing; now.end = want.end; now.last = 0; }
    else {
      t += dt;
      now.swing += (want.swing - now.swing) * (1 - Math.exp(-dt * 2.6));
      now.end += Math.sign(want.end - now.end) * Math.min(Math.abs(want.end - now.end), dt / 2.6);
      now.last += (want.last - now.last) * (1 - Math.exp(-dt * 2));
      now.ha = Math.max(0, now.ha - dt * 0.85); now.hb = Math.max(0, now.hb - dt * 0.85);
    }
    paint();
    if (seen && !document.hidden && !(calm && still())) raf = requestAnimationFrame(go);
  };
  const wake = () => { if (!raf && !gone) { before = 0; raf = requestAnimationFrame(go); } };
  const lost = (e) => { e.preventDefault(); draw = null; canvas.classList.remove("on"); };
  const back = () => { try { setUp(); shown = false; wake(); } catch { /* The picture underneath stays. */ } };
  size();
  if (gl) { try { setUp(); } catch (e) { console.warn("[arena]", e); draw = null; } }
  const eye = new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; if (seen) wake(); });
  eye.observe(canvas);
  const look = new ResizeObserver(() => { size(); if (calm || !raf) { place(stageAt(w, h, now.swing, now.end)); wake(); } });
  look.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  place(stageAt(w, h, now.swing, now.end));
  wake();
  return {
    drawn: Boolean(draw),
    set(v) { Object.assign(want, v); wake(); },
    /** Straight there, for one that was over before they got here. */
    jump(v) { Object.assign(want, v); Object.assign(now, v); wake(); },
    hit(ours, k = 1) { if (calm) return; now[ours ? "ha" : "hb"] = Math.max(now[ours ? "ha" : "hb"], clamp(k, 0.35, 1)); wake(); },
    /** On a test machine: on by so many seconds at once. */
    skip(s) { for (let i = 0; i < s * 30; i += 1) { t += 1 / 30; now.swing += (want.swing - now.swing) * (1 - Math.exp(-2.6 / 30)); now.end += Math.sign(want.end - now.end) * Math.min(Math.abs(want.end - now.end), 1 / 78); now.ha = Math.max(0, now.ha - 0.028); now.hb = Math.max(0, now.hb - 0.028); } paint(); },
    dispose() { gone = true; cancelAnimationFrame(raf); eye.disconnect(); look.disconnect(); document.removeEventListener("visibilitychange", wake); canvas.removeEventListener("webglcontextlost", lost); canvas.removeEventListener("webglcontextrestored", back); gl?.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
