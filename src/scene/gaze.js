import * as T from '../vendor/three.module.min.js';
// Standing in the middle of the place and looking anywhere you like: all the way round, and straight up. Drag to turn your head, pinch to
// bring something closer, tap the sky for a shooting star. The playground and the garden share it.
const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (k) => k * k * (3 - 2 * k), NEAR = 14;

/** For a sky's shader, after its `n1` and `fb`: high thin cloud, combed out by the wind and flat overhead, so there's something up there by day. */
export const HIGH = `float high(vec3 d,float t){if(d.y<.10)return 0.;vec2 q=d.xz/(d.y+.16);q=vec2(q.x*.94+q.y*.34,q.y*.94-q.x*.34);vec2 w=vec2(n1(q*1.4+3.),n1(q*1.4+9.));float a=fb(vec2(q.x*.9+t*.006,q.y*4.6)+w*1.7),b=fb(q*2.6+w*2.+t*.004);return clamp((smoothstep(.47,.80,a)*.70+smoothstep(.56,.84,b)*.40*smoothstep(.44,.70,a+.08))*smoothstep(.10,.40,d.y),0.,.85);}`;

/** For a sky's shader, after its `h1`: everything that comes out after dark. Stars on the six sides of a box, so they're as round overhead as
 *  they are over the hills, a few big ones with colour in them, and the Milky Way with its dust lanes and its bright middle. */
export const NIGHTS = `float star(vec3 e,float q,float cut,float t){vec3 g=abs(e);vec2 p=g.y>max(g.x,g.z)?e.xz/g.y:g.x>g.z?e.zy/g.x+7.:e.xy/g.z+3.;p*=q;vec2 i=floor(p);float h=h1(i);if(h<cut)return 0.;vec2 o=vec2(h1(i+3.1),h1(i+8.7))*.6+.2;float r=length(fract(p)-o),m=(h-cut)/(1.-cut);return smoothstep(.055+.08*m*m,0.,r)*(.35+.95*m)*(.72+.28*sin(t*(1.+h1(i+1.)*2.5)+h*90.));}
vec3 bigstar(vec3 e,float t){vec3 g=abs(e);vec2 p=g.y>max(g.x,g.z)?e.xz/g.y:g.x>g.z?e.zy/g.x+7.:e.xy/g.z+3.;p*=6.5;vec2 i=floor(p);float h=h1(i+21.);if(h<.80)return vec3(0.);vec2 o=vec2(h1(i+5.3),h1(i+2.7))*.5+.25,q=fract(p)-o;float m=(h-.80)/.20,r=length(q),tw=.8+.2*sin(t*(1.4+m*2.)+h*70.);float core=smoothstep(.013+.012*m,.002,r)*1.5,glow=exp(-r*(44.-16.*m))*.42,ray=(exp(-abs(q.x)*230.)*exp(-abs(q.y)*26.)+exp(-abs(q.y)*230.)*exp(-abs(q.x)*26.))*.5*m;float c=h1(i+11.);vec3 k=c<.34?vec3(.62,.78,1.):c<.62?vec3(1.):c<.84?vec3(1.,.90,.70):vec3(1.,.70,.52);return (vec3(1.)*core+k*(glow+ray))*tw*smoothstep(.0,.12,min(min(fract(p).x,1.-fract(p).x),min(fract(p).y,1.-fract(p).y)));}
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 nights(vec3 d,float t){float s1=star(d,26.,.95,t),s2=star(d,46.,.93,t),s3=star(d,84.,.90,t);vec3 c=bigstar(d,t)+mix(vec3(1.,.90,.78),vec3(.76,.87,1.),h1(floor(d.xy*40.)+floor(d.z*40.)))*(s1+s2*.72+s3*.42);
vec3 ax=normalize(vec3(.72,.42,.55)),mid=normalize(vec3(-.30,.86,-.27));float s=dot(d,ax),near=smoothstep(.1,1.,dot(d,normalize(mid-ax*dot(mid,ax)))),wide=mix(5.2,3.4,near),b=max(0.,exp(-s*s*wide*wide)-.02);if(b<=0.)return c;
vec3 q=d*3.4;float wp=n3(q+9.)-.5;q+=wp*vec3(1.1,-.8,.6);float a=n3(q)*.46+n3(q*2.2+7.)*.27+n3(q*4.7+3.)*.16+n3(q*10.+1.)*.11;float w=s+(a-.5)*.34,lane=smoothstep(.0,.10,abs(w+.012));float e=n3(d*17.+a*6.);float body=b*(.16+.84*smoothstep(.30,.74,a))*mix(1.,.10+.90*lane,smoothstep(.05,.5,b))*(.62+.76*e);
vec3 hue=mix(vec3(.17,.25,.66),vec3(.52,.50,.82),smoothstep(.15,.7,body));hue=mix(hue,vec3(1.,.80,.62),near*smoothstep(.28,.95,body)*.72);c+=hue*body*(.25+.21*near);
float rose=smoothstep(.56,.86,n3(d*6.+31.+a*1.6))*(.4+.9*e),teal=smoothstep(.58,.88,n3(d*5.+77.+a*1.6))*(.4+.9*e);c+=(vec3(1.,.26,.50)*rose*.15+vec3(.14,.62,.80)*teal*.12)*b*lane;
c+=vec3(.90,.93,1.)*(star(d,120.,.74,t)*.50+star(d,190.,.70,t)*.42+star(d,280.,.70,t)*.30)*(body*1.5+b*.18);return c;}`;

export function makeGaze(scene, cam, { calm = false, secs = 1.5 } = {}) {
  const s = { on: false, k: 0, yaw: 0, pitch: .5, fov: 64, wide: 64, vy: 0, vp: 0, at: new T.Vector3() }, dir = new T.Vector3(), was = new T.Vector3(), tmp = new T.Vector3();
  const streaks = [], G = new T.PlaneGeometry(1, 1).translate(.5, 0, 0);
  const mat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { k: { value: 0 }, c: { value: new T.Color('#cfe4ff') } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;uniform float k;uniform vec3 c;void main(){float h=mix(.02,1.06,k);float d=h-u.x;float tail=d>0.?exp(-d*7.):0.;float w=abs(u.y-.5)*2.;float core=smoothstep(.30*tail+.02,0.,w)*tail;float head=exp(-dot(vec2((u.x-h)*26.,w*2.2),vec2((u.x-h)*26.,w*2.2)));float f=smoothstep(0.,.12,k)*smoothstep(1.,.7,k);gl_FragColor=vec4((mix(c,vec3(1.),core)*core*1.5+vec3(1.)*head*1.3)*f,1.);}' });
  /** A star that falls from wherever `d` points. */
  function star(d, long = 13) {
    const m = new T.Mesh(G, mat()), o = tmp.copy(d).normalize().multiplyScalar(38).add(cam.position); m.position.copy(o); m.lookAt(cam.position);
    // Down and to one side, whichever way there's more sky.
    m.rotateZ((Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5) + (Math.random() < .5 ? PI : 0)); { const e = new T.Vector3(1, 0, 0).applyQuaternion(m.quaternion); if (e.y > 0) m.rotateZ(PI); }
    m.scale.set(long, .5, 1); m.frustumCulled = false; m.renderOrder = -8; scene.add(m); streaks.push({ m, t: 0, long: .95 + Math.random() * .4 });
  }
  let next = 3;
  return {
    get on() { return s.on; }, get k() { return s.k; }, get at() { return s.at; }, get busy() { return s.on || s.k > 0 || streaks.length > 0; },
    /** Starts from the way you were already facing, so the world doesn't jump. */
    open(at, face, portrait) { if (s.on) return; s.on = true; s.at.copy(at); s.yaw = face; s.pitch = .34; s.fov = s.wide = portrait ? 74 : 62; s.vy = 0; s.vp = 0; next = 2.4; if (calm) s.k = 1; },
    shut() { s.on = false; if (calm) s.k = 0; },
    drag(dx, dy, high, lap = 0) { const r = s.fov / 360 * 2 * PI / Math.max(300, high); s.yaw += dx * r; s.pitch = clamp(s.pitch + dy * r, -.62, 1.52); if (lap) { s.vy = clamp(dx * r / lap, -4, 4) * .6; s.vp = clamp(dy * r / lap, -4, 4) * .6; } },
    pinch(q) { s.fov = clamp(s.fov * q, NEAR, 84); },
    /** Where a tap went, for the sky. False if it was the ground. */
    tap(ray) { if (ray.direction.y < .06) return false; star(ray.direction); return true; },
    /** Moves the camera from where it would have been to where you're standing. Gives back how wide to look. */
    step(dt, pos, aim, fov, held) {
      s.k = clamp(s.k + (s.on ? dt : -dt) / secs); if (!held) { s.yaw += s.vy * dt; s.pitch = clamp(s.pitch + s.vp * dt, -.62, 1.52); const f = Math.exp(-dt * 3.6); s.vy *= f; s.vp *= f; }
      for (let i = streaks.length - 1; i >= 0; i--) { const q = streaks[i]; q.t += dt; q.m.material.uniforms.k.value = Math.min(1, q.t / q.long); if (q.t >= q.long) { scene.remove(q.m); q.m.material.dispose(); streaks.splice(i, 1); } }
      if (!s.k) return fov;
      if (s.on && s.k === 1 && !calm && (next -= dt) < 0) { next = 5 + Math.random() * 8; const y = s.yaw + (Math.random() - .5) * .7, p = clamp(s.pitch + (Math.random() - .2) * .5, .25, 1.3); star(dir.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))); }
      const e = ease(s.k); was.copy(aim).sub(pos).normalize(); dir.set(-Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch));
      pos.lerp(s.at, e); was.lerp(dir, e); if (was.lengthSq() < 1e-4) was.copy(dir); aim.copy(pos).addScaledVector(was.normalize(), 6); return fov + (s.fov - fov) * e;
    },
    dispose() { for (const q of streaks) q.m.material.dispose(); G.dispose(); },
  };
}
