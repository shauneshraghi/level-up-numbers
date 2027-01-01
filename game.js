(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- saved progress (keys shared with the first version of the game) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem('lun-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('lun-' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
};
// Saved progress outlives updates: never rename a key or change what it means; add a new key instead.
const oldUpgrades = store.get('upgrades', {}) || {};
const num = (v, d) => typeof v === 'number' && v >= 0 && isFinite(v) ? v : d;
const save = {
  level: Math.max(1, Math.floor(num(store.get('best', 1), 1))), coins: num(store.get('coins', 0), 0),
  start: num(oldUpgrades.start, 0), income: num(oldUpgrades.bonus, 0),
  costume: store.get('costume', 'classic'), accessory: store.get('accessory', 'none'), sound: store.get('sound', true),
  mode: store.get('mode', 'run') === 'slide' ? 'slide' : 'run', slides: Math.floor(num(store.get('slides', 0), 0)) // slides: split levels finished
};
// Ask the browser not to clear the save when it runs short of space.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
function persist() {
  store.set('best', save.level); store.set('coins', save.coins);
  store.set('upgrades', { start: save.start, bonus: save.income });
  store.set('costume', save.costume); store.set('accessory', save.accessory); store.set('sound', save.sound);
  store.set('mode', save.mode); store.set('slides', save.slides);
}
const startNumber = () => 2 + save.start * 2;
const startCost = () => Math.round(30 * Math.pow(1.35, save.start));
const incomeCost = () => Math.round(40 * Math.pow(1.45, save.income));
const incomeRate = () => 1 + save.income * .2;

const MAX = 9e11;
function fmt(n) {
  if (n < 1e5) return String(Math.floor(n));
  for (const [v, s] of [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (n >= v) {
    const x = n / v; return (x >= 100 ? Math.floor(x) : Math.floor(x * 10) / 10) + s;
  }
}

/* ---------- sound ---------- */
let audio = null;
function tone(f, d = .12, type = 'sine', vol = .09, delay = 0, slide = 1) {
  if (!save.sound) return;
  try {
    audio = audio || Music.context();
    if (audio.state !== 'running') audio.resume();
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* no audio available */ }
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
const sfx = {
  good() { tone(SCALE[Math.min(combo, 8)], .16, 'triangle', .13); },
  big() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, 'triangle', .12, i * .06)); },
  bad() { tone(260, .25, 'sawtooth', .06, 0, .5); },
  op() { tone(700, .1, 'square', .04, 0, 1.6); },
  smash() { tone(150, .2, 'square', .08, 0, .4); tone(SCALE[Math.min(run ? run.smashed : 0, 8)], .2, 'triangle', .12); },
  lose() { [440, 370, 311, 233].forEach((f, i) => tone(f, .28, 'triangle', .13, i * .16)); },
  win() { [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(f, .3, 'triangle', .13, i * .12)); },
  toot() { tone(130, .16, 'sawtooth', .1, 0, .7); tone(95, .16, 'sawtooth', .1, .14, 1.3); tone(110, .34, 'sawtooth', .1, .28, .45); },
  fall() { tone(900, .8, 'sine', .12, 0, .15); }
};
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* unsupported */ } };

/* ---------- three.js setup ---------- */
const canvas = $('game');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('swipe').textContent = 'This browser cannot show 3D graphics.'; return; }
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let pixelRatio = Math.min(devicePixelRatio || 1, 2);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xffffff, 45, 95);
const camera = new THREE.PerspectiveCamera(58, 1, .1, 220);
const hemi = new THREE.HemisphereLight(0xffffff, 0xb9c4e8, 2.3);
const sun = new THREE.DirectionalLight(0xffffff, 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002;
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 34, bottom: -12, near: 1, far: 70 });
scene.add(hemi, sun, sun.target);

function resize() {
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 62 : 50; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- shared geometry, materials and number labels ---------- */
function roundedBox(w, h, d, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, 7, 7, 7), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  const v = [0, 0, 0], a = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const src = [p.getX(i), p.getY(i), p.getZ(i)], inner = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const step = Math.round((src[k] + .5) * 7), e = half[k];
      v[k] = step <= 3 ? -e + r * step / 3 : e - r * (7 - step) / 3;
      inner[k] = clamp(v[k], -e + r, e - r);
    }
    a.set(v[0] - inner[0], v[1] - inner[1], v[2] - inner[2]).normalize();
    p.setXYZ(i, inner[0] + a.x * r, inner[1] + a.y * r, inner[2] + a.z * r); n.setXYZ(i, a.x, a.y, a.z);
  }
  return g;
}
const G = {
  body: roundedBox(1.5, 1.45, 1.3, .24), cube: roundedBox(1.15, 1.15, 1.15, .17), slab: roundedBox(1, 1, 1, .06),
  box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1), ball: new THREE.SphereGeometry(.5, 16, 12),
  arm: new THREE.CapsuleGeometry(.19, .52, 5, 12), leg: new THREE.CapsuleGeometry(.2, .28, 5, 12),
  cone: new THREE.ConeGeometry(.5, 1, 14), cyl: new THREE.CylinderGeometry(.5, .5, 1, 24), torus: new THREE.TorusGeometry(.5, .09, 10, 28)
};
const mats = new Map();
function mat(color, o) {
  const key = color + JSON.stringify(o || 0);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .38, metalness: 0 }, o)));
  return mats.get(key);
}
function mesh(geo, m, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) {
  const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; return o;
}
const FONT = '900 {}px ui-rounded,"SF Pro Rounded","Arial Rounded MT Bold",Nunito,"Arial Black",system-ui,sans-serif';
function paintLabel(c, text, fill = '#fff', edge = '#3b3f57') {
  const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
  let size = c.height * .8; x.font = FONT.replace('{}', size);
  const w = x.measureText(text).width; if (w > c.width * .88) { size *= c.width * .88 / w; x.font = FONT.replace('{}', size); }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  const cy = c.height * .54;
  x.strokeStyle = edge; x.lineWidth = size * .16; x.strokeText(text, c.width / 2, cy + size * .04);
  x.fillStyle = fill; x.fillText(text, c.width / 2, cy);
}
function makeLabelTexture(text, fill, edge) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; paintLabel(c, text, fill, edge);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const labels = new Map();
function labelMat(text) {
  if (!labels.has(text)) labels.set(text, new THREE.MeshBasicMaterial({ map: makeLabelTexture(text), transparent: true, depthWrite: false }));
  return labels.get(text);
}
function numberCube(color, text) { const g = new THREE.Group(); g.add(mesh(G.cube, color, 0, .72, 0), label(text, 1.15, 0, .74, .6)); return g; }
function label(text, w, x, y, z) { const m = mesh(G.plane, labelMat(text), x, y, z, w, w / 2, 1); m.castShadow = false; m.renderOrder = 2; return m; }

/* ---------- characters ---------- */
const COSTUMES = [
  { id: 'classic', name: 'Classic', color: 0x8b4df0 }, { id: 'devil', name: 'Devil', color: 0xe23a3a, at: 2 },
  { id: 'king', name: 'King', color: 0xa93cf0, at: 6 }, { id: 'robot', name: 'Robot', color: 0x2f86ee, at: 10 },
  { id: 'angel', name: 'Angel', color: 0xff8fc4, at: 14 }, { id: 'leopard', name: 'Leopard', color: 0xffb03a, at: 18 },
  { id: 'hula', name: 'Hula', color: 0x7a46ef, at: 22 }, { id: 'gold', name: 'Golden', color: 0xffc21f, at: 26 }
];
const ACCESSORIES = [
  { id: 'none', name: 'None' }, { id: 'sneakers', name: 'Sneakers', at: 4 },
  { id: 'skates', name: 'Wing Skates', at: 8 }, { id: 'board', name: 'Jet Board', at: 12 }
];
const unlocked = i => !i.at || save.level > i.at;
const styleBonus = () => (save.costume === 'classic' ? 0 : .1) + (save.accessory === 'none' ? 0 : .1);

function wingShape(pts) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.quadraticCurveTo(pts[i][0], pts[i][1], pts[i][2], pts[i][3]);
  return new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 });
}
const FEATHER = wingShape([[0, 0], [.5, .9, 1.7, 1.1], [1.7, .7, 1.4, .55], [1.5, .3, 1.15, .2], [1.2, -.1, .8, -.1], [.4, -.3, 0, 0]]);
const BAT = wingShape([[0, 0], [.5, .8, 1.5, 1], [1.2, .5, 1.3, .1], [1, .3, .8, -.15], [.5, .15, 0, 0]]);
let leopardMat = null;
function leopardSkin() {
  if (leopardMat) return leopardMat;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ffb545'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 16; i++) {
    const a = (i % 4) * 32 + (Math.floor(i / 4) % 2 ? 24 : 9), b = Math.floor(i / 4) * 32 + 14;
    x.fillStyle = '#7a4212'; x.beginPath(); x.ellipse(a, b, 9, 7, i, 0, TAU); x.fill();
    x.fillStyle = '#e08a23'; x.beginPath(); x.ellipse(a, b, 4, 3, i, 0, TAU); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return leopardMat = new THREE.MeshStandardMaterial({ map: t, roughness: .5 });
}

// Characters face -z, so the camera behind them sees the number on their back.
function makeCharacter(color, costume = 'classic', accessory = 'none') {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = 1.42;
  const skin = costume === 'leopard' ? leopardSkin() : costume === 'gold' ? mat(color, { metalness: .55, roughness: .22, emissive: 0x8a5200 }) : mat(color);
  body.add(mesh(G.body, skin));
  const limb = (geo, x, y, len) => { const p = new THREE.Group(); p.position.set(x, y, 0); const m = mesh(geo, skin, 0, -len, 0); p.add(m); body.add(p); return p; };
  const armL = limb(G.arm, -.72, .2, .4), armR = limb(G.arm, .72, .2, .4), legL = limb(G.leg, -.36, -.62, .3), legR = limb(G.leg, .36, -.62, .3);
  const wings = [];
  const addWings = (geo, color, y) => { for (const s of [-1, 1]) { const w = new THREE.Group(); const m = mesh(geo, mat(color, { side: THREE.DoubleSide }), 0, 0, 0); m.scale.set(s * .8, .8, .8); w.add(m); w.position.set(s * .7, y, .6); w.userData.s = s; body.add(w); wings.push(w); } };
  if (costume === 'devil') {
    for (const s of [-1, 1]) { const h = mesh(G.cone, 0x7d1420, s * .5, .92, 0, .32, .6, .32); h.rotation.z = -s * .25; body.add(h); }
    addWings(BAT, 0x8f1b2a, -.15);
    const tail = mesh(G.torus, 0x8f1b2a, .2, -.6, .85, .7); tail.rotation.y = 1.2; body.add(tail);
  } else if (costume === 'king') {
    const gold = mat(0xffc928, { metalness: .4, roughness: .25, emissive: 0x6b4300 });
    body.add(mesh(G.cyl, gold, 0, .84, 0, 1, .26, 1));
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; body.add(mesh(G.cone, gold, Math.cos(a) * .42, 1.08, Math.sin(a) * .42, .24, .42, .24), mesh(G.ball, 0xff3f6c, Math.cos(a) * .42, 1.31, Math.sin(a) * .42, .13)); }
    const cape = mesh(G.slab, 0xe3263f, 0, -.55, .82, 1.35, .6, .1); cape.rotation.x = -.35; body.add(cape); body.userData.cape = cape;
    body.add(mesh(G.slab, 0xffffff, 0, -.3, .69, 1.55, .14, .16));
  } else if (costume === 'robot') {
    const steel = mat(0xcfdcec, { metalness: .5, roughness: .3 });
    for (const s of [-1, 1]) body.add(mesh(G.cyl, steel, s * .5, .95, 0, .08, .5, .08), mesh(G.ball, 0xffd02e, s * .5, 1.24, 0, .22), mesh(G.ball, steel, s * .8, .2, 0, .44));
    body.add(mesh(G.slab, steel, 0, -.42, .66, 1, .3, .1), mesh(G.cyl, 0xffd02e, 0, -.42, .8, .1, .3, .1));
    const key = mesh(G.torus, 0xffd02e, 0, -.42, 1, .42); body.add(key); body.userData.key = key;
    body.add(mesh(G.slab, 0x12305c, 0, .2, -.65, 1.1, .45, .1), mesh(G.ball, 0x6dfcff, -.25, .2, -.7, .2), mesh(G.ball, 0x6dfcff, .25, .2, -.7, .2));
  } else if (costume === 'angel') {
    addWings(FEATHER, 0xffffff, -.35);
    const halo = mesh(G.torus, mat(0xffe34d, { emissive: 0xc99700 }), 0, 1.25, 0, 1.05); halo.rotation.x = Math.PI / 2; body.add(halo);
  } else if (costume === 'leopard') {
    for (const s of [-1, 1]) body.add(mesh(G.ball, skin, s * .52, .82, 0, .46, .46, .26), mesh(G.ball, 0xff9db5, s * .52, .82, -.08, .26, .26, .2));
    const tail = mesh(G.arm, skin, 0, -.35, .95, .6, 1.5, .6); tail.rotation.x = .9; body.add(tail);
  } else if (costume === 'hula') {
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, g = mesh(G.cone, i % 2 ? 0x57c94b : 0x8fe06a, Math.cos(a) * .78, -.72, Math.sin(a) * .7, .3, .6, .14); g.rotation.set(Math.PI, -a + Math.PI / 2, 0); body.add(g); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; body.add(mesh(G.ball, [0xff5fa8, 0xffffff, 0xffd83b][i % 3], Math.cos(a) * .82, .5 + Math.sin(a) * .04, Math.sin(a) * .72, .26)); }
    body.add(mesh(G.ball, 0xff5fa8, .5, .85, 0, .38), mesh(G.ball, 0xffe34d, .5, 1, 0, .18));
  } else if (costume === 'gold') {
    body.add(mesh(G.cone, 0xffffff, 0, .95, 0, .35, .5, .35));
  }
  if (accessory === 'sneakers') for (const l of [legL, legR]) l.add(mesh(G.slab, 0xff4f5e, 0, -.6, -.08, .46, .24, .66), mesh(G.slab, 0xffffff, 0, -.71, -.08, .5, .1, .72));
  if (accessory === 'skates') for (const [i, l] of [legL, legR].entries()) {
    l.add(mesh(G.slab, 0x7a2cc9, 0, -.55, -.04, .42, .34, .58));
    for (const z of [-.24, .18]) { const w = mesh(G.cyl, 0x4be06a, 0, -.74, z, .2, .4, .2); w.rotation.z = Math.PI / 2; l.add(w); }
    const f = mesh(FEATHER, 0xffffff, i ? .2 : -.2, -.45, .1, i ? .35 : -.35, .35, .35); l.add(f);
  }
  let flame = null;
  if (accessory === 'board') {
    const b = new THREE.Group(); b.position.y = .16; root.add(b);
    b.add(mesh(G.slab, 0xff8a1f, 0, 0, 0, 1.3, .16, 2.3), mesh(G.slab, 0xffffff, 0, .06, 0, .4, .08, 2.2));
    flame = mesh(G.cone, new THREE.MeshBasicMaterial({ color: 0x4fe8ff }), 0, 0, 1.6, .5, 1, .5); flame.rotation.x = Math.PI / 2; flame.castShadow = false; b.add(flame);
    body.position.y += .12;
  }
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const lm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  for (const s of [1, -1]) { const p = mesh(G.plane, lm, 0, .16, s * (costume === 'robot' && s < 0 ? .72 : .665), 1.42, .71, 1); p.castShadow = false; p.renderOrder = 3; if (s < 0) p.rotation.y = Math.PI; body.add(p); }
  return {
    root, body, armL, armR, legL, legR, wings, flame, baseY: body.position.y, skin, board: accessory === 'board', phase: Math.random() * 6,
    setText(t) { if (this.text === t) return; this.text = t; paintLabel(c, t); tex.needsUpdate = true; },
    dispose() { tex.dispose(); lm.dispose(); }
  };
}
// SPLIT mode: only the cube, sitting on the track.
function asCube(ch) {
  for (const l of [ch.armL, ch.armR, ch.legL, ch.legR]) l.visible = false;
  ch.cube = true; ch.baseY = .74; return ch;
}
function animate(ch, t, state, speed = 1) {
  if (ch.cube && (state === 'run' || state === 'idle')) state = 'slide';
  const a = t * 13 * speed + ch.phase, b = ch.body;
  b.rotation.set(0, 0, 0); b.position.y = ch.baseY;
  if (state === 'run') {
    const s = Math.sin(a);
    if (ch.board) { ch.legL.rotation.x = .25; ch.legR.rotation.x = -.25; b.position.y += Math.sin(t * 5) * .06; ch.armL.rotation.set(0, 0, -1.25 + Math.sin(t * 6) * .15); ch.armR.rotation.set(0, 0, 1.25 - Math.sin(t * 6) * .15); }
    else {
      ch.legL.rotation.x = s * 1.05; ch.legR.rotation.x = -s * 1.05;
      ch.armL.rotation.set(-s * .7, 0, -1.05 + Math.cos(a) * .2); ch.armR.rotation.set(s * .7, 0, 1.05 + Math.cos(a) * .2);
      b.position.y += Math.abs(Math.cos(a)) * .16; b.rotation.z = s * .07;
    }
    b.rotation.x = -.1;
  } else if (state === 'idle') {
    ch.legL.rotation.x = ch.legR.rotation.x = 0; b.position.y += Math.sin(t * 3) * .04;
    ch.armL.rotation.set(0, 0, -.5 + Math.sin(t * 3) * .12); ch.armR.rotation.set(0, 0, .5 - Math.sin(t * 3) * .12);
  } else if (state === 'dance') {
    const s = Math.sin(t * 9); b.position.y += Math.abs(s) * .5; b.rotation.z = Math.sin(t * 4.5) * .22;
    ch.armL.rotation.set(0, 0, -2.5 + s * .45); ch.armR.rotation.set(0, 0, 2.5 + s * .45);
    ch.legL.rotation.x = s * .5; ch.legR.rotation.x = -s * .5;
  } else if (state === 'panic') {
    ch.armL.rotation.set(0, 0, -2.4 + Math.sin(t * 30) * .5); ch.armR.rotation.set(0, 0, 2.4 + Math.sin(t * 30) * .5);
    ch.legL.rotation.x = Math.sin(t * 25); ch.legR.rotation.x = -Math.sin(t * 25);
  }
  for (const w of ch.wings) w.rotation.y = -w.userData.s * (.35 + Math.sin(t * 9) * .3);
  if (b.userData.cape) b.userData.cape.rotation.x = -.45 + Math.sin(t * 10) * .12;
  if (b.userData.key) b.userData.key.rotation.y = t * 5;
  if (ch.flame) ch.flame.scale.y = .8 + Math.random() * .6;
}

/* ---------- the world around the track (worlds.js) ---------- */
const scenery = Worlds.create(scene, renderer, hemi, sun, calm);

/* ---------- particles, floating words ---------- */
const PMAX = 260, pMesh = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial(), PMAX), parts = [], dummy = new THREE.Object3D(), tint = new THREE.Color();
pMesh.frustumCulled = false; scene.add(pMesh);
for (let i = 0; i < PMAX; i++) pMesh.setColorAt(i, tint.set(0xffffff));
function burst(x, y, z, colors, n = 14, power = 7, size = .22, life = .8) {
  for (let i = 0; i < n; i++) {
    if (parts.length >= PMAX) parts.shift();
    const a = Math.random() * TAU, v = power * (.4 + Math.random() * .7);
    parts.push({ x, y, z, vx: Math.cos(a) * v, vy: power * (.4 + Math.random()), vz: Math.sin(a) * v, r: Math.random() * 6, s: size * (.5 + Math.random()), life, max: life, c: colors[i % colors.length], flat: false });
  }
}
const PARTY = [0xff4f6d, 0xffd02e, 0x43d65c, 0x2f9bf0, 0xb14dff, 0xffffff];
function confetti(x, y, z, n = 70) {
  for (let i = 0; i < n; i++) {
    if (parts.length >= PMAX) parts.shift();
    parts.push({ x: x + (Math.random() - .5) * 9, y: y + 4 + Math.random() * 5, z: z + (Math.random() - .5) * 7, vx: (Math.random() - .5) * 3, vy: Math.random() * 3, vz: (Math.random() - .5) * 3, r: Math.random() * 6, s: .2, life: 2.8, max: 2.8, c: PARTY[i % 6], flat: true });
  }
}
function updateParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vy -= (p.flat ? 4 : 18) * dt; if (p.flat) p.vy = Math.max(p.vy, -2.6);
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 7;
  }
  pMesh.count = parts.length;
  parts.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r, p.r * .7, 0); const s = p.s * Math.min(1, p.life / p.max * 2);
    dummy.scale.set(s, p.flat ? s * .15 : s, s); dummy.updateMatrix(); pMesh.setMatrixAt(i, dummy.matrix); pMesh.setColorAt(i, tint.set(p.c));
  });
  pMesh.instanceMatrix.needsUpdate = true; pMesh.instanceColor.needsUpdate = true;
}
const words = [];
function word(text, x, y, z, fill = '#fff', edge = '#2a9b3e', size = 2.6) {
  const m = new THREE.SpriteMaterial({ map: makeLabelTexture(text, fill, edge), transparent: true, depthTest: false }), s = new THREE.Sprite(m);
  s.position.set(x, y, z); s.renderOrder = 10; scene.add(s); words.push({ s, t: 0, size });
}
function updateWords(dt, dz) {
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]; w.t += dt; const k = w.t / .9;
    if (k >= 1) { scene.remove(w.s); w.s.material.map.dispose(); w.s.material.dispose(); words.splice(i, 1); continue; }
    w.s.position.y += dt * 2.6; w.s.position.z += dz;
    const pop = Math.min(1, w.t * 8) * (1 + .35 * Math.max(0, 1 - w.t * 5)); w.s.scale.set(w.size * pop, w.size * pop / 2, 1); w.s.material.opacity = Math.min(1, (1 - k) * 2.5);
  }
}
function shout(t) { const e = $('shout'); e.textContent = t; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }

/* ---------- level builder ---------- */
const HALF = 3.3, SLICE = 4;
const RED = 0xf23554, ORANGE = 0xff9327, PURPLE = 0x9a4df5, GAP = 1.5, OPC = { '+': 0x35c94a, '×': 0x2489f0, '−': 0xf23554, '÷': 0xa04df0 };
const WALLS = []; for (let e = 1; e < 12; e++) for (const m of [1, 2, 5]) WALLS.push(m * Math.pow(10, e));
const BONUS = [0x53e08a, 0x8bea5a, 0xc9ea52, 0xffdf57, 0xffb84f, 0xff8a55, 0xff6170, 0xf558b8, 0xb978ff];
const WALL_COLORS = [0x49d85d, 0x2fc7c9, 0x2f9bf0, 0x6a6cf5, 0xa04df0, 0xe648c0, 0xf23554, 0xff7a2b, 0xffc21f];
function random(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

let world = null;
function clearWorld() {
  if (!world) return;
  scene.remove(world.group); world.objects.forEach(o => o.ch && o.ch.dispose()); world = null;
  labels.forEach(m => { m.map.dispose(); m.dispose(); }); labels.clear();
}
function buildLevel(level) {
  clearWorld();
  const rnd = random(level * 7919 + 13), pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), side = () => rnd() < .5 ? -1 : 1;
  const sliding = save.mode === 'slide', course = sliding ? Slide.course(save.slides) : null;
  const group = new THREE.Group(), objects = [], holes = [], theme = Worlds.pick(level);
  const put = (type, d, x, node, extra) => { node.position.x += x; node.position.z = -d; group.add(node); const o = Object.assign({ type, d, x, node }, extra); objects.push(o); return o; };
  const cube = (d, x, color, text, extra) => put('cube', d, x, numberCube(color, text), Object.assign({ color }, extra));
  const top = Math.min(5 + level, 25);
  const num = (d, x, v, extra) => cube(d, x, ORANGE, String(v), Object.assign({ value: v }, extra));
  const neg = (d, x, v, extra) => cube(d, x, RED, '-' + v, Object.assign({ value: -v }, extra));
  const op = (d, x, s, last) => cube(d, x, OPC[s], s, { op: s, last, eq: true });
  const gate = (d, left, right) => {
    const g = new THREE.Group();
    [left, right].forEach((s, i) => {
      const x = i ? HALF / 2 : -HALF / 2, c = OPC[s];
      const panel = mesh(G.box, mat(c, { transparent: true, opacity: .55, side: THREE.DoubleSide }), x, 1.5, 0, HALF - .3, 2.2, .08); panel.castShadow = false;
      g.add(panel, mesh(G.cyl, c, x - HALF / 2 + .1, 1.9, 0, .24, 3.8, .24), mesh(G.cyl, c, x + HALF / 2 - .1, 1.9, 0, .24, 3.8, .24), label(s, 4, x, 1.5, .1));
    });
    put('gate', d, 0, g, { left, right });
  };
  const wall = (d, x, sliding) => {
    const g = new THREE.Group(); g.add(mesh(G.slab, 0xf5315f, 0, .6, 0, 2.7, 1.2, .8));
    for (let i = -1; i < 2; i++) { const s = mesh(G.box, 0xffffff, i * .85, .6, .39, .22, 1.1, .06); s.rotation.z = .5; g.add(s); }
    put('block', d, x, g, { half: 1.35, move: sliding ? { x: 0, amp: 1.9, sp: 1.5, ph: rnd() * 6 } : null });
  };
  const roller = (d, dir) => {
    const g = new THREE.Group(), r = new THREE.Group(); r.position.y = 1; g.add(r);
    const b = mesh(G.cyl, 0xff3f78, 0, 0, 0, 1.7, 3, 1.7); b.rotation.z = Math.PI / 2; r.add(b);
    const rod = mesh(G.cyl, 0xc21f52, 0, 0, 0, .3, 4, .3); rod.rotation.z = Math.PI / 2; r.add(rod);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) { const a = (k + i % 2 / 2) / 8 * TAU; r.add(mesh(G.ball, 0xff7ba3, -1.15 + i * .76, Math.cos(a) * .85, Math.sin(a) * .85, .3)); }
    put('block', d, 0, g, { half: 1.5, spin: r, move: { x: 0, amp: 1.9, sp: 1.15 + Math.min(level, 20) * .03, ph: dir > 0 ? 0 : Math.PI } });
  };
  const rival = (d, x, ratio) => {
    const ch = makeCharacter(ratio < 1 ? 0x35c94a : 0xf23a3a); ch.root.visible = false; put('rival', d, x, ch.root, { ch, ratio, value: null });
  };

  // Each section places things from distance d and returns how much track it used.
  // "collect" sections hand out blocks to push; a + / - gate then decides what they do.
  const collect = {
    pairs(d) { const n = int(3, 4); for (let i = 0; i < n; i++) { const s = side(); num(d + i * 6.5, s * 1.7, int(1, top)); if (level > 1 || i % 2) neg(d + i * 6.5, -s * 1.7, int(1, Math.min(3 + level, 20))); } return n * 6.5; },
    train(d) { const s = side(), n = 6; for (let i = 0; i < n; i++) num(d + i * 3, s * Math.cos(i / (n - 1) * Math.PI) * 1.8, int(1, Math.ceil(top / 2))); return n * 3; },
    walls(d) { let s = side(); for (let i = 0; i < 3; i++) { wall(d + i * 11, s * 1.95, level > 7 && i === 1); num(d + i * 11, -s * 1.95, int(2, top)); s = -s; } return 31; },
    rollers(d) { roller(d, 1); num(d + 7, side() * 1.7, int(3, top)); num(d + 10, side() * 1.7, int(3, top)); roller(d + 18, -1); num(d + 25, side() * 1.7, int(3, top)); return 30; },
    holes(d) {
      const start = d; d = Math.ceil(d / SLICE) * SLICE; let s = side();
      for (let i = 0; i < 2; i++) { const at = d + i * 20; holes.push({ from: at, to: at + 8, s }); num(at + 2, -s * 1.8, int(2, top)); num(at + 6, -s * 1.8, int(2, top)); s = -s; }
      return d - start + 32;
    }
  };
  const signs = d => { if (rnd() < .5) gate(d, '+', '−'); else gate(d, '−', '+'); return 13; };
  const rivals = d => {
    const n = level < 3 ? 2 : 3; let k = 0;
    for (let i = 0; i < n; i++) { const s = side(); rival(d + k, s * 1.6, .25 + rnd() * .55); if (level > 1 && (i || level > 3)) rival(d + k + .8, -s * 1.6, 1.3 + rnd() * 2.5); k += 9.5; }
    return k + 14;
  };
  // Build a sum from left to right, then the last symbol applies the answer to the player.
  const equation = d => {
    const terms = level < 4 ? 2 : 3, eq = { eq: true }; let k = 0;
    for (let i = 0; i < terms; i++) {
      const s = side(); num(d + k, s * 1.7, int(2, level > 8 ? 6 : 4), eq); neg(d + k, -s * 1.7, int(2, 5), eq); k += 8;
      const last = i === terms - 1, o = side(); op(d + k, o * 1.7, last || rnd() < .5 ? '×' : '+', last); op(d + k, -o * 1.7, last ? '−' : pick(['×', '+', '÷']), last); k += 8;
    }
    put('sum', d + k - 4, 0, new THREE.Group()); return k;
  };
  // SPLIT mode: an item is in the middle lane or in both side lanes.
  const slideItem = it => {
    const L = Slide.LANE, lanes = two => two ? [-L, L] : [0];
    if (it.kind === 'number') lanes(it.split).forEach((x, i) => num(it.d, x, it.v[i]));
    else if (it.kind === 'red') lanes(!it.split).forEach((x, i) => neg(it.d, x, it.v[i]));
    else if (it.kind === 'hole') holes.push({ from: it.d, to: it.to, split: it.split });
    else if (it.kind === 'wall') for (const x of lanes(!it.split)) {
      const g = new THREE.Group(); g.add(mesh(G.slab, 0xf5315f, 0, .8, 0, 1.9, 1.6, .8));
      for (const k of [-.45, .45]) { const s = mesh(G.box, 0xffffff, k, .8, .39, .22, 1.4, .06); s.rotation.z = .5; g.add(s); }
      put('block', it.d, x, g, { half: .95 });
    } else if (it.kind === 'rival') {
      const ch = asCube(makeCharacter(it.split ? 0xf23a3a : 0x35c94a)); ch.root.visible = false; put('rival', it.d, 0, ch.root, { ch, ratio: it.ratio, value: null, still: true });
    } else {
      const g = new THREE.Group(), signs = [['+', 0], ['×', 2], ['+', 0]], shown = [];
      signs.forEach(([s, v], i) => {
        const x = (i - 1) * L, panel = mesh(G.box, mat(OPC[s], { transparent: true, opacity: .55, side: THREE.DoubleSide }), x, 1.5, 0, L - .2, 2.2, .08); panel.castShadow = false;
        g.add(panel, shown[i] = label(v ? s + v : s, 2.1, x, 1.5, .1));
      });
      for (let i = 0; i < 4; i++) g.add(mesh(G.cyl, 0xffffff, (i - 1.5) * L, 1.6, 0, .18, 3.2, .18));
      put('gate', it.d, 0, g, { signs, shown, plus: it.plus });
    }
  };
  const goal = Math.min(270 + level * 13, 440), names = ['pairs', 'train'];
  if (level > 1) names.push('walls'); if (level > 2) names.push('rollers'); if (level > 3) names.push('holes');
  let d = 22, bag = [], round = 0;
  if (sliding) { course.items.forEach(slideItem); d = course.end; }
  else while (d < goal) {
    for (let i = 0; i < 2; i++) {
      if (!bag.length) { bag = round ? names.slice() : ['pairs', 'train']; if (round) for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; } }
      d += collect[bag.shift()](d) + 5;
      if (level < 3 || rnd() < .45) break;
    }
    d += 4; d += signs(d); d += rivals(d); round++;
    if (level > 5 && round === 2) d += equation(d) + 6;
  }
  if (!sliding) d += equation(d) + 2;
  const finish = Math.ceil((d + 8) / SLICE) * SLICE, walls = [], gap = 6.5;
  const last = finish + 14 + WALLS.length * gap + 14;

  // Track slices, leaving open the part covered by a hole.
  const edge = mat(theme.rail);
  for (let i = -4; i * SLICE < last; i++) {
    const from = i * SLICE, h = holes.find(o => from >= o.from && from < o.to), bonus = from >= finish;
    const color = bonus ? BONUS[Math.floor((from - finish) / 12) % BONUS.length] : (Math.floor(i / 1) % 2 ? theme.a : theme.b);
    const L = Slide.LANE, strips = !h ? [[0, HALF * 2]] : !sliding ? [[-h.s * HALF / 2, HALF]] : h.split ? [[-L, L], [L, L]] : [[0, L]]; // [middle, width]
    for (const [x, w] of strips) { const s = mesh(G.box, mat(color, { roughness: .7 }), x, -.5, -(from + SLICE / 2), w, 1, SLICE); s.castShadow = false; s.receiveShadow = true; group.add(s); objects.push({ type: 'floor', d: from, node: s }); }
    for (const k of [-1, 1]) if (!h || (sliding ? h.split : h.s !== k)) { const r = mesh(G.box, edge, k * (HALF + .1), -.42, -(from + SLICE / 2), .2, 1.2, SLICE); r.castShadow = false; group.add(r); objects.push({ type: 'floor', d: from, node: r }); }
  }
  // Finish arch and checkered line.
  const arch = new THREE.Group();
  for (const k of [-1, 1]) arch.add(mesh(G.cyl, 0xffc21f, k * (HALF + .2), 2.4, 0, .4, 4.8, .4));
  arch.add(mesh(G.slab, 0xf23554, 0, 4.9, 0, HALF * 2 + 1, 1.2, .4), label('FINISH', 3.4, 0, 4.95, .25));
  for (let a = 0; a < 12; a++) for (let b = 0; b < 2; b++) { const q = mesh(G.box, (a + b) % 2 ? 0x222831 : 0xffffff, -HALF + .275 + a * .55, .01, b * .55, .55, .03, .55); q.castShadow = false; arch.add(q); }
  arch.position.z = -finish; group.add(arch); objects.push({ type: 'floor', d: finish, node: arch });
  // Number boards to knock down, alternating sides, with a podium behind the last one.
  WALLS.forEach((v, i) => {
    const g = new THREE.Group(), c = WALL_COLORS[i % WALL_COLORS.length], at = finish + 14 + i * gap;
    g.add(mesh(G.slab, c, 0, 1.6, 0, HALF + 1.1, 3.2, .35), label(fmt(v), 3.6, 0, 1.7, .2)); g.position.x = (i % 2 ? -1 : 1) * (HALF - 1.1) / 2 * 1.02; g.position.z = -at; group.add(g);
    const o = { type: 'wall', d: at, node: g, value: v, color: c }; walls.push(o); objects.push(o);
  });
  const podium = new THREE.Group(), pz = finish + 14 + WALLS.length * gap + 14;
  podium.add(mesh(G.cyl, 0x2f9bf0, 0, -1, 0, 22, 1.2, 22), mesh(G.cyl, 0xffffff, 0, -.6, 0, 16, 1, 16), mesh(G.cyl, 0x2f9bf0, 0, -.3, 0, 10, .8, 10)); podium.position.z = -pz; group.add(podium); objects.push({ type: 'floor', d: pz, node: podium });
  scene.add(group); scenery.set(theme); $('place').textContent = theme.name;
  world = { group, objects, holes, finish, walls, level, theme, slide: course, speed: sliding ? course.speed : Math.min(9.6 + level * .14, 12.5) };
}

/* ---------- game state ---------- */
let mode = 'start', run = null, player = null, twin = null, combo = 0, comboT = 0, clock = 0, shake = 0, tab = 'costume';
function dress() {
  for (const ch of [player, twin]) if (ch) { scene.remove(ch.root); ch.dispose(); }
  twin = null;
  const c = COSTUMES.find(i => i.id === save.costume && unlocked(i)) || COSTUMES[0], a = ACCESSORIES.find(i => i.id === save.accessory && unlocked(i)) || ACCESSORIES[0];
  save.costume = c.id; save.accessory = a.id;
  // The wardrobe shows the whole character, SPLIT mode two copies of its cube.
  if (save.mode === 'slide' && mode !== 'style') {
    player = asCube(makeCharacter(c.color, c.id)); twin = asCube(makeCharacter(c.color, c.id)); twin.root.visible = false; scene.add(twin.root);
  } else player = makeCharacter(c.color, c.id, a.id);
  player.setText(fmt(run ? run.number : startNumber())); scene.add(player.root);
}
// ----- SPLIT mode: run.gap goes from 0 (one cube) to 1 (two cubes, worth run.parts) -----
const spread = () => { const g = run.gap; return g * g * (3 - 2 * g) * Slide.LANE; };
const cubes = () => run.gap ? [{ x: -spread(), i: 0 }, { x: spread(), i: 1 }] : [{ x: 0, i: -1 }];
function tap() {
  if (mode !== 'run' || !world.slide || run.d > world.finish - 4 || clock - run.tapped < .15) return; // a second finger is not a second tap
  run.tapped = clock; run.split = !run.split; buzz(12);
  if (!run.gap) { run.parts = Slide.halves(run.number); run.squash = .7; sayParts('#2489f0', (a, b, n) => n + '=' + a + '+' + b); }
  tone(run.split ? 520 : 780, .14, 'triangle', .12, 0, run.split ? 1.5 : .67);
}
function sayParts(edge, text) { word(text(fmt(run.parts[0]), fmt(run.parts[1]), fmt(run.number)), 0, 3.6, -run.d, '#fff', edge, 3.8); }
function updateSplit(dt) {
  if (run.d > world.finish - 4) run.split = false; // one cube for the number boards
  const was = run.gap; run.gap = clamp(was + (run.split ? 5 : -5) * dt, 0, 1);
  if (was && !run.gap) { run.shown = run.number; run.squash = 1; sayParts('#6a22c9', (a, b, n) => a + '+' + b + '=' + n); sfx.op(); burst(0, 1, -run.d, [PURPLE, 0xffffff, 0xffe45c], 12, 5, .2); }
}
// Change one cube. Each half stays at 1 or more and the whole at 2 or more, so it can always split.
function change(c, op, v, text, color) {
  const n = c.i < 0 ? run.number : run.parts[c.i], next = op === '×' ? n * v : n + v;
  if (c.i < 0) setNumber(Math.max(2, next), text, next >= n, color, c.x);
  else { run.parts[c.i] = clamp(Math.floor(next), 1, MAX / 2); setNumber(run.parts[0] + run.parts[1], text, next >= n, color, c.x); }
}
function hitSliding(o) {
  if (o.type === 'gate') {
    if (run.d < o.d) return;
    o.done = true; o.fade = 1;
    for (const c of cubes()) { const [s, v] = o.signs[Math.round(c.x / Slide.LANE) + 1]; change(c, s, v, s + fmt(v), OPC[s]); }
    return;
  }
  const dz = Math.abs(o.d - run.d), c = cubes().find(c => Math.abs(c.x - o.x) < (o.type === 'block' ? o.half + .6 : 1.2));
  if (!c || dz > 1.2) return;
  if (o.type === 'cube') { o.done = true; o.node.visible = false; change(c, '+', o.value, (o.value > 0 ? '+' : '−') + Math.abs(o.value), o.color); }
  else if (o.type === 'block') {
    o.done = true; o.fly = { vx: (o.x || (Math.random() - .5)) * 3, vy: 10, vz: -12 };
    if (run.safe > 0) return;
    run.back = .25; run.safe = 1; shake = .6; $('flash').style.opacity = .35;
    for (const k of cubes()) { const n = k.i < 0 ? run.number : run.parts[k.i]; change(k, '+', -Math.ceil(n * .2), k.i < 1 ? 'OUCH!' : ''); }
  } else if (o.type === 'rival' && o.value !== null) {
    o.done = true; if (o.ratio < 1) o.value = Math.min(o.value, run.number); // a green one stays safe
    if (o.value > run.number) { o.cheer = true; lose('rival', o); return; }
    o.fly = { vx: 4, vy: 11, vz: -9 }; run.eaten++; change(c, '+', o.value, '+' + fmt(o.value), 0x35c94a); shake = .2;
  }
}
// Say when to tap while a kind of thing is new.
function tapHint() {
  const it = mode === 'run' && world.slide && world.slide.items.find(i => (i.to || i.d + 1.2) > run.d);
  $('tap').classList.toggle('hidden', !(it && it.kind !== 'gate' && Slide.hint(it.kind, save.slides) && it.d - run.d < 11 && it.split !== run.split));
}
// ----- pushed blocks -----
// The first block sits right in front of the player; new ones join the far end.
const slot = i => run.d + 1.7 + i * GAP;
function pushBlock(node, value, color) {
  const last = run.chain[run.chain.length - 1];
  const text = node.children[1]; text.position.set(0, 1.36, .22); text.rotation.x = -.8; text.scale.set(1.45, .73, 1);
  node.visible = true; node.rotation.set(0, 0, 0); run.chain.push({ node, value, color, x: last ? last.x : run.x, d: slot(run.chain.length), pop: 1 });
}
function toss(node, x) { world.objects.push({ type: 'loose', d: -node.position.z, node, fly: { vx: x, vy: 9, vz: -4 } }); }
function dropChain(from = 0) { for (const b of run.chain.splice(from)) toss(b.node, (Math.random() - .5) * 9); }
function updateChain(dt) {
  let ahead = run.x;
  run.chain.forEach((b, i) => {
    b.x = lerp(b.x, ahead, 1 - Math.exp(-dt * 24)); b.d = lerp(b.d, slot(i), 1 - Math.exp(-dt * 30)); ahead = b.x; b.pop = Math.max(0, b.pop - dt * 5);
    b.node.position.set(b.x, Math.abs(Math.sin(clock * 11 - i * .7)) * .07, -b.d); b.node.scale.setScalar(1 + Math.sin(b.pop * Math.PI) * .3);
  });
}
// ----- equations -----
const calc = (a, op, b) => op === '×' ? a * b : op === '−' ? a - b : op === '÷' ? (Math.round(a / b) || Math.sign(a * b)) : a + b;
const signed = v => v < 0 ? '(' + v + ')' : String(v);
function showEquation() {
  dropNodes(run.chain); run.chain = []; const e = run.eq; if (e.v === null) return;
  const add = (c, s) => { const n = numberCube(c, s); world.group.add(n); pushBlock(n, null, c); };
  add(e.merged ? PURPLE : e.v < 0 ? RED : ORANGE, fmtSigned(e.v)); if (e.op) add(OPC[e.op], e.op);
  run.chain.forEach((b, i) => { b.x = run.x; b.d = slot(i); });
}
const fmtSigned = v => v < 0 ? '-' + fmt(-v) : fmt(v);
function dropNodes(list) { for (const b of list) world.group.remove(b.node); }
function takeEquation(o) {
  const e = run.eq, at = slot(run.chain.length), pop = (s, c) => word(s, run.x * .4, .4, -run.d + 3.2, '#fff', c, 3.6);
  burst(run.x, 1.3, -at, [o.color, 0xffffff], 10, 5, .2); run.squash = .6;
  if (o.op) {
    if (e.v === null) return sfx.op();
    if (o.last) return solve(o.op);
    e.op = o.op; sfx.op();
  } else if (e.v === null) { e.v = o.value; sfx.good(); }
  else { const op = e.op || '+', v = calc(e.v, op, o.value); pop(e.v + op + signed(o.value) + '=' + v, '#6a22c9'); e.v = v; e.op = null; e.merged = true; o.value > 0 ? sfx.big() : sfx.bad(); }
  showEquation();
}
function solve(op) { const v = run.eq.v; dropNodes(run.chain); run.chain = []; run.eq = { v: null, op: null, merged: false }; burst(run.x, 1.4, -run.d - 1.4, [PURPLE, 0xffffff, 0xffe45c], 20, 7, .24); apply(op, v, PURPLE); }
function toStart(rebuild = true) {
  mode = 'start'; if (rebuild || !world || world.level !== save.level) buildLevel(save.level);
  run = { number: startNumber(), shown: startNumber(), d: 0, x: 0, tx: 0, y: 0, chain: [], eq: { v: null, op: null, merged: false }, split: false, tapped: -1, gap: 0, parts: null, squash: 0, back: 0, safe: 0, smashed: 0, eaten: 0, bonus: 0, t: 0 };
  combo = 0; pedestal.visible = false; dress(); player.root.rotation.set(0, 0, 0);
  show('start'); refresh();
}
function show(id) { for (const s of ['start', 'app', 'style', 'homework', 'result']) $(s).classList.toggle('hidden', s !== id); }
function refresh() {
  $('levelNow').textContent = save.level; $('coinCount').textContent = fmt(save.coins); $('sound').textContent = save.sound ? '🔊' : '🔇';
  $('music').classList.toggle('off', !save.sound || !Music.on);
  $('startValue').textContent = fmt(startNumber()); $('startCost').textContent = '💵 ' + fmt(startCost()); $('incomeValue').textContent = 'x' + incomeRate().toFixed(1); $('incomeCost').textContent = '💵 ' + fmt(incomeCost());
  $('buyStart').classList.toggle('poor', save.coins < startCost()); $('buyIncome').classList.toggle('poor', save.coins < incomeCost());
  const all = COSTUMES.concat(ACCESSORIES).filter(i => i.at); $('styleCount').textContent = all.filter(unlocked).length + '/' + all.length;
  const slide = save.mode === 'slide'; $('start').classList.toggle('tapping', slide); document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === save.mode));
  $('swipeText').textContent = Homework.ready() ? (slide ? 'TAP TO START' : 'SWIPE TO START') : 'TAP TO POWER UP!';
  if (mode === 'start') $('fill').style.width = '0';
}
function begin() {
  if (mode !== 'start') return;
  if (!Homework.ready()) { mode = 'homework'; show('homework'); Homework.open(save.level, () => { toStart(false); sfx.big(); }); return; }
  Homework.spend(); mode = 'run'; show(''); shout('GO!'); sfx.big();
}

const MILESTONES = [[10, 'NICE!'], [100, 'GREAT!'], [1000, 'AWESOME!'], [1e4, 'AMAZING!'], [1e5, 'INCREDIBLE!'], [1e6, 'MILLION!'], [1e9, 'BILLION!']];
function setNumber(n, text, good, color, at) {
  const before = run.number; run.number = clamp(Math.floor(n), 1, MAX); run.squash = 1;
  const y = 3.3 + run.y;
  // Alternate sides so quick hits do not cover each other.
  run.flip = !run.flip;
  if (text) word(text, at || run.x + (run.flip ? 1.5 : -1.5), y, -run.d, '#fff', good ? '#1f9d3a' : '#d01f3f', 2.7);
  burst(at || run.x, 1.4, -run.d - .6, good ? [color || ORANGE, 0xffe45c, 0xffffff] : [RED, 0x8f1b2a], good ? 14 : 10, 5, .2, .6);
  if (good) { combo = comboT > 0 ? combo + 1 : 0; comboT = 1.6; sfx.good(); buzz(12); } else { combo = 0; sfx.bad(); buzz(50); }
  const m = MILESTONES.filter(q => before < q[0] && run.number >= q[0]).pop();
  if (m) { shout(m[1]); sfx.big(); confetti(run.x, 1, -run.d - 7, 30); burst(run.x, 1.5, -run.d, PARTY, 24, 9, .26, .9); run.ring = 1; }
}
function apply(op, v, color) {
  const n = run.number, next = op === '×' ? n * v : op === '÷' ? n / v : op === '−' ? n - v : n + v;
  // Taking away a red block really does add, so show what happened to the number.
  const text = op === '×' ? '×' + v : op === '÷' ? '÷' + v : (next >= n ? '+' : '−') + fmt(Math.abs(v));
  setNumber(next, text, next >= n, color);
}
function bump() {
  if (run.safe > 0) return;
  run.back = .45; run.safe = 1.5; shake = .6; $('flash').style.opacity = .35;
  setNumber(run.number * .8, 'OUCH!', false);
}
function lose(kind, o) {
  mode = 'lost'; run.t = 0; run.kind = kind; combo = 0; shake = 1; dropChain(); buzz(200);
  if (kind === 'rival') { sfx.lose(); burst(run.x, 1.5, -run.d - .5, [0xffffff, 0xffd02e, RED], 26, 8, .26); word('POW!', run.x, 3, -run.d - 1, '#ffe23d', '#d01f3f', 4.5); }
  else sfx.fall();
  setTimeout(() => {
    $('resultTitle').textContent = 'OH NO!';
    $('resultText').textContent = kind === 'rival' ? fmt(o.value) + ' is bigger than ' + fmt(run.number) + '. Only bump the green ones!' : 'Watch out for the holes!';
    $('earned').classList.add('hidden'); $('unlock').classList.add('hidden'); $('next').textContent = 'TRY AGAIN'; show('result');
  }, 1300);
}
function win() {
  mode = 'won'; run.t = 0; sfx.win(); shout(run.smashed >= WALLS.length ? 'MAX!' : 'LEVEL UP!'); buzz(60);
  const earned = Math.round((10 + save.level * 2 + run.smashed * 6 + run.eaten * 3) * incomeRate() * (1 + styleBonus()));
  const done = save.level, items = COSTUMES.concat(ACCESSORIES).filter(i => i.at).sort((a, b) => a.at - b.at), item = items.find(i => i.at >= done);
  save.coins += earned; save.level++; if (world.slide) save.slides++; persist();
  const from = item ? Math.max(0, ...items.filter(i => i.at < item.at).map(i => i.at)) : 0, now = item ? (done - from) / (item.at - from) : 1;
  setTimeout(() => {
    $('resultTitle').innerHTML = 'LEVEL ' + done + '<br><em>COMPLETE!</em>';
    $('resultText').textContent = 'You made ' + fmt(run.number) + ' and knocked down ' + run.smashed + ' board' + (run.smashed === 1 ? '' : 's') + '!';
    $('earned').classList.remove('hidden'); $('unlock').classList.toggle('hidden', !item);
    if (item) { $('unlockText').textContent = now >= 1 ? '🎁 NEW STYLE: ' + item.name.toUpperCase() + '!' : 'NEXT STYLE: ' + Math.round(now * 100) + '%'; $('unlockFill').style.width = (item.at - from ? (done - 1 - from) / (item.at - from) * 100 : 0) + '%'; requestAnimationFrame(() => requestAnimationFrame(() => $('unlockFill').style.width = now * 100 + '%')); }
    $('next').textContent = 'NEXT LEVEL'; show('result');
    const el = $('earned').querySelector('b'), t0 = performance.now();
    (function count() { const k = clamp((performance.now() - t0) / 900, 0, 1); el.textContent = '+' + fmt(earned * k); $('coinCount').textContent = fmt(save.coins - earned * (1 - k)); if (k < 1) requestAnimationFrame(count); else { const c = $('coins'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); tone(1318, .2, 'triangle', .12); } })();
  }, 1500);
}

/* ---------- main update ---------- */
function hitObjects(prev) {
  for (const o of world.objects) {
    if (o.done || o.fly || o.type === 'floor' || mode !== 'run') continue;
    if (world.slide && o.type !== 'wall') { hitSliding(o); continue; }
    if (o.type === 'gate') {
      const signAt = x => x < 0 ? o.left : o.right;
      for (let i = run.chain.length - 1; i >= 0 && run.chain[i].d >= o.d; i--) {
        const b = run.chain.pop(), s = signAt(b.x); world.group.remove(b.node); o.flash = 1; burst(b.x, 1.4, -b.d, [OPC[s], b.color, 0xffffff], 9, 5, .2); apply(s, b.value, OPC[s]);
      }
      if (prev < o.d && run.d >= o.d) { o.done = true; o.fade = 1; burst(run.x, 1.6, -o.d, [OPC[signAt(run.x)], 0xffffff], 12, 5, .2); }
    } else if (o.type === 'sum') { if (run.d >= o.d) { o.done = true; if (run.eq.v !== null) solve('+'); }
    } else if (o.type === 'wall') {
      if (run.d > o.d - 1.1) {
        if (run.number >= o.value) {
          o.done = true; o.tip = 0; run.smashed++; sfx.smash(); buzz(20); shake = .35; run.squash = .7;
          burst(o.node.position.x, 1.8, -o.d, [o.color, 0xffffff], 12, 8, .3, .7);
          if (run.smashed === WALLS.length) win();
        } else { run.d = o.d - 1.15; shake = .5; o.wobble = 1; win(); }
      }
    } else {
      const dx = Math.abs(o.x - run.x), dz = Math.abs(o.d - run.d);
      if (o.type === 'cube') {
        if ((dz < 1.15 && dx < 1.15) || run.chain.some(b => Math.abs(b.d - o.d) < 1 && Math.abs(b.x - o.x) < 1.1)) {
          o.done = true;
          if (o.eq) { o.node.visible = false; takeEquation(o); }
          else { pushBlock(o.node, o.value, o.color); burst(o.x, 1.2, -o.d, [o.color, 0xffffff], 7, 4, .16, .5); if (o.value > 0) { combo = comboT > 0 ? combo + 1 : 0; comboT = 1.6; sfx.good(); } else sfx.bad(); buzz(10); }
        }
      } else if (o.type === 'rival' && o.value !== null && dz < 1.3 && dx < 1.3) {
        if (o.value <= run.number) { o.done = true; o.fly = { vx: (o.x - run.x || .3) * 5, vy: 11, vz: -9 }; run.eaten++; run.squash = 1; setNumber(run.number + o.value, '+' + fmt(o.value), true, 0x35c94a); shake = .2; }
        else { o.done = true; o.cheer = true; lose('rival', o); }
      } else if (o.type === 'block') {
        if (dz < 1.25 && dx < o.half + .5) bump();
        const k = run.chain.findIndex(b => Math.abs(b.d - o.d) < 1.05 && Math.abs(b.x - o.x) < o.half + .35);
        if (k >= 0) { dropChain(k); shake = .3; sfx.bad(); }
      }
    }
  }
}
function updateObjects(dt) {
  for (const o of world.objects) {
    const ahead = o.d - run.d, near = ahead < 92 && ahead > -14;
    if (o.type === 'floor') { o.node.visible = near; continue; }
    if (o.type === 'loose' && !o.fly) continue;
    if (o.fly) { const f = o.fly; f.vy -= 26 * dt; o.node.position.x += f.vx * dt; o.node.position.y += f.vy * dt; o.node.position.z += f.vz * dt; o.node.rotation.x -= 10 * dt; o.node.rotation.z += 7 * dt; if (o.ch) animate(o.ch, clock, 'panic'); if (o.node.position.y < -9) { o.fly = null; o.node.visible = false; } continue; }
    if (o.type === 'wall' && o.done) { o.tip = Math.min(1, o.tip + dt * 4); o.node.rotation.x = -1.5 * o.tip * o.tip; o.node.visible = near; continue; }
    if (o.type === 'gate' && o.flash > 0) { o.flash = Math.max(0, o.flash - dt * 5); o.node.scale.y = 1 + o.flash * .12; }
    if (o.type === 'gate' && o.done) { o.fade -= dt * 3; o.node.visible = o.fade > 0; o.node.scale.set(1, Math.max(.01, o.fade), 1); continue; }
    if (o.done && !o.cheer) continue;
    o.node.visible = near; if (!near) continue;
    if (o.plus && ahead < 48) { [0, 2].forEach((i, k) => { const v = o.signs[i][1] = Math.max(1, Math.round(run.number * o.plus[k])); o.shown[i].material = labelMat('+' + fmt(v)); }); o.plus = null; }
    if (o.type === 'cube') { o.node.position.y = Math.sin(clock * 3 + o.d) * .1 + .08; o.node.rotation.y = Math.sin(clock * 2 + o.d) * .16; }
    if (o.move) { o.x = o.move.x + Math.sin(clock * o.move.sp + o.move.ph) * o.move.amp; o.node.position.x = o.x; }
    if (o.spin) o.spin.rotation.x = clock * 5;
    if (o.wobble) { o.wobble = Math.max(0, o.wobble - dt); o.node.rotation.x = -Math.sin(o.wobble * 20) * o.wobble * .12; }
    if (o.type === 'rival') {
      if (o.value === null) { if (ahead > 48) {  o.node.visible = false; continue; } o.value = Math.max(1, Math.round(run.number * o.ratio)); if (o.ratio > 1 && o.value <= run.number) o.value = run.number + 1; o.ch.setText(fmt(o.value)); o.grow = 0; }
      if (o.still && o.ratio < 1 && o.value > run.number) { o.value = run.number; o.ch.setText(fmt(o.value)); }
      if (o.still && o.ratio > 1 && o.value <= run.number) { o.value = run.number + 1; o.ch.setText(fmt(o.value)); }
      const eat = o.still ? o.ratio < 1 : o.value <= run.number; if (o.eat !== eat && !o.cheer) { o.eat = eat; const m = mat(eat ? 0x35c94a : 0xf23a3a); o.ch.root.traverse(q => { if (q.isMesh && q.material !== m && q.material === o.ch.skin) q.material = m; }); o.ch.skin = m; }
      if (o.cheer) { animate(o.ch, clock, 'dance'); continue; }
      if (mode === 'run' && ahead < 34 && !o.still) { o.d += 2 * dt; o.node.position.z = -o.d; animate(o.ch, clock, 'run', .75); } else animate(o.ch, clock, 'idle');
      o.grow = Math.min(1, o.grow + dt * 4); o.node.scale.setScalar((o.ratio > 1 ? 1.15 : .88) * o.grow * (1 + .5 * (1 - o.grow)));
    }
  }
}
const camPos = new THREE.Vector3(0, 7, 10), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
function updateCamera(dt, snap) {
  const z = -run.d, wide = camera.aspect > .8 ? .92 : 1;
  if (mode === 'style') { const a = camera.aspect > 1.2; wantPos.set(0, 3.2, 302.5 + (a ? 4 : 2.5)); wantLook.set(0, a ? -.4 : -.1, 296); }
  else if (mode === 'won' && run.t > .5) { wantPos.set(run.x + Math.sin(run.t * .5) * 2.2, 3.6, z + 8.2); wantLook.set(run.x, .9, z); }
  else if (mode === 'start') { wantPos.set(0, 5.6, z + 9.4); wantLook.set(0, .9, z - 3.5); }
  else { wantPos.set(run.x * .45, 9.8 * wide, z + 7.7 * wide); wantLook.set(run.x * .5, 0, z - 4.7); }
  const k = snap ? 1 : 1 - Math.exp(-dt * (mode === 'run' ? 11 : 4));
  camPos.lerp(wantPos, k); camLook.lerp(wantLook, k); camera.position.copy(camPos);
  if (shake > .01 && !calm) { camera.position.x += (Math.random() - .5) * shake * .7; camera.position.y += (Math.random() - .5) * shake * .7; }
  shake *= Math.exp(-dt * 7); camera.lookAt(camLook);
}
const pedestal = new THREE.Group();
pedestal.add(mesh(G.cyl, 0x1c6fe0, 0, -.35, 0, 5.4, .5, 5.4), mesh(G.cyl, 0xfff2a0, 0, -.12, 0, 4.2, .2, 4.2), mesh(G.cyl, 0x3aa5ff, 0, -.05, 0, 3.7, .2, 3.7));
for (const c of pedestal.children) c.receiveShadow = true;
pedestal.position.z = 296; pedestal.visible = false; scene.add(pedestal);
const ring = mesh(G.torus, new THREE.MeshBasicMaterial({ color: 0xffe23d, transparent: true, fog: false }), 0, .15, 0); ring.rotation.x = Math.PI / 2; ring.castShadow = false; ring.visible = false; scene.add(ring);

function step(dt) {
  clock += dt; run.t += dt; comboT -= dt;
  const p = player, prev = run.d; let state = 'idle';
  if (mode === 'run') {
    const bonus = run.d > world.finish;
    if (world.slide) updateSplit(dt);
    else if (keys.l) run.tx -= 9 * dt;
    if (keys.r && !world.slide) run.tx += 9 * dt;
    run.tx = clamp(run.tx, -HALF + .75, HALF - .75);
    if (run.back > 0) { run.back -= dt; run.d -= 9 * dt; } else run.d += world.speed * (bonus ? 1.55 : 1) * dt;
    run.x = lerp(run.x, bonus ? 0 : run.tx, 1 - Math.exp(-dt * 16)); run.safe -= dt; state = 'run';
    if (bonus && !run.party) { run.party = true; shout('SMASH!'); sfx.big(); confetti(0, 1, -run.d - 8, 80); }
    const h = world.holes.find(o => run.d > o.from + .5 && run.d < o.to - .3 && (world.slide ? (spread() > Slide.LANE / 2) !== o.split : run.x * o.s > .35));
    if (h && run.back <= 0) lose('hole'); else hitObjects(prev);
    $('fill').style.width = clamp(run.d / world.finish * 100, 0, 100) + '%';
  } else if (mode === 'lost') {
    state = 'panic';
    if (run.kind === 'hole') { run.y -= (4 + run.t * 22) * dt; run.d += 2 * dt; }
    else if (run.t < 1.1) { run.d -= 7 * dt; run.y = Math.max(0, Math.sin(run.t / 1.1 * Math.PI) * 3); }
  } else if (mode === 'won') {
    state = 'dance'; if (!run.fire || run.t - run.fire > .9) { run.fire = run.t; if (run.t < 7) confetti(run.x, 1, -run.d, 34); }
  }
  // Ease the displayed number up to the real one so the maths is visible.
  if (run.shown !== run.number) { run.shown = lerp(run.shown, run.number, 1 - Math.exp(-dt * 16)); if (Math.abs(run.shown - run.number) < Math.max(.6, run.number * .004)) run.shown = run.number; }
  if (mode !== 'style') p.setText(fmt(run.gap ? run.parts[0] : Math.round(run.shown)));
  animate(p, clock, state);
  if (mode === 'style') { p.root.position.set(0, .05, 296); p.root.rotation.set(0, clock * 1.1, 0); p.root.scale.setScalar(1.15); }
  else {
    p.root.position.set(run.x, run.y, -run.d);
    p.root.rotation.y = mode === 'won' ? lerp(p.root.rotation.y, Math.PI, 1 - Math.exp(-dt * 6)) : clamp((run.x - run.tx) * .45, -.5, .5);
    p.root.rotation.x = mode === 'lost' && run.kind === 'rival' ? Math.min(run.t * 2.6, 1.5) : 0;
    const q = run.squash; run.squash = Math.max(0, q - dt * 4); const w = Math.sin(q * Math.PI * 2) * q * .22, grow = 1 + Math.min(.15, Math.log10(run.shown) * .03);
    p.root.scale.set(grow * (1 + w + q * .1), grow * (1 - w + q * .1), grow * (1 + w + q * .1));
    p.root.visible = !(mode === 'run' && run.safe > 0 && Math.sin(run.safe * 28) > .4);
  }
  if (twin) {
    const t = twin.root, a = p.root; t.visible = run.gap > 0 && a.visible;
    if (run.gap > 0) {
      const x = spread(); a.position.x = -x; a.scale.multiplyScalar(1 - run.gap * .14);
      t.position.set(x, a.position.y, a.position.z); t.rotation.copy(a.rotation); t.scale.copy(a.scale); twin.setText(fmt(run.parts[1])); animate(twin, clock, state);
    }
  }
  tapHint();
  if (mode === 'run') updateChain(dt);
  if (run.ring > 0) { run.ring -= dt * 1.7; ring.visible = run.ring > 0; ring.position.set(run.x, .2, -run.d); ring.scale.setScalar(2 + (1 - run.ring) * 9); ring.material.opacity = Math.max(0, run.ring); }
  updateObjects(dt); updateParticles(dt); updateWords(dt, mode === 'run' ? -(run.d - prev) : 0);
  const f = $('flash'); if (+f.style.opacity > 0) f.style.opacity = Math.max(0, f.style.opacity - dt * 1.4);
  const at = mode === 'style' ? -296 : run.d;
  sun.position.set(-7, 22, -at + 10); sun.target.position.set(0, 0, -at - 6); scenery.update(at, clock);
}

/* ---------- input ---------- */
const keys = { l: false, r: false }; let drag = null;
function pointerDown(e) { if (e.target.closest && e.target.closest('button,#wardrobe')) return; if (mode === 'run' && world.slide) { tap(); return; } if (mode === 'start' || mode === 'run') { drag = { id: e.pointerId, x: e.clientX }; if (mode === 'start') begin(); } }
addEventListener('pointerdown', pointerDown);
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id || mode !== 'run' || world.slide) return; run.tx = clamp(run.tx + (e.clientX - drag.x) / Math.min(innerWidth, 520) * HALF * 3.1, -HALF + .75, HALF - .75); drag.x = e.clientX; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && e.pointerId === drag.id) drag = null; });
addEventListener('blur', () => { keys.l = keys.r = false; });
function key(e, on) {
  const k = e.key; if (k === 'ArrowLeft' || k === 'a') keys.l = on; else if (k === 'ArrowRight' || k === 'd') keys.r = on; else if (k !== ' ' && k !== 'Enter') return;
  if (on && !e.repeat && !(e.target.closest && e.target.closest('button'))) { if (mode === 'start') begin(); else tap(); }
}
addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));
// A clicked top-bar button must not keep the keys.
$('hud').addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });
document.addEventListener('gesturestart', e => e.preventDefault());

function buy(btn, cost, kind) {
  if (save.coins < cost) { btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope'); tone(200, .15, 'square', .05); return; }
  save.coins -= cost; save[kind]++; persist(); sfx.big(); run.number = run.shown = startNumber(); run.squash = 1; burst(0, 1.5, 0, PARTY, 22, 6); refresh();
}
$('buyStart').onclick = () => buy($('buyStart'), startCost(), 'start');
$('buyIncome').onclick = () => buy($('buyIncome'), incomeCost(), 'income');
$('sound').onclick = () => { save.sound = !save.sound; persist(); refresh(); tone(700); };
$('music').onclick = () => { Music.toggle(); refresh(); tone(700); };
$('next').onclick = () => { tone(800, .1, 'triangle'); toStart(); updateCamera(0, true); };
$('openStyle').onclick = () => { mode = 'style'; pedestal.visible = true; world.group.visible = false; dress(); show('style'); wardrobe(); updateCamera(0, true); };
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (save.mode === b.dataset.mode) return; save.mode = b.dataset.mode; persist(); toStart(); tone(800, .1, 'triangle'); });
$('openApp').onclick = () => { mode = 'app'; App.open(); micText(); show('app'); };
const micText = () => { $('appMic').textContent = 'VOICE RECORDING: ' + (store.get('mic', true) ? 'ON' : 'OFF'); };
$('appMic').onclick = () => { store.set('mic', !store.get('mic', true)); micText(); };
$('appDone').onclick = () => { mode = 'start'; show('start'); };
$('styleDone').onclick = () => { world.group.visible = true; toStart(false); updateCamera(0, true); };
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; wardrobe(); });

const thumbs = {};
function thumb(kind, item) {
  if (thumbs[item.id]) return thumbs[item.id];
  const s = new THREE.Scene(); s.background = null; s.add(new THREE.HemisphereLight(0xffffff, 0x99aadd, 2.6)); const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(-3, 5, 6); s.add(l);
  const ch = kind === 'costume' ? makeCharacter(item.color, item.id) : makeCharacter(0x8b4df0, 'classic', item.id); ch.setText('10'); animate(ch, 0, 'idle');
  ch.root.rotation.y = item.id === 'king' || item.id === 'angel' || item.id === 'devil' || kind === 'accessory' ? .5 : Math.PI + .5; s.add(ch.root);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50); if (kind === 'accessory') { cam.position.set(0, 1.6, 5.2); cam.lookAt(0, .75, 0); } else { cam.position.set(0, 2.6, 8.2); cam.lookAt(0, 1.55, 0); }
  const c = document.createElement('canvas'); c.width = c.height = 144;
  renderer.setPixelRatio(1); renderer.setSize(144, 144, false); renderer.setClearColor(0, 0); renderer.setClearAlpha(0); renderer.render(s, cam); c.getContext('2d').drawImage(canvas, 0, 0, 144, 144); ch.dispose(); resize();
  return thumbs[item.id] = c;
}
function wardrobe() {
  const list = tab === 'costume' ? COSTUMES : ACCESSORIES, grid = $('grid'); grid.textContent = '';
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  for (const i of list) {
    const b = document.createElement('button'), ok = unlocked(i), s = document.createElement('div'); b.className = 'item' + (save[tab] === i.id ? ' on' : '') + (ok ? '' : ' locked');
    s.textContent = ok ? i.name : '🔒 LEVEL ' + i.at; b.append(thumb(tab, i), s);
    b.onclick = () => { if (!ok) { b.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 200); tone(200, .15, 'square', .05); return; } save[tab] = i.id; persist(); dress(); burst(0, 1.8, 296, PARTY, 26, 5); sfx.big(); wardrobe(); };
    grid.append(b);
  }
  $('styleName').textContent = list.find(i => i.id === save[tab]).name; $('styleBonus').textContent = styleBonus() ? '+' + Math.round(styleBonus() * 100) + '% CASH' : 'Finish levels to unlock more!';
}

/* ---------- loop ---------- */
let last = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000 || 0, dt = Math.min(raw, .034); last = now;
  step(dt); updateCamera(dt); renderer.render(scene, camera);
  Music.play(world.theme.id, mode, save.sound && !voicing);
  // Drop quality on devices that cannot keep up.
  if (raw < .2 && ++frames > 30) { slow = raw > .027 ? slow + 1 : Math.max(0, slow - .5); if (slow > 50) { slow = 0; if (pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio - .5); resize(); } else if (sun.castShadow) sun.castShadow = false; } }
}
// Music stays off while the player records or listens back.
let voicing = false; addEventListener('voicestart', () => { voicing = true; }); addEventListener('voiceend', () => { voicing = false; });
Music.init(store);
Homework.init({ store, reward: n => { save.coins += n; persist(); refresh(); sfx.good(); }, sfx: { good: () => sfx.good(), toot: () => sfx.toot(), page: () => tone(800, .1, 'triangle') } });
toStart(); updateCamera(0, true); requestAnimationFrame(frame);
window.LUN = { step, get run() { return run; }, get world() { return world; }, get mode() { return mode; }, save };
})();
