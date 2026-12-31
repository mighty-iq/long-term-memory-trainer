// Overheard lines (exercise 'wfw-over'; engine src/engine/wfw-over.js), in the frame of a rehearsal (frame.js). Two steps:
//  • hear: a moment to just listen between two steps of a round: who is talking and where, the line heard once (the
//    text is never shown); Next opens once the clip has played. Without sound it ends at once and nothing is recorded.
//  • ask: days later, a pleasant surprise: what did they say? Typed, scored once (exact words lit, meaning kept), the
//    line shown and heard again, and the first time a line on why this is worth trying.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function head(text, sub) { return h('div.wf-head', { data: { wf: 'frame' } }, h('p.wf-prompt.is-text', M.exWfwStrip.icon('ear', 20), h('span', text)), sub ? h('p.wf-sub', sub) : null); }
  function hear(t, host) {
    var clip = t.audio;
    if (!clip || !host.audio || !host.audio.has(clip)) { t.out = { heard: false }; host.done({ correct: true, skipFeedback: true, rtMs: null }); return; }
    t.out = { heard: false };
    var F = M.exWfwFrame.frame(host, t), over = false;
    var ui = F.show({ step: 'hear', mark: 'over', cls: 's-hear', coach: t.first ? T().overFirst : null, body: [head(T().overHear(t)), h('div.wf-mid', { data: { wf: 'listen' } }, M.exWfwLook.speaker())],
      main: { label: T().playing, act: 'next', disabled: true, onClick: function () { if (over) return; over = true; F.destroy(); host.done({ correct: true, skipFeedback: true, rtMs: null }); } } });
    function open() { if (!ui.main.isConnected || !ui.main.disabled) return; ui.main.disabled = false; ui.main.textContent = T().next; M.exu.focusSoon(ui.main); }
    var guard = setTimeout(open, 12000); // a clip that never ends must not leave the round without a way on
    setTimeout(function () {
      if (!ui.main.isConnected || host.isDone()) return;
      Promise.resolve(host.audio.play(clip, { rate: 1 })).then(function (ok) { if (ok) t.out = { heard: true }; clearTimeout(guard); open(); }, function () { clearTimeout(guard); open(); });
      if (M.ui.captions && !M.store.settings().captions) M.ui.captions.clear(); // heard, not read (test builds show captions by themselves)
    }, 300);
  }
  function ask(t, host) {
    var p = t.passage, F = M.exWfwFrame.frame(host, t), clip = t.audio && host.audio && host.audio.has(t.audio) ? t.audio : null;
    M.exWfw._cur = { pid: p.id, text: p.text, words: p.words, lang: 'en', practice: false, step: 'over', cue: 4, chunks: [p.text], kana: null, audio: t.audio || null, mode: 'type', hard: [] };
    var f = M.exWfwIn.typeField({ p: p, onInput: function () { ui.main.disabled = !f.raw().trim(); F.keepSeen(); }, onSubmit: send });
    var ui = F.show({ step: 'ask', mark: 'over-ask', cls: 's-type', entry: f.input, body: [head(T().overAsk(t), T().overAskHow), f.el],
      main: { label: T().done, act: 'check', disabled: true, onClick: send }, quiet: [{ label: T().show, act: 'idk', onClick: function () { if (f.raw().trim()) { send(); return; } f.lock(); done(M.wfwScore.score(p, '', { lang: 'en' }), true); } }] });
    // he only heard it: a word that sounds the same is spelling
    function send() { if (!f.raw().trim()) return; f.lock(); done(M.wfwScore.score(p, f.value(), { lang: 'en', heard: true }), false, f.value()); }
    function done(res, idk, text) {
      var share = idk ? 0 : res.share, vs = P().verdicts(p, res, []), whole = !idk && !P().pairs(vs);
      t.out = { idk: !!idk, first: { share: share, exact: idk ? 0 : res.exact, total: res.total, extra: res.extra || 0, mk: res.meaning ? res.meaning.kept : 0, mo: res.meaning ? res.meaning.of : 0 } };
      var fin = F.show({ step: 'ask', mark: 'over-done', cls: 's-done', body: [head(T().overWho(t)), h('figure.wf-paper.is-done', { data: { wf: 'done' } }, P().litLine(p, vs, whole), whole ? P().wroteLine(p, text) : null),
        P().react(T().overReact(t.out.first, idk, !!t.first)), t.first ? h('p.wf-sub', T().overWhy) : null],
        main: { label: T().next, act: 'next', cls: 'wf-next', onClick: function () {
          fin.main.disabled = true; if (M.audio && clip) M.audio.stop(); F.destroy();
          host.done({ correct: !idk && share === 1, near: !idk && share >= 0.6 && share < 1, idk: !!idk, skipFeedback: true, rtMs: null,
            x: { sh: Math.round(share * 100), md: 'type', st: 'over', gap: t.ago || null, ex: t.out.first.exact, of: t.out.first.total, lg: 'en' } });
        } }, quiet: clip ? [{ label: T().hear, act: 'hear-final', onClick: function () { host.audio.play(clip, { rate: 1 }); } }] : [] });
    }
  }
  function render(t, host) {
    if (t.step === 'hear') hear(t, host); else ask(t, host);
    if (host.restamp && !host.isDone()) host.restamp();
  }
  M.ex.register('wfw-over', { title: 'Overheard', tag: 'incidental verbatim memory: a line heard once, asked about days later', render: render });
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
