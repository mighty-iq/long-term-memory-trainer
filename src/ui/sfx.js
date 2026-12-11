// Sound effects (v1.1; CONTRACTS-3 §3; R7 §3 and §5.1): synthesised in Web Audio, no recorded assets. Every note sits in
// one major pentatonic scale, so any sequence sounds consonant: kalimba-like plucks for right answers and the block
// melody, a small bell for recalls across three weeks or more, a two-note chime when an item comes back by itself for the
// first time, a soft resolve at a block's end, a short motif at the session finale. Effects in a trial last ≤ 250 ms.
// Speech comes first: nothing starts while a Japanese clip plays (M.audio.busy()), and if a clip starts under an effect
// the effects bus ducks by 12 dB until it ends. Own volume (settings.sfx, 0–1), the block melody can be switched off
// (settings.melody), and a 12 ms vibration marks success where the browser has the Vibration API (settings.haptics; not
// iPhone Safari). Callers only call it on success: a miss or "I don't know" makes no sound. M.sfx.log keeps the last
// events for tests and the playtest report.
(function (M) { 'use strict';
  var SCALE = [0, 2, 4, 7, 9], BASE = 523.25; // C5 major pentatonic
  // Block phrases: each right answer plays the next note; a miss plays nothing and never resets the phrase.
  var PHRASES = [[0, 1, 2, 3, 4, 3, 2, 4, 5, 7, 6, 5], [2, 1, 0, 1, 2, 4, 3, 2, 3, 5, 4, 5], [4, 3, 2, 0, 1, 2, 3, 4, 6, 5, 4, 5], [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7]];
  var ctx = null, bus = null, duck = null, LOG_MAX = 120;
  var log = [], phraseN = 0, step = 0, unsub = null;

  function settings() { try { return M.store && M.store.state ? M.store.settings() : {}; } catch (e) { return {}; } }
  function vol() { var v = settings().sfx; return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.6; }
  function busy() { try { return !!(M.audio && M.audio.busy && M.audio.busy()); } catch (e) { return false; } }
  function stamp() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function note(kind, played, extra) {
    log.push(Object.assign({ t: stamp(), kind: kind, played: played, speech: busy() }, extra || {}));
    if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
  }
  function context() {
    if (ctx) return ctx;
    var c = null;
    try { c = M.audio && M.audio.context ? M.audio.context() : null; } catch (e) { c = null; }
    if (!c) {
      var C = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!C) return null;
      try { c = new C(); } catch (e) { return null; }
    }
    ctx = c;
    try {
      duck = c.createGain(); duck.gain.value = 1; duck.connect(c.destination);
      bus = c.createGain(); bus.gain.value = 1; bus.connect(duck);
    } catch (e) { ctx = null; return null; }
    if (!unsub && M.audio && typeof M.audio.onState === 'function') {
      unsub = M.audio.onState(function (st) {
        if (!duck) return;
        try {
          var t = ctx.currentTime;
          duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(duck.gain.value, t);
          duck.gain.linearRampToValueAtTime(st === 'start' ? 0.25 : 1, t + (st === 'start' ? 0.03 : 0.15));
        } catch (e) { /* ducking is best effort */ }
      });
    }
    return ctx;
  }
  function freq(s) { var oct = Math.floor(s / 5), i = ((s % 5) + 5) % 5; return BASE * Math.pow(2, oct + SCALE[i] / 12); }
  // One voice: 'pluck' (sine with a quiet octave, fast decay), 'bell' (inharmonic partials, longer tail), 'soft' (melody).
  function voice(kind, f, t0, g, dur) {
    var parts = kind === 'bell' ? [[1, 1], [2.76, 0.35], [5.4, 0.12]] : kind === 'soft' ? [[1, 1], [2, 0.12]] : [[1, 1], [2, 0.25], [3, 0.06]];
    parts.forEach(function (p) {
      var o = ctx.createOscillator(), a = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * p[0];
      a.gain.setValueAtTime(0.0001, t0);
      a.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * p[1]), t0 + 0.006);
      a.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(a); a.connect(bus);
      o.start(t0); o.stop(t0 + dur + 0.02);
    });
  }
  // play(kind, [[step, delayMs, durMs]], gain) → true when it sounded
  function play(kind, steps, gain) {
    if (vol() <= 0) { note(kind, false, { why: 'muted' }); return false; }
    if (busy()) { note(kind, false, { why: 'speech' }); return false; }
    var c = context();
    if (!c) { note(kind, false, { why: 'no-audio' }); return false; }
    try {
      if (c.state === 'suspended' && c.resume) c.resume().catch(function () {});
      var t = c.currentTime + 0.01, g = vol() * (gain || 0.4);
      steps.forEach(function (s) { voice(s[3] || kind, freq(s[0]), t + (s[1] || 0) / 1000, g, (s[2] || 200) / 1000); });
      note(kind, true);
      return true;
    } catch (e) { note(kind, false, { why: 'error' }); return false; }
  }
  function buzz(ms) {
    if (settings().haptics === false) return false;
    try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') { navigator.vibrate(Math.min(15, ms || 12)); note('buzz', true); return true; } } catch (e) { /* not supported */ }
    return false;
  }

  // ---- what the game layer plays ----
  // The answer sound for a right answer, by tier (1 right; 2 after a week; 3 after three weeks; 4 came back by itself).
  function success(tier, melodyOn) {
    var sounded;
    if (melodyOn && settings().melody !== false) {
      var p = PHRASES[phraseN % PHRASES.length], s = p[Math.min(step, p.length - 1)] + (step >= p.length ? 5 : 0);
      var steps = [[s, 0, 220, 'soft']];
      if (tier >= 2) steps.push([s + 5, 30, 200, 'soft']);
      if (tier === 3) steps.push([s + 7, 60, 250, 'bell']);
      if (tier === 4) steps.push([s + 2, 70, 230, 'pluck'], [s + 7, 140, 240, 'bell']);
      sounded = play('melody', steps, 0.32 + 0.04 * tier);
      if (sounded || !busy()) step++; // a note held back by speech keeps its place in the phrase
    } else {
      var base = [[5, 0, 180]];
      if (tier >= 2) base.push([10, 25, 200]);
      if (tier === 3) base.push([12, 50, 250, 'bell']);
      if (tier === 4) base.push([7, 60, 220], [12, 120, 240, 'bell']);
      sounded = play('pop', base, 0.3);
    }
    buzz(12);
    return sounded;
  }
  // The phrase resolves at a block's end (richer after long-gap recalls), then the next block starts a new phrase.
  function resolve(rich) {
    var ok = settings().melody !== false && step > 0 ? play('resolve', [[0, 0, 260, 'soft'], [2, 90, 260, 'soft'], [5, 180, rich ? 420 : 320, rich ? 'bell' : 'soft']], 0.34) : false;
    newPhrase();
    return ok;
  }
  function newPhrase() { phraseN++; step = 0; }
  function reset() { phraseN = 0; step = 0; }
  function tick(i) { return play('tick', [[5 + (i % 8), 0, 70]], 0.16); }
  function chime() { return play('chime', [[7, 0, 240], [12, 90, 320, 'bell']], 0.3); }
  function card(rare) { return play('card', rare ? [[5, 0, 200], [9, 90, 220], [12, 180, 420, 'bell']] : [[7, 0, 200], [10, 90, 260]], 0.3); }
  function motif() { return play('motif', [[0, 0, 220], [2, 140, 220], [4, 280, 220], [5, 420, 520, 'bell']], 0.32); }

  M.sfx = { SCALE: SCALE, PHRASES: PHRASES, freq: freq, play: play, buzz: buzz, success: success, resolve: resolve, newPhrase: newPhrase, reset: reset,
    tick: tick, chime: chime, card: card, motif: motif, busy: busy, log: log, state: function () { return { phrase: phraseN, step: step }; } };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
