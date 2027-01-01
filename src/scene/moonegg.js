// The Moon Egg. Five eggs go soft, run together into one, and a moon comes up on what's left. Then it hatches.
//
// It's all one picture, worked out spot by spot on the graphics card, because nothing made of triangles melts properly. There's
// one egg shape, five of them leaning on each other, and a few numbers saying how soft, how hot and how moonlit they are.

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 R;uniform vec2 C;uniform float Z,t,bare;
uniform vec4 E[5];        // where each egg is, and how big
uniform vec4 Q[5];        // how each one's turned
uniform float soft;       // how much they've run together
uniform float one;        // 0 five eggs, 1 the one
uniform float heat;       // lit from inside
uniform float moon;       // 0 dark, .5 half, 1 full
uniform float wob;        // how hard it's shaking
uniform float crack;      // how far the cracks have got
uniform float gone;       // the shell's given way
uniform vec3 tint;        // what's coming through the cracks
uniform float flash,ring,dust;
uniform float lune;       // the moon coming up behind a legendary
uniform float air;        // what's in the sky once it's out
#define PI 3.14159265
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.;a*=.5;}return s;}
/* An egg one high from the middle, blunt end down. */
float egg(vec3 p){float k=1.+.20*p.y+.05*p.y*p.y;vec3 q=vec3(p.x*k*1.26,p.y,p.z*k*1.26);return (length(q)-1.)*.72;}
float smin(float a,float b,float k){if(k<.001)return min(a,b);float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k*(1./6.);}
vec3 loc(vec3 p,int i){vec3 q;vec4 e,w;
  if(i==0){e=E[0];w=Q[0];}else if(i==1){e=E[1];w=Q[1];}else if(i==2){e=E[2];w=Q[2];}else if(i==3){e=E[3];w=Q[3];}else{e=E[4];w=Q[4];}
  q=(p-e.xyz)/e.w;q.xy=rot(w.z)*q.xy;q.yz=rot(w.x)*q.yz;q.xz=rot(w.y)*q.xz;return q;}
float five(vec3 p){float d=9.;for(int i=0;i<5;i++){float s=i==0?E[0].w:i==1?E[1].w:i==2?E[2].w:i==3?E[3].w:E[4].w;if(s<.01)continue;d=smin(d,egg(loc(p,i))*s,soft);}
  if(soft>.02){float w=min(soft,.5);d-=w*.10*sin(p.x*4.1+t*2.3)*sin(p.y*3.7-t*2.9)*sin(p.z*4.3+t*1.7);}return d;}
vec3 uno(vec3 p){float a=wob*sin(t*31.)*.075,b=wob*sin(t*23.+1.)*.05;p.y+=1.;p.xy=rot(a)*p.xy;p.yz=rot(b)*p.yz;p.y-=1.;p.xz=rot(.35+t*.10)*p.xz;return p;}
float map(vec3 p){if(one>.999)return egg(uno(p));float d=five(p);if(one<.001)return d;return mix(d,egg(uno(p)),one);}
vec3 nrm(vec3 p){vec2 e=vec2(.0016,-.0016);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
/* The room it's in: a big soft window up and to the left, a strip on the right, and night everywhere else. */
vec3 room(vec3 d){vec3 c=mix(vec3(.05,.05,.16),vec3(.16,.18,.42),smoothstep(-.6,.9,d.y));
  float w=smoothstep(.50,.10,length((d.xy-vec2(-.46,.56))*vec2(1.15,.85)))*step(-.3,d.z);float s=smoothstep(.20,.05,abs(d.x-.84))*smoothstep(.95,.1,abs(d.y-.1));float r=smoothstep(.22,.02,abs(d.x+.93))*smoothstep(.8,.1,abs(d.y+.2));
  return c+vec3(1.,.97,.92)*w*1.15+vec3(.45,.72,1.)*s*.9+vec3(1.,.42,.75)*r*.45;}
/* One dimple: the floor of it, and the lip that catches the light. It leans the surface too (tip), so a low light fills it with shadow. */
vec3 tip;
vec2 dent(vec3 n,vec3 c,float r){c=normalize(c);float a=acos(clamp(dot(n,c),-1.,1.));vec3 o=n-c*dot(n,c);o/=max(length(o),1e-3);tip+=o*(smoothstep(r*1.45,r*1.06,a)*smoothstep(r*.98,r*1.1,a)*.55-smoothstep(r*1.0,r*.9,a)*smoothstep(r*.10,r*.95,a)*.95);return vec2(smoothstep(r,r*.86,a),smoothstep(r*1.13,r*1.02,a)*smoothstep(r*.90,r*1.02,a));}
/* An ordinary egg: night blue and violet, with the odd crater and a few stars. */
vec3 plain(vec3 q,vec3 n,vec3 v,out float gl){tip=vec3(0.);vec3 m=normalize(q);vec3 c=mix(vec3(.085,.055,.50),vec3(.40,.24,.80),smoothstep(-.75,.95,q.y));vec2 d=vec2(0.);
  d=max(d,dent(m,vec3(.55,.05,.8),.19));d=max(d,dent(m,vec3(-.25,-.72,.7),.24));d=max(d,dent(m,vec3(.45,-.55,.75),.20));d=max(d,dent(m,vec3(-.1,.78,.62),.12));d=max(d,dent(m,vec3(.5,.8,.2),.13));
  d=max(d,dent(m,vec3(-.9,.1,-.2),.22));d=max(d,dent(m,vec3(-.5,.2,-.85),.17));d=max(d,dent(m,vec3(.4,-.3,-.85),.24));d=max(d,dent(m,vec3(.95,-.1,-.15),.17));
  c=mix(c,c*.50,d.x);c*=1.-.9*dot(tip,vec3(-.5,.7,0.))*step(.0,d.x+d.y)*.0;c+=vec3(.42,.34,.85)*d.y*(.18+.45*smoothstep(-.5,.9,m.y-m.x*.6));vec3 g=m*7.,i=floor(g);vec3 r=h3(i);vec3 f=fract(g)-.5-(r-.5)*.5;float s=step(.86,r.x)*smoothstep(.12,.0,length(f));c+=vec3(1.,.82,.45)*s*1.1;gl=1.;return c;}
/* The Moon Egg: old ivory and pearl, with seas on it. */
vec3 pearl(vec3 q,vec3 n,vec3 v,out float bump){tip=vec3(0.);vec3 m=normalize(q);float s=fbm(m*1.9+3.1),f=fbm(m*7.);float sea=smoothstep(.47,.63,s+f*.13);
  vec3 c=mix(vec3(1.10,1.01,.86),vec3(.52,.55,.82),sea*.78);c*=.86+.30*f;vec2 d=vec2(0.);
  d=max(d,dent(m,vec3(-.35,.35,.88),.20));d=max(d,dent(m,vec3(.42,-.1,.9),.27));d=max(d,dent(m,vec3(-.3,-.5,.8),.17));d=max(d,dent(m,vec3(.25,.72,.6),.13));d=max(d,dent(m,vec3(.15,-.85,.5),.19));d=max(d,dent(m,vec3(-.8,-.1,.55),.16));d=max(d,dent(m,vec3(.8,.4,.35),.15));
  d=max(d,dent(m,vec3(.05,.15,-1.),.28));d=max(d,dent(m,vec3(-.7,.5,-.5),.18));d=max(d,dent(m,vec3(.75,-.45,-.5),.22));d=max(d,dent(m,vec3(-.5,-.6,-.6),.16));
  vec3 g=m*5.5,i=floor(g);float sm=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 o=vec3(float(x),float(y),float(z)),r=h3(i+o);if(r.z>.45){float a=length(g-i-o-(r-.5)*.7);float k=.10+.13*r.x;sm=max(sm,smoothstep(k,k*.8,a)*.55);d.y=max(d.y,smoothstep(k*1.3,k*1.06,a)*smoothstep(k*.84,k*1.05,a)*.6);}}
  c=mix(c,c*vec3(.80,.79,.88),max(d.x,sm));c+=vec3(1.,.96,.86)*d.y*.16;bump=d.y-d.x;
  float fr=pow(1.-max(dot(n,v),0.),2.);c=mix(c,c*.45+(.5+.5*cos(6.2832*(fr*.8+vec3(.02,.36,.68)+m.y*.28)))*.62,fr*.55);return c;}
/* How near a crack this is, and whether it's got that far yet. */
vec2 split(vec3 q){vec3 m=normalize(q)*1.75;vec3 i=floor(m),f=fract(m);float a=9.,b=9.;vec3 ca;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(float(x),float(y),float(z));vec3 r=o+h3(i+o)*.9-f;float d=dot(r,r);if(d<a){b=a;a=d;ca=i+o;}else if(d<b)b=d;}
  float e=sqrt(b)-sqrt(a);e+=(fbm(m*6.)-.5)*.055;float far=acos(clamp(dot(normalize(q),normalize(vec3(.25,.35,.9))),-1.,1.))/PI;float got=smoothstep(far-.05,far+.10,crack*1.25);return vec2(e,got);}
vec3 stars(vec2 u){vec3 c=vec3(0.);for(int k=0;k<3;k++){float s=7.+float(k)*8.;vec2 g=u*s+float(k)*13.,i=floor(g),f=fract(g)-.5;vec3 r=h3(vec3(i,float(k)));vec2 o=f-(r.xy-.5)*.7;float d=length(o),b=step(.72,r.z)*(.45+.55*sin(t*(1.+2.*r.x)+r.y*40.));c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.7),r.x)*b*(smoothstep(.09,.0,d)*.9+smoothstep(.3,.0,d)*.10)/(1.+float(k)*.5);}return c;}
void main(){
  vec2 u=(gl_FragCoord.xy-C)/Z;float far=length(u);vec3 bg=vec3(0.);
  if(bare<.5){
    bg=mix(vec3(.020,.016,.075),vec3(.085,.07,.25),smoothstep(3.2,.2,far));bg+=vec3(.10,.06,.24)*fbm(vec3(u*.55,t*.03))*smoothstep(3.6,.4,far);bg+=stars(u*.42)*(1.-.5*heat);
    vec3 halo=mix(vec3(.42,.34,1.),vec3(1.,.88,.60),moon);float glow=heat*.55+moon*.50*one+crack*.35;bg+=halo*glow*(exp(-far*far*.55)*.55+exp(-far*1.1)*.30);
    bg+=tint*crack*(exp(-far*far*.8)*.55);float an=atan(u.y,u.x);float ray=pow(.5+.5*sin(an*9.+t*.35+sin(an*4.-t*.2)*1.4),3.)*.6+pow(.5+.5*sin(an*17.-t*.5),5.)*.5;bg+=tint*ray*(gone*.55+crack*crack*.20)*smoothstep(4.2,.3,far)*smoothstep(.3,1.2,far+gone);
    bg+=mix(vec3(1.,.9,.62),vec3(1.),.4)*smoothstep(.10,.0,abs(far-ring*3.4))*(1.-ring)*step(.001,ring)*.9;
    // The northern lights, and then the moon itself, for the rarest of them.
    if(air>.001){float w=0.;for(int k=0;k<3;k++){float f=float(k);float x=u.x*.55+f*.7+fbm(vec3(u.x*.7+f*4.,t*.10+f,1.))*1.5;float y=u.y-.55-f*.34-.5*sin(x*1.6+t*.16+f*2.);w+=(y>0.?exp(-y*1.25):exp(y*9.))*(.35+.65*ns(vec3(x*7.,y*.4,t*.5+f*9.)))*(.62-.12*f);}
      bg+=mix(mix(vec3(.10,.85,.62),vec3(.55,.35,1.),smoothstep(.2,2.6,u.y)),tint,.34)*w*air*.85;}
    if(lune>.001){vec2 c=vec2(0.,mix(-5.2,.30,lune));float R0=1.52;vec2 d=(u-c)/R0;float l=length(d);bg+=vec3(1.,.80,.46)*lune*(exp(-max(l-1.,0.)*2.3)*.62+exp(-max(l-1.,0.)*9.)*.5);
      if(l<1.02){vec3 m=vec3(d,sqrt(max(1.-l*l,0.)));float bu;vec3 q=m;q.xz=rot(1.9+t*.012)*q.xz;vec3 a=pearl(q,m,m,bu);vec3 w=tip;w.xz=rot(-1.9-t*.012)*w.xz;float la=max(dot(normalize(m+w*.7),normalize(vec3(-.35,.5,.8))),0.);vec3 mo=mix(a,vec3(1.,.93,.78),.28)*(.44+.72*la)*vec3(1.14,1.0,.84)+vec3(1.,.80,.45)*pow(l,5.)*.34;bg=mix(bg,mo,smoothstep(1.01,.985,l));}}
    // What's drawn in out of the dark while they turn.
    if(dust>.01){float s=0.;for(int k=0;k<3;k++){float f=float(k);float a=an+t*(.9+.3*f)-far*(1.5+.4*f);float q=fract(a*(3.+f)/6.2832*3.);float l=fract(-far*.8-t*(.5+.2*f)+h1(vec3(mod(floor(a*(3.+f)/6.2832*3.),9.+3.*f),f,2.))*9.);s+=smoothstep(.10,.0,abs(q-.5)*far*.45)*smoothstep(.0,.9,l)*smoothstep(1.,.92,l);}bg+=vec3(1.,.86,.6)*s*dust*smoothstep(3.4,1.,far)*smoothstep(.55,1.2,far)*.5;}
  }
  vec3 ro=vec3(0.,.0,7.6),rd=normalize(vec3(u,-7.6));vec4 o=vec4(bg,bare>.5?0.:1.);
  float b=dot(ro,rd),c=dot(ro,ro)-(one>.99?1.35:7.3),h=b*b-c;
  if(h>0.&&gone<.995){h=sqrt(h);float z=-b-h,end=-b+h,d=1.;float near=1.;for(int i=0;i<56;i++){d=map(ro+rd*z);near=min(near,d);if(d<.0015||z>end)break;z+=d*.95;}
    if(d<.006&&z<end){vec3 p=ro+rd*z,n=nrm(p),v=-rd,nrm0=n;vec3 col=vec3(0.);float g1=1.,bump=0.;
      // ---- five of them, or the soup they've made ----
      if(one<.999){vec3 acc=vec3(0.);float W=0.;for(int i=0;i<5;i++){vec3 q=loc(p,i);float s=i==0?E[0].w:i==1?E[1].w:i==2?E[2].w:i==3?E[3].w:E[4].w;if(s<.01)continue;float w=exp(-max(egg(q)*s,-.3)*(soft>.02?9.:40.));acc+=plain(q,n,v,g1)*w;W+=w;}col=acc/max(W,1e-4);
        float sw=fbm(p*1.7+vec3(t*.5,-t*.7,t*.3)+fbm(p*2.4-t*.4)*1.6);vec3 mol=mix(vec3(.13,.07,.56),vec3(.62,.34,.98),smoothstep(.35,.62,sw));mol+=vec3(1.,.74,.40)*smoothstep(.56,.66,sw)*.75+vec3(.4,.8,1.)*smoothstep(.40,.34,sw)*.35;float m=smoothstep(.10,.62,soft);col=mix(col,mol,m*.9);
        float df=.34+.66*max(dot(n,normalize(vec3(-.5,.75,.6))),0.);col*=df*1.12;vec3 r=reflect(rd,n);float fr=pow(1.-max(dot(n,v),0.),4.);col+=room(r)*(.20+.40*fr);float rim=pow(1.-max(dot(n,v),0.),2.2);col+=mix(vec3(.55,.45,1.),vec3(1.,.76,.45),heat)*(heat*(.16+.95*rim));}
      // ---- the one ----
      if(one>.001){vec3 q=uno(p),a;a=pearl(q,n,v,bump);vec3 w=tip;w.xz=rot(-.35-t*.10)*w.xz;n=normalize(n+w*.85);float ph=mix(-.12,1.02,moon)*PI;vec3 L=normalize(vec3(-sin(ph)*.95-.52*moon,.52*moon+.12,-cos(ph)*mix(1.,.95,moon)));
        float lam=dot(n,L);float lit=smoothstep(-.10,.42,lam);vec3 dark=vec3(.055,.045,.17)*(.7+.5*a)+vec3(.20,.16,.55)*pow(1.-max(dot(n,v),0.),2.5)*.8;vec3 m=mix(dark,a*(.30+.92*max(lam,0.)),lit);
        vec3 r=reflect(rd,n);float fr=pow(1.-max(dot(n,v),0.),4.);m+=room(r)*(.06+.30*fr)*(.35+.65*lit);m+=vec3(1.,.84,.60)*pow(1.-max(dot(nrm0,v),0.),3.)*moon*.42;
        if(crack>.001){vec2 k=split(q);float w=.030+.085*crack;float ln=smoothstep(w,w*.35,k.x)*k.y,gl=exp(-k.x*(12.-7.*crack))*k.y;m*=1.-.52*smoothstep(0.,.5,crack);m=mix(m,m*.45,smoothstep(w*2.2,w,k.x)*k.y*.7);m+=tint*gl*(.35+.75*crack);m=mix(m,mix(tint,vec3(1.),.72)*1.25,ln);}
        col=mix(col,m,one);}
      float al=smoothstep(.006,.0015,d)*(1.-smoothstep(.0,1.,gone));o=bare>.5?vec4(clamp(col,0.,1.)*al,al):vec4(mix(bg,col,al),1.);}
  }
  o.rgb+=mix(tint,vec3(1.),.72)*flash*1.5*exp(-far*far*mix(.75,.04,min(flash/1.4,1.)))*(bare>.5?0.:1.);
  if(bare<.5){o.rgb=o.rgb/(1.+max(max(o.r,o.g),o.b)*.12)*1.08;o.rgb+=(h1(vec3(gl_FragCoord.xy,1.))-.5)/255.;}
  gl_FragColor=o;}`;

const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (k) => k * k * (3 - 2 * k), out = (k) => 1 - (1 - k) ** 3, span = (t, a, b) => clamp((t - a) / (b - a)), back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const TAU = Math.PI * 2;

/** How long each part takes, in seconds. The page goes by these too, so what's said and what's heard land when they should. */
export const MELTING = { in: 1.5, spin: 2.9, run: 4.3, pull: 5.1, rise: 7.3, end: 8 };
export const HATCHING = { knock: 1.5, creep: 3.1, turn: 3.9, burst: 4.9, end: 5.6 };
const RARE = [0.56, 0.36, 1.0], BEST = [1.0, 0.72, 0.24];

/** Every number the picture needs, for any moment of it. Nothing's remembered from one frame to the next, so it can be stopped anywhere. */
export function pose(act, t, best = false) {
  const u = { E: new Float32Array(20), Q: new Float32Array(20), soft: 0, one: 0, heat: 0, moon: 0, wob: 0, crack: 0, gone: 0, tint: RARE, flash: 0, ring: 0, dust: 0, lune: 0, air: 0 };
  if (act === 'egg' || act === 'hatch' || act === 'done') {
    u.one = 1; u.moon = 1; u.heat = 0;
    if (act === 'hatch') {
      const H = HATCHING;
      // Three knocks from inside, each one harder than the last.
      for (const [at, k] of [[.15, .5], [.75, .8], [1.25, 1.1]]) u.wob += k * span(t, at, at + .05) * (1 - span(t, at + .05, at + .42));
      u.wob += .35 * span(t, H.knock, H.creep) + 1.1 * span(t, H.turn, H.burst) ** 2;
      u.crack = .34 * out(span(t, H.knock - .1, H.creep)) + .66 * ease(span(t, H.creep, H.burst));
      // What's coming through is violet for everybody, and then for some of them it turns to gold.
      const g = best ? ease(span(t, H.creep + .1, H.turn)) : 0; u.tint = RARE.map((x, i) => mix(x, BEST[i], g));
      u.flash = 1.5 * span(t, H.burst - .28, H.burst) ** 2 * (1 - span(t, H.burst, H.burst + .75)) + (best ? .35 * Math.exp(-(((t - H.turn) / .13) ** 2)) : 0);
      u.gone = span(t, H.burst - .02, H.burst + .1); u.ring = t > H.burst ? out(span(t, H.burst, H.burst + 1.1)) : 0; if (u.ring >= 1) u.ring = 0;
    }
    if (act === 'done') { u.gone = 1; u.tint = best ? BEST : RARE; u.crack = best ? .55 : .8; }
    // Since it broke: the sky first, and then the moon, slow.
    const l = act === 'done' ? t + HATCHING.end - HATCHING.burst : act === 'hatch' ? t - HATCHING.burst : 0;
    if (l > 0 && best) { u.air = ease(span(l, .5, 3)); u.lune = out(span(l, .15, 2.6)); u.crack = mix(1, .55, span(l, 0, 1.5)); } else if (l > 0) u.crack = mix(1, .8, span(l, 0, 1));
    return u;
  }
  const M = MELTING, all = act === 'five';
  const go = all ? 0 : span(t, M.in, M.run), turn = (all ? t * .32 : t * .32 + 5.2 * go ** 2.4 * (M.run - M.in));
  const close = all ? 0 : ease(span(t, M.spin - .5, M.pull - .25)), one = all ? 0 : ease(span(t, M.run + .15, M.pull + .25));
  for (let i = 0; i < 5; i++) {
    const a = turn + i / 5 * TAU, r = mix(1.52 - .12 * go, .0, close), y = Math.sin(a) * r * .74 + Math.sin(t * 1.3 + i * 1.9) * .06 * (1 - close), x = Math.cos(a) * r * 1.0, z = Math.sin(a + 1.2) * r * .34;
    const big = mix(.60, .80, close) * (all ? 1 : 1);
    u.E.set([x, y + .05, z, big], i * 4); u.Q.set([.1 * Math.sin(t + i), t * .5 + i * 1.7 + go * 5, Math.sin(t * .9 + i * 2.1) * .14 + go * go * 1.3 * (i % 2 ? 1 : -1) * (1 - close)], i * 4);
  }
  u.soft = all ? 0 : .72 * ease(span(t, M.spin - .7, M.run - .15)) * (1 - .55 * one); u.one = one;
  u.heat = all ? 0 : .95 * ease(span(t, M.in, M.run)) * (1 - ease(span(t, M.run, M.rise - .8))); u.dust = all ? 0 : span(t, M.in, M.spin) * (1 - span(t, M.run, M.pull));
  u.moon = all ? 0 : ease(span(t, M.pull, M.rise)); u.flash = all ? 0 : .42 * Math.exp(-(((t - M.run - .25) / .22) ** 2)) + .22 * Math.exp(-(((t - M.rise + .05) / .2) ** 2)); u.tint = all ? RARE : [1, .84, .55];
  u.ring = all || t < M.rise - .1 ? 0 : out(span(t, M.rise - .1, M.rise + 1.1)); if (u.ring >= 1) u.ring = 0;
  return u;
}
/** They come up out of the dark one at a time. `k` is how far in they are, 0 to 1. */
const arrive = (u, k) => { for (let i = 0; i < 5; i++) { const q = back(span(k, i * .14, i * .14 + .42)); u.E[i * 4 + 3] *= Math.max(0, q); u.E[i * 4 + 1] -= (1 - Math.min(1, q)) * 1.6; } };

/** Five of them take up more room than one, so it stands back for those. */
const FAR = .66;
const NAMES = ['R', 'C', 'Z', 't', 'bare', 'E', 'Q', 'soft', 'one', 'heat', 'moon', 'wob', 'crack', 'gone', 'tint', 'flash', 'ring', 'dust', 'lune', 'air'];
function card(canvas, keep = false) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: keep, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl');
  const make = (k, src) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram(), vs = make(gl.VERTEX_SHADER, VERT), fs = make(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`moon egg: ${gl.getShaderInfoLog(fs) ?? gl.getProgramInfoLog(p) ?? 'no'}`);
  gl.useProgram(p); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(p, n)]));
  return { gl, draw(u, t, zoom, cx, cy, bare = 0) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(at.R, canvas.width, canvas.height); gl.uniform2f(at.C, cx, cy); gl.uniform1f(at.Z, zoom); gl.uniform1f(at.t, t); gl.uniform1f(at.bare, bare); gl.uniform4fv(at.E, u.E); gl.uniform4fv(at.Q, u.Q); gl.uniform3fv(at.tint, u.tint); for (const n of ['soft', 'one', 'heat', 'moon', 'wob', 'crack', 'gone', 'flash', 'ring', 'dust', 'lune', 'air']) gl.uniform1f(at[n], u[n]); gl.drawArrays(gl.TRIANGLES, 0, 3); }, free() { gl.deleteProgram(p); gl.deleteBuffer(b); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}
/**
 * The whole screen of it. `where()` says where the middle is and how big one egg-height is, in page pixels. `play(act)` starts a part
 * and comes back when it's over; `five` and `egg` go on for as long as they're left. `skip()` jumps to the end of whatever's playing.
 */
export function makeMoonEgg(canvas, { calm = false, where, lost } = {}) {
  const c = card(canvas), still = calm; let act = 'five', t = 0, raf = 0, last = 0, dead = false, best = false, done = null, dpr = Math.min(1.5, window.devicePixelRatio || 1), slow = 0, seen = 0, clock = 0, frozen = null;
  const size = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, most = 620000; dpr = Math.min(dpr, Math.sqrt(most / (w * h))); canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr)); };
  const LONG = { melt: MELTING.end, hatch: HATCHING.end }, draw = () => { const { x, y, r: r0 } = where(), u = pose(act, t, best), r = r0 * (act === 'five' ? FAR : act === 'melt' ? mix(FAR, 1, ease(span(t, MELTING.spin - .4, MELTING.pull))) : 1); if (act === 'five') arrive(u, still ? 1 : t / 1.5); c.draw(u, clock, r * dpr, x * dpr, canvas.height - y * dpr); };
  const end = () => { const f = done; done = null; f?.(); };
  const go = (now) => {
    raf = 0; if (dead) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (!document.hidden && frozen === null) { t += dt; clock += dt; }
    // A phone that can't keep up gets a softer picture, never a slower one.
    if (dt > .034) slow++; else slow = Math.max(0, slow - .25); if (++seen > 8 && slow > 7 && dpr > .6) { dpr = Math.max(.6, dpr * .8); slow = 0; seen = 0; size(); }
    draw(); if (LONG[act] && t >= LONG[act]) { const was = act; act = was === 'melt' ? 'egg' : 'done'; t = 0; end(); } if (!still) raf = requestAnimationFrame(go);
  };
  const wake = () => { if (still) { last = performance.now(); draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(go); } };
  const off = (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); lost?.(); end(); }; canvas.addEventListener('webglcontextlost', off); const fit = () => { dpr = Math.min(1.5, window.devicePixelRatio || 1); size(); if (still) draw(); }; addEventListener('resize', fit); size(); wake();
  return {
    play(k, gold = false) { act = k; best = gold; t = 0; if (dead) return Promise.resolve(); if (still) { if (LONG[k]) act = k === 'melt' ? 'egg' : 'done'; if (act === 'done') t = 4; draw(); return Promise.resolve(); } wake(); return LONG[k] ? new Promise((ok) => { done = ok; }) : Promise.resolve(); },
    skip() { if (LONG[act]) t = Math.max(t, LONG[act] - .02); },
    /** For taking its picture: holds it at one moment. */
    hold(k, at, gold = false) { act = k; best = gold; t = at; clock = at; frozen = 1; cancelAnimationFrame(raf); raf = 0; draw(); },
    dispose() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); canvas.removeEventListener('webglcontextlost', off); c.free(); end(); },
  };
}
/** One of them by itself on nothing, for the little pictures. Square, `px` across. */
export function shootEgg(act = 'egg', px = 1600) { const canvas = document.createElement('canvas'); canvas.width = canvas.height = px; const c = card(canvas, true), u = pose(act, 0); c.draw(u, 0, px / 2.22, px / 2, px / 2, 1); return canvas.toDataURL('image/png'); }
