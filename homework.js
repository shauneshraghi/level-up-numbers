/* Homework before each run. The words come from lessons.js (DTWLessons), copied unchanged from dig-through-worlds;
   names.js gives its characters common kid names and leaves out its digging questions.
   A new level asks for a full set: QUESTIONS questions, the first a past-tense verb, or every STORY_EVERY-th set a
   social story. Trying a level again asks for one question. A story is only read, never quizzed. */
const Homework = (() => {
'use strict';
const L = DTWLessons, GRADE = 1, QUESTIONS = 3, RETRY_QUESTIONS = 1, STORY_EVERY = 3, MISS_WAIT = 1200, RIGHT_WAIT = 1000;
const LIST = { verb: 'verbs', plural: 'plurals', grammar: 'grammar', talk: 'talk', feel: 'feel', read: 'read', wh: 'wh', seq: 'seq', vocab: 'vocab' };
const TITLE = { verb: '📖 Past-tense words', plural: '🦴 More than one', grammar: '✏️ Which word fits?', talk: '💬 Talking with friends', feel: '💛 Feelings', read: '🔮 Reading', wh: '❓ Questions', seq: '🪜 In order', vocab: '🧩 Word meanings' };
const ASK = { verb: 'Which word fits? It already happened.', plural: 'Which word means more than one?', grammar: 'Which word fits?' };
const FOCUS = ['talk', 'read'], FOCUS_WEIGHT = 3; // verbs already open every set
const $ = id => document.getElementById(id);
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

let store, sfx, hw;
function init(o) {
  store = o.store; sfx = o.sfx;
  // seen: times each item was shown; sets: full sets finished; level: last level with its set done; pass: a run is paid for
  hw = Object.assign({ seen: {}, sets: 0, level: 0, pass: false }, store.get('homework', {}));
}
const persist = () => store.set('homework', hw);
const ready = () => hw.pass;
function spend() { hw.pass = false; persist(); }

// Nothing repeats until everything in its list has been shown.
function least(kind, list) {
  const n = it => hw.seen[kind + ':' + it.id] || 0, lo = Math.min(...list.map(n));
  return pick(list.filter(it => n(it) === lo));
}
function mark(kind, it) { const k = kind + ':' + it.id; hw.seen[k] = (hw.seen[k] || 0) + 1; persist(); }
function subjects(n) {
  const out = ['verb'];
  if (n === 1) return [pick(['verb', ...FOCUS])];
  while (out.length < n) out.push(pick(Object.keys(LIST).filter(k => !out.includes(k)).flatMap(k => Array(FOCUS.includes(k) ? FOCUS_WEIGHT : 1).fill(k))));
  return out;
}
function question(subj) {
  const found = least(subj, L[LIST[subj]].filter(i => i.grade <= GRADE && Kids.everyday(i))); mark(subj, found);
  const it = Kids.rename(found);
  if (it.opts) {
    return { subj, text: it.text, ask: it.ask || (it.skill === 'tense' ? 'Which word fits? Look for the time word.' : ASK[subj] || ''), answer: it.opts[0],
      opts: it.show || shuffle(it.opts.slice()), hint: o => (it.why && it.why[it.opts.indexOf(o)]) || it.tip || '' };
  }
  const answer = subj === 'verb' ? it.past : it.many;
  const tip = subj === 'verb' ? `Today I ${it.base}. Yesterday I ${answer}.` : `One ${it.one}, two ${answer}.`;
  return { subj, text: it.text, ask: ASK[subj], answer, opts: shuffle([answer, ...it.wrong]), hint: () => tip };
}

function dots(n, at) { $('hwDots').replaceChildren(...Array.from({ length: n }, (_, i) => { const d = document.createElement('i'); d.className = i < at ? 'on' : ''; return d; })); }
function button(text, cls, onTap) { const b = document.createElement('button'); b.className = cls; b.textContent = text; b.onclick = onTap; return b; }
function page(title, text, ask, buttons) {
  $('hwTitle').textContent = title; $('hwText').textContent = text; $('hwAsk').textContent = ask; $('hwTip').textContent = '';
  $('hwOpts').replaceChildren(...buttons); $('hwCard').scrollTop = 0;
}
// The tap that opened a page must not also answer it.
let shownAt = 0;
const early = () => performance.now() - shownAt < 350;

function askAll(kinds, done) {
  let i = 0;
  (function next() {
    dots(kinds.length, i);
    if (i === kinds.length) return done();
    const q = question(kinds[i]); let busy = false;
    const buttons = q.opts.map(o => button(o, 'answer', () => {
      if (busy || early()) return;
      const b = buttons[q.opts.indexOf(o)]; busy = true;
      if (o === q.answer) {
        b.classList.add('right'); $('hwTip').textContent = ''; $('hwText').textContent = q.text.replace('___', o); sfx.good(); i++; dots(kinds.length, i);
        setTimeout(next, RIGHT_WAIT);
      } else { // same question again, without that answer
        b.disabled = true; $('hwTip').textContent = '💡 ' + q.hint(o); $('hwTip').scrollIntoView({ block: 'nearest' });
        setTimeout(() => { busy = false; }, MISS_WAIT);
      }
    }));
    page(TITLE[q.subj], q.text, q.ask, buttons); shownAt = performance.now();
  })();
}
function readStory(done) {
  const s = Kids.story(least('story', L.stories)), n = s.pages.length; let i = 0;
  (function show() {
    dots(n, i + 1);
    const nav = [button(i === n - 1 ? 'DONE' : 'NEXT', 'big', () => { if (early()) return; sfx.page(); if (++i < n) show(); else { mark('story', s); done(); } })];
    if (i) nav.push(button('Back', 'back', () => { if (early()) return; i--; show(); }));
    page('📗 ' + s.title, s.pages[i], '', nav); shownAt = performance.now();
  })();
}
// Show the homework this level still needs, then call done().
function open(level, done) {
  const retry = hw.level === level;
  const finish = () => { hw.pass = true; if (!retry) { hw.level = level; hw.sets++; } persist(); done(); };
  if (!retry && hw.sets % STORY_EVERY === STORY_EVERY - 1) readStory(finish);
  else askAll(subjects(retry ? RETRY_QUESTIONS : QUESTIONS), finish);
}
return { init, ready, spend, open };
})();
