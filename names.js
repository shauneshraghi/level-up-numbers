/* Turns the digging game's lessons into everyday ones: its characters get common kid names, its settings are left out.
   To change the names, edit BOYS and GIRLS. */
const Kids = (() => {
'use strict';
const BOYS = ['Liam', 'Noah', 'Oliver', 'James', 'Henry', 'Lucas', 'Jack', 'Owen', 'Ethan', 'Mason', 'Logan', 'Daniel', 'Jacob', 'Caleb', 'Eli', 'Max', 'Luke', 'Ryan', 'Dylan', 'Adam'];
const GIRLS = ['Emma', 'Olivia', 'Sophia', 'Amelia', 'Charlotte', 'Ella', 'Lucy', 'Chloe', 'Emily', 'Abby', 'Hannah', 'Nora', 'Maya', 'Layla', 'Sarah', 'Anna', 'Maria', 'Claire', 'Leah', 'Ruby'];
// The lessons say he or she for each of these, so a boy stays a boy and a girl stays a girl.
const CAST = { Nim: BOYS, Baron: BOYS, Jon: BOYS, Grog: BOYS, Hale: GIRLS, Wren: GIRLS, Nova: GIRLS };
const CAST_WORD = new RegExp('\\b(' + Object.keys(CAST).join('|') + ')\\b', 'g');
// Questions with these words only make sense in the digging game.
const GAME = /\b(pits?|dig\w*|dug|chests?|pick(axes?)?|ore|iron|coal|rattle\w*|relics?|plaza|moon\w*|rockets?|alien|glorp\w*|merman|toot\w*|layers?|gems?|crystals?|miners?|fossils?|bones?|skeletons?|lamp|ladder|caves?|crew|jungle|vines?|shells?|sea turtles?|antenna\w*|blocks?|pebbles?|own tail|webs|lives in the sea|for a brother)\b/i;
// The same for story lines, reworded so that every story can be kept.
const STORY_LINES = [
  ['cards and chest puzzles', 'cards and board games'],
  ['I plan to dig until my bag is full.', 'I plan to play outside all afternoon.'],
  ['When can I dig again?', 'When can I play again?'],
  ['The pit will still be there tomorrow. My bones will still be in the museum.', 'My toys will still be there tomorrow. I can play another day.'],
  ['The relic party is loud too.', 'A birthday party can be loud too.'],
  ['At the relic party, my friends cheer and confetti pops.', 'At a party, my friends cheer and balloons pop.'],
  ['asks to swing on vines too', 'asks to join in'],
  ['or I dig the wrong block', 'or I put my shoes on the wrong feet'],
  ['Jon trips over his tail almost every day.', 'Jon trips over his shoelaces sometimes.'],
  ['a new crew member is like', 'a new teacher is like'],
  ['My shiny crystal is', 'My favorite toy car is'],
  ['Grog has a special pebble.', 'Grog has a special rock.'],
  ['Baron does, especially when he toots!', 'Baron does too.'],
  ['school or the pit gets', 'school or a party gets'],
  ['the jungle has fruits that look very strange', 'some fruits look very strange']
];

function mapText(v, f) {
  if (typeof v === 'string') return f(v);
  if (Array.isArray(v)) return v.map(x => mapText(x, f));
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'id' ? x : mapText(x, f)])) : v;
}
const words = it => JSON.stringify(Object.assign({}, it, { id: '', skill: '' }));
const everyday = it => !GAME.test(words(it));

// One item with fresh names: the same name all the way through, and no two names starting with the same letter.
function rename(it) {
  // Talking questions are about "you", so ask what you could say unless the scene names the hero.
  if (it.ask && !/\bNim\b/.test(it.text)) it = Object.assign({}, it, { ask: it.ask.replace(/\bcould Nim\b/, 'could you') });
  const text = words(it), names = {};
  for (const old of new Set(text.match(CAST_WORD) || [])) {
    const taken = Object.values(names).map(n => n[0]), free = CAST[old].filter(n => !taken.includes(n[0]) && !text.includes(n));
    names[old] = free[Math.floor(Math.random() * free.length)];
  }
  return mapText(it, s => s.replace(CAST_WORD, old => names[old]));
}
function story(s) { return rename(mapText(s, t => STORY_LINES.reduce((x, [a, b]) => x.replace(a, b), t))); }
return { BOYS, GIRLS, STORY_LINES, GAME, everyday, rename, story };
})();
