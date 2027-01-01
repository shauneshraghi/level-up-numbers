/* The courses for SPLIT mode: a cube slides down the middle by itself, and a tap splits it into a left and a right cube or
   puts them back together. Slide.course(n) is a plain list of what is on the track; game.js draws it and plays it.
   n is the number of split levels finished, so the mode starts easy whatever level the player has reached.
   split says what gets past or picks up an item: true for two cubes, false for one. A gate has none: it doubles one cube, or adds to each
   of two cubes a share (plus) of the number the player has on the way there, so either can be the better choice. */
const Slide = (() => {
'use strict';
const LANE = 2.2, HOLE = 8; // how far a split cube sits from the middle; the length of a hole (two track slices)
const FROM = { wall: 0, number: 0, red: 1, hole: 3, rival: 4 }; // the split level where each kind first appears
function random(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const speed = n => Math.min(8 + n * .1, 9.5);
function course(n) {
  const rnd = random(n * 6151 + 7), int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), items = [];
  const room = Math.max(12, 14 - n * .2), goal = Math.min(190 + n * 12, 340), top = Math.min(4 + n, 20);
  const kinds = Object.keys(FROM).filter(k => n >= FROM[k]);
  const values = split => split ? [int(1, top), int(1, top)] : [int(2, top + 2)];
  let d = 24, split = false, bag = [], count = 0;
  items.push({ kind: 'number', d, split, v: values(split) }); d += room;
  while (d < goal) {
    count++;
    if (n > 0 && count % 5 === 0) { items.push({ kind: 'gate', d, plus: [.25 + rnd() * .5, .25 + rnd() * .5] }); d += room; continue; }
    if (count === 1 || rnd() < .75) split = !split; // the first one always needs a tap
    if (!bag.length) { bag = kinds.slice(); for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; } }
    const kind = count === 1 ? 'wall' : bag.pop();
    if (kind === 'hole') { d = Math.ceil(d / 4) * 4; items.push({ kind, d, to: d + HOLE, split }); d += HOLE + room; continue; }
    if (kind === 'rival') items.push({ kind, d, split, ratio: split ? 1.3 + rnd() * 2 : .25 + rnd() * .5 });
    else items.push({ kind, d, split, v: kind === 'red' ? values(!split) : values(split) });
    if (kind === 'wall') { d += 3; items.push({ kind: 'number', d, split, v: values(split) }); } // a prize for getting past
    d += room;
  }
  return { items, end: d, speed: speed(n) };
}
// Two parts that add up to n, as even as they can be.
const halves = n => [Math.floor(n / 2), Math.ceil(n / 2)];
// Show when to tap for the first two levels of each kind.
const hint = (kind, n) => n < FROM[kind] + 2;
return { LANE, course, halves, hint };
})();
