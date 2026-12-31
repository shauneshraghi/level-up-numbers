// Built from the question-bank repository by scripts/build.mjs. Edit it there, not here.
/* Hear yourself: record one sentence, then play it back. Nothing is scored, stored or sent anywhere; the recording is
   dropped at the next one, and the microphone is released as soon as it stops.
   'voicestart' and 'voiceend' fire on window around recording and playback, so a game can quiet its music. */
const Voice = (() => {
'use strict';
const MAX = 8000, QUIET = 1300, LOUD = .02; // stop after this long, or after this much quiet once there was speech (ms, ms, level)
const Ctx = window.AudioContext || window.webkitAudioContext;
const can = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && Ctx);
let ctx = null, clip = null, playing = null, now = null;
const tell = n => dispatchEvent(new Event(n));

// Resolves { heard } when it stops; rejects when there is no microphone or it was not allowed. onLevel gets 0..1.
async function record(onLevel = () => {}) {
  hush(); clip = null; ctx = ctx || new Ctx(); if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const job = now = { stop() { job.early = true; } };
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
  const release = () => stream.getTracks().forEach(t => t.stop());
  if (job.early) { release(); return { heard: false }; } // left the page while the permission question was open
  tell('voicestart');
  return new Promise((done, fail) => {
    let rec, timer, src; const parts = [], end = () => { clearInterval(timer); if (src) src.disconnect(); release(); now = null; tell('voiceend'); };
    try {
      rec = new MediaRecorder(stream); const an = ctx.createAnalyser(); an.fftSize = 1024; src = ctx.createMediaStreamSource(stream); src.connect(an);
      const buf = new Uint8Array(an.fftSize), t0 = performance.now(); let heard = false, last = t0;
      job.stop = () => { if (rec.state !== 'inactive') rec.stop(); };
      rec.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      rec.onerror = () => { end(); fail(new Error('recording failed')); };
      rec.onstop = () => { end(); clip = parts.length ? new Blob(parts, { type: rec.mimeType }) : null; done({ heard: heard && !!clip }); };
      rec.start();
      timer = setInterval(() => {
        an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; const level = Math.sqrt(s / buf.length) / 128, t = performance.now();
        onLevel(Math.min(1, level * 6)); if (level > LOUD) { heard = true; last = t; }
        if (t - t0 > MAX || (heard && t - last > QUIET)) job.stop();
      }, 60);
    } catch (e) { end(); fail(e); }
  });
}
function hush() { if (playing) { const p = playing; playing = null; p.stop(); } if (window.speechSynthesis) speechSynthesis.cancel(); }
function stop() { hush(); if (now) now.stop(); clip = null; } // leaving the page
function play() { // the recording, back
  if (!clip) return Promise.resolve(false); hush();
  return new Promise(done => {
    const url = URL.createObjectURL(clip), a = new Audio(url); let over = false;
    const end = ok => { if (over) return; over = true; a.pause(); URL.revokeObjectURL(url); if (playing === me) playing = null; tell('voiceend'); done(ok); }, me = { stop: () => end(false) };
    playing = me; tell('voicestart'); a.onended = () => end(true); a.onerror = () => end(false); a.play().catch(() => end(false));
  });
}
function model(text) { // the device's own voice, to copy
  if (!window.speechSynthesis) return; hush(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .85; u.onend = u.onerror = () => tell('voiceend'); tell('voicestart'); speechSynthesis.speak(u);
}
const finish = () => { if (now) now.stop(); }; // done talking: keep the recording
return { can, record, finish, play, model, stop };
})();
