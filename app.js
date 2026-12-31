/* The grown-ups' panel: put the game on the Home Screen, and carry progress to another device as a code.
   On iPhone and iPad the Home Screen app keeps its own storage, apart from Safari's, so progress has to be carried over. */
const App = (() => {
'use strict';
const $ = id => document.getElementById(id), PRE = 'lun-', TAG = 'LUN1.';
let prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function pack() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE) && k !== PRE + 'undo') try { o[k.slice(PRE.length)] = JSON.parse(localStorage.getItem(k)); } catch (e) { /* skip a damaged value */ } }
  return TAG + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(code) { // the saved keys, or null when it is not a whole code
  try {
    const t = code.replace(/\s+/g, ''); if (!t.startsWith(TAG)) return null;
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(TAG.length).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    const obj = v => v == null || (typeof v === 'object' && !Array.isArray(v)), n = v => v == null || (typeof v === 'number' && v >= 0);
    return o && obj(o) && Number.isInteger(o.best) && o.best > 0 && n(o.coins) && obj(o.upgrades) && obj(o.homework) && obj((o.homework || {}).seen) ? o : null;
  } catch (e) { return null; }
}
function load(o) { // the replaced progress is kept first, for UNDO LOAD and in case a write fails
  const old = Object.keys(localStorage).filter(k => k.startsWith(PRE) && k !== PRE + 'undo').map(k => [k, localStorage.getItem(k)]);
  const clear = () => Object.keys(localStorage).filter(k => k.startsWith(PRE) && k !== PRE + 'undo').forEach(k => localStorage.removeItem(k));
  try {
    localStorage.setItem(PRE + 'undo', JSON.stringify(pack())); clear();
    for (const k in o) if (k !== 'undo') localStorage.setItem(PRE + k, JSON.stringify(o[k]));
  } catch (e) { clear(); old.forEach(([k, v]) => localStorage.setItem(k, v)); say('That did not work. Nothing was changed.'); return; }
  location.reload();
}
const undo = () => { try { return unpack(JSON.parse(localStorage.getItem(PRE + 'undo')) || ''); } catch (e) { return null; } };
const say = t => { $('appNote').textContent = t; };
async function copy() {
  const code = pack(), box = $('appCode');
  try { await navigator.clipboard.writeText(code); say('Copied. Open the game in the other place, tap ⚙️, paste it and tap LOAD.'); }
  catch (e) { box.value = code; box.focus(); box.select(); say('Copy the text in the box.'); }
}
let armed = '';
function tryLoad() {
  const code = $('appCode').value, o = unpack(code);
  if (!o) { armed = ''; say('That is not a whole progress code. It starts with LUN1.'); return; }
  if (armed !== code) { armed = code; say('This code is at level ' + o.best + '. It replaces the progress here. Tap LOAD again to do it.'); return; }
  load(o);
}
function open() {
  armed = ''; $('appCode').value = '';
  $('appHow').textContent = installed() ? 'The game is on your Home Screen. If your level is missing, copy it from the browser and load it here.'
    : ios() ? 'Tap the Share button, then Add to Home Screen. The new app starts at level 1, so tap COPY PROGRESS first and load it there.'
    : 'Use INSTALL, or your browser menu, to add the game to this device.';
  $('appInstall').classList.toggle('hidden', !prompt); say('');
  const u = undo(); $('appUndo').classList.toggle('hidden', !u); if (u) $('appUndo').textContent = 'UNDO LOAD (LEVEL ' + u.best + ')';
}
$('appInstall').onclick = async () => { if (!prompt) return; const p = prompt; prompt = null; p.prompt(); await p.userChoice; open(); };
$('appCopy').onclick = copy; $('appLoad').onclick = tryLoad; $('appUndo').onclick = () => { const u = undo(); if (u) load(u); };
return { open, pack, unpack };
})();
