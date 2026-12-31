// Quick lines (exercise 'wfw-quick'; a new bet: hidden repeats). Steps: 'intro' (a card; the first time also one practice
// line), 'line' (the line for a set time, then told back at once: typing on computers, first letters on phones; a short
// look at the result), 'recall' (the surprise recall of the last block, which then reveals its repeated lines), 'end'.
// The repeats are never announced while the block runs. Nothing moves while a line is on screen.
(function (M) { 'use strict';
  function T() { return M.exWfwCopy; }
  var PRACTICE = 'Taro carried two heavy baskets home.';
  function done(host, t, out, correct) { t.out = out; host.done({ correct: !!correct, skipFeedback: true, rtMs: null, x: out.x || null }); }
  // one line: show for readMs, then the answer, then the result; onEnd({ share, exact, total })
  function line(el, text, readMs, mode, onEnd) {
    var h = M.ui.h, p = M.wfw.enPassage('quick', text, { band: 1 });
    M.exWfwQuick._cur = { text: p.text, words: p.words, mode: mode }; // test hook
    M.ui.clear(el);
    el.appendChild(h('figure.wf-card.wf-quick', { data: { wf: 'line' } }, h('p.wf-line', p.text)));
    // a fixed reading time that waits while the session is paused
    var timer = M.exWfwParts.timer(readMs, answer);
    function answer() {
      timer.stop();
      M.ui.clear(el);
      var box = h('div.wf-answer');
      el.appendChild(box);
      if (mode === 'letters') {
        // first letters of every word here (no hard words), so that every block runs the same way
        var idk = M.ui.idkButton({ onIdk: function () { lb.end(true); } });
        var lb = M.exWfwIn.lettersBox({ p: p, ask: T().lettersCup, onDone: function (r) { var ok = r.byWord.filter(function (x) { return x === 'ok'; }).length, n = p.words.length; idk.destroy(); result({ share: n ? ok / n : 0, exact: ok, total: n, byWord: r.byWord }); } });
        box.appendChild(lb.el); box.appendChild(idk.el); lb.focus();
      } else {
        box.appendChild(h('p.wf-ask', T().typeAsk));
        var tb = M.exWfwIn.typeBox({ lang: 'en', onSubmit: function (txt, info) { var r = M.wfwScore.score(p, txt); result({ share: r.share, exact: r.exact, total: r.total, res: r, sugg: info.sugg }); },
          onIdk: function () { result({ share: 0, exact: 0, total: p.toks.length, idk: true }); } });
        box.appendChild(tb.el); setTimeout(function () { if (tb.input.isConnected) tb.focus(); }, 0);
      }
    }
    function result(r) {
      M.ui.clear(el);
      var res = r.res || { ops: p.toks.map(function (tk, i) { var w = (r.byWord || [])[tk.d]; return { k: w === 'ok' ? 'exact' : w === 'near' ? 'near' : 'miss', t: i }; }) };
      var wc = M.exWfwParts.wordClasses(p, res, null);
      el.appendChild(h('figure.wf-card.is-done.wf-quick', { data: { wf: 'done' } }, M.exWfwParts.finalLine(p, wc)));
      el.appendChild(h('p.wf-sub.label', r.exact + ' of ' + r.total + ' words exact'));
      // a short look, then the next line by itself (the same pace in every block); Next goes on at once
      var gone = false, go = function () { if (gone) return; gone = true; auto.stop(); nb.disabled = true; onEnd(r); };
      var nb = M.ui.button(T().next, go, { cls: 'primary big wf-next', data: { act: 'next' } });
      var auto = M.exWfwParts.timer(M.wfwQuick.params.glanceMs, go);
      el.appendChild(nb); M.exu.focusSoon(nb);
    }
    return { stop: function () { timer.stop(); } };
  }
  function intro(t, host) {
    var h = M.ui.h, el = host.el, first = !M.exu.seen('wfw-quick');
    M.ui.clear(el);
    var go = M.ui.button(first ? 'Try one first' : 'Start', function () {
      if (!first) { done(host, t, { started: 1 }, true); return; }
      M.exu.mark('wfw-quick');
      el.classList.add('is-prac');
      var holder = h('div'); M.ui.clear(el);
      el.appendChild(h('div.ex-prac-head', h('p.ex-prac-tag.label', 'Practice · this one does not count')));
      el.appendChild(holder);
      line(holder, PRACTICE, M.wfwQuick.readMs(PRACTICE), M.exu.touch() ? 'letters' : 'type', function () {
        el.classList.remove('is-prac'); M.ui.clear(el);
        var nb = M.ui.button('Start', function () { done(host, t, { started: 1 }, true); }, { cls: 'primary big', data: { prac: 'continue' } });
        el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', 'Quick lines · ready'), h('p', 'From here on the lines count: ' + t.n + ' of them, one after another. Each one shows for a few seconds and does not come back on screen, so read it once, carefully.'), nb));
        M.exu.focusSoon(nb);
      });
    }, { cls: 'primary big', data: { prac: 'continue', act: 'quick-start' } });
    el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', 'Quick lines'),
      h('p', t.n + ' short lines in about four minutes. Each line shows for a few seconds, then you tell it back at once, word for word.'),
      h('p.muted', 'Quick lines always run the same way, so your results can be compared over weeks.'), go));
    M.exu.focusSoon(go);
  }
  function recall(t, host) {
    var h = M.ui.h, el = host.el, w = M.wfw.prof(M.store.state), b = (M.wfwQuick.store(w).blocks || []).find(function (x) { return x.id === t.qb; });
    M.ui.clear(el);
    if (!b || !b.lines) { done(host, t, { match: null }, false); return; }
    el.appendChild(h('div.ex-top', h('p.ex-prac-tag.label', 'Quick lines · a surprise'),
      h('p.wf-ask', 'Your last Quick lines were ' + (t.ago === 1 ? 'yesterday' : t.ago + ' days ago') + '. Type any line from them that you still remember, word for word.')));
    var tb = M.exWfwIn.typeBox({ lang: 'en', onSubmit: function (txt) { reveal(M.wfwQuick.recallScore(b, txt)); }, onIdk: function () { reveal(null); } });
    el.appendChild(tb.el); setTimeout(function () { if (tb.input.isConnected) tb.focus(); }, 0);
    function reveal(m) {
      M.ui.clear(el);
      var box = h('div.wf-reveal', { role: 'status' });
      if (m && m.share > 0) box.appendChild(h('p', h('b', m.rep ? 'That line came four times last time, without warning. ' : 'That line came once. '), 'Closest match: “' + m.text + '”.'));
      box.appendChild(h('p', 'The two lines that came back four times were:'));
      box.appendChild(h('ul.wf-reps', b.lines.slice(0, 2).map(function (x) { return h('li', '“' + x + '”'); })));
      box.appendChild(h('p.muted', 'Repeats you never noticed can still stick. Quick lines measure exactly that, each time a little differently.'));
      var nb = M.ui.button(T().next, function () { nb.disabled = true; done(host, t, { match: m ? { rep: m.rep, share: m.share } : null, x: { st: 'recall', rep: m && m.rep ? 1 : 0, sh: m ? Math.round(m.share * 100) : 0 } }, !!(m && m.share === 1)); }, { cls: 'primary big wf-next', data: { act: 'next' } });
      box.appendChild(nb); el.appendChild(box); M.exu.focusSoon(nb);
    }
  }
  function end(t, host) {
    var h = M.ui.h, el = host.el, b = t.block || {}, sh = (b.sh || []).filter(function (x) { return x != null; });
    var pct = sh.length ? Math.round(100 * sh.reduce(function (a, x) { return a + x; }, 0) / sh.length) : 0;
    M.ui.clear(el);
    var nb = M.ui.button('Done', function () { done(host, t, { ended: 1 }, true); }, { cls: 'primary big', data: { act: 'quick-end' } });
    el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', 'Quick lines · done'), h('p', h('b.num', String(sh.length)), ' lines, ', h('b.num', pct + '%'), ' of their words exact.'),
      h('p.muted', 'Some of today’s lines will matter again next time.'), nb));
    M.exu.focusSoon(nb);
  }
  function render(t, host) {
    if (t.step === 'intro') { intro(t, host); return; }
    if (t.step === 'recall') { recall(t, host); return; }
    if (t.step === 'end') { end(t, host); return; }
    M.ui.clear(host.el);
    var mode = t.mode || (M.exu.touch() ? 'letters' : 'type');
    line(host.el, t.text, t.readMs, mode, function (r) { done(host, t, { share: r.share, exact: r.exact, total: r.total, idk: !!r.idk, mode: mode, x: { st: 'line', qi: t.qi, rp: t.rep ? 1 : 0, sh: Math.round(r.share * 100), md: mode } }, r.share === 1); });
    host.restamp();
  }
  M.exWfwQuick = { line: line, PRACTICE: PRACTICE, _cur: null };
  M.ex.register('wfw-quick', { title: 'Quick lines', tag: 'hidden repeats: verbatim learning without intent', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
