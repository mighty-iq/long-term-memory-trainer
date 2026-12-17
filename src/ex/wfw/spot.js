// Spot the original (exercise 'wfw-spot'; a new bet: rejecting near-misses). The original line among three close
// paraphrases built so that neither the centre of the set nor the per-word majority is the original (src/engine/wfw.js
// lureSet). After the tap: the original, and the words the picked rewording changed. Also the held-out check's second
// part. First time: a card and one practice set (not counted).
(function (M) { 'use strict';
  function T() { return M.exWfwCopy; }
  var PRACTICE = 'The {little|small^} dog / {ran|hurried^} home / {before|ahead of^} the {storm|rain^}.';
  // the picked option with the words that are not in the original marked
  function diffLine(orig, pick) {
    var h = M.ui.h, N = M.wfwScore.enNorm, have = {};
    N(orig).forEach(function (w) { have[w] = 1; });
    var p = h('p.wf-spot-diff');
    pick.split(/\s+/).forEach(function (w, i) {
      var n = N(w), changed = n.length && n.some(function (x) { return !have[x]; });
      p.appendChild(h('span' + (changed ? '.wf-chg' : ''), w));
      p.appendChild(document.createTextNode(' '));
    });
    return p;
  }
  // draw(el, t, onEnd(ok, idx)) — the question, the options, the verdict and Next.
  function draw(el, t, onEnd, practice) {
    var h = M.ui.h, f = t.frame || {}, who = T().nameOf(f.speaker), where = T().placeOf(f.place);
    var ask = f.piece ? 'Which is the line from “' + f.piece.title + '”, word for word?' : f.speaker ? 'Which one did ' + who + ' say at ' + where + ', word for word?' : 'Which one is the original, word for word?';
    M.exWfwSpot._cur = { answerIdx: t.answerIdx, options: t.options, practice: !!practice }; // test hook
    var top = h('div.ex-top', h('p.ex-prac-tag.label', T().spotTitle), h('p.wf-ask', ask), h('p.wf-sub.label', T().spotAsk));
    el.appendChild(top);
    var done = false;
    var ch = M.ui.choice({ options: t.options, label: 'The four versions', onPick: function (i) {
      if (done) return; done = true; ch.lock();
      var ok = i === t.answerIdx;
      ch.mark(t.answerIdx, 'right'); if (!ok) ch.mark(i, 'picked');
      // only the original and the pick stay; the pick shows which of its words were changed
      ch.el.classList.add('is-done');
      if (!ok) { var txt = ch.buttons[i].querySelector('.opt-text'); if (txt) { M.ui.clear(txt); txt.appendChild(diffLine(t.options[t.answerIdx], t.options[i])); } }
      var box = h('div.wf-spot-end', { role: 'status' }, h('p.wf-verdict', ok ? '✓ ' + T().spotRight : T().spotWrong));
      var nb = M.ui.button(T().next, function () { nb.disabled = true; ch.destroy(); onEnd(ok, i); }, { cls: 'primary big wf-next', data: { act: 'next' } });
      box.appendChild(nb); el.appendChild(box); M.exu.focusSoon(nb);
    } });
    ch.el.classList.add('wf-spot-opts');
    el.appendChild(ch.el);
    return ch;
  }
  function practice(host, then) {
    var h = M.ui.h, el = host.el, p = M.wfw.enPassage('practice-spot', PRACTICE, { band: 1 });
    var ls = M.wfw.lureSet(p, M.rng.make('wfw-spot-practice'));
    M.exu.mark('wfw-spot');
    if (!ls) { then(); return; }
    M.ui.clear(el); el.classList.add('is-prac');
    var go = M.ui.button('Try one', function () {
      M.ui.clear(el);
      el.appendChild(h('div.ex-prac-head', h('p.ex-prac-tag.label', 'Practice · this one does not count'), h('p.wf-card-mini', 'You read: “' + p.text + '”')));
      draw(el, { options: ls.options, answerIdx: ls.answerIdx, frame: {} }, function () { el.classList.remove('is-prac'); M.ui.clear(el); then(); }, true);
    }, { cls: 'primary big', data: { prac: 'continue' } });
    el.appendChild(h('div.wf-intro', h('p.ex-prac-tag.label', T().spotTitle), h('p', T().spotAsk), h('p', T().spotIntro), go));
    M.exu.focusSoon(go);
  }
  function render(t, host) {
    var go = function () {
      M.ui.clear(host.el);
      draw(host.el, t, function (ok, i) {
        t.out = { ok: ok ? 1 : 0, picked: i, pivot: i === t.pivot ? 1 : 0 };
        host.done({ correct: ok, skipFeedback: true, rtMs: null, x: { st: t.step, ok: ok ? 1 : 0, pv: i === t.pivot ? 1 : 0 } });
      });
      host.restamp();
    };
    if (!M.exu.seen('wfw-spot')) { practice(host, go); return; }
    go();
  }
  M.exWfwSpot = { draw: draw, diffLine: diffLine, PRACTICE: PRACTICE, _cur: null };
  M.ex.register('wfw-spot', { title: 'Spot the original', tag: 'rejecting near-misses: the original among close paraphrases', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
