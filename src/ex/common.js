// Shared helpers for the exercises (kana, meet, recall, placement): device and romaji-help checks, Japanese words
// with readings, the furigana policy, audio in the context's voice, captions and play buttons, content lookups,
// tutorial flags, and the per-word record of First-meeting answers (state.game['meet:<itemId>']).
(function (M) { 'use strict';
  var DAY = 86400000, FADE_DAYS = 7;
  var KANA_RE = /[ぁ-ゖァ-ヺー]/;

  function state() { return (M.store && M.store.state) || { items: {}, sessions: [], runs: {}, flags: {}, game: {}, profile: { settings: {} } }; }
  function settings() { var p = state().profile; return (p && p.settings) || {}; }
  function touch() { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }

  // The player's first day of practice: the earliest session, running session or item record (now if none).
  function firstDay(now) {
    var st = state(), t = now, k;
    (st.sessions || []).forEach(function (s) { if (s && typeof s.start === 'number' && s.start < t) t = s.start; });
    var runs = st.runs || {};
    for (k in runs) { var r = runs[k]; if (r && typeof r.start === 'number' && r.start < t) t = r.start; }
    var items = st.items || {};
    for (k in items) { var f = items[k] && items[k].first; if (typeof f === 'number' && f < t) t = f; }
    return t;
  }
  // Romaji help (Settings): 'on' always, 'off' never, 'fade' during the player's first 7 days of practice.
  function crutch(now) {
    now = now || Date.now();
    var m = settings().romaji || 'fade';
    if (m === 'on') return true;
    if (m === 'off') return false;
    return now - firstDay(now) < FADE_DAYS * DAY;
  }

  // Lemma split into runs for ruby: kana shared at both ends stay plain (食べる → 食[た]べる, お茶 → お茶[ちゃ]).
  function runs(lemma, kana) {
    lemma = String(lemma || ''); kana = String(kana || '');
    if (!lemma || lemma === kana || !kana) return [{ t: lemma || kana }];
    var L = Array.from(lemma), K = Array.from(kana), a = 0, b = 0;
    while (a < L.length - 1 && a < K.length - 1 && L[a] === K[a] && KANA_RE.test(L[a])) a++;
    while (b < L.length - a - 1 && b < K.length - a - 1 && L[L.length - 1 - b] === K[K.length - 1 - b] && KANA_RE.test(L[L.length - 1 - b])) b++;
    var out = [];
    if (a) out.push({ t: L.slice(0, a).join('') });
    out.push({ t: L.slice(a, L.length - b).join(''), r: K.slice(a, K.length - b).join('') });
    if (b) out.push({ t: L.slice(L.length - b).join('') });
    return out;
  }
  // A word as Japanese text, with its reading as ruby over the kanji (furigana 'show' | 'hide').
  function word(item, o) {
    o = o || {};
    var h = M.ui.h, el = h('span' + (o.cls ? '.' + o.cls : ''), { lang: 'ja' });
    runs(item.lemma || item.kana, item.kana).forEach(function (p) {
      if (p.r && o.furigana !== 'hide') el.appendChild(h('ruby', p.t, h('rp', '('), h('rt', p.r), h('rp', ')')));
      else el.appendChild(document.createTextNode(p.t));
    });
    return el;
  }
  function hasKanji(item) { return !!item && !!item.lemma && item.lemma !== item.kana && /[一-鿿々]/.test(item.lemma); }

  // Furigana for a sentence part: always on while a word's reading is untaught, on tap while it is being learned,
  // hidden once secured (PLAN §4, O2). The target of a reading trial is always hidden.
  function readMode(wordId) {
    if (!wordId) return 'show';
    var rec = (state().items || {})[wordId + '#read'];
    if (!rec) return 'show';
    var tz = new Date().getTimezoneOffset();
    var sec = M.storeSchema && M.storeSchema.isSecured ? M.storeSchema.isSecured(rec, tz) : false;
    return sec ? 'hide' : 'tap';
  }
  function furigana(t) {
    return function (part) {
      if (t && t.facet === 'read' && part.w && part.w === t.itemId) return 'hide';
      return readMode(part.w);
    };
  }

  // Audio in the context's voice: the '@hi' variant where one was rendered (words), and the speaking rate.
  function voiceKey(base, voice) { return base ? base + (voice && voice.hi ? '@hi' : '') : null; }
  function play(host, base, voice) {
    var key = voiceKey(base, voice);
    if (!key || !host || !host.audio) return Promise.resolve(false);
    return host.audio.play(key, { rate: voice && voice.rate > 0 ? voice.rate : 1 });
  }
  // A small play button that never counts as an answer (data-rt-ignore).
  function playBtn(label, fn, o) {
    o = o || {};
    var b = M.ui.button(label, function (ev) { fn(ev); }, { cls: 'small ex-play' + (o.cls ? ' ' + o.cls : ''), aria: o.aria || null, data: o.data || null });
    b.setAttribute('data-rt-ignore', '1');
    return b;
  }
  function caption(text) { return M.ui.h('p.ex-cap', { role: 'note' }, text); }
  function ask(text) { return M.ui.h('p.ex-ask', text); }

  // Content lookups (indexed once per content object).
  var cache = new WeakMap();
  function ix(content) {
    var c = cache.get(content);
    if (!c) {
      c = { byId: {}, sent: {}, kanji: {}, kanaByCh: {} };
      (content.words || []).forEach(function (w) { c.byId[w.id] = w; });
      (content.kana || []).forEach(function (k) { c.byId[k.id] = k; c.kanaByCh[k.script + k.ch] = k; });
      (content.sents || []).forEach(function (s) { c.sent[s.id] = s; });
      (content.kanji || []).forEach(function (k) { c.kanji[k.ch] = k; });
      cache.set(content, c);
    }
    return c;
  }
  function byId(content, id) { return ix(content).byId[id] || null; }
  function sent(content, id) {
    if (!id) return null;
    var s = ix(content).sent[id];
    if (!s && String(id).indexOf('sl:') === 0 && M.contexts && M.contexts.sentence) s = M.contexts.sentence(content, id);
    return s || null;
  }
  function kanji(content, ch) { return ix(content).kanji[ch] || null; }
  function has(key) { return !!(state().items || {})[key]; }
  function metWords(content, except) {
    return (content.words || []).filter(function (w) { return w.id !== except && has(w.id + '#mean'); });
  }
  function metKana(content, script, except) {
    return (content.kana || []).filter(function (k) { return k.script === script && k.id !== except && k.audio && has(k.id + '#kana'); });
  }
  function shuffle(rng, arr) {
    var a = arr.slice(), r = rng && rng.int ? function (n) { return rng.int(n); } : function (n) { return Math.floor(Math.random() * n); };
    for (var i = a.length - 1; i > 0; i--) { var j = r(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // A slot for a practice answer that differs from the slots in `avoid` (when there is room).
  function slot(rng, n, avoid) {
    var free = []; for (var i = 0; i < n; i++) if ((avoid || []).indexOf(i) < 0) free.push(i);
    if (!free.length) for (var j = 0; j < n; j++) free.push(j);
    return free[rng && rng.int ? rng.int(free.length) : Math.floor(Math.random() * free.length)];
  }

  // Tutorial flags (stored with the next save, never in the middle of a trial).
  function seen(name) { return !!(M.store && M.store.hasFlag && M.store.hasFlag('ex:' + name)); }
  function mark(name) { if (M.store && M.store.flag && !seen(name)) M.store.flag('ex:' + name, true); }

  // First meeting answers, one record per word (merged across tabs by key, newest upd wins).
  function logMeet(itemId, data) {
    var st = M.store && M.store.state;
    if (!st) return;
    st.game = st.game || {};
    var now = Date.now(), prev = st.game['meet:' + itemId] || {};
    st.game['meet:' + itemId] = Object.assign({}, prev, data, { at: prev.at || now, upd: now });
  }
  // Option sets with long labels keep two columns on sideways phones (three narrow columns would wrap them).
  function longOpts(grid, options) {
    if (!grid || !options) return grid;
    var long = options.some(function (o) { var t = String(typeof o === 'object' && o ? o.text : o); return M.ui.isJa(t) ? Array.from(t).length > 3 : t.length > 9; });
    if (long) grid.classList.add('ex-long');
    return grid;
  }
  // The answer clock for timed trials: a sentence that says the window and the rule, and a bar that shrinks in plain
  // steps (no easing, no animation; one step per second when the player asks for reduced motion). stop() when answered.
  if (M.exStyle && M.exStyle.more) M.exStyle.more('clock', [
    '.ex-clock { display: flex; flex-direction: column; gap: 4px; align-items: center; margin: 0; }',
    '.ex-clock p { margin: 0; text-align: center; font-size: 14px; color: var(--ink-2); }',
    '.ex-clock-bar { width: min(320px, 90%); height: 8px; border: 1.5px solid var(--ink); border-radius: 2px; background: var(--paper); overflow: hidden; }',
    '.ex-clock-bar i { display: block; height: 100%; background: var(--ink-2); }',
    '@media (orientation: landscape) and (max-height: 520px) { .ex-clock p { font-size: 13px; } .ex-clock-bar { height: 6px; } }'].join('\n'));
  function clockBar(deadline) {
    var h = M.ui.h, fill = h('i'), t0 = Date.now(), timer = null;
    var reduced = false;
    try { reduced = !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { /* keep false */ }
    var el = h('div.ex-clock', { data: { clock: String(deadline) } },
      h('p', 'You have ' + (Math.round(deadline / 100) / 10) + ' s to answer. A late tap counts as a miss.'),
      h('div.ex-clock-bar', { 'aria-hidden': 'true' }, fill));
    function tick() {
      var left = Math.max(0, 1 - (Date.now() - t0) / deadline);
      fill.style.width = Math.round(left * 100) + '%';
      if (left <= 0) stop();
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    tick();
    timer = setInterval(tick, reduced ? 1000 : 250);
    return { el: el, stop: stop };
  }
  // Focus a control once the trial is on screen (skipped where the frame forbids it).
  function focusSoon(el) { setTimeout(function () { if (el && el.isConnected) M.ui.focus(el); }, 0); }

  M.exu = Object.assign(M.exu || {}, { DAY: DAY, FADE_DAYS: FADE_DAYS, touch: touch, crutch: crutch, firstDay: firstDay, runs: runs, word: word, hasKanji: hasKanji,
    furigana: furigana, readMode: readMode, voiceKey: voiceKey, play: play, playBtn: playBtn, caption: caption, ask: ask,
    byId: byId, sent: sent, kanji: kanji, metWords: metWords, metKana: metKana, shuffle: shuffle, slot: slot,
    seen: seen, mark: mark, logMeet: logMeet, focusSoon: focusSoon, state: state, longOpts: longOpts, clockBar: clockBar });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
