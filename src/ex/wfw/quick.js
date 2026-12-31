// Quick lines (exercise 'wfw-quick'; a new bet: hidden repeats), in the frame of a rehearsal (frame.js). Steps: 'intro' (a
// card; the first time also one practice line), 'line' (the line for a set time, then told back at once: typing on
// computers, first letters on phones, every word by its first letter so that every block runs the same way; a short look
// at the result), 'recall' (the surprise recall of the last block, which then reveals its repeated lines), 'end'.
// The repeats are never announced while the block runs. Nothing moves while a line is on screen.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  var PRACTICE = 'Taro carried two heavy baskets home.';
  function done(F, host, t, out, correct) { F.destroy(); t.out = out; host.done({ correct: !!correct, skipFeedback: true, rtMs: null, x: out.x || null }); }
  // one line: shown for readMs, then the answer, then the result; onEnd({ share, exact, total })
  function line(F, text, readMs, mode, onEnd) {
    var p = M.wfw.enPassage('quick', text, { band: 1 }), over = false;
    M.exWfwQuick._cur = { text: p.text, words: p.words, mode: mode, hard: [] }; // test hook
    F.show({ step: 'line', cls: 's-flash', body: h('div.wf-paper', { data: { wf: 'line' } }, P().lineText(p)) });
    // a fixed reading time that waits while the session is paused
    var timer = P().timer(readMs, answer);
    function finish(r) { if (over) return; over = true; result(r); }
    function answer() {
      timer.stop();
      if (!F.el.isConnected) return;
      var N = p.words.length;
      if (mode === 'letters') {
        var lb = M.exWfwIn.lettersBox({ p: p, onMove: function () { if (ui) ui.main.disabled = !lb.started(); },
          onDone: function (r) { var ok = r.idk ? 0 : r.byWord.filter(function (x) { return x === 'ok'; }).length; finish({ share: N ? ok / N : 0, exact: ok, total: N, idk: r.idk, score: M.exWfwJudge.letters(p, r) }); } });
        var ui = F.show({ step: 'line', cls: 's-letters', entry: lb.input, body: [h('p.wf-letter-cap', T().lettersCup), lb.el],
          main: { label: T().done, act: 'check', disabled: true, onClick: function () { lb.end(false); } }, quiet: [{ label: T().show, act: 'idk', onClick: function () { lb.end(true); } }] });
        return;
      }
      var f = M.exWfwIn.typeField({ p: p, onInput: function () { ui2.main.disabled = !f.raw().trim(); }, onSubmit: send });
      var ui2 = F.show({ step: 'line', cls: 's-type', entry: f.input, body: [h('p.wf-ask', T().typeAsk), f.el], main: { label: T().done, act: 'check', disabled: true, onClick: send },
        quiet: [{ label: T().show, act: 'idk', onClick: function () { f.lock(); finish({ share: 0, exact: 0, total: p.toks.length, idk: true, score: M.wfwScore.score(p, '') }); } }] });
      function send() { if (!f.raw().trim()) return; f.lock(); var r = M.wfwScore.score(p, f.value()); finish({ share: r.share, exact: r.exact, total: r.total, score: r, sugg: f.sugg(), text: f.value() }); }
    }
    function result(r) {
      // a short look, then the next line by itself (the same pace in every block); Next goes on at once
      var vs = P().verdicts(p, r.score, []), whole = r.text != null && !r.idk && !P().pairs(vs), gone = false, go = function () { if (gone) return; gone = true; auto.stop(); onEnd(r); };
      F.show({ step: 'line', cls: 's-done' + (r.share === 1 ? ' is-right' : ''), body: [h('p.wf-badge' + (r.share === 1 ? '.is-right' : r.idk ? '.is-here' : '.is-almost'), h('b', r.idk ? T().here : (r.share === 1 ? '✓ ' : '') + T().ofWords(r.exact, r.total))),
        h('figure.wf-paper.is-done', { data: { wf: 'done' } }, P().litLine(p, vs, whole), whole ? P().wroteLine(p, r.text) : null)], main: { label: T().next, act: 'next', cls: 'wf-next', onClick: go } });
      var auto = P().timer(M.wfwQuick.params.glanceMs, go);
    }
  }
  // a card of text: title, lines, one main button
  function card(F, title, lines, main) { F.show({ step: 'card', cls: 's-intro', body: h('div.wf-intro', h('p.wf-big', title), lines), main: main }); }
  function intro(F, t, host) {
    var first = !M.exu.seen('wfw-quick');
    function start() { done(F, host, t, { started: 1 }, true); }
    card(F, T().quickTitle, [h('p', T().quickWhat(t.n)), h('p.wf-sub', T().quickSame)], { label: first ? T().tryFirst : T().start, act: 'quick-start', data: { prac: 'continue' }, onClick: function () {
      if (!first) { start(); return; }
      M.exu.mark('wfw-quick');
      host.el.classList.add('is-prac');
      line(F, PRACTICE, M.wfwQuick.readMs(PRACTICE), M.exu.touch() ? 'letters' : 'type', function () {
        host.el.classList.remove('is-prac');
        card(F, T().quickReady, [h('p', T().quickCount(t.n))], { label: T().start, act: 'quick-start', data: { prac: 'continue' }, onClick: start });
      });
    } });
  }
  function recall(F, t, host) {
    var w = M.wfw.prof(M.store.state), b = (M.wfwQuick.store(w).blocks || []).find(function (x) { return x.id === t.qb; });
    if (!b || !b.lines) { done(F, host, t, { match: null }, false); return; }
    var p = { lang: 'en' }, f = M.exWfwIn.typeField({ p: p, onInput: function () { ui.main.disabled = !f.raw().trim(); }, onSubmit: send });
    M.exWfwQuick._cur = { text: b.lines[0], words: b.lines[0].split(' '), mode: 'type', hard: [] }; // test hook
    var ui = F.show({ step: 'recall', cls: 's-type', entry: f.input, body: [h('div.wf-head', h('p.wf-big', T().quickSurprise), h('p.wf-ask', T().quickAsk(t.ago))), f.el],
      main: { label: T().done, act: 'check', disabled: true, onClick: send }, quiet: [{ label: T().show, act: 'idk', onClick: function () { f.lock(); reveal(null); } }] });
    function send() { if (!f.raw().trim()) return; f.lock(); reveal(M.wfwQuick.recallScore(b, f.value())); }
    function reveal(m) {
      F.show({ step: 'recall', cls: 's-reveal', body: h('div.wf-reveal', { role: 'status' }, m && m.share > 0 ? h('p', h('b', m.rep ? T().quickRep : T().quickOnce), ' ', T().quickMatch(m.text)) : null,
        h('p', T().quickWere), h('ul.wf-reps', b.lines.slice(0, 2).map(function (x) { return h('li', '“' + x + '”'); })), h('p.wf-sub', T().quickWhy)),
        main: { label: T().next, act: 'next', cls: 'wf-next', onClick: function () { done(F, host, t, { match: m ? { rep: m.rep, share: m.share } : null, x: { st: 'recall', rep: m && m.rep ? 1 : 0, sh: m ? Math.round(m.share * 100) : 0 } }, !!(m && m.share === 1)); } } });
    }
  }
  function end(F, t, host) {
    var b = t.block || {}, sh = (b.sh || []).filter(function (x) { return x != null; }), pct = sh.length ? Math.round(100 * sh.reduce(function (a, x) { return a + x; }, 0) / sh.length) : 0;
    card(F, T().quickDone, [h('p', T().quickSum(sh.length, pct)), h('p.wf-sub', T().quickNext)], { label: T().done, act: 'quick-end', onClick: function () { done(F, host, t, { ended: 1 }, true); } });
  }
  function render(t, host) {
    var F = M.exWfwFrame.frame(host, t);
    if (t.step === 'intro') { intro(F, t, host); return; }
    if (t.step === 'recall') { recall(F, t, host); return; }
    if (t.step === 'end') { end(F, t, host); return; }
    var mode = t.mode || (M.exu.touch() ? 'letters' : 'type');
    line(F, t.text, t.readMs, mode, function (r) { done(F, host, t, { share: r.share, exact: r.exact, total: r.total, idk: !!r.idk, mode: mode, x: { st: 'line', qi: t.qi, rp: t.rep ? 1 : 0, sh: Math.round(r.share * 100), md: mode } }, r.share === 1); });
    host.restamp();
  }
  M.exWfwQuick = { line: line, PRACTICE: PRACTICE, _cur: null };
  M.ex.register('wfw-quick', { title: 'Quick lines', tag: 'hidden repeats: verbatim learning without intent', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
