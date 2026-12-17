// Word for word: screen parts shared by the exercises (src/ex/wfw/*): the line card, the cue line, the frame, the gist tap,
// the filled pause, the answer-mode switch, the final view with its two scores, the listener's reaction. Nothing here
// moves while a line is on screen (no transitions on cards or words; the reaction appears only on the final view).
(function (M) { 'use strict';
  function h() { return M.ui.h.apply(null, arguments); }
  function T() { return M.exWfwCopy; }
  // Japanese parts with furigana over kanji while their word's reading is not secured (the exercises' common rule).
  function jaText(parts, cls) {
    var el = h('span' + (cls ? '.' + cls : ''), { lang: 'ja' });
    (parts || []).forEach(function (p) {
      var mode = p.w && M.exu && M.exu.readMode ? M.exu.readMode(p.w) : 'show';
      if (p.r && mode !== 'hide') el.appendChild(h('ruby', p.t, h('rp', '('), h('rt', p.r), h('rp', ')')));
      else el.appendChild(document.createTextNode(p.t));
    });
    return el;
  }
  // The line in a speech card, with the speaker's name (and, for a Piece, its title line).
  function lineCard(p, t, o) {
    o = o || {};
    var f = (t && t.frame) || {}, card = h('figure.wf-card' + (o.cls ? '.' + o.cls : ''), { data: { wf: 'line' } });
    if (f.piece) card.appendChild(h('figcaption.wf-who', T().pieceOf(f)));
    else if (f.mat) card.appendChild(h('figcaption.wf-who', f.mat.title));
    else if (f.speaker || p.who) card.appendChild(h('figcaption.wf-who', T().nameOf(f.speaker || p.who)));
    if (p.lang === 'ja') card.appendChild(h('p.wf-line.ja', jaText(p.parts)));
    else card.appendChild(h('p.wf-line', p.text));
    return card;
  }
  // The frame sentence (who said it, who is listening) or the prompt for an attempt without reading first.
  function frameLine(t, text) { return text ? h('p.wf-frame', { data: { wf: 'frame' } }, text) : null; }
  // The cue line for typing at a cue level (chunks of first letters, or the first letter of each chunk).
  function cueLine(p, level) {
    var parts = M.wfw.cueLine(p, level);
    if (!parts.length) return null;
    return h('p.wf-cue', { 'aria-label': 'Hint letters', data: { cue: String(level) } }, parts.map(function (c, i) { return h('span.wf-cue-c', { lang: p.lang === 'ja' ? 'ja' : null }, c); }));
  }
  // A one-line note above a trial (a twist with its reason): shown before the line, never over it.
  function note(text, cls) { return h('p.wf-note' + (cls ? '.' + cls : ''), { role: 'note' }, text); }

  // The gist tap (meaning first): three options, one right; the right one is marked after the tap.
  function gist(g, onDone) {
    var box = h('div.wf-gist', h('p.wf-ask', T().gistAsk), h('p.wf-sub.label', T().gistWhy));
    var ch = M.ui.choice({ options: g.options, label: T().gistAsk, onPick: function (i) {
      ch.lock(); ch.mark(g.answerIdx, 'right'); if (i !== g.answerIdx) ch.mark(i, 'picked');
      var go = M.ui.button(T().next, function () { ch.destroy(); onDone({ ok: i === g.answerIdx }); }, { cls: 'primary big', data: { act: 'gist-next' } });
      box.appendChild(go); M.exu.focusSoon(go);
    } });
    box.appendChild(ch.el);
    return box;
  }
  // A filled pause before answering (difficulty dimension "delay"): tap the bigger of two numbers until the time is up.
  function filler(ms, rng, onDone) {
    var box = h('div.wf-filler', { data: { wf: 'filler' } }, h('p.wf-ask', T().fillerAsk)), t0 = Date.now(), n = 0, done = false;
    var row = h('div.wf-filler-row');
    box.appendChild(row);
    function round() {
      M.ui.clear(row);
      var a = 1 + rng.int(9), b = 1 + rng.int(9); if (a === b) b = a === 9 ? 1 : a + 1;
      [a, b].forEach(function (v, i) {
        row.appendChild(M.ui.button(String(v), function () {
          n++;
          if (Date.now() - t0 >= ms || n >= 6) { if (!done) { done = true; onDone(); } } else round();
        }, { cls: 'big wf-num', data: { num: String(v), big: v > (i ? a : b) ? '1' : '0' } }));
      });
    }
    round();
    return box;
  }
  // The answer-mode switch (the player's choice is kept; a forced mode shows no switch).
  function modeSwitch(cur, list, onPick) {
    var box = h('div.wf-modes', { role: 'group', 'aria-label': T().modesLabel });
    list.forEach(function (m) {
      var b = M.ui.button(T().modes[m], function () { if (m !== cur) onPick(m); }, { cls: 'small wf-mode' + (m === cur ? ' is-on' : ''), data: { mode: m } });
      b.setAttribute('aria-pressed', m === cur ? 'true' : 'false');
      box.appendChild(b);
    });
    return box;
  }
  // Classes of display words from the first try, the second try and the help given:
  // 'ok' exact on the first try, 'near' close on the first try, 'second' right on the second try, 'given' filled in.
  // res: first-try score; second: { byTok: { tokIndex: 'ok'|'near'|'given' } }
  function wordClasses(p, res, second) {
    var byTok = {};
    (res && res.ops || []).forEach(function (o) { if (o.t >= 0) byTok[o.t] = o.k === 'exact' ? 'ok' : o.k === 'near' ? 'near' : 'miss'; });
    var near = {};
    (res && res.ops || []).forEach(function (o) { if (o.t >= 0 && o.k === 'near') near[o.t] = o.a; });
    var sec = (second && second.byTok) || {};
    var cls = p.toks.map(function (tk, i) {
      var c = byTok[i] || 'miss';
      if (c === 'miss') c = sec[i] === 'ok' || sec[i] === 'near' ? 'second' : 'given';
      return c;
    });
    if (p.lang === 'ja') return { units: p.toks.map(function (tk, i) { return { text: tk.surf, kana: tk.kana, cls: cls[i], wrote: near[i] || null }; }) };
    var rank = { given: 3, second: 2, near: 1, ok: 0 }, units = p.words.map(function (w) { return { text: w, cls: null, wrote: null }; });
    p.toks.forEach(function (tk, i) {
      var u = units[tk.d];
      if (!u) return;
      if (u.cls == null || rank[cls[i]] > rank[u.cls]) u.cls = cls[i];
      if (near[i]) u.wrote = (u.wrote ? u.wrote + ' ' : '') + near[i];
    });
    units.forEach(function (u) { if (!u.cls) u.cls = 'ok'; }); // punctuation-only words
    return { units: units };
  }
  // The complete line, every word shown: lit, amber (what you wrote in a small label), teal, dotted. Never red, never struck.
  function finalLine(p, wc) {
    var line = h('p.wf-final' + (p.lang === 'ja' ? '.ja' : ''), { data: { wf: 'final' }, lang: p.lang === 'ja' ? 'ja' : null });
    wc.units.forEach(function (u, i) {
      var s = h('span.wf-w.is-' + u.cls, { data: { cls: u.cls } }, u.text);
      if (u.wrote) { s.setAttribute('title', 'you wrote: ' + u.wrote); s.appendChild(h('small.wf-wrote', u.wrote)); }
      line.appendChild(s);
      if (p.lang !== 'ja' && i < wc.units.length - 1) line.appendChild(document.createTextNode(' '));
    });
    return line;
  }
  function scores(res, gist) {
    var row = h('div.wf-scores', { data: { wf: 'scores' } });
    if (res.meaning && res.meaning.of) row.appendChild(h('div.wf-score', h('b.num', res.meaning.kept + '/' + res.meaning.of), h('span', T().meaning)));
    row.appendChild(h('div.wf-score', h('b.num', res.exact + '/' + res.total), h('span', T().exact + (res.extra ? ' · ' + T().extra(res.extra) : ''))));
    if (res.meaning && res.meaning.of) return h('div.wf-scorebox', row, h('p.wf-scorewhy.label', T().scoresWhy(!!gist)));
    return row;
  }
  // The listener reacts (the companion, Yuki, as the listener; her face only, a line in English).
  function react(r) {
    var box = h('div.wf-react', { data: { mood: r.mood } });
    if (M.ui.companion && M.ui.companion.figure) { try { box.appendChild(h('span.wf-fig', M.ui.companion.figure(r.mood))); } catch (e) { /* no figure */ } }
    box.appendChild(h('p.wf-say', r.text));
    return box;
  }
  // A timer that counts only while the session runs (not paused, page visible): exposures never end behind the pause sheet.
  function paused() { return !!document.querySelector('.session.paused') || document.hidden || !!(M.ui.dialog && M.ui.dialog.count && M.ui.dialog.count()); }
  function timer(ms, fn) {
    var left = ms, last = Date.now(), done = false;
    var iv = setInterval(function () {
      var now = Date.now(), dt = now - last; last = now;
      if (!paused()) left -= dt;
      if (left <= 0 && !done) { done = true; clearInterval(iv); fn(); }
    }, 100);
    return { stop: function () { done = true; clearInterval(iv); } };
  }
  M.exWfwParts = { timer: timer, paused: paused, jaText: jaText, lineCard: lineCard, frameLine: frameLine, cueLine: cueLine, note: note, gist: gist, filler: filler, modeSwitch: modeSwitch,
    wordClasses: wordClasses, finalLine: finalLine, scores: scores, react: react };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
