# The cast: Tyrone, Georgie and the critters
**Reach for it when** somebody wants Tyrone, Georgie, their own Georgie, or a critter in the film. Also when a film needs somebody to care about and they haven't said who.

**Who they are, and this never bends**
- Tyrone has no face. Only the green heartbeat line reacts: fast when he's worried, and flat for one second when something's ridiculous.
- Georgie has two green eyes, pink cheeks and an antenna that glows. Every feeling goes straight to his screen.
- Nobody speaks. Georgie chirps and whistles. Tyrone never makes a vocal sound, only servos and wheels.
- Tyrone acts like Georgie's a nuisance, and would roll through a blizzard for him.
- Georgie looks at us once in a film, as if we're in on it. Once.
- Georgie runs on Moon Dust, not batteries.

**What they can do**
- Georgie: act('hop' 'spin' 'wave' 'roll' 'flip' 'dance' 'zoom' 'nod' 'nap'), face('happy' 'wide' 'hearts' 'stars' 'sleepy' 'wink'), or face() for his own eyes. pose({ lean, nod, turn, squash }), roll(speed). A look dresses him: set.georgie({ paint, trim, glow, finish, hat, back, eyes }). **Their own Georgie** is set.georgie(s.mine): dressed exactly the way they've dressed him. Use that one when they say "my Georgie".
- Tyrone: act('hop' 'spin' 'flip' 'wave' 'nod' 'cheer' 'dance' 'jets' 'lasso' 'juggle' 'burnout' 'bow'), look(x, y) from -1 to 1, speed(v).
- set.critter('porch-cat') and the other Moon Critters: at, up, size(height), go(speed).
- at(x, z, turn) puts anybody somewhere. Tyrone's about 3 tall and Georgie's 1. Closer to the camera is a bigger z.

**Filming them**
- set.frame(who, { turn, tilt, room, at, fov }) fits them in, whatever shape the film is. `room` is the space round them, `at` is where their middle sits. Use this, not guesses.
- g.antenna says where his light is on the picture, so a glow can sit on it exactly. set.horizon() says where the ground meets the sky.
- For a phone, put Georgie in front of Tyrone and a little to one side. Leave the top quarter for words.
- Order in a shot: move them, frame them, render, then paint the background at that horizon, then stamp them on top.

**The parts**
```js
const { W, H, T, TAU, times, range, mix, clamp, ease, smooth, glow, rgba, stamp, shader } = s;
const set = await s.stage3d(W, H, { key: '#ffc890', keyPower: 3, from: [-4, 3.2, 4], light: .8 }); // a low, warm light from the left
const g = await set.georgie({ hat: 'cowboy' }), ty = set.tyrone(), cat = set.critter('porch-cat'), done = {};
const once = (name, when, f) => { if (when && !done[name]) { done[name] = 1; f(); } };
const sky = shader(`float y = (uv.y - u_h) / (1. - u_h); col = mix(vec3(1., .62, .38), vec3(.30, .24, .52), smoothstep(-.02, .9, y)); float c = fbm(vec2(p.x * 1.8 + t * .04, y * 4.)); col = mix(col, vec3(1., .78, .58), smoothstep(.5, .9, c) * .6 * smoothstep(1., .2, y)); if (y < 0.) { float z = 1. / max(.01, -y); col = mix(vec3(.62, .34, .26), vec3(.95, .56, .36), exp(4. * y)); col *= .86 + .22 * fbm(vec2(p.x * z * 2., z * 3.)); }`, W / 2, H / 2);
return { draw(c, t) {
  once('wave', t > .2, () => g.act('wave')); once('happy', t > .3, () => g.face('happy')); once('bow', t > .5, () => ty.act('wave'));
  g.at(-1.15, 1.3, .45); ty.at(.5, -.4, -.2).look(-.7, -.5); cat.at(1.9, 1.2, -.7).size(.62);
  set.frame([g, ty, cat], { turn: mix(.16, -.10, ease.inOut(t / T)), tilt: .05, room: .06, at: [.5, .55], fov: 28 });
  const people = set.render(t); stamp(c, sky(t, { u_h: 1 - set.horizon() / H }), 0, 0, W, H); stamp(c, people, 0, 0, W, H);
  const a = g.antenna; c.globalCompositeOperation = 'lighter'; glow(c, a.x, a.y, H * a.near * 1.6, '#ffb04a', .5); glow(c, a.x, a.y, H * a.near * .5, '#fff0c8', .8); c.globalCompositeOperation = 'source-over';
  s.bloom(c, .4); s.vignette(c, .4); s.grain(c, .04);
}, sound() { return []; } };
```

**What goes wrong**
- They stand there. Give each of them something to want in every shot.
- Every move happens at once. One acts, the other watches, then swap.
- The background doesn't line up with their feet. Use the horizon.
