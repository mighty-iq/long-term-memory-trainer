// Word for word: the quick check. Say the line aloud or in your head, look at it, tap what you missed (or Every word).
// Its feedback stands in the same place: the words he marked, the badge, Next.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  // ask(F, t, p, o, A) — A: { watch, head(), coach, quiet: [...], onDone({ missed, idk }) }
  function ask(F, t, p, o, A) {
    M.exWfw._cur.stage = 'ask';
    F.show({ step: t.step, cls: 's-quick', note: A.note, coach: A.coach, body: [A.head, h('div.wf-mid', h('p.wf-big', T().sayAsk))],
      main: { label: T().checkIt, act: 'check-it', onClick: reveal }, quiet: A.quiet });
    function reveal() {
      var ja = p.lang === 'ja', miss = {}, us = P().unitsOf(p), n = 0;
      var box = h('div.wf-marks' + (ja ? '.ja' : '') + (us.length > 26 ? '.is-long' : ''), { role: 'group', 'aria-label': T().missedWords, lang: ja ? 'ja' : null }), last = -1, grp = null;
      us.forEach(function (u, i) {
        if (!grp || u.g !== last) { grp = h('span.wf-mgrp'); box.appendChild(grp); last = u.g; }
        var b = h('button.wf-mw', { type: 'button', 'aria-pressed': 'false', data: { i: i } }, h('span', u.text));
        b.addEventListener('click', function () {
          miss[i] = !miss[i]; n += miss[i] ? 1 : -1; b.setAttribute('aria-pressed', miss[i] ? 'true' : 'false'); b.classList.toggle('is-missed', miss[i]);
          ui.main.textContent = n ? T().done : T().every;
        });
        grp.appendChild(b);
      });
      M.exWfw._cur.stage = 'mark'; M.exWfw._cur.shown = true;
      var ui = F.show({ step: t.step, cls: 's-mark', body: [A.head, h('p.wf-ask', T().tapMissed), h('div.wf-paper', { data: { wf: 'line' } }, box)],
        main: { label: T().every, act: 'every', onClick: function () { M.exWfw._cur.shown = false; var m = {}; for (var i in miss) if (miss[i]) m[i] = 1; A.onDone({ missed: m, idk: false }); } } });
    }
  }
  M.exWfwQuickCheck = { ask: ask };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
