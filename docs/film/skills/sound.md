# Sound
**Reach for it when** ever. A film with good sound looks better.

**How it works**
- Never a voice. Characters chirp, whistle, click and whirr.
- Four jobs: the place (wind, rain, crackle, all the way through and quiet), the music, the things that move, and one big moment.
- Pick a key and a speed. Slow and tender 60 to 76, easy 84 to 100, lively 110 to 126.
- Feelings, four bars each. Hopeful D A Bm G. Tender F C Dm A#. Night Am F C G. Mystery Dm A# Gm A. Brave C G Am F. Funny C A7 Dm G7, plucked and short.
- Build it like a room filling up: one thing, then two, then everyone at the big moment. Then take nearly all of it away.
- Silence is an instrument. Half a second of it before the big moment.
- Whatever we see hit, we hear hit, on that exact frame. A whoosh starts .15 s before a cut. A rise ends exactly on the reveal.
- Loud things: kick .55, boom .6, bass .5. Middle: keys, pluck, bell .3. Beds: pad, strings, wind .2 to .45.

**The parts**
```js
// chords, as names, into notes the band can play
const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const chord = (name, oct = 3) => { const m = /^([A-G]#?)(m|7|maj7|sus)?$/.exec(name), root = NOTE.indexOf(m[1]); return ({ m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], sus: [0, 5, 7] }[m[2]] ?? [0, 4, 7]).map((n) => NOTE[(root + n) % 12] + (oct + Math.floor((root + n) / 12))); };
const up = (note, by) => note.replace(/\d/, (d) => String(+d + by));
// a whole bed of music from four chords. full runs 0 to 1 over the film: who's playing by then.
const score = (names, bpm, to, full = (k) => k) => { const beat = 60 / bpm, bar = beat * 4, n = []; for (let b = 0; b * bar < to - .4; b += 1) { const at = b * bar, ch = chord(names[b % names.length]), k = full(at / to), hold = Math.min(bar * 1.08, to - at); ch.forEach((note, i) => n.push({ at, play: i ? 'strings' : 'pad', note, for: hold, vol: .26 + .16 * k, pan: (i - 1) * .5 })); if (k > .2) for (let q = 0; q < 8; q += 1) if (at + q * beat / 2 < to - .3) n.push({ at: at + q * beat / 2, play: 'pluck', note: up(ch[[0, 1, 2, 1, 0, 2, 1, 2][q]], 1), for: .5, vol: .16 + .12 * k, pan: Math.sin(q) * .4 }); if (k > .45) n.push({ at, play: 'bass', note: up(ch[0], -1), for: bar * .9, vol: .45 }); if (k > .65) for (let q = 0; q < 4; q += 1) n.push({ at: at + q * beat, play: q % 2 ? 'clap' : 'kick', vol: q % 2 ? .22 : .55 }); } return n; };
// Georgie, or anybody small: two quick slides up is a question, one down is oh
const chirp = (at, from, to2, vol = .28) => ({ at, play: 'lead', note: from, to: to2, for: .12, vol, pan: -.2 });
const { W, H, clamp, glow } = s;
return { draw(c, t) { c.fillStyle = '#141034'; c.fillRect(0, 0, W, H); const b = (t * 100 / 60) % 1; for (let i = 0; i < 9; i += 1) { c.fillStyle = ['#ff5a86', '#ffb52e', '#5ce0ff'][i % 3]; const h = H * (.12 + .3 * Math.abs(Math.sin(i * 1.7 + t * 5)) * (1 - b * .6)); c.beginPath(); c.roundRect(W * (.14 + i * .083), H / 2 - h / 2, W * .045, h, 20); c.fill(); } s.vignette(c, .4); },
  sound() { return [{ at: 0, play: 'wind', for: s.T, vol: .2 }, ...score(['D', 'A', 'Bm', 'G'], 100, s.T, (k) => .3 + k), chirp(.5, 'A5', 'E6'), chirp(.66, 'B5', 'F#6'), { at: 1.2, play: 'rise', note: 'D3', for: .8, vol: .3 }]; } };
```

**What goes wrong**
- Everything plays from the first second. Then there's nowhere to go.
- Random notes. If it isn't in the chord, leave it out.
