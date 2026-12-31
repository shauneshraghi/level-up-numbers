/* Background music, all synthesised here. Each world is one eight-bar loop with its own scale, speed and instruments.
   Notes are booked a little ahead on the audio clock; the timer only tops the queue up.
   Calm (start and result screens) drops the drums, quiet (the question screen) is softer still and sparser. */
const Music = (() => {
'use strict';
const AHEAD = .3, TICK = 60, STEPS = 8, BARS = 8;
const LEVEL = { full: .55, calm: .36, quiet: .15, off: 0 }, STATE = { run: 'full', start: 'calm', style: 'calm', won: 'calm', homework: 'quiet', lost: 'off' };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

/* ---------- the tunes ----------
   melody: one character per eighth note, a digit or letter is a step up the scale, '-' holds, '.' rests.
   chords: one per bar, semitones above the root, 'm' for minor. drums: k kick, s shaker, w wood, t tom. */
const SONGS = {
  ocean: { bpm: 108, root: 60, scale: [0, 2, 4, 7, 9], lead: 'bell', bass: 'round', chords: '0 9m 5 7 0 9m 5 7', drums: 'k.s.w.s.',
    melody: ['0.2.3.2.', '4-.3.2..', '1.2.3.5.', '3---....', '0.2.3.2.', '5-.4.3..', '2.3.2.1.', '0---....'] },
  island: { bpm: 104, root: 65, scale: [0, 2, 4, 5, 7, 9, 10], lead: 'marimba', bass: 'round', chords: '0 5 0 10 0 5 7 0', drums: 'k.sws.ws',
    melody: ['4.24.6.4', '5-.3.5..', '4.24.2.0', '1.3.1...', '4.24.6.7', '9-.7.5..', '6.4.1.3.', '2.0.....'] },
  desert: { bpm: 96, root: 57, scale: [0, 1, 4, 5, 7, 8, 10], lead: 'pluck', bass: 'round', chords: '0 0 1 0 5m 5m 1 0', drums: 'k..wk.w.',
    melody: ['7.787654', '4---..2.', '3.4.5.43', '2.1.0...', '7.9.a.98', '7---..5.', '4.54321.', '0---....'] },
  cave: { bpm: 80, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], lead: 'drip', bass: 'sub', chords: '0m 8 5m 7m 0m 8 3 7m', drums: '....w...', echo: .42,
    melody: ['0...4...', '..7...6.', '5...3...', '..4.....', '2...6...', '..9...7.', '5.....4.', '1.......'] },
  volcano: { bpm: 124, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], lead: 'horn', bass: 'drive', chords: '0m 0m 8 10 0m 0m 5m 7m', drums: 'k.tkk.tt', lift: 12,
    melody: ['0--.2.3.', '4--.3.2.', '5--.4.3.', '6-4-....', '7--.6.4.', '7-6-4-3.', '5-3-2-3.', '4---....'] },
  moon: { bpm: 72, root: 62, scale: [0, 2, 4, 6, 7, 9, 11], lead: 'float', bass: 'sub', chords: '0 2 0 2 9m 7 2 0', drums: '........', echo: .5,
    melody: ['4-----6-', '7---....', '8-----7-', '6---....', '9-----7-', '6---4---', '5---3---', '4-------'] },
  jupiter: { bpm: 88, root: 58, scale: [0, 2, 4, 5, 7, 9, 11], lead: 'horn', bass: 'round', chords: '0 5 7 0 9m 5 2m 7', drums: 'k...t.t.', echo: .3,
    melody: ['0---4---', '5-.67---', '8-.76-4-', '7-----..', '9---7---', '8-.75---', '6-.53-5-', '4-----..'] },
  snow: { bpm: 100, root: 67, scale: [0, 2, 4, 5, 7, 9, 11], lead: 'bell', bass: 'round', chords: '0 7 9m 4m 5 0 2m 7', drums: 's.ssw.ss',
    melody: ['4.2.0.2.', '4.4.6---', '5.4.2.0.', '2---....', '3.5.7.5.', '4.2.4---', '3.1.3.5.', '4-2-1-..'] },
  jungle: { bpm: 112, root: 62, scale: [0, 2, 3, 5, 7, 9, 10], lead: 'kalimba', bass: 'drive', chords: '0m 5 0m 5 3 10 5 0m', drums: 'k.wtk.ww',
    melody: ['0.32..4.', '5.43....', '4.6.7.64', '3...5...', '2.4..6.4', '6.53..1.', '3.57.5.3', '0...0...'] }
};
const digit = c => parseInt(c, 36);
function note(song, step) { const n = song.scale.length; return song.root + 12 * Math.floor(step / n) + song.scale[step % n]; }

/* ---------- instruments ---------- */
// One voice: a short rise, then a smooth fade, so nothing starts or stops with a click.
function voice(ctx, out, f, t, len, vol, { type = 'sine', attack = .012, hold = false, slide = 1, cut = 0, wobble = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), end = t + attack + len;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  if (hold) g.gain.setTargetAtTime(vol * .6, t + attack, len / 2), g.gain.setTargetAtTime(0, t + len * .8, len * .1);
  else g.gain.exponentialRampToValueAtTime(.0001, end);
  let last = o;
  if (cut) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; o.connect(l); last = l; }
  if (wobble) { const v = ctx.createOscillator(), d = ctx.createGain(); v.frequency.value = 5; d.gain.value = f * wobble; v.connect(d); d.connect(o.frequency); v.start(t); v.stop(end + .1); }
  last.connect(g); g.connect(out); o.start(t); o.stop(end + .1);
}
const LEAD = {
  bell: (c, o, f, t, d) => { voice(c, o, f, t, d + .35, .03); voice(c, o, f * 2, t, .18, .008); },
  marimba: (c, o, f, t) => { voice(c, o, f, t, .32, .04, { attack: .006 }); voice(c, o, f * 4, t, .06, .007, { attack: .004 }); },
  pluck: (c, o, f, t, d) => voice(c, o, f, t, d + .18, .045, { type: 'sawtooth', attack: .006, cut: Math.min(2200, f * 4) }),
  drip: (c, o, f, t) => voice(c, o, f * 2, t, .5, .03, { attack: .006, slide: 1.012 }),
  horn: (c, o, f, t, d) => { voice(c, o, f, t, d + .1, .024, { type: 'sawtooth', attack: .05, hold: d > .4, cut: 1100 }); voice(c, o, f, t, d + .1, .016, { type: 'triangle', attack: .05 }); },
  float: (c, o, f, t, d) => voice(c, o, f, t, d + .5, .022, { attack: .18, hold: d > .6, wobble: .006 }),
  kalimba: (c, o, f, t) => { voice(c, o, f, t, .28, .038, { type: 'triangle', attack: .005 }); voice(c, o, f * 3, t, .05, .006, { attack: .004 }); }
};
let hiss = null;
function drum(ctx, out, kind, t) {
  if (kind === 'k') voice(ctx, out, 110, t, .16, .06, { slide: .45, attack: .006 });
  else if (kind === 't') voice(ctx, out, 170, t, .14, .03, { slide: .7, attack: .006 });
  else if (kind === 'w') voice(ctx, out, 720, t, .05, .016, { type: 'triangle', attack: .003 });
  else if (kind === 's') {
    if (!hiss || hiss.sampleRate !== ctx.sampleRate) { hiss = ctx.createBuffer(1, ctx.sampleRate * .1, ctx.sampleRate); const a = hiss.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = 3800; f.Q.value = 1.2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.012, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .07);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + .09);
  }
}

/* ---------- sequencer ---------- */
// Book everything that starts on one eighth note.
function playStep(ctx, out, song, i, t, state) {
  const eighth = 30 / song.bpm, bar = Math.floor(i / STEPS) % BARS, beat = i % STEPS;
  const name = song.chords.split(' ')[bar], base = parseInt(name, 10), third = name.endsWith('m') ? 3 : 4;
  let low = song.root - 24 + base; while (low < 40) low += 12;
  if (beat === 0) for (const n of [0, third, 7]) voice(ctx, out, hz(low + 12 + n), t, eighth * STEPS, .008, { type: 'triangle', attack: .25, hold: true, cut: 900 });
  const bass = state === 'quiet' ? { 0: 0 } : song.bass === 'drive' && state === 'full' ? { 0: 0, 2: 0, 3: 12, 4: 0, 6: 7 } : { 0: 0, 4: 7 };
  if (beat in bass) voice(ctx, out, hz(low + bass[beat]), t, song.bass === 'sub' ? eighth * 3.5 : eighth * 1.6, song.bass === 'sub' ? .028 : .04, { type: song.bass === 'sub' ? 'sine' : 'triangle', attack: .02, cut: 600 });
  const line = song.melody[bar], c = line[beat];
  // The question screen only gets the first note of every other bar.
  if (c !== '.' && c !== '-' && (state !== 'quiet' || (beat === 0 && bar % 2 === 0))) {
    let held = 1; while (line[beat + held] === '-') held++;
    LEAD[song.lead](ctx, out, hz(note(song, digit(c)) + (song.lift || 0)), t, held * eighth);
  }
  if (state === 'full' && song.drums[beat] !== '.') drum(ctx, out, song.drums[beat], t);
}
// A song's own output: soft top end, and an echo where the place calls for one.
function channel(ctx, to, song) {
  const input = ctx.createGain(), soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 3200; input.connect(soft); soft.connect(to);
  if (song.echo) {
    const d = ctx.createDelay(2), back = ctx.createGain(), dull = ctx.createBiquadFilter(); d.delayTime.value = 90 / song.bpm; back.gain.value = song.echo; dull.type = 'lowpass'; dull.frequency.value = 1600;
    soft.connect(d); d.connect(dull); dull.connect(back); back.connect(d); dull.connect(to);
  }
  return input;
}

/* ---------- playing ---------- */
let ctx = null, master = null, bus = null, timer = null, playing = null, state = 'off', at = 0, when = 0, store = null, on = true, unlocked = false;
const context = () => ctx || (ctx = new (window.AudioContext || window.webkitAudioContext)());
function pump() {
  if (!playing || ctx.state !== 'running') return;
  const song = SONGS[playing], eighth = 30 / song.bpm;
  if (when < ctx.currentTime) when = ctx.currentTime + .05; // after a stall, carry on from now instead of catching up
  while (when < ctx.currentTime + AHEAD) { playStep(ctx, bus, song, at, when, state); at = (at + 1) % (STEPS * BARS); when += eighth; }
}
function fade(level, speed) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(level, ctx.currentTime, speed); }
function drop(speed) {
  if (!bus) return;
  const old = bus; bus = null; old.gain.setTargetAtTime(0, ctx.currentTime, speed); setTimeout(() => old.disconnect(), speed * 8000);
}
// Called every frame with the world, the game's mode and the sound switch.
function play(world, mode, sound) {
  if (!unlocked || !ctx) return;
  const next = sound && on && !document.hidden ? STATE[mode] || 'calm' : 'off';
  if (next !== state) {
    fade(LEVEL[next], next === 'off' ? .08 : next === 'quiet' ? .2 : .4);
    if (next === 'off') drop(.1);
    state = next;
  }
  if (state !== 'off' && (world !== playing || !bus)) { drop(.15); playing = world; bus = channel(ctx, master, SONGS[world]); at = 0; when = ctx.currentTime + .1; }
  if (state === 'off') playing = null;
  if (state !== 'off' && !timer) timer = setInterval(pump, TICK), pump();
  if (state === 'off' && timer) clearInterval(timer), timer = null;
}
// Browsers only let sound start from a tap or key press.
function unlock() {
  try {
    context();
    if (!master) { master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    unlocked = true;
  } catch (e) { /* no audio available */ }
}
function init(s) {
  store = s; on = store.get('music', true);
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !unlocked) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });
}
function toggle() { on = !on; store.set('music', on); }
// For checking the loops without speakers.
function render(world, seconds, mode = 'run', rate = 44100) {
  const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(seconds * rate), rate), song = SONGS[world], level = off.createGain(), s = STATE[mode];
  level.gain.value = LEVEL[s]; level.connect(off.destination);
  const out = channel(off, level, song);
  for (let i = 0, t = .05; t < seconds; i++, t += 30 / song.bpm) playStep(off, out, song, i % (STEPS * BARS), t, s);
  return off.startRendering();
}
return { SONGS, init, context, play, toggle, render, get on() { return on; }, get state() { return state; }, get playing() { return playing; } };
})();
