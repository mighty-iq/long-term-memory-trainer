// Word for word: Fix it. Each phrase that broke (two at most) is asked once more from memory: the line with that phrase
// blank, the phrase before it as the lead-in, one short field. Then the line is whole again and Next goes on.
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  function P() { return M.exWfwParts; }
  function inRange(u, r) { return u.toks.some(function (i) { return i >= r[0] && i < r[1]; }); }
  // The words around the range r, the phrase before it in full ink (it carries the eye), the rest dimmed. side: 'before' | 'after'
  function around(p, r, side) {
    var ja = p.lang === 'ja', us = P().unitsOf(p), at = us.findIndex(function (u) { return inRange(u, r); }), lead = at > 0 ? us[at - 1].g : -1, box = h('span');
    us.forEach(function (u, i) {
      if (inRange(u, r) || (side === 'before') !== (i < at)) return;
      if (!ja && side === 'after') box.appendChild(document.createTextNode(' '));
      box.appendChild(h('span' + (u.g === lead && i < at ? '.wf-lead' : '.wf-far'), u.text));
      if (!ja && side === 'before') box.appendChild(document.createTextNode(' '));
    });
    return box;
  }
  function leadText(p, r) { var us = P().unitsOf(p), at = us.findIndex(function (u) { return inRange(u, r); }); return at > 0 ? us.filter(function (u, i) { return i < at && u.g === us[at - 1].g; }).map(function (u) { return u.text; }).join(p.lang === 'ja' ? '' : ' ') : ''; }
  // the line with the range r blank, or filled with a node
  function blankLine(p, r, fill) {
    var ja = p.lang === 'ja';
    return h('p.wf-final.wf-blankline' + (ja ? '.ja' : '') + (P().nWords(p) > 26 ? '.is-long' : ''), { lang: ja ? 'ja' : null }, around(p, r, 'before'), fill || h('span.wf-blank', { role: 'img', 'aria-label': T().blank }, '\u00a0'), around(p, r, 'after'));
  }
  // repair(F, t, p, ranges, o, onEnd([[from, to, ok]])) — o: { back, heard, mode: how he answered, vs: what became of each word }
  function repair(F, t, p, ranges, o, onEnd) {
    var k = 0, done = [], ja = p.lang === 'ja';
    function ask() {
      var r = ranges[k].slice(0, 2), cur = M.exWfw._cur, words = P().unitsOf(p).filter(function (u) { return inRange(u, r); }).map(function (u) { return u.text; }), text = words.join(ja ? '' : ' ');
      cur.stage = 'fix'; cur.fix = r; cur.fixText = ja ? p.toks.slice(r[0], r[1]).map(function (x) { return x.kana; }).join('') : text; cur.fixWords = null; // test hooks
      if (o.mode === 'letters' && !ja) byLetters(); else typed();
      function step(input, body, check) {
        return F.show({ step: 'fix', cls: 's-fix', entry: input, body: [P().head(t, p, { noPrev: true }), h('p.wf-sub', T().fixAsk)].concat(body),
          main: { label: T().done, act: 'fix-done', disabled: true, onClick: check }, quiet: [{ label: T().show, act: 'fix-show', onClick: function () { settle(false); } }] });
      }
      function typed() {
        var sub = { lang: p.lang, toks: p.toks.slice(r[0], r[1]), chunks: [[0, r[1] - r[0]]], units: [], words: [], text: '' };
        var f = M.exWfwIn.typeField({ p: p, onInput: function () { ui.main.disabled = !f.raw().trim(); F.keepSeen(); }, onSubmit: check });
        f.input.setAttribute('aria-label', T().fixLabel(leadText(p, r))); f.input.setAttribute('placeholder', '');
        var ui = step(f.input, [blankLine(p, r), f.el], check);
        function check() {
          if (!f.raw().trim()) return;
          f.lock();
          var s = M.wfwScore.score(sub, f.value(), { lang: p.lang, heard: !!o.heard });
          settle(s.ops.filter(function (x) { return x.k === 'exact' || x.k === 'spell'; }).length === sub.toks.length && !s.extra);
        }
      }
      // he answered by first letters: the phrase is filled in its place in the line, the words that broke typed whole
      function byLetters() {
        var d0 = p.toks[r[0]].d, hard = {}, n = words.length;
        words.forEach(function (w, i) { var v = o.vs && o.vs[d0 + i]; if ((p.hard || []).indexOf(d0 + i) >= 0 || v && v.how !== 'ok' && v.how !== 'spell') hard[i] = 1; });
        cur.fixWords = words; cur.fixHard = Object.keys(hard).map(Number);
        var q = { lang: 'en', words: words, chunkWords: [[0, n]], chunks: [[0, r[1] - r[0]]], toks: p.toks.slice(r[0], r[1]).map(function (x) { return { n: x.n, d: x.d - d0 }; }) };
        var lead = leadText(p, r), lb = M.exWfwIn.lettersBox({ p: q, hard: hard, before: around(p, r, 'before'), after: around(p, r, 'after'), lead: lead ? '… ' + lead : '', onMove: function () { if (ui) { ui.main.disabled = !lb.started(); F.keepSeen(); } },
          onDone: function (x) { var s = M.exWfwJudge.letters(q, x, o.heard); settle(!x.idk && s.exact === q.toks.length && !s.extra); } });
        var ui = step(lb.input, [lb.el], function () { lb.end(false); });
        lb.input.addEventListener('input', function () { if (ui.main.isConnected) ui.main.disabled = !lb.started(); });
      }
      function settle(ok) {
        done.push([r[0], r[1], ok ? 1 : 0]); k++;
        cur.stage = 'fixed';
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
