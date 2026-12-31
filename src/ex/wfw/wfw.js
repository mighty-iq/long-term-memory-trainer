// Word for word (exercise 'wfw'; PLAN-v2.1 §3; CONTRACTS-6 §4). One trial = one step of a rehearsal, dealt by the engine:
// two cards, a look at a line (or hearing it), telling a line back after others, a knock, the line for next time, setup.
// The steps live in look.js, tell.js, quick-check.js, feedback.js, repair.js, cards.js and knock.js, all drawn in the one
// frame of frame.js. The outcome goes to t.out (the segment reads it) and every trial ends with skipFeedback.
// The v2.0 steps keep working in the same clothes: new (the Shelf: a look and the tell at once), review and recital, cold,
// and the Weekly Cup's lines (first letters only, the same for everyone).
(function (M) { 'use strict';
  function T() { return M.exWfwCopy; }
  var MODES = { en: ['letters', 'type'], ja: ['tiles', 'type'] };
  var TELL = { minute: 1, last: 1, again: 1, over: 1, three: 1, week: 1, cold: 1, far: 1, held: 1, held7: 1, twin7: 1, open: 1, later: 1, review: 1 };

  // the player's way of answering, per language; v2.0's "say" reads as the default way
  function profW() { var st = M.store && M.store.state; return (st && st.profile && st.profile.wfw) || {}; }
  function fallback(lang) { return lang === 'ja' ? 'tiles' : M.exu && M.exu.touch() ? 'letters' : 'type'; }
  function stored(lang) { var m = profW().mode && profW().mode[lang]; return m && (MODES[lang] || MODES.en).indexOf(m) >= 0 ? m : null; }
  function pref(lang) { return stored(lang) || fallback(lang); }
  function setPref(lang, m) { var st = M.store && M.store.state; if (!st || !M.wfw) return; var w = M.wfw.prof(st); w.mode = w.mode || {}; w.mode[lang] = m; w.upd = Date.now(); }

  // rehearsals so far (the explaining line above the slots goes after a few)
  function rehearsals() { return profW().reh || 0; }

  function render(t, host) {
    var F = null, p = null, ended = false;
    function end(out, res) {
      if (ended) return; ended = true;
      if (F) F.destroy();
      t.out = out;
      host.done(res || { correct: true, skipFeedback: true, rtMs: null });
    }
    function endTell(out) { var f = out.first || { share: 0 }; end(out, { correct: !!out.right, near: !out.right && !out.idk && f.share >= 0.6, idk: !!out.idk, skipFeedback: true, rtMs: null }); }
    var tut = t.tut ? T().tut[t.tut] : null, o = { coach: tut, tz: new Date().getTimezoneOffset(), v1: false, repair: true, preview: true };
    var step = t.step;
    M.exWfw._cur = { step: step, ask: t.ask || null, stage: step, strip: t.strip || null, tut: t.tut || null };
    if (step === 'cards' || step === 'pocket' || step === 'setup' || step === 'knock') {
      F = M.exWfwFrame.frame(host, t);
      if (step === 'cards') M.exWfwCards.cards(F, t, host, o, end);
      else if (step === 'pocket') M.exWfwCards.pocket(F, t, host, o, end);
      else if (step === 'setup') M.exWfwCards.setup(F, t, host, o, end);
      else M.exWfwKnock.knock(F, t, host, o, end);
      host.restamp();
      return;
    }
    p = t.passage || M.wfw.passage(host.content, t.pid); // the Cup's and the Shelf's lines travel with their trial
    if (!p) { t.out = { skipped: true }; host.done({ correct: false, skipFeedback: true, rtMs: null }); return; }
    // test hook: what is being asked (read by tests/e2e/ex_common.py)
    Object.assign(M.exWfw._cur, { pid: p.id, text: p.text, words: p.words, lang: p.lang, practice: false, hard: (step === 'cup' ? [] : p.hard || []).slice(), size: p.size || null, cue: 4, gist: null, right: null, shown: false,
      chunks: M.wfw.chunkWordsOf(p).map(function (ws) { return ws.join(p.lang === 'ja' ? '' : ' '); }), kana: p.lang === 'ja' ? p.toks.map(function (x) { return x.kana; }).join('') : null, audio: t.audio || p.audioKey || null });
    F = M.exWfwFrame.frame(host, t);
    if (TELL[step] || step === 'new' || step === 'cup') {
      if (step !== 'cup' && !stored(p.lang)) setPref(p.lang, fallback(p.lang)); // the engine plans with the way he answers
    }
    if (step === 'look') {
      o.v1 = !!t.v1; // an idea of the Shelf, read before it is told back (step later): the Shelf has no "I knew this one"
      M.exWfwLook.look(F, t, p, host, o, function (out) { end(out); });
    } else if (step === 'new' || step === 'cup') { // read it, then tell it back at once
      Object.assign(o, { v1: true, preview: false, repair: step === 'new' });
      M.exWfwLook.look(F, Object.assign({}, t, { looks: 1, gist: false, by: 'read', gloss: null }), p, host, o, function (lk) {
        M.exWfw._cur.stage = 'ask';
        M.exWfwTell.tell(F, step === 'cup' ? Object.assign({}, t, { force: 'letters' }) : t, p, host, Object.assign({}, o, { coach: null }), function (out) { out.readMs = lk.ms; endTell(out); });
      });
    } else {
      if (t.v1 || t.recital || step === 'review' || step === 'later') Object.assign(o, { v1: true, preview: false });
      M.exWfwTell.tell(F, t, p, host, o, endTell);
    }
    host.restamp();
  }
  M.exWfw = { rehearsals: rehearsals, pref: pref, setPref: setPref, MODES: MODES, _cur: null, rehearsal: true,
    start: function () { if (M.app && M.app.runner) M.app.runner.start({ mode: 'free', pick: 'wfw' }); } };
  M.ex.register('wfw', { title: 'Word for word', tag: 'verbatim memory: lines told back after other lines, over growing distances', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
