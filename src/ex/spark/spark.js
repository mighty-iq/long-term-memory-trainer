// Sparks exercise: one surprise question about a detail from an earlier session (a story detail, or the scene of a word's
// first meeting), four options, then "how sure?" (50 / 70 / 90 / 99 %), then the answer with the line or scene it came
// from. Low stakes: no penalty, a stake score from the confidence (1 − (confidence − result)²). Never announced; the
// first spark ever carries one line saying what it is.
(function (M) { 'use strict';
  var CONF = [0.5, 0.7, 0.9, 0.99];
  var CSS = [
    '.sp-lead { margin: 0; font-size: 13px; letter-spacing: 0.05em; text-transform: uppercase; color: var(--tide-ink); text-align: center; }',
    '.sp-word { text-align: center; font-size: clamp(30px, 8vw, 40px); font-weight: 600; line-height: 1.3; }',
    '.sp-word ruby rt { font-size: 0.4em; font-weight: 400; }',
    '.sp-q { margin: 0; text-align: center; font-size: 18px; font-weight: 600; line-height: 1.35; }',
    '.sp-conf { display: flex; flex-direction: column; gap: 6px; }',
    '.sp-conf p { margin: 0; text-align: center; }',
    '.sp-conf-q { font-weight: 600; }',
    '.sp-conf-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }',
    '.sp-conf-row .btn { min-height: 52px; font-size: 18px; font-weight: 600; border: 1.5px solid var(--ink); background: var(--paper); color: var(--ink); }',
    '.sp-conf-hint { font-size: 13px; color: var(--ink-3); }',
    '.choice.sp-done .opt:not(.is-picked) { opacity: 0.55; }',
    '@media (max-height: 700px) { .sp-conf-hint { display: none; } .sp-word { font-size: 30px; } }',
    '@media (orientation: landscape) and (max-height: 520px) { .sp-word { font-size: 28px; } .sp-q { font-size: 16px; } .sp-conf-row .btn { min-height: var(--tap); font-size: 16px; } .sp-conf-hint { display: none; } }'
  ].join('\n');
  if (M.exStyle && M.exStyle.more) M.exStyle.more('spark', CSS);
  var pct = function (c) { return Math.round(c * 100); };
  var stakeScore = function (conf, ok) { var d = conf - (ok ? 1 : 0); return Math.round((1 - d * d) * 100) / 100; };

  // Where the detail came from (shown with the answer): the story line in English, or the first meeting's scene.
  function source(t, content) {
    if (t.src === 'story' && M.stories) {
      var hit = M.stories.index(content).lines[t.line];
      return hit && hit.line && hit.line.en ? 'From the line: “' + hit.line.en + '”' : null;
    }
    if (t.src === 'scene') {
      var w = (content.words || []).find(function (x) { return x.id === t.word; }), s = w && M.exu.sent(content, (w.sents || [])[0]);
      return s && s.en ? 'The scene: “' + s.en + '”' : null;
    }
    return null;
  }
  function render(t, host) {
    var h = M.ui.h, U = M.exu, el = host.el, content = host.content, done = false;
    var top = h('div.ex-top');
    if (t.intro) top.appendChild(U.caption('A spark: a surprise question about something you met before. Nothing rides on it; take a guess.'));
    top.appendChild(h('p.sp-lead', t.lead || 'Spark'));
    if (t.src === 'scene' && t.word) {
      var w = (content.words || []).find(function (x) { return x.id === t.word; });
      if (w) top.appendChild(h('div.sp-word', U.word(w, { cls: 'sp-word-ja' })));
    }
    top.appendChild(h('p.sp-q', t.q));
    el.appendChild(top);
    var picked = null;
    var ch = M.ui.choice({ options: t.options, label: 'Answers', onPick: function (i, ev) {
      if (done || picked != null) return;
      picked = i; ch.lock(); ch.mark(i, 'picked'); ch.destroy();
      ch.el.classList.add('sp-done');
      ask(i, ev);
    } });
    if (t.ja) ch.el.classList.add('ex-ja');
    U.longOpts(ch.el, t.options);
    el.appendChild(ch.el);
    M.exSpark._cur = { step: 'answer', answerIdx: t.answerIdx };
    // confidence after the answer, before the verdict (the response time stays the answer's: the host takes ev from the pick)
    var pickEv = null, confBox = null;
    function ask(i, ev) {
      pickEv = ev;
      var row = h('div.sp-conf-row', { role: 'group', 'aria-label': 'How sure are you?' });
      var box = h('div.sp-conf', { data: { conf: 'ask' } }, h('p.sp-conf-q', 'How sure are you?'), row, h('p.sp-conf-hint', 'Say what you feel: honest confidence scores best.'));
      CONF.forEach(function (c, k) {
        var b = M.ui.button(pct(c) + '%', function () { finish(c); }, { data: { conf: String(pct(c)) }, aria: pct(c) + ' percent sure, key ' + (k + 1) });
        b.setAttribute('data-rt-ignore', '1');
        row.appendChild(b);
      });
      el.appendChild(box);
      confBox = box;
      document.addEventListener('keydown', onKey);
      M.exSpark._cur = { step: 'conf', answerIdx: t.answerIdx };
      U.focusSoon(row.firstChild);
    }
    function onKey(ev) {
      if (done || M.ui.typing() || ev.altKey || ev.ctrlKey || ev.metaKey || (M.ui.dialog && M.ui.dialog.count())) return;
      var k = parseInt(ev.key, 10);
      if (k >= 1 && k <= 4) { ev.preventDefault(); finish(CONF[k - 1]); }
    }
    function finish(conf) {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', onKey);
      var ok = picked === t.answerIdx;
      t._picked = picked;
      // the verdict says what was staked: the row goes, so question, options and verdict fit a small phone
      if (confBox && confBox.parentNode) confBox.parentNode.removeChild(confBox);
      M.exSpark._cur = null;
      host.done({ correct: ok, conf: conf, ev: pickEv, given: t.options[picked],
        show: { answer: t.answer, sub: 'You said ' + pct(conf) + '% · confidence score ' + stakeScore(conf, ok).toFixed(2), detail: source(t, content) } });
    }
  }
  M.exSpark = { render: render, source: source, CONF: CONF, _cur: null };
  // Low stakes: after a miss the question stays in view with the right answer marked (the feedback adds where it came
  // from); there is no step to enter it again.
  function recap(t, env, done) {
    var h = M.ui.h;
    env.el.appendChild(h('div.ex-top', h('p.sp-lead', t.lead || 'Spark'), h('p.sp-q', t.q)));
    var ch = M.ui.choice({ options: t.options, label: 'Answers', onPick: function () {} });
    ch.lock(); if (t._picked != null && t._picked !== t.answerIdx) ch.mark(t._picked, 'wrong'); ch.mark(t.answerIdx, 'right'); ch.destroy();
    if (t.ja) ch.el.classList.add('ex-ja');
    env.el.appendChild(ch.el);
    done();
  }
  M.ex.register('spark', { title: 'Sparks', tag: 'encoding stance (surprise questions about details) — new bet', render: render, reproduce: recap });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
