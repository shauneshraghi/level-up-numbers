/* Homework before each run. The questions and stories come from question-bank.js, built in the question-bank repository.
   A new level asks for a full set: a past-tense verb, a priority skill and one more, or every STORY_EVERY-th set a
   social story, a comic of four pictures. Trying a level again asks for one question. A story is only read, never quizzed. */
const Homework = (() => {
'use strict';
const STORY_EVERY = 3, MISS_WAIT = 1200, RIGHT_WAIT = 1300, SAY_CASH = 15, MAX_WORDS = 19; // MAX_WORDS: the longest question to show, answers included
const TITLE = { verb: '⏪ It already happened', plural: '🦴 More than one', grammar: '✏️ Which word fits?', talk: '💬 Friends', feel: '💛 Feelings', read: '🔮 Reading', wh: '❓ Questions', seq: '🪜 In order', vocab: '🧩 Words' };
const $ = id => document.getElementById(id);
const pick = a => a[Math.floor(Math.random() * a.length)];

let store, sfx, reward, hw, bank;
function init(o) {
  store = o.store; sfx = o.sfx; reward = o.reward;
  // seen: times each item was shown; sets: full sets finished; level: last level with its set done; pass: a run is paid for
  const kept = store.get('homework', {}), ok = kept && typeof kept === 'object' ? kept : {};
  hw = { ...ok, seen: ok.seen && typeof ok.seen === 'object' ? ok.seen : {}, sets: ok.sets || 0, level: ok.level || 0, pass: !!ok.pass };
  bank = QuestionBank.create({ load: () => hw.seen, save: seen => { hw.seen = seen; persist(); }, maxWords: MAX_WORDS });
}
const persist = () => store.set('homework', hw);
const ready = () => hw.pass;
function spend() { hw.pass = false; persist(); }
const fullSet = () => ['verb', QuestionBank.PRIORITY, hw.sets % 2 ? 'sound' : pick(QuestionBank.SUBJECTS.filter(s => s !== 'verb'))]; // every other set ends with a word for one speech sound
const retrySet = () => [pick(['verb', QuestionBank.PRIORITY])];

function dots(n, at) { $('hwDots').replaceChildren(...Array.from({ length: n }, (_, i) => { const d = document.createElement('i'); d.className = i < at ? 'on' : ''; return d; })); }
function button(text, cls, onTap) { const b = document.createElement('button'); b.className = cls; b.textContent = text; b.onclick = onTap; return b; }
const el = (tag, text = '') => { const e = document.createElement(tag); e.textContent = text; return e; };
function page({ title = '', pic = '', text = '', ask = '', kind = '', read = '' }, buttons) {
  $('hwTitle').textContent = title; $('hwPic').textContent = pic; $('hwText').textContent = text; $('hwAsk').textContent = ask; $('hwTip').textContent = ''; $('hwMeter').classList.add('hidden');
  $('hwCard').className = 'panel ' + kind; $('hwStrip').replaceChildren(); $('hwRead').classList.toggle('hidden', !read); $('hwRead').onclick = () => hear(read);
  $('hwOpts').replaceChildren(...buttons); $('hwCard').scrollTop = 0;
}
// The device reads it aloud, without naming the pictures.
const hear = t => Voice.model(t.replace(/___/g, ' blank ').replace(/[\p{Extended_Pictographic}\u200d\ufe0f\u20e3]/gu, '').trim());
// The tap that opened a page must not also answer it.
let shownAt = 0;
const early = () => performance.now() - shownAt < 350;
// Right! Silly pictures rain down.
const SILLY = ['💩', '🚽', '🧻', '🩲', '💨', '🐸', '🐵'];
function party() {
  const box = el('div'); box.className = 'party'; box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i++) { const d = el('i', pick(i % 3 ? ['⭐', '🎉', '💛'] : SILLY)); d.style.left = Math.random() * 90 + '%'; d.style.animationDelay = Math.random() * .4 + 's'; box.append(d); }
  $('homework').append(box); setTimeout(() => box.remove(), 2400);
}

// Say one word: hear it, record it, hear yourself. The green screen and cash mean the microphone heard talking, not that it
// was the right word or how a sound was made. Without a microphone, or with recording switched off in the grown-ups'
// panel, it is just said out loud.
function sayIt(word, pic, done) {
  let state = Voice.can() && store.get('mic', true) ? 'ready' : 'none', live = true, paid = false;
  const go = () => { if (early()) return; live = false; Voice.stop(); done(); };
  const listen = () => button('🔊 LISTEN', 'answer', () => Voice.model(word));
  async function rec() {
    if (early() || state === 'rec') return; state = 'rec'; draw();
    try { const r = await Voice.record(1, v => { $('hwLevel').style.width = v * 100 + '%'; }); state = r.stars > 1 ? 'done' : 'quiet'; } // one star is only a blip of noise
    catch (e) { state = 'none'; }
    if (!live) return; draw();
    if (state === 'done') { if (!paid) { paid = true; reward(SAY_CASH); } party(); sfx.toot(); setTimeout(() => { if (live) Voice.play(); }, 900); }
  }
  function draw() {
    const b = { ready: [button('🎤 SAY IT', 'big', rec), listen(), button('Skip', 'back', go)], rec: [button('⏹ DONE', 'big', () => Voice.finish()), button('Skip', 'back', go)],
      done: [button('NEXT ➡️', 'big', go), button('👂 HEAR ME', 'answer', () => Voice.play())],
      quiet: [button('🎤 AGAIN', 'big', rec), listen(), button('Skip', 'back', go)], none: [listen(), button('I SAID IT', 'big', go)] }[state];
    page({ pic: { done: '✅', quiet: '🙉' }[state] || pic, text: word, kind: 'say ' + state, ask: { rec: 'Talk now!', done: 'YOU DID IT! 💵 +' + SAY_CASH, quiet: 'Louder!' }[state] || 'Say it!' }, b);
    $('hwMeter').classList.toggle('hidden', state !== 'rec'); shownAt = performance.now();
  }
  draw();
}
function askAll(kinds, done) {
  let i = 0;
  (function next() {
    dots(kinds.length, i);
    if (i === kinds.length) return done();
    if (kinds[i] === 'sound') { i++; const s = bank.sound(); return sayIt(s.word, s.pic, next); }
    const q = bank.question(kinds[i]); let busy = false;
    const buttons = q.opts.map((o, k) => button((q.optPics[k] + ' ' + o).trim(), 'answer', () => {
      if (busy || early()) return;
      const b = buttons[k]; busy = true;
      if (o === q.answer) {
        Voice.stop(); b.classList.add('right'); b.textContent = '✅ ' + o; $('hwTip').textContent = ''; $('hwText').textContent = q.text.replace('___', o); sfx.good(); party(); i++; dots(kinds.length, i);
        setTimeout(() => { Voice.stop(); if (q.word) sayIt(q.word, q.pic || '🗣️', next); else next(); }, RIGHT_WAIT);
      } else { // same question again, without that answer
        b.disabled = true; $('hwTip').textContent = '💡 ' + q.hint(o); $('hwTip').scrollIntoView({ block: 'nearest' });
        setTimeout(() => { busy = false; }, MISS_WAIT);
      }
    }));
    page({ title: TITLE[q.subj], pic: q.pic, text: q.text, ask: q.ask, read: q.text + ' ' + q.ask + ' ' + q.opts.join(', ') }, buttons); shownAt = performance.now();
  })();
}
// A story is a comic: four pictures on one screen.
function readStory(done) {
  const s = bank.story(); dots(0, 0);
  page({ title: '📗 ' + s.title, kind: 'story', read: s.panels.map(p => p[1]).join(' ') }, [button('DONE', 'big', () => { if (early()) return; Voice.stop(); sfx.page(); bank.mark('story', s); done(); })]);
  $('hwStrip').replaceChildren(...s.panels.map(([pic, text]) => { const d = el('div'); d.append(el('b', pic), el('span', text)); return d; }));
  shownAt = performance.now();
}
// Show the homework this level still needs, then call done().
function open(level, done) {
  const retry = hw.level === level;
  const finish = () => { hw.pass = true; if (!retry) { hw.level = level; hw.sets++; } persist(); done(); };
  if (!retry && hw.sets % STORY_EVERY === STORY_EVERY - 1) readStory(finish);
  else askAll(retry ? retrySet() : fullSet(), finish);
}
return { init, ready, spend, open };
})();
