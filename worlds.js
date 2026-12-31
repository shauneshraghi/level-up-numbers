/* The places a level can be. game.js asks for Worlds.pick(level) and tells the scenery where the player is.
   Each world has a sky, lights, a painted ground, low-poly props beside the track and a few big landmarks on the horizon.
   Props are instanced from a handful of shared shapes and repeat every PERIOD, so a long level costs no more than a short one.
   Everything stays at least MIN_X from the middle of the track. */
const Worlds = (() => {
'use strict';
const TAU = Math.PI * 2, PERIOD = 52, MIN_X = 4.6, SIZE = 260;
function random(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const G = {
  box: new THREE.BoxGeometry(1, 1, 1), rock: new THREE.IcosahedronGeometry(.5, 0), ball: new THREE.IcosahedronGeometry(.5, 1),
  gem: new THREE.OctahedronGeometry(.5), cyl: new THREE.CylinderGeometry(.5, .5, 1, 8), disc: new THREE.CylinderGeometry(.5, .56, 1, 14),
  cone: new THREE.ConeGeometry(.5, 1, 8), pyramid: new THREE.ConeGeometry(.707, 1, 4), mound: new THREE.SphereGeometry(.5, 12, 4, 0, TAU, 0, Math.PI / 2),
  peak: new THREE.CylinderGeometry(.13, .5, 1, 10), rim: new THREE.TorusGeometry(.5, .13, 5, 14)
};

/* ---------- props: a list of parts [shape, colour, x, y, z, sx, sy, sz, rx, ry, rz, glows] standing on y = 0 ---------- */
const P = (shape, color, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, glow = false) => ({ shape, color, x, y, z, sx, sy, sz, rx, ry, rz, glow });
const GLOW = (...a) => Object.assign(P(...a), { glow: true });
function palm() {
  const out = [P('disc', 0xf6d98e, 0, .25, 0, 5, .5, 5)];
  for (let i = 0; i < 4; i++) out.push(P('cyl', i % 2 ? 0x9a6a35 : 0x86592b, i * i * .08, .9 + i * 1.25, 0, .5 - i * .05, 1.35, .5 - i * .05, 0, 0, -i * .07));
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; out.push(P('cone', i % 2 ? 0x2fae46 : 0x49c955, 1.25 + Math.cos(a) * 1.2, 5.55, -Math.sin(a) * 1.2, .8, 2.7, .16, 0, a, -Math.PI / 2 - .28)); }
  out.push(P('ball', 0x7a4a20, 1.05, 5.45, .3, .55), P('ball', 0x7a4a20, 1.5, 5.4, -.25, .55));
  return out;
}
const cactus = () => [
  P('cyl', 0x2f9e58, 0, 2.3, 0, .9, 4.6, .9), P('ball', 0x2f9e58, 0, 4.6, 0, .9),
  P('cyl', 0x2f9e58, .75, 2.3, 0, .5, 1, .5, 0, 0, Math.PI / 2), P('cyl', 0x3cb368, 1.15, 3.1, 0, .55, 1.8, .55), P('ball', 0x3cb368, 1.15, 4, 0, .55),
  P('cyl', 0x2f9e58, -.7, 1.6, 0, .45, .9, .45, 0, 0, Math.PI / 2), P('cyl', 0x3cb368, -1.05, 2.2, 0, .5, 1.3, .5), P('ball', 0x3cb368, -1.05, 2.85, 0, .5),
  P('ball', 0xff5f8f, 0, 5.1, 0, .35)
];
const dune = c => [P('mound', c, 0, 0, 0, 9, 3.2, 6)];
const stalagmite = () => [
  P('cone', 0x4b3a6e, 0, 2.6, 0, 1.8, 5.2, 1.8), P('cone', 0x5c4886, 1.1, 1.5, .5, 1.1, 3, 1.1), P('cone', 0x3d2f5c, -1, 1.1, -.4, 1, 2.2, 1), P('rock', 0x3d2f5c, 0, .2, 0, 2.8, 1, 2.8)
];
const crystal = (c, d) => () => [
  P('rock', 0x3d2f5c, 0, .3, 0, 2.6, 1.4, 2.6),
  GLOW('gem', c, 0, 2.2, 0, 1.3, 4, 1.3), GLOW('gem', d, .9, 1.4, .3, .9, 2.6, .9, 0, 0, -.5), GLOW('gem', d, -.85, 1.2, -.2, .8, 2.2, .8, 0, 0, .55), GLOW('gem', c, .1, 1, .8, .6, 1.7, .6, .5, 0, 0)
];
const vent = () => [P('peak', 0x3a2326, 0, 1.6, 0, 4.4, 3.2, 4.4), GLOW('disc', 0xffb01f, 0, 3.22, 0, .95, .08, .95), GLOW('box', 0xff6a13, .72, 1.6, .72, .2, 3, .2, -.35, 0, .35), P('rock', 0x241416, 2, .4, .6, 1.3)];
const boulder = c => [P('rock', c, 0, .6, 0, 2.2, 1.8, 1.9, .4, .3, 0), P('rock', c, 1.3, .3, .5, 1.1), P('rock', c, -1, .25, -.6, .8)];
const crater = () => [P('rim', 0xb9bdcb, 0, .1, 0, 4.6, 4.6, 2.6, Math.PI / 2), P('disc', 0x5d6172, 0, .06, 0, 3.9, .12, 3.9), P('rock', 0xa8acbb, 1.9, .5, 1.2, .9)];
const flag = () => [P('cyl', 0xd9dde8, 0, 2.4, 0, .14, 4.8, .14), P('box', 0xff5a3c, .95, 4.2, 0, 1.8, 1.1, .08), GLOW('ball', 0xffe45c, 0, 4.9, 0, .34), P('rim', 0xb9bdcb, 0, .08, 0, 2.2, 2.2, 1.4, Math.PI / 2)];
const moonlet = (c, y) => [P('rock', c, 0, y, 0, 2.3, 1.9, 2.1, .5, .2, .3), P('rock', c, 1.6, y + 1, .4, .8), P('rock', c, -1.4, y - .9, -.3, .6)];
function pine() {
  const out = [P('cyl', 0x7a4a24, 0, .5, 0, .6, 1, .6)];
  for (let i = 0; i < 3; i++) { const w = 3.2 - i * .75, y = 2 + i * 1.35; out.push(P('cone', 0x1f8a5a, 0, y, 0, w, 2.1, w), P('cone', 0xffffff, 0, y + .62, 0, w * .48, .9, w * .48)); }
  return out;
}
const snowman = () => [
  P('ball', 0xe6efff, 0, 1.1, 0, 2.4), P('ball', 0xffffff, 0, 2.8, 0, 1.7), P('ball', 0xffffff, 0, 4.1, 0, 1.2),
  P('cone', 0xff8a1f, 0, 4.1, .8, .25, .8, .25, Math.PI / 2), P('ball', 0x222831, -.23, 4.35, .53, .18), P('ball', 0x222831, .23, 4.35, .53, .18),
  P('cyl', 0x222831, 0, 4.65, 0, 1.2, .14, 1.2), P('cyl', 0x222831, 0, 5.05, 0, .8, .8, .8), P('cyl', 0xf23554, 0, 3.5, 0, 1.25, .28, 1.25)
];
const jungleTree = () => [
  P('cyl', 0x6e4322, 0, 2.2, 0, .8, 4.4, .8), P('ball', 0x1f9a3e, 0, 5, 0, 3.6, 2.4, 3.6), P('ball', 0x45bf45, .9, 5.7, .4, 2.2, 1.7, 2.2), P('ball', 0x168a3c, -1.2, 4.4, -.3, 2, 1.5, 2),
  P('cyl', 0x3f9e2f, 1.4, 3.4, 0, .12, 2.6, .12), GLOW('ball', 0xff5fa8, 1.3, 6.4, .7, .5), GLOW('ball', 0xffd83b, -1.6, 5.1, .9, .42)
];
const fern = () => { const out = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; out.push(P('cone', i % 2 ? 0x57c94b : 0x2f9e3a, Math.cos(a) * .9, .9, -Math.sin(a) * .9, .7, 2.6, .18, 0, a, -.95)); } return out; };
const pyramid = (c, d) => [P('pyramid', c, 0, 4.5, 0, 13, 9, 13, 0, Math.PI / 4), P('pyramid', d, 0, 8.03, 0, 2.95, 2.04, 2.95, 0, Math.PI / 4)];
const volcano = () => [
  P('peak', 0x3b2024, 0, 5, 0, 17, 10, 17), GLOW('disc', 0xffa51f, 0, 10.05, 0, 3.8, .25, 3.8),
  GLOW('box', 0xff6a13, -.6, 6.6, 3.9, .7, 7.6, .4, -.63, 0, .06), GLOW('box', 0xff8a1f, 1.1, 7.6, 3, .45, 5.2, .4, -.63, 0, -.2), GLOW('box', 0xffb01f, -2.4, 4.4, 4.9, .4, 4.4, .4, -.63, 0, -.35)
];
const alp = () => [P('cone', 0x7d9cc9, 0, 4.5, 0, 16, 9, 12), P('cone', 0xffffff, 0, 7.2, 0, 6.6, 3.7, 4.95)];
const hill = c => [P('mound', c, 0, 0, 0, 22, 12, 10)];
const temple = () => { const out = []; for (let i = 0; i < 4; i++) out.push(P('box', i % 2 ? 0x9aa078 : 0x848a64, 0, 1 + i * 2, 0, 11 - i * 2.4, 2, 7 - i * 1.4)); out.push(P('box', 0x3b3f2c, 0, 1.2, 3.55, 1.6, 2.4, .2), P('box', 0xb4ba8e, 0, 8.6, 0, 2.6, 1.2, 2), GLOW('ball', 0xffd83b, 0, 9.8, 0, 1.2)); return out; };
const cavern = () => [P('cone', 0x3b2b60, 0, 6, 0, 9, 12, 6), P('cone', 0x4a3774, 4.5, 3.5, 1, 5, 7, 4), GLOW('gem', 0x37e0d0, -3.2, 2.2, 3, 1.8, 5, 1.8, 0, 0, .3), GLOW('gem', 0xd65cff, 2.8, 1.8, 3.4, 1.4, 4, 1.4, 0, 0, -.35)];
const stalactites = () => { const out = []; for (let i = 0; i < 5; i++) out.push(P('cone', i % 2 ? 0x56428a : 0x40306a, (i - 2) * 2.1, -((i * 3) % 5) * .6, (i % 2) - .5, 2.4, 5 + (i * 2) % 4, 2.4, Math.PI)); return out; };
const sunDisc = c => [GLOW('ball', c, 0, 0, 0, 1)];

/* ---------- painted ground (tiles in both directions) ---------- */
function paint(base, draw) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), rnd = random(91);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256); x.lineCap = 'round';
  draw(x, rnd, f => { for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { x.save(); x.translate(dx, dy); f(); x.restore(); } });
  return c;
}
const dot = (x, a, b, rx, ry, color, rot = 0) => { x.fillStyle = color; x.beginPath(); x.ellipse(a, b, rx, ry, rot, 0, TAU); x.fill(); };
const arc = (x, a, b, r, from, to, color, w) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.arc(a, b, r, from, to); x.stroke(); };
function speckle(colors, n, lo, hi, squash = 1) {
  return (x, rnd, wrap) => { for (let i = 0; i < n; i++) { const a = rnd() * 256, b = rnd() * 256, r = lo + rnd() * (hi - lo), c = colors[i % colors.length]; wrap(() => dot(x, a, b, r, r * squash, c, rnd() * .6)); } };
}
const GROUND = {
  ocean: () => paint('#e4e8f0', x => { x.strokeStyle = '#fff'; x.lineWidth = 3; for (let i = 0; i < 44; i++) { const a = (i * 97) % 226 + 10, b = (i * 61) % 236 + 10, r = 6 + i % 9; x.beginPath(); x.arc(a, b, r, i, i + 2.2); x.stroke(); } }),
  island: () => paint('#14b7c2', (x, rnd, wrap) => { speckle(['#35cfcc', '#0fa9bd'], 24, 10, 26, .6)(x, rnd, wrap); for (let i = 0; i < 40; i++) arc(x, 14 + rnd() * 228, 14 + rnd() * 228, 6 + rnd() * 7, .6, 2.5, '#c9fff4', 3); }),
  desert: () => paint('#e8ad55', (x, rnd, wrap) => { speckle(['#f0bd68', '#dc9c45'], 26, 14, 30, .5)(x, rnd, wrap); for (let i = 0; i < 46; i++) { const a = 30 + rnd() * 196, b = 30 + rnd() * 196; arc(x, a, b + 14, 20, 3.95, 5.45, i % 2 ? '#ffd58c' : '#c9873a', 3); } }),
  cave: () => paint('#271d3d', (x, rnd, wrap) => { speckle(['#33264f', '#1d1530', '#3a2b58'], 70, 7, 24, .8)(x, rnd, wrap); speckle(['#37e0d0', '#d65cff'], 16, 1.5, 3)(x, rnd, wrap); }),
  volcano: () => paint('#ff6a13', (x, rnd, wrap) => {
    speckle(['#ffb01f', '#ff8c14'], 34, 8, 22)(x, rnd, wrap);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = j * 64 + (i % 2) * 32 + rnd() * 14, b = i * 64 + 20 + rnd() * 14, pts = []; for (let k = 0; k < 7; k++) { const t = k / 7 * TAU, r = 25 + rnd() * 11; pts.push([a + Math.cos(t) * r, b + Math.sin(t) * r]); } wrap(() => { x.fillStyle = (i + j) % 3 ? '#35191a' : '#442022'; x.strokeStyle = '#8a2a12'; x.lineWidth = 4; x.beginPath(); pts.forEach((p, k) => k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); x.stroke(); }); }
  }),
  moon: () => paint('#868a9b', (x, rnd, wrap) => {
    speckle(['#9296a7', '#7b7f90'], 60, 6, 18)(x, rnd, wrap);
    for (let i = 0; i < 16; i++) { const a = rnd() * 256, b = rnd() * 256, r = i < 3 ? 26 : 6 + rnd() * 10; wrap(() => { dot(x, a, b, r, r, '#666a7c'); arc(x, a, b, r, .2, 3, '#c3c7d6', r * .22); arc(x, a, b, r, 3.4, 6, '#50546a', r * .18); }); }
  }),
  jupiter: () => paint('#c98a58', (x, rnd, wrap) => {
    const bands = ['#e9c9a0', '#b5683c', '#d79a66', '#f0d9b6', '#a4573a', '#dba877', '#c27a4a', '#e9c9a0'];
    bands.forEach((c, i) => {
      const y = i * 32, wave = t => Math.sin(t / 256 * TAU * (1 + i % 3) + i) * 5;
      for (const dy of [-256, 0, 256]) { x.fillStyle = c; x.beginPath(); for (let t = 0; t <= 256; t += 8) x.lineTo(t, y + dy + wave(t)); for (let t = 256; t >= 0; t -= 8) x.lineTo(t, y + dy + 33 + wave(t)); x.fill(); }
    });
    for (let i = 0; i < 40; i++) { const a = rnd() * 256, b = rnd() * 256; wrap(() => dot(x, a, b, 10 + rnd() * 16, 1.6, i % 2 ? '#f6e4c6' : '#9a5236')); }
    // The Great Red Spot, placed to the right of the track.
    wrap(() => { dot(x, 62, 128, 50, 33, '#f3dcb9'); dot(x, 62, 128, 42, 27, '#c63a24'); dot(x, 62, 128, 29, 17, '#e0573a'); dot(x, 62, 128, 14, 8, '#a92c1c'); arc(x, 62, 128, 35, .3, 2.4, '#f08a66', 3); });
  }),
  snow: () => paint('#f2f7ff', (x, rnd, wrap) => { speckle(['#dfeaff', '#ffffff', '#d3e2fb'], 50, 8, 26, .55)(x, rnd, wrap); speckle(['#9fc4ef'], 40, 1.5, 2.5)(x, rnd, wrap); }),
  jungle: () => paint('#17693a', (x, rnd, wrap) => { speckle(['#1f8045', '#125a33', '#2a9246'], 90, 10, 22, .45)(x, rnd, wrap); speckle(['#ffd83b', '#ff5fa8'], 14, 2, 3)(x, rnd, wrap); })
};
function earthSkin() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), rnd = random(5);
  x.fillStyle = '#1f7fe8'; x.fillRect(0, 0, 256, 128);
  for (const [a, b] of [[40, 45], [70, 85], [130, 40], [150, 78], [215, 60]]) for (let i = 0; i < 6; i++) dot(x, a + rnd() * 30 - 15, b + rnd() * 30 - 15, 7 + rnd() * 12, 6 + rnd() * 9, i % 3 ? '#3fbf55' : '#2f9e48');
  for (let i = 0; i < 26; i++) dot(x, rnd() * 256, rnd() * 128, 9 + rnd() * 16, 2 + rnd() * 3, 'rgba(255,255,255,.8)');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 9); x.fillRect(0, 119, 256, 9);
  return c;
}

/* ---------- the worlds, in level order ---------- */
// sky: [top, horizon]; y: ground height; far: how far ahead the ground ends (the sky shows beyond it); tile: ground tiles across;
// props: [maker, count per PERIOD, smallest x, largest x]; land: [maker, x, distance, scale] on the horizon.
const BEHIND = 9; // landmarks sit this far in front of the ground's end
const LIST = [
  { id: 'ocean', name: 'OCEAN', sky: ['#2f8df0', '#a9e2ff'], stop: .07, fog: '#a9e2ff', y: -9, far: 190, tile: 16, drift: .015, tint: 0x2492f2,
    a: 0xffffff, b: 0xe3e6ee, rail: 0xffffff, hemi: [0xffffff, 0xb9c4e8, 2.3], sun: [0xffffff, 1.9], props: [], land: [] },
  { id: 'island', name: 'PALM ISLAND', sky: ['#1b8fe0', '#c6f4ff'], fog: '#b4eef2', y: -6, far: 58, tile: 14, drift: .012,
    a: 0xfff7e2, b: 0xf6e2b2, rail: 0x9a6a35, hemi: [0xffffff, 0xbfe6d8, 2.2], sun: [0xfff2d0, 2],
    props: [[palm, 7, 7, 13], [() => [P('mound', 0xf6d98e, 0, 0, 0, 5, 1.4, 4), P('ball', 0x2fae46, .3, .9, 0, 1.5)], 3, 9, 20]],
    land: [[palm, -11, 0, 1.7], [palm, 13, 3, 1.5], [() => hill(0x2f9e62), -24, -6, 1], [() => hill(0x3cb368), 30, -6, .9], [() => sunDisc(0xfff3a0), 6, -14, 5, 6]] },
  { id: 'desert', name: 'DESERT', sky: ['#3f93e0', '#ffe0a8'], fog: '#f4cc8a', y: -5, far: 58, tile: 14,
    a: 0xffffff, b: 0xefe6da, rail: 0xb0522a, hemi: [0xfff6e6, 0xd9a86a, 2.1], sun: [0xffe2b0, 2],
    props: [[cactus, 5, 6.5, 12], [() => dune(0xf2bd66), 4, 11, 22], [() => boulder(0xb9713d), 2, 6.5, 13]],
    land: [[() => pyramid(0xe0a04a, 0xffd36a), -13, 0, 1], [() => pyramid(0xcf8c3e, 0xffd36a), 14.5, 2, .8], [() => pyramid(0xc98538, 0xf2bd66), -26, -5, 1.2], [() => sunDisc(0xfff1a0), 7, -14, 5, 7]] },
  { id: 'cave', name: 'CRYSTAL CAVE', sky: ['#0b0719', '#22163f'], fog: '#22163f', y: -6, far: 62, tile: 12, near: 34,
    a: 0xece6f8, b: 0xcdc2e6, rail: 0x37e0d0, hemi: [0xf1eaff, 0x6a4ea8, 2.1], sun: [0xfff0e0, 1.7],
    props: [[stalagmite, 7, 6.8, 13], [crystal(0x46f2dd, 0x1fb8d6), 3, 6.5, 11], [crystal(0xe46bff, 0x9a4df5), 3, 6.5, 11]],
    land: [[cavern, -13, 0, 1], [cavern, 14, 2, .9], [cavern, -28, -4, 1.2], [cavern, 30, -4, 1.2], [stalactites, -10, -2, 1, 9.5], [stalactites, 10, -2, 1, 10], [stalactites, -24, -3, 1.3, 11], [stalactites, 24, -3, 1.3, 11]] },
  { id: 'volcano', name: 'VOLCANO', sky: ['#240a12', '#b23c1c'], fog: '#8c2c17', y: -6, far: 58, tile: 11, drift: .006,
    a: 0xf4eeea, b: 0xdcd0ca, rail: 0x2e1c1a, hemi: [0xffefe6, 0xc85a30, 2.1], sun: [0xffd0a0, 1.8],
    props: [[vent, 4, 7, 13], [() => boulder(0x2c181a), 6, 6.5, 16]],
    land: [[volcano, -13, 0, .85], [volcano, 20, -3, .7], [volcano, -34, -4, 1]], smoke: [-13, 0, 8.6] },
  { id: 'moon', name: 'THE MOON', sky: ['#010208', '#0a0f2c'], fog: '#777b8c', y: -8, far: 48, tile: 11, near: 52,
    a: 0xf6f8ff, b: 0xd6dcf2, rail: 0x22b8ff, hemi: [0xf0f4ff, 0x565a78, 2], sun: [0xffffff, 2.2],
    props: [[crater, 5, 6.5, 15], [() => boulder(0x8d91a2), 3, 6.5, 13], [flag, 1, 6, 8]],
    land: [[() => hill(0x6f7386), -20, -3, .55], [() => hill(0x7d8194), 24, -3, .5]], stars: 260, earth: [-10, -3.2, 0, 7] },
  { id: 'jupiter', name: 'JUPITER', sky: ['#03020f', '#1d1245'], fog: '#5a3550', y: -9, far: 54, tile: 4, near: 50, drift: .004,
    a: 0xeef2ff, b: 0xc4cff6, rail: 0x4a38c8, hemi: [0xfff4ea, 0x8a5a90, 2.2], sun: [0xffe8cc, 1.8],
    props: [[() => moonlet(0x9a86b8, 4), 2, 7, 14], [() => moonlet(0x8b6f66, 2), 2, 9, 18]],
    land: [[() => [GLOW('ball', 0xe8d27a, 0, 0, 0, 5), GLOW('ball', 0xc7ae55, -1, .8, 2, 1.4), GLOW('ball', 0xc7ae55, 1.2, -1, 2, .9)], -11, -3, 1, 7], [() => sunDisc(0x9fd4ff), 14, -6, 3, 9]], stars: 320 },
  { id: 'snow', name: 'SNOW LAND', sky: ['#4f97dd', '#dcefff'], fog: '#e2f0ff', y: -5, far: 58, tile: 14,
    a: 0xc2e4ff, b: 0xa2d0fa, rail: 0x2463bd, hemi: [0xffffff, 0xa9c4ee, 2], sun: [0xfff4e6, 1.7],
    props: [[pine, 8, 6.5, 15], [snowman, 1, 6.5, 8], [() => dune(0xffffff), 3, 11, 22]],
    land: [[alp, -13, 0, 1], [alp, 15, -2, .9], [alp, -30, -5, 1.3], [alp, 31, -5, 1.2]], snow: 420 },
  { id: 'jungle', name: 'JUNGLE', sky: ['#2f9f8a', '#d2f5b8'], fog: '#a8d99a', y: -6, far: 58, tile: 14,
    a: 0xfcf3de, b: 0xecdcb6, rail: 0x7a4a24, hemi: [0xf6ffe8, 0x5a9a50, 2.2], sun: [0xfff0c0, 1.9],
    props: [[jungleTree, 8, 6.8, 15], [fern, 9, 5.8, 12]],
    land: [[temple, -12, 0, 1], [jungleTree, 12, 2, 1.8], [() => hill(0x1f7a44), 24, -5, 1], [() => hill(0x25884c), -28, -6, 1]] }
];
const pick = level => LIST[(level - 1) % LIST.length];

/* ---------- putting a world on screen ---------- */
function create(scene, renderer, hemi, sun, calm) {
  renderer.localClippingEnabled = true;
  const cut = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); // hides props beyond the end of the ground
  const lit = o => new THREE.MeshLambertMaterial(Object.assign({ flatShading: true }, o));
  const near = [lit({ clippingPlanes: [cut] }), new THREE.MeshBasicMaterial({ clippingPlanes: [cut] })], back = [lit(), new THREE.MeshBasicMaterial()];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial()); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const props = new THREE.Group(), horizon = new THREE.Group(); scene.add(props, horizon);
  const own = [], dummy = new THREE.Object3D(), outer = new THREE.Matrix4(), tint = new THREE.Color();
  const keep = o => { own.push(o); return o; };
  let now = null, sky = null, earth = null, smoke = null, flakes = null;

  // places: [parts, x, y, z, turn, scale]. One instanced mesh per shape.
  function build(group, places, materials) {
    const sets = new Map();
    for (const [parts, x, y, z, turn, s] of places) {
      dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); outer.copy(dummy.matrix);
      for (const p of parts) {
        const key = p.shape + (p.glow ? '*' : '');
        if (!sets.has(key)) sets.set(key, { p, list: [] });
        dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.rx, p.ry, p.rz); dummy.scale.set(p.sx, p.sy, p.sz); dummy.updateMatrix();
        sets.get(key).list.push([new THREE.Matrix4().multiplyMatrices(outer, dummy.matrix), p.color]);
      }
    }
    for (const { p, list } of sets.values()) {
      const m = keep(new THREE.InstancedMesh(G[p.shape], materials[p.glow ? 1 : 0], list.length));
      list.forEach(([matrix, color], i) => { m.setMatrixAt(i, matrix); m.setColorAt(i, tint.set(color)); });
      m.frustumCulled = false; group.add(m);
    }
  }
  function points(n, make, size, color, parent) {
    const at = new Float32Array(n * 3), rnd = random(77); for (let i = 0; i < n; i++) at.set(make(rnd), i * 3);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const p = new THREE.Points(g, keep(new THREE.PointsMaterial({ color, size, sizeAttenuation: false, fog: false }))); p.frustumCulled = false; parent.add(p); return p;
  }
  function texture(canvas) { const t = keep(new THREE.CanvasTexture(canvas)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

  function set(w) {
    scene.fog.color.set(w.fog); scene.fog.near = w.near || 45; scene.fog.far = (w.near || 45) + 50;
    hemi.color.set(w.hemi[0]); hemi.groundColor.set(w.hemi[1]); hemi.intensity = w.hemi[2]; sun.color.set(w.sun[0]); sun.intensity = w.sun[1];
    if (now === w) return;
    now = w;
    props.clear(); horizon.clear(); own.splice(0).forEach(o => o.dispose()); earth = smoke = flakes = null;

    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, w.sky[0]); g.addColorStop(w.stop || .34, w.sky[1]); g.addColorStop(1, w.sky[1]); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    sky = texture(c); scene.background = sky;
    const map = texture(GROUND[w.id]()); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(w.tile, w.tile);
    ground.material.map = map; ground.material.color.set(w.tint || 0xffffff); ground.material.needsUpdate = true; ground.position.y = w.y;

    const rnd = random(LIST.indexOf(w) * 311 + 7), places = [];
    for (const [maker, count, lo, hi] of w.props) {
      const parts = maker();
      for (const side of [-1, 1]) for (let i = 0; i < count; i++) {
        // Spread along the period, with the biggest props kept well off the track.
        const s = .75 + rnd() * .35, px = side * Math.max(lo + rnd() * (hi - lo), MIN_X + reach(parts) * s), d = (i + rnd() * .8) * PERIOD / count, turn = rnd() * TAU;
        for (let k = -1; k < 3; k++) places.push([parts, px, w.y, -(d + k * PERIOD), turn, s]);
      }
    }
    build(props, places, near);
    build(horizon, w.land.map(([maker, lx, ld, s, up = 0]) => [maker(), lx, w.y + up, -ld, 0, s]), back);
    if (w.stars) points(w.stars, r => [(r() - .5) * 170, -34 + r() * 70, -26 - r() * 8], 1.6 * renderer.getPixelRatio(), 0xffffff, horizon);
    if (w.earth) {
      const [ex, ey, ed, r] = w.earth;
      earth = new THREE.Mesh(keep(new THREE.SphereGeometry(r / 2, 24, 16)), keep(new THREE.MeshBasicMaterial({ map: texture(earthSkin()), fog: false })));
      earth.position.set(ex, ey, -ed); horizon.add(earth);
    }
    if (w.smoke) {
      const [sx, sd, sy] = w.smoke, m = keep(new THREE.MeshBasicMaterial({ color: 0x6b4a4c, transparent: true, opacity: .75 }));
      smoke = new THREE.Group(); smoke.position.set(sx, w.y + sy, -sd); horizon.add(smoke);
      for (let i = 0; i < 4; i++) smoke.add(new THREE.Mesh(G.ball, m));
    }
    if (w.snow) flakes = points(w.snow, r => [(r() - .5) * 34, r() * 16, -r() * 48], 2.4 * renderer.getPixelRatio(), 0xffffff, props);
  }
  // How far a prop sticks out sideways, so none reaches over the track.
  const reach = parts => Math.max(...parts.map(p => Math.hypot(p.x, p.z) + Math.max(p.sx, p.sy * Math.abs(Math.sin(p.rz)), p.sz) / 2));

  // at: how far along the track the camera's subject is; t: seconds.
  function update(at, t) {
    if (calm) t = 0;
    ground.position.z = -at - now.far + SIZE / 2;
    ground.material.map.offset.y = -ground.position.z / (SIZE / now.tile) + t * (now.drift || 0);
    cut.constant = at + now.far;
    props.position.z = -Math.floor(at / PERIOD) * PERIOD;
    horizon.position.z = -at - (now.far - BEHIND);
    if (earth) earth.rotation.y = 2.4 + t * .05;
    if (smoke) smoke.children.forEach((s, i) => { const k = (t * .12 + i / 4) % 1; s.position.set(Math.sin(i * 2 + k * 3) * .8 + k * 2.5, k * 6, 0); s.scale.setScalar((1.2 + k * 3) * Math.min(1, (1 - k) * 3)); });
    if (flakes) { flakes.position.z = -at - props.position.z + 6; flakes.position.y = -((t * 1.4) % 4) - 1; }
  }
  return { set, update };
}
return { LIST, pick, create };
})();
