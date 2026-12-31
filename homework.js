/* Homework before each run. The questions and stories come from question-bank.js, built in the question-bank repository.
   A new level asks for a full set: a past-tense verb, a priority skill and one more, or every STORY_EVERY-th set a
   social story. Trying a level again asks for one question. A story is only read, never quizzed. */
const Homework = (() => {
'use strict';
const STORY_EVERY = 3, MISS_WAIT = 1200, RIGHT_WAIT = 1000, STAR_CASH = 5;
const TITLE = { verb: '📖 Past-tense words', plural: '🦴 More than one', grammar: '✏️ Which word fits?', talk: '💬 Talking with friends', feel: '💛 Feelings', read: '🔮 Reading', wh: '❓ Questions', seq: '🪜 Stories in order', vocab: '🧩 Word meanings' };
const $ = id => document.getElementById(id);
const pick = a => a[Math.floor(Math.random() * a.length)];

let store, sfx, reward, hw, bank;
function init(o) {
  store = o.store; sfx = o.sfx; reward = o.reward;
  // seen: times each item was shown; sets: full sets finished; level: last level with its set done; pass: a run is paid for
  const kept = store.get('homework', {}), ok = kept && typeof kept === 'object' ? kept : {};
  hw = { ...ok, seen: ok.seen && typeof ok.seen === 'object' ? ok.seen : {}, sets: ok.sets || 0, level: ok.level || 0, pass: !!ok.pass };
  bank = QuestionBank.create({ load: () => hw.seen, save: seen => { hw.seen = seen; persist(); } });
}
const persist = () => store.set('homework', hw);
const ready = () => hw.pass;
function spend() { hw.pass = false; persist(); }
const fullSet = () => ['verb', QuestionBank.PRIORITY, hw.sets % 2 ? 'sound' : pick(QuestionBank.SUBJECTS.filter(s => s !== 'verb'))]; // every other set ends with a sound sentence
const retrySet = () => [pick(['verb', QuestionBank.PRIORITY])];

function dots(n, at) { $('hwDots').replaceChildren(...Array.from({ length: n }, (_, i) => { const d = document.createElement('i'); d.className = i < at ? 'on' : ''; return d; })); }
function button(text, cls, onTap) { const b = document.createElement('button'); b.className = cls; b.textContent = text; b.onclick = onTap; return b; }
function page(title, text, ask, buttons) {
  $('hwTitle').textContent = title; $('hwText').textContent = text; $('hwAsk').textContent = ask; $('hwTip').textContent = ''; $('hwMeter').classList.add('hidden');
  $('hwOpts').replaceChildren(...buttons); $('hwCard').scrollTop = 0;
}
// The tap that opened a page must not also answer it.
let shownAt = 0;
const early = () => performance.now() - shownAt < 350;

// Say a sentence: hear it, record it, hear yourself. Stars and cash are for talking, not for how a sound was made. Without a
// microphone, or with recording switched off in the grown-ups' panel, it is just said out loud.
function sayIt(text, done) {
  let state = Voice.can() && store.get('mic', true) ? 'ready' : 'none', live = true, stars = 0, best = 0;
  const go = () => { if (early()) return; live = false; Voice.stop(); done(); };
  const listen = () => button('🔊 LISTEN', 'answer', () => Voice.model(text));
  async function rec() {
    if (early() || state === 'rec') return; state = 'rec'; draw();
    try { const r = await Voice.record(text.split(' ').length, v => { $('hwLevel').style.width = v * 100 + '%'; }); state = r.heard ? 'done' : 'quiet'; stars = r.stars; if (live && stars > best) { reward((stars - best) * STAR_CASH); best = stars; } }
    catch (e) { state = 'none'; }
    if (!live) return; draw(); if (state === 'done') Voice.play();
  }
  function draw() {
    const b = { ready: [listen(), button('🎤 RECORD', 'big', rec), button('Skip', 'back', go)], rec: [button('⏹ DONE TALKING', 'big', () => Voice.finish()), button('Skip', 'back', go)],
      done: [button('👂 HEAR ME', 'answer', () => Voice.play()), button('🎤 AGAIN', 'answer', rec), button('NEXT', 'big', go)],
      quiet: [listen(), button('🎤 TRY AGAIN', 'big', rec), button('Skip', 'back', go)], none: [listen(), button('I SAID IT', 'big', go)] }[state];
    page('🗣️ Say it out loud!', text, { rec: 'Talk now!', done: '⭐'.repeat(stars) + '☆'.repeat(3 - stars) + ' ' + ['', 'You said it! Try the whole sentence.', 'The whole sentence! Try a bit louder.', 'Super talking!'][stars], quiet: 'I could not hear you. Try a bit louder.' }[state] || '', b);
    $('hwMeter').classList.toggle('hidden', state !== 'rec'); shownAt = performance.now();
  }
  draw();
}
function askAll(kinds, done) {
  let i = 0;
  (function next() {
    dots(kinds.length, i);
    if (i === kinds.length) return done();
    if (kinds[i] === 'sound') { i++; return sayIt(bank.sound().text, next); }
    const q = bank.question(kinds[i]); let busy = false;
    const buttons = q.opts.map(o => button(o, 'answer', () => {
      if (busy || early()) return;
      const b = buttons[q.opts.indexOf(o)]; busy = true;
      if (o === q.answer) {
        b.classList.add('right'); $('hwTip').textContent = ''; $('hwText').textContent = q.text.replace('___', o); sfx.good(); i++; dots(kinds.length, i);
        if (q.say) setTimeout(() => sayIt(q.say, next), RIGHT_WAIT);
        else setTimeout(next, RIGHT_WAIT);
      } else { // same question again, without that answer
        b.disabled = true; $('hwTip').textContent = '💡 ' + q.hint(o); $('hwTip').scrollIntoView({ block: 'nearest' });
        setTimeout(() => { busy = false; }, MISS_WAIT);
      }
    }));
    page(TITLE[q.subj], q.text, q.ask, buttons); shownAt = performance.now();
  })();
}
function readStory(done) {
  const s = bank.story(), n = s.pages.length; let i = 0;
  (function show() {
    dots(n, i + 1);
    const nav = [button(i === n - 1 ? 'DONE' : 'NEXT', 'big', () => { if (early()) return; sfx.page(); if (++i < n) show(); else { bank.mark('story', s); done(); } })];
    if (i) nav.push(button('Back', 'back', () => { if (early()) return; i--; show(); }));
    page('📗 ' + s.title, s.pages[i], '', nav); shownAt = performance.now();
  })();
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
