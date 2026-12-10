// Audio: Web Audio only (no speech synthesis), unlocked by the first tap or key, clips decoded from the base64 MP3s
// that audio packs put in M.audioData, decoded buffers kept in a small LRU cache. play() never throws or rejects.
// Lazy packs (Pages build, CONTRACTS-2 §6): ensure(keys) loads the packs those clips live in (pack name → path in
// MACHI_BUILD.audioLazy; empty in the single file, which carries every pack inline) before a set starts, never
// mid-set; has(key) is the one availability check for every draw. keysFor() lists what a session may draw on.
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
  // Playback state for other modules (the shared music/effects layer ducks or waits while a clip plays).
  var listeners = [], playing = false;
  function emit(st, key) {
    listeners.slice().forEach(function (fn) { try { fn(st, key); } catch (e) { /* a listener must not break playback */ } });
  }
  function begin(key) { if (!playing) { playing = true; emit('start', key); } }
  function finish(key) { if (playing) { playing = false; emit('end', key); } }
  // M.audio.onState(fn) -> unsubscribe; fn('start' | 'end', clipKey). 'end' also fires when a clip is stopped or fails.
  function onState(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  // M.audio.busy() -> true from the moment play() is called until the clip has ended, stopped or failed.
  function busy() { return playing; }
  // M.audio.context() -> the shared AudioContext (created on demand, null where Web Audio is missing).
  function context() { return ensure(); }
  function stop() {
    if (pend) { var pp = pend; pend = null; pp.resolve(false); } // a clip waiting for a deferral window is dropped too
    playToken++;
    if (cur) { try { cur.onended = null; cur.stop(0); } catch (e) { /* already stopped */ } cur = null; }
    finish('');
  }
  // ---- deferral (v1.1, review S6): on a right answer the runner opens a short window (M.audio.defer(ms)) so the answer
  // pop and the melody note sound before the exercise replays the answer's clip. A clip still playing when the window
  // opens ends there (the replay would have cut it anyway), so busy() is false in the window; a play() asked for inside it
  // waits and starts when it ends (the latest request wins). The window belongs to the trial on screen: when that trial has
  // left (the player moved on), the waiting clip is dropped and a new trial's own clip plays at once. stop() drops it too.
  var deferUntil = 0, deferTimer = null, pend = null, deferEl = null;
  function nowMs() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function closeWindow() { clearTimeout(deferTimer); deferTimer = null; deferUntil = 0; var el = deferEl; deferEl = null; return el; }
  function flushDeferred() {
    var el = closeWindow(), p = pend;
    pend = null;
    if (!p) return;
    if (el && !el.isConnected) { p.resolve(false); return; }
    playNow(p.key, p.opts).then(p.resolve, function () { p.resolve(false); });
  }
  function trialOnScreen() { return typeof document !== 'undefined' && document.querySelector ? document.querySelector('.trial') : null; }
  // the window was opened for a trial that is no longer the one on screen
  function windowLeft() { return !!deferEl && (!deferEl.isConnected || deferEl !== trialOnScreen()); }
  function dropWindow() { var old = pend; pend = null; closeWindow(); if (old) old.resolve(false); }
  function defer(ms) {
    if (deferUntil && windowLeft()) dropWindow(); // a window left over from the trial before: it ends with its clip
    var until = nowMs() + Math.max(0, +ms || 0);
    if (until <= deferUntil) return;
    if (playing && !pend) { playToken++; if (cur) { try { cur.onended = null; cur.stop(0); } catch (e) { /* already stopped */ } cur = null; } finish(''); }
    if (!deferUntil) deferEl = trialOnScreen();
    deferUntil = until;
    clearTimeout(deferTimer);
    deferTimer = setTimeout(flushDeferred, Math.max(0, Math.ceil(deferUntil - nowMs())));
  }
  // open from defer() until its timer ends it (the clock is not consulted, so a shifted test clock cannot end it early)
  function deferring() { return deferUntil > 0; }
  // release(): the window ends now (no effect is coming): the waiting clip plays at once
  function release() { if (deferUntil) flushDeferred(); }
  // play(key, { rate }) -> Promise<boolean>: true when the clip played to its end.
  function play(key, opts) {
    if (deferring()) {
      if (windowLeft()) { dropWindow(); return playNow(key, opts); }
      if (pend) pend.resolve(false);
      return new Promise(function (resolve) { pend = { key: key, opts: opts, resolve: resolve }; });
    }
    return playNow(key, opts);
  }
  function playNow(key, opts) {
    opts = opts || {};
    if (M.ui && M.ui.captions) { try { M.ui.captions.show(String(key || '')); } catch (e) { /* captions are optional */ } }
    var d = dataFor(String(key || ''));
    if (!d) return Promise.resolve(false);
    var c = ensure();
    if (!c) return Promise.resolve(false);
    if (c.state === 'suspended' && c.resume) { try { c.resume().catch(function () {}); } catch (e) { /* ignore */ } }
    stop();
    var token = playToken, pkey = String(key);
    begin(pkey);
    return decode(d.key, d.b64).then(function (buf) {
      if (!buf || token !== playToken) { if (token === playToken) finish(pkey); return false; }
      return new Promise(function (resolve) {
        try {
          var s = c.createBufferSource();
          s.buffer = buf;
          var rate = opts.rate > 0 ? opts.rate : 1;
          if (s.playbackRate) s.playbackRate.value = rate;
          s.connect(c.destination);
          s.onended = function () { if (cur === s) cur = null; if (token === playToken) finish(pkey); resolve(true); };
          cur = s;
          s.start(0);
          setTimeout(function () { if (token === playToken) finish(pkey); resolve(false); }, Math.ceil(buf.duration / rate * 1000) + 1500);
        } catch (e) { if (token === playToken) finish(pkey); resolve(false); }
      });
    }, function () { if (token === playToken) finish(pkey); return false; });
  }
  // ---- lazy packs ----
  var packs = {}; // name -> { st: 'loading'|'loaded'|'failed', p }
  function lazyMap() { var B = typeof window !== 'undefined' ? window.MACHI_BUILD : null; return (B && B.audioLazy) || {}; }
  function packOf(key) { var ix = M.content && M.content.audioIndex; return ix ? ix[key] || ix[base(key)] || null : null; }
  function loadPack(name) {
    var path = lazyMap()[name];
    if (!path || typeof document === 'undefined') return Promise.resolve(false);
    if (packs[name] && packs[name].st !== 'failed') return packs[name].p;
    var rec = packs[name] = { st: 'loading', p: null };
    rec.p = new Promise(function (resolve) {
      var s = document.createElement('script'), settled = false;
      var done = function (ok) { if (settled) return; settled = true; rec.st = ok ? 'loaded' : 'failed'; resolve(ok); };
      s.src = path; s.async = true;
      s.onload = function () { done(true); };
      s.onerror = function () { done(false); if (M.errors) M.errors.add('audio', 'pack not loaded: ' + name); };
      setTimeout(function () { done(false); }, 45000);
      (document.head || document.documentElement).appendChild(s);
    });
    return rec.p;
  }
  // M.audio.ensure(keys) -> Promise<{ loaded, failed }>, never rejects (named ensurePacks here: ensure() makes the context)
  function ensurePacks(keys) {
    var lazy = lazyMap(), need = {};
    (keys || []).forEach(function (k) { k = String(k || ''); if (!k || dataFor(k)) return; var pk = packOf(k); if (pk && lazy[pk]) need[pk] = 1; });
    var names = Object.keys(need);
    if (!names.length) return Promise.resolve({ loaded: 0, failed: 0 });
    return Promise.all(names.map(loadPack)).then(function (r) {
      var ok = r.filter(Boolean).length;
      return { loaded: ok, failed: r.length - ok };
    }, function () { return { loaded: 0, failed: names.length }; });
  }
  // Clips a session may draw on: words met and the next 40 in teaching order (with their sentences), kana, Ear pairs,
  // stories up to one band past the player's, plus whatever the plan's segments declare (engine.audioKeys()).
  function keysFor(state, content, engine) {
    var out = [], seen = {}, met = {}, maxBand = 1, next = 0, sents = {};
    var add = function (k) { if (k && !seen[k]) { seen[k] = 1; out.push(k); } };
    content = content || {};
    for (var key in (state && state.items) || {}) met[key.slice(0, key.lastIndexOf('#'))] = 1;
    (content.sents || []).forEach(function (s) { sents[s.id] = s; });
    (content.kana || []).forEach(function (k) { add(k.audio); });
    (content.words || []).forEach(function (w) {
      if (met[w.id]) maxBand = Math.max(maxBand, w.band || 1);
      else if (next++ >= 40) return;
      add(w.audio);
      (w.sents || []).forEach(function (id) { var s = sents[id]; if (s) add(s.audio); });
    });
    (content.ear || []).forEach(function (e) { add(e.a && e.a.audio); add(e.b && e.b.audio); });
    (content.stories || []).forEach(function (st) { if ((st.band || 1) <= maxBand + 1) (st.lines || []).forEach(function (l) { add(l.audio); }); });
    if (engine && typeof engine.audioKeys === 'function') { try { (engine.audioKeys() || []).forEach(add); } catch (e) { /* a segment's list is optional */ } }
    return out;
  }
  function preload(keys) {
    (keys || []).forEach(function (k) { var d = dataFor(String(k || '')); if (d && ctx) decode(d.key, d.b64); });
  }
  function state() { return { ctx: !!ctx, state: ctx ? ctx.state : 'none', unlocked: unlocked, clips: Object.keys(M.audioData || {}).length, cached: cache.size,
    packs: Object.keys(packs).map(function (n) { return n + ':' + packs[n].st; }) }; }

  M.audio = { unlock: unlock, installUnlock: installUnlock, play: play, stop: stop, has: has, preload: preload, state: state, ensure: ensurePacks, keysFor: keysFor, packOf: packOf,
    context: context, busy: busy, onState: onState, defer: defer, deferring: deferring, release: release };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
