// Word for word: Fix it. Each phrase that broke (two at most) is asked once more from memory: the line with that phrase
// blank, the phrase before it as the lead-in, one short field. Then the line is whole again and Next goes on.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function inRange(u, r) { return u.toks.some(function (i) { return i >= r[0] && i < r[1]; }); }
  // the line with the range r blank; the phrase before it carries the eye. fill: node shown in the blank
  function blankLine(p, r, fill) {
    var ja = p.lang === 'ja', us = P().unitsOf(p), at = us.findIndex(function (u) { return inRange(u, r); }), lead = at > 0 ? us[at - 1].g : -1, put = false;
    var el = h('p.wf-final.wf-blankline' + (ja ? '.ja' : '') + (us.length > 26 ? '.is-long' : ''), { lang: ja ? 'ja' : null });
    us.forEach(function (u, i) {
      if (inRange(u, r)) { if (put) return; put = true; el.appendChild(fill || h('span.wf-blank', { role: 'img', 'aria-label': T().blank }, '\u00a0')); }
      else el.appendChild(h('span' + (u.g === lead && i < at ? '.wf-lead' : '.wf-far'), u.text));
      if (!ja) el.appendChild(document.createTextNode(' '));
    });
    return el;
  }
  // repair(F, t, p, ranges, o, onEnd([[from, to, ok]]))
  function repair(F, t, p, ranges, o, onEnd) {
    var k = 0, done = [];
    function ask() {
      var r = ranges[k].slice(0, 2), sub = { lang: p.lang, toks: p.toks.slice(r[0], r[1]), chunks: [[0, r[1] - r[0]]], units: [], words: [], text: '' };
      M.exWfw._cur.stage = 'fix'; M.exWfw._cur.fix = r;
      M.exWfw._cur.fixText = p.lang === 'ja' ? sub.toks.map(function (x) { return x.kana; }).join('') : P().unitsOf(p).filter(function (u) { return inRange(u, r); }).map(function (u) { return u.text; }).join(' '); // test hook
      var f = M.exWfwIn.typeField({ p: p, onInput: function () { ui.main.disabled = !f.raw().trim(); }, onSubmit: function () { if (f.raw().trim()) check(); } });
      f.input.setAttribute('aria-label', T().fixLabel); f.input.setAttribute('placeholder', '');
      var ui = F.show({ step: 'fix', cls: 's-fix', entry: f.input, body: [P().head(t, p, { noPrev: true }), h('p.wf-sub', T().fixAsk), blankLine(p, r), f.el],
        main: { label: T().done, act: 'fix-done', disabled: true, onClick: check }, quiet: [{ label: T().show, act: 'fix-show', onClick: function () { settle(false); } }] });
      function check() {
        f.lock();
        var s = M.wfwScore.score(sub, f.value(), { lang: p.lang, heard: !!o.heard });
        settle(s.ops.filter(function (x) { return x.k === 'exact' || x.k === 'spell'; }).length === sub.toks.length && !s.extra);
      }
      function settle(ok) {
        done.push([r[0], r[1], ok ? 1 : 0]); k++;
        var ja = p.lang === 'ja', text = P().unitsOf(p).filter(function (u) { return inRange(u, r); }).map(function (u) { return u.text; }).join(ja ? '' : ' ');
        M.exWfw._cur.stage = 'fixed';
        F.show({ step: 'fix', cls: 's-fixed', body: [P().head(t, p, { noPrev: true }), h('p.wf-badge.' + (ok ? 'is-right' : 'is-here'), { role: 'status', data: { wf: 'fixed', ok: ok ? 1 : 0 } }, h('b', (ok ? '✓ ' : '') + (ok ? T().fixOk : T().fixNo))),
          h('div.wf-paper', blankLine(p, r, h('span.wf-w.is-' + (ok ? 'ok' : 'mended'), text))), k >= ranges.length && T().comes[o.back] ? h('p.wf-sub.wf-comes', T().comes[o.back]) : null],
          main: { label: T().next, act: 'next', cls: 'wf-next', onClick: function () { if (k < ranges.length) ask(); else onEnd(done); } } });
        if (M.sfx && ok) { try { M.sfx.tick(2); } catch (e) { /* best effort */ } }
      }
    }
    ask();
  }
  M.exWfwRepair = { repair: repair, blankLine: blankLine };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
