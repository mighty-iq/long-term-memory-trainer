// Spot the original (exercise 'wfw-spot'; a new bet: rejecting near-misses), in the frame of a rehearsal (frame.js). The
// original line among three close paraphrases built so that neither the centre of the set nor the per-word majority is the
// original (src/engine/wfw.js lureSet). After the tap: the original, and the words the picked rewording changed. Also the
// held-out check's second part. First time: a card and one practice set (not counted).
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  var PRACTICE = 'The {little|small^} dog / {ran|hurried^} home / {before|ahead of^} the {storm|rain^}.';
  // the picked option with the words that are not in the original marked
  function diffLine(orig, pick) {
    var N = M.wfwScore.enNorm, have = {};
    N(orig).forEach(function (w) { have[w] = 1; });
    var p = h('p.wf-spot-diff');
    pick.split(/\s+/).forEach(function (w) {
      var n = N(w), changed = n.length && n.some(function (x) { return !have[x]; });
      p.appendChild(h('span' + (changed ? '.wf-chg' : ''), w));
      p.appendChild(document.createTextNode(' '));
    });
    return p;
  }
  // draw(F, t, onEnd(ok, idx), practice) — the question, the options, the verdict and Next.
  function draw(F, t, onEnd, practice) {
    var f = t.frame || {}, ended = false, done = false;
    var ask = practice ? T().spotAskAny : f.piece ? T().spotAskPiece(f) : f.speaker ? T().spotAskWho(f) : T().spotAskAny;
    M.exWfwSpot._cur = { answerIdx: t.answerIdx, options: t.options, practice: !!practice }; // test hook
    var end = h('div.wf-spot-end-box');
    var ch = M.ui.choice({ options: t.options, label: T().spotFour, onPick: function (i) {
      if (done) return; done = true; ch.lock();
      var ok = i === t.answerIdx;
      ch.mark(t.answerIdx, 'right'); if (!ok) ch.mark(i, 'picked');
      // only the original and the pick stay; the pick shows which of its words were changed
      ch.el.classList.add('is-done');
      if (!ok) { var txt = ch.buttons[i].querySelector('.opt-text'); if (txt) { M.ui.clear(txt); txt.appendChild(diffLine(t.options[t.answerIdx], t.options[i])); } }
      end.appendChild(h('div.wf-spot-end', { role: 'status' }, h('p.wf-verdict', ok ? '✓ ' + T().spotRight : T().spotWrong)));
      ui.main.disabled = false; ui.main.style.visibility = ''; F.fit(); M.ui.focus(ui.main);
      if (ok && M.sfx) { try { M.sfx.success(1, !(M.juice && M.juice.isQuiet && M.juice.isQuiet())); } catch (e) { /* sound is best effort */ } }
      picked = i; right = ok;
    } }), picked = null, right = false;
    ch.el.classList.add('wf-spot-opts');
    var ui = F.show({ step: 'spot', cls: 's-spot', coach: practice ? T().practice : null,
      body: [h('div.wf-head', { data: { wf: 'frame' } }, h('p.wf-prompt.is-text', M.exWfwStrip.icon('spot', 20), h('span', h('b', ask))), h('p.wf-sub', T().spotAsk)), practice ? h('p.wf-prev', T().youRead(t.text)) : null, ch.el, end],
      main: { label: T().next, act: 'next', cls: 'wf-next', disabled: true, onClick: function () { if (ended) return; ended = true; ch.destroy(); onEnd(right, picked); } }, focus: ch.buttons[0] });
    ui.main.style.visibility = 'hidden';
  }
  function practice(F, host, then) {
    var p = M.wfw.enPassage('practice-spot', PRACTICE, { band: 1 }), ls = M.wfw.lureSet(p, M.rng.make('wfw-spot-practice'));
    M.exu.mark('wfw-spot');
    if (!ls) { then(); return; }
    host.el.classList.add('is-prac');
    F.show({ step: 'spot', cls: 's-intro', body: h('div.wf-intro', h('p.wf-big', T().spotTitle), h('p', T().spotAsk), h('p.wf-sub', T().spotIntro)),
      main: { label: T().tryOne, act: 'try', data: { prac: 'continue' }, onClick: function () {
        draw(F, { options: ls.options, answerIdx: ls.answerIdx, frame: {}, text: p.text }, function () { host.el.classList.remove('is-prac'); then(); }, true);
      } } });
  }
  function render(t, host) {
    var F = M.exWfwFrame.frame(host, t);
    var go = function () {
      draw(F, t, function (ok, i) {
        F.destroy();
        t.out = { ok: ok ? 1 : 0, picked: i, pivot: i === t.pivot ? 1 : 0 };
        host.done({ correct: ok, skipFeedback: true, rtMs: null, x: { st: t.step, ok: ok ? 1 : 0, pv: i === t.pivot ? 1 : 0 } });
      });
      host.restamp();
    };
    if (!M.exu.seen('wfw-spot')) practice(F, host, go); else go();
  }
  M.exWfwSpot = { draw: draw, diffLine: diffLine, PRACTICE: PRACTICE, _cur: null };
  M.ex.register('wfw-spot', { title: 'Spot the original', tag: 'rejecting near-misses: the original among close paraphrases', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
