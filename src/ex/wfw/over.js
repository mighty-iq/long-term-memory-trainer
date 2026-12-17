// Overheard lines (exercise 'wfw-over'; engine src/engine/wfw-over.js). Two steps:
//  • hear: a moment to just listen between two steps of a round: who is talking and where, the line heard once (the
//    text is never shown); Next comes once the clip has played. Without sound it ends at once and nothing is recorded.
//  • ask: days later, a pleasant surprise: what did they say? Typed, scored once (exact words lit, meaning kept), the
//    line shown and heard again, and the first time a line on why this is worth trying.
(function (M) { 'use strict';
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function hear(t, host) {
    var h = M.ui.h, el = host.el, clip = t.audio;
    if (!clip || !host.audio || !host.audio.has(clip)) { t.out = { heard: false }; host.done({ correct: true, skipFeedback: true, rtMs: null }); return; }
    var box = h('div.wf-screen.wf-over', { data: { wf: 'over' } });
    box.appendChild(h('p.wf-frame', { data: { wf: 'frame' } }, T().overHear(t)));
    if (t.first) box.appendChild(P().note(T().overFirst, 'wf-welcome'));
    box.appendChild(h('figure.wf-card.wf-over-card', { data: { wf: 'line' } }, h('figcaption.wf-who', T().nameOf(t.frame.speaker)), h('p.wf-over-ear', { 'aria-hidden': 'true' }, '…')));
    var next = M.ui.button(T().next, function () { next.disabled = true; host.done({ correct: true, skipFeedback: true, rtMs: null }); }, { cls: 'primary big', data: { act: 'next' } });
    next.disabled = true;
    box.appendChild(next);
    el.appendChild(box);
    t.out = { heard: false };
    var open = function () { if (next.isConnected) { next.disabled = false; M.exu.focusSoon(next); } };
    var guard = setTimeout(open, 12000); // a clip that never ends must not leave the round without a way on
    setTimeout(function () {
      if (!box.isConnected || host.isDone()) return;
      Promise.resolve(host.audio.play(clip, { rate: 1 })).then(function (ok) { if (ok) t.out = { heard: true }; clearTimeout(guard); open(); }, function () { clearTimeout(guard); open(); });
    }, 300);
  }
  function ask(t, host) {
    var h = M.ui.h, el = host.el, p = t.passage;
    var box = h('div.wf-screen.wf-over', { data: { wf: 'over-ask' } });
    box.appendChild(h('p.wf-frame', { data: { wf: 'frame' } }, T().overAsk(t)));
    box.appendChild(h('p.wf-ask', T().overAskHow));
    var area = h('div.wf-answer');
    box.appendChild(area);
    el.appendChild(box);
    M.exWfw._cur = { pid: p.id, text: p.text, words: p.words, lang: 'en', practice: false, step: 'over', cue: 4, chunks: [p.text], kana: null, audio: t.audio || null };
    var done = function (res, idk) {
      var share = idk ? 0 : res.share;
      t.out = { idk: !!idk, first: { share: share, exact: idk ? 0 : res.exact, total: res.total, extra: res.extra || 0, mk: res.meaning ? res.meaning.kept : 0, mo: res.meaning ? res.meaning.of : 0 } };
      M.ui.clear(el);
      var fin = h('div.wf-screen.wf-over', { data: { wf: 'over-done' } });
      fin.appendChild(h('figure.wf-card.is-done', { data: { wf: 'done' } }, h('figcaption.wf-who', T().nameOf(t.frame.speaker)), P().finalLine(p, P().wordClasses(p, idk ? { ops: [] } : res, null))));
      fin.appendChild(P().react(T().overReact(t.out.first, idk, !!t.first)));
      if (t.first) fin.appendChild(h('p.wf-note', { role: 'note' }, T().overWhy));
      if (t.audio && host.audio && host.audio.has(t.audio)) fin.appendChild(h('div.wf-hear', M.exu.playBtn(T().hear, function () { host.audio.play(t.audio, { rate: 1 }); }, { data: { act: 'hear-final' } })));
      var next = M.ui.button(T().next, function () {
        next.disabled = true;
        host.done({ correct: !idk && share === 1, near: !idk && share >= 0.6 && share < 1, idk: !!idk, skipFeedback: true, rtMs: null,
          x: { sh: Math.round(share * 100), md: 'type', st: 'over', gap: t.ago || null, ex: t.out.first.exact, of: t.out.first.total, lg: 'en' } });
      }, { cls: 'primary big wf-next', data: { act: 'next' } });
      fin.appendChild(next);
      el.appendChild(fin);
      M.exu.focusSoon(next);
    };
    var tb = M.exWfwIn.typeBox({ lang: 'en', cue: null, onSubmit: function (text) { done(M.wfwScore.score(p, text, { lang: 'en' }), false); }, onIdk: function () { done(M.wfwScore.score(p, '', { lang: 'en' }), true); } });
    area.appendChild(tb.el);
    setTimeout(function () { if (tb.input && tb.input.isConnected) tb.focus(); }, 0);
  }
  function render(t, host) {
    if (t.step === 'hear') hear(t, host); else ask(t, host);
    if (host.restamp) host.restamp();
  }
  M.ex.register('wfw-over', { title: 'Overheard', tag: 'incidental verbatim memory: a line heard once, asked about days later', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
