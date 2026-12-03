// Audio: Web Audio only (no speech synthesis), unlocked by the first tap or key, clips decoded from the base64 MP3s
// that audio packs put in M.audioData, decoded buffers kept in a small LRU cache. play() never throws or rejects.
(function (M) { 'use strict';
  var MAX_CACHE = 64;
  var ctx = null, unlocked = false, cache = new Map(), pending = {}, cur = null, playToken = 0;

  function Ctx() { return typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null; }
  function ensure() {
    if (ctx) return ctx;
    var C = Ctx();
    if (!C) return null;
    try { ctx = new C(); } catch (e) { ctx = null; }
    return ctx;
  }
  function unlock() {
    var c = ensure();
    if (!c) return false;
    try {
      if (c.state === 'suspended' && c.resume) c.resume().catch(function () {});
      var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
      s.buffer = b; s.connect(c.destination); s.start(0);
      unlocked = true;
    } catch (e) { /* try again on the next gesture */ }
    return unlocked;
  }
  function installUnlock() {
    if (typeof document === 'undefined') return;
    var fn = function () { if (unlock()) { document.removeEventListener('pointerdown', fn, true); document.removeEventListener('keydown', fn, true); } };
    document.addEventListener('pointerdown', fn, true);
    document.addEventListener('keydown', fn, true);
  }
  function base(key) { var i = key.indexOf('@'); return i > 0 ? key.slice(0, i) : key; }
  function dataFor(key) {
    var d = M.audioData || {};
    if (d[key]) return { key: key, b64: d[key], fallback: false };
    var b = base(key);
    if (b !== key && d[b]) return { key: b, b64: d[b], fallback: true };
    return null;
  }
  function has(key) { return !!dataFor(String(key || '')); }
  function b64ToBuf(s) {
    var i = s.indexOf('base64,');
    if (i >= 0) s = s.slice(i + 7);
    var bin = atob(s), n = bin.length, u = new Uint8Array(n);
    for (var j = 0; j < n; j++) u[j] = bin.charCodeAt(j);
    return u.buffer;
  }
  function remember(key, buf) {
    cache.delete(key); cache.set(key, buf);
    while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
  }
  function decode(key, b64) {
    if (cache.has(key)) { var b = cache.get(key); remember(key, b); return Promise.resolve(b); }
    if (pending[key]) return pending[key];
    var c = ensure();
    if (!c) return Promise.resolve(null);
    pending[key] = new Promise(function (resolve) {
      var settled = false;
      var ok = function (buf) { if (settled) return; settled = true; delete pending[key]; if (buf) remember(key, buf); resolve(buf || null); };
      var bad = function () { if (settled) return; settled = true; delete pending[key]; resolve(null); };
      try {
        var p = c.decodeAudioData(b64ToBuf(b64), ok, bad);
        if (p && typeof p.then === 'function') p.then(ok, bad);
      } catch (e) { bad(); }
    });
    return pending[key];
  }
  function stop() {
    playToken++;
    if (cur) { try { cur.onended = null; cur.stop(0); } catch (e) { /* already stopped */ } cur = null; }
  }
  // play(key, { rate }) -> Promise<boolean>: true when the clip played to its end.
  function play(key, opts) {
    opts = opts || {};
    var d = dataFor(String(key || ''));
    if (!d) return Promise.resolve(false);
    var c = ensure();
    if (!c) return Promise.resolve(false);
    if (c.state === 'suspended' && c.resume) { try { c.resume().catch(function () {}); } catch (e) { /* ignore */ } }
    stop();
    var token = playToken;
    return decode(d.key, d.b64).then(function (buf) {
      if (!buf || token !== playToken) return false;
      return new Promise(function (resolve) {
        try {
          var s = c.createBufferSource();
          s.buffer = buf;
          var rate = opts.rate > 0 ? opts.rate : 1;
          if (s.playbackRate) s.playbackRate.value = rate;
          s.connect(c.destination);
          s.onended = function () { if (cur === s) cur = null; resolve(true); };
          cur = s;
          s.start(0);
          setTimeout(function () { resolve(false); }, Math.ceil(buf.duration / rate * 1000) + 1500);
        } catch (e) { resolve(false); }
      });
    }, function () { return false; });
  }
  function preload(keys) {
    (keys || []).forEach(function (k) { var d = dataFor(String(k || '')); if (d && ctx) decode(d.key, d.b64); });
  }
  function state() { return { ctx: !!ctx, state: ctx ? ctx.state : 'none', unlocked: unlocked, clips: Object.keys(M.audioData || {}).length, cached: cache.size }; }

  M.audio = { unlock: unlock, installUnlock: installUnlock, play: play, stop: stop, has: has, preload: preload, state: state };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
